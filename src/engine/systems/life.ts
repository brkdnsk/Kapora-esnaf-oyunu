/**
 * Hayat: dükkânın dışındaki dünya. Huzur göstergesi, sevgili/aile/arkadaş hikâyeleri
 * ve gündelik dertler. Günde en fazla bir hayat kartı gelir.
 */
import { adjTrust, clamp, log, queueEvent } from '../helpers';
import { addCompanyTeam } from './takim';
import { chance, weightedPick } from '../rng';
import type { GameState, Vehicle } from '../types';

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
  why?: { d: number; text: string; at: number };
  /** Araç sattığın insanlar: geri dönebilirler */
  customers?: Customer[];
  memDay?: number;
}
export interface Customer { name: string; car: string; day: number; defect: number; fair: boolean; back?: 'mutlu' | 'sikayet' }

export function ensureLife(s: GameState): LifeState {
  s.life ??= { partner: 'Elif', huzur: 55, stage: 'yok', loveDay: 2, lastDay: 0, kerem: null, done: [] };
  return s.life;
}
export const huzurOf = (s: GameState) => s.life?.huzur ?? 55;
export function adjHuzur(s: GameState, d: number, why?: string) {
  const l = ensureLife(s);
  const before = l.huzur;
  l.huzur = clamp(l.huzur + d, 0, 100);
  if (why && Math.round(l.huzur) !== Math.round(before)) noteHuzur(s, l.huzur - before, why);
}
/** Huzurun son değişimi ve nedeni: üst barda kısa süre görünür */
export function noteHuzur(s: GameState, d: number, why: string) {
  const l = ensureLife(s);
  l.why = { d: Math.round(d), text: why, at: s.day * 1440 + s.minute };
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
  { id: 'bayram', day: 18 },
];

/** Gündelik dertler: tekrar edebilir (bekleme süresiyle) */
export const TROUBLES: { id: string; w: number; cd: number; can?: (s: GameState) => boolean }[] = [
  // panel kararı S2: hayat kartları azaldı; kalanlar sahaya ve çarşıya bağlı
  { id: 'dugun_davetiyesi', w: 1, cd: 10 },
  { id: 'kuzen_nisan', w: 1, cd: 14, can: (s) => s.pitch.slots.some((x) => x.hour >= 19 && x.status === 'rezerve') },
  { id: 'yorgunluk', w: 2, cd: 5, can: (s) => huzurOf(s) < 35 },
  { id: 'mac_bileti', w: 0.8, cd: 12 },
  { id: 'komsu_cocuk', w: 0.8, cd: 10 },
];

