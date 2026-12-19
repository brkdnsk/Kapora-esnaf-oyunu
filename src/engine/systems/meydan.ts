/**
 * Kodla arkadaşa meydan okuma (sunucusuz): kulübün kimliği (ad, forma, arma) ve kadro gücü kısa,
 * kopyalanabilir bir koda dönüşür. Arkadaş kodu girince kendi takımıyla o takıma karşı dostluk maçı
 * oynar; canlı maç motoru aynıdır. Puan, para, sakatlık ve ceza yok; yalnızca küçük moral ve güven.
 *
 * Kod: `ESN1.<veri>.<sağlama>`. Veri base64url; sağlama, tuzlanmış FNV-1a. Elle değiştirilmiş ya da
 * eksik kopyalanmış kod reddedilir. (Sağlama gizli değildir; amaç kazara bozulmayı ve kolay oynamayı
 * yakalamak. Tek oyunculu, ödülsüz bir maç olduğu için bu yeterli.)
 */
import { adjTrust, clamp, log } from '../helpers';
import type { Club, CrestShape, CrestSymbol, DuelTeam, GameState, KitPattern, LiveMatch } from '../types';
import { kitOf, teamPower } from './kulup';
import { isFit } from './kadro';
import { isMatchDay } from './kulup';
import { isCupDay } from './kupa';
import { kickoff, playedIds } from './mac';
import { districtIndex } from './tasinma';

export const DUEL_PREFIX = 'ESN1';
const SALT = 'esnaf-meydan-okuma/v1';
const PATTERNS: KitPattern[] = ['duz', 'dikey', 'kusak', 'yarim', 'capraz', 'omuz', 'damali', 'yildiz'];
const CRESTS: CrestShape[] = ['kalkan', 'yuvarlak', 'eski'];
const SYMBOLS: CrestSymbol[] = ['harf', 'yildiz', 'simsek', 'top', 'tac', 'dalga', 'kartal'];
export const POW_MIN = 15;
export const POW_MAX = 110;

