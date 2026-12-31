import { FormEvent, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Cat, empty, Full, Row, row, send, upload } from './common';

function ProductImage({ label, value, set }: { label: string; value: string; set: (value: string) => void }) {
  const [busy, setBusy] = useState(false);
  return <div className="grid gap-2 rounded-xl border p-3"><span className="text-sm font-semibold">{label}</span><div className="flex h-36 items-center justify-center overflow-hidden rounded-lg bg-neutral-100">{value ? <img src={value} alt={`${label} preview`} loading="lazy" className="h-full w-full object-contain"/> : <span className="text-xs text-neutral-500">No image uploaded</span>}</div><label className="btn cursor-pointer text-center text-sm">{busy ? 'Uploading…' : `Upload ${label.toLowerCase()}`}<input className="sr-only" type="file" accept="image/*" disabled={busy} onChange={async (event) => { const file = event.target.files?.[0]; event.target.value = ''; if (!file) return; setBusy(true); try { set(await upload(file)); } catch (error) { alert(error instanceof Error ? error.message : 'Upload failed'); } finally { setBusy(false); } }}/></label>{value && <button type="button" className="justify-self-start text-xs text-red-700 underline" onClick={() => set('')}>Remove image</button>}</div>;
}

export default function ProductForm({ cats, items, reload }: { cats: Cat[]; items: Full[]; reload: () => Promise<void> }) {
  const { id } = useParams();
  const go = useNavigate();
  const [form, setForm] = useState(empty);
  const [rows, setRows] = useState<Row[]>([row()]);
  const [editing, setEditing] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const run = async (action: () => Promise<unknown>, done = '') => {
    setBusy(true); setMsg('');
    try { await action(); setMsg(done); } catch (e) { setMsg((e as Error).message); }
    setBusy(false);
  };
  const save = (e: FormEvent) => {
    e.preventDefault();
    run(async () => {
      const { fit, ...rest } = form;
      const body = { ...rest, ...(fit && { fit }) };
      const saved = await send<{ _id: string }>(editing ? `/admin/products/${editing}` : '/admin/products', editing ? 'PATCH' : 'POST', body);
      setEditing(saved._id);
      const done = [...rows];
      for (const [n, r] of rows.entries()) {
        const v = { size: r.size, color: r.color, sku: r.sku, price: Math.round(Number(r.price) * 100), salePrice: r.salePrice ? Math.round(Number(r.salePrice) * 100) : null, stock: Number(r.stock) };
        const res = await send<{ _id: string }>(r._id ? `/admin/variants/${r._id}` : `/admin/products/${saved._id}/variants`, r._id ? 'PATCH' : 'POST', v);
        done[n] = { ...r, _id: res._id };
        setRows([...done]);
      }
      await reload();
      go('/admin/products');
    }, 'Product saved');
  };

  const edit = (p: Full) => {
    setEditing(p._id);
    setForm({ name: p.name, category: p.category, description: p.description, material: p.material ?? '', care: p.care ?? '', fit: p.fit ?? '', isPublished: p.isPublished, isFeatured: !!p.isFeatured, isBestseller: !!p.isBestseller, images: p.images, hangerImage: p.hangerImage ?? '', modelImage: p.modelImage ?? '', showOnRail: p.showOnRail !== false, railOrder: p.railOrder ?? 0 });
    setRows(p.variants.length ? p.variants.map((v) => ({ _id: v._id, size: v.size, color: v.color, sku: v.sku, price: String(v.price / 100), salePrice: v.salePrice ? String(v.salePrice / 100) : '', stock: String(v.stock) })) : [row()]);
      };

  useEffect(() => { const p = items.find((x) => x._id === id); if (p) edit(p); }, [id, items.length]);
  const text = (k: 'name' | 'material' | 'care', label: string, required = false) => (
    <label className="text-sm font-medium">{label}<input required={required} value={form[k]} onChange={(e) => setForm({ ...form, [k]: e.target.value })} className="field mt-1" /></label>
  );
  const setRow = (n: number, k: keyof Row, v: string) => setRows(rows.map((r, i) => (i === n ? { ...r, [k]: v } : r)));
  return (
      <form onSubmit={save} className="card grid gap-4">
        <h2 className="title">{editing ? 'Edit product' : 'Add product'}</h2>
        <div className="grid gap-3 md:grid-cols-2">
          {text('name', 'Product name', true)}
          <label className="text-sm font-medium">Category
            <select required value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="field mt-1">
              <option value="">Select</option>{cats.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
            </select>
          </label>
          {text('material', 'Material')}
          <label className="text-sm font-medium">Fit
            <select value={form.fit} onChange={(e) => setForm({ ...form, fit: e.target.value })} className="field mt-1"><option value="">Not set</option><option value="regular">Regular</option><option value="oversized">Oversized</option></select>
          </label>
          {text('care', 'Wash care')}
        </div>
        <label className="text-sm font-medium">Description
          <textarea required minLength={10} rows={4} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="field mt-1" />
        </label>

        <h3 className="font-semibold">Photos (max 8)</h3>
        <input type="file" accept="image/*" multiple disabled={busy || form.images.length >= 8} onChange={(e) => {
          const files = Array.from(e.target.files ?? []).slice(0, 8 - form.images.length);
          e.target.value = '';
          run(async () => { for (const f of files) { const url = await upload(f); setForm((old) => ({ ...old, images: [...old.images, url] })); } }, 'Photos uploaded');
        }} />
        <div className="flex flex-wrap gap-2">
          {form.images.map((src) => (
            <div key={src} className="text-center text-sm"><img src={src} alt="" className="h-24 w-20 rounded-lg object-cover" />
              <button type="button" className="text-red-700" onClick={() => setForm({ ...form, images: form.images.filter((x) => x !== src) })}>Remove</button></div>
          ))}
        </div>

        <h3 className="font-semibold">Sizes, price and stock</h3>
        {rows.map((r, n) => (
          <div key={r._id ?? n} className="grid grid-cols-2 gap-2 md:grid-cols-7">
            <select aria-label="Size" value={r.size} onChange={(e) => setRow(n, 'size', e.target.value)} className="field">{['S', 'M', 'L', 'XL', 'XXL'].map((s) => <option key={s}>{s}</option>)}</select>
            {([['color', 'Colour'], ['sku', 'SKU'], ['price', 'MRP ₹'], ['salePrice', 'Price ₹'], ['stock', 'Stock']] as const).map(([k, l]) => (
              <input key={k} placeholder={l} aria-label={l} required={k !== 'salePrice'} type={k === 'color' || k === 'sku' ? 'text' : 'number'} min={0} step={k === 'stock' ? 1 : 'any'} value={r[k]} onChange={(e) => setRow(n, k, e.target.value)} className="field" />
            ))}
            <button type="button" disabled={busy || rows.length === 1} className="text-red-700 disabled:opacity-30" onClick={() => run(async () => { if (r._id) await send(`/admin/variants/${r._id}`, 'DELETE'); setRows(rows.filter((_, i) => i !== n)); await reload(); })}>Remove</button>
          </div>
        ))}
        <p className="text-xs text-neutral-500">MRP is the list price. Price is the amount customers pay; leave Price empty to use the MRP.</p>
        <button type="button" className="justify-self-start underline" onClick={() => setRows([...rows, row()])}>+ Add another size</button>

        <h3 className="font-semibold">Hanger and model photos</h3>
        <div className="grid gap-3 sm:grid-cols-2"><ProductImage label="Hanger image" value={form.hangerImage} set={(hangerImage) => setForm({ ...form, hangerImage })}/><ProductImage label="Model image" value={form.modelImage} set={(modelImage) => setForm({ ...form, modelImage })}/></div>
        <div className="grid gap-3 sm:grid-cols-2"><label className="text-sm"><input type="checkbox" checked={form.showOnRail} onChange={(event) => setForm({ ...form, showOnRail: event.target.checked })}/> Show on hanger rail</label><label className="grid gap-1 text-sm font-medium">Display order<input type="number" min={0} value={form.railOrder} onChange={(event) => setForm({ ...form, railOrder: Number(event.target.value) })} className="field"/></label></div>

        <div className="flex flex-wrap gap-4">
          {([['isPublished', 'Publish on website'], ['isFeatured', 'Featured'], ['isBestseller', 'Bestseller']] as const).map(([k, l]) => (
            <label key={k}><input type="checkbox" checked={form[k]} onChange={(e) => setForm({ ...form, [k]: e.target.checked })} /> {l}</label>
          ))}
        </div>
        <div className="flex gap-4">
          <button disabled={busy} className="btn">{busy ? 'Please wait…' : 'Save product'}</button>
          {<button type="button" onClick={() => go('/admin/products')} className="underline">Cancel</button>}
        </div>
        {msg && <p className="font-medium">{msg}</p>}
      </form>
  );
}
