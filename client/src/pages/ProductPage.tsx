import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api, Grid, inr, Note, Product, useApi, Variant } from '../lib';

type ShowcaseData = { items: { product: { _id: string }; frontImage: string; backImage: string; relatedProducts: (Product & { category?: string })[] }[] };

export default function ProductPage() {
  const { slug } = useParams();
  const go = useNavigate();
  const { data, error } = useApi<Product & { care?: string; variants: Variant[] }>(`/products/${slug}`);
  const all = useApi<{ items: (Product & { category: string })[] }>('/products');
  const showcase = useApi<ShowcaseData>('/showcase');
  const [pick, setPick] = useState('');
  const [photo, setPhoto] = useState(0);
  const [showBack, setShowBack] = useState(false);
  const [msg, setMsg] = useState('');
  useEffect(() => { setPick(''); setPhoto(0); setShowBack(false); setMsg(''); }, [slug]);
  if (!data) return <Note text={error ?? 'Loading…'} />;
  const v = data.variants.find((x) => x._id === pick);
  const showcaseItem = showcase.data?.items.find((item) => item.product._id === data._id);
  const frontImage = showcaseItem?.frontImage || data.images[0];
  const backImage = showcaseItem?.backImage || data.images[1];
  const photos = showcaseItem ? [frontImage, ...data.images.filter((src) => src !== frontImage && src !== backImage)] : data.images;
  const related = showcaseItem ? showcaseItem.relatedProducts : all.data?.items.filter((p) => p._id !== data._id).slice(0, 4) ?? [];
  const act = (path: string, body: unknown, done: (r: { saved?: boolean }) => string) =>
    api<{ saved?: boolean }>(path, body).then((r) => { setMsg(done(r)); window.dispatchEvent(new Event('cart')); }, (e: Error) => setMsg(e.message));
  const buyNow = async () => {
    if (!v) return;
    setMsg('');
    try {
      await api('/cart', { variant: pick, qty: 1 });
      window.dispatchEvent(new Event('cart'));
      go('/cart');
    } catch (reason) {
      setMsg(reason instanceof Error ? reason.message : 'Could not start checkout.');
    }
  };
  return (
    <>
      <section className="wrap grid items-start gap-8 md:grid-cols-2">
        <div>
          <div className="aspect-[3/4] overflow-hidden rounded-3xl bg-beige">{(showBack ? backImage : photos[photo]) && <img src={showBack ? backImage : photos[photo]} alt={`${data.name} ${showBack ? 'back' : 'front'}`} className="h-full w-full object-cover" />}</div>
          {showcaseItem && backImage && <div className="mt-3 flex gap-2">
            <button type="button" className={`rounded-full border px-4 py-2 ${!showBack ? 'bg-black text-white' : ''}`} onClick={() => { setShowBack(false); setPhoto(0); }}>Front</button>
            <button type="button" className={`rounded-full border px-4 py-2 ${showBack ? 'bg-black text-white' : ''}`} onClick={() => setShowBack(true)}>Back</button>
          </div>}
          <div className="mt-3 flex gap-2 overflow-x-auto">
            {photos.map((src, n) => <button key={src} onClick={() => { setPhoto(n); setShowBack(false); }} className={`h-20 w-16 shrink-0 overflow-hidden rounded-lg border-2 ${n === photo && !showBack ? 'border-black' : 'border-transparent'}`}><img src={src} alt={`View ${n + 1}`} loading="lazy" className="h-full w-full object-cover" /></button>)}
          </div>
        </div>
        <div className="card md:sticky md:top-40">
          <p className="text-sm text-neutral-500"><Link to="/shop">Shop</Link> / {data.name}</p>
          <h1 className="mt-2 font-display text-4xl">{data.name}</h1>
          <p className="my-3 text-3xl font-semibold">
            {v ? inr(v.salePrice ?? v.price) : data.minPrice ? `From ${inr(data.minPrice)}` : 'Coming soon'}
            {v?.salePrice && <><s className="ml-3 text-base font-normal text-neutral-500">{inr(v.price)}</s><span className="ml-2 text-base text-green-700">{Math.floor((1 - v.salePrice / v.price) * 100)}% off</span></>}
          </p>
          <p className="mb-2 font-medium">{showcaseItem ? 'Select size' : 'Select size and colour'}</p>
          <div className="flex flex-wrap gap-2">
            {showcaseItem ? ['S', 'M', 'L', 'XL'].map((size) => {
              const sizeVariants = data.variants.filter((variant) => variant.size === size);
              const available = sizeVariants.find((variant) => variant.stock > 0);
              return <button key={size} disabled={!available} onClick={() => setPick(available?._id ?? '')} className={`rounded-full border px-4 py-2 disabled:line-through disabled:opacity-40 ${available?._id === pick ? 'bg-black text-white' : 'hover:border-black'}`}>{size}</button>;
            }) : data.variants.map((x) => <button key={x._id} disabled={!x.stock} onClick={() => setPick(x._id)} className={`rounded-full border px-4 py-2 disabled:line-through disabled:opacity-40 ${x._id === pick ? 'bg-black text-white' : 'hover:border-black'}`}>{x.size} · {x.color}</button>)}
          </div>
          {v && v.stock <= 5 && <p className="mt-2 text-red-700">Only {v.stock} left</p>}
          <div className="mt-5 flex flex-wrap gap-3">
            <button disabled={!v} className="btn flex-1" onClick={() => act('/cart', { variant: pick, qty: 1 }, () => 'Added to cart')}>{v ? 'Add to cart' : 'Choose a size'}</button>
            <button disabled={!v} className="rounded-full border border-black px-5 disabled:opacity-40" onClick={buyNow}>Buy Now</button>
            <button className="rounded-full border border-black px-5" onClick={() => act('/wishlist', { product: data._id }, (r) => (r.saved ? 'Saved to wishlist' : 'Removed from wishlist'))}>♡ Wishlist</button>
          </div>
          {msg && <p role="status" className="mt-3 font-medium">{msg}</p>}
          <p className="mt-6 whitespace-pre-line">{data.description}</p>
          {data.material && <p className="mt-3 text-neutral-600">Material: {data.material}</p>}
          {data.care && <p className="text-neutral-600">Care: {data.care}</p>}
        </div>
      </section>
      {related.length > 0 && <section className="wrap"><h2 className="title">Related Products</h2><Grid items={related} /></section>}
    </>
  );
}