/** Her tam saatte (10–21 arası): bugün hayat kartı yoksa belki bir tane */
/** Satışta: alıcıyı hatırla (gizli kusur kaldıysa geri gelebilir) */
export function rememberSale(s: GameState, v: Vehicle, price: number, buyer: string) {
  if (/toptanc/i.test(buyer)) return;
  const l = ensureLife(s);
  l.customers ??= [];
  // her kusur ortaya çıkmaz: yarı ihtimalle alıcı fark etmez
  const defect = v.hidden.length && chance(s, 0.5) ? v.hidden.reduce((a, d) => a + d.repairCost, 0) : 0;
  const visible = v.marketValue - v.revealed.reduce((a, d) => a + d.valueHit, 0);
  l.customers.push({ name: buyer, car: v.title, day: s.day, defect, fair: price <= visible * 1.03 });
  if (l.customers.length > 12) l.customers.shift();
  // galeri–saha bağı: memnun alıcının şirket takımı sahayı denemek ister
  if (price <= visible * 1.03 && !/\(/.test(buyer) && chance(s, 0.22)) {
    const t = addCompanyTeam(s, buyer);
    if (t) log(s, `${buyer}: "Bizim şirketin takımı var, maçları senin sahada yapalım." ${t.name} mahalle takımlarına katıldı.`, 'good');
  }
}

/** Eski müşteri dönüşü: günde en fazla bir, satıştan en az 3 gün sonra */
function customerReturn(s: GameState, H: number) {
  const l = ensureLife(s);
  if (H < 10 || H > 18 || l.memDay === s.day || !l.customers?.length) return;
  const c = l.customers.find((x) => !x.back && s.day - x.day >= 3 && (x.defect > 0 || x.fair));
  if (!c || !chance(s, 0.06)) return;
  l.memDay = s.day;
  c.back = c.defect > 0 ? 'sikayet' : 'mutlu';
  queueEvent(s, c.defect > 0 ? 'eski_musteri_sikayet' : 'eski_musteri_mutlu', { name: c.name, car: c.car, cost: Math.max(500, Math.round((c.defect * 0.5) / 500) * 500) });
}

export function lifeHourly(s: GameState, H: number) {
  customerReturn(s, H);
  const l = ensureLife(s);
  if (H < 10 || H > 21 || l.lastDay === s.day || s.closing) return;
  // hikâye kartı vaktinde gelir (öğleden sonra), dert kartı rastgele
  const love = H >= 13 ? nextLove(s) : null;
  if (love && chance(s, 0.8)) return fire(s, love);
  if (l.kerem && s.day >= l.kerem.dueDay && H >= 11) return fire(s, 'kerem_donus');
  const once = ONCE.find((o) => s.day >= o.day && !isDone(s, o.id));
  if (once && H >= 11 && chance(s, 0.4)) return fire(s, once.id);
  if (!chance(s, 0.022)) return;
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
  adjHuzur(s, l.stage === 'evli' ? -0.8 : -1.5, l.stage === 'evli' ? 'Gece: ev hayatı yorar ama tutar' : 'Gece: kendine vakit ayırmadın');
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

export interface StoryLine { kind: 'ask' | 'aile' | 'dost' | 'musteri' | 'huzur'; text: string; tone: 'good' | 'bad' | 'info' }
/** Oyun sonu "Hikâyen" bölümü: verdiğin kararların izi */
export function storyLines(s: GameState): StoryLine[] {
  const l = s.life;
  if (!l) return [];
  const out: StoryLine[] = [];
  const p = l.partner;
  const ask: Record<LifeStage, [string, StoryLine['tone']] | null> = {
    yok: null,
    tanisti: [`${p} ile tanıştınız ama iş hep araya girdi.`, 'info'],
    sevgili: [`${p} ile sevgilisiniz; dükkân kapanınca seni bekleyen biri var.`, 'good'],
    nisanli: [`${p} ile nişanlısınız, düğün tarihi konuşuluyor.`, 'good'],
    evli: [`${p} ile evlendiniz.`, 'good'],
    ayrildi: [`${p} gitti. Senet döndü ama kalp kırıldı.`, 'bad'],
  };
  const a = ask[l.stage];
  if (a) out.push({ kind: 'ask', text: a[0], tone: a[1] });
  if (isDone(s, 'anne_yaninda')) out.push({ kind: 'aile', text: 'Annen hastaneye düştüğünde yanındaydın.', tone: 'good' });
  else if (isDone(s, 'anne_ihmal')) out.push({ kind: 'aile', text: 'Annen hastanedeyken gidemedin; bu hâlâ içinde.', tone: 'bad' });
  if (isDone(s, 'kerem_iyi')) out.push({ kind: 'dost', text: 'Kerem borcunu ödedi; dostluğunuz sağlam.', tone: 'good' });
  else if (isDone(s, 'kerem_kacti')) out.push({ kind: 'dost', text: 'Kerem parayı alıp kayboldu.', tone: 'bad' });
  else if (isDone(s, 'kerem_red')) out.push({ kind: 'dost', text: 'Kerem\'e zor gününde "yok" dedin.', tone: 'info' });
  else if (l.kerem) out.push({ kind: 'dost', text: 'Kerem\'in borcu hâlâ açık.', tone: 'info' });
  const cs = l.customers ?? [];
  if (cs.length) {
    const happy = cs.filter((c) => c.back === 'mutlu').length;
    const angry = cs.filter((c) => c.back === 'sikayet').length;
    const extra = [happy && `${happy} müşterin akrabasını getirdi`, angry && `${angry} müşterin şikâyete geldi`].filter(Boolean).join(', ');
    out.push({ kind: 'musteri', text: `${cs.length} kişiye araba sattın${extra ? `; ${extra}` : ''}.`, tone: angry > happy ? 'bad' : 'good' });
  }
  const h = l.huzur;
  out.push({ kind: 'huzur', text: h >= 75 ? 'Huzurlusun; yüzün gülüyor.' : h >= 45 ? 'Yorgunsun ama ayaktasın.' : h >= 25 ? 'Çok yoruldun; kendine vakit ayırmadın.' : 'Tükendin; kasa dolsa da içi boş.', tone: h >= 45 ? 'good' : 'bad' });
  return out;
}
