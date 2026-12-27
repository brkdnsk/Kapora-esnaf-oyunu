import { diff } from './difficulty';
import { miss } from './systems/rhythm';
import { adjSat, log, pullQueue, setPreQueue } from './helpers';
import { chance, weightedPick } from './rng';
import type { GameState } from './types';
import { eventBlocked } from './systems/tesis';
import { galleryOpen } from './systems/gallery';
import type { KararSonuc } from './systems/gunkarar';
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
import { KARAR_EVENTS } from './content/kararkart';
import { PERT_EVENTS } from './content/events10';

const EVENT_DEFS = [...BASE_DEFS, ...MORE_EVENTS, ...BIZ_EVENTS, ...RHYTHM_EVENTS, ...LIFE_EVENTS, ...RISK_EVENTS, ...MORE_EVENTS2, ...GROWTH_EVENTS, ...BAG_EVENTS, ...TANITIM_EVENTS, ...PERT_EVENTS, ...KARAR_EVENTS, ...SAHA_SENARYO, ...MAHALLE_SENARYO, ...GALERI_SENARYO, ...EKIP_SENARYO, ...AKSAM_SENARYO];

export type EventTag = 'saha' | 'galeri' | 'kasa' | 'yan' | 'ekip' | 'genel' | 'hayat';

export interface Choice {
  label: string;
  hint?: string;
  disabled?: string | null;
  /** Parasız, risksiz, olumsuz etkisiz: küçük olay sormadan böyle hallolabilir */
  safe?: boolean;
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
  /** Etiket yerine yazılacak özel başlık */
  chip?: string;
  /** Kartın tepesinde önceki kararın sonucu */
  top?: (ctx: any) => KararSonuc | null;
}

export const DEFS: Record<string, EventDef> = Object.fromEntries(EVENT_DEFS.map((d) => [d.id, d]));

export interface EventView {
  uid: string;
  icon: string;
  tag: EventTag;
  title: string;
  text: string;
  chip?: string;
  top?: KararSonuc | null;
  choices: { label: string; hint?: string; disabled?: string | null }[];
}

/**
 * Kartın seçenekleri. Hepsi kapalıysa (çoğunlukla kasa boşken) oyun kilitlenmesin diye
 * parasız bir çıkış eklenir; indeksler değişmez, çıkış hep sonuncudur.
 */
export function choicesOf(s: GameState, def: EventDef, ctx: any): Choice[] {
  const list = def.choices(ctx, s);
  if (list.some((c) => !c.disabled)) return list;
  return [...list, {
    label: 'Param yok, idare et',
    hint: 'bedava · memnuniyet biraz düşer',
    apply: (g) => {
      adjSat(g, -1);
      log(g, `${def.title(ctx, g)}: kasada para yoktu, idare ettin.`, 'warn');
    },
  }];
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
    chip: def.chip,
    top: def.top?.(ev.ctx),
    choices: choicesOf(s, def, ev.ctx).map(({ label, hint, disabled }) => ({ label, hint, disabled })),
  };
}

/** Seçimi uygular; harcanan dakikayı döndürür. */
export function resolveEvent(s: GameState, index: number): number {
  const ev = s.activeEvent;
  if (!ev) return 0;
  const def = DEFS[ev.defId];
  const choice = choicesOf(s, def, ev.ctx)[index];
  if (!choice || choice.disabled) return 0;
  s.activeEvent = null;
  const h0 = s.life?.huzur;
  const title = def.title(ev.ctx, s);
  noteHabit(s, ev.defId, index, choice.label, title);
  const mins = (choice.apply(s) as number | undefined) ?? 0;
  if (s.life && h0 !== undefined && Math.round(s.life.huzur) !== Math.round(h0)) s.life.why = { d: Math.round(s.life.huzur - h0), text: title, at: s.day * 1440 + s.minute };
  return mins;
}

// ───────────── kart diyeti ─────────────
/** Aynı cevap kaç kez üst üste verilince kart otomatik kurala döner */
export const HABIT_N = 3;
/**
 * Otomatik kurala dönebilen kartlar: sık gelen, düşük riskli, seçenekleri hep aynı sırada olanlar.
 * Hikâye ve büyük para kartları burada yok; onlar hep sorulur.
 */
export const RULE_OK = new Set(['elektrik_faturasi', 'haftaya_vereyim', 'eksik_oyuncu', 'file_yirtildi', 'su_kesintisi', 'husnu_komisyon', 'okey_kavgasi', 'veresiye_defteri', 'eski_musteri_mutlu']);

/** Cevabı say: üst üste aynı cevap HABIT_N'e varınca kart otomatik kural olur */
function noteHabit(s: GameState, id: string, i: number, label: string, title: string) {
  if (!RULE_OK.has(id)) return;
  s.habits ??= {};
  const h = s.habits[id];
  s.habits[id] = h && h.i === i ? { i, n: h.n + 1 } : { i, n: 1 };
  if (s.habits[id].n >= HABIT_N && !s.rules?.[id]) {
    s.rules ??= {};
    s.rules[id] = { i, label: label.replace(/\s*\([^)]*₺[^)]*\)/g, ''), title, since: s.day, n: 0 };
    log(s, `Kart diyeti: "${title}" kartında ${HABIT_N} kez üst üste "${label}" dedin. Artık sorulmaz, böyle yapılır (Görevler > Otomatik kurallar).`, 'info');
  }
}

