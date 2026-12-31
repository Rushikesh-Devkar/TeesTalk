import { ChangeEvent, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { inr } from '../lib';
import { Cat, Full, send, upload } from './common';

type Entry = {
  product: string;
  frontImage: string;
  backImage: string;
  hangerImage: string;
  isVisible: boolean;
  relatedProducts: string[];
};
type Settings = { heading: string; scrollSpeedMs: number; pauseDurationMs: number; items: Entry[] };
const empty = (): Settings => ({ heading: 'Hanging Collection', scrollSpeedMs: 900, pauseDurationMs: 2000, items: [] });

export default function ShowcaseSettings() {
  const [settings, setSettings] = useState<Settings>(empty);
  const [products, setProducts] = useState<Full[]>([]);
  const [categories, setCategories] = useState<Cat[]>([]);
  const [adding, setAdding] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');

  useEffect(() => {
    Promise.all([
      send<Settings>('/showcase/admin', 'GET'),
      send<Full[]>('/admin/products', 'GET'),
      send<Cat[]>('/admin/categories', 'GET'),
    ]).then(([config, allProducts, allCategories]) => {
      setSettings(config);
      setProducts(allProducts);
      setCategories(allCategories);
    }, (reason: Error) => setError(reason.message)).finally(() => setLoading(false));
  }, []);

  const productById = new Map(products.map((product) => [product._id, product]));
  const categoryById = new Map(categories.map((category) => [category._id, category.name]));
  const available = products.filter((product) => product.isPublished && !settings.items.some((item) => item.product === product._id));
  const updateEntry = (index: number, patch: Partial<Entry>) => setSettings((current) => ({
    ...current,
    items: current.items.map((item, i) => i === index ? { ...item, ...patch } : item),
  }));
  const move = (index: number, by: number) => setSettings((current) => {
    const target = index + by;
    if (target < 0 || target >= current.items.length) return current;
    const items = [...current.items];
    [items[index], items[target]] = [items[target], items[index]];
    return { ...current, items };
  });
  const add = () => {
    if (!adding) return;
    setSettings((current) => ({
      ...current,
      items: [...current.items, { product: adding, frontImage: '', backImage: '', hangerImage: '', isVisible: true, relatedProducts: [] }],
    }));
    setAdding('');
  };
  const image = async (event: ChangeEvent<HTMLInputElement>, index: number, field: 'frontImage' | 'backImage' | 'hangerImage') => {
    const file = event.target.files?.[0];
    if (!file) return;
    event.target.value = '';
    if (!['image/png', 'image/webp'].includes(file.type)) {
      setError('Please choose a transparent PNG or WebP image.');
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      setError('Images must be smaller than 8 MB.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const url = await upload(file);
      updateEntry(index, { [field]: url });
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Image upload failed.');
    } finally { setBusy(false); }
  };
  const save = async () => {
    setBusy(true);
    setError('');
    setStatus('');
    try {
      setSettings(await send<Settings>('/showcase/admin', 'PUT', settings));
      setStatus('Hanging Collection settings saved.');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not save the showcase.');
    } finally { setBusy(false); }
  };

  if (loading) return <p className="card">Loading Hanging Collection settings…</p>;
  return (
    <>
      <h1 className="title">Hanging Collection</h1>
      <p className="mb-4 text-sm text-neutral-600">Add a published product below. Its Front, Back, and Hanger image upload buttons appear on its card. Choose transparent PNG or WebP files, then save your changes. Removing an item here never deletes the product.</p>
      {status && <p role="status" className="mb-3 text-green-700">{status}</p>}
      {error && <p role="alert" className="mb-3 text-red-700">{error}</p>}

      <section className="card mb-4 grid gap-4 md:grid-cols-3">
        <label className="text-sm font-medium">Heading
          <input maxLength={80} value={settings.heading} onChange={(event) => setSettings({ ...settings, heading: event.target.value })} className="field mt-1" />
        </label>
        <label className="text-sm font-medium">Movement duration (ms)
          <input type="number" min={300} max={5000} step={100} value={settings.scrollSpeedMs} onChange={(event) => setSettings({ ...settings, scrollSpeedMs: Number(event.target.value) })} className="field mt-1" />
        </label>
        <label className="text-sm font-medium">Pause duration (ms)
          <input type="number" min={0} max={10000} step={100} value={settings.pauseDurationMs} onChange={(event) => setSettings({ ...settings, pauseDurationMs: Number(event.target.value) })} className="field mt-1" />
        </label>
      </section>

      <div className="card mb-4 flex flex-wrap items-end gap-2">
        <label className="grid gap-1 text-sm font-medium">Add a product
          <select value={adding} onChange={(event) => setAdding(event.target.value)} className="field min-w-64">
            <option value="">Choose a published product</option>
            {available.map((product) => <option key={product._id} value={product._id}>{product.name}</option>)}
          </select>
        </label>
        <button type="button" className="btn" disabled={!adding} onClick={add}>Add to showcase</button>
        {available.length === 0 && <p className="w-full text-sm text-neutral-600">
          {products.length === 0
            ? <>There are no products yet. <Link className="underline" to="/admin/products/new">Create a product</Link>, add its sizes and stock, and publish it first.</>
            : products.some((product) => !product.isPublished)
              ? <>No other products are published yet. Publish one under <Link className="underline" to="/admin/products">Products</Link> first.</>
              : 'All published products are already in the showcase. Publish another product to add more.'}
        </p>}
      </div>

      <div className="grid gap-4">
        {settings.items.length === 0 && <p className="card text-sm text-neutral-600">No products added yet. Select a published product above and click <strong>Add to showcase</strong>. Its image upload buttons will then appear here.</p>}
        {settings.items.map((entry, index) => {
          const product = productById.get(entry.product);
          if (!product) return <p key={entry.product} role="alert" className="card text-red-700">A selected product was deleted. Remove it from the showcase before saving.</p>;
          const category = categoryById.get(product.category) ?? 'Uncategorised';
          return (
            <section key={entry.product} className="card grid gap-4 lg:grid-cols-[150px_1fr]">
              <div className="flex h-44 items-center justify-center overflow-hidden rounded-xl bg-neutral-100 p-2">
                {entry.hangerImage || entry.frontImage || product.images[0]
                  ? <img src={entry.hangerImage || entry.frontImage || product.images[0]} alt={`${product.name} preview`} loading="lazy" className="max-h-full max-w-full object-contain" />
                  : <span className="text-sm text-neutral-500">No showcase image uploaded</span>}
              </div>
              <div className="grid content-start gap-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="font-semibold">{product.name}</h2>
                    <p className="text-sm text-neutral-600">{category} · {product.minPrice ? inr(product.minPrice) : 'Price not set'} · {product.variants.map((variant) => variant.size).filter((size, i, sizes) => sizes.indexOf(size) === i).join(', ') || 'No sizes'} · {product.variants.reduce((sum, variant) => sum + variant.stock, 0)} in stock</p>
                    <p className="mt-1 text-xs text-neutral-500">Edit name, category, prices, sizes, and stock under Products.</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button type="button" className="rounded-full border px-3 py-1 text-sm" disabled={index === 0} onClick={() => move(index, -1)}>Move up</button>
                    <button type="button" className="rounded-full border px-3 py-1 text-sm" disabled={index === settings.items.length - 1} onClick={() => move(index, 1)}>Move down</button>
                    <button type="button" className="rounded-full border px-3 py-1 text-sm" onClick={() => updateEntry(index, { isVisible: !entry.isVisible })}>{entry.isVisible ? 'Hide' : 'Show'}</button>
                    <button type="button" className="rounded-full border border-red-300 px-3 py-1 text-sm text-red-700" onClick={() => setSettings((current) => ({ ...current, items: current.items.filter((_, i) => i !== index) }))}>Remove</button>
                  </div>
                </div>
                <div className="grid gap-3 sm:grid-cols-3">
                  {([['frontImage', 'Front'], ['backImage', 'Back'], ['hangerImage', 'Hanger']] as const).map(([field, label]) => (
                    <div key={field} className="grid content-start gap-2 rounded-xl border p-3">
                      <span className="text-sm font-semibold">{label} image</span>
                      <div className="flex h-28 items-center justify-center overflow-hidden rounded-lg bg-neutral-100 p-2">
                        {entry[field]
                          ? <img src={entry[field]} alt={`${product.name} ${label.toLowerCase()} preview`} loading="lazy" className="max-h-full max-w-full object-contain" />
                          : <span className="text-xs text-neutral-500">{label === 'Front' ? 'Required for the rail' : 'Optional'}</span>}
                      </div>
                      <label className={`btn cursor-pointer text-center text-sm ${busy ? 'pointer-events-none opacity-50' : ''}`}>
                        {busy ? 'Uploading…' : `Upload ${label} PNG/WebP`}
                        <input type="file" accept="image/png,image/webp" disabled={busy} onChange={(event) => image(event, index, field)} className="sr-only" />
                      </label>
                      {entry[field] && <button type="button" className="justify-self-start text-xs text-red-700 underline" onClick={() => updateEntry(index, { [field]: '' })}>Remove image</button>}
                    </div>
                  ))}
                </div>
                <label className="grid gap-1 text-sm font-medium">Related products
                  <select multiple value={entry.relatedProducts} onChange={(event) => updateEntry(index, { relatedProducts: Array.from(event.target.selectedOptions, (option) => option.value) })} className="field min-h-24">
                    {products.filter((candidate) => candidate.isPublished && candidate._id !== entry.product).map((candidate) => <option key={candidate._id} value={candidate._id}>{candidate.name}</option>)}
                  </select>
                  <span className="text-xs font-normal text-neutral-500">Use Ctrl/Cmd to select more than one.</span>
                </label>
              </div>
            </section>
          );
        })}
        {settings.items.length === 0 && <p className="card text-neutral-600">No products are in the showcase yet.</p>}
      </div>
      <button type="button" className="btn mt-4" disabled={busy} onClick={save}>{busy ? 'Saving…' : 'Save Hanging Collection'}</button>
    </>
  );
}
