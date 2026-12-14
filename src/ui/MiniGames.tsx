import { useEffect, useRef, useState } from 'react';
import { Goal, X } from 'lucide-react';
import { mini, money } from '../engine';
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

/** Açık mini oyunu gösterir */
export function MiniHost() {
  const m = useGame((x) => x.miniOpen);
  if (m === 'penalti') return <PenaltiGame />;
  return null;
}
