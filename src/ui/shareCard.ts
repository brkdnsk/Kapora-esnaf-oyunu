/**
 * Paylaşım kartı (PNG, canvas): gün sonu, kulüp sezonu, kupa, senet/borç kapanışı, bölüm, dostluk maçı
 * ve oyun sonu anları. Koyu saha zemini, altın vurgular, arma, büyük rakam, öne çıkan an ve isteğe bağlı
 * meydan okuma kodu. Yalnız istenince çizilir (zayıf telefonu yormaz).
 */
import { career, DIFFICULTY, finance, kulup, meydan, money, signedMoney, tasinma, type Club, type GameState } from '../engine';
import { initials, inkFor, teamColor } from './Crest';

export type MomentKind = 'gun' | 'sezon' | 'kupa' | 'borc' | 'bolum' | 'dostluk' | 'son';
export interface CrestSpec { name: string; color: string; accent?: string; shape?: 'kalkan' | 'yuvarlak' | 'eski'; symbol?: string }
export interface Moment {
  kind: MomentKind;
  /** Seçici çipte */
  label: string;
  /** Kartın üst etiketi */
  tag: string;
  title: string;
  big: string;
  bigLabel: string;
  tone: 'good' | 'bad' | 'gold';
  highlight: string;
  stats: [string, string][];
  crest: CrestSpec;
  /** Skor kartı: sağdaki takım */
  vs?: CrestSpec;
  /** Paylaşım metni */
  text: string;
  /** Yeni olduysa (bugün) önce bu seçilir */
  fresh: boolean;
}

const URL_TXT = 'brkdnsk.github.io/Kapora-esnaf-oyunu';
export const LABEL: Record<MomentKind, string> = { gun: 'Gün sonu', sezon: 'Kulüp sezonu', kupa: 'Kupa', borc: 'Senet', bolum: 'Bölüm', dostluk: 'Dostluk maçı', son: 'Oyun sonu' };

const clubCrest = (c: Club): CrestSpec => {
  const k = kulup.kitOf(c);
  return { name: c.name, color: c.color, accent: k.c2, shape: k.crest, symbol: k.symbol !== 'harf' ? k.symbol : undefined };
};
/** Kulüp yoksa sahanın kendi arması: altın kalkan, baş harfler */
function myCrest(s: GameState): CrestSpec {
  return s.club ? clubCrest(s.club) : { name: s.sahaAdi || 'Esnaf Halı Saha', color: '#f3c94b', accent: '#1d2420', shape: 'kalkan' };
}
const place = (s: GameState) => `${tasinma.districtOf(s).name} · ${DIFFICULTY[s.difficulty ?? 'normal'].label} · ${s.day}. gün`;

