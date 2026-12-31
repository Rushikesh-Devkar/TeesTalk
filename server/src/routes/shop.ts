import { createHmac, randomUUID, timingSafeEqual } from 'crypto';
import { Router } from 'express';
import mongoose, { Schema, model } from 'mongoose';
import { z } from 'zod';
import { Product, ProductVariant, User } from '../models';
import { AppError } from '../middleware/error';
import { requireAuth } from '../middleware/auth';
import { handle } from '../utils/http';
import { env } from '../config/env';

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
  payment: { type: String, default: 'COD' }, paymentRef: String, status: { type: String, default: 'Placed' }, tracking: String,
}, { timestamps: true }));
const PaymentCheckout = model('PaymentCheckout', new Schema({
  user: { ...ref, index: true },
  providerOrderId: { type: String, required: true, unique: true },
  paymentSessionId: { type: String, required: true },
  address: { name: String, phone: String, line1: String, city: String, state: String, pincode: String },
  items: [{ _id: false, variant: Schema.Types.ObjectId, name: String, sku: String, size: String, color: String, price: Number, qty: Number }],
  subtotal: Number, shipping: Number, total: Number,
  expiresAt: { type: Date, required: true, index: true },
  status: { type: String, enum: ['Pending', 'Paid', 'Failed'], default: 'Pending' },
  order: { type: Schema.Types.ObjectId, ref: 'Order' },
}, { timestamps: true }));

// Amounts in paise. Both default to 0, so no shipping is charged until configured.
const shippingFor = (subtotal: number) => {
  const flat = Number(process.env.SHIPPING_FLAT ?? 0), freeAbove = Number(process.env.FREE_SHIPPING_ABOVE ?? 0);
  return freeAbove && subtotal >= freeAbove ? 0 : flat;
};

const addressSchema = z.object({
  name: z.string().trim().min(2), phone: z.string().regex(/^[6-9]\d{9}$/, 'Enter a valid mobile number'),
  line1: z.string().trim().min(5), city: z.string().trim().min(2),
  state: z.string().trim().refine((state) => state.toLowerCase() === 'maharashtra', 'We currently deliver only in Maharashtra'),
  pincode: z.string().regex(/^[1-9]\d{5}$/, 'Enter a 6-digit PIN code'),
});
const deliveryLocationSchema = z.object({
  latitude: z.number().finite().min(-90).max(90),
  longitude: z.number().finite().min(-180).max(180),
});
const cashfreeBase = env.CASHFREE_MODE === 'production' ? 'https://api.cashfree.com/pg' : 'https://sandbox.cashfree.com/pg';
type CashfreeOrder = { order_id: string; payment_session_id: string; order_status: string; order_amount: number; order_currency: string };

function cashfreeHeaders() {
  if (!env.CASHFREE_APP_ID || !env.CASHFREE_SECRET_KEY) throw new AppError(503, 'Cashfree is not configured. Add the server payment keys first.');
  return {
    'Content-Type': 'application/json',
    'x-api-version': '2025-01-01',
    'x-client-id': env.CASHFREE_APP_ID,
    'x-client-secret': env.CASHFREE_SECRET_KEY,
  };
}

