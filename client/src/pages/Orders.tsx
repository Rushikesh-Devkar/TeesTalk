import { useState } from 'react';
import { api, inr, Note, useApi } from '../lib';

type Order = { _id: string; status: string; tracking?: string; payment?: string; total: number; createdAt: string; address: { name: string; phone: string; line1: string; city: string; pincode: string }; items: { name: string; size: string; qty: number }[] };
const next: Record<string, string[]> = { Placed: ['Processing', 'Cancelled'], Processing: ['Packed', 'Cancelled'], Packed: ['Shipped', 'Cancelled'], Shipped: ['Delivered'] };

function List({ admin, reload }: { admin: boolean; reload: () => void }) {
  const { data, error } = useApi<Order[]>(admin ? '/admin/orders' : '/orders');
  const [msg, setMsg] = useState('');
  if (!data) return <Note text={error ?? 'Loading…'} />;
  if (!data.length) return <Note text="No orders yet." />;
  return (
    <>
      {msg && <p role="alert">{msg}</p>}
      {data.map((o) => (
        <div key={o._id} className="card mb-4">
          <p className="flex justify-between gap-2 font-semibold"><span>#{o._id.slice(-6).toUpperCase()} · {new Date(o.createdAt).toLocaleDateString('en-IN')}</span><span className="rounded-full bg-beige px-3 text-sm">{o.status}</span></p>
          {o.items.map((i, n) => <p key={n}>{i.name} ({i.size}) × {i.qty}</p>)}
          <p className="font-medium">{inr(o.total)} · {o.payment ?? 'COD'}</p>
          {o.tracking && <p>Tracking: {o.tracking}</p>}
          {admin && <p className="text-sm text-neutral-600">{o.address.name}, {o.address.phone}, {o.address.line1}, {o.address.city} {o.address.pincode}</p>}
          {admin && next[o.status]?.map((s) => <button key={s} className="mr-4 underline" onClick={() => api(`/admin/orders/${o._id}`, { status: s }).then(reload, (e: Error) => setMsg(e.message))}>Mark {s}</button>)}
        </div>
      ))}
    </>
  );
}

export default function Orders({ admin = false }: { admin?: boolean }) {
  const [version, setVersion] = useState(0);
  return (
    <section className="wrap">
      <h1 className="title">{admin ? 'Customer orders' : 'My orders'}</h1>
      <List key={version} admin={admin} reload={() => setVersion(version + 1)} />
    </section>
  );
}
