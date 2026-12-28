import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

export type Category = { _id: string; name: string; slug: string; image?: string };
export type Product = { _id: string; name: string; slug: string; minPrice: number; images: string[]; description: string; material?: string; fit?: string };
export type Variant = { _id: string; size: string; color: string; price: number; salePrice?: number; stock: number };
export type User = { id: string; name: string; email: string };

export const inr = (paise: number) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(paise / 100);

export async function api<T>(path: string, body?: unknown): Promise<T> {
  const res = await fetch(`/api/v1${path}`, body === undefined ? undefined : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const data = res.status === 204 ? null : await res.json().catch(() => null);
  if (!res.ok) throw new Error(data?.message ?? 'Could not reach the server');
  return data as T;
}

export function useApi<T>(path: string) {
  const [state, set] = useState<{ path?: string; data?: T; error?: string }>({});
  useEffect(() => {
    let live = true;
    api<T>(path).then((data) => live && set({ path, data }), (e: Error) => live && set({ path, error: e.message }));
    return () => { live = false; };
  }, [path]);
  return state.path === path ? state : {};
}

export const Note = ({ text }: { text: string }) => <p className="py-12 text-center text-neutral-600">{text}</p>;

export function Grid({ items }: { items: Product[] }) {
  if (!items.length) return <Note text="No products here yet." />;
  return (
    <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
      {items.map((p) => (
        <Link key={p._id} to={`/product/${p.slug}`} className="group">
          <div className="aspect-[3/4] overflow-hidden rounded-2xl bg-beige shadow-sm transition group-hover:shadow-xl">
            {p.images[0] && <img src={p.images[0]} alt={p.name} loading="lazy" className="h-full w-full object-cover transition group-hover:scale-105" />}
          </div>
          <h3 className="mt-3 truncate font-medium">{p.name}</h3>
          <p className="font-semibold">{p.minPrice ? inr(p.minPrice) : 'Coming soon'}</p>
        </Link>
      ))}
    </div>
  );
}
