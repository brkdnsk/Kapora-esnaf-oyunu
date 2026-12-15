import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeftRight, FastForward, SkipForward } from 'lucide-react';
import { getEventView, kulup, money, type GameState, type LiveEvent, type Player } from '../engine';
import { Crest } from './Crest';
import { Ico } from './icons';
import { buzz, crowdLoop, sfx } from './sfx';
import { getLite } from './perf';
import { useGame, useS } from './store';

export const LIVE_CARDS = ['kulup_devre', 'kulup_penalti', 'kulup_olay'];
/** Canlı maç ekranı açık mı (oyun saati durur) */
export const liveOpen = (s: GameState | null) => {
  const L = s?.club?.live;
  return !!L && L.day === s!.day && !L.seen && (L.phase === 'bitti' || LIVE_CARDS.includes(s!.activeEvent?.defId ?? ''));
};

const ICON: Record<LiveEvent['kind'], string> = { gol: '⚽', kacti: '😩', kurtaris: '🧤', kart: '🟨', penalti: '🎯', devre: '⏸', bitis: '🏁', kenar: '📣', kirmizi: '🟥', sakat: '🚑', degisiklik: '🔁' };

const POS: Record<Player['pos'], string> = { K: 'KL', D: 'DF', O: 'OS', F: 'FV' };

const Reds = ({ n }: { n: number }) => (n ? <span className="reds" aria-label={`${n} kırmızı kart`}>{Array.from({ length: n }, (_, i) => <i key={i} />)}</span> : null);

/** Oyuncu değişikliği: önce çıkacak, sonra girecek oyuncuya dokun */
function SubPanel({ s }: { s: GameState }) {
  const dispatch = useGame((x) => x.dispatch);
  const notify = useGame((x) => x.notify);
  const c = s.club!, L = c.live!;
  const hole = L.xi?.findIndex((x) => !x.id && !x.red) ?? -1;
  const left = kulup.subsLeft(L);
  const bench = kulup.liveBench(c, L);
  const [open, setOpen] = useState(hole >= 0 && left > 0 && bench.length > 0);
  const [out, setOut] = useState<string | null>(hole >= 0 ? `slot:${hole}` : null);
  const half2 = (L.t ?? 0) >= 45;
  const slotPos = out ? (out.startsWith('slot:') ? L.xi?.[+out.slice(5)]?.pos : L.xi?.find((x) => x.id === out)?.pos) : undefined;
  const swap = (id: string) => {
    if (!out) { notify('Önce sahadan çıkacak oyuncuya dokun', 'info'); return; }
    const why = kulup.canSub(s, out, id);
    if (why) { notify(why); return; }
    dispatch({ type: 'CLUB_SUB', out, in: id });
    buzz(15);
    setOut(null);
  };
  return (
    <div className={`subs ${open ? 'open' : ''}`}>
      <button className="subs-h" onClick={() => setOpen(!open)} aria-expanded={open}>
        <Ico icon={ArrowLeftRight} size={15} /> <b>Oyuncu değişikliği</b><small>{left > 0 ? `${left} hak` : 'hak bitti'}</small>
      </button>
      {open && (
        <div className="subs-b">
          <div>
            <small>Sahada{out ? '' : ' · çıkacak olan'}</small>
            {L.xi?.map((x, i) => {
              const p = c.players.find((q) => q.id === x.id);
              const k = p?.id ?? `slot:${i}`;
              if (!p) return <button key={i} disabled={x.red} className={`sx empty ${out === k ? 'on' : ''}`} onClick={() => setOut(k)}><i className={`pos pos-${x.pos}`}>{POS[x.pos]}</i><b>{x.red ? 'Eksik (kırmızı)' : 'Boş yer'}</b></button>;
              return (
                <button key={i} className={`sx ${out === k ? 'on' : ''}`} onClick={() => setOut(out === k ? null : k)}>
                  <i className={`pos pos-${x.pos}`}>{POS[x.pos]}</i>
                  <b>{p.name.split(' ').at(-1)}</b>
                  {L.yellow?.includes(p.id) && <u className="yc" title="Sarı kartlı" />}
                  {half2 && !x.fresh && p.age >= 30 && <u className="tired">yorgun</u>}
                  <em className={x.pos !== p.pos ? 'bad' : ''}>{kulup.powerAt(p, x.pos)}</em>
                </button>
              );
            })}
          </div>
          <div>
            <small>Yedek{out ? ' · girecek olan' : ''}</small>
            {bench.map((p) => (
              <button key={p.id} className={`sx in ${out && left > 0 ? 'go' : ''}`} onClick={() => swap(p.id)}>
                <i className={`pos pos-${p.pos}`}>{POS[p.pos]}</i>
                <b>{p.name.split(' ').at(-1)}</b>
                <em className={slotPos && slotPos !== p.pos ? 'bad' : ''}>{slotPos ? kulup.powerAt(p, slotPos) : p.power}</em>
              </button>
            ))}
            {!bench.length && <p className="muted">Sağlam yedek yok.</p>}
            <p className="note">İkinci yarıda giren taze bacak +%{Math.round((kulup.FRESH_LEGS - 1) * 100)} güç. 30 yaş üstü yorulur. Sarılı oyuncu bir daha sarı görürse atılır.</p>
          </div>
        </div>
      )}
    </div>
  );
}

