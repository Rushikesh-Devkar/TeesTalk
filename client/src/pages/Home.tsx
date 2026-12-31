import { Link } from 'react-router-dom';
import Showcase from '../Showcase';
import HangingCollection from '../HangingCollection';
import { Category, Grid, Note, Product, useApi } from '../lib';

type Item = Product & { isFeatured?: boolean; isBestseller?: boolean };
type HomeSettings = { heroImage: string; heroLink: string; slides: { image: string; link: string }[] };

export default function Home() {
  const cats = useApi<Category[]>('/categories');
  const { data, error } = useApi<{ items: Item[] }>('/products');
  const settings = useApi<HomeSettings>('/home-settings').data;
  const row = (title: string, items: Item[]) => items.length > 0 && (
    <section className="wrap !py-6"><div className="flex items-end justify-between"><h2 className="title">{title}</h2><Link to="/shop" className="mb-4 underline">View all</Link></div><Grid items={items.slice(0, 8)} /></section>
  );
  return (
    <>
      <section className="bg-gradient-to-br from-black via-neutral-900 to-neutral-700 px-6 py-20 text-white">
        <div className="mx-auto grid max-w-6xl items-center gap-10 md:grid-cols-2">
          <div>
            <p className="text-sm uppercase tracking-[0.3em] text-sand">New collection</p>
            <h1 className="my-4 font-display text-6xl md:text-8xl">Be bold.<br />Be you.</h1>
            <p className="mb-6 text-neutral-300">T-shirts, shirts, hoodies and sweatshirts.</p>
            <Link to="/shop" className="btn !bg-white !text-black">Shop now</Link>
          </div>
          <Link to={settings?.heroLink || '/shop'} className="mx-auto block aspect-square w-72 rotate-3 overflow-hidden rounded-[2rem] bg-white shadow-2xl md:w-96">
            <img src={settings?.heroImage || '/logo.jpeg'} alt="TeesTalk" className="h-full w-full rounded-[2rem] bg-white object-contain" />
          </Link>
        </div>
      </section>
      <section className="category-showcase">
        <div className="category-artwork">
          <img src="/shop-by-category.png" alt="Explore our collection: shop T-Shirts, Plain T-Shirt, and Tshirt categories." />
          <div className="category-artwork-links">
            {cats.data?.slice(0, 3).map((c, index) => <Link key={c._id} to={`/shop?category=${c.slug}`} aria-label={`Shop ${c.name}`} className={`category-artwork-link category-artwork-link-${index + 1}`} />)}
          </div>
        </div>
      </section>
      {!data && <Note text={error ?? 'Loading…'} />}
      {data && row('New arrivals', data.items)}
      <Showcase slides={settings?.slides} />
      <HangingCollection />
      {data && row('Bestsellers', data.items.filter((p) => p.isBestseller))}
    </>
  );
}
