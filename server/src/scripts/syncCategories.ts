import { Category, Product } from '../models';
import { slugify } from '../utils/http';

const requestedCategories = ['Sweatshirt', 'Hoodies'];

export async function syncCategories() {
  const categories = await Category.find();
  const legacyTshirt = categories.find((category) => {
    const name = category.name.trim().toLowerCase();
    return name === 'tshirt' || name === 'tshirts';
  });
  let shirt = categories.find((category) => category.slug === 'shirt' || category.name.trim().toLowerCase() === 'shirt');

  if (legacyTshirt && legacyTshirt !== shirt) {
    if (shirt) {
      await Product.updateMany({ category: legacyTshirt._id }, { $set: { category: shirt._id } });
      await Category.deleteOne({ _id: legacyTshirt._id });
    } else {
      legacyTshirt.name = 'Shirt';
      legacyTshirt.slug = slugify('Shirt');
      await legacyTshirt.save();
      shirt = legacyTshirt;
    }
  }

  for (const name of requestedCategories) {
    const slug = slugify(name);
    if (!categories.some((category) => category.slug === slug || category.name.trim().toLowerCase() === name.toLowerCase())) {
      await Category.create({ name, slug, isVisible: true });
    }
  }
}
