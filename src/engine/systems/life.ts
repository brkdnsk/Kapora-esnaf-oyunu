/**
 * Hayat: dükkânın dışındaki dünya. Huzur göstergesi, sevgili/aile/arkadaş hikâyeleri
 * ve gündelik dertler. Günde en fazla bir hayat kartı gelir.
 */
import { adjTrust, clamp, log, queueEvent } from '../helpers';
import { chance, weightedPick } from '../rng';
import type { GameState } from '../types';

export type LifeStage = 'yok' | 'tanisti' | 'sevgili' | 'nisanli' | 'evli' | 'ayrildi';
export const STAGE_LABEL: Record<LifeStage, string> = {
  yok: 'Henüz tanışmadınız',
  tanisti: 'Tanıştınız',
  sevgili: 'Sevgilin',
  nisanli: 'Nişanlın',
  evli: 'Eşin',
  ayrildi: 'Ayrıldınız',
};
export const PARTNERS = ['Elif', 'Emre', 'Deniz'] as const;

export interface LifeState {
  partner: string;
  huzur: number;
  stage: LifeStage;
  /** Aşk hikâyesinin sonraki kartı en erken bu gün */
  loveDay: number;
  lastDay: number;
  kerem: { amount: number; dueDay: number; delayed: boolean } | null;
  done: string[];
}

export function ensureLife(s: GameState): LifeState {
  s.life ??= { partner: 'Elif', huzur: 55, stage: 'yok', loveDay: 3, lastDay: 0, kerem: null, done: [] };
  return s.life;
}
export const huzurOf = (s: GameState) => s.life?.huzur ?? 55;
export function adjHuzur(s: GameState, d: number) {
  const l = ensureLife(s);
  l.huzur = clamp(l.huzur + d, 0, 100);
}
export const partnerOf = (s: GameState) => ensureLife(s).partner;
export const markDone = (s: GameState, id: string) => {
  const l = ensureLife(s);
  if (!l.done.includes(id)) l.done.push(id);
};
export const isDone = (s: GameState, id: string) => !!s.life?.done.includes(id);

/** Huzurun oyuna etkisi: pazarlıkta sabır */
export const patienceMod = (s: GameState) => (huzurOf(s) < 25 ? -1 : huzurOf(s) >= 75 ? 1 : 0);

/** Aşk hikâyesinin sıradaki kartı */
function nextLove(s: GameState): string | null {
  const l = ensureLife(s);
  if (s.day < l.loveDay) return null;
  switch (l.stage) {
    case 'yok': return 'ask_tanisma';
    case 'tanisti': return 'ask_yemek';
    case 'sevgili': return !isDone(s, 'ask_sitem') ? 'ask_sitem' : l.huzur >= 45 ? 'ask_nisan' : 'ask_sitem2';
    case 'nisanli': return 'ask_dugun';
    default: return null;
  }
}

/** Aile/arkadaş hikâyeleri: belli günden sonra bir kez */
const ONCE: { id: string; day: number }[] = [
  { id: 'kerem_borc', day: 5 },
  { id: 'anne_hastane', day: 8 },
  { id: 'kardes_dershane', day: 12 },
  { id: 'bayram', day: 18 },
];

/** Gündelik dertler: tekrar edebilir (bekleme süresiyle) */
export const TROUBLES: { id: string; w: number; cd: number; can?: (s: GameState) => boolean }[] = [
  { id: 'kucuk_kaza', w: 1, cd: 9 },
  { id: 'park_cezasi', w: 1.2, cd: 6 },
  { id: 'dugun_davetiyesi', w: 1, cd: 8 },
  { id: 'komsu_kavga', w: 0.9, cd: 10 },
  { id: 'telefon_kirildi', w: 0.7, cd: 14 },
  { id: 'eski_arkadas', w: 1, cd: 7 },
  { id: 'dis_agrisi', w: 0.7, cd: 14 },
  { id: 'ev_su_borusu', w: 0.7, cd: 14 },
  { id: 'piyango', w: 0.8, cd: 7 },
  { id: 'yorgunluk', w: 2, cd: 4, can: (s) => huzurOf(s) < 35 },
  { id: 'mac_bileti', w: 0.8, cd: 10 },
  { id: 'komsu_cocuk', w: 0.8, cd: 9 },
];

/** Her tam saatte (10–21 arası): bugün hayat kartı yoksa belki bir tane */
export function lifeHourly(s: GameState, H: number) {
  const l = ensureLife(s);
  if (H < 10 || H > 21 || l.lastDay === s.day || s.closing) return;
  // hikâye kartı vaktinde gelir (öğleden sonra), dert kartı rastgele
  const love = H >= 13 ? nextLove(s) : null;
  if (love && chance(s, 0.5)) return fire(s, love);
  if (l.kerem && s.day >= l.kerem.dueDay && H >= 11) return fire(s, 'kerem_donus');
  const once = ONCE.find((o) => s.day >= o.day && !isDone(s, o.id));
  if (once && H >= 11 && chance(s, 0.4)) return fire(s, once.id);
  if (!chance(s, 0.07)) return;
  const pool = TROUBLES.filter((t) => (s.cooldowns[t.id] ?? 0) <= s.day && (!t.can || t.can(s)));
  const t = weightedPick(s, pool, (x) => x.w);
  if (!t) return;
  s.cooldowns[t.id] = s.day + t.cd;
  fire(s, t.id);
}

function fire(s: GameState, id: string) {
  const l = ensureLife(s);
  l.lastDay = s.day;
  if (ONCE.some((o) => o.id === id)) markDone(s, id);
  queueEvent(s, id, {});
}

/** Gece: huzur kendiliğinden azalır (hayat ilgi ister); uçlarda güvene yansır */
export function lifeDailyClose(s: GameState) {
  const l = ensureLife(s);
  adjHuzur(s, l.stage === 'evli' ? -0.8 : -1.5);
  if (l.huzur < 20) adjTrust(s, -0.5);
  else if (l.huzur >= 75) adjTrust(s, 0.3);
  if (l.huzur < 15 && (l.stage === 'sevgili' || l.stage === 'nisanli') && chance(s, 0.25)) {
    l.stage = 'ayrildi';
    adjHuzur(s, -10);
    log(s, `${l.partner} "Senin için hep dükkân önce geldi" dedi ve gitti. Ayrıldınız.`, 'bad');
  }
}

/** Oyun sonu metnine eklenen hayat cümlesi */
export function lifeEpilogue(s: GameState): string {
  const l = s.life;
  if (!l) return '';
  const p = l.partner;
  if (l.stage === 'evli') return l.huzur >= 50 ? ` Akşamları ${p} kepengi indirmeni bekliyor; evde huzur var.` : ` ${p} ile evlisiniz ama evde soğuk rüzgârlar esiyor.`;
  if (l.stage === 'nisanli') return ` ${p} ile düğün hazırlığı sürüyor.`;
  if (l.stage === 'ayrildi') return ` ${p} gitti; kasa doldu ama ev boş.`;
  if (l.huzur < 30) return ' Kendine hiç vakit ayırmadın; yorgunluk yüzüne vurmuş.';
  return '';
}
