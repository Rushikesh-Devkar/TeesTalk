import { Link } from 'react-router-dom';
import Showcase from '../Showcase';
import { Category, Grid, Note, Product, useApi } from '../lib';

type Item = Product & { isFeatured?: boolean; isBestseller?: boolean };

const categoryImages: Record<string, string> = {
  't-shirts': '/categories/t-shirts.svg',
  'plain-t-shirt': '/categories/plain-t-shirt.svg',
  shirts: '/categories/collared-shirt.svg',
  tshirt: '/categories/collared-shirt.svg',
};

export default function Home() {
  const cats = useApi<Category[]>('/categories');
  const { data, error } = useApi<{ items: Item[] }>('/products');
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
          <img src="/logo.jpeg" alt="" className="mx-auto w-72 rotate-3 rounded-[2rem] shadow-2xl md:w-96" />
        </div>
      </section>
      <section className="wrap">
        <h2 className="title text-center">Shop by category</h2>
        <div className="flex flex-wrap justify-center gap-4">
          {cats.data?.map((c) => <Link key={c._id} to={`/shop?category=${c.slug}`} className="w-[calc(50%-0.5rem)] transition hover:-translate-y-1 hover:shadow-xl md:w-[calc(25%-0.75rem)]">
            <div className="aspect-square overflow-hidden rounded-2xl bg-beige">
              <img src={c.image || categoryImages[c.slug] || '/categories/t-shirts.svg'} alt={c.name} loading="lazy" className="h-full w-full object-contain p-3" />
            </div>
            <p className="mt-2 text-center font-display text-xl">{c.name}</p>
          </Link>)}
        </div>
      </section>
      {!data && <Note text={error ?? 'Loading…'} />}
      {data && row('New arrivals', data.items)}
      <Showcase />
      {data && <>{row('Featured', data.items.filter((p) => p.isFeatured))}{row('Bestsellers', data.items.filter((p) => p.isBestseller))}</>}
    </>
  );
}
