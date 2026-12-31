import { PointerEvent, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { inr, Note, Product, useApi, Variant } from './lib';
import './hangingCollection.css';

type ShowcaseProduct = Product & { category: string; variants: Variant[] };
type ShowcaseItem = {
  product: ShowcaseProduct;
  frontImage: string;
  backImage: string;
  hangerImage: string;
  relatedProducts: Product[];
};
type ShowcaseData = { heading: string; scrollSpeedMs: number; pauseDurationMs: number; items: ShowcaseItem[] };

export default function HangingCollection() {
  const { data, error } = useApi<ShowcaseData>('/showcase');
  const [activeIndex, setActiveIndex] = useState(0);
  const [selectedId, setSelectedId] = useState('');
  const [reducedMotion, setReducedMotion] = useState(false);
  const stage = useRef<HTMLDivElement>(null);
  const dragStart = useRef<number | null>(null);
  const dragged = useRef(false);
  const navigate = useNavigate();
  const items = data?.items ?? [];
  const selected = items.find((item) => item.product._id === selectedId);

  useEffect(() => {
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReducedMotion(preference.matches);
    update();
    preference.addEventListener('change', update);
    return () => preference.removeEventListener('change', update);
  }, []);

  useEffect(() => {
    if (selectedId || reducedMotion || items.length < 2) return;
    const timer = window.setTimeout(() => setActiveIndex((index) => (index + 1) % items.length), (data?.scrollSpeedMs ?? 900) + (data?.pauseDurationMs ?? 2000));
    return () => window.clearTimeout(timer);
  }, [activeIndex, data?.pauseDurationMs, data?.scrollSpeedMs, items.length, reducedMotion, selectedId]);

  useEffect(() => {
    if (!selectedId) return;
    const closeOutside = (event: globalThis.PointerEvent) => {
      const selectedCard = stage.current?.querySelector('.hanging-collection-item.is-selected');
      if (!selectedCard?.contains(event.target as Node)) setSelectedId('');
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setSelectedId('');
    };
    document.addEventListener('pointerdown', closeOutside);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeOutside);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [selectedId]);

  const startDrag = (event: PointerEvent<HTMLDivElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    dragStart.current = event.clientX;
    dragged.current = false;
  };
  const endDrag = (event: PointerEvent<HTMLDivElement>) => {
    if (dragStart.current === null) return;
    const delta = event.clientX - dragStart.current;
    dragStart.current = null;
    if (Math.abs(delta) < 35 || items.length < 2) return;
    dragged.current = true;
    setSelectedId('');
    setActiveIndex((index) => (index + (delta < 0 ? 1 : items.length - 1)) % items.length);
    window.setTimeout(() => { dragged.current = false; }, 0);
  };
  const choose = (item: ShowcaseItem, index: number) => {
    if (dragged.current) return;
    if (selectedId === item.product._id) {
      navigate(`/product/${item.product.slug}`);
      return;
    }
    setActiveIndex(index);
    setSelectedId(item.product._id);
  };

  return (
    <section className="hanging-collection" aria-label={data?.heading ?? 'Hanging Collection'}>
      <div className="hanging-collection-inner">
        <p className="hanging-collection-kicker">TEESTALK · THE EDIT</p>
        <h2 className="hanging-collection-heading">{data?.heading ?? 'Hanging Collection'}</h2>
        <p className="hanging-collection-subtitle">Find your next favourite, hanging in the spotlight.</p>
        <div
          ref={stage}
          className={`hanging-collection-stage${reducedMotion ? ' is-reduced-motion' : ''}`}
          style={{ ['--move-duration' as string]: `${data?.scrollSpeedMs ?? 900}ms` }}
          onPointerDown={startDrag}
          onPointerUp={endDrag}
          onPointerCancel={() => { dragStart.current = null; }}
        >
          <div className="hanging-collection-rail" aria-hidden="true" />
          {items.map((item, index) => {
            const forward = (index - activeIndex + items.length) % items.length;
            const offset = forward > items.length / 2 ? forward - items.length : forward;
            if (Math.abs(offset) > 2) return null;
            const position = `${offset * 25}vw`;
            const scale = offset === 0 ? 1 : Math.max(0.5, 0.78 - Math.abs(offset) * 0.08);
            const rotation = offset === 0 ? 0 : offset < 0 ? 27 : -27;
            return (
              <button
                key={item.product._id}
                type="button"
                className={`hanging-collection-item${offset === 0 ? ' is-centred' : ''}${selectedId === item.product._id ? ' is-selected' : ''}`}
                style={{
                  transform: `translate3d(calc(-50% + ${position}), 0, 0) rotateY(${rotation}deg) rotateZ(${offset === 0 ? 0 : offset < 0 ? -3 : 3}deg) scale(${scale})`,
                  zIndex: String(5 - Math.abs(offset)),
                }}
                aria-label={`${item.product.name}, ${inr(item.product.minPrice)}. ${selectedId === item.product._id ? 'Tap again to view product.' : 'Tap to centre.'}`}
                aria-pressed={selectedId === item.product._id}
                onClick={() => choose(item, index)}
              >
                <span className="hanging-collection-swing">
                  <span className="hanging-collection-hanger" aria-hidden="true" />
                  <span className="hanging-collection-garment">
                    <img
                      src={item.hangerImage || item.frontImage || item.product.images[0] || ''}
                      alt=""
                      loading="lazy"
                      draggable={false}
                    />
                  </span>
                </span>
                <span className="hanging-collection-tag">{inr(item.product.minPrice)}</span>
                <span className="hanging-collection-name">{item.product.name}</span>
              </button>
            );
          })}
          {items.length === 0 && <p className="hanging-collection-empty">{error || 'New pieces will be hanging here soon.'}</p>}
          {selected && (
            <div className="hanging-collection-picked" aria-live="polite">
              <button type="button" className="hanging-collection-close" onClick={() => setSelectedId('')}>Close</button>
              <p className="hanging-collection-picked-name">{selected.product.name}</p>
              <p className="hanging-collection-picked-price">{inr(selected.product.minPrice)}</p>
              <p className="hanging-collection-hint">Tap the centred piece again to view details</p>
            </div>
          )}
        </div>
        <p className="hanging-collection-swipe" aria-hidden="true">← Swipe to explore →</p>
      </div>
    </section>
  );
}
