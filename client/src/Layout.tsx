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
  const [email, setEmail] = useState('');
  const [newsletterMessage, setNewsletterMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const columns = [
    { title: 'Shop', links: [['/shop', 'All products'], ['/wishlist', 'Wishlist'], ['/cart', 'Shopping bag']] },
    { title: 'Customer care', links: [['/about', 'About TeesTalk'], ['/faq', 'FAQs'], ['/orders', 'Track an order'], ['/contact', 'Contact us']] },
    { title: 'Policies', links: [['/policies/shipping', 'Shipping'], ['/policies/returns', 'Returns & refunds'], ['/policies/privacy', 'Privacy'], ['/policies/terms', 'Terms of use']] },
  ];
  return <footer className="mt-12 bg-neutral-950 text-sm text-white">
    <div className="mx-auto grid max-w-6xl gap-10 px-5 py-12 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr]">
      <div><Link to="/" className="mb-4 inline-flex items-center gap-3"><img src="/logo.jpeg" alt="" className="h-14 w-14 rounded-full object-cover" /><span className="font-display text-3xl">TeesTalk</span></Link><p className="max-w-xs text-neutral-400">Wear your vibe. Everyday pieces made for you in India.</p><a href="https://wa.me/917385429226" target="_blank" rel="noreferrer" className="mt-5 inline-flex rounded-full border border-white/20 px-4 py-2 hover:bg-white hover:text-black">Chat on WhatsApp ↗</a><form className="mt-6 max-w-sm" onSubmit={async (event) => { event.preventDefault(); setSubmitting(true); setNewsletterMessage(''); try { await api('/newsletter', { email }); setEmail(''); setNewsletterMessage('You’re on the list.'); } catch (error) { setNewsletterMessage(error instanceof Error ? error.message : 'Could not subscribe. Please try again.'); } finally { setSubmitting(false); } }}><label htmlFor="footer-newsletter" className="mb-2 block text-xs font-semibold uppercase tracking-wider text-neutral-300">Get drop updates</label><div className="flex gap-2"><input id="footer-newsletter" type="email" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="Your email address" className="min-w-0 flex-1 rounded-full border border-white/20 bg-white/10 px-4 py-2 text-white placeholder:text-neutral-500" /><button disabled={submitting} className="rounded-full bg-white px-4 py-2 text-xs font-semibold text-black disabled:opacity-60">{submitting ? 'Joining…' : 'Join'}</button></div>{newsletterMessage && <p role="status" className="mt-2 text-xs text-neutral-300">{newsletterMessage}</p>}</form></div>
      {columns.map((column) => <div key={column.title}><h3 className="mb-4 text-xs font-semibold uppercase tracking-[.18em] text-neutral-300">{column.title}</h3><nav className="grid gap-2">{column.links.map(([to, label]) => <Link key={to} to={to} className="text-neutral-400 transition hover:translate-x-0.5 hover:text-white">{label}</Link>)}</nav></div>)}
    </div>
    <div className="mx-auto flex max-w-6xl flex-col gap-3 border-t border-white/10 px-5 py-5 text-xs text-neutral-500 sm:flex-row sm:items-center sm:justify-between"><span>© {new Date().getFullYear()} TeesTalk. All rights reserved.</span><span>Questions? <a className="text-neutral-300 hover:text-white" href="tel:+917385429226">+91 73854 29226</a></span><span>India</span></div>
  </footer>;
}

export function Contact() {
  return <section className="wrap min-h-[50vh]"><p className="mb-2 text-xs font-semibold uppercase tracking-[.2em] text-neutral-500">We’re here to help</p><h1 className="title">Contact TeesTalk</h1><div className="card max-w-2xl"><p className="mb-5 text-neutral-600">For questions about products, an order, delivery, or a return request, get in touch with us.</p><div className="grid gap-3 sm:grid-cols-2"><a className="rounded-xl border p-4 hover:bg-beige" href="tel:+917385429226"><span className="block text-xs text-neutral-500">Call us</span><strong>+91 73854 29226</strong></a><a className="rounded-xl border p-4 hover:bg-beige" href="https://wa.me/917385429226" target="_blank" rel="noreferrer"><span className="block text-xs text-neutral-500">WhatsApp</span><strong>Message TeesTalk ↗</strong></a></div><p className="mt-5 text-xs text-neutral-500">Please include your order number when asking about an existing order.</p></div></section>;
}

const policies: Record<string, { title: string; intro: string; points: [string, string][] }> = {
  shipping: { title: 'Shipping & delivery', intro: 'We currently deliver within Maharashtra. Delivery availability and charges are shown during checkout.', points: [['Where we deliver', 'TeesTalk currently delivers only within Maharashtra.'], ['Shipping charges', 'Any shipping charge for your order is shown in the cart or at checkout before you place the order.'], ['Cash on Delivery', 'Cash on Delivery is available only within 20 km of our dispatch point. Online payment is available through Cashfree.'], ['Order updates', 'Sign in and open Orders to view the latest status for your order. For help, contact us with your order number.']] },
  returns: { title: 'Returns & refunds', intro: 'Need help with an order? Contact TeesTalk with your order number and the issue so we can review your request.', points: [['Request help', 'Call or WhatsApp +91 73854 29226 and share your order number, the item, and what went wrong.'], ['Review', 'Our team will confirm the available next steps and any applicable eligibility after reviewing the order.'], ['Refunds', 'If a refund is approved, we will confirm the amount and the expected method or timeline with you directly.']] },
  privacy: { title: 'Privacy policy', intro: 'We use the information needed to run your TeesTalk account and fulfil your orders.', points: [['Information you provide', 'This can include your name, email, phone number, delivery address, and order details when you use account, checkout, or order features.'], ['How we use it', 'We use this information to manage your account, process and deliver orders, provide order support, and operate requested features such as the newsletter.'], ['Payments', 'Online payments are handled through Cashfree. Do not send card or banking credentials to TeesTalk by phone or message.'], ['Your choices', 'Contact us if you have a question about your account information or want help with a newsletter subscription.']] },
  terms: { title: 'Terms of use', intro: 'By using the TeesTalk website, you agree to use it lawfully and provide accurate information when placing an order.', points: [['Products and availability', 'Product availability, variant options, and prices are shown on the website and may change. An order is subject to product availability and successful processing.'], ['Orders and payment', 'Review your cart, delivery details, and total before confirming an order. Available payment methods are shown during checkout.'], ['Accounts', 'Keep your sign-in details private and contact us if you believe your account has been used without permission.'], ['Questions', 'For help with these terms or an order, contact TeesTalk at +91 73854 29226.']] },
};

export function PolicyPage({ slug }: { slug?: string }) {
  const policy = slug ? policies[slug] : undefined;
  if (!policy) return <section className="wrap"><div className="card"><h1 className="title">Policy not found</h1><Link to="/" className="underline">Back to TeesTalk</Link></div></section>;
  return <section className="wrap min-h-[50vh]"><p className="mb-2 text-xs font-semibold uppercase tracking-[.2em] text-neutral-500">TeesTalk · Customer information</p><h1 className="title">{policy.title}</h1><div className="card max-w-3xl"><p className="mb-6 text-neutral-600">{policy.intro}</p><div className="divide-y">{policy.points.map(([heading, body]) => <section key={heading} className="py-4 first:pt-0"><h2 className="mb-1 font-semibold">{heading}</h2><p className="text-sm leading-6 text-neutral-600">{body}</p></section>)}</div><p className="mt-5 border-t pt-4 text-sm text-neutral-600">Need a hand? <Link to="/contact" className="font-medium underline">Contact us</Link>.</p></div></section>;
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
