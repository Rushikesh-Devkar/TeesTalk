import { ChangeEvent, DragEvent, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { send, upload, Full } from './common';

type Cat = { _id: string; name: string; slug: string; isVisible: boolean };
type Detail = { title: string; text: string };
type Settings = { announcement: string; heroImage: string; intro: string; buttonLabel: string; accent: string; details: Detail[] };
const defaults = (): Settings => ({ announcement: 'Free shipping on orders over ₹999 · Made for your everyday', intro: 'Made to move with you. Meet the pieces you’ll reach for every day.', buttonLabel: 'Shop the drop', accent: '#c8b49a', details: [{ title: 'Thoughtful fabric', text: 'Soft, breathable fabric made for everyday wear.' }, { title: 'A considered fit', text: 'Easy movement and a comfortable shape, all day long.' }, { title: 'Made to last', text: 'Quality stitching and colour that stays in rotation.' }] });
type RailProduct = Full & { hangerImage?: string; modelImage?: string; showOnRail?: boolean; railOrder?: number };

function ImageInput({ label, value, onChange, pngOnly = false }: { label: string; value: string; onChange: (url: string) => void; pngOnly?: boolean }) {
  const [busy, setBusy] = useState(false);
  const choose = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]; event.target.value = '';
    if (!file) return;
    if (pngOnly && file.type !== 'image/png') { alert('Please choose a PNG image.'); return; }
    setBusy(true);
    try { onChange(await upload(file)); } catch (error) { alert(error instanceof Error ? error.message : 'Image upload failed.'); }
    finally { setBusy(false); }
  };
  return <div className="flex flex-wrap items-center gap-3"><div className="flex h-28 w-24 items-center justify-center overflow-hidden rounded-xl bg-neutral-100">{value ? <img src={value} alt={`${label} preview`} loading="lazy" className="h-full w-full object-cover"/> : <span className="px-2 text-center text-xs text-neutral-500">No image yet</span>}</div><label className="btn cursor-pointer text-center text-sm">{busy ? 'Uploading…' : `Choose ${label.toLowerCase()}`}<input className="sr-only" type="file" accept={pngOnly ? "image/png" : "image/*"} disabled={busy} onChange={choose}/></label>{value && <button type="button" className="text-sm text-red-700 underline" onClick={() => onChange('')}>Remove image</button>}</div>;
}

