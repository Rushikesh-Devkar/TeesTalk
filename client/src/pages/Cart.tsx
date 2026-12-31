import { FormEvent, useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { api, inr, Note } from '../lib';

type Item = { variant: string; name: string; image?: string; size: string; color: string; price: number; qty: number; stock: number };
type CartData = { items: Item[]; subtotal: number; shipping: number; total: number };
type PaymentMode = 'COD' | 'Cashfree';

declare global {
  interface Window {
    Cashfree?: (options: { mode: 'sandbox' | 'production' }) => {
      checkout: (options: { paymentSessionId: string; redirectTarget: '_self' }) => Promise<{ error?: { message: string } } | void>;
    };
  }
}

export default function Cart() {
  const [cart, setCart] = useState<CartData>();
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [payment, setPayment] = useState<PaymentMode>('COD');
  const [location, setLocation] = useState({ latitude: '', longitude: '' });
  const [locationMessage, setLocationMessage] = useState('');
  const [searchParams, setSearchParams] = useSearchParams();
  const go = useNavigate();
  useEffect(() => { api<CartData>('/cart').then(setCart, (e: Error) => setError(e.message)); }, []);
  const cashfreeOrderId = searchParams.get('cashfreeOrderId');
  useEffect(() => {
    if (!cashfreeOrderId) return;
    setBusy(true);
    api<{ paid: boolean }>('/payments/cashfree/confirm', { orderId: cashfreeOrderId }).then(async ({ paid }) => {
      setNotice(paid ? 'Payment received. Your order is confirmed.' : 'Payment has not been confirmed yet. Your cart is still available.');
      setCart(await api<CartData>('/cart'));
      await setSearchParams({}, { replace: true });
    }, (reason: Error) => setError(reason.message)).finally(() => setBusy(false));
  }, [cashfreeOrderId, setSearchParams]);
  const run = async (action: () => Promise<void>) => {
    setBusy(true); setError('');
    try { await action(); window.dispatchEvent(new Event('cart')); } catch (e) { setError((e as Error).message); }
    setBusy(false);
  };
  const order = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fields: Record<string, string> = {};
    new FormData(e.currentTarget).forEach((v, k) => { fields[k] = String(v); });
    const { latitude, longitude, ...address } = fields;
    run(async () => {
      if (payment === 'COD') {
        await api('/orders', { ...address, deliveryLocation: { latitude: Number(latitude), longitude: Number(longitude) } });
        go('/orders');
        return;
      }
      if (!window.Cashfree) throw new Error('Secure payment is still loading. Please try again.');
      const checkout = await api<{ paymentSessionId: string; orderId: string; mode: 'sandbox' | 'production' }>('/payments/cashfree', { address });
      const cashfree = window.Cashfree({ mode: checkout.mode });
      const result = await cashfree.checkout({ paymentSessionId: checkout.paymentSessionId, redirectTarget: '_self' });
      if (result?.error) throw new Error(result.error.message);
    });
  };
  const locate = () => {
    setLocationMessage('');
    if (!navigator.geolocation) { setLocationMessage('Location is unavailable in this browser. Enter the coordinates manually.'); return; }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setLocation({ latitude: coords.latitude.toFixed(6), longitude: coords.longitude.toFixed(6) });
        setLocationMessage('Location added. Confirm it matches the delivery address.');
      },
      () => setLocationMessage('Could not read location. Enter the delivery coordinates manually.'),
      { enableHighAccuracy: true, timeout: 10000 },
    );
  };

  if (!cart) return <div className="wrap">{notice && <p role="status" className="mb-3 text-center text-green-700">{notice}</p>}<Note text={error || 'Loading…'} />{error && <p className="text-center"><Link to="/account" className="btn">Log in</Link></p>}</div>;
  if (!cart.items.length) return <div className="wrap text-center">{notice && <p role="status" className="mb-3 text-green-700">{notice}</p>}<Note text="Your cart is empty." /><Link to="/shop" className="btn">Start shopping</Link></div>;
  return (
    <section className="wrap grid items-start gap-6 md:grid-cols-2">
      {notice && <p role="status" className="card text-green-700 md:col-span-2">{notice}</p>}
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
        <h2 className="title">Checkout</h2>
        <p className="text-sm text-neutral-600">Delivery is currently available in Maharashtra only.</p>
        {[['name', 'Full name'], ['phone', 'Mobile number'], ['line1', 'House, street, area'], ['city', 'City']].map(([n, l]) => <input key={n} name={n} placeholder={l} aria-label={l} required className="field" />)}
        <select name="state" aria-label="State" required defaultValue="Maharashtra" className="field"><option value="Maharashtra">Maharashtra</option></select>
        <input name="pincode" placeholder="PIN code" aria-label="PIN code" inputMode="numeric" required className="field" />
        <fieldset className="grid gap-2">
          <legend className="font-medium">Payment method</legend>
          <label className="flex items-center gap-2"><input type="radio" name="paymentMethod" checked={payment === 'COD'} onChange={() => setPayment('COD')} /> Cash on Delivery (within 20 km)</label>
          <label className="flex items-center gap-2"><input type="radio" name="paymentMethod" checked={payment === 'Cashfree'} onChange={() => setPayment('Cashfree')} /> Pay online securely with Cashfree</label>
        </fieldset>
        {payment === 'COD' && <>
          <p className="text-sm text-neutral-600">Cash on Delivery is available only within 20 km of our dispatch point. Confirm the delivery address location below.</p>
          <button type="button" className="justify-self-start text-sm underline" onClick={locate}>Use this device’s location</button>
          <div className="grid grid-cols-2 gap-2">
            <input name="latitude" type="number" min={-90} max={90} step="any" value={location.latitude} onChange={(event) => setLocation({ ...location, latitude: event.target.value })} placeholder="Latitude" aria-label="Delivery latitude" required className="field" />
            <input name="longitude" type="number" min={-180} max={180} step="any" value={location.longitude} onChange={(event) => setLocation({ ...location, longitude: event.target.value })} placeholder="Longitude" aria-label="Delivery longitude" required className="field" />
          </div>
          {locationMessage && <p role="status" className="text-sm text-neutral-600">{locationMessage}</p>}
        </>}
        {error && <p role="alert" className="text-red-700">{error}</p>}
        <button disabled={busy} className="btn">{busy ? 'Please wait…' : payment === 'COD' ? 'Place order · Cash on Delivery' : 'Continue to Cashfree'}</button>
      </form>
    </section>
  );
}
