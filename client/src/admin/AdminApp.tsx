import { FormEvent, useEffect, useState } from 'react';
import { Link, NavLink, Route, Routes, useLocation } from 'react-router-dom';
import { api, inr, User } from '../lib';
import { Cat, Full, send } from './common';
import ProductForm from './ProductForm';
import HomepageSettings from './HomepageSettings';
import ShowcaseSettings from './ShowcaseSettings';
import CategoryPageEditor from './CategoryPageEditor';

type Order = { _id: string; status: string; payment?: string; total: number; tracking?: string; createdAt: string; address: { name: string; phone: string; line1: string; city: string; state: string; pincode: string }; items: { name: string; size: string; color: string; qty: number; price: number }[] };
type Customer = { _id: string; name: string; email: string; phone?: string; isBlocked: boolean; orders: number; spent: number };
const next: Record<string, string[]> = { Placed: ['Processing', 'Cancelled'], Processing: ['Packed', 'Cancelled'], Packed: ['Shipped', 'Cancelled'], Shipped: ['Delivered'] };
const code = (id: string) => '#' + id.slice(-6).toUpperCase();
const date = (d: string) => new Date(d).toLocaleDateString('en-IN');

function Table({ head, rows }: { head: string[]; rows: React.ReactNode[][] }) {
  if (!rows.length) return <p className="card">Nothing to show yet.</p>;
  return (
    <div className="card overflow-x-auto"><table className="w-full whitespace-nowrap text-left text-sm">
      <thead><tr className="border-b text-neutral-500">{head.map((h) => <th key={h} className="p-2 font-medium">{h}</th>)}</tr></thead>
      <tbody>{rows.map((r, i) => <tr key={i} className="border-b last:border-0">{r.map((c, j) => <td key={j} className="p-2">{c}</td>)}</tr>)}</tbody>
    </table></div>
  );
}

function download(orders: Order[]) {
  const cell = (v: unknown) => `"${String(v).replace(/^([=+\-@])/, "'$1").replace(/"/g, '""')}"`;
  const rows = [['Order', 'Date', 'Customer', 'Status', 'Total INR'], ...orders.map((o) => [code(o._id), date(o.createdAt), o.address.name, o.status, o.total / 100])];
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([rows.map((r) => r.map(cell).join(',')).join('\n')], { type: 'text/csv' }));
  link.download = 'teestalk-orders.csv';
  link.click();
  URL.revokeObjectURL(link.href);
}