export default function CategoryPageEditor() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const [category, setCategory] = useState<Cat>();
  const [settings, setSettings] = useState<Settings>(defaults);
  const [products, setProducts] = useState<RailProduct[]>([]);
  const [tab, setTab] = useState('Header');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');
  const [dragged, setDragged] = useState<string>();
  useEffect(() => {
    Promise.all([send<Cat[]>('/admin/categories', 'GET'), send<Settings>(`/admin/categories/${id}/page`, 'GET'), send<Full[]>('/admin/products', 'GET')]).then(([allCats, page, allProducts]) => {
      setCategory(allCats.find((item) => item._id === id)); setSettings({ ...defaults(), ...page, heroImage: page.heroImage ?? '' });
      setProducts(allProducts.filter((item) => item.category === id).map((item) => item as RailProduct).sort((a, b) => (a.railOrder ?? 0) - (b.railOrder ?? 0)));
    }, (error: Error) => setMessage(error.message)).finally(() => setLoading(false));
  }, [id]);
  const patchProduct = (productId: string, patch: Partial<RailProduct>) => setProducts((items) => items.map((item) => item._id === productId ? { ...item, ...patch } : item));
  const move = (from: number, to: number) => setProducts((items) => { if (to < 0 || to >= items.length) return items; const next = [...items]; const [item] = next.splice(from, 1); next.splice(to, 0, item); return next.map((product, index) => ({ ...product, railOrder: index })); });
  const dragOver = (event: DragEvent, productId: string) => { event.preventDefault(); if (!dragged || dragged === productId) return; const from = products.findIndex((item) => item._id === dragged); const to = products.findIndex((item) => item._id === productId); if (from >= 0 && to >= 0) move(from, to); };
  const save = async () => {
    setBusy(true); setMessage('');
    try {
      const updated = await send<Cat>(`/admin/categories/${id}`, 'PATCH', { name: category.name });
      setCategory(updated);
      await send(`/admin/categories/${id}/page`, 'PUT', settings);
      await Promise.all(products.map((product, index) => send(`/admin/products/${product._id}`, 'PATCH', { hangerImage: product.hangerImage ?? '', modelImage: product.modelImage ?? '', showOnRail: product.showOnRail ?? true, railOrder: index })));
      setMessage('Category page saved.');
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Could not save this category page.'); }
    finally { setBusy(false); }
  };
  if (loading) return <p className="card">Loading category page…</p>;
  if (!category) return <div className="card"><p>Category not found.</p><button className="underline" onClick={() => navigate('/admin/categories')}>Back to categories</button></div>;
  const tabs = ['Header', 'Hanger Rail', 'Details', 'Model Photos'];
  return <div className="grid gap-4"><div className="flex flex-wrap items-end justify-between gap-3"><div><button type="button" className="mb-2 text-sm underline" onClick={() => navigate('/admin/categories')}>← Categories</button><h1 className="title !mb-0">{category.name}</h1><p className="text-sm text-neutral-500">Edit this category page</p></div><div className="flex gap-2"><a className="rounded-full border px-4 py-2 text-sm" href={`/shop?category=${category.slug}`} target="_blank" rel="noreferrer">Preview page ↗</a><button className="btn" disabled={busy} onClick={save}>{busy ? 'Saving…' : 'Save'}</button></div></div>
    {message && <p role="status" className="card text-sm">{message}</p>}
    <nav className="flex gap-1 overflow-x-auto rounded-xl border bg-white p-1">{tabs.map((item) => <button key={item} type="button" className={`whitespace-nowrap rounded-lg px-4 py-2 text-sm ${tab === item ? 'bg-black text-white' : 'hover:bg-neutral-100'}`} onClick={() => setTab(item)}>{item}</button>)}</nav>
    {tab === 'Header' && <section className="card grid gap-4"><label className="grid gap-1 text-sm font-medium">Category heading<input className="field" minLength={2} value={category.name} onChange={(event) => setCategory({ ...category, name: event.target.value })}/></label><div className="grid gap-2"><strong className="text-sm">Category hero PNG (optional)</strong><p className="text-xs text-neutral-500">Transparent PNG artwork appears in the open right side. Leave empty to keep the current design.</p><ImageInput label="Category hero PNG" value={settings.heroImage || ''} pngOnly onChange={(heroImage) => setSettings({ ...settings, heroImage })}/></div><label className="grid gap-1 text-sm font-medium">Moving announcement<input className="field" maxLength={180} value={settings.announcement} onChange={(event) => setSettings({ ...settings, announcement: event.target.value })}/></label><label className="grid gap-1 text-sm font-medium">Short introduction<textarea className="field" rows={3} maxLength={240} value={settings.intro} onChange={(event) => setSettings({ ...settings, intro: event.target.value })}/></label><div className="grid gap-4 sm:grid-cols-2"><label className="grid gap-1 text-sm font-medium">Button label<input className="field" maxLength={40} value={settings.buttonLabel} onChange={(event) => setSettings({ ...settings, buttonLabel: event.target.value })}/></label><label className="grid gap-1 text-sm font-medium">Accent colour<input className="field h-12 p-1" type="color" value={settings.accent} onChange={(event) => setSettings({ ...settings, accent: event.target.value })}/></label></div></section>}
    {tab === 'Hanger Rail' && <section className="grid gap-3">{products.length ? products.map((product, index) => <article key={product._id} draggable onDragStart={() => setDragged(product._id)} onDragOver={(event) => dragOver(event, product._id)} onDragEnd={() => setDragged(undefined)} className={`card grid gap-3 sm:grid-cols-[80px_1fr_auto] ${dragged === product._id ? 'opacity-50' : ''}`}><div className="flex h-24 items-center justify-center rounded-lg bg-neutral-100"><img src={product.hangerImage || product.images[0] || ''} alt={`${product.name} hanger preview`} loading="lazy" className="h-full w-full object-contain"/></div><div className="grid content-start gap-2"><strong>{product.name}</strong><ImageInput label="Hanger image" value={product.hangerImage ?? ''} onChange={(hangerImage) => patchProduct(product._id, { hangerImage })}/><label className="text-sm"><input type="checkbox" checked={product.showOnRail !== false} onChange={(event) => patchProduct(product._id, { showOnRail: event.target.checked })}/> Show on rail</label><p className="text-xs text-neutral-500">Drag this card to change the order.</p></div><div className="flex gap-1 sm:flex-col"><button className="rounded-full border px-3 py-1 text-xs" disabled={!index} onClick={() => move(index, index - 1)}>Move up</button><button className="rounded-full border px-3 py-1 text-xs" disabled={index === products.length - 1} onClick={() => move(index, index + 1)}>Move down</button></div></article>) : <p className="card text-sm text-neutral-600">No products in this category yet. Add products first.</p>}</section>}
    {tab === 'Details' && <section className="grid gap-3">{settings.details.map((detail, index) => <article className="card grid gap-3" key={index}><p className="text-xs font-semibold uppercase tracking-widest text-neutral-500">Highlight {index + 1}</p><label className="grid gap-1 text-sm font-medium">Title<input className="field" maxLength={50} value={detail.title} onChange={(event) => setSettings({ ...settings, details: settings.details.map((item, i) => i === index ? { ...item, title: event.target.value } : item) })}/></label><label className="grid gap-1 text-sm font-medium">Description<textarea className="field" rows={3} maxLength={180} value={detail.text} onChange={(event) => setSettings({ ...settings, details: settings.details.map((item, i) => i === index ? { ...item, text: event.target.value } : item) })}/></label></article>)}</section>}
    {tab === 'Model Photos' && <section className="grid gap-3"><p className="text-sm text-neutral-600">Choose an image for each product’s model row. Drag cards to set the photo order.</p>{products.length ? products.map((product, index) => <article key={product._id} draggable onDragStart={() => setDragged(product._id)} onDragOver={(event) => dragOver(event, product._id)} onDragEnd={() => setDragged(undefined)} className={`card grid gap-3 sm:grid-cols-[100px_1fr_auto] ${dragged === product._id ? 'opacity-50' : ''}`}><div className="flex h-32 items-center justify-center overflow-hidden rounded-lg bg-neutral-100"><img src={product.modelImage || product.images[0] || ''} alt={`${product.name} model preview`} loading="lazy" className="h-full w-full object-cover"/></div><div className="grid content-start gap-2"><strong>{product.name}</strong><ImageInput label="Model photo" value={product.modelImage ?? ''} onChange={(modelImage) => patchProduct(product._id, { modelImage })}/></div><button className="h-fit rounded-full border px-3 py-1 text-xs" disabled={!index} onClick={() => move(index, index - 1)}>Move up</button></article>) : <p className="card text-sm text-neutral-600">No model photos yet. Add products to this category first.</p>}</section>}
    <div className="flex justify-end"><button className="btn" disabled={busy} onClick={save}>{busy ? 'Saving…' : 'Save'}</button></div>
  </div>;
}
