import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import './showcase.css';

const defs = "<svg width=\"0\" height=\"0\" style=\"position:absolute\"><defs><linearGradient id=\"fold\" x1=\"0\" x2=\"1\" y1=\"0\" y2=\"0\">\n<stop offset=\"0\" stop-color=\"#000\" stop-opacity=\".35\"/><stop offset=\".25\" stop-color=\"#fff\" stop-opacity=\".08\"/><stop offset=\".45\" stop-color=\"#000\" stop-opacity=\".08\"/><stop offset=\".65\" stop-color=\"#fff\" stop-opacity=\".1\"/><stop offset=\"1\" stop-color=\"#000\" stop-opacity=\".35\"/>\n</linearGradient></defs></svg>";
const shirts = "<div class=\"tsx-item\"><svg viewBox=\"0 0 400 450\"><path d=\"M150 62 C165 100 235 100 250 62 L318 82 C350 94 372 130 398 222 L338 248 L312 196 C308 270 310 350 314 424 Q200 440 86 424 C90 350 92 270 88 196 L62 248 L2 222 C28 130 50 94 82 82 Z\" fill=\"#151515\"/><path d=\"M150 62 C165 100 235 100 250 62 L318 82 C350 94 372 130 398 222 L338 248 L312 196 C308 270 310 350 314 424 Q200 440 86 424 C90 350 92 270 88 196 L62 248 L2 222 C28 130 50 94 82 82 Z\" fill=\"url(#fold)\"/>\n<path d=\"M150 62 C165 100 235 100 250 62\" fill=\"none\" stroke=\"#000\" stroke-opacity=\".35\" stroke-width=\"11\"/>\n<path d=\"M82 82 Q96 140 88 196 M318 82 Q304 140 312 196 M9 212 L69 238 M391 212 L331 238 M87 412 Q200 428 313 412\" fill=\"none\" stroke=\"#888\" stroke-opacity=\".35\" stroke-width=\"2\"/><defs><linearGradient id=\"sg\" x1=\"0\" y1=\"0\" x2=\"0\" y2=\"1\"><stop offset=\"0\" stop-color=\"#ffd166\"/><stop offset=\"1\" stop-color=\"#ef476f\"/></linearGradient></defs><circle cx=\"200\" cy=\"205\" r=\"62\" fill=\"url(#sg)\"/><rect x=\"135\" y=\"214\" width=\"130\" height=\"3\" fill=\"#151515\"/><rect x=\"135\" y=\"228\" width=\"130\" height=\"5\" fill=\"#151515\"/><rect x=\"135\" y=\"243\" width=\"130\" height=\"7\" fill=\"#151515\"/><text x=\"200\" y=\"302\" text-anchor=\"middle\" font-family=\"Impact,'Arial Narrow',sans-serif\" font-size=\"30\" fill=\"#f4ead5\" textLength=\"156\" lengthAdjust=\"spacingAndGlyphs\">GOLDEN HOUR</text></svg></div>\n<div class=\"tsx-item\"><svg viewBox=\"0 0 400 450\"><path d=\"M150 62 C165 100 235 100 250 62 L318 82 C350 94 372 130 398 222 L338 248 L312 196 C308 270 310 350 314 424 Q200 440 86 424 C90 350 92 270 88 196 L62 248 L2 222 C28 130 50 94 82 82 Z\" fill=\"#e9e1d0\"/><path d=\"M150 62 C165 100 235 100 250 62 L318 82 C350 94 372 130 398 222 L338 248 L312 196 C308 270 310 350 314 424 Q200 440 86 424 C90 350 92 270 88 196 L62 248 L2 222 C28 130 50 94 82 82 Z\" fill=\"url(#fold)\"/>\n<path d=\"M150 62 C165 100 235 100 250 62\" fill=\"none\" stroke=\"#000\" stroke-opacity=\".35\" stroke-width=\"11\"/>\n<path d=\"M82 82 Q96 140 88 196 M318 82 Q304 140 312 196 M9 212 L69 238 M391 212 L331 238 M87 412 Q200 428 313 412\" fill=\"none\" stroke=\"#888\" stroke-opacity=\".35\" stroke-width=\"2\"/><rect x=\"135\" y=\"150\" width=\"130\" height=\"150\" fill=\"none\" stroke=\"#23312b\" stroke-width=\"3\"/><circle cx=\"232\" cy=\"180\" r=\"14\" fill=\"#c8553d\"/><path d=\"M137 265 L180 195 L205 232 L222 210 L263 265 Z\" fill=\"#23312b\"/><text x=\"200\" y=\"290\" text-anchor=\"middle\" font-family=\"Impact,'Arial Narrow',sans-serif\" font-size=\"15\" fill=\"#23312b\" textLength=\"112\" lengthAdjust=\"spacingAndGlyphs\">EXPLORE MORE</text></svg></div>\n<div class=\"tsx-item\"><svg viewBox=\"0 0 400 450\"><path d=\"M150 62 C165 100 235 100 250 62 L318 82 C350 94 372 130 398 222 L338 248 L312 196 C308 270 310 350 314 424 Q200 440 86 424 C90 350 92 270 88 196 L62 248 L2 222 C28 130 50 94 82 82 Z\" fill=\"#2b2b30\"/><path d=\"M150 62 C165 100 235 100 250 62 L318 82 C350 94 372 130 398 222 L338 248 L312 196 C308 270 310 350 314 424 Q200 440 86 424 C90 350 92 270 88 196 L62 248 L2 222 C28 130 50 94 82 82 Z\" fill=\"url(#fold)\"/>\n<path d=\"M150 62 C165 100 235 100 250 62\" fill=\"none\" stroke=\"#000\" stroke-opacity=\".35\" stroke-width=\"11\"/>\n<path d=\"M82 82 Q96 140 88 196 M318 82 Q304 140 312 196 M9 212 L69 238 M391 212 L331 238 M87 412 Q200 428 313 412\" fill=\"none\" stroke=\"#888\" stroke-opacity=\".35\" stroke-width=\"2\"/><text x=\"200\" y=\"205\" text-anchor=\"middle\" font-family=\"Impact,'Arial Narrow',sans-serif\" font-size=\"62\" fill=\"#fff\" textLength=\"160\" lengthAdjust=\"spacingAndGlyphs\">NO LIMITS</text><rect x=\"120\" y=\"216\" width=\"160\" height=\"8\" fill=\"#ff5a1f\"/><text x=\"200\" y=\"247\" text-anchor=\"middle\" font-family=\"Impact,'Arial Narrow',sans-serif\" font-size=\"19\" fill=\"#fff\" letter-spacing=\"4\">STREET DIVISION</text></svg></div>\n<div class=\"tsx-item\"><svg viewBox=\"0 0 400 450\"><path d=\"M150 62 C165 100 235 100 250 62 L318 82 C350 94 372 130 398 222 L338 248 L312 196 C308 270 310 350 314 424 Q200 440 86 424 C90 350 92 270 88 196 L62 248 L2 222 C28 130 50 94 82 82 Z\" fill=\"#1f3a5f\"/><path d=\"M150 62 C165 100 235 100 250 62 L318 82 C350 94 372 130 398 222 L338 248 L312 196 C308 270 310 350 314 424 Q200 440 86 424 C90 350 92 270 88 196 L62 248 L2 222 C28 130 50 94 82 82 Z\" fill=\"url(#fold)\"/>\n<path d=\"M150 62 C165 100 235 100 250 62\" fill=\"none\" stroke=\"#000\" stroke-opacity=\".35\" stroke-width=\"11\"/>\n<path d=\"M82 82 Q96 140 88 196 M318 82 Q304 140 312 196 M9 212 L69 238 M391 212 L331 238 M87 412 Q200 428 313 412\" fill=\"none\" stroke=\"#888\" stroke-opacity=\".35\" stroke-width=\"2\"/><g fill=\"none\" stroke=\"#e8f1f2\" stroke-width=\"5\" stroke-linecap=\"round\"><path d=\"M135 190 q16 -18 33 0 t33 0 t33 0 t33 0\"/><path d=\"M135 212 q16 -18 33 0 t33 0 t33 0 t33 0\"/><path d=\"M135 234 q16 -18 33 0 t33 0 t33 0 t33 0\"/></g><text x=\"200\" y=\"274\" text-anchor=\"middle\" font-family=\"Impact,'Arial Narrow',sans-serif\" font-size=\"24\" fill=\"#e8f1f2\" letter-spacing=\"5\">STAY FLUID</text></svg></div>";
const colors = ['#ef476f', '#c8a96a', '#ff5a1f', '#3a86ff'];

