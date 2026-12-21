import { AnlikLayer } from './Anlik';
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type MouseEvent, type ReactNode } from 'react';
import { cosku, gallery, gunduz, hourLabel, kulup, mevsim, money, pitch, skor, weekday, type ExtraKey, type GameState, sponsor } from '../engine';
import { useGame, useS } from './store';
import { buzz, sfx } from './sfx';
import { Gift, Paintbrush } from 'lucide-react';
import { Ico } from './icons';
import { Banner, bannerText, DolapSheet, flagPath } from './Dolap';
import { useStil } from './stil';
import { isEco } from './perf';
import { mix, Sky, skyAt, Street, W, Weather, type Shop } from './World';

/**
 * Oyunun dünyası: mahalle sokağı, saha ve tesis binaları bulunduğu alanı doldurur.
 * Hafif yukarıdan bakış (yamuk saha), gündüz sahacı ve çocuklar, akşam maç, gece
 * projektör ışığı. Satın alınan her tesis ve açılan her dükkân sahnede görünür.
 */

// sahanın yamuk köşeleri; alt kenar (BOT) ekranın boyuna göre değişir
const TOP = 62, TL = 78, TR = 282, BL = 30, BR = 330;
const makeP = (BOT: number) => (u: number, v: number): [number, number] => {
  const y = TOP + v * (BOT - TOP);
  const xl = TL + (BL - TL) * v, xr = TR + (BR - TR) * v;
  return [xl + u * (xr - xl), y];
};
/** Sahnenin altında kalan binaların yüksekliği ve sokağın üstünde görünmesi gereken pay */
const FOOT = 56, HEAD = 112;
const depth = (v: number) => 1.15 + 0.6 * v;

const KITS = ['#f3c94b', '#ff6355', '#5fb3ff', '#f4f4f4', '#b18cff', '#44d27a', '#ff9f43', '#1f2a24'];
function kitOf(name: string, salt = 0) {
  let h = salt;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return KITS[h % KITS.length];
}

export const ext = (s: GameState, k: ExtraKey) => s.pitch.extras?.[k]?.level ?? 0;

interface Mover { u: number; v: number; tu: number; tv: number; side: 0 | 1; role: number }

interface SceneProps {
  onPick?: (what: string) => void;
  /** Açılış ekranı: kayıttaki ya da örnek oyunun sahası, düğmesiz ve sessiz */
  preview?: GameState;
  /** Alttaki düğmelerin kapladığı yükseklik (piksel) */
  pad?: number;
  /** Sahanın solundaki boş çimde duran küçük bilgiler */
  side?: ReactNode;
}

/** Yıpranan yerler (u, v, boy): önce kale ağızları, sonra orta saha */
const WEAR_SPOTS: [number, number, number][] = [[0.05, 0.5, 1.2], [0.95, 0.5, 1.2], [0.5, 0.5, 1], [0.13, 0.46, 0.7], [0.87, 0.55, 0.7], [0.32, 0.36, 0.55], [0.68, 0.64, 0.6], [0.5, 0.2, 0.5]];

/** Çim çizgileri tek yol: <pattern> kalıbını iPhone, çizim süreci yenilenince siyaha boyuyor */
const STRIPES = Array.from({ length: Math.ceil(W / 24) }, (_, i) => `M${i * 24} 0h12v420h-12z`).join('');

