import type { EventDef } from '../events';
import { money } from '../format';
import { log } from '../helpers';
import * as pert from '../systems/pert';
import type { PertCtx } from '../systems/pert';

const pct = (x: number) => (x >= 0.85 ? 'yüksek' : x >= 0.45 ? 'orta' : 'düşük');

/** Saha ve galeri hissi dalgası: pert ihalesi */
export const PERT_EVENTS: EventDef[] = [
  {
    id: pert.CARD,
    tag: 'galeri',
    icon: '🚨',
    title: (c: PertCtx) => `Pert ihalesi: ${c.vehicle.title}`,
    text: (c: PertCtx) => {
      const heavy = pert.heavyCost(c);
      return `${c.company} yediemindeki ağır hasarlı aracı kapalı zarfla satıyor. ${c.damage}, ${c.vehicle.km.toLocaleString('tr-TR')} km. Sağlam hali ${money(c.value)}; toparlarsan pert kaydıyla ≈ ${money(pert.fixedValue(c))} eder. Ağır hasar tamiri ≈ ${money(heavy)}. Sökünce altından ne çıkacağı belli olmaz.`;
    },
    choices: (c: PertCtx, s) => [
      ...pert.BIDS.map((k, i) => ({
        label: `${['Muhammen bedel', 'Biraz üstü', 'Kararlı teklif'][i]}: ${money(pert.bidAmount(c, k))}`,
        hint: `Kazanma şansı ${pct(pert.winChance(k))} · tamirle maliyet ≈ ${money(pert.bidAmount(c, k) + pert.heavyCost(c))}`,
        disabled: pert.canBid(s, c, k),
        apply: (s: Parameters<typeof pert.bid>[0]) => { pert.bid(s, c, k); return 20; },
      })),
      { label: 'Bu ihaleye girme', apply: (s) => log(s, `${c.vehicle.title} pert ihalesine girmedin.`, 'info') },
    ],
  },
];
