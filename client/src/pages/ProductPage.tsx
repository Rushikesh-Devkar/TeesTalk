import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api, Grid, inr, Note, Product, useApi, Variant } from '../lib';

export default function ProductPage() {
  const { slug } = useParams();
  const { data, error } = useApi<Product & { care?: string; variants: Variant[] }>(`/products/${slug}`);
  const all = useApi<{ items: (Product & { category: string })[] }>('/products');
  const [pick, setPick] = useState('');
  const [photo, setPhoto] = useState(0);
  const [msg, setMsg] = useState('');
  useEffect(() => { setPick(''); setPhoto(0); setMsg(''); }, [slug]);
  if (!data) return <Note text={error ?? 'Loading…'} />;
  const v = data.variants.find((x) => x._id === pick);
  const related = all.data?.items.filter((p) => p._id !== data._id).slice(0, 4) ?? [];
  const act = (path: string, body: unknown, done: (r: { saved?: boolean }) => string) =>
    api<{ saved?: boolean }>(path, body).then((r) => { setMsg(done(r)); window.dispatchEvent(new Event('cart')); }, (e: Error) => setMsg(e.message));
  return (
    <>
      <section className="wrap grid items-start gap-8 md:grid-cols-2">
        <div>
          <div className="aspect-[3/4] overflow-hidden rounded-3xl bg-beige">{data.images[photo] && <img src={data.images[photo]} alt={data.name} className="h-full w-full object-cover" />}</div>
          <div className="mt-3 flex gap-2 overflow-x-auto">
            {data.images.map((src, n) => <button key={src} onClick={() => setPhoto(n)} className={`h-20 w-16 shrink-0 overflow-hidden rounded-lg border-2 ${n === photo ? 'border-black' : 'border-transparent'}`}><img src={src} alt={`View ${n + 1}`} className="h-full w-full object-cover" /></button>)}
          </div>
        </div>
        <div className="card md:sticky md:top-40">
          <p className="text-sm text-neutral-500"><Link to="/shop">Shop</Link> / {data.name}</p>
          <h1 className="mt-2 font-display text-4xl">{data.name}</h1>
          <p className="my-3 text-3xl font-semibold">
            {v ? inr(v.salePrice ?? v.price) : data.minPrice ? `From ${inr(data.minPrice)}` : 'Coming soon'}
            {v?.salePrice && <><s className="ml-3 text-base font-normal text-neutral-500">{inr(v.price)}</s><span className="ml-2 text-base text-green-700">{Math.floor((1 - v.salePrice / v.price) * 100)}% off</span></>}
          </p>
          <p className="mb-2 font-medium">Select size and colour</p>
          <div className="flex flex-wrap gap-2">
            {data.variants.map((x) => <button key={x._id} disabled={!x.stock} onClick={() => setPick(x._id)} className={`rounded-full border px-4 py-2 disabled:line-through disabled:opacity-40 ${x._id === pick ? 'bg-black text-white' : 'hover:border-black'}`}>{x.size} · {x.color}</button>)}
          </div>
          {v && v.stock <= 5 && <p className="mt-2 text-red-700">Only {v.stock} left</p>}
          <div className="mt-5 flex flex-wrap gap-3">
            <button disabled={!v} className="btn flex-1" onClick={() => act('/cart', { variant: pick, qty: 1 }, () => 'Added to cart')}>{v ? 'Add to cart' : 'Choose a size'}</button>
            <button className="rounded-full border border-black px-5" onClick={() => act('/wishlist', { product: data._id }, (r) => (r.saved ? 'Saved to wishlist' : 'Removed from wishlist'))}>♡ Wishlist</button>
          </div>
          {msg && <p role="status" className="mt-3 font-medium">{msg}</p>}
          <p className="mt-6 whitespace-pre-line">{data.description}</p>
          {data.material && <p className="mt-3 text-neutral-600">Material: {data.material}</p>}
          {data.care && <p className="text-neutral-600">Care: {data.care}</p>}
        </div>
      </section>
      {related.length > 0 && <section className="wrap"><h2 className="title">You may also like</h2><Grid items={related} /></section>}
    </>
  );
}