export function PitchScene({ onPick, preview, pad = 0, side }: SceneProps) {
  const game = useS();
  const s = preview ?? game;
  const bare = !!preview;
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 375, h: 580 });
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const upd = () => { if (el.clientWidth && el.clientHeight) setSize({ w: el.clientWidth, h: el.clientHeight }); };
    upd();
    const ro = new ResizeObserver(upd);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const H = Math.round((size.h / size.w) * W);
  const padU = Math.round((pad / size.w) * W);
  const BOT = Math.max(152, Math.min(290, H - HEAD - FOOT - padU));
  const y0 = BOT + FOOT + padU - H;
  const P = useMemo(() => makeP(BOT), [BOT]);
  const st = useStil((x) => x.stil);
  const [dolap, setDolap] = useState(false);
  const dolapReq = useGame((x) => x.dolapReq);
  // sahne yeniden açılınca eski isteği tekrar sayma: yalnızca bu sahne açıkken gelen yeni istek dolabı açar
  const seenReq = useRef(dolapReq);
  useEffect(() => {
    if (dolapReq !== seenReq.current) { seenReq.current = dolapReq; setDolap(true); }
  }, [dolapReq]);
  const cup = gunduz.tournamentToday(s) && s.minute >= 13 * 60 && s.minute < 18 * 60;
  const nm = s.club && kulup.isMatchDay(s) ? kulup.nextMatch(s.club) : undefined;
  const clubHome = !!nm && nm.home === s.club!.name && s.minute >= kulup.MATCH_HOUR * 60 && s.minute < (kulup.MATCH_HOUR + 2) * 60;
  const live = s.pitch.slots.find((x) => x.status === 'oynaniyor') ?? (clubHome ? { teamName: `${s.club!.name} – ${nm!.away}`, hour: kulup.MATCH_HOUR } : cup ? { teamName: 'Mahalle turnuvası', hour: Math.floor(s.minute / 60) } : undefined);
  const night = s.minute >= 18 * 60 + 30;
  const dusk = !night && s.minute >= 17 * 60;
  const q = pitch.quality(s);
  const isik = s.pitch.facilities.isik.level;
  const kantinLv = s.pitch.facilities.kantin.level;
  const e = (k: ExtraKey) => ext(s, k);
  const school = e('okul') > 0 && !live && s.minute >= 16 * 60 && s.minute < 17 * 60 && weekday(s.day) <= 4;
  const mode: 'match' | 'school' | 'idle' = live ? 'match' : school ? 'school' : 'idle';
  const kitA = clubHome ? st.c1 : live ? kitOf(live.teamName, 1) : '#f3c94b';
  let kitB = live ? kitOf(live.teamName, 7) : '#f4f4f4';
  if (kitB === kitA) kitB = kitA === '#f4f4f4' ? '#ff6355' : '#f4f4f4';
  const queue = live ? Math.min(7, 1 + kantinLv + (s.pitch.kantinBoostDays > 0 ? 2 : 0) + (e('tribun') ? 2 : 0)) : night ? Math.min(2, kantinLv) : 0;
  const cars = Math.min(8, (live ? 4 : night ? 2 : 1) + e('otopark') * 2);
  const crowd = live && e('tribun') ? 10 + e('tribun') * 8 : 0;
  // kiralık maçın canlı skoru: goller tabelayla aynı anda düşer
  const rental = !bare && !clubHome && s.pitch.slots.find((x) => x.status === 'oynaniyor');
  const mac = useMemo(() => (rental ? skor.macSkor(s, rental) : null), [rental && rental.hour, rental && rental.teamName, s.day, s.seed]);
  const tabela = mac && rental ? skor.skorAt(mac, s.minute - rental.hour * 60) : null;
  const scored = !!mac;
  const kick = useRef<{ n: number; side: 0 | 1 } | null>(null);
  const seen = useRef<{ key: string; n: number }>({ key: '', n: 0 });
  useEffect(() => {
    if (!mac || !tabela || !rental) return;
    const key = `${s.day}-${rental.hour}`;
    // maça sonradan girildiyse eski goller yeniden kutlanmaz
    if (seen.current.key !== key) { seen.current = { key, n: tabela.n }; return; }
    if (tabela.n > seen.current.n) {
      const g = mac.goals[tabela.n - 1];
      kick.current = { n: tabela.n, side: g.side };
    }
    seen.current.n = tabela.n;
  }, [tabela?.n, rental && rental.hour, s.day]);
  const { dark } = skyAt(s.minute);
  // zemin bakımı 60'ın altına inince yıpranma görünür; çizgiler de solar
  const wear = Math.max(0, Math.min(1, (60 - s.pitch.facilities.zemin.condition) / 55));
  const lineOp = 1 - wear * 0.55;
  const grass = `hsl(${118 + q / 10}, ${28 + q / 3.2}%, ${36 + q / 9 - dark * 14}%)`;
  const kLv = s.pitch.kompleks?.level ?? 0;
  const kBuild = s.pitch.kompleks?.building;
  const kBusy = !!live || (night && s.pitch.slots.some((x) => x.status === 'rezerve' || x.status === 'oynaniyor'));
  const has = (b: 'kahvehane' | 'yikama' | 'lastikci') => (s.biz?.[b]?.level ?? 0) > 0;
  const galeri = bare || gallery.galleryOpen(s);
  const shops: Shop[] = [
    { id: 'kahvehane', x: 10, w: 62, label: 'KAHVEHANE', color: '#a8562f', open: has('kahvehane') },
    { id: 'galeri', x: 88, w: 112, label: 'OTO GALERİ', color: '#b8392e', open: galeri, cars: s.gallery.vehicles.filter((v) => v.status !== 'satildi').length },
    { id: 'yikama', x: 214, w: 66, label: 'OTO YIKAMA', color: '#2f78b8', open: has('yikama') },
    { id: 'lastikci', x: 290, w: 62, label: 'LASTİKÇİ', color: '#3f7f4a', open: has('lastikci') },
  ];
  const wet = s.pitch.rainTonight && s.minute >= 16 * 60;
  // sıradaki saatin takımı kenarda ısınır
  const next = !bare && live ? s.pitch.slots.find((x) => x.hour === live.hour + 1 && x.status === 'rezerve') : undefined;
  const nextKit = next ? kitOf(next.teamName, 1) : '#f4f4f4';
  const weather = wet ? (mevsim.mevsimOf(s) === 'kis' ? 'kar' : 'yagmur') : null;

  // --- hareket: oyuncular, top, gol ---
  const svg = useRef<SVGSVGElement>(null);
  const [goal, setGoal] = useState<{ k: number; side: 0 | 1 } | null>(null);
  useEffect(() => {
    const root = svg.current;
    if (!root) return;
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches || document.documentElement.classList.contains('lite');
    const n = mode === 'match' ? 10 : mode === 'school' ? 7 : 2;
    const movers: Mover[] = Array.from({ length: n }, (_, i) => {
      const side = (i % 2) as 0 | 1;
      const u = mode === 'match' ? (side ? 0.62 : 0.38) + (Math.random() - 0.5) * 0.3 : 0.2 + Math.random() * 0.5;
      const v = 0.15 + Math.random() * 0.7;
      return { u, v, tu: u, tv: v, side, role: i };
    });
    const ball = { u: 0.5, v: 0.5, tu: 0.5, tv: 0.5 };
    let holder = 0, nextPass = 0, nextGoal = performance.now() + 7000 + Math.random() * 7000, raf = 0, last = performance.now();
    const els = [...root.querySelectorAll<SVGGElement>('.mv')];
    const ballEl = root.querySelector<SVGCircleElement>('.ballc');
    const draw = () => {
      movers.forEach((m, i) => {
        const el = els[i];
        if (!el) return;
        const [x, y] = P(m.u, m.v);
        el.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${depth(m.v).toFixed(2)})`);
      });
      if (ballEl) {
        const [x, y] = P(ball.u, ball.v);
        ballEl.setAttribute('cx', x.toFixed(1));
        ballEl.setAttribute('cy', y.toFixed(1));
        ballEl.setAttribute('r', (2.6 * depth(ball.v)).toFixed(2));
      }
    };
    const tick = (now: number) => {
      // üstünde panel açıkken çizme; akıcı modda saniyede 30 kare yeter
      if ((!bare && useGame.getState().panel) || (isEco() && now - last < 30)) {
        if (!document.hidden) raf = requestAnimationFrame(tick);
        return;
      }
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (mode === 'match') {
        const k = kick.current;
        if (k) { kick.current = null; nextGoal = now - 1; }
        // tabelalı maçta goller skordan gelir; tabelasızda (kulüp, turnuva, açılış) arada bir
        if (now > nextGoal && (k || !scored)) {
          // atak: top kaleye
          const side = k ? k.side : movers[holder].side;
          ball.tu = side ? 0.015 : 0.985;
          ball.tv = 0.42 + Math.random() * 0.16;
          nextGoal = now + 9000 + Math.random() * 9000;
          nextPass = now + 1600;
          // ses: şut ve file (hızlı geçerken ya da arka planda susar)
          const audible = !bare && !document.hidden && !useGame.getState().ff;
          if (audible) sfx.kick();
          setTimeout(() => { setGoal({ k: now, side }); if (audible) sfx.net(); }, 450);
        } else if (now > nextPass) {
          holder = Math.floor(Math.random() * movers.length);
          const h = movers[holder];
          ball.tu = h.u; ball.tv = h.v;
          nextPass = now + 700 + Math.random() * 900;
        }
        movers.forEach((m, i) => {
          if (Math.random() < dt * 0.9) {
            const pull = i === holder ? 0 : 0.55;
            m.tu = Math.min(0.95, Math.max(0.05, ball.u * pull + (m.side ? 0.6 : 0.4) * (1 - pull) + (Math.random() - 0.5) * 0.35));
            m.tv = Math.min(0.92, Math.max(0.08, ball.v * pull + m.v * (1 - pull) + (Math.random() - 0.5) * 0.4));
          }
        });
      } else if (mode === 'school') {
        // çocuklar koni arasında dripling
        movers.forEach((m, i) => {
          if (Math.random() < dt * 0.7) { m.tu = 0.15 + (i / movers.length) * 0.35 + Math.random() * 0.08; m.tv = 0.2 + Math.random() * 0.6; }
        });
        if (now > nextPass) { const h = movers[Math.floor(Math.random() * movers.length)]; ball.tu = h.u; ball.tv = h.v; nextPass = now + 900; }
      } else {
        // gündüz: sahacı fırça çekiyor, biri top sektiriyor
        const sw = movers[0];
        if (Math.abs(sw.u - sw.tu) < 0.01) { sw.tu = sw.tu > 0.5 ? 0.1 : 0.9; sw.tv = Math.min(0.9, sw.v + 0.08 > 0.9 ? 0.15 : sw.v + 0.08); }
        const kid = movers[1];
        if (kid && Math.random() < dt * 0.4) { kid.tu = 0.6 + Math.random() * 0.3; kid.tv = 0.3 + Math.random() * 0.4; }
        if (kid) { ball.tu = kid.u + 0.02; ball.tv = kid.v + Math.sin(now / 160) * 0.015; }
      }
      const sp = mode === 'idle' ? 0.9 : 2.2;
      movers.forEach((m, i) => {
        const k = mode === 'idle' && i === 0 ? 0.6 : sp;
        m.u += (m.tu - m.u) * Math.min(1, dt * k);
        m.v += (m.tv - m.v) * Math.min(1, dt * k);
      });
      ball.u += (ball.tu - ball.u) * Math.min(1, dt * 5);
      ball.v += (ball.tv - ball.v) * Math.min(1, dt * 5);
      draw();
      if (!document.hidden) raf = requestAnimationFrame(tick);
    };
    draw();
    if (reduce) return;
    raf = requestAnimationFrame(tick);
    const vis = () => { if (!document.hidden) { last = performance.now(); raf = requestAnimationFrame(tick); } };
    document.addEventListener('visibilitychange', vis);
    return () => { cancelAnimationFrame(raf); document.removeEventListener('visibilitychange', vis); };
  }, [mode, live?.hour, P, bare, scored]);

  /** Sahne koordinatındaki yüksekliğin ekrandaki yeri */
  const at = (y: number) => `${((y - y0) / H) * 100}%`;
  const pick = (w: string) => () => onPick?.(w);
  // maç varken sahaya dokunmak tribünü coşturur (maç başına sınırlı); yoksa zemin ekranı açılır
  const dispatch = useGame((x) => x.dispatch);
  const [pops, setPops] = useState<{ id: number; x: number; y: number; text: string; big: boolean }[]>([]);
  const popSeq = useRef(0);
  const onField = (ev: MouseEvent<SVGGElement>) => {
    if (bare || !rental) return onPick?.('zemin');
    const r = box.current!.getBoundingClientRect();
    const x = ((ev.clientX - r.left) / r.width) * 100, y = ((ev.clientY - r.top) / r.height) * 100;
    const no = cosku.canCheer(s);
    const tip = no ? 0 : cosku.cheerTip(s, rental);
    if (!no) { dispatch({ type: 'CHEER' }); sfx.crowd(true); buzz(20); }
    const id = ++popSeq.current;
    const left = cosku.CHEER_MAX - (rental.cheer ?? 0) - (no ? 0 : 1);
    setPops((p) => [...p.slice(-2), { id, x, y, text: no ? 'Tribün yoruldu' : `+${money(tip)}${left > 0 ? '' : ' · son'}`, big: !no }]);
    setTimeout(() => setPops((p) => p.filter((q) => q.id !== id)), 1100);
  };
  const n = mode === 'match' ? 10 : mode === 'school' ? 7 : 2;
  const corners: [number, number, number][] = [[TL - 14, TOP - 6, 0.8], [TR + 14, TOP - 6, 0.8], [BL - 16, BOT + 10, 1], [BR + 16, BOT + 10, 1]];
  const lightsOn = night && (live || s.minute < 24 * 60);
  const fieldPath = `M${TL},${TOP} L${TR},${TOP} L${BR},${BOT} L${BL},${BOT} Z`;
  const [cx, cy] = P(0.5, 0.5);

  return (
    <div ref={box} className={`scene ${bare ? 'bare' : ''} ${night ? 'night' : dusk ? 'dusk' : 'day'} ${live ? 'live' : ''} ${kLv ? 'kx' : ''}`}>
      <svg ref={svg} viewBox={`0 ${y0} ${W} ${H}`} preserveAspectRatio="xMidYMax slice" role="img" aria-label={live ? `${live.teamName} sahada` : 'Halı saha'}>
        <defs>
          <radialGradient id="beam" cx="0.5" cy="0.5" r="0.5">
            <stop offset="0" stopColor="#ffe9a8" stopOpacity={isik >= 2 ? 0.34 : 0.26} />
            <stop offset="1" stopColor="#ffe9a8" stopOpacity="0" />
          </radialGradient>
          <clipPath id="fieldclip"><path d={fieldPath} /></clipPath>
        </defs>
        <Sky y0={y0} min={s.minute} />
        <rect x="-40" y="0" width={W + 80} height={BOT + FOOT + padU + 10} fill="#6f8a58" />
        {/* yürüyüş yolu ve otopark zemini */}
        <path d={`M-40,${BOT + 12} H${W + 40} V${BOT + FOOT + padU + 10} H-40 Z`} fill="#a99f86" />
        <path d={`M-40,${BOT + 12} H${W + 40}`} stroke="#fff" strokeOpacity="0.25" strokeWidth="1.5" />
        {Array.from({ length: 16 }, (_, i) => <path key={i} d={`M${(i * 67 + 9) % 70 + (i % 2 ? 290 : -4)},${70 + ((i * 41) % Math.max(60, BOT - 80))} l2,-5 l2,5 l2,-4 l1.5,4 z`} fill="#4f7041" />)}
        <rect x="-40" y="0" width={W + 80} height={BOT + FOOT + padU + 10} fill="#0a1226" opacity={dark * 0.86} />
        <Street shops={shops} min={s.minute} onPick={onPick} />

        {/* tribün */}
        {e('tribun') ? (
          <g className="tribune" onClick={pick('tribun')}>
            {[0, 1, 2].map((r) => (
              <rect key={r} x={TL - 20 + r * 4} y={22 + r * 11} width={TR - TL + 40 - r * 8} height={11} rx="2" fill={r % 2 ? '#2b3b30' : '#33463a'} />
            ))}
            {Array.from({ length: crowd }).map((_, i) => (
              <circle key={i} className="fan" cx={TL - 12 + ((i * 37) % (TR - TL + 24))} cy={27 + (i % 3) * 11} r="3.2" fill={KITS[i % 6]} style={{ ['--i' as string]: i % 7 }} />
            ))}
          </g>
        ) : null}

        {/* kompleks: ikinci açık saha (sol) ve balonlu kapalı saha (sağ) */}
        {kLv >= 1 && (
          <g className="k-pitch" onClick={pick('kompleks')}>
            <path d="M9,18 L45,18 L51,50 L2,50 Z" fill={grass} stroke="#fff" strokeOpacity="0.55" strokeWidth="0.9" />
            <line x1="27" y1="18" x2="26.5" y2="50" stroke="#fff" strokeOpacity="0.45" strokeWidth="0.7" />
            {kBusy && [[14, 28], [22, 40], [33, 30], [40, 42]].map(([x, y], i) => <rect key={i} x={x} y={y} width="2.6" height="4" rx="1" fill={KITS[(i * 3 + 1) % KITS.length]} className="k-dot" style={{ ['--i' as string]: i }} />)}
            {night && kBusy && [[7, 14], [47, 14]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="2.2" fill="#fff4c8" className="lamp on" />)}
            <text x="26" y="58" textAnchor="middle" className="sc-lbl">2. saha</text>
          </g>
        )}
        {kBuild && (
          <g className="k-build" onClick={pick('kompleks')} transform={kBuild.lv === 1 ? 'translate(0,0)' : 'translate(300,0)'}>
            <path d="M9,18 L45,18 L51,50 L2,50 Z" fill="#6b5a3e" opacity={0.35 + 0.5 * (kBuild.done / kBuild.days)} stroke="#e0a23a" strokeOpacity="0.5" strokeDasharray="2 2" strokeWidth="0.8" />
            {kBuild.done / kBuild.days >= 0.5 && <path d="M12,22 L42,22 L47,46 L6,46 Z" fill={grass} opacity={(kBuild.done / kBuild.days - 0.4)} />}
            {/* iskele */}
            {[6, 18, 30, 42].map((x) => <line key={x} x1={x} y1="50" x2={x} y2="26" stroke="#c9a24a" strokeWidth="0.8" />)}
            {[30, 38, 46].map((y) => <line key={y} x1="6" y1={y} x2="42" y2={y} stroke="#c9a24a" strokeWidth="0.6" />)}
            {/* vinç */}
            <g className="k-crane">
              <line x1="48" y1="50" x2="48" y2="6" stroke="#f3c94b" strokeWidth="1.4" />
              <line x1="30" y1="8" x2="58" y2="8" stroke="#f3c94b" strokeWidth="1.2" />
              <line x1="36" y1="8" x2="36" y2="20" stroke="#ddd" strokeWidth="0.5" className="k-hook" />
              <rect x="33.5" y="20" width="5" height="3" fill="#8a6a2a" className="k-hook" />
            </g>
            <text x="26" y="58" textAnchor="middle" className="sc-lbl">İnşaat {kBuild.done}/{kBuild.days}</text>
          </g>
        )}
        {kLv >= 2 && (
          <g className="k-dome" onClick={pick('kompleks')}>
            <path d="M302,50 Q302,12 330,12 Q358,12 358,50 Z" fill={night ? '#cfe2d6' : '#dde8e1'} opacity={night ? 0.32 : 0.22} stroke="#e8f1eb" strokeOpacity="0.5" strokeWidth="0.9" />
            {[316, 330, 344].map((x) => <path key={x} d={`M${x},50 Q${x},18 ${330 + (x - 330) * 0.3},13`} fill="none" stroke="#e8f1eb" strokeOpacity="0.25" strokeWidth="0.7" />)}
            {night && kBusy && <ellipse cx="330" cy="40" rx="22" ry="8" fill="#ffe9a8" opacity="0.28" />}
            <text x="330" y="58" textAnchor="middle" className="sc-lbl">Kapalı</text>
          </g>
        )}

        {/* otopark */}
        <g className="parking" onClick={pick('otopark')}>
          {e('otopark') > 0 && <rect x={W - 86} y={BOT + 18} width="80" height="30" rx="3" fill="#1a231d" stroke="#2c3a31" />}
          {Array.from({ length: e('otopark') ? cars : Math.min(cars, 2) }).map((_, i) => (
            <rect key={i} x={W - 82 + (i % 4) * 19} y={BOT + 21 + Math.floor(i / 4) * 13} width="15" height="9" rx="2.5" fill={KITS[(i * 3 + 2) % KITS.length]} opacity="0.85" />
          ))}
        </g>

        {/* çit */}
        {e('cit') > 0 && (
          <path d={`M${TL - 10},${TOP - 8} L${TR + 10},${TOP - 8} L${BR + 14},${BOT + 8} L${BL - 14},${BOT + 8} Z`} fill="none" stroke="#9fb3a4" strokeOpacity="0.45" strokeWidth="1.5" strokeDasharray="3 2" onClick={pick('cit')} />
        )}

        {/* saha */}
        <g onClick={onField} className={rental && !bare ? 'cheerable' : undefined}>
          <path d={fieldPath} fill={grass} />
          <g clipPath="url(#fieldclip)"><path d={STRIPES} fill="#fff" opacity="0.045" /></g>
          {/* yağmur sonrası ıslak parlaklık, kışın kenarlarda kar */}
          {weather === 'yagmur' && <g clipPath="url(#fieldclip)" aria-hidden>
            {[[0.3, 0.4, 1.4], [0.66, 0.62, 1.2], [0.5, 0.2, 1]].map(([u, v, k], i) => { const [x, y] = P(u, v); return <ellipse key={i} cx={x} cy={y} rx={30 * k} ry={9 * k} fill="#dfeeff" opacity="0.09" />; })}
            {[[0.08, 0.55], [0.9, 0.4], [0.45, 0.78]].map(([u, v], i) => { const [x, y] = P(u, v); return <ellipse key={`p${i}`} cx={x} cy={y} rx={9 * depth(v)} ry={2.6 * depth(v)} fill="#7f9db0" opacity="0.32" />; })}
          </g>}
          {weather === 'kar' && <g aria-hidden>
            <path d={`M${BL - 18},${BOT + 6} L${BR + 18},${BOT + 6} L${BR + 10},${BOT - 4} L${BL - 10},${BOT - 4} Z`} fill="#eef4f8" opacity="0.75" />
            <path d={`M${TL - 10},${TOP - 3} L${BL - 14},${BOT + 2} L${BL - 4},${BOT + 2} L${TL - 2},${TOP - 3} Z`} fill="#eef4f8" opacity="0.6" />
            <path d={`M${TR + 10},${TOP - 3} L${BR + 14},${BOT + 2} L${BR + 4},${BOT + 2} L${TR + 2},${TOP - 3} Z`} fill="#eef4f8" opacity="0.6" />
          </g>}
          {/* yıpranma: bakımsız zeminde kale ağzı ve orta saha toprağa döner */}
          {wear > 0 && <g clipPath="url(#fieldclip)" className="wear" aria-hidden>
            {WEAR_SPOTS.filter((_, i) => wear > i * 0.12).map(([u, v, k], i) => {
              const [x, y] = P(u, v);
              const rx = 15 * k * depth(v) / 1.5;
              return <ellipse key={i} cx={x} cy={y} rx={rx} ry={rx * 0.42} fill="#a8905c" opacity={Math.min(0.62, wear * 0.75)} />;
            })}
          </g>}
          <path d={fieldPath} fill="none" stroke="#fff" strokeOpacity={0.75 * lineOp} strokeWidth="1.6" />
          <line x1={(TL + TR) / 2} y1={TOP} x2={(BL + BR) / 2} y2={BOT} stroke="#fff" strokeOpacity={0.7 * lineOp} strokeWidth="1.4" />
          <ellipse cx={cx} cy={cy} rx="26" ry={(BOT - TOP) * 0.12} fill="none" stroke="#fff" strokeOpacity={0.7 * lineOp} strokeWidth="1.4" />
          {/* ceza sahaları */}
          {[0, 1].map((sd) => {
            const u0 = sd ? 0.86 : 0, u1 = sd ? 1 : 0.14;
            const a = P(u0, 0.28), b = P(u1, 0.28), c = P(u1, 0.72), d = P(u0, 0.72);
            return <path key={sd} d={`M${a} L${b} L${c} L${d} Z`} fill="none" stroke="#fff" strokeOpacity={0.6 * lineOp} strokeWidth="1.3" />;
          })}
          {/* kaleler */}
          {[0, 1].map((sd) => {
            const [x1, y1] = P(sd, 0.42), [x2, y2] = P(sd, 0.58);
            const dx = sd ? 9 : -9;
            return (
              <g key={sd} className={`goalnet ${goal && goal.side === (sd ? 0 : 1) ? 'shake' : ''}`} key-goal={goal?.k}>
                <path d={`M${x1},${y1} L${x1 + dx},${y1 - 4} L${x2 + dx},${y2 - 4} L${x2},${y2}`} fill="#ffffff22" stroke="#fff" strokeWidth="1.6" />
              </g>
            );
          })}
          {school && [0.18, 0.28, 0.38, 0.48].map((u, i) => { const [x, y] = P(u, 0.3 + (i % 2) * 0.4); return <path key={i} d={`M${x - 3},${y} L${x},${y - 6} L${x + 3},${y} Z`} fill="#ff9f43" />; })}
          {/* oyuncular */}
          {Array.from({ length: n }).map((_, i) => (
            <g key={`${mode}-${i}`} className="mv">
              <ellipse cx="0" cy="1" rx="4" ry="1.6" fill="#000" opacity="0.3" />
              <g className="legs" style={{ ['--i' as string]: i }} stroke="#1d2420" strokeWidth="1.7" strokeLinecap="round">
                <line x1="-1.2" y1="-2.5" x2="-1.4" y2="0.8" /><line x1="1.2" y1="-2.5" x2="1.4" y2="0.8" />
              </g>
              {mode === 'idle' && i === 0 ? (
                <>
                  <rect x="-2.5" y="-9" width="5" height="9" rx="2" fill="#5fb3ff" />
                  <circle cx="0" cy="-11" r="2.4" fill="#e8c39e" />
                  <line x1="2" y1="-4" x2="8" y2="1" stroke="#c9a46a" strokeWidth="1.5" />
                </>
              ) : (
                <>
                  <rect x="-2.6" y="-9" width="5.2" height="8" rx="2" fill={mode === 'match' ? (i % 2 ? kitB : kitA) : mode === 'school' ? '#ff9f43' : '#f4f4f4'} stroke="#0006" strokeWidth="0.6" />
                  <circle cx="0" cy="-11" r={mode === 'school' ? 2 : 2.4} fill="#e8c39e" />
                </>
              )}
            </g>
          ))}
          <circle className="ballc" r="2.6" fill="#fff" stroke="#0008" strokeWidth="0.6" />
        </g>

        {/* kenarda hayat: sıradaki takım ısınır, yedekler bankta */}
        {next && (
          <g className="side-warm" aria-hidden>
            {[[-0.09, 0.3], [-0.12, 0.42], [-0.08, 0.55]].map(([u, v], i) => {
              const [x, y] = P(u, v);
              return (
                <g key={i} transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${depth(v).toFixed(2)})`}>
                  <g className="warm" style={{ ['--i' as string]: i }}>
                    <ellipse cx="0" cy="1" rx="3.6" ry="1.4" fill="#000" opacity="0.25" />
                    <rect x="-2.4" y="-8.5" width="4.8" height="7.5" rx="2" fill={nextKit} stroke="#0006" strokeWidth="0.6" />
                    <circle cx="0" cy="-10.4" r="2.2" fill="#e8c39e" />
                  </g>
                </g>
              );
            })}
          </g>
        )}
        {live && (
          <g className="side-bench" aria-hidden>
            {(() => { const [x, y] = P(1.07, 0.58); return <rect x={x - 9} y={y - 2} width="18" height="2.6" rx="1" fill="#6b5a43" />; })()}
            {[1.045, 1.095].map((u, i) => {
              const [x, y] = P(u, 0.58);
              return (
                <g key={i} transform={`translate(${x.toFixed(1)} ${(y - 2).toFixed(1)}) scale(${depth(0.58).toFixed(2)})`}>
                  <rect x="-2.3" y="-6.5" width="4.6" height="6" rx="2" fill={i ? kitB : kitA} stroke="#0006" strokeWidth="0.6" />
                  <circle cx="0" cy="-8.3" r="2.1" fill="#e8c39e" />
                </g>
              );
            })}
          </g>
        )}

        {/* çatı */}
        {e('cati') > 0 && (
          <g className="roof" onClick={pick('cati')} pointerEvents="visibleStroke">
            {[0.15, 0.38, 0.62, 0.85].map((u, i) => {
              const [x1, y1] = P(u, 0), [x2, y2] = P(u, 1);
              return <path key={i} d={`M${x1},${y1 - 6} Q${(x1 + x2) / 2},${(y1 + y2) / 2 - 70} ${x2},${y2 + 4}`} fill="none" stroke="#c8d6cc" strokeOpacity="0.28" strokeWidth="2" />;
            })}
            {e('isitma') > 0 && [0.25, 0.75].map((u, i) => { const [x, y] = P(u, 0); return <rect key={i} x={x - 6} y={y - 30} width="12" height="5" rx="2" fill="#ff9f43" opacity={night ? 0.9 : 0.6} className="heater" />; })}
          </g>
        )}

        {/* projektörler */}
        {lightsOn && <g className="beams" clipPath="url(#fieldclip)" pointerEvents="none">
          {corners.map(([x, y], i) => <ellipse key={i} cx={x} cy={y} rx="150" ry="95" fill="url(#beam)" />)}
        </g>}
        {corners.map(([x, y, sc], i) => (
          <g key={i} transform={`translate(${x} ${y}) scale(${sc})`} onClick={pick('isik')}>
            <line x1="0" y1="0" x2="0" y2="-38" stroke="#7d8c82" strokeWidth="2" />
            <rect x="-7" y="-44" width="14" height="7" rx="1.5" fill={lightsOn ? '#fff4c8' : '#56645a'} className={lightsOn ? 'lamp on' : 'lamp'} />
            {lightsOn && <circle cx="0" cy="-40" r="12" fill="#ffe9a8" opacity="0.18" />}
            {e('kamera') > 0 && i < 2 && <g onClick={pick('kamera')}><rect x="3" y="-30" width="7" height="4" rx="1" fill="#cfd8d2" /><circle cx="10.5" cy="-28" r="1.2" fill="#ff6355" className="rec" /></g>}
            {e('ses') > 0 && i >= 2 && <g onClick={pick('ses')}><rect x="-9" y="-28" width="5" height="7" rx="1" fill="#2a332d" stroke="#8a978e" strokeWidth="0.6" />{live && <path className="wave" d="M-11,-27 q-4,2.5 0,5" fill="none" stroke="#f3c94b" strokeWidth="1" />}</g>}
          </g>
        ))}

        {/* alt şerit: soyunma, kantin, ek binalar */}
        <g className="buildings" transform={`translate(0 ${-(BOT + 18) * 0.2}) scale(1.2)`}>
          <g onClick={pick('soyunma')}>
            <rect x="6" y={BOT + 18} width="46" height="26" rx="2" fill={mix('#e4dac2', '#3c4152', dark)} />
            <rect x="4.5" y={BOT + 16} width="49" height="4" rx="1" fill={mix('#7c8f9a', '#2a3346', dark)} />
            <rect x="9" y={BOT + 22} width="40" height="9.5" rx="1.5" fill="#2f6f8f" />
            <text x="29" y={BOT + 29.4} textAnchor="middle" className="sc-lbl b">Soyunma</text>
            <rect x="13" y={BOT + 34} width="8" height="10" fill={night ? '#ffdf94' : '#6d8794'} /><rect x="37" y={BOT + 34} width="8" height="10" fill={night ? '#ffdf94' : '#6d8794'} />
            {e('dus') > 0 && (live || night) && [0, 1, 2].map((i) => <circle key={i} className="steam" cx={18 + i * 9} cy={BOT + 14} r="3" fill="#fff" style={{ ['--i' as string]: i }} />)}
          </g>
          <g onClick={pick('kantin')}>
            <rect x="58" y={BOT + 18} width="50" height="26" rx="2" fill={mix('#f0dfb4', '#4d4636', dark)} />
            <rect x="63" y={BOT + 31} width="40" height="8" fill={night ? '#ffdf94' : '#7a5b34'} />
            <path d={`M55,${BOT + 22} l4,-8 h48 l4,8 z`} fill="#f3c94b" />
            {[0, 1, 2, 3].map((i) => <path key={i} d={`M${62 + i * 12.5},${BOT + 22} l1.5,-8 h6 l1,8 z`} fill="#fff" opacity="0.75" />)}
            <rect x="64" y={BOT + 21} width="38" height="9.5" rx="1.5" fill="#b8392e" />
            <text x="83" y={BOT + 28.4} textAnchor="middle" className="sc-lbl b">Kantin</text>
            {Array.from({ length: queue }).map((_, i) => (
              <g key={i} className="queuer" style={{ ['--i' as string]: i }} transform={`translate(${116 + i * 9} ${BOT + 40})`}>
                <rect x="-2.4" y="-8" width="4.8" height="7" rx="2" fill={KITS[(i + 2) % KITS.length]} />
                <circle cx="0" cy="-10" r="2.2" fill="#e8c39e" />
              </g>
            ))}
          </g>
          {e('fizyo') > 0 && (
            <g onClick={pick('fizyo')}>
              <rect x={W - 138} y={BOT + 22} width="34" height="22" rx="3" fill="#1f2d36" stroke="#2f4552" />
              <path d={`M${W - 123},${BOT + 27} h4 v4 h4 v4 h-4 v4 h-4 v-4 h-4 v-4 h4 z`} fill="#44d27a" />
            </g>
          )}
        </g>

        {/* GOL */}
        {goal && (
          <g key={goal.k} className="goal-pop" onAnimationEnd={() => setGoal(null)}>
            <text x={W / 2} y={TOP + 64} textAnchor="middle">GOL!</text>
          </g>
        )}
        {/* süs: bayrak dizisi, pankart (editörden), üst ligde köşe bayrakları */}
        <g className="bunting" aria-hidden>
          <path d={`M${TL - 18},${TOP - 8} Q${(TL + TR) / 2},${TOP + 16} ${TR + 18},${TOP - 8}`} fill="none" stroke="#c9d3cc" strokeOpacity="0.5" strokeWidth="0.8" />
          {Array.from({ length: 13 }).map((_, i) => {
            const u = (i + 0.5) / 13;
            const x = TL - 18 + u * (TR - TL + 36);
            const y = TOP - 8 + 12 * (1 - (2 * u - 1) ** 2) - 2;
            return <path key={i} className="flag" d={flagPath(st.flag, x, y)} fill={i % 2 ? st.c1 : st.c2} style={{ ['--i' as string]: i % 5 }} />;
          })}
          <Banner st={st} text={bannerText(st, s.sahaAdi, s.club?.name)} cx={(TL + TR) / 2} y={e('tribun') > 0 ? 38 : 40} w={92} h={11} />
          {s.club && s.club.tier >= 3 && [TL - 24, TR + 24].map((x, i) => (
            <g key={i}>
              <line x1={x} y1={TOP + 4} x2={x} y2={TOP - 34} stroke="#9aa69e" strokeWidth="1.2" />
              <path className="flag" d={`M${x},${TOP - 34} l14,4 l-14,4 Z`} fill={st.c1} style={{ ['--i' as string]: i * 2 }} />
            </g>
          ))}
        </g>

      </svg>

      <Weather kind={weather} />
      {!bare && <>
      <button className={`scene-paint ${(s.chests ?? 0) > 0 ? 'gift' : ''}`} style={{ top: at(70) }} onClick={() => setDolap(true)} aria-label="Forma, bayrak, pankart">
        <Ico icon={(s.chests ?? 0) > 0 ? Gift : Paintbrush} size={15} />
        {(s.chests ?? 0) > 0 && <i>{s.chests}</i>}
      </button>
      {dolap && <DolapSheet onClose={() => setDolap(false)} />}
      <div className="anlik-zone" style={{ top: at(0), height: `${((BOT + FOOT) / H) * 100}%` }}><AnlikLayer /></div>
      {sponsor.activeOf(s, 'pankart') && <div className="scene-sponsor">{sponsor.activeOf(s, 'pankart')!.firm}</div>}
      {(live || school) && (
        <div className="scene-cap" style={{ top: at(70) }}>
          {live ? <><b>{live.teamName}</b>{tabela ? (
            <span className="skor" aria-label={`Skor ${tabela.a}-${tabela.b}`}><i style={{ background: kitA }} />{tabela.a}<em>–</em>{tabela.b}<i style={{ background: kitB }} /></span>
          ) : <span>{hourLabel(live.hour)}</span>}
          {rental && (rental.cheer ?? 0) < cosku.CHEER_MAX && <small className="cheer-left">Sahaya dokun, coştur · {cosku.CHEER_MAX - (rental.cheer ?? 0)}</small>}</> : <b>Futbol okulu antrenmanda</b>}
        </div>
      )}
      {side && <div className="scene-side" style={{ top: at(70) }}>{side}</div>}
      {pops.map((p) => (
        <div key={p.id} className={`cheer-pop ${p.big ? '' : 'tired'}`} style={{ left: `${p.x}%`, top: `${p.y}%` }} aria-live="polite">
          {p.big && !isEco() && <span className="cheer-hands" aria-hidden><i>👏</i><i>🙌</i><i>👏</i></span>}
          <b>{p.text}</b>
        </div>
      ))}

      </>}
    </div>
  );
}