/** Bu durumda paylaşılabilecek anlar; en yenisi ve en dikkat çekeni önce */
export function moments(s: GameState): Moment[] {
  const out: Moment[] = [];
  const me = myCrest(s);
  const c = s.club;
  const L = c?.live;
  // oyun sonu
  if (s.phase === 'over' && s.outcome) {
    const o = s.outcome;
    out.push({
      kind: 'son', label: LABEL.son, tag: o.won ? 'Sezon kazanıldı' : 'Kepenk indi', title: o.title, big: money(o.netWorth), bigLabel: 'Net durum',
      tone: o.won ? 'gold' : o.netWorth >= 0 ? 'good' : 'bad', highlight: o.text,
      stats: [['Gün', String(s.day)], ['Bölüm', String(career.chapterNo(s))], ['Rütbe', career.rankOf(s).name]], crest: me,
      text: `Esnaf oyununda ${s.day}. gün dayandım, ${career.chapterNo(s)}. bölüme kadar geldim: net durum ${money(o.netWorth)}. Sen kaç gün dayanırsın?`, fresh: true,
    });
  }
  // dostluk maçı (bugün)
  if (c && L?.duel && L.phase === 'bitti' && L.day === s.day) {
    const t = L.duel.team;
    const won = L.gf > L.ga;
    const scorer = L.events.filter((e) => e.kind === 'gol' && e.me && e.who).map((e) => e.who!);
    out.push({
      kind: 'dostluk', label: LABEL.dostluk, tag: 'Dostluk maçı · meydan okuma', title: won ? 'Meydan okumayı kazandık!' : L.gf === L.ga ? 'Dostluk maçı berabere' : 'Rövanşı bekliyoruz',
      big: `${L.gf} – ${L.ga}`, bigLabel: `${c.name} – ${t.name}`, tone: won ? 'gold' : L.gf === L.ga ? 'good' : 'bad',
      highlight: scorer.length ? `Gollerimiz: ${[...new Set(scorer)].join(', ')}` : L.events.filter((e) => e.kind === 'an' || e.kind === 'kurtaris').at(-1)?.text ?? 'Kenarda sadece dua ettik.',
      stats: [['Rakip gücü', String(t.pow)], ['Bizim güç', String(Math.round(kulup.teamPower(s, c)))], ['Lig', kulup.TIERS[c.tier - 1]]],
      crest: me, vs: { name: t.name, color: t.color, accent: t.c2, shape: t.crest, symbol: t.symbol !== 'harf' ? t.symbol : undefined },
      text: c && L ? meydan.duelText(c, L) : '', fresh: true,
    });
  }
  // kupa: şampiyonluk ya da son oynanan tur
  const k = c?.cup;
  if (c && k && k.round > 0) {
    const last = k.round - 1;
    const champ = k.champ === c.name;
    const r = k.res[last]?.find((x) => k.teams[x.a]?.me || k.teams[x.b]?.me);
    if (r) {
      const mine = k.teams[r.a]?.me ? 'a' : 'b';
      const gf = mine === 'a' ? r.ag : r.bg, ga = mine === 'a' ? r.bg : r.ag;
      const oppI = mine === 'a' ? r.b : r.a;
      const pens = r.pa !== undefined ? ` (pen. ${mine === 'a' ? r.pa : r.pb}-${mine === 'a' ? r.pb : r.pa})` : '';
      out.push({
        kind: 'kupa', label: LABEL.kupa, tag: `Hafta sonu kupası · ${kulup.CUP_ROUNDS[last]}`, title: champ ? 'Kupa bizim!' : k.out ? 'Kupaya veda' : 'Tur atladık!',
        big: `${gf} – ${ga}`, bigLabel: `${c.name} – ${k.teams[oppI]?.name ?? ''}${pens}`, tone: champ ? 'gold' : k.out ? 'bad' : 'good',
        highlight: champ ? `${c.name} ilçenin kupasını kaldırdı. Saha talebi coştu.` : k.out ? 'Tarafsız sahada son düdük. Seneye yine varız.' : `Sıradaki tur: ${kulup.CUP_ROUNDS[Math.min(2, k.round)]}`,
        stats: [['Tur', kulup.CUP_ROUNDS[last]], ['Lig', kulup.TIERS[c.tier - 1]], ['Güç', String(Math.round(kulup.teamPower(s, c)))]],
        crest: clubCrest(c), vs: { name: k.teams[oppI]?.name ?? 'Rakip', color: teamColor(k.teams[oppI]?.name ?? 'Rakip') },
        text: champ ? `${c.name} hafta sonu kupasını kazandı! Esnaf oyununda kulübümü kur da gel.` : `Kupada ${c.name} ${gf}-${ga}${pens}.`, fresh: s.day - (k.days[last] ?? -9) <= 1,
      });
    }
  }
  // kulüp sezonu
  const h = c?.history.at(-1);
  if (c && h) {
    const up = c.tier > h.tier, champ = h.pos === 1;
    out.push({
      kind: 'sezon', label: LABEL.sezon, tag: `${h.season}. sezon sonu`, title: champ ? 'Şampiyon!' : up ? 'Üst lige çıktık!' : `${h.pos}. sırada bitirdik`,
      big: `${h.pos}.`, bigLabel: kulup.TIERS[h.tier - 1], tone: champ || up ? 'gold' : h.pos <= 4 ? 'good' : 'bad',
      highlight: up ? `${c.name} artık ${kulup.TIERS[c.tier - 1]}'nde.` : `Seneye hedef: ${kulup.TIERS[c.tier - 1]}'nde ilk iki.`,
      stats: [['Sezon', String(h.season)], ['Şimdiki lig', kulup.TIERS[c.tier - 1]], ['Güç', String(Math.round(kulup.teamPower(s, c)))]],
      crest: clubCrest(c), text: `${c.name} ${h.season}. sezonu ${kulup.TIERS[h.tier - 1]} ${h.pos}. sırada bitirdi.`, fresh: c.week <= 1,
    });
  }
  // senet: bugün ödendi ya da hiç borç kalmadı
  const open = finance.openNotes(s, 'borc');
  const paid = s.ledger.tx.filter((t) => t.day === (s.report?.day ?? s.day) && t.category === 'senet' && t.amount < 0).reduce((a, t) => a - t.amount, 0);
  if (!open.length || paid > 0) {
    const free = !open.length;
    out.push({
      kind: 'borc', label: LABEL.borc, tag: free ? 'Borçsuz esnaf' : 'Senet ödendi', title: free ? 'Bütün senetler kapandı' : 'Senet gününde kasa hazırdı',
      big: free ? money(finance.netWorth(s)) : money(paid), bigLabel: free ? 'Net durum' : 'Bugün ödenen', tone: 'gold',
      highlight: free ? 'Dayıdan kalan borç defteri kapandı. Çarşıda başın dik.' : `Sıradaki senet: ${open[0] ? `${open[0].dueDay - s.day} gün sonra, ${money(open[0].amount)}` : 'yok'}`,
      stats: [['Kasa', money(s.cash)], ['Güven', String(Math.round(s.trust))], ['Protesto', String(s.protests)]], crest: me,
      text: free ? 'Esnaf oyununda bütün senetleri kapattım! Sen kaç günde kapatırsın?' : `Esnaf oyununda senet gününü ${money(paid)} ödeyerek atlattım.`, fresh: paid > 0,
    });
  }
  // bölüm
  const done = career.chapterNo(s) - 1;
  if (done >= 1 && s.phase !== 'over') {
    const ch = career.chapterOf(done);
    out.push({
      kind: 'bolum', label: LABEL.bolum, tag: `${done}. bölüm tamam`, title: ch.title, big: money(finance.netWorth(s)), bigLabel: 'Net durum', tone: 'gold',
      highlight: `Sırada: ${career.chapterOf(done + 1).title}. ${career.chapterOf(done + 1).goal}`,
      stats: [['Gün', String(s.day)], ['Rütbe', career.rankOf(s).name], ['Semt', tasinma.districtOf(s).name]], crest: me,
      text: `Esnaf oyununda ${done}. bölümü bitirdim: ${ch.title}.`, fresh: s.log.some((l) => l.day === s.day && /bölüm tamam/.test(l.text)),
    });
  }
  // gün sonu
  const r = s.report;
  if (r) {
    const d = r.startNet !== undefined && r.endNet !== undefined ? r.endNet - r.startNet : r.net;
    const star = [...(r.macs ?? [])].sort((a, b) => b.starGoals - a.starGoals)[0];
    const cl = c?.lastResult && c.live?.day === r.day ? c.lastResult : null;
    out.push({
      kind: 'gun', label: LABEL.gun, tag: `${r.day}. gün kapandı`, title: s.sahaAdi || 'Günün hesabı', big: signedMoney(Math.round(d)), bigLabel: 'Net durum değişimi',
      tone: d >= 0 ? 'good' : 'bad',
      highlight: cl ? `${c!.name} ${cl.gf}-${cl.ga} ${cl.opp}` : star ? (star.starGoals >= 3 ? `${star.team} maçında ${star.star} ${star.starGoals} gol attı` : `Akşamın yıldızı: ${star.star} (${star.team})`) : r.highlights[0] ?? 'Kepenk kapandı, hesap tuttu.',
      stats: [['Maç', String(r.matchesPlayed)], ['Kasa', money(r.endCash)], ['Güven', String(Math.round(s.trust))]], crest: me,
      text: `Esnaf oyununda ${r.day}. günü ${signedMoney(Math.round(d))} ile kapattım.`, fresh: s.phase === 'dayEnd',
    });
  }
  // yeni ve dikkat çekenler önce
  return out.sort((a, b) => Number(b.fresh) - Number(a.fresh));
}

