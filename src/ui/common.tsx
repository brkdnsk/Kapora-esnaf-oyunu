import type { ReactNode } from 'react';
import { clock, type LogEntry } from '../engine';
import { clean } from './icons';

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
  return (
    <button className={`btn ${kind}`} onClick={onClick} disabled={!!disabled} title={reason ?? title}>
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
