import { ChangeEvent, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { send, upload } from './common';
import ShowcaseSettings from './ShowcaseSettings';

type Slide = { image: string; link: string };
type Settings = { heroImage: string; heroLink: string; offerEnabled: boolean; offerText: string; slides: Slide[] };
type Category = { _id: string; name: string; isVisible: boolean };
const empty = (): Settings => ({ heroImage: '', heroLink: '', offerEnabled: true, offerText: 'Free shipping on orders over ₹999 · Made for your everyday', slides: Array.from({ length: 4 }, () => ({ image: '', link: '' })) });

function ImageSlot({ title, image, fallback, onChange, onReset, link, onLink }: {
  title: string; image: string; fallback: string; onChange: (image: string) => void; onReset: () => void;
  link: string; onLink: (link: string) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const choose = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setBusy(true);
    try { onChange(await upload(file)); } catch (error) { alert(error instanceof Error ? error.message : 'Upload failed'); }
    finally { setBusy(false); event.target.value = ''; }
  };
  return <section className="card grid gap-3 sm:grid-cols-[160px_1fr]">
    <div className="flex h-40 items-center justify-center overflow-hidden rounded-xl bg-neutral-100 p-2">
      {(image || fallback) ? <img src={image || fallback} alt={`${title} preview`} className="max-h-full max-w-full object-contain" /> : <span className="text-sm text-neutral-500">Built-in shirt preview</span>}
    </div>
    <div className="grid content-start gap-3">
      <h2 className="font-semibold">{title}</h2>
      <div className="flex flex-wrap gap-2">
        <input ref={input} type="file" accept="image/*" className="hidden" onChange={choose} />
        <button type="button" className="btn" disabled={busy} onClick={() => input.current?.click()}>{busy ? 'Uploading…' : 'Change image'}</button>
        <button type="button" className="rounded-full border px-4 py-2" onClick={onReset}>Reset to default</button>
      </div>
      <label className="grid gap-1 text-sm">Click link (optional)
        <input className="field" value={link} placeholder="/shop" onChange={(event) => onLink(event.target.value)} />
      </label>
    </div>
  </section>;
}

export default function HomepageSettings({ initialSection = 'banner' }: { initialSection?: 'banner' | 'new-drop' | 'hanging' }) {
  const [section, setSection] = useState<'banner' | 'new-drop' | 'hanging' | 'category' | 'offer'>(initialSection);
  const [settings, setSettings] = useState<Settings>(empty);
  const [categories, setCategories] = useState<Category[]>([]);
  const [status, setStatus] = useState('Loading homepage settings…');
  const [error, setError] = useState('');
  useEffect(() => { send<Settings>('/home-settings', 'GET').then((data) => { setSettings(data); setStatus(''); }, (e: Error) => { setStatus(''); setError(e.message); }); }, []);
  useEffect(() => { send<Category[]>('/admin/categories', 'GET').then(setCategories).catch(() => setCategories([])); }, []);
  const save = async () => {
    setStatus(''); setError('');
    try { setSettings(await send<Settings>('/admin/home-settings', 'PUT', settings)); setStatus('Homepage settings saved.'); }
    catch (e) { setError(e instanceof Error ? e.message : 'Could not save settings.'); }
  };
  const setSlide = (index: number, value: Partial<Slide>) => setSettings((current) => ({ ...current, slides: current.slides.map((slide, i) => i === index ? { ...slide, ...value } : slide) }));
  return <>
    <h1 className="title">Homepage editor</h1>
    <p className="mb-4 text-sm text-neutral-600">Choose a homepage section to edit. Save each section when you are done.</p>
    <div role="tablist" aria-label="Homepage sections" className="mb-5 flex flex-wrap gap-2">
      {([['banner', 'Banner'], ['new-drop', 'New Drop'], ['hanging', 'Hanging'], ['category', 'Category'], ['offer', 'Advertise (Offer)']] as const).map(([id, label]) => <button key={id} role="tab" aria-selected={section === id} className={`rounded-full border px-4 py-2 text-sm font-medium ${section === id ? 'border-black bg-black text-white' : 'bg-white hover:bg-beige'}`} onClick={() => setSection(id)}>{label}</button>)}
    </div>
    {section === 'hanging' ? <ShowcaseSettings /> : section === 'category' ? <section className="grid gap-3"><p className="text-sm text-neutral-600">Choose a category to edit its heading, optional hero PNG, description, and category page sections.</p>{categories.length ? categories.map((category) => <article className="card flex items-center justify-between gap-3" key={category._id}><div><h2 className="font-semibold">{category.name}</h2><p className="text-xs text-neutral-500">{category.isVisible ? 'Visible on store' : 'Hidden from store'}</p></div><Link className="btn" to={`/admin/categories/${category._id}`}>Edit category</Link></article>) : <p className="card text-sm text-neutral-600">No categories available yet.</p>}</section> : section === 'offer' ? <>
      <p className="mb-4 text-sm text-neutral-600">Control the dark offer strip shown above category pages.</p>
      {status && <p role="status" className="mb-3 text-green-700">{status}</p>}{error && <p role="alert" className="mb-3 text-red-700">{error}</p>}
      <section className="card grid gap-4"><label className="flex items-center gap-2 text-sm font-medium"><input type="checkbox" checked={settings.offerEnabled} onChange={(event) => setSettings((s) => ({ ...s, offerEnabled: event.target.checked }))}/> Show offer strip</label><label className="grid gap-1 text-sm font-medium">Offer text<input className="field" maxLength={180} value={settings.offerText} onChange={(event) => setSettings((s) => ({ ...s, offerText: event.target.value }))}/></label><button type="button" className="btn w-fit" onClick={save}>Save offer</button></section>
    </> : <>
    <p className="mb-4 text-sm text-neutral-600">{section === 'banner' ? 'Hero: square image, 1000x1000.' : 'New Drop: transparent PNG, 800x900, shirt only, centred.'}</p>
    {status && <p role="status" className="mb-3 text-green-700">{status}</p>}{error && <p role="alert" className="mb-3 text-red-700">{error}</p>}
    <div className="grid gap-4">
      {section === 'banner' && <ImageSlot title="Hero banner image" image={settings.heroImage} fallback="/logo.jpeg" onChange={(heroImage) => setSettings((s) => ({ ...s, heroImage }))} onReset={() => setSettings((s) => ({ ...s, heroImage: '' }))} link={settings.heroLink} onLink={(heroLink) => setSettings((s) => ({ ...s, heroLink }))} />}
      {section === 'new-drop' && <>
      <h2 className="mt-3 text-xl font-semibold">New Drop T-shirts</h2>
      {settings.slides.map((slide, index) => <ImageSlot key={index} title={`T-shirt ${index + 1}`} image={slide.image} fallback="" onChange={(image) => setSlide(index, { image })} onReset={() => setSlide(index, { image: '' })} link={slide.link} onLink={(link) => setSlide(index, { link })} />)}
      </>}
      <div><button type="button" className="btn" onClick={save}>Save homepage</button></div>
    </div>
    </>}
  </>;
}
