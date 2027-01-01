import { FormEvent, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, inr, Note, Product, useApi, Variant } from '../lib';
import './categoryPage.css';

type CategoryProduct = Product & {
  hangerImage?: string; modelImage?: string; showOnRail?: boolean; railOrder?: number;
  material?: string; care?: string; variants: (Variant & { sku?: string })[];
};
type PageData = {
  category: { _id: string; name: string; slug: string; page?: { announcement?: string; heroImage?: string; intro?: string; buttonLabel?: string; accent?: string; details?: { title: string; text: string }[] } };
  products: CategoryProduct[];
};
type CartItem = { variant: string; name: string; image?: string; size: string; color: string; price: number; qty: number; stock: number };
type CartData = { items: CartItem[]; subtotal: number; shipping: number; total: number };
const sizes = ['S', 'M', 'L', 'XL', 'XXL'];
const colourHex: Record<string, string> = { black: '#202020', white: '#fff', cream: '#eee8dc', beige: '#d9c6a4', navy: '#25354a', blue: '#527f9e', green: '#55715b', red: '#a34c46', brown: '#73513f', grey: '#929292', gray: '#929292', pink: '#d990a0', yellow: '#e8c751' };
const hexFor = (name: string) => colourHex[name.toLowerCase()] ?? '#b8aa95';
const getPrice = (variant: Variant) => variant.salePrice || variant.price;