type Slide = { image: string; link: string };
export default function Showcase({ slides }: { slides?: Slide[] }) {
  const stage = useRef<HTMLDivElement>(null);
  const builtins = useRef<string[]>([]);
  const [active, setActive] = useState(0);
  const navigate = useNavigate();
  useEffect(() => {
    const items = Array.from(stage.current?.children ?? []) as HTMLElement[];
    const n = items.length;
    if (!builtins.current.length) builtins.current = items.map((el) => el.innerHTML);
    items.forEach((el, j) => {
      const slide = slides?.[j];
      if (slide?.image) {
        const img = document.createElement('img');
        img.src = slide.image;
        img.alt = `New Drop T-shirt ${j + 1}`;
        el.replaceChildren(img);
      } else el.innerHTML = builtins.current[j];
      const d = (j - active + n) % n;
      el.dataset.pos = String(d === 0 ? 0 : d === 1 ? 1 : d === n - 1 ? -1 : 9);
      el.onclick = () => j === active ? navigate(slide?.link || '/shop') : setActive(j);
    });
    const timer = setTimeout(() => setActive((active + 1) % n), 3500);
    return () => clearTimeout(timer);
  }, [active, slides, navigate]);
  return (
    <section className="tsx" style={{ ['--accent' as string]: colors[active % colors.length] }}>
      <div dangerouslySetInnerHTML={{ __html: defs }} />
      <div className="tsx-glow" />
      <h2>NEW DROP</h2>
      <div className="tsx-stage" ref={stage} dangerouslySetInnerHTML={{ __html: shirts }} />
      <Link className="tsx-btn" to="/shop">Shop Now</Link>
    </section>
  );
}
