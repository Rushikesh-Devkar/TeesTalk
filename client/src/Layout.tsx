import { FormEvent, useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { api, User, useApi, Category } from './lib';

export function Header({ user }: { user: User | null }) {
  const [open, setOpen] = useState(false);
  const [count, setCount] = useState(0);
  const { pathname, search } = useLocation();
  const go = useNavigate();
  const cats = useApi<Category[]>('/categories');
  useEffect(() => {
    setOpen(false); window.scrollTo(0, 0);
  }, [pathname, search]);
  useEffect(() => {
    const load = () => { if (user) api<{ items: { qty: number }[] }>('/cart').then((c) => setCount(c.items.reduce((s, i) => s + i.qty, 0)), () => {}); else setCount(0); };
    load();
    window.addEventListener('cart', load);
    return () => window.removeEventListener('cart', load);
  }, [user, pathname]);
  const find = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    go(`/shop?search=${encodeURIComponent(String(new FormData(e.currentTarget).get('q') ?? ''))}`);
  };
  const links = [['/', 'Home'], ['/shop', 'Shop'], ['/wishlist', 'Wishlist'], ['/orders', 'Orders'], ['/account', user ? 'Account' : 'Log in']];
  return (
    <>
      <p className="bg-black py-2 text-center text-xs uppercase tracking-widest text-white">Wear your vibe · Made for you in India</p>
      <header className="sticky top-0 z-20 border-b bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center gap-4 px-4 py-2">
          <Link to="/" className="flex items-center gap-2"><img src="/logo.jpeg" alt="TeesTalk" className="h-14 w-14" /><span className="font-display text-2xl">TeesTalk</span></Link>
          <nav className="ml-6 hidden gap-6 text-sm font-medium lg:flex">
            {links.map(([to, label]) => <NavLink key={to} to={to} end className={({ isActive }) => (isActive ? 'border-b-2 border-black' : 'text-neutral-600 hover:text-black')}>{label}</NavLink>)}
          </nav>
          <form onSubmit={find} className="ml-auto hidden md:block"><input name="q" placeholder="Search products" aria-label="Search" className="w-52 rounded-full border px-4 py-2 text-sm" /></form>
          <Link to="/cart" className="ml-auto rounded-full bg-black px-4 py-2 text-sm text-white md:ml-0">Cart ({count})</Link>
          <button className="text-2xl lg:hidden" aria-label="Menu" aria-expanded={open} onClick={() => setOpen(!open)}>☰</button>
        </div>
        {open && (
          <nav className="grid gap-3 border-t px-5 py-4 lg:hidden">
            <form onSubmit={find}><input name="q" placeholder="Search products" aria-label="Search" className="field" /></form>
            {links.map(([to, label]) => <Link key={to} to={to}>{label}</Link>)}
          </nav>
        )}
        <div className="flex gap-2 overflow-x-auto border-t px-4 py-2 text-sm lg:justify-center">
          {cats.data?.map((c) => <Link key={c._id} to={`/shop?category=${c.slug}`} className="whitespace-nowrap rounded-full bg-beige px-4 py-1 hover:bg-black hover:text-white">{c.name}</Link>)}
        </div>
      </header>
    </>
  );
}

export function Footer() {
  const column = (title: string, links: string[][]) => (
    <div><h3 className="mb-3 font-semibold">{title}</h3>{links.map(([to, t]) => <Link key={to} to={to} className="block py-1 text-neutral-400 hover:text-white">{t}</Link>)}</div>
  );
  return (
    <footer className="mt-12 bg-black text-sm text-white">
      <div className="mx-auto grid max-w-6xl gap-8 px-5 py-12 md:grid-cols-3">
        <div><img src="/logo.jpeg" alt="TeesTalk" className="mb-3 h-20 w-20 rounded-full object-cover" /><p className="font-display text-3xl">TeesTalk</p><p className="text-neutral-400">Be bold be you.</p></div>
        {column('Shop', [['/shop', 'All products'], ['/wishlist', 'Wishlist'], ['/cart', 'Cart']])}
        {column('Help', [['/about', 'About us'], ['/faq', 'FAQ'], ['/orders', 'Track your order']])}
      </div>
      <p className="border-t border-white/10 py-4 text-center text-neutral-500">© {new Date().getFullYear()} TeesTalk, India</p>
    </footer>
  );
}

export const About = () => (
  <section className="wrap"><div className="card"><h1 className="title">About TeesTalk</h1><p>TeesTalk is an Indian clothing brand for T-shirts, shirts, hoodies and sweatshirts. Be bold be you.</p></div></section>
);
export const Faq = () => (
  <section className="wrap"><h1 className="title">FAQ</h1>
    {[['How can I pay?', 'Cashfree online payments are available. Cash on Delivery is available only within 20 km of our dispatch point.'], ['Where do you deliver?', 'We currently deliver only within Maharashtra.'], ['How do I track my order?', 'Log in and open Orders to see its status.'], ['Do I need an account?', 'Yes, to use the cart, wishlist and orders.']].map(([q, a]) => (
      <details key={q} className="card mb-3"><summary className="cursor-pointer font-medium">{q}</summary><p className="mt-2 text-neutral-600">{a}</p></details>
    ))}
  </section>
);
