/**
 * Kısa kart dili: yeni senaryolar veri olarak yazılır.
 * Bir seçeneğin etkisi (para, memnuniyet, güven, huzur, zemin, kantin, süre) ve riski tek nesnede durur;
 * ipucu satırı ve "kasada para yok" kontrolü buradan kendiliğinden üretilir.
 *
 * Metinlerde yer tutucular: {T} takım, {K} kaptan, {A} mahalleden biri, {S} sahanın adı.
 */
import type { Choice, EventDef, EventTag } from '../../events';
import { money } from '../../format';
import { addCash, adjSat, adjTrust, clamp, log, sahaAdi } from '../../helpers';
import { chance, rand } from '../../rng';
import type { GameState, Tone, TxCategory } from '../../types';
import { adjHuzur } from '../../systems/life';
import { galleryOpen, marketOpen } from '../../systems/gallery';
import { mevsimOf } from '../../systems/mevsim';

export interface Fx {
  cash?: number;
  cat?: TxCategory;
  sat?: number;
  trust?: number;
  huzur?: number;
  /** zemin bakımı (puan) */
  zemin?: number;
  /** kantin canlanması (gün) */
  kantin?: number;
  /** harcanan oyun dakikası */
  min?: number;
  msg?: string;
  tone?: Tone;
}
export interface Opt {
  l: string;
  h?: string;
  fx?: Fx;
  /** p olasılıkla ok, yoksa bad */
  risk?: { p: number; ok: Fx; bad: Fx };
}
export type Can = 'takim' | 'galeri' | 'pazar' | 'kis' | 'yaz' | 'sonbahar' | 'ilkbahar' | 'soguk';
interface More { cd?: number; w?: number; min?: number; can?: Can | Can[] | ((s: GameState) => boolean) }

const ADLAR = ['Bakkal Remzi', 'Terzi Necmi', 'Fırıncı Hamdi', 'Emekli öğretmen Sevim Hanım', 'Muhtar Şükrü', 'Berber Orhan', 'Manav Cafer', 'Kuaför Nalan', 'Taksici Yaşar', 'Eczacı Feride', 'Apartman yöneticisi Hilmi', 'Kasap İsmet', 'Kırtasiyeci Gül', 'Tamirci Selo', 'Simitçi Bayram', 'Mahallenin delisi Cemal'];

function oneOf<T>(s: GameState, xs: T[]): T {
  return xs[Math.floor(rand(s) * xs.length) % xs.length];
}

const fill = (t: string, c: Record<string, string>) => t.replace(/\{([TKAS])\}/g, (_, k: string) => c[k] ?? '');

function hintOf(fx?: Fx): string {
  if (!fx) return '';
  const p: string[] = [];
  if (fx.cash) p.push(`${fx.cash > 0 ? '+' : '-'}${money(Math.abs(fx.cash))}`);
  if (fx.sat) p.push(fx.sat > 0 ? 'memnuniyet artar' : 'memnuniyet düşer');
  if (fx.trust) p.push(fx.trust > 0 ? 'güven artar' : 'güven düşer');
  if (fx.huzur) p.push(fx.huzur > 0 ? 'huzur artar' : 'huzur azalır');
  if (fx.zemin) p.push(fx.zemin > 0 ? 'zemin düzelir' : 'zemin yıpranır');
  if (fx.kantin) p.push('kantin canlanır');
  if (fx.min) p.push(`${fx.min} dk`);
  return p.join(' · ');
}

function run(s: GameState, fx: Fx, title: string): number {
  if (fx.cash) addCash(s, fx.cash, fx.cat ?? (fx.cash > 0 ? 'yan_gelir' : 'diger'), title);
  if (fx.sat) adjSat(s, fx.sat);
  if (fx.trust) adjTrust(s, fx.trust);
  if (fx.huzur) adjHuzur(s, fx.huzur, title);
  if (fx.zemin) s.pitch.facilities.zemin.condition = clamp(s.pitch.facilities.zemin.condition + fx.zemin, 0, 100);
  if (fx.kantin) s.pitch.kantinBoostDays = Math.max(s.pitch.kantinBoostDays, fx.kantin);
  if (fx.msg) log(s, fx.msg, fx.tone ?? 'info');
  return fx.min ?? 0;
}

