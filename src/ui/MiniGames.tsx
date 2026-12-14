import { useEffect, useRef, useState } from 'react';
import { CircleDot, Clapperboard, Flag, Goal, X } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { gunduz, mini, money } from '../engine';
import { Ico } from './icons';
import { buzz, sfx } from './sfx';
import { useGame, useS } from './store';

type Dir = 'sol' | 'orta' | 'sag';
const COVER: Record<Dir, [number, number]> = { sol: [-1, -0.22], orta: [-0.42, 0.42], sag: [0.22, 1] };

/** Kaleci: yarı yarıya seni okur (en çok vurduğun yöne atlar), yoksa rastgele */
function keeperDive(hist: number[]): Dir {
  const r = Math.random();
  if (hist.length >= 2 && r < 0.5) {
    const avg = hist.reduce((a, x) => a + x, 0) / hist.length;
    return avg < -0.25 ? 'sol' : avg > 0.25 ? 'sag' : 'orta';
  }
  return (['sol', 'orta', 'sag'] as const)[Math.floor(Math.random() * 3)];
}

interface Shot { x: number; dive: Dir; res: 'gol' | 'kurtardi' | 'auta' }

/** Cuma akşamı penaltı gecesi: gidip gelen nişangâhı doğru anda durdur */
export function PenaltiGame() {
  const s = useS();
  const { dispatch, setMini } = useGame();
  const max = mini.MINI.penalti.max;
  const guests = mini.penaltiGuests(s);
  const fee = mini.penaltiFee(s);
  const [phase, setPhase] = useState<'ready' | 'aim' | 'kick' | 'done'>('ready');
  const [shots, setShots] = useState<Shot[]>([]);
  const [aim, setAim] = useState(0);
  const aimRef = useRef(0);
  const t0 = useRef(0);

  useEffect(() => {
    if (phase !== 'aim') return;
    t0.current = performance.now();
    const speed = 1.6 + shots.length * 0.35;
    let raf = 0;
    const loop = () => {
      const t = (performance.now() - t0.current) / 1000;
      const x = Math.sin(t * speed * Math.PI * 0.5 + shots.length);
      aimRef.current = x;
      setAim(x);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [phase, shots.length]);

  const kick = () => {
    if (phase !== 'aim') return;
    const x = aimRef.current;
    const dive = keeperDive(shots.map((z) => z.x));
    const [a, b] = COVER[dive];
    let res: Shot['res'] = 'gol';
    if (Math.abs(x) > 0.93) res = 'auta';
    else if (x >= a && x <= b && (Math.abs(x) < 0.72 || Math.random() < 0.5)) res = 'kurtardi';
    sfx.kick();
    setShots((h) => [...h, { x, dive, res }]);
    setPhase('kick');
    setTimeout(() => {
      if (res === 'gol') { sfx.net(); sfx.crowd(true); buzz([30, 40, 60]); } else { sfx.bad(); buzz(60); }
    }, 420);
    setTimeout(() => setPhase(shots.length + 1 >= max ? 'done' : 'aim'), 1300);
  };

  const goals = shots.filter((z) => z.res === 'gol').length;
  const last = shots.at(-1);
  const showKick = phase === 'kick' || (phase === 'done' && !!last);
  const net = guests * fee + goals * 400 + guests * 60 - mini.PENALTI_PRIZE;
  const finish = () => {
    dispatch({ type: 'MINI', id: 'penalti', score: goals });
    setMini(null);
  };

  return (
    <div className="overlay mini-wrap">
      <div className="sheet mini pen-night">
        <div className="sheet-h">
          <h2><Ico icon={Goal} size={20} /> Penaltı gecesi</h2>
          {phase === 'ready' && <button className="icon-btn" onClick={() => setMini(null)} aria-label="Kapat"><Ico icon={X} /></button>}
        </div>
        {phase === 'ready' ? (
          <>
            <p className="note top">Cuma akşamı mahallenin gençleri sahada: kişi başı {money(fee)} giriş, en çok atana {money(mini.PENALTI_PRIZE)} ödül. Bu akşam {guests} kişi geldi. Açılış şovu senden: beş penaltı. Ne kadar çok atarsan kantin o kadar coşar.</p>
            <p className="note">Nişangâh kalede gidip gelir; "Vur"a doğru anda bas. Köşeler kurtarılması zor ama auta kaçabilir. Kaleci seni okumaya çalışır: hep aynı yere vurma.</p>
            <button className="btn primary big" onClick={() => setPhase('aim')}>Topu noktaya koy</button>
          </>
        ) : (
          <>
            <div className="pen-dots">
              {Array.from({ length: max }, (_, i) => <i key={i} className={shots[i] ? (shots[i].res === 'gol' ? 'gol' : 'kacti') : i === shots.length ? 'now' : ''} />)}
            </div>
            <div className="pen-goal">
              <svg viewBox="0 0 300 150" aria-hidden>
                <rect x="20" y="10" width="260" height="100" fill="none" stroke="currentColor" strokeWidth="5" />
                {Array.from({ length: 12 }, (_, i) => <line key={i} x1={40 + i * 20} y1="12" x2={40 + i * 20} y2="108" stroke="currentColor" strokeOpacity=".18" />)}
                {Array.from({ length: 4 }, (_, i) => <line key={i} x1="22" y1={30 + i * 20} x2="278" y2={30 + i * 20} stroke="currentColor" strokeOpacity=".18" />)}
                <g className={`keeper ${showKick && last ? 'dive-' + last.dive : ''}`}>
                  <circle cx="150" cy="52" r="9" fill="var(--gold)" />
                  <rect x="140" y="62" width="20" height="30" rx="6" fill="var(--gold)" />
                </g>
                {phase === 'aim' && <g className="pen-aim" transform={`translate(${150 + aim * 130} 60)`}><circle r="11" /><line x1="-16" x2="16" /><line y1="-16" y2="16" /></g>}
                <circle
                  className="ball"
                  cx="150"
                  cy="140"
                  r="7"
                  fill="#fff"
                  style={showKick && last ? { transform: `translate(${last.x * 130}px, ${last.res === 'auta' ? -98 : -78}px) scale(.75)` } : undefined}
                />
              </svg>
            </div>
            <p className={`pen-msg ${showKick && last ? last.res : ''}`}>
              {showKick && last ? (last.res === 'gol' ? 'GOOOL!' : last.res === 'kurtardi' ? 'Kaleci çıkardı!' : 'Direğin dibinden auta...') : phase === 'aim' ? `${shots.length + 1}. penaltı · ${goals} gol` : ''}
            </p>
            {phase === 'aim' && <button className="btn primary big" onClick={kick}>Vur!</button>}
            {phase === 'done' && (
              <>
                <div className="tz-result">
                  <small>{goals}/{max} gol · {guests} kişi giriş · ödül {money(mini.PENALTI_PRIZE)}</small>
                  <b className={net > 0 ? 'good' : 'bad'}>{net >= 0 ? '+' : ''}{money(net)}</b>
                </div>
                <button className="btn primary big" onClick={finish}>Geceyi kapat</button>
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
}

export const MINI_ICON: Record<mini.MiniId, LucideIcon> = { penalti: Goal, frikik: Clapperboard, hakem: Flag, sektirme: CircleDot };

/** Oyun ekranının başlığı: hazırlıkta kapatılabilir */
function MiniHead({ id, closable }: { id: mini.MiniId; closable: boolean }) {
  const { setMini } = useGame();
  return (
    <div className="sheet-h">
      <h2><Ico icon={MINI_ICON[id]} size={20} /> {mini.MINI[id].title}</h2>
      {closable && <button className="icon-btn" onClick={() => setMini(null)} aria-label="Kapat"><Ico icon={X} /></button>}
    </div>
  );
}

function useFinish(id: mini.MiniId) {
  const { dispatch, setMini } = useGame();
  return (score: number) => {
    dispatch({ type: 'MINI', id, score });
    setMini(null);
  };
}

/** Gidip gelen değer: 0..1 arası salınım */
function useOsc(on: boolean, speed: number, offset = 0) {
  const [v, setV] = useState(0.5);
  const ref = useRef(0.5);
  useEffect(() => {
    if (!on) return;
    const t0 = performance.now();
    let raf = 0;
    const loop = () => {
      const t = (performance.now() - t0) / 1000;
      ref.current = 0.5 + 0.5 * Math.sin(t * speed * Math.PI + offset);
      setV(ref.current);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [on, speed, offset]);
  return [v, ref] as const;
}

/** Frikik ayarları: direk dışı, güç aralığı, kalecinin tuttuğu orta bölge */
const FK_POST = 0.96, FK_LO = 0.4, FK_HI = 0.9, FK_KEEP = 0.22;
interface Fk { x: number; p: number; res: 'gol' | 'baraj' | 'ust' | 'kaleci' | 'auta' }

/** Frikik videosu: önce yön, sonra güç. Barajın üstünden, kalecinin uzağına */
export function FrikikGame() {
  const finish = useFinish('frikik');
  const max = mini.MINI.frikik.max;
  const [phase, setPhase] = useState<'ready' | 'aim' | 'power' | 'kick' | 'done'>('ready');
  const [shots, setShots] = useState<Fk[]>([]);
  const [x, setX] = useState(0);
  // yavaş başlar, her vuruşta biraz hızlanır
  const [aim, aimRef] = useOsc(phase === 'aim', 0.7 + shots.length * 0.12, shots.length);
  const [pow, powRef] = useOsc(phase === 'power', 0.85 + shots.length * 0.15, -Math.PI / 2);
  const lockAim = () => {
    setX(aimRef.current * 2 - 1);
    setPhase('power');
  };
  const shoot = () => {
    const p = powRef.current;
    let res: Fk['res'] = 'gol';
    if (Math.abs(x) > FK_POST) res = 'auta';
    else if (p < FK_LO) res = 'baraj';
    else if (p > FK_HI) res = 'ust';
    else if (Math.abs(x) < FK_KEEP) res = 'kaleci';
    sfx.kick();
    setShots((h) => [...h, { x, p, res }]);
    setPhase('kick');
    setTimeout(() => (res === 'gol' ? (sfx.net(), sfx.crowd(true), buzz([30, 40, 60])) : (sfx.bad(), buzz(60))), 450);
    setTimeout(() => setPhase(shots.length + 1 >= max ? 'done' : 'aim'), 1400);
  };
  const goals = shots.filter((z) => z.res === 'gol').length;
  const last = shots.at(-1);
  const showKick = (phase === 'kick' || phase === 'done') && !!last;
  const ballY = last ? (last.res === 'baraj' ? -40 : last.res === 'ust' ? -118 : -82) : 0;
  const MSG: Record<Fk['res'], string> = { gol: 'Örümcek ağına!', baraj: 'Baraja çarptı', ust: 'Üstten auta', kaleci: 'Kaleci kucakladı', auta: 'Direğin yanından' };
  return (
    <div className="overlay mini-wrap">
      <div className="sheet mini pen-night">
        <MiniHead id="frikik" closable={phase === 'ready'} />
        {phase === 'ready' ? (
          <>
            <p className="note top">Telefonu kaleye çevirdin: üç frikik, mahalle grubuna video. Gol atarsan üç gün sahaya talep artar; iki gol ve üstü galeriye de alıcı getirir.</p>
            <p className="note">Önce yönü durdur, sonra gücü. Az vurursan barajda kalır, çok vurursan üstten gider. Kaleci kırmızı bölgeyi tutar: köşeye. Güçte yeşil bölgeye denk getir.</p>
            <button className="btn primary big" onClick={() => setPhase('aim')}>Kayda bas</button>
          </>
        ) : (
          <>
            <div className="pen-dots">
              {Array.from({ length: max }, (_, i) => <i key={i} className={shots[i] ? (shots[i].res === 'gol' ? 'gol' : 'kacti') : i === shots.length ? 'now' : ''} />)}
            </div>
            <div className="pen-goal">
              <svg viewBox="0 0 300 150" aria-hidden>
                <rect x="20" y="10" width="260" height="100" fill="none" stroke="currentColor" strokeWidth="5" />
                {Array.from({ length: 12 }, (_, i) => <line key={i} x1={40 + i * 20} y1="12" x2={40 + i * 20} y2="108" stroke="currentColor" strokeOpacity=".18" />)}
                {phase === 'aim' && <rect className="fk-keepzone" x={150 - FK_KEEP * 130} y="12" width={FK_KEEP * 260} height="96" />}
                <g className="keeper"><circle cx="150" cy="52" r="9" fill="var(--gold)" /><rect x="140" y="62" width="20" height="30" rx="6" fill="var(--gold)" /></g>
                <g className="fk-wall">
                  {[-36, -12, 12, 36].map((d) => <g key={d}><circle cx={150 + d} cy="100" r="8" /><rect x={142 + d} y="108" width="16" height="22" rx="5" /></g>)}
                </g>
                {phase === 'aim' && <g className="pen-aim" transform={`translate(${150 + (aim * 2 - 1) * 130} 50)`}><circle r="11" /><line x1="-16" x2="16" /><line y1="-16" y2="16" /></g>}
                {phase === 'power' && <g className="pen-aim" transform={`translate(${150 + x * 130} 50)`}><circle r="11" /></g>}
                <circle className="ball" cx="150" cy="142" r="7" fill="#fff" style={showKick && last ? { transform: `translate(${last.x * 130}px, ${ballY}px) scale(.75)` } : undefined} />
              </svg>
            </div>
            {phase === 'power' && (
              <div className="fk-power"><i style={{ width: `${pow * 100}%` }} /><b style={{ left: `${FK_LO * 100}%`, width: `${(FK_HI - FK_LO) * 100}%` }} /></div>
            )}
            <p className={`pen-msg ${showKick && last ? (last.res === 'gol' ? 'gol' : 'auta') : ''}`}>
              {showKick && last ? MSG[last.res] : phase === 'aim' ? 'Yönü seç' : phase === 'power' ? 'Gücü ayarla' : ''}
            </p>
            {phase === 'aim' && <button className="btn primary big" onClick={lockAim}>Yön tamam</button>}
            {phase === 'power' && <button className="btn primary big" onClick={shoot}>Vur!</button>}
            {phase === 'done' && (
              <>
                <div className="tz-result">
                  <small>{goals}/{max} gol · video paylaşıldı</small>
                  <b className={goals ? 'good' : 'muted'}>{goals ? `Talep +%${goals * 7}` : 'Az izlendi'}</b>
                </div>
                <button className="btn primary big" onClick={() => finish(goals)}>Paylaş</button>
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
}

const CALLS: { t: string; a: string; b: string; ok: 0 | 1 }[] = [
  { t: 'Forvet kendini yere attı, temas yok.', a: 'Penaltı', b: 'Kalk, devam!', ok: 1 },
  { t: 'Arkadan sert kayma, top çoktan gitmiş.', a: 'Sarı kart', b: 'Devam', ok: 0 },
  { t: 'Defans kale önünde topu eliyle kesti.', a: 'Penaltı', b: 'Devam', ok: 0 },
  { t: 'İki oyuncu omuz omuza, ikisi de topa gidiyor.', a: 'Faul', b: 'Devam', ok: 1 },
  { t: 'Biri sana ağza alınmayacak bir laf etti.', a: 'Kırmızı kart', b: 'Duymadım', ok: 0 },
  { t: 'Rakip "ofsayt!" diye bağırıyor. Halı sahada ofsayt yok.', a: 'Ofsayt', b: 'Gol geçerli', ok: 1 },
  { t: 'Top kafaya çarptı, oyuncu yerde kıpırdamıyor.', a: 'Oyunu durdur', b: 'Devam', ok: 0 },
  { t: 'Gol sevincinde forma çıktı, tribüne koştu.', a: 'Sarı kart', b: 'Bir şey deme', ok: 0 },
  { t: 'Top tele çarpıp sahaya döndü.', a: 'Taç', b: 'Devam', ok: 0 },
  { t: 'Kaleci topu eliyle aldı, ceza sahası dışında.', a: 'Serbest vuruş', b: 'Devam', ok: 0 },
  { t: 'Hafif bir çelme, ama avantaj var: atak sürüyor.', a: 'Düdük çal', b: 'Avantaj, devam', ok: 1 },
  { t: 'İki kaptan birbirine yürüyor.', a: 'Araya gir, uyar', b: 'Uzaktan izle', ok: 0 },
];
const CALL_SEC = 4;

/** Hakem düdüğü: altı pozisyon, her biri dört saniye */
export function HakemGame() {
  const finish = useFinish('hakem');
  const max = mini.MINI.hakem.max;
  const [deck] = useState(() => [...CALLS].sort(() => Math.random() - 0.5).slice(0, max));
  const [i, setI] = useState(-1);
  const [right, setRight] = useState(0);
  const [res, setRes] = useState<boolean[]>([]);
  const [flash, setFlash] = useState<'ok' | 'bad' | null>(null);
  const [left, setLeft] = useState(CALL_SEC);
  const answer = (k: 0 | 1 | -1) => {
    if (i < 0 || i >= max || flash) return;
    const ok = k === deck[i].ok;
    if (ok) setRight((r) => r + 1);
    setRes((r) => [...r, ok]);
    setFlash(ok ? 'ok' : 'bad');
    if (ok) sfx.tap(); else { sfx.bad(); buzz(50); }
    setTimeout(() => { setFlash(null); setI((x) => x + 1); setLeft(CALL_SEC); }, 650);
  };
  useEffect(() => {
    if (i < 0 || i >= max || flash) return;
    const t0 = performance.now();
    const id = setInterval(() => {
      const l = CALL_SEC - (performance.now() - t0) / 1000;
      setLeft(Math.max(0, l));
      if (l <= 0) { clearInterval(id); answer(-1); }
    }, 80);
    return () => clearInterval(id);
  }, [i, flash]); // eslint-disable-line react-hooks/exhaustive-deps
  const c = deck[i];
  return (
    <div className="overlay mini-wrap">
      <div className="sheet mini">
        <MiniHead id="hakem" closable={false} />
        {i < 0 ? (
          <>
            <p className="note top">Kavga büyümeden düdüğü aldın. Şimdi maçı sen yönetiyorsun: altı pozisyon gelecek, her birine dört saniyede karar ver. Adil hakem saygı görür; taraf tutan sahayı karıştırır.</p>
            <button className="btn primary big" onClick={() => setI(0)}>Düdüğü çal</button>
          </>
        ) : i < max ? (
          <>
            <div className="pen-dots">{deck.map((_, k) => <i key={k} className={k < res.length ? (res[k] ? 'gol' : 'kacti') : k === i ? 'now' : ''} />)}</div>
            <div className={`hk-card ${flash ?? ''}`}>
              <small>{i + 1}. pozisyon</small>
              <p>{c.t}</p>
              <div className="fk-power"><i style={{ width: `${(left / CALL_SEC) * 100}%` }} /></div>
            </div>
            <div className="hk-btns">
              <button className="btn big" onClick={() => answer(0)}>{c.a}</button>
              <button className="btn big" onClick={() => answer(1)}>{c.b}</button>
            </div>
            <p className={`pen-msg ${flash === 'ok' ? 'gol' : flash === 'bad' ? 'auta' : ''}`}>{flash === 'ok' ? 'Doğru karar' : flash === 'bad' ? 'Tribün ıslıklıyor' : `${right} doğru`}</p>
          </>
        ) : (
          <>
            <div className="tz-result">
              <small>{right}/{max} doğru karar</small>
              <b className={right >= 5 ? 'good' : right >= 3 ? 'muted' : 'bad'}>{right >= 5 ? 'Maç tatlıya bağlandı' : right >= 3 ? 'İdare etti' : 'Saha karıştı'}</b>
            </div>
            <button className="btn primary big" onClick={() => finish(right)}>Maçı bitir</button>
          </>
        )}
      </div>
    </div>
  );
}

const SK_TIME = 30;
/** Okul tanıtımı: top düşerken ayağa yakınken dokun, yere düşürme */
export function SektirmeGame() {
  const s = useS();
  const finish = useFinish('sektirme');
  const [phase, setPhase] = useState<'ready' | 'play' | 'done'>('ready');
  const [touches, setTouches] = useState(0);
  const [y, setY] = useState(0.3);
  const [left, setLeft] = useState(SK_TIME);
  const st = useRef({ y: 0.3, v: 0, n: 0, t0: 0, last: 0 });
  useEffect(() => {
    if (phase !== 'play') return;
    st.current = { y: 0.2, v: 0, n: 0, t0: performance.now(), last: performance.now() };
    let raf = 0;
    const loop = () => {
      const now = performance.now();
      const dt = Math.min(0.05, (now - st.current.last) / 1000);
      st.current.last = now;
      const g = 1.5 + st.current.n * 0.04;
      st.current.v += g * dt;
      st.current.y += st.current.v * dt;
      if (st.current.y < 0.04) { st.current.y = 0.04; st.current.v = Math.abs(st.current.v) * 0.2; }
      const tl = SK_TIME - (now - st.current.t0) / 1000;
      setLeft(Math.max(0, tl));
      if (st.current.y >= 1 || tl <= 0 || st.current.n >= mini.MINI.sektirme.max) {
        if (st.current.y >= 1) { sfx.bad(); buzz(80); }
        setY(Math.min(1, st.current.y));
        setPhase('done');
        return;
      }
      setY(st.current.y);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [phase]);
  const tap = () => {
    if (phase !== 'play') return;
    const c = st.current;
    if (c.y < 0.68 || c.v < 0) return; // top daha yukarıda: ayağa gelmedi
    c.v = -(1.35 + Math.random() * 0.35 + c.n * 0.02);
    c.n += 1;
    setTouches(c.n);
    sfx.kick();
  };
  const kids = Math.min(6, Math.floor(touches / 6));
  return (
    <div className="overlay mini-wrap">
      <div className="sheet mini">
        <MiniHead id="sektirme" closable={phase === 'ready'} />
        {phase === 'ready' ? (
          <>
            <p className="note top">Hafta sonu veliler sahada. Futbol okulunu tanıtmak için topu sektir: her 6 sektirme bu hafta okula bir çocuk daha getirir (en çok 6). Şu an okulda {gunduz.okulKids(s)} çocuk var.</p>
            <p className="note">Top yeşil bölgeye inince ekrana dokun. Erken dokunursan bir şey olmaz, geç kalırsan top yere düşer.</p>
            <button className="btn primary big" onClick={() => setPhase('play')}>Topu al</button>
          </>
        ) : (
          <>
            <div className="sk-field" onPointerDown={tap} role="button" aria-label="Topa vur">
              <i className="sk-zone" />
              <i className="sk-ball" style={{ top: `${y * 100}%` }} />
              <b className="sk-n">{touches}</b>
              <small className="sk-t">{Math.ceil(left)} sn</small>
            </div>
            {phase === 'done' && (
              <>
                <div className="tz-result">
                  <small>{touches} sektirme</small>
                  <b className={kids ? 'good' : 'muted'}>{kids ? `+${kids} öğrenci` : 'Veliler etkilenmedi'}</b>
                </div>
                <button className="btn primary big" onClick={() => finish(touches)}>Tanıtımı bitir</button>
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
}

/** Açık mini oyunu gösterir */
export function MiniHost() {
  const m = useGame((x) => x.miniOpen);
  const setMini = useGame((x) => x.setMini);
  const s = useS();
  // kavga kartında düdüğü aldıysan hakem oyunu kendiliğinden açılır
  const hakem = !mini.canMini(s, 'hakem');
  useEffect(() => {
    if (hakem && !m) setMini('hakem');
  }, [hakem, m, setMini]);
  if (m === 'penalti') return <PenaltiGame />;
  if (m === 'frikik') return <FrikikGame />;
  if (m === 'hakem') return <HakemGame />;
  if (m === 'sektirme') return <SektirmeGame />;
  return null;
}
