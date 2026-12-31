import { Router } from 'express';
import { z } from 'zod';
import { Category, Product, ProductVariant, ShowcaseSettings } from '../models';
import { requireAuth } from '../middleware/auth';
import { AppError } from '../middleware/error';
import { handle } from '../utils/http';

export const showcase = Router();
const settingsKey = 'hanging-collection';
const defaults = { heading: 'Hanging Collection', scrollSpeedMs: 900, pauseDurationMs: 2000, items: [] };
const objectId = z.string().regex(/^[a-f\d]{24}$/i);
const image = z.string().refine((value) => value === '' || (z.string().url().safeParse(value).success && /^https:\/\//i.test(value)), 'Images must be HTTPS URLs');
const configSchema = z.object({
  heading: z.string().trim().min(1).max(80),
  scrollSpeedMs: z.number().int().min(300).max(5000),
  pauseDurationMs: z.number().int().min(0).max(10000),
  items: z.array(z.object({
    product: objectId,
    frontImage: image,
    backImage: image,
    hangerImage: image,
    isVisible: z.boolean(),
    relatedProducts: z.array(objectId).max(10),
  })).max(24),
}).superRefine((value, ctx) => {
  const productIds = value.items.map((item) => item.product);
  if (new Set(productIds).size !== productIds.length) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'A product can only appear once in the showcase', path: ['items'] });
  }
  value.items.forEach((item, index) => {
    if (item.relatedProducts.includes(item.product)) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'A product cannot be related to itself', path: ['items', index, 'relatedProducts'] });
    }
  });
});

showcase.get('/', handle(async (_req, res) => {
  res.set('Cache-Control', 'no-store');
  const settings = await ShowcaseSettings.findOne({ key: settingsKey }).lean();
  const entries = (settings?.items ?? []).filter((item) => item.isVisible);
  const productIds = entries.flatMap((item) => [item.product, ...item.relatedProducts]);
  const products = await Product.find({ _id: { $in: productIds }, isPublished: true }).lean();
  const categoryIds = products.map((product) => product.category);
  const [categories, variants] = await Promise.all([
    Category.find({ _id: { $in: categoryIds }, isVisible: true }).lean(),
    ProductVariant.find({ product: { $in: products.map((product) => product._id) } }).lean(),
  ]);
  const productById = new Map(products.map((product) => [String(product._id), product]));
  const categoryById = new Map(categories.map((category) => [String(category._id), category]));
  const variantsByProduct = new Map<string, typeof variants>();
  variants.forEach((variant) => {
    const key = String(variant.product);
    variantsByProduct.set(key, [...(variantsByProduct.get(key) ?? []), variant]);
  });
  const visibleProducts = new Set(categories.map((category) => String(category._id)));

  res.json({
    heading: settings?.heading ?? defaults.heading,
    scrollSpeedMs: settings?.scrollSpeedMs ?? defaults.scrollSpeedMs,
    pauseDurationMs: settings?.pauseDurationMs ?? defaults.pauseDurationMs,
    items: entries.flatMap((entry) => {
      const product = productById.get(String(entry.product));
      const category = product && categoryById.get(String(product.category));
      if (!product || !category || !visibleProducts.has(String(product.category))) return [];
      const relatedProducts = entry.relatedProducts.flatMap((id) => {
        const related = productById.get(String(id));
        const relatedCategory = related && categoryById.get(String(related.category));
        return related && relatedCategory ? [{ _id: related._id, name: related.name, slug: related.slug, minPrice: related.minPrice, images: related.images, description: related.description }] : [];
      });
      return [{
        product: { ...product, category: category.name, variants: variantsByProduct.get(String(product._id)) ?? [] },
        frontImage: entry.frontImage,
        backImage: entry.backImage,
        hangerImage: entry.hangerImage,
        relatedProducts,
      }];
    }),
  });
}));

showcase.get('/admin', requireAuth('admin'), handle(async (_req, res) => {
  const settings = await ShowcaseSettings.findOne({ key: settingsKey }).lean();
  res.json(settings ? {
    heading: settings.heading,
    scrollSpeedMs: settings.scrollSpeedMs,
    pauseDurationMs: settings.pauseDurationMs,
    items: settings.items,
  } : defaults);
}));

showcase.put('/admin', requireAuth('admin'), handle(async (req, res) => {
  const data = configSchema.parse(req.body);
  const productIds = [...new Set(data.items.flatMap((item) => [item.product, ...item.relatedProducts]))];
  const found = await Product.countDocuments({ _id: { $in: productIds } });
  if (found !== productIds.length) throw new AppError(400, 'A selected product no longer exists');
  const saved = await ShowcaseSettings.findOneAndUpdate(
    { key: settingsKey },
    data,
    { upsert: true, new: true, setDefaultsOnInsert: true, runValidators: true },
  ).lean();
  res.json({
    heading: saved?.heading ?? defaults.heading,
    scrollSpeedMs: saved?.scrollSpeedMs ?? defaults.scrollSpeedMs,
    pauseDurationMs: saved?.pauseDurationMs ?? defaults.pauseDurationMs,
    items: saved?.items ?? [],
  });
}));