function ProductPopup({ product, close, add }: { product: CategoryProduct; close: () => void; add: (variant: Variant) => Promise<void> }) {
  const colours = [...new Set(product.variants.map((item) => item.color))];
  const [colour, setColour] = useState(colours[0] ?? '');
  const [size, setSize] = useState('');
  const [view, setView] = useState<'hanger' | 'model'>('hanger');
  const [guide, setGuide] = useState(false);
  const [message, setMessage] = useState('');
  useEffect(() => {
    const key = (event: KeyboardEvent) => { if (event.key === 'Escape') close(); };
    document.addEventListener('keydown', key);
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', key); document.body.style.overflow = ''; };
  }, [close]);
  const variantFor = (pick: string) => product.variants.find((item) => item.color === colour && item.size === pick);
  const chosen = variantFor(size);
  const image = view === 'model' ? product.modelImage || product.images[0] : product.hangerImage || product.images[0];
  const amount = chosen ? getPrice(chosen) : product.minPrice;
  const mrp = chosen?.price ?? amount;
  return <div className="tt-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) close(); }}>
    <section className="tt-product-modal" role="dialog" aria-modal="true" aria-label={product.name}>
      <button className="tt-modal-close" type="button" onClick={close} aria-label="Close product">×</button>
      <div className="tt-modal-image"><img src={image || ''} alt={product.name} />
        <div className="tt-view-toggle"><button className={view === 'hanger' ? 'is-active' : ''} onClick={() => setView('hanger')}>On hanger</button><button className={view === 'model' ? 'is-active' : ''} onClick={() => setView('model')}>On model</button></div>
      </div>
      <div className="tt-modal-info">
        <p className="tt-eyebrow">TEESTALK · THE DROP</p><h2>{product.name}</h2>
        <p className="tt-price">{inr(amount)} {mrp > amount && <><del>{inr(mrp)}</del><span>{Math.round((1 - amount / mrp) * 100)}% off</span></>}</p>
        {colours.length > 0 && <div className="tt-option"><span>Colour · {colour}</span><div className="tt-swatches">{colours.map((item) => <button type="button" key={item} aria-label={item} title={item} className={colour === item ? 'selected' : ''} style={{ backgroundColor: hexFor(item) }} onClick={() => { setColour(item); setSize(''); }} />)}</div></div>}
        <div className="tt-option"><span>Choose size</span><div className="tt-sizes">{sizes.map((item) => { const variant = variantFor(item); return <button key={item} type="button" disabled={!variant || variant.stock < 1} className={size === item ? 'selected' : ''} onClick={() => setSize(item)}>{item}</button>; })}</div></div>
        <button type="button" className="tt-size-guide-link" onClick={() => setGuide(true)}>Size guide ↗</button>
        <button type="button" className="tt-add-button" disabled={!chosen || chosen.stock < 1} onClick={() => chosen && add(chosen).catch((error: Error) => setMessage(error.message))}>Add to bag</button>
        {message && <p role="status" className="tt-inline-message">{message}</p>}
        <div className="tt-feature-list"><h3>Good to know</h3><p>• {product.material || 'Soft, breathable everyday fabric'}</p><p>• Easy care and made for repeat wear</p><p>• Thoughtful fit with room to move</p></div>
      </div>
      {guide && <div className="tt-guide-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setGuide(false); }}><section className="tt-size-guide" role="dialog" aria-modal="true" aria-label="Size guide"><button type="button" className="tt-modal-close" onClick={() => setGuide(false)} aria-label="Close size guide">×</button><p className="tt-eyebrow">FIND YOUR FIT</p><h3>Size guide</h3><p>Body measurements in inches. If you prefer a relaxed fit, choose one size up.</p><table><thead><tr><th>Size</th><th>Chest</th><th>Length</th></tr></thead><tbody>{sizes.map((item, index) => <tr key={item}><th>{item}</th><td>{36 + index * 2}–{38 + index * 2}</td><td>{26 + index}</td></tr>)}</tbody></table></section></div>}
    </section>
  </div>;
}

function CartDrawer({ open, close }: { open: boolean; close: () => void }) {
  const [cart, setCart] = useState<CartData>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const load = () => api<CartData>('/cart').then((data) => { setCart(data); setError(''); }, (reason: Error) => { setCart(undefined); setError(reason.message); });
  useEffect(() => { if (open) load(); }, [open]);
  const update = async (item: CartItem, qty: number) => {
    setBusy(true); setError('');
    try { setCart(await api<CartData>('/cart', { variant: item.variant, qty })); window.dispatchEvent(new Event('cart')); }
    catch (reason) { setError((reason as Error).message); }
    finally { setBusy(false); }
  };
  useEffect(() => { if (!open) return; const key = (event: KeyboardEvent) => { if (event.key === 'Escape') close(); }; document.addEventListener('keydown', key); return () => document.removeEventListener('keydown', key); }, [open, close]);
  if (!open) return null;
  return <div className="tt-drawer-layer" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) close(); }}><aside className="tt-cart-drawer" role="dialog" aria-modal="true" aria-label="Shopping bag">
    <header><div><p className="tt-eyebrow">YOUR PICKS</p><h2>Your bag</h2></div><button type="button" className="tt-modal-close" onClick={close} aria-label="Close bag">×</button></header>
    {error && <div className="tt-cart-error"><p>{error}</p>{/log in/i.test(error) && <Link to="/account" onClick={close}>Log in to see your bag →</Link>}</div>}
    {cart?.items.length === 0 && <p className="tt-cart-empty">Your bag is waiting for something good.</p>}
    <div className="tt-cart-lines">{cart?.items.map((item) => <article className="tt-cart-line" key={item.variant}><img src={item.image || ''} alt="" loading="lazy"/><div className="tt-cart-line-main"><strong>{item.name}</strong><span>{item.color} · {item.size}</span><strong>{inr(item.price)}</strong><label>Qty <select disabled={busy} value={item.qty} onChange={(event) => update(item, Number(event.target.value))}>{Array.from({ length: Math.max(item.qty, Math.min(item.stock, 10)) }, (_, index) => <option key={index + 1}>{index + 1}</option>)}</select></label></div><button className="tt-remove" type="button" disabled={busy} onClick={() => update(item, 0)}>Remove</button></article>)}</div>
    {cart && cart.items.length > 0 && <footer><p><span>Subtotal</span><strong>{inr(cart.subtotal)}</strong></p><p className="tt-cart-shipping">Shipping calculated at checkout</p><Link className="tt-checkout" to="/cart" onClick={close}>Checkout · {inr(cart.total)}</Link></footer>}
  </aside></div>;
}

