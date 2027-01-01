import { Schema, model } from 'mongoose';
const opts = { timestamps: true };
const req = { type: String, required: true, trim: true };
const id = (ref: string) => ({ type: Schema.Types.ObjectId, ref, required: true });
const paise = { type: Number, required: true, min: 0 };

const user = new Schema({
  name: req, email: { ...req, unique: true, lowercase: true }, phone: String,
  passwordHash: { ...req, select: false }, isBlocked: { type: Boolean, default: false },
}, opts);
export const User = model('User', user);

export const AdminUser = model('AdminUser', new Schema({
  name: req, email: { ...req, unique: true, lowercase: true }, passwordHash: { ...req, select: false },
}, opts));

export const Category = model('Category', new Schema({
  name: req, slug: { ...req, unique: true }, image: String, isVisible: { type: Boolean, default: true },
  page: {
    announcement: { type: String, default: 'Free shipping on orders over ₹999 · Made for your everyday' },
    intro: { type: String, default: 'Made to move with you. Meet the pieces you’ll reach for every day.' },
    buttonLabel: { type: String, default: 'Shop the drop' },
    heroImage: { type: String, default: '' },
    accent: { type: String, default: '#c8b49a' },
    details: { type: [{ title: String, text: String }], default: () => [
      { title: 'Thoughtful fabric', text: 'Soft, breathable fabric made for everyday wear.' },
      { title: 'A considered fit', text: 'Easy movement and a comfortable shape, all day long.' },
      { title: 'Made to last', text: 'Quality stitching and colour that stays in rotation.' },
    ] },
  },
}, opts));

const product = new Schema({
  name: req, slug: { ...req, unique: true }, category: { ...id('Category'), index: true },
  description: req, material: String, care: String, fit: { type: String, enum: ['regular', 'oversized'] },
  images: [String], minPrice: { type: Number, default: 0 }, soldCount: { type: Number, default: 0 },
  hangerImage: { type: String, default: '' }, modelImage: { type: String, default: '' },
  showOnRail: { type: Boolean, default: true }, railOrder: { type: Number, default: 0 },
  isFeatured: Boolean, isBestseller: Boolean, isPublished: { type: Boolean, default: false },
}, opts);
export const Product = model('Product', product);

const variant = new Schema({
  product: id('Product'), sku: { ...req, unique: true }, size: req, color: req,
  price: paise, salePrice: { type: Number, min: 0 }, stock: { ...paise },
}, opts);
variant.index({ product: 1, size: 1, color: 1 }, { unique: true });
export const ProductVariant = model('ProductVariant', variant);

const homeSlide = new Schema({ image: { type: String, default: '' }, link: { type: String, default: '' } }, { _id: false });
export const HomeSettings = model('HomeSettings', new Schema({
  key: { type: String, default: 'homepage', unique: true, immutable: true },
  heroImage: { type: String, default: '' }, heroLink: { type: String, default: '' },
  offerEnabled: { type: Boolean, default: true }, offerText: { type: String, default: 'Free shipping on orders over ₹999 · Made for your everyday' },
  slides: { type: [homeSlide], default: () => Array.from({ length: 4 }, () => ({ image: '', link: '' })) },
}, opts));

const showcaseItem = new Schema({
  product: id('Product'),
  frontImage: { type: String, default: '' },
  backImage: { type: String, default: '' },
  hangerImage: { type: String, default: '' },
  isVisible: { type: Boolean, default: true },
  relatedProducts: [{ type: Schema.Types.ObjectId, ref: 'Product' }],
}, { _id: false });
export const ShowcaseSettings = model('ShowcaseSettings', new Schema({
  key: { type: String, default: 'hanging-collection', unique: true, immutable: true },
  heading: { type: String, default: 'Hanging Collection' },
  scrollSpeedMs: { type: Number, default: 900 },
  pauseDurationMs: { type: Number, default: 2000 },
  items: { type: [showcaseItem], default: [] },
}, opts));

export const NewsletterSubscriber = model('NewsletterSubscriber', new Schema({
  email: { ...req, lowercase: true, unique: true },
}, opts));