function canOf(c: More['can']): ((s: GameState) => boolean) | undefined {
  if (!c) return undefined;
  if (typeof c === 'function') return c;
  const xs = Array.isArray(c) ? c : [c];
  return (s) =>
    xs.every((x) => {
      if (x === 'takim') return s.pitch.teams.some((t) => t.active);
      if (x === 'galeri') return galleryOpen(s);
      if (x === 'pazar') return marketOpen(s);
      if (x === 'soguk') return mevsimOf(s) === 'kis' || mevsimOf(s) === 'sonbahar';
      return mevsimOf(s) === x;
    });
}

/**
 * Denge: masraf ve olumsuz etkiler yarıya iner, kazançlar aynen kalır. Böylece kartlar renk katar ama
 * eski fırsat kartlarının (sabit takım, kurumsal maç, komisyon) yerini alıp oyunu zorlaştırmaz.
 */
export const KAYIP = 0.35;
function soft(fx?: Fx): Fx | undefined {
  if (!fx) return fx;
  const k = (v?: number, step = 1) => (v !== undefined && v < 0 ? Math.round((v * KAYIP) / step) * step || -step : v);
  return { ...fx, cash: k(fx.cash, 50), sat: k(fx.sat), trust: k(fx.trust), huzur: k(fx.huzur), zemin: k(fx.zemin) };
}

/** Yeni senaryo kartı */
export function K(id: string, tag: EventTag, saat: [number, number], title: string, text: string, opts: Opt[], o: More = {}): EventDef {
  opts = opts.map((x) => {
    const fx = soft(x.fx);
    // etiketteki "(800 ₺)" gibi tutarlar yeni masrafla aynı kalsın (riskli seçenekte başarılı sonucun masrafı)
    const src = x.fx?.cash && x.fx.cash < 0 ? x.fx : x.risk?.ok.cash && x.risk.ok.cash < 0 ? x.risk.ok : undefined;
    const to = src && soft(src)!.cash!;
    const num = (n: number) => money(-n).replace(/\u00a0₺$/, '');
    const re = (str?: string) => (str && src && to ? str.split(`${num(src.cash!)} ₺`).join(`${num(to)} ₺`) : str);
    return { ...x, l: re(x.l)!, h: re(x.h), fx, risk: x.risk && { p: x.risk.p, ok: soft(x.risk.ok)!, bad: soft(x.risk.bad)! } };
  });
  const needsTeam = /\{[TK]\}/.test(text) || opts.some((x) => /\{[TK]\}/.test(x.l));
  const userCan = canOf(o.can);
  return {
    id,
    tag,
    icon: tag,
    random: {
      weight: o.w ?? 0.45,
      from: saat[0] * 60,
      to: saat[1] * 60,
      cooldown: o.cd ?? 10,
      minDay: o.min ?? 2,
      can: needsTeam || userCan ? (s) => (!needsTeam || s.pitch.teams.some((t) => t.active)) && (!userCan || userCan(s)) : undefined,
      prepare: (s) => {
        const ts = s.pitch.teams.filter((t) => t.active);
        if (needsTeam && !ts.length) return null;
        const t = ts.length ? oneOf(s, ts) : null;
        return { T: t?.name ?? '', K: t?.captain ?? '', A: oneOf(s, ADLAR), S: sahaAdi(s) };
      },
    },
    title: (c) => fill(title, c),
    text: (c) => fill(text, c),
    choices: (c, s): Choice[] =>
      opts.map((x) => {
        const cost = Math.min(x.fx?.cash ?? 0, x.risk?.ok.cash ?? 0, x.risk?.bad.cash ?? 0, 0);
        return {
          label: fill(x.l, c),
          hint: x.h ?? ([hintOf(x.fx), x.risk ? 'şansa bağlı' : ''].filter(Boolean).join(' · ') || undefined),
          disabled: cost < 0 && s.cash < -cost ? 'Kasada yeterli para yok' : null,
          safe: cost === 0 && !x.risk && !((x.fx?.sat ?? 0) < 0 || (x.fx?.trust ?? 0) < 0 || (x.fx?.huzur ?? 0) < 0 || (x.fx?.zemin ?? 0) < 0),
          apply: (s) => {
            const t = fill(title, c);
            let m = x.fx ? run(s, { ...x.fx, msg: x.fx.msg && fill(x.fx.msg, c) }, t) : 0;
            if (x.risk) {
              const r = chance(s, x.risk.p) ? x.risk.ok : x.risk.bad;
              m += run(s, { ...r, msg: r.msg && fill(r.msg, c), tone: r.tone ?? (r === x.risk.ok ? 'good' : 'bad') }, t);
            }
            return m || undefined;
          },
        };
      }),
  };
}