async function cashfreeRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${cashfreeBase}${path}`, { ...init, headers: { ...cashfreeHeaders(), ...init?.headers } });
  const data = await response.json().catch(() => null) as { message?: string } | null;
  if (!response.ok || !data) throw new AppError(502, data?.message ?? 'Cashfree could not process the payment request');
  return data as T;
}

function codDistanceKm(location: z.infer<typeof deliveryLocationSchema>) {
  if (env.COD_RADIUS_CENTER_LAT === undefined || env.COD_RADIUS_CENTER_LNG === undefined) {
    throw new AppError(503, 'Cash on Delivery is not configured. Please choose online payment.');
  }
  const radians = (degrees: number) => degrees * Math.PI / 180;
  const lat1 = radians(env.COD_RADIUS_CENTER_LAT);
  const lat2 = radians(location.latitude);
  const deltaLat = lat2 - lat1;
  const deltaLng = radians(location.longitude - env.COD_RADIUS_CENTER_LNG);
  const a = Math.sin(deltaLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(deltaLng / 2) ** 2;
  return 6371.0088 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

async function releaseReservedStock(checkoutId: mongoose.Types.ObjectId) {
  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      const pending = await PaymentCheckout.findOneAndUpdate(
        { _id: checkoutId, status: 'Pending' },
        { $set: { status: 'Failed' } },
        { new: true, session },
      );
      if (!pending) return;
      for (const item of pending.items) {
        await ProductVariant.updateOne({ _id: item.variant }, { $inc: { stock: item.qty } }, { session });
      }
    });
  } finally { await session.endSession(); }
}

async function finalizeCashfreeOrder(providerOrderId: string) {
  const checkout = await PaymentCheckout.findOne({ providerOrderId });
  if (!checkout) throw new AppError(404, 'Payment checkout not found');
  const providerOrder = await cashfreeRequest<CashfreeOrder>(`/orders/${encodeURIComponent(providerOrderId)}`);
  if (providerOrder.order_id !== providerOrderId) throw new AppError(409, 'Cashfree returned a different order');
  if (providerOrder.order_status !== 'PAID') {
    if (providerOrder.order_status === 'EXPIRED' || providerOrder.order_status === 'TERMINATED') await releaseReservedStock(checkout._id);
    return { paid: false, orderId: '' };
  }
  if (providerOrder.order_currency !== 'INR' || Math.round(providerOrder.order_amount * 100) !== checkout.total) {
    throw new AppError(409, 'The verified payment amount does not match this checkout');
  }
  const session = await mongoose.startSession();
  let result = { paid: false, orderId: '' };
  try {
    await session.withTransaction(async () => {
      const pending = await PaymentCheckout.findOneAndUpdate(
        { _id: checkout._id, status: 'Pending' },
        { $set: { status: 'Paid' } },
        { new: true, session },
      );
      if (!pending) {
        const completed = await PaymentCheckout.findById(checkout._id).session(session);
        result = { paid: completed?.status === 'Paid', orderId: String(completed?.order ?? '') };
        return;
      }
      const [order] = await Order.create([{
        user: pending.user, address: pending.address, items: pending.items,
        subtotal: pending.subtotal, shipping: pending.shipping, total: pending.total,
        payment: 'Cashfree', paymentRef: providerOrderId,
      }], { session });
      pending.order = order._id;
      await pending.save({ session });
      const cart = await Cart.findOne({ user: pending.user }).session(session);
      if (cart) {
        const remaining = new Map(pending.items.map((item) => [String(item.variant), item.qty]));
        cart.set('items', cart.items.flatMap((line) => {
          const key = String(line.variant);
          const left = (line.qty ?? 0) - (remaining.get(key) ?? 0);
          remaining.delete(key);
          return left > 0 ? [{ variant: line.variant, qty: left }] : [];
        }));
        await cart.save({ session });
      }
      result = { paid: true, orderId: String(order._id) };
    });
  } finally { await session.endSession(); }
  return result;
}

export async function releaseExpiredCashfreeCheckouts() {
  const expired = await PaymentCheckout.find({ status: 'Pending', expiresAt: { $lte: new Date() } }).limit(100).lean();
  for (const checkout of expired) {
    try { await finalizeCashfreeOrder(checkout.providerOrderId); }
    catch (error) { console.error('Cashfree checkout reconciliation failed:', error); }
  }
}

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
  const { deliveryLocation, ...addressInput } = req.body;
  const address = addressSchema.parse(addressInput);
  const location = deliveryLocationSchema.parse(deliveryLocation);
  if (codDistanceKm(location) > 20) throw new AppError(400, 'Cash on Delivery is available only within 20 km. Choose online payment instead.');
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

shop.post('/payments/cashfree', customer, handle(async (req, res) => {
  const { address } = z.object({ address: addressSchema }).parse(req.body);
  const user = res.locals.account.id;
  const cart = await view(user);
  if (!cart.items.length) throw new AppError(400, 'Your cart is empty');

  const orderId = `tt_${randomUUID().replace(/-/g, '')}`;
  const expiresAt = new Date(Date.now() + 20 * 60_000);
  const returnUrl = new URL('/cart', env.CLIENT_URL);
  returnUrl.searchParams.set('cashfreeOrderId', orderId);
  const account = res.locals.account as { id: string; name: string; email: string };
  const providerOrder = await cashfreeRequest<CashfreeOrder>('/orders', {
    method: 'POST',
    body: JSON.stringify({
      order_id: orderId,
      order_amount: Number((cart.total / 100).toFixed(2)),
      order_currency: 'INR',
      customer_details: {
        customer_id: user,
        customer_name: account.name,
        customer_email: account.email,
        customer_phone: address.phone,
      },
      order_meta: { return_url: returnUrl.toString() },
      order_expiry_time: expiresAt.toISOString(),
    }),
  });
  if (providerOrder.order_id !== orderId || !providerOrder.payment_session_id) throw new AppError(502, 'Cashfree did not return a valid payment session');

  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      for (const item of cart.items) {
        const reserved = await ProductVariant.updateOne(
          { _id: item.variant, stock: { $gte: item.qty } },
          { $inc: { stock: -item.qty } },
          { session },
        );
        if (!reserved.modifiedCount) throw new AppError(409, `${item.name} (${item.size}) is out of stock`);
      }
      await PaymentCheckout.create([{
        user, providerOrderId: orderId, paymentSessionId: providerOrder.payment_session_id,
        address, items: cart.items, subtotal: cart.subtotal, shipping: cart.shipping,
        total: cart.total, expiresAt,
      }], { session });
    });
  } finally { await session.endSession(); }
  res.json({ orderId, paymentSessionId: providerOrder.payment_session_id, mode: env.CASHFREE_MODE });
}));

shop.post('/payments/cashfree/confirm', customer, handle(async (req, res) => {
  const { orderId } = z.object({ orderId: z.string().regex(/^tt_[a-f\d]{32}$/i) }).parse(req.body);
  const checkout = await PaymentCheckout.findOne({ providerOrderId: orderId, user: res.locals.account.id });
  if (!checkout) throw new AppError(404, 'Payment checkout not found');
  res.json(await finalizeCashfreeOrder(orderId));
}));

shop.post('/webhooks/cashfree', handle(async (req, res) => {
  const rawBody = (req as typeof req & { rawBody?: Buffer }).rawBody;
  const signature = req.get('x-webhook-signature');
  const timestamp = req.get('x-webhook-timestamp');
  const secret = env.CASHFREE_WEBHOOK_SECRET || env.CASHFREE_SECRET_KEY;
  if (!rawBody || !signature || !timestamp || !secret) throw new AppError(401, 'Invalid Cashfree webhook signature');
  const expected = createHmac('sha256', secret).update(timestamp).update(rawBody).digest();
  const received = Buffer.from(signature, 'base64');
  if (received.length !== expected.length || !timingSafeEqual(received, expected)) throw new AppError(401, 'Invalid Cashfree webhook signature');
  const event = JSON.parse(rawBody.toString('utf8')) as { data?: { order?: { order_id?: string } } };
  const orderId = event.data?.order?.order_id;
  if (orderId && /^tt_[a-f\d]{32}$/i.test(orderId)) await finalizeCashfreeOrder(orderId);
  res.status(200).json({ received: true });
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
      if (status === 'Cancelled' && order.payment === 'Cashfree') throw new AppError(409, 'Refund the Cashfree payment before cancelling this order');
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
