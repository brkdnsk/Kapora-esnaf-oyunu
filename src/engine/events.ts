import { diff } from './difficulty';
import { miss } from './systems/rhythm';
import { log, pullQueue } from './helpers';
import { chance, weightedPick } from './rng';
import type { GameState } from './types';
import { eventBlocked } from './systems/tesis';
import { galleryOpen } from './systems/gallery';
import { EVENT_DEFS as BASE_DEFS } from './content/events';
import { MORE_EVENTS } from './content/events2';
import { BIZ_EVENTS } from './content/events3';
import { RHYTHM_EVENTS } from './content/events4';
import { LIFE_EVENTS } from './content/events5';
import { RISK_EVENTS } from './content/events6';
import { MORE_EVENTS2 } from './content/events7';
import { SAHA_SENARYO } from './content/senaryo/saha';
import { MAHALLE_SENARYO } from './content/senaryo/mahalle';
import { GALERI_SENARYO } from './content/senaryo/galeri';
import { EKIP_SENARYO } from './content/senaryo/ekip';
import { AKSAM_SENARYO } from './content/senaryo/aksam';
import { GROWTH_EVENTS } from './content/events8';
import { BAG_EVENTS } from './content/events9';
import { TANITIM_EVENTS } from './content/tanitim';

const EVENT_DEFS = [...BASE_DEFS, ...MORE_EVENTS, ...BIZ_EVENTS, ...RHYTHM_EVENTS, ...LIFE_EVENTS, ...RISK_EVENTS, ...MORE_EVENTS2, ...GROWTH_EVENTS, ...BAG_EVENTS, ...TANITIM_EVENTS, ...SAHA_SENARYO, ...MAHALLE_SENARYO, ...GALERI_SENARYO, ...EKIP_SENARYO, ...AKSAM_SENARYO];

export type EventTag = 'saha' | 'galeri' | 'kasa' | 'yan' | 'ekip' | 'genel' | 'hayat';

export interface Choice {
  label: string;
  hint?: string;
  disabled?: string | null;
  /** Durumu değiştirir; harcanan oyun dakikasını döndürebilir. */
  apply: (s: GameState) => number | void;
}

export interface EventDef {
  id: string;
  tag: EventTag;
  icon: string;
  /** Rastgele havuzdaysa: ağırlık, saat aralığı, bekleme süresi, koşul */
  random?: {
    weight: number;
    from: number; // dakika
    to: number;
    cooldown: number; // gün
    minDay?: number;
    can?: (s: GameState) => boolean;
    prepare?: (s: GameState) => Record<string, any> | null;
    /** Yalnız dükkânın başındayken gelir; Günü bitir ile geçerken kaçar */
    watch?: string;
  };
  title: (ctx: any, s: GameState) => string;
  text: (ctx: any, s: GameState) => string;
  choices: (ctx: any, s: GameState) => Choice[];
  /** Karar gerektirmeyen haber: oyunu durdurmaz, akışa düşer */
  news?: boolean;
}

export const DEFS: Record<string, EventDef> = Object.fromEntries(EVENT_DEFS.map((d) => [d.id, d]));

export interface EventView {
  uid: string;
  icon: string;
  tag: EventTag;
  title: string;
  text: string;
  choices: { label: string; hint?: string; disabled?: string | null }[];
}

export function getEventView(s: GameState): EventView | null {
  const ev = s.activeEvent;
  if (!ev) return null;
  const def = DEFS[ev.defId];
  return {
    uid: ev.uid,
    icon: def.icon,
    tag: def.tag,
    title: def.title(ev.ctx, s),
    text: def.text(ev.ctx, s),
    choices: def.choices(ev.ctx, s).map(({ label, hint, disabled }) => ({ label, hint, disabled })),
  };
}

/** Seçimi uygular; harcanan dakikayı döndürür. */
export function resolveEvent(s: GameState, index: number): number {
  const ev = s.activeEvent;
  if (!ev) return 0;
  const def = DEFS[ev.defId];
  const choice = def.choices(ev.ctx, s)[index];
  if (!choice || choice.disabled) return 0;
  s.activeEvent = null;
  const h0 = s.life?.huzur;
  const title = def.title(ev.ctx, s);
  const mins = (choice.apply(s) as number | undefined) ?? 0;
  if (s.life && h0 !== undefined && Math.round(s.life.huzur) !== Math.round(h0)) s.life.why = { d: Math.round(s.life.huzur - h0), text: title, at: s.day * 1440 + s.minute };
  return mins;
}

const RANDOM_POOL = EVENT_DEFS.filter((d) => d.random);

export function rollRandomEvents(s: GameState, force = false) {
  // ritim yöneticisi boşlukları doldurduğu için doğal olay şansı biraz düşük
  if (!force && !chance(s, diff(s).eventChance * 0.68)) return;
  // akşam kartları yığılmasın: 18:00 sonrası saatte en fazla bir kart
  const lc = s.rhythm?.lastCard;
  if (!force && s.minute >= 18 * 60 && lc !== undefined && lc > s.day * 1440 + s.minute - 60) return;
  const candidates = RANDOM_POOL.filter((d) => {
    const r = d.random!;
    if (s.minute < r.from || s.minute > r.to) return false;
    if ((s.cooldowns[d.id] ?? 0) > s.day) return false;
    if (r.minDay && s.day < r.minDay) return false;
    if (r.can && !r.can(s)) return false;
    if (d.tag === 'galeri' && !galleryOpen(s)) return false;
    // ev hayatı kartları günde en fazla bir: hayat sisteminin kendi sayacıyla ortak
    if (d.tag === 'hayat' && s.life?.lastDay === s.day) return false;
    if (eventBlocked(s, d.id)) return false;
    if (s.eventQueue.some((e) => e.defId === d.id) || s.activeEvent?.defId === d.id) return false;
    return true;
  });
  // görülen kart geri plana düşer: çok çıkan kartın şansı azalır, görülmemişler öne geçer
  const seen = s.seenCards ?? {};
  const def = weightedPick(s, candidates, (d) => d.random!.weight / (1 + (seen[d.id] ?? 0)));
  if (!def) return;
  if (def.random!.watch && s.rhythm?.ff) {
    s.cooldowns[def.id] = s.day + Math.max(3, def.random!.cooldown);
    miss(s, 'teklif', def.random!.watch);
    return;
  }
  const ctx = def.random!.prepare ? def.random!.prepare(s) : {};
  if (ctx === null) return;
  // aynı kart en az 3 gün tekrar etmesin
  s.cooldowns[def.id] = s.day + Math.max(3, def.random!.cooldown);
  s.seenCards = { ...seen, [def.id]: (seen[def.id] ?? 0) + 1 };
  if (def.tag === 'hayat' && s.life) s.life.lastDay = s.day;
  if (def.news) {
    log(s, `${def.text(ctx, s)}`, 'info');
    def.choices(ctx, s)[0]?.apply(s);
    return;
  }
  s.eventQueue.push({ uid: `ev${++s.uidCounter}`, defId: def.id, ctx });
  if (s.rhythm) s.rhythm.lastCard = s.day * 1440 + s.minute;
}

export function ensureDefsLoaded(s: GameState) {
  if (!s.negotiation) pullQueue(s);
  // Kayıttan yüklenen olayın tanımı silinmişse oyunu kilitlemesin.
  if (s.activeEvent && !DEFS[s.activeEvent.defId]) {
    log(s, 'Eski bir olay kartı atlandı.', 'info');
    s.activeEvent = null;
  }
  s.eventQueue = s.eventQueue.filter((e) => DEFS[e.defId]);
}