export default function CategoryPage({ slug }: { slug: string }) {
  const { data, error } = useApi<PageData>(`/categories/${encodeURIComponent(slug)}/page`);
  const offer = useApi<{ offerEnabled: boolean; offerText: string }>('/home-settings').data;
  const [active, setActive] = useState<CategoryProduct>();
  const [frontIds, setFrontIds] = useState<string[]>([]);
  const [bagOpen, setBagOpen] = useState(false);
  const [count, setCount] = useState(0);
  const [total, setTotal] = useState(0);
  const [filter, setFilter] = useState('All colours');
  const [email, setEmail] = useState('');
  const [signup, setSignup] = useState('');
  const [busy, setBusy] = useState(false);
  const rail = useMemo(() => data?.products.filter((item) => item.showOnRail !== false) ?? [], [data]);
  const colours = useMemo(() => [...new Set(data?.products.flatMap((item) => item.variants.map((variant) => variant.color)) ?? [])], [data]);
  const visible = filter === 'All colours' ? data?.products ?? [] : (data?.products ?? []).filter((item) => item.variants.some((variant) => variant.color === filter));
  const refreshBag = () => api<CartData>('/cart').then((cart) => { setCount(cart.items.reduce((sum, item) => sum + item.qty, 0)); setTotal(cart.total); }, () => { setCount(0); setTotal(0); });
  useEffect(() => { refreshBag(); window.addEventListener('cart', refreshBag); return () => window.removeEventListener('cart', refreshBag); }, []);
  const add = async (variant: Variant) => {
    setBusy(true);
    try {
      const current = await api<CartData>('/cart');
      const existing = current.items.find((item) => item.variant === variant._id);
      const cart = await api<CartData>('/cart', { variant: variant._id, qty: Math.min(10, (existing?.qty ?? 0) + 1) });
      setCount(cart.items.reduce((sum, item) => sum + item.qty, 0)); setTotal(cart.total); window.dispatchEvent(new Event('cart')); setBagOpen(true);
    } finally { setBusy(false); }
  };
  const quickAdd = (product: CategoryProduct) => {
    const option = product.variants.find((variant) => variant.stock > 0 && (filter === 'All colours' || variant.color === filter));
    if (!option) { setActive(product); return; }
    add(option).catch(() => setActive(product));
  };
  const subscribe = async (event: FormEvent) => {
    event.preventDefault(); setSignup('');
    try { await api('/newsletter', { email }); setSignup('You’re on the list. Watch your inbox for the next drop.'); setEmail(''); }
    catch (reason) { setSignup((reason as Error).message); }
  };
  if (!data) return <section className="tt-category-page"><div className="tt-category-loading"><Note text={error ?? 'Loading the collection…'} />{error && <Link to="/shop" className="tt-outline-button">Browse all products</Link>}</div></section>;
  const settings = data.category.page ?? {};
  const accent = settings.accent || '#c8b49a';
  return <div className="tt-category-page" style={{ ['--tt-accent' as string]: accent }}>
    {offer?.offerEnabled !== false && <div className="tt-announcement"><div>{Array.from({ length: 4 }, (_, index) => <span key={index}>{offer?.offerText || settings.announcement || 'Free shipping on orders over ₹999 · Made for your everyday'} <b>✦</b></span>)}</div></div>}
    <section className="tt-category-hero">{settings.heroImage && <img className="tt-category-hero-artwork" src={settings.heroImage} alt=""/>}<p className="tt-eyebrow">THE TEESTALK EDIT · {data.products.length} PIECES</p><h1>{data.category.name}</h1><p>{settings.intro || 'Made to move with you. Meet the pieces you’ll reach for every day.'}</p><a href="#line-up" className="tt-hero-cta">{settings.buttonLabel || 'Shop the drop'} <span>↓</span></a><span className="tt-hero-stamp" aria-hidden="true">MADE<br/>FOR<br/>YOUR<br/>EVERYDAY</span></section>
    <section className="tt-rail-section"><div className="tt-section-heading"><div><p className="tt-eyebrow">HANGING IN THE SPOTLIGHT</p><h2>The rail</h2></div><span>Swipe to explore ↔</span></div>
      {rail.length ? <div className="tt-rail-scroll" aria-label={`${data.category.name} hanger rail`}>{rail.map((product) => { const isFront = frontIds.includes(product._id); return <button type="button" className={`tt-rail-card${isFront ? ' is-front' : ''}`} key={product._id} onClick={() => { if (!isFront) setFrontIds((ids) => [...ids, product._id]); else setActive(product); }}><span className="tt-rail-hook"/><span className="tt-rail-product"><span className="tt-garment-turn"><img className="tt-garment-front" src={product.hangerImage || product.images[0] || ''} alt="" loading="lazy"/><img className="tt-garment-back" src={product.images[1] || product.hangerImage || product.images[0] || ''} alt="" loading="lazy"/></span></span><span className="tt-rail-name">{product.name}</span><span className="tt-rail-price">From {inr(product.minPrice)}</span></button>; })}</div> : <p className="tt-empty-state">Nothing on the rail just yet. Check back when the next pieces arrive.</p>}
    </section>
    <section id="line-up" className="tt-line-up"><div className="tt-section-heading"><div><p className="tt-eyebrow">FIND YOUR FIT</p><h2>The line-up</h2></div><span>{visible?.length ?? 0} pieces</span></div><div className="tt-colour-filters"><span>Colour</span>{['All colours', ...colours].map((colour) => <button type="button" key={colour} className={filter === colour ? 'is-active' : ''} onClick={() => setFilter(colour)}>{colour !== 'All colours' && <i style={{ backgroundColor: hexFor(colour) }}/ >}{colour}</button>)}</div>
      {visible?.length ? <div className="tt-product-grid">{visible.map((product) => <article className="tt-grid-card" key={product._id}><button type="button" className="tt-grid-image" onClick={() => setActive(product)}><img src={product.modelImage || product.images[0] || ''} alt={product.name} loading="lazy"/><span>Quick view ↗</span></button><div className="tt-grid-meta"><div><h3>{product.name}</h3><p>From {inr(product.minPrice)}</p></div><button type="button" className="tt-quick-add" onClick={() => quickAdd(product)} aria-label={`Quick add ${product.name}`}>+</button></div><div className="tt-grid-colours">{[...new Set(product.variants.map((variant) => variant.color))].map((colour) => <i key={colour} title={colour} style={{ backgroundColor: hexFor(colour) }}/>)}</div></article>)}</div> : <p className="tt-empty-state">{data.products.length ? 'No pieces match this colour yet. Try another shade.' : `Our ${data.category.name} collection is being prepared. Please check back soon.`}</p>}
    </section>
    <section className="tt-details-section"><p className="tt-eyebrow">A LITTLE MORE ABOUT IT</p><h2>Made for the days<br/>you’ll remember.</h2><div className="tt-detail-grid">{(settings.details?.length === 3 ? settings.details : [{ title: 'Thoughtful fabric', text: 'Soft, breathable fabric made for everyday wear.' }, { title: 'A considered fit', text: 'Easy movement and a comfortable shape, all day long.' }, { title: 'Made to last', text: 'Quality stitching and colour that stays in rotation.' }]).map((detail, index) => <article key={detail.title}><span>0{index + 1}</span><h3>{detail.title}</h3><p>{detail.text}</p></article>)}</div></section>
    <section className="tt-model-section"><div className="tt-section-heading"><div><p className="tt-eyebrow">A CLOSER LOOK</p><h2>Out in the world</h2></div><span>Tap a look to shop it</span></div>{data.products.length ? <div className="tt-model-row">{data.products.map((product) => <button type="button" key={product._id} onClick={() => setActive(product)}><img src={product.modelImage || product.images[0] || ''} alt={`${product.name} on model`} loading="lazy"/><span>{product.name} ↗</span></button>)}</div> : <p className="tt-empty-state">Model photos are coming with the collection.</p>}</section>
    <section className="tt-newsletter"><p className="tt-eyebrow">GOOD THINGS ARE ON THE WAY</p><h2>Next drop,<br/>first dibs.</h2><p>Get the note when something new lands.</p><form onSubmit={subscribe}><label className="sr-only" htmlFor="tt-email">Email address</label><input id="tt-email" type="email" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="Your email address"/><button type="submit">Notify me about the next drop ↗</button></form>{signup && <p role="status" className="tt-signup-message">{signup}</p>}</section>
    <button type="button" className="tt-floating-bag" onClick={() => setBagOpen(true)}><span>Bag · {count}</span><strong>{inr(total)}</strong></button>
    {active && <ProductPopup product={active} close={() => setActive(undefined)} add={add}/>}<CartDrawer open={bagOpen} close={() => setBagOpen(false)}/>
  </div>;
}
