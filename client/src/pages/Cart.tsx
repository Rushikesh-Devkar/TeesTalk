import { FormEvent, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api, inr, Note } from '../lib';

type Item = { variant: string; name: string; image?: string; size: string; color: string; price: number; qty: number; stock: number };
type CartData = { items: Item[]; subtotal: number; shipping: number; total: number };

export default function Cart() {
  const [cart, setCart] = useState<CartData>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const go = useNavigate();
  useEffect(() => { api<CartData>('/cart').then(setCart, (e: Error) => setError(e.message)); }, []);
  const run = async (action: () => Promise<void>) => {
    setBusy(true); setError('');
    try { await action(); window.dispatchEvent(new Event('cart')); } catch (e) { setError((e as Error).message); }
    setBusy(false);
  };
  const order = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const body: Record<string, string> = {};
    new FormData(e.currentTarget).forEach((v, k) => { body[k] = String(v); });
    run(async () => { await api('/orders', body); go('/orders'); });
  };

  if (!cart) return <div className="wrap"><Note text={error || 'Loading…'} />{error && <p className="text-center"><Link to="/account" className="btn">Log in</Link></p>}</div>;
  if (!cart.items.length) return <div className="wrap text-center"><Note text="Your cart is empty." /><Link to="/shop" className="btn">Start shopping</Link></div>;
  return (
    <section className="wrap grid items-start gap-6 md:grid-cols-2">
      <div className="card">
        <h1 className="title">Your cart</h1>
        {cart.items.map((i) => (
          <div key={i.variant} className="flex gap-3 border-b py-3">
            <div className="h-20 w-16 shrink-0 overflow-hidden rounded bg-beige">{i.image && <img src={i.image} alt="" className="h-full w-full object-cover" />}</div>
            <div className="flex-1">
              <p className="font-medium">{i.name}</p>
              <p className="text-sm text-neutral-600">{i.size} · {i.color} · {inr(i.price)}</p>
              <select aria-label="Quantity" disabled={busy} value={i.qty} onChange={(e) => run(async () => setCart(await api<CartData>('/cart', { variant: i.variant, qty: Number(e.target.value) })))} className="field mt-1 !w-auto">
                {Array.from({ length: Math.max(i.qty, Math.min(10, i.stock)) }, (_, n) => <option key={n + 1}>{n + 1}</option>)}
                <option value={0}>Remove</option>
              </select>
            </div>
          </div>
        ))}
        <p className="mt-4">Subtotal: {inr(cart.subtotal)}<br />Shipping: {inr(cart.shipping)}</p>
        <p className="text-xl font-semibold">Total: {inr(cart.total)}</p>
      </div>
      <form onSubmit={order} className="card grid gap-3">
        <h2 className="title">Delivery address</h2>
        {[['name', 'Full name'], ['phone', 'Mobile number'], ['line1', 'House, street, area'], ['city', 'City'], ['state', 'State'], ['pincode', 'PIN code']].map(([n, l]) => <input key={n} name={n} placeholder={l} aria-label={l} required className="field" />)}
        {error && <p role="alert" className="text-red-700">{error}</p>}
        <button disabled={busy} className="btn">Place order · Cash on Delivery</button>
      </form>
    </section>
  );
}
