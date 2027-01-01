import { Router } from 'express';
import { z } from 'zod';
import { HomeSettings } from '../models';
import { handle } from '../utils/http';
import { requireAuth } from '../middleware/auth';

export const homeSettings = Router();
const image = z.string().refine((value) => value === '' || (z.string().url().safeParse(value).success && /^https:\/\//i.test(value)), 'Images must be HTTPS URLs');
const link = z.string().refine((value) => value === '' || /^\/(?!\/)/.test(value), 'Links must be internal paths starting with a single /');
const settings = z.object({
  heroImage: image,
  heroLink: link,
  offerEnabled: z.boolean(),
  offerText: z.string().trim().max(180),
  slides: z.array(z.object({ image, link })).length(4),
});
const defaults = { heroImage: '', heroLink: '', offerEnabled: true, offerText: 'Free shipping on orders over ₹999 · Made for your everyday', slides: Array.from({ length: 4 }, () => ({ image: '', link: '' })) };

homeSettings.get('/', handle(async (_req, res) => {
  const doc = await HomeSettings.findOne({ key: 'homepage' }).lean();
  res.json(doc ? { heroImage: doc.heroImage, heroLink: doc.heroLink, offerEnabled: doc.offerEnabled ?? true, offerText: doc.offerText ?? defaults.offerText, slides: doc.slides } : defaults);
}));

homeSettings.put('/', requireAuth('admin'), handle(async (req, res) => {
  const data = settings.parse(req.body);
  const doc = await HomeSettings.findOneAndUpdate({ key: 'homepage' }, data, { upsert: true, new: true, setDefaultsOnInsert: true }).lean();
  res.json({ heroImage: doc?.heroImage ?? '', heroLink: doc?.heroLink ?? '', offerEnabled: doc?.offerEnabled ?? true, offerText: doc?.offerText ?? defaults.offerText, slides: doc?.slides ?? defaults.slides });
}));
