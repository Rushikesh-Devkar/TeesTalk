import { useSearchParams } from 'react-router-dom';
import { Category, Grid, Note, Product, useApi } from '../lib';
import CategoryPage from './CategoryPage';

export default function Shop() {
  const [params, setParams] = useSearchParams();
  const categorySlug = params.get('category');
  if (categorySlug) return <CategoryPage key={categorySlug} slug={categorySlug} />;
  const cats = useApi<Category[]>('/categories');
  const query = new URLSearchParams(params);
  for (const k of ['min', 'max']) { const v = query.get(k); if (v) query.set(k, String(Number(v) * 100)); }
  const list = useApi<{ items: Product[]; page: number; pages: number }>(`/products?${query}`);

  const set = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value); else next.delete(key);
    if (key !== 'page') next.delete('page');
    setParams(next, { replace: true });
  };
  const select = (key: string, label: string, options: [string, string][]) => (
    <select aria-label={label} value={params.get(key) ?? ''} onChange={(e) => set(key, e.target.value)} className="border p-2">
      <option value="">{label}</option>
      {options.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
    </select>
  );
  const input = (key: string, label: string, type = 'text') => (
    <input type={type} min={0} placeholder={label} aria-label={label} value={params.get(key) ?? ''} onChange={(e) => set(key, e.target.value)} className="w-32 border p-2" />
  );
  const page = list.data?.page ?? 1;

  return (
    <section className="mx-auto max-w-6xl px-6 py-8">
      <h1 className="mb-4 font-display text-4xl">Shop</h1>
      <div className="card mb-8 flex flex-wrap gap-2">
        {input('search', 'Search')}
        {select('category', 'All categories', cats.data?.map((c) => [c.slug, c.name]) ?? [])}
        {select('size', 'Size', ['S', 'M', 'L', 'XL', 'XXL'].map((s) => [s, s]))}
        {input('color', 'Colour')}
        {select('fit', 'Fit', [['regular', 'Regular'], ['oversized', 'Oversized']])}
        {input('min', 'Min ₹', 'number')}
        {input('max', 'Max ₹', 'number')}
        {select('sort', 'Newest', [['popular', 'Popular'], ['price_asc', 'Price: low to high'], ['price_desc', 'Price: high to low']])}
      </div>
      {list.data ? <Grid items={list.data.items} /> : <Note text={list.error ?? 'Loading…'} />}
      {list.data && list.data.pages > 1 && (
        <div className="mt-8 flex justify-center gap-4">
          <button disabled={page <= 1} onClick={() => set('page', String(page - 1))} className="disabled:opacity-30">Previous</button>
          <span>{page} / {list.data.pages}</span>
          <button disabled={page >= list.data.pages} onClick={() => set('page', String(page + 1))} className="disabled:opacity-30">Next</button>
        </div>
      )}
    </section>
  );
}