// ───────────────────────── çizim ─────────────────────────
const W = 1080, H = 1350;
const C = { bg1: '#16241a', bg2: '#0a0f0c', panel: '#161f19', panel2: '#1c2820', line: '#2a3a2f', text: '#f1f3ee', muted: '#8a978c', gold: '#f3c94b', good: '#44d27a', bad: '#ff6355' };
const font = (w: number, px: number, cond = true) => `${w} ${px}px ${cond ? "'Barlow Condensed', " : ''}Barlow, system-ui, sans-serif`;

/** Crest.tsx ile aynı biçimler (40x46 kutu) */
const BODY: Record<string, string> = {
  kalkan: 'M20 1.5 L37.5 7.5 V22 C37.5 33.5 30 40.6 20 44.5 C10 40.6 2.5 33.5 2.5 22 V7.5 Z',
  yuvarlak: 'M20 3 A19 19 0 1 1 19.99 3 Z',
  eski: 'M3 3 H37 V30 Q37 36 31 37 L20 44 L9 37 Q3 36 3 30 Z',
};
const SYM: Record<string, string> = {
  yildiz: 'M20 15 L22.9 22.4 L30.8 22.8 L24.7 27.8 L26.7 35.5 L20 31.2 L13.3 35.5 L15.3 27.8 L9.2 22.8 L17.1 22.4 Z',
  simsek: 'M23 14 L13 28 H19.5 L17 38 L27.5 23 H21 Z',
  tac: 'M11 33 V20 L16 25.5 L20 17 L24 25.5 L29 20 V33 Z',
  kartal: 'M20 21 C15 15 8 16 5 20 C10 20 13 22 15 25 C12 26 10 28 9 31 C13 30 17 30 20 34 C23 30 27 30 31 31 C30 28 28 26 25 25 C27 22 30 20 35 20 C32 16 25 15 20 21 Z',
};

