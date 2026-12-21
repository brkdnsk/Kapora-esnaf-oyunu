import { createPortal } from 'react-dom';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { clock, type LogEntry } from '../engine';
import { clean } from './icons';
import { useGame } from './store';

export function Card({ title, right, children, className = '' }: { title?: ReactNode; right?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`card ${className}`}>
      {(title || right) && (
        <div className="card-h">
          <h3>{title}</h3>
          {right}
        </div>
      )}
      {children}
    </section>
  );
}

export function Btn({ children, onClick, disabled, kind = '', title }: { children: ReactNode; onClick: () => void; disabled?: string | null | boolean; kind?: string; title?: string }) {
  const reason = typeof disabled === 'string' ? disabled : undefined;
  const notify = useGame((x) => x.notify);
  // nedeni olan pasif buton: dokununca nedenini söyle (mobilde ipucu balonu yok)
  if (reason)
    return (
      <button className={`btn ${kind} off`} aria-disabled="true" title={reason} onClick={() => notify(reason)}>
        {children}
      </button>
    );
  return (
    <button className={`btn ${kind}`} onClick={onClick} disabled={!!disabled} title={title}>
      {children}
    </button>
  );
}

export function Bar({ v, tone }: { v: number; tone?: string }) {
  const t = tone ?? (v < 30 ? 'bad' : v < 60 ? 'warn' : 'good');
  return (
    <div className={`bar ${t}`}>
      <i style={{ width: `${Math.max(0, Math.min(100, v))}%` }} />
    </div>
  );
}

export function LogFeed({ entries, limit = 6 }: { entries: LogEntry[]; limit?: number }) {
  const list = entries.slice(-limit).reverse();
  return (
    <ul className="logfeed">
      {list.map((l, i) => (
        <li key={`${l.day}-${l.minute}-${i}`} className={l.tone}>
          <time>{clock(l.minute)}</time>
          <span>{clean(l.text)}</span>
        </li>
      ))}
    </ul>
  );
}

export function Spark({ data, w = 80, h = 26 }: { data: number[]; w?: number; h?: number }) {
  if (data.length < 2) return <svg width={w} height={h} />;
  const min = Math.min(...data);
  const max = Math.max(...data);
  const pts = data.map((d, i) => `${(i / (data.length - 1)) * w},${h - 2 - ((d - min) / (max - min || 1)) * (h - 4)}`).join(' ');
  const up = data[data.length - 1] >= data[0];
  return (
    <svg width={w} height={h} className={`spark ${up ? 'up' : 'down'}`} aria-hidden>
      <polyline points={pts} fill="none" strokeWidth="1.6" />
    </svg>
  );
}

/** Gün gün net durum grafiği: sıfır çizgisi, alan dolgusu, son değer */
export function NetChart({ data, h = 96 }: { data: number[]; h?: number }) {
  const W = 320;
  if (data.length < 2) return <p className="note">Grafik ilk gün kapanınca başlar.</p>;
  const min = Math.min(0, ...data);
  const max = Math.max(0, ...data);
  const y = (v: number) => 6 + (1 - (v - min) / (max - min || 1)) * (h - 12);
  const x = (i: number) => (i / (data.length - 1)) * W;
  const line = data.map((d, i) => `${x(i).toFixed(1)},${y(d).toFixed(1)}`).join(' ');
  const last = data[data.length - 1];
  const tone = last >= 0 ? 'good' : 'bad';
  return (
    <svg className={`netchart ${tone}`} viewBox={`0 0 ${W} ${h}`} preserveAspectRatio="none" aria-label="Net durum grafiği">
      <line x1="0" x2={W} y1={y(0)} y2={y(0)} className="zero" />
      <polygon points={`0,${y(0)} ${line} ${W},${y(0)}`} className="area" />
      <polyline points={line} className="ln" vectorEffect="non-scaling-stroke" />
      <circle cx={x(data.length - 1)} cy={y(last)} r="3.5" className="dot" />
    </svg>
  );
}

/** Kart içinden açılan alt paneller: uygulama köküne çizilir ki diğer kartların altında kalmasın */
export function Overlay({ onClose, children, className = '', wrap = '' }: { onClose: () => void; children: ReactNode; className?: string; wrap?: string }) {
  const root = document.querySelector('.phone') ?? document.body;
  return createPortal(
    <div className={`overlay ${wrap}`} onClick={onClose}>
      <div className={`sheet ${className}`} onClick={(e) => e.stopPropagation()}>{children}</div>
    </div>,
    root,
  );
}

/** Sayıyı eskisinden yenisine akıtır (kasa, gün sonu). Hareket azaltma açıksa ya da sekme gizliyse anında. */
export function useTween(value: number, ms = 600, onStep?: (i: number) => void, initial?: number) {
  const [shown, setShown] = useState(initial ?? value);
  const from = useRef(initial ?? value);
  useEffect(() => {
    const start = from.current;
    if (start === value) return;
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduce || document.hidden || typeof requestAnimationFrame !== 'function') { from.current = value; setShown(value); return; }
    const t0 = performance.now();
    let raf = 0, steps = 0;
    const loop = (now: number) => {
      const k = Math.min(1, (now - t0) / ms);
      const e = 1 - Math.pow(1 - k, 3);
      const v = start + (value - start) * e;
      from.current = v;
      setShown(v);
      const st = Math.floor(k * 14);
      if (onStep && st > steps) { steps = st; onStep(st); }
      if (k < 1) raf = requestAnimationFrame(loop);
      else from.current = value;
    };
    raf = requestAnimationFrame(loop);
    // gizli sekmede rAF durur: süre dolunca son değere atla
    const guard = setTimeout(() => { from.current = value; setShown(value); }, ms + 400);
    return () => { cancelAnimationFrame(raf); clearTimeout(guard); };
  }, [value]);
  return shown;
}
