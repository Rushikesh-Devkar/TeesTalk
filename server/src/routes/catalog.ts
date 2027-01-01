import { createHash } from 'crypto';
import { Router } from 'express';
import { z } from 'zod';
import { Category, NewsletterSubscriber, Product, ProductVariant } from '../models';
import { AppError } from '../middleware/error';
import { requireAuth } from '../middleware/auth';
import { handle, slugify } from '../utils/http';

export const catalog = Router();
export const admin = Router();
admin.use(requireAuth('admin'));

const objectId = z.string().regex(/^[a-f\d]{24}$/i);
const category = z.object({ name: z.string().trim().min(2), image: z.string().url().optional(), isVisible: z.boolean().optional() });
const safeImage = z.string().refine((value) => value === '' || (z.string().url().safeParse(value).success && /^https:\/\//i.test(value)), 'Images must be HTTPS URLs');
const categoryPage = z.object({
  heroImage: safeImage,
  announcement: z.string().trim().max(180), intro: z.string().trim().max(240), buttonLabel: z.string().trim().min(1).max(40),
  accent: z.string().regex(/^#[\da-f]{6}$/i),
  details: z.array(z.object({ title: z.string().trim().min(1).max(50), text: z.string().trim().min(1).max(180) })).length(3),
});
const product = z.object({
  name: z.string().trim().min(2), category: objectId, description: z.string().min(10),
  material: z.string().optional(), care: z.string().max(500).optional(), fit: z.enum(['regular', 'oversized']).optional(),
  images: z.array(z.string().url()).max(8).optional(),
  hangerImage: safeImage.optional(), modelImage: safeImage.optional(), showOnRail: z.boolean().optional(), railOrder: z.number().int().min(0).optional(),
  isFeatured: z.boolean().optional(), isBestseller: z.boolean().optional(), isPublished: z.boolean().optional(),
});
const variant = z.object({
  sku: z.string().min(3), size: z.string().min(1), color: z.string().min(2),
  price: z.number().int().positive(), salePrice: z.number().int().positive().nullish(), stock: z.number().int().min(0),
}).refine((v) => !v.salePrice || v.salePrice < v.price, 'Sale price must be below price');

async function syncPrice(productId: string) {
  const all = await ProductVariant.find({ product: productId });
  const minPrice = all.length ? Math.min(...all.map((v) => v.salePrice ?? v.price)) : 0;
  await Product.findByIdAndUpdate(productId, { minPrice });
}

catalog.get('/categories', handle(async (_req, res) => res.json(await Category.find({ isVisible: true }))));

catalog.get('/categories/:slug/page', handle(async (req, res) => {
  const categoryDoc = await Category.findOne({ slug: req.params.slug, isVisible: true }).lean();
  if (!categoryDoc) throw new AppError(404, 'Category not found');
  const products = await Product.find({ category: categoryDoc._id, isPublished: true }).sort({ railOrder: 1, createdAt: -1 }).lean();
  const variants = await ProductVariant.find({ product: { $in: products.map((item) => item._id) } }).lean();
  const byProduct = new Map<string, typeof variants>();
  variants.forEach((variant) => {
    const key = String(variant.product);
    byProduct.set(key, [...(byProduct.get(key) ?? []), variant]);
  });
  res.set('Cache-Control', 'no-store');
  res.json({ category: categoryDoc, products: products.map((item) => ({ ...item, variants: byProduct.get(String(item._id)) ?? [] })) });
}));

catalog.post('/newsletter', handle(async (req, res) => {
  const { email } = z.object({ email: z.string().trim().email().toLowerCase() }).parse(req.body);
  await NewsletterSubscriber.updateOne({ email }, { $setOnInsert: { email } }, { upsert: true });
  res.status(201).json({ ok: true });
}));

catalog.get('/products', handle(async (req, res) => {
  const q = z.object({
    category: z.string().optional(), size: z.string().optional(), color: z.string().optional(),
    fit: z.enum(['regular', 'oversized']).optional(), search: z.string().max(60).optional(),
    min: z.coerce.number().min(0).optional(), max: z.coerce.number().min(0).optional(),
    sort: z.enum(['newest', 'popular', 'price_asc', 'price_desc']).default('newest'),
    page: z.coerce.number().int().min(1).default(1),
  }).parse(req.query);

  const visible = await Category.find({ isVisible: true, ...(q.category && { slug: q.category }) });
  const filter: Record<string, unknown> = { isPublished: true, category: { $in: visible.map((c) => c._id) } };
  if (q.fit) filter.fit = q.fit;
  if (q.search) filter.name = { $regex: q.search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' };
  if (q.min !== undefined || q.max !== undefined) filter.minPrice = { $gte: q.min ?? 0, ...(q.max !== undefined && { $lte: q.max }) };
  if (q.size || q.color) {
    const ids = await ProductVariant.find({ stock: { $gt: 0 }, ...(q.size && { size: q.size }), ...(q.color && { color: q.color }) }).distinct('product');
    filter._id = { $in: ids };
  }
  const sort = ({ newest: { createdAt: -1 }, popular: { soldCount: -1 }, price_asc: { minPrice: 1 }, price_desc: { minPrice: -1 } } as Record<string, Record<string, 1 | -1>>)[q.sort];
  const [items, total] = await Promise.all([
    Product.find(filter).sort({ ...sort, _id: 1 }).skip((q.page - 1) * 12).limit(12),
    Product.countDocuments(filter),
  ]);
  res.json({ items, total, page: q.page, pages: Math.ceil(total / 12) });
}));

catalog.get('/products/:slug', handle(async (req, res) => {
  const item = await Product.findOne({ slug: req.params.slug, isPublished: true });
  if (!item) throw new AppError(404, 'Product not found');
  res.json({ ...item.toObject(), variants: await ProductVariant.find({ product: item._id }) });
}));

admin.get('/categories', handle(async (_req, res) => res.json(await Category.find())));
admin.get('/categories/:id/page', handle(async (req, res) => {
  const doc = await Category.findById(objectId.parse(req.params.id)).lean();
  if (!doc) throw new AppError(404, 'Category not found');
  res.json(doc.page ?? {});
}));
admin.put('/categories/:id/page', handle(async (req, res) => {
  const doc = await Category.findByIdAndUpdate(objectId.parse(req.params.id), { page: categoryPage.parse(req.body) }, { new: true, runValidators: true });
  if (!doc) throw new AppError(404, 'Category not found');
  res.json(doc.page);
}));
admin.post('/categories', handle(async (req, res) => {
  const data = category.parse(req.body);
  res.status(201).json(await Category.create({ ...data, slug: slugify(data.name) }));
}));
admin.patch('/categories/:id', handle(async (req, res) => {
  const data = category.partial().parse(req.body);
  const doc = await Category.findByIdAndUpdate(objectId.parse(req.params.id), { ...data, ...(data.name && { slug: slugify(data.name) }) }, { new: true });
  if (!doc) throw new AppError(404, 'Category not found');
  res.json(doc);
}));
admin.delete('/categories/:id', handle(async (req, res) => {
  const id = objectId.parse(req.params.id);
  if (await Product.exists({ category: id })) throw new AppError(409, 'Move or delete its products first');
  await Category.findByIdAndDelete(id);
  res.status(204).end();
}));

admin.get('/products', handle(async (_req, res) => {
  const [products, variants] = await Promise.all([Product.find().sort({ createdAt: -1 }).lean(), ProductVariant.find().lean()]);
  res.json(products.map((p) => ({ ...p, variants: variants.filter((v) => String(v.product) === String(p._id)) })));
}));
admin.patch('/variants/:id', handle(async (req, res) => {
  const doc = await ProductVariant.findByIdAndUpdate(objectId.parse(req.params.id), variant.parse(req.body), { new: true });
  if (!doc) throw new AppError(404, 'Size not found');
  await syncPrice(String(doc.product));
  res.json(doc);
}));
admin.delete('/variants/:id', handle(async (req, res) => {
  const doc = await ProductVariant.findByIdAndDelete(objectId.parse(req.params.id));
  if (doc) await syncPrice(String(doc.product));
  res.status(204).end();
}));
// Signed direct upload: the Cloudinary secret never reaches the browser.
admin.post('/upload-signature', handle(async (_req, res) => {
  const { CLOUDINARY_CLOUD_NAME: cloud, CLOUDINARY_API_KEY: key, CLOUDINARY_API_SECRET: secret } = process.env;
  if (!cloud || !key || !secret) throw new AppError(400, 'Cloudinary keys server/.env mein set nahi hain');
  const timestamp = Math.floor(Date.now() / 1000);
  const signature = createHash('sha1').update(`folder=teestalk&timestamp=${timestamp}${secret}`).digest('hex');
  res.json({ cloud, key, timestamp, signature });
}));
admin.post('/products', handle(async (req, res) => {
  const data = product.parse(req.body);
  if (!(await Category.exists({ _id: data.category }))) throw new AppError(400, 'Category not found');
  res.status(201).json(await Product.create({ ...data, slug: slugify(data.name) }));
}));
admin.patch('/products/:id', handle(async (req, res) => {
  const doc = await Product.findByIdAndUpdate(objectId.parse(req.params.id), product.partial().parse(req.body), { new: true });
  if (!doc) throw new AppError(404, 'Product not found');
  res.json(doc);
}));
admin.delete('/products/:id', handle(async (req, res) => {
  const id = objectId.parse(req.params.id);
  await ProductVariant.deleteMany({ product: id });
  await Product.findByIdAndDelete(id);
  res.status(204).end();
}));
admin.post('/products/:id/variants', handle(async (req, res) => {
  const id = objectId.parse(req.params.id);
  if (!(await Product.exists({ _id: id }))) throw new AppError(404, 'Product not found');
  const doc = await ProductVariant.create({ ...variant.parse(req.body), product: id });
  await syncPrice(id);
  res.status(201).json(doc);
}));