// ── base64url (tarayıcıda ve testte aynı; btoa'ya güvenmez) ──
const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
function toB64(bytes: Uint8Array) {
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const n = (bytes[i] << 16) | ((bytes[i + 1] ?? 0) << 8) | (bytes[i + 2] ?? 0);
    const k = Math.min(3, bytes.length - i);
    out += B64[(n >> 18) & 63] + B64[(n >> 12) & 63] + (k > 1 ? B64[(n >> 6) & 63] : '') + (k > 2 ? B64[n & 63] : '');
  }
  return out;
}
function fromB64(str: string): Uint8Array | null {
  const out: number[] = [];
  let buf = 0, bits = 0;
  for (const ch of str) {
    const v = B64.indexOf(ch);
    if (v < 0) return null;
    buf = (buf << 6) | v;
    bits += 6;
    if (bits >= 8) { bits -= 8; out.push((buf >> bits) & 255); }
  }
  return Uint8Array.from(out);
}
/** Tuzlu FNV-1a, 7 haneli base36 */
export function checksum(data: string) {
  let h = 0x811c9dc5;
  for (const b of new TextEncoder().encode(SALT + data)) { h ^= b; h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(36).toUpperCase().padStart(7, '0');
}

const hex = (c: string) => (/^#[0-9a-f]{6}$/i.test(c) ? c.slice(1).toLowerCase() : 'f3c94b');
const clean = (t: string) => t.replace(/[~|\n\r\t]/g, ' ').replace(/\s+/g, ' ').trim();

export function encodeDuel(t: DuelTeam): string {
  const f = [
    '1', clean(t.name).slice(0, 24), hex(t.color), hex(t.c2), String(PATTERNS.indexOf(t.pattern)), String(CRESTS.indexOf(t.crest)),
    String(SYMBOLS.indexOf(t.symbol)), String(Math.round(t.pow)), String(t.tier), String(t.district ?? 0),
    t.res ? `${t.res.gf}.${t.res.ga}.${clean(t.res.opp).slice(0, 24)}` : '',
  ];
  const data = toB64(new TextEncoder().encode(f.join('~')));
  return `${DUEL_PREFIX}.${data}.${checksum(data)}`;
}

export type DecodeResult = { ok: true; team: DuelTeam } | { ok: false; error: string };
const fail = (error: string): DecodeResult => ({ ok: false, error });
const int = (v: string | undefined) => (v !== undefined && /^\d{1,3}$/.test(v) ? Number(v) : NaN);

export function decodeDuel(raw: string): DecodeResult {
  // mesajın içinden de bulunur: "Kodum: ESN1.xxx.yyy hadi"
  const m = /ESN1\.([A-Za-z0-9_-]+)\.([0-9A-Za-z]{7})/.exec(raw.replace(/\s+/g, ''));
  if (!m) return fail('Bu bir meydan okuma kodu değil');
  const [, data, sum] = m;
  if (checksum(data) !== sum.toUpperCase()) return fail('Kod bozuk ya da değiştirilmiş: sağlama tutmuyor');
  const bytes = fromB64(data);
  if (!bytes) return fail('Kod bozuk');
  let txt: string;
  try { txt = new TextDecoder('utf-8', { fatal: true }).decode(bytes); } catch { return fail('Kod bozuk'); }
  const f = txt.split('~');
  if (f[0] !== '1' || f.length !== 11) return fail('Bu kodun sürümü tanınmıyor');
  const [, name, c1, c2, pa, cr, sy, pw, ti, di, rs] = f;
  const pow = int(pw), tier = int(ti), district = int(di);
  if (name.length < 2 || name.length > 24) return fail('Kulüp adı geçersiz');
  if (!/^[0-9a-f]{6}$/.test(c1) || !/^[0-9a-f]{6}$/.test(c2)) return fail('Renkler geçersiz');
  const pattern = PATTERNS[int(pa)], crest = CRESTS[int(cr)], symbol = SYMBOLS[int(sy)];
  if (!pattern || !crest || !symbol) return fail('Forma ya da arma geçersiz');
  if (!(pow >= POW_MIN && pow <= POW_MAX)) return fail('Kadro gücü geçersiz');
  if (!(tier >= 1 && tier <= 5) || !(district >= 0 && district <= 3)) return fail('Lig ya da semt geçersiz');
  const team: DuelTeam = { name, color: `#${c1}`, c2: `#${c2}`, pattern, crest, symbol, pow, tier, district };
  if (rs) {
    const r = /^(\d{1,2})\.(\d{1,2})\.(.{2,24})$/.exec(rs);
    if (!r) return fail('Rövanş bilgisi bozuk');
    team.res = { gf: +r[1], ga: +r[2], opp: r[3] };
  }
  return { ok: true, team };
}

/** Kulübün meydan okuma kimliği. res: bu kod bir maçın rövanşıysa o maçın skoru (bizim gözümüzden) */
export function duelTeamOf(s: GameState, c: Club, res?: DuelTeam['res']): DuelTeam {
  const k = kitOf(c);
  return {
    name: c.name, color: c.color, c2: k.c2, pattern: k.pattern, crest: k.crest, symbol: k.symbol,
    pow: clamp(Math.round(teamPower(s, c)), POW_MIN, POW_MAX), tier: c.tier, district: districtIndex(s),
    ...(res ? { res } : {}),
  };
}
export const myDuelCode = (s: GameState) => (s.club ? encodeDuel(duelTeamOf(s, s.club)) : null);

/** Dostluk maçı: günde bir, lig/kupa günü değil, gündüz, 11 sağlam oyuncu */
export function canDuel(s: GameState, t?: DuelTeam): string | null {
  const c = s.club;
  if (!c) return 'Önce kulüp kur';
  if (t && encodeDuel({ ...t, res: undefined }) === encodeDuel(duelTeamOf(s, c))) return 'Bu senin kendi kodun';
  if (isMatchDay(s)) return 'Bugün lig maçı var';
  if (isCupDay(s)) return 'Bugün kupa maçı var';
  if (c.live?.day === s.day) return 'Bugün maç oynandı';
  if (s.minute < 9 * 60 || s.minute >= 18 * 60) return 'Dostluk maçı 09:00-18:00 arası';
  if (c.players.filter(isFit).length < 11) return 'Sahaya çıkacak 11 sağlam oyuncu yok';
  return null;
}

export function startDuel(s: GameState, t: DuelTeam) {
  const c = s.club!;
  const name = t.name === c.name ? `${t.name} (misafir)` : t.name;
  kickoff(s, c, { opp: name, home: true, pow: t.pow, duel: { team: t } });
}

/** Maç sonu: puan ve para yok. Galibiyet küçük moral ve +1 güven; rövanş kodu hazırlanır. */
export function finishDuel(s: GameState, c: Club, L: LiveMatch) {
  const d = L.duel!;
  const win = L.gf > L.ga, draw = L.gf === L.ga;
  const mood = win ? 3 : draw ? 1 : -1;
  for (const p of c.players) if (playedIds(L).has(p.id)) p.mood = clamp(p.mood + mood, 10, 100);
  if (win) adjTrust(s, 1);
  d.rematch = encodeDuel(duelTeamOf(s, c, { gf: L.gf, ga: L.ga, opp: d.team.name }));
  log(s, `Dostluk maçı: ${c.name} ${L.gf}-${L.ga} ${d.team.name}. ${win ? 'Mahallede adın duyuldu (+1 güven).' : 'Puan yok, kasa yok; ama rövanş var.'}`, win ? 'good' : 'info');
}

/** Paylaşılacak sonuç metni */
export function duelText(c: Club, L: LiveMatch) {
  const d = L.duel!;
  const r = L.gf > L.ga ? 'kazandık' : L.gf === L.ga ? 'berabere kaldık' : 'kaybettik';
  return `Esnaf dostluk maçı: ${c.name} ${L.gf}-${L.ga} ${d.team.name}, ${r}! Rövanş istersen bu kodu oyunda Kulüp > Meydan okuma'ya yapıştır: ${d.rematch ?? ''}`;
}