/** Canlı maç: anlatım dakika dakika akar, devre arası ve penaltıda karar sende */
export function LiveMatch() {
  const s = useS();
  const dispatch = useGame((x) => x.dispatch);
  const c = s.club!;
  const L = c.live!;
  const defId = s.activeEvent?.defId;
  const target = defId === 'kulup_devre' ? 45 : defId === 'kulup_penalti' ? L.pen!.min : defId === 'kulup_olay' ? L.olay?.min ?? 90 : 90;
  const [min, setMin] = useState(0);
  const [fast, setFast] = useState(false);
  const [kick, setKick] = useState<null | 'sol' | 'orta' | 'sag'>(null);
  const feed = useRef<HTMLDivElement>(null);
  const [penMin, setPenMin] = useState(-1);
  // penaltı sonucu, kaleci animasyonu bitene dek akışta görünmesin
  const shown = useMemo(() => L.events.filter((e) => e.min <= min && !(kick && e.min === penMin && e.kind !== 'penalti')), [L.events, min, kick, penMin]);
  const score = useMemo(() => shown.reduce((a, e) => (e.kind === 'gol' ? (e.me ? [a[0] + 1, a[1]] : [a[0], a[1] + 1]) : a), [0, 0]), [shown]);
  const lastGoals = useRef(0);

  useEffect(() => {
    if (min >= target || kick) return;
    const id = setTimeout(() => setMin((m) => Math.min(target, m + 1)), fast ? 70 : 170);
    return () => clearTimeout(id);
  }, [min, target, fast, kick]);

  // tribün uğultusu ve başlama düdüğü (hafif modda uğultu yok)
  useEffect(() => {
    if (min === 0) sfx.whistle(1);
    const stop = getLite() ? () => {} : crowdLoop();
    return stop;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const lastLen = useRef(0);
  useEffect(() => {
    // devre ve maç sonu düdüğü; kaçan pozisyonda tribün "ııh" der
    for (const e of shown.slice(lastLen.current)) {
      if (e.kind === 'devre') sfx.whistle(2);
      else if (e.kind === 'bitis') sfx.whistle(3);
      else if (e.kind === 'kirmizi') { sfx.whistle(1); if (e.me) buzz([80, 40, 80]); }
      else if (e.kind === 'degisiklik') sfx.tick();
      else if ((e.kind === 'kacti' || e.kind === 'kurtaris') && e.me) sfx.crowd(false);
    }
    lastLen.current = shown.length;
    const g = score[0] + score[1];
    if (g > lastGoals.current) {
      const mine = shown.filter((e) => e.kind === 'gol').at(-1)?.me;
      sfx.net();
      if (mine) { sfx.crowd(true); buzz([30, 40, 60]); } else sfx.bad();
    }
    lastGoals.current = g;
    feed.current?.scrollTo({ top: feed.current.scrollHeight, behavior: 'smooth' });
  }, [shown.length, score, shown]);

  const view = defId && LIVE_CARDS.includes(defId) ? getEventView(s) : null;
  const atStop = min >= target;
  const reds = (mine: boolean) => shown.filter((e) => e.kind === 'kirmizi' && e.me === mine).length;
  const me = { name: c.name, color: c.color };
  const opp = { name: L.opp, color: undefined };
  const [left, right] = L.home ? [me, opp] : [opp, me];
  const [ls, rs] = L.home ? score : [score[1], score[0]];

  const [keeper, setKeeper] = useState<'sol' | 'orta' | 'sag'>('orta');
  const shoot = (i: number, dir: 'sol' | 'orta' | 'sag') => {
    const pm = L.pen!.min;
    setPenMin(pm);
    setKick(dir);
    sfx.kick();
    dispatch({ type: 'RESOLVE', choice: i });
    const after = useGame.getState().state?.club?.live?.events.find((e) => e.min === pm && e.kind !== 'penalti' && /PENALTI|vurdu|aşırttı/.test(e.text));
    const saved = !!after && /KURTARDI/.test(after.text);
    setKeeper(saved ? dir : dir === 'orta' ? 'sol' : dir === 'sol' ? 'sag' : 'sol');
    setTimeout(() => setKick(null), 1400);
  };

  return (
    <div className="overlay live-wrap">
      <div className="sheet live">
        <div className="live-board">
          <div className="lb-team"><Crest name={left.name} color={left.color} size={40} /><b>{left.name}</b><Reds n={reds(L.home)} /></div>
          <div className="lb-score">
            <strong>{ls}<i>–</i>{rs}</strong>
            <span className={min >= 90 ? 'ft' : 'on'}>{min >= 90 ? 'MS' : min === 45 && atStop ? 'İY' : `${min}'`}</span>
          </div>
          <div className="lb-team"><Crest name={right.name} color={right.color} size={40} /><b>{right.name}</b><Reds n={reds(!L.home)} /></div>
        </div>
        {L.friendly && <span className="fr-tag">Hazırlık maçı · puan yok</span>}
        <div className="live-bar"><i style={{ width: `${(min / 90) * 100}%` }} /></div>
        <div className="live-feed" ref={feed}>
          {shown.map((e, i) => (
            <div key={i} className={`lf ${e.kind} ${e.me ? 'me' : 'opp'}`}>
              <time>{e.min}'</time>
              <span className="lf-i">{ICON[e.kind]}</span>
              <p>{e.text}</p>
            </div>
          ))}
        </div>

        {view && atStop && (defId === 'kulup_devre' || defId === 'kulup_olay') && (
          <div className="live-dec" key={defId + L.t}>
            <h3>{view.title}</h3>
            <p>{view.text}</p>
            <SubPanel s={s} />
            <div className={`ht-grid ${view.choices.length === 3 ? 'three' : ''}`}>
              {view.choices.map((ch, i) => (
                <button key={i} className="choice" onClick={() => dispatch({ type: 'RESOLVE', choice: i })}>
                  <b>{ch.label}</b>
                  {ch.hint && <small>{ch.hint}</small>}
                </button>
              ))}
            </div>
          </div>
        )}

        {((view && atStop && defId === 'kulup_penalti') || kick) && (
          <div className="live-dec pen">
            <h3>PENALTI!</h3>
            <p>{kick ? 'Vuruyor...' : view?.text}</p>
            <div className="pen-goal">
              <svg viewBox="0 0 300 120" aria-hidden>
                <rect x="20" y="10" width="260" height="100" fill="none" stroke="currentColor" strokeWidth="5" />
                {Array.from({ length: 12 }, (_, i) => <line key={i} x1={40 + i * 20} y1="12" x2={40 + i * 20} y2="108" stroke="currentColor" strokeOpacity=".18" />)}
                {Array.from({ length: 4 }, (_, i) => <line key={i} x1="22" y1={30 + i * 20} x2="278" y2={30 + i * 20} stroke="currentColor" strokeOpacity=".18" />)}
                <g className={`keeper ${kick ? 'dive-' + keeper : ''}`}>
                  <circle cx="150" cy="52" r="9" fill="var(--gold)" />
                  <rect x="140" y="62" width="20" height="30" rx="6" fill="var(--gold)" />
                </g>
                {kick && <circle className={`ball shot-${kick}`} cx="150" cy="140" r="7" fill="#fff" />}
              </svg>
              <div className="pen-btns">
                {['Sol köşe', 'Ortaya aşırt', 'Sağ köşe'].map((label, i) => (
                  <button key={i} className="btn" disabled={!!kick || !view} onClick={() => shoot(i, (['sol', 'orta', 'sag'] as const)[i])}>{label}</button>
                ))}
              </div>
            </div>
          </div>
        )}

        {L.friendly && L.phase === 'bitti' && atStop && !view && !kick && (
          <div className="fr-end">
            <span><small>Seyirci</small><b>{L.friendly.fans}</b></span>
            <span><small>Bilet</small><b className="good">+{money(L.friendly.income ?? 0)}</b></span>
            <span><small>Gelişen</small><b>{L.friendly.grew?.length ? L.friendly.grew.slice(0, 3).join(', ') + (L.friendly.grew.length > 3 ? ` +${L.friendly.grew.length - 3}` : '') : 'Yolda'}</b></span>
          </div>
        )}
        <div className="live-ctl">
          {!atStop && (
            <>
              <button className={`btn sm ${fast ? 'primary' : ''}`} onClick={() => setFast((f) => !f)}><Ico icon={FastForward} size={15} /> 2x</button>
              <button className="btn sm" onClick={() => setMin(target)}><Ico icon={SkipForward} size={15} /> Atla</button>
            </>
          )}
          {atStop && L.phase === 'bitti' && !view && !kick && (
            <button className="btn primary big" onClick={() => dispatch({ type: 'CLUB_LIVE_SEEN' })}>
              {score[0] > score[1] ? 'Kazandık! Devam' : score[0] === score[1] ? 'Berabere. Devam' : 'Olsun, devam'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