export default function AdminApp() {
  const [me, setMe] = useState<User | null>();
  const [cats, setCats] = useState<Cat[]>([]);
  const [items, setItems] = useState<Full[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [users, setUsers] = useState<Customer[]>([]);
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const [msg, setMsg] = useState('');
  const [menu, setMenu] = useState(false);
  const { pathname } = useLocation();

  const reload = async () => {
    const [c, p, o, u] = await Promise.all([api<Cat[]>('/admin/categories'), api<Full[]>('/admin/products'), api<Order[]>('/admin/orders'), api<Customer[]>('/admin/customers')]);
    setCats(c); setItems(p); setOrders(o); setUsers(u);
  };
  const run = (action: () => Promise<unknown>) => { setMsg(''); action().then(reload).catch((e: Error) => setMsg(e.message)); };
  useEffect(() => { api<User>('/auth/admin/me').then((u) => { setMe(u); run(async () => {}); }, () => setMe(null)); }, []);

  if (me === undefined) return <p className="p-10">Loading…</p>;
  if (!me) return (
    <div className="flex min-h-screen items-center justify-center bg-neutral-950 p-4">
      <form className="card grid w-full max-w-sm gap-3" onSubmit={(e: FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        run(async () => setMe(await api<User>('/auth/admin/login', { email: f.get('email'), password: f.get('password') })));
      }}>
        <h1 className="title">TeesTalk Admin</h1>
        <input name="email" type="email" required placeholder="Email" className="field" />
        <input name="password" type="password" required placeholder="Password" className="field" />
        <button className="btn">Log in</button>
        {msg && <p role="alert" className="text-red-700">{msg}</p>}
      </form>
    </div>
  );

  const sales = orders.filter((o) => o.status === 'Delivered').reduce((s, o) => s + o.total, 0);
  const stock = items.flatMap((p) => p.variants.map((v) => ({ ...v, product: p })));
  const found = (text: string) => text.toLowerCase().includes(q.toLowerCase());
  const shown = orders.filter((o) => (!status || o.status === status) && found(`${code(o._id)} ${o.address.name} ${o.address.phone}`));
  const search = <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search" aria-label="Search" className="field mb-3 !w-64" />;
  const title = (t: string) => <h1 className="title">{t}</h1>;

  const orderTable = (list: Order[]) => <Table head={['Order', 'Date', 'Customer', 'Total', 'Status']} rows={list.map((o) => [<Link className="underline" to={`/admin/orders/${o._id}`}>{code(o._id)}</Link>, date(o.createdAt), o.address.name, inr(o.total), <span className="rounded-full bg-beige px-3 py-1">{o.status}</span>])} />;

  const OrderDetail = () => {
    const [tracking, setTracking] = useState('');
    const o = orders.find((x) => location.pathname.endsWith(x._id));
    if (!o) return <p>Order not found.</p>;
    const steps = ['Placed', 'Processing', 'Packed', 'Shipped', 'Delivered'];
    return (
      <>
        {title(`Order ${code(o._id)}`)}
        <div className="card mb-3 flex flex-wrap gap-2">{o.status === 'Cancelled' ? <b className="text-red-700">Cancelled</b> : steps.map((s, i) => <span key={s} className={`rounded-full px-4 py-1 text-sm ${i <= steps.indexOf(o.status) ? 'bg-black text-white' : 'bg-neutral-100'}`}>{s}</span>)}</div>
        <div className="card mb-3"><b>{o.address.name}</b> · {o.address.phone}<br />{o.address.line1}, {o.address.city}, {o.address.state} {o.address.pincode}{o.tracking && <p>Tracking: {o.tracking}</p>}</div>
        <Table head={['Item', 'Size', 'Colour', 'Qty', 'Price']} rows={o.items.map((i) => [i.name, i.size, i.color, i.qty, inr(i.price)])} />
        <p className="my-3 text-xl font-semibold">Total {inr(o.total)} · {o.payment ?? 'COD'}</p>
        {o.status === 'Packed' && <input value={tracking} onChange={(e) => setTracking(e.target.value)} placeholder="Courier and tracking number" className="field mb-3 max-w-sm" />}
        <div className="flex gap-3">{next[o.status]?.map((s) => <button key={s} className="btn" onClick={() => run(() => api(`/admin/orders/${o._id}`, { status: s, ...(tracking && { tracking }) }))}>Mark {s}</button>)}</div>
      </>
    );
  };

  const nav = [['', 'Dashboard'], ['categories', 'Categories'], ['products', 'Products'], ['orders', 'Orders']];
  const settingsNav = [['inventory', 'Inventory'], ['homepage', 'Homepage editor'], ['customers', 'Customers'], ['reports', 'Reports']];
  return (
    <div className="admin-shell flex min-h-screen flex-col bg-neutral-100">
      <header className="sticky top-0 z-30 flex items-center gap-3 border-b bg-white px-4 py-2 shadow-sm">
        <button className="text-2xl md:hidden" aria-label="Menu" aria-expanded={menu} onClick={() => setMenu(!menu)}>☰</button>
        <Link to="/admin" className="flex items-center gap-2">
          <img src="/logo.jpeg" alt="" className="logo-float h-12 w-12 rounded-full border object-contain" />
          <span className="font-display text-2xl">TeesTalk</span>
          <span className="rounded-full bg-beige px-3 py-0.5 text-xs font-semibold uppercase tracking-widest">Admin</span>
        </Link>
        <div className="ml-auto flex items-center gap-3 text-sm">
          <span className="hidden text-neutral-500 lg:inline">{new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}</span>
          <Link to="/admin/orders" className="hidden rounded-full border px-4 py-2 hover:bg-beige sm:inline">Pending: {orders.filter((o) => next[o.status]).length}</Link>
          <Link to="/admin/products/new" className="rounded-full bg-black px-4 py-2 text-white transition hover:scale-105">+ Product</Link>
          <span title={me.email} className="flex h-9 w-9 items-center justify-center rounded-full bg-sand font-bold">{me.name[0]}</span>
        </div>
      </header>
      <div className="flex-1 md:flex">
      <aside className={`${menu ? 'block' : 'hidden'} bg-neutral-950 p-3 text-white md:block md:w-56 md:shrink-0`}>
        <nav className="grid gap-1 md:sticky md:top-20">
          {nav.map(([to, label]) => <NavLink key={to} to={`/admin/${to}`} end onClick={() => { setMenu(false); setQ(''); }} className={({ isActive }) => `rounded-lg px-3 py-2 transition-all duration-200 ${isActive ? 'bg-white text-black' : 'text-neutral-300 hover:translate-x-1 hover:bg-white/10'}`}>{label}</NavLink>)}
          <p className="mt-3 px-3 text-[10px] font-semibold uppercase tracking-[.18em] text-neutral-500">Settings</p>
          {settingsNav.map(([to, label]) => <NavLink key={to} to={`/admin/${to}`} end onClick={() => { setMenu(false); setQ(''); }} className={({ isActive }) => `rounded-lg px-3 py-2 text-sm transition-all duration-200 ${isActive ? 'bg-white text-black' : 'text-neutral-300 hover:bg-white/10'}`}>{label}</NavLink>)}
          <a href="/" target="_blank" rel="noreferrer" className="px-3 py-2 text-neutral-400">View website ↗</a>
          <button className="px-3 py-2 text-left text-red-300" onClick={() => run(async () => { await api('/auth/admin/logout', {}); setMe(null); })}>Log out</button>
        </nav>
      </aside>
      <main className="relative min-w-0 flex-1 p-5 md:p-8">
        <div aria-hidden="true" className="watermark" />
        <div key={pathname} className="page-in relative">
        {msg && <p role="alert" className="card mb-3 text-red-700">{msg}</p>}
        <Routes>
          <Route index element={<>
            {title('Dashboard')}
            <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
              {[['Delivered sales', inr(sales)], ['Orders', orders.length], ['Pending orders', orders.filter((o) => next[o.status]).length], ['Low stock sizes', stock.filter((v) => v.stock <= 5).length]].map(([l, v]) => <div key={l} className="card !p-4"><p className="text-xs text-neutral-500">{l}</p><p className="text-2xl font-semibold">{v}</p></div>)}
            </div>
            <h2 className="mb-2 font-semibold">Recent orders</h2>{orderTable(orders.slice(0, 8))}
          </>} />
          <Route path="products" element={<>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3">{title('Products')}<Link className="btn" to="/admin/products/new">+ Add product</Link></div>{search}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
              {items.filter((p) => found(p.name)).map((p) => <article key={p._id} className="card !p-2 sm:!p-3">
                <Link to={`/admin/products/${p._id}`} className="block overflow-hidden rounded-xl bg-neutral-100"><img src={p.images[0] || '/logo.jpeg'} alt={p.name} loading="lazy" className="aspect-[4/5] w-full object-cover" /></Link>
                <h2 className="mt-2 line-clamp-1 text-sm font-semibold" title={p.name}>{p.name}</h2>
                <p className="text-xs text-neutral-500">{p.minPrice ? inr(p.minPrice) : 'Price —'} · {p.variants.reduce((s, v) => s + v.stock, 0)} stock</p>
                <div className="mt-2 flex items-center justify-between gap-2 text-xs"><span className={`rounded-full px-2 py-1 ${p.isPublished ? 'bg-green-100 text-green-800' : 'bg-neutral-100 text-neutral-600'}`}>{p.isPublished ? 'Published' : 'Draft'}</span><Link className="font-medium underline" to={`/admin/products/${p._id}`}>Edit</Link></div>
                <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs"><button className="underline" onClick={() => run(() => send(`/admin/products/${p._id}`, 'PATCH', { isPublished: !p.isPublished }))}>{p.isPublished ? 'Unpublish' : 'Publish'}</button><button className="text-red-700 underline" onClick={() => { if (window.confirm(`Delete ${p.name}?`)) run(() => send(`/admin/products/${p._id}`, 'DELETE')); }}>Delete</button></div>
              </article>)}
              {items.filter((p) => found(p.name)).length === 0 && <p className="card col-span-full">No products match your search.</p>}
            </div>
          </>} />`r`n          <Route path="products/new" element={<ProductForm key="new" cats={cats} items={items} reload={reload} />} />
          <Route path="products/:id" element={<ProductForm cats={cats} items={items} reload={reload} />} />
          <Route path="categories/:id" element={<CategoryPageEditor />} />
          <Route path="homepage" element={<HomepageSettings />} />
          <Route path="showcase" element={<HomepageSettings initialSection="hanging" />} />
          <Route path="inventory" element={<>{title('Inventory')}{search}<Table head={['Product', 'SKU', 'Size', 'Colour', 'Stock', '']} rows={stock.filter((v) => found(`${v.product.name} ${v.sku}`)).sort((a, b) => a.stock - b.stock).map((v) => [v.product.name, v.sku, v.size, v.color, <span className={v.stock <= 5 ? 'font-bold text-red-700' : ''}>{v.stock}</span>, <Link className="underline" to={`/admin/products/${v.product._id}`}>Update</Link>])} /></>} />
          <Route path="categories" element={<>
            {title('Categories')}
            <form className="mb-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); const f = e.currentTarget; const name = new FormData(f).get('name'); run(async () => { await api('/admin/categories', { name }); f.reset(); }); }}><input name="name" required minLength={2} placeholder="New category" className="field !w-64" /><button className="btn">Add</button></form>
            <Table head={['Name', 'Products', 'Visibility', 'Page', '']} rows={cats.map((c) => [c.name, items.filter((p) => p.category === c._id).length, <button className="underline" onClick={() => run(() => send(`/admin/categories/${c._id}`, 'PATCH', { isVisible: !c.isVisible }))}>{c.isVisible ? 'Visible (hide)' : 'Hidden (show)'}</button>, <Link className="underline" to={`/admin/categories/${c._id}`}>Edit page</Link>, <button className="text-red-700 underline" onClick={() => { if (window.confirm(`Delete ${c.name}?`)) run(() => send(`/admin/categories/${c._id}`, 'DELETE')); }}>Delete</button>])} />
          </>} />
          <Route path="orders" element={<>{title('Orders')}<div className="flex flex-wrap gap-2">{search}<select aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value)} className="field mb-3 !w-48"><option value="">All statuses</option>{['Placed', 'Processing', 'Packed', 'Shipped', 'Delivered', 'Cancelled'].map((s) => <option key={s}>{s}</option>)}</select></div>{orderTable(shown)}</>} />
          <Route path="orders/:id" element={<OrderDetail />} />
          <Route path="customers" element={<>{title(`Customers (${users.length})`)}{search}<Table head={['Name', 'Email', 'Mobile', 'Orders', 'Spent', 'Access']} rows={users.filter((u) => found(`${u.name} ${u.email} ${u.phone}`)).map((u) => [u.name, u.email, u.phone, u.orders, inr(u.spent), <button className="underline" onClick={() => run(() => api(`/admin/customers/${u._id}`, { isBlocked: !u.isBlocked }))}>{u.isBlocked ? 'Unblock' : 'Block'}</button>])} /></>} />
          <Route path="reports" element={<>{title('Reports')}<button className="btn mb-4" onClick={() => download(orders)}>Download orders CSV</button><Table head={['Month', 'Orders', 'Delivered sales']} rows={[...new Set(orders.map((o) => o.createdAt.slice(0, 7)))].map((m) => { const list = orders.filter((o) => o.createdAt.startsWith(m)); return [m, list.length, inr(list.filter((o) => o.status === 'Delivered').reduce((s, o) => s + o.total, 0))]; })} /></>} />
        </Routes>
        </div>
      </main>
      </div>
    </div>
  );
}
