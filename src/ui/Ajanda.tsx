import { useState } from 'react';
import { Banknote, CloudRain, Gift, Music, Tv, type LucideIcon } from 'lucide-react';
import { ajanda } from '../engine';
import { Ico } from './icons';
import { useS } from './store';

export const AJANDA_ICON: Record<ajanda.AjandaKind, LucideIcon> = { derbi: Tv, yagmur: CloudRain, maas: Banknote, arife: Gift, konser: Music };

/** Yaklaşan özel günler: bugün, yarın, öbür gün */
export function AjandaStrip() {
  const s = useS();
  const list = ajanda.upcoming(s, 3);
  const [open, setOpen] = useState<number | null>(null);
  if (!list.length) return null;
  const when = (d: number) => (d === s.day ? 'Bugün' : d === s.day + 1 ? 'Yarın' : `${d}. gün`);
  return (
    <div className="ajanda">
      <div className="aj-row">
        {list.map((x) => (
          <button key={x.day} className={`aj-chip k-${x.kind} ${x.day === s.day ? 'now' : ''} ${open === x.day ? 'on' : ''}`} onClick={() => setOpen(open === x.day ? null : x.day)}>
            <Ico icon={AJANDA_ICON[x.kind]} size={14} />
            <small>{when(x.day)}</small>
            <b>{ajanda.AJANDA[x.kind].short}</b>
          </button>
        ))}
      </div>
      {open !== null && (() => {
        const k = ajanda.kindOn(s, open)!;
        const d = ajanda.AJANDA[k];
        return (
          <div className="aj-detail">
            <b>{when(open)}: {d.title}</b>
            <p>{d.effect}</p>
            <p className="tip">Dayı: {d.tip}</p>
          </div>
        );
      })()}
    </div>
  );
}
