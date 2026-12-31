import { ChangeEvent, useEffect, useRef, useState } from 'react';
import { send, upload } from './common';
import ShowcaseSettings from './ShowcaseSettings';

type Slide = { image: string; link: string };
type Settings = { heroImage: string; heroLink: string; slides: Slide[] };
const empty = (): Settings => ({ heroImage: '', heroLink: '', slides: Array.from({ length: 4 }, () => ({ image: '', link: '' })) });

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
  const [section, setSection] = useState<'banner' | 'new-drop' | 'hanging'>(initialSection);
  const [settings, setSettings] = useState<Settings>(empty);
  const [status, setStatus] = useState('Loading homepage settings…');
  const [error, setError] = useState('');
  useEffect(() => { send<Settings>('/home-settings', 'GET').then((data) => { setSettings(data); setStatus(''); }, (e: Error) => { setStatus(''); setError(e.message); }); }, []);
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
      {([['banner', 'Banner'], ['new-drop', 'New Drop'], ['hanging', 'Hanging']] as const).map(([id, label]) => <button key={id} role="tab" aria-selected={section === id} className={`rounded-full border px-4 py-2 text-sm font-medium ${section === id ? 'border-black bg-black text-white' : 'bg-white hover:bg-beige'}`} onClick={() => setSection(id)}>{label}</button>)}
    </div>
    {section === 'hanging' ? <ShowcaseSettings /> : <>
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
