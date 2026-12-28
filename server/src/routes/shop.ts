import { Router } from 'express';
import mongoose, { Schema, model } from 'mongoose';
import { z } from 'zod';
import { Product, ProductVariant, User } from '../models';
import { AppError } from '../middleware/error';
import { requireAuth } from '../middleware/auth';
import { handle } from '../utils/http';

const ref = { type: Schema.Types.ObjectId, required: true };
const Cart = model('Cart', new Schema({
  user: { ...ref, unique: true },
  items: [{ _id: false, variant: { ...ref, ref: 'ProductVariant' }, qty: Number }],
}, { timestamps: true }));
const Order = model('Order', new Schema({
  user: { ...ref, index: true },
  items: [{ _id: false, variant: Schema.Types.ObjectId, name: String, sku: String, size: String, color: String, price: Number, qty: Number }],
  address: { name: String, phone: String, line1: String, city: String, state: String, pincode: String },
  subtotal: Number, shipping: Number, total: Number,
  payment: { type: String, default: 'COD' }, status: { type: String, default: 'Placed' }, tracking: String,
}, { timestamps: true }));

// Amounts in paise. Both default to 0, so no shipping is charged until configured.
const shippingFor = (subtotal: number) => {
  const flat = Number(process.env.SHIPPING_FLAT ?? 0), freeAbove = Number(process.env.FREE_SHIPPING_ABOVE ?? 0);
  return freeAbove && subtotal >= freeAbove ? 0 : flat;
};

async function view(user: string) {
  const cart = await Cart.findOne({ user });
  const items = [];
  for (const line of cart?.items ?? []) {
    const v = await ProductVariant.findById(line.variant);
    const p = v && await Product.findOne({ _id: v.product, isPublished: true });
    if (v && p) items.push({ variant: v.id, name: p.name, slug: p.slug, image: p.images[0], sku: v.sku, size: v.size, color: v.color, price: v.salePrice ?? v.price, qty: line.qty!, stock: v.stock });
  }
  const subtotal = items.reduce((sum, i) => sum + i.price * i.qty, 0);
  const shipping = items.length ? shippingFor(subtotal) : 0;
  return { items, subtotal, shipping, total: subtotal + shipping };
}

export const shop = Router();
const customer = requireAuth('customer');

shop.get('/cart', customer, handle(async (_req, res) => res.json(await view(res.locals.account.id))));
shop.post('/cart', customer, handle(async (req, res) => {
  const { variant, qty } = z.object({ variant: z.string().regex(/^[a-f\d]{24}$/i), qty: z.number().int().min(0).max(10) }).parse(req.body);
  const user = res.locals.account.id;
  const v = await ProductVariant.findById(variant);
  if (qty && (!v || v.stock < qty)) throw new AppError(409, 'Not enough stock');
  const cart = (await Cart.findOne({ user })) ?? new Cart({ user });
  const rest = cart.items.filter((i) => String(i.variant) !== variant);
  cart.set('items', qty ? [...rest, { variant, qty }] : rest);
  await cart.save();
  res.json(await view(user));
}));

shop.get('/orders', customer, handle(async (_req, res) => res.json(await Order.find({ user: res.locals.account.id }).sort({ createdAt: -1 }))));
shop.post('/orders', customer, handle(async (req, res) => {
  const address = z.object({
    name: z.string().trim().min(2), phone: z.string().regex(/^[6-9]\d{9}$/, 'Enter a valid mobile number'),
    line1: z.string().trim().min(5), city: z.string().trim().min(2), state: z.string().trim().min(2),
    pincode: z.string().regex(/^[1-9]\d{5}$/, 'Enter a 6-digit PIN code'),
  }).parse(req.body);
  const user = res.locals.account.id;
  const cart = await view(user);
  if (!cart.items.length) throw new AppError(400, 'Your cart is empty');
  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      if (!(await Cart.findOneAndDelete({ user }, { session }))) throw new AppError(409, 'Order already placed');
      for (const i of cart.items) {
        const done = await ProductVariant.updateOne({ _id: i.variant, stock: { $gte: i.qty } }, { $inc: { stock: -i.qty } }, { session });
        if (!done.modifiedCount) throw new AppError(409, `${i.name} (${i.size}) is out of stock`);
      }
      await Order.create([{ user, address, items: cart.items, subtotal: cart.subtotal, shipping: cart.shipping, total: cart.total }], { session });
    });
  } finally { await session.endSession(); }
  res.status(201).json({ ok: true });
}));

export const adminOrders = Router();
adminOrders.use(requireAuth('admin'));
const next: Record<string, string[]> = { Placed: ['Processing', 'Cancelled'], Processing: ['Packed', 'Cancelled'], Packed: ['Shipped', 'Cancelled'], Shipped: ['Delivered'] };
adminOrders.get('/', handle(async (_req, res) => res.json(await Order.find().sort({ createdAt: -1 }))));
adminOrders.post('/:id', handle(async (req, res) => {
  const { status, tracking } = z.object({ status: z.string(), tracking: z.string().max(100).optional() }).parse(req.body);
  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      const order = await Order.findById(req.params.id).session(session);
      if (!order || !next[order.status]?.includes(status)) throw new AppError(409, 'That status change is not allowed');
      order.status = status;
      if (tracking) order.tracking = tracking;
      await order.save({ session });
      if (status === 'Cancelled') for (const i of order.items) await ProductVariant.updateOne({ _id: i.variant }, { $inc: { stock: i.qty! } }, { session });
    });
  } finally { await session.endSession(); }
  res.json({ ok: true });
}));

const Wishlist = model('Wishlist', new Schema({ user: { ...ref, unique: true }, products: [{ type: Schema.Types.ObjectId, ref: 'Product' }] }));
const saved = async (user: string) => {
  const list = await Wishlist.findOne({ user });
  return Product.find({ _id: { $in: list?.products ?? [] }, isPublished: true });
};
shop.get('/wishlist', customer, handle(async (_req, res) => res.json(await saved(res.locals.account.id))));
shop.post('/wishlist', customer, handle(async (req, res) => {
  const { product } = z.object({ product: z.string().regex(/^[a-f\d]{24}$/i) }).parse(req.body);
  const user = res.locals.account.id;
  const has = await Wishlist.exists({ user, products: product });
  await Wishlist.updateOne({ user }, has ? { $pull: { products: product } } : { $addToSet: { products: product } }, { upsert: true });
  res.json({ saved: !has });
}));

export const adminCustomers = Router();
adminCustomers.use(requireAuth('admin'));
adminCustomers.get('/', handle(async (_req, res) => {
  const [users, orders] = await Promise.all([User.find().sort({ createdAt: -1 }).lean(), Order.find().lean()]);
  res.json(users.map((u) => {
    const own = orders.filter((o) => String(o.user) === String(u._id));
    return { _id: u._id, name: u.name, email: u.email, phone: u.phone, isBlocked: u.isBlocked, orders: own.length, spent: own.filter((o) => o.status === 'Delivered').reduce((s, o) => s + (o.total ?? 0), 0) };
  }));
}));
adminCustomers.post('/:id', handle(async (req, res) => {
  const { isBlocked } = z.object({ isBlocked: z.boolean() }).parse(req.body);
  await User.findByIdAndUpdate(req.params.id, { isBlocked });
  res.json({ ok: true });
}));