/** Kuyruktaki otomatik kurallı kartları sormadan uygula. Seçenek o an yapılamıyorsa kart açılır. */
export function autoRules(s: GameState) {
  if (!s.rules) return;
  for (let k = 0; k < s.eventQueue.length;) {
    const ev = s.eventQueue[k];
    const r = s.rules[ev.defId];
    const def = DEFS[ev.defId];
    const ch = r && def ? def.choices(ev.ctx, s)[r.i] : undefined;
    if (!r || !def || !ch || ch.disabled) { k++; continue; }
    s.eventQueue.splice(k, 1);
    const title = def.title(ev.ctx, s);
    ch.apply(s);
    r.n = (r.n ?? 0) + 1;
    log(s, `Otomatik: ${title} → ${ch.label}`, 'info');
  }
}
setPreQueue(autoRules);

/** Kuralı kaldır: kart yine sorulur, sayaç sıfırlanır */
export function clearRule(s: GameState, id: string) {
  if (!s.rules?.[id]) return false;
  delete s.rules[id];
  if (s.habits) delete s.habits[id];
  return true;
}
/** Senaryo kartları (content/senaryo) ayrı kurayla gelir: oyunun para motoru olan eski kartların sıklığına dokunmaz */
const SENARYO = new Set([...SAHA_SENARYO, ...MAHALLE_SENARYO, ...GALERI_SENARYO, ...EKIP_SENARYO, ...AKSAM_SENARYO].map((d) => d.id));
const RANDOM_POOL = EVENT_DEFS.filter((d) => d.random && !SENARYO.has(d.id));
const SENARYO_POOL = EVENT_DEFS.filter((d) => d.random && SENARYO.has(d.id));
/** Eski kart çıkmayan saatte senaryo kartı gelme şansı */
export const SENARYO_SANS = 0.1;
/** Günde karar isteyen kart bütçesi: aşılınca yeni olay kartı çıkmaz, küçük olaylar tek satırlık haber olur */
export const KART_BUTCE = 4;
/** İlk üç gün daha sakin */
export const kartButce = (s: GameState) => (s.district || (s.season ?? 1) > 1 ? KART_BUTCE : Math.min(KART_BUTCE, s.day));
/** Gün aşırı bir senaryo kartı soru olarak gelir (öteki gün yalnız günün kararı); fazlası kendiliğinden hallolur */
export const senaryoSoru = (s: GameState) => s.day % 2;
/** Günde kendiliğinden hallolan küçük olay üst sınırı */
export const SESSIZ_MAX = 2;

export const cardsToday = (s: GameState) => (s.rhythm?.cardsDay === s.day ? s.rhythm.cards ?? 0 : 0) + s.eventQueue.filter((e) => e.defId !== 'gunun_karari').length;

export function rollRandomEvents(s: GameState, force = false) {
  const full = cardsToday(s) >= kartButce(s);
  // ritim yöneticisi boşlukları doldurduğu için doğal olay şansı biraz düşük
  let pool = RANDOM_POOL;
  if (!force && !chance(s, diff(s).eventChance * 0.68)) {
    // eski kart çıkmadı: boş kalan saate arada bir senaryo kartı
    if (!chance(s, SENARYO_SANS)) return;
    pool = SENARYO_POOL;
  }
  if (full && pool === RANDOM_POOL) return;
  const quiet = pool === SENARYO_POOL && (full || (s.rhythm?.senaryo ?? 0) >= senaryoSoru(s));
  if (quiet && (s.rhythm?.quiet ?? 0) >= SESSIZ_MAX) return;
  // akşam kartları yığılmasın: 18:00 sonrası saatte en fazla bir kart
  const lc = s.rhythm?.lastCard;
  if (!force && s.minute >= 18 * 60 && lc !== undefined && lc > s.day * 1440 + s.minute - 60) return;
  const candidates = pool.filter((d) => {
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
  // senaryo kartlarında görülen geri plana düşer, görülmemişler öne geçer (eski kartlarda bunu kart diyeti yapar)
  const seen = s.seenCards ?? {};
  const def = weightedPick(s, candidates, (d) => d.random!.weight / (pool === SENARYO_POOL ? 1 + (seen[d.id] ?? 0) : 1));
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
  if (quiet) {
    // küçük olay: parasız bir yol varsa sormadan hallolur, yoksa bugün hiç yaşanmaz
    const c = def.choices(ctx, s).find((x) => x.safe && !x.disabled);
    if (!c) return;
    c.apply(s);
    log(s, `Kendiliğinden halloldu: ${def.title(ctx, s)} → ${c.label}`, 'info');
    if (s.rhythm) s.rhythm.quiet = (s.rhythm.quiet ?? 0) + 1;
    return;
  }
  if (pool === SENARYO_POOL && s.rhythm) s.rhythm.senaryo = (s.rhythm.senaryo ?? 0) + 1;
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