function drawCrest(g: CanvasRenderingContext2D, cr: CrestSpec, x: number, y: number, w: number) {
  const k = w / 40, shape = cr.shape ?? 'kalkan', ink = inkFor(cr.color);
  g.save();
  g.translate(x, y);
  g.scale(k, k);
  g.shadowColor = '#000a';
  g.shadowBlur = 18 / k;
  g.shadowOffsetY = 6 / k;
  g.fillStyle = cr.color;
  g.fill(new Path2D(BODY[shape]));
  g.shadowColor = 'transparent';
  g.lineWidth = cr.accent ? 2.4 : 1.5;
  g.strokeStyle = cr.accent ?? '#00000055';
  g.stroke(new Path2D(BODY[shape]));
  if (shape === 'kalkan') { g.globalAlpha = 0.16; g.fillStyle = '#fff'; g.fill(new Path2D('M20 5 L34 9.8 V22 C34 31.6 28 37.2 20 40.6 Z')); g.globalAlpha = 1; }
  if (shape !== 'yuvarlak') {
    g.strokeStyle = cr.accent ?? ink;
    g.globalAlpha = cr.accent ? 0.8 : 0.25;
    g.lineWidth = 2;
    g.beginPath(); g.moveTo(3, 13); g.lineTo(37, 13); g.stroke();
    g.globalAlpha = 1;
  }
  g.fillStyle = ink;
  g.strokeStyle = ink;
  const sym = cr.symbol;
  if (sym && SYM[sym]) g.fill(new Path2D(SYM[sym]));
  else if (sym === 'top') { g.beginPath(); g.arc(20, 26, 9, 0, Math.PI * 2); g.fill(); g.fillStyle = '#00000088'; g.fill(new Path2D('M20 21.5 L24.2 24.6 L22.6 29.5 H17.4 L15.8 24.6 Z')); }
  else if (sym === 'dalga') { g.lineWidth = 2.6; g.lineCap = 'round'; for (const yy of [22, 28, 34]) g.stroke(new Path2D(`M10 ${yy} q2.5 -3 5 0 t5 0 t5 0 t5 0`)); }
  else {
    const t = initials(cr.name);
    g.font = font(800, t.length > 1 ? 13.5 : 16);
    g.textAlign = 'center';
    g.fillText(t, 20, 30);
  }
  g.restore();
}

function roundRect(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}
/** Satır kaydırarak yazar; son satırın y'sini döndürür */
function wrap(g: CanvasRenderingContext2D, text: string, x: number, y: number, max: number, lh: number, maxLines = 9) {
  let line = '', n = 0;
  for (const w of text.split(' ')) {
    const t = line ? `${line} ${w}` : w;
    if (g.measureText(t).width > max && line) {
      if (++n >= maxLines) { g.fillText(`${line}…`, x, y); return y; }
      g.fillText(line, x, y);
      line = w;
      y += lh;
    } else line = t;
  }
  if (line) g.fillText(line, x, y);
  return y;
}
/** Sığmayan tek satırı küçülterek yazar */
function fit(g: CanvasRenderingContext2D, text: string, x: number, y: number, max: number, w: number, px: number, min = 28) {
  let p = px;
  g.font = font(w, p);
  while (g.measureText(text).width > max && p > min) { p -= 2; g.font = font(w, p); }
  g.fillText(text, x, y, max);
}
const TONE = (t: Moment['tone']) => (t === 'gold' ? C.gold : t === 'good' ? C.good : C.bad);

/** Kartı çizer, PNG döndürür */
export async function drawCard(m: Moment, s: GameState, code?: string | null): Promise<Blob | null> {
  if (typeof document === 'undefined') return null;
  try { await Promise.all([document.fonts.load(font(800, 40)), document.fonts.load(font(600, 30, false))]); } catch { /* yedek yazı tipi */ }
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const g = cv.getContext('2d');
  if (!g) return null;
  g.textBaseline = 'alphabetic';

  // zemin: gece sahası
  const bg = g.createRadialGradient(W / 2, 360, 80, W / 2, 520, 1100);
  bg.addColorStop(0, C.bg1);
  bg.addColorStop(1, C.bg2);
  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);
  // çim şeritleri ve saha çizgileri
  g.globalAlpha = 0.05;
  g.fillStyle = '#7dff9e';
  for (let i = 0; i < 9; i += 2) g.fillRect(0, i * 150, W, 150);
  g.globalAlpha = 0.09;
  g.strokeStyle = '#ffffff';
  g.lineWidth = 4;
  g.beginPath(); g.arc(W / 2, 440, 190, 0, Math.PI * 2); g.stroke();
  g.beginPath(); g.moveTo(0, 440); g.lineTo(W, 440); g.stroke();
  g.strokeRect(-4, -4, W + 8, H + 8);
  g.globalAlpha = 1;
  // projektör ışığı
  const lamp = g.createRadialGradient(W / 2, -120, 20, W / 2, -120, 900);
  lamp.addColorStop(0, '#fff6c855');
  lamp.addColorStop(1, '#fff6c800');
  g.fillStyle = lamp;
  g.fillRect(0, 0, W, H);
  // üst altın şerit
  g.fillStyle = C.gold;
  g.fillRect(0, 0, W, 10);

  // rozet ve etiket
  g.fillStyle = C.gold;
  roundRect(g, 64, 56, 176, 60, 14);
  g.fill();
  g.fillStyle = '#1d1605';
  g.font = font(800, 38);
  g.textAlign = 'center';
  g.fillText('ESNAF', 152, 99);
  g.textAlign = 'right';
  g.fillStyle = C.muted;
  g.font = font(700, 32);
  g.fillText(m.tag.toLocaleUpperCase('tr'), W - 64, 98, 700);

  // yerleşim: içerik bloğu üst etiket ile alt bilgi arasında ortalanır
  g.font = font(600, 36, false);
  const maxL = code ? 2 : 3;
  const lines = Math.min(maxL, Math.ceil(g.measureText(m.highlight).width / (W - 240)) || 1);
  const hh = 92 + lines * 46;
  const head = m.vs ? 470 : 580; // armadan öne çıkan ana kadar
  const blockH = head + hh + 22 + 128 + (code ? 26 + 140 : 0);
  const top = Math.max(140, Math.round(140 + (H - 170 - 140 - blockH) / 2));

  // armalar
  g.textAlign = 'center';
  if (m.vs) {
    drawCrest(g, m.crest, 100, top, 230);
    drawCrest(g, m.vs, W - 330, top, 230);
    g.fillStyle = C.text;
    fit(g, m.crest.name, 215, top + 320, 320, 800, 42);
    fit(g, m.vs.name, W - 215, top + 320, 320, 800, 42);
    g.fillStyle = TONE(m.tone);
    g.shadowColor = TONE(m.tone) + '55';
    g.shadowBlur = 40;
    g.font = font(800, 176);
    g.fillText(m.big, W / 2, top + 210);
    g.shadowBlur = 0;
    g.fillStyle = C.muted;
    g.font = font(700, 30);
    g.fillText('MAÇ SONU', W / 2, top + 266);
    g.fillStyle = C.text;
    fit(g, m.title.toLocaleUpperCase('tr'), W / 2, top + 420, W - 128, 800, 76);
  } else {
    drawCrest(g, m.crest, W / 2 - 100, top, 200);
    g.fillStyle = C.text;
    fit(g, m.title.toLocaleUpperCase('tr'), W / 2, top + 338, W - 128, 800, 76);
    g.fillStyle = C.muted;
    g.font = font(700, 32);
    g.fillText(m.bigLabel.toLocaleUpperCase('tr'), W / 2, top + 406, W - 128);
    g.fillStyle = TONE(m.tone);
    g.shadowColor = TONE(m.tone) + '66';
    g.shadowBlur = 40;
    fit(g, m.big, W / 2, top + 540, W - 128, 800, 148, 60);
    g.shadowBlur = 0;
  }

  // öne çıkan an
  const hy = top + head;
  g.fillStyle = C.panel2 + 'ee';
  roundRect(g, 64, hy, W - 128, hh, 26);
  g.fill();
  g.fillStyle = C.gold;
  roundRect(g, 64, hy, 10, hh, 5);
  g.fill();
  g.textAlign = 'left';
  g.fillStyle = C.gold;
  g.font = font(800, 28);
  g.fillText('★ ÖNE ÇIKAN AN', 104, hy + 52);
  g.fillStyle = C.text;
  g.font = font(600, 36, false);
  wrap(g, m.highlight, 104, hy + 102, W - 232, 46, maxL);

  // rakamlar
  const sy = hy + hh + 22;
  const tw = (W - 128 - 2 * 18) / 3;
  m.stats.slice(0, 3).forEach(([k, v], i) => {
    const x = 64 + i * (tw + 18);
    g.fillStyle = C.panel + 'ee';
    roundRect(g, x, sy, tw, 128, 22);
    g.fill();
    g.strokeStyle = C.line;
    g.lineWidth = 2;
    g.stroke();
    g.fillStyle = C.muted;
    g.font = font(700, 26);
    g.fillText(k.toLocaleUpperCase('tr'), x + 24, sy + 44, tw - 40);
    g.fillStyle = C.text;
    fit(g, v, x + 24, sy + 100, tw - 44, 800, 46, 24);
  });

  // meydan okuma kodu
  if (code) {
    const fy = sy + 128 + 26;
    g.setLineDash([12, 9]);
    g.strokeStyle = C.gold;
    g.lineWidth = 3;
    roundRect(g, 64, fy, W - 128, 140, 22);
    g.stroke();
    g.setLineDash([]);
    g.fillStyle = C.gold;
    g.font = font(800, 28);
    g.fillText('MEYDAN OKU · Kulüp › Lig › Meydan okuma', 96, fy + 44, W - 190);
    g.fillStyle = C.text;
    g.font = `600 25px ui-monospace, SFMono-Regular, Menlo, monospace`;
    const half = Math.ceil(code.length / 2);
    g.fillText(code.slice(0, half), 96, fy + 86, W - 190);
    g.fillText(code.slice(half), 96, fy + 120, W - 190);
  }

  // alt bilgi: semt ve oyunun adresi, ortada iki satır
  g.textAlign = 'center';
  g.fillStyle = C.muted;
  g.font = font(700, 30);
  g.fillText(place(s).toLocaleUpperCase('tr'), W / 2, H - 104, W - 128);
  g.fillStyle = C.gold;
  g.font = font(700, 32);
  g.fillText(URL_TXT, W / 2, H - 58, W - 128);
  g.textAlign = 'left';

  return new Promise((res) => cv.toBlob((b) => res(b), 'image/png'));
}
