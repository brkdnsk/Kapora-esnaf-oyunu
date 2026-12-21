import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeftRight, BadgeCheck, BookOpen, ChevronRight, Crown, Dumbbell, Gift, HandCoins, LayoutGrid, ListOrdered, Pencil, Search, Copy, Share2, Handshake, Shield, Sparkles, Swords, Trophy, UserRound, Wand2, X } from 'lucide-react';
import { kulup, meydan, money, tesis, transfer, type Club, type GameState, type Player } from '../engine';
import type { ClubKit, CrestSymbol, Formation, KitPattern } from '../engine/types';
import { Btn, Overlay, useTween } from './common';
import { Crest } from './Crest';
import { Kit } from './Dolap';
import { Ico } from './icons';
import { ClubGuide } from './KulupRehber';
import { LiderBox, TierLadder, VsCard } from './Kulup';
import { buzz, sfx } from './sfx';
import { useGame, useS } from './store';
import { copyText, shareText } from './paylas';

type Pane = 'kadro' | 'lig' | 'transfer' | 'kulup';
const POS_SHORT: Record<Player['pos'], string> = { K: 'KL', D: 'DF', O: 'OS', F: 'FV' };
const POS_LONG: Record<Player['pos'], string> = { K: 'Kaleci', D: 'Defans', O: 'Orta saha', F: 'Forvet' };
const TIER_SHORT = ['Mahalle', 'İlçe', 'Amatör Süper', 'Bölgesel', '3. Lig'];
const intCls = (v: number) => (v >= 0.7 ? 'i3' : v >= 0.52 ? 'i2' : v >= 0.38 ? 'i1' : 'i0');
const grade = (p: Player, tier: number) => (p.power >= kulup.tierBase(tier) + 7 ? 'top' : p.power >= kulup.tierBase(tier) - 3 ? 'ok' : 'low');
const surname = (n: string) => n.split(' ').slice(-1)[0];
const kitSt = (c: Club) => ({ c1: c.color, c2: kulup.kitOf(c).c2, pattern: kulup.kitOf(c).pattern });

export function ClubLogo({ c, size }: { c: Club; size: number }) {
  const k = kulup.kitOf(c);
  return <Crest name={c.name} color={c.color} size={size} shape={k.crest} accent={k.c2} symbol={k.symbol === 'harf' ? undefined : k.symbol} />;
}

/** Kulüp merkezi: Kadro · Lig · Transfer · Kulüp */
export function ClubHub({ onClose, start = 'kadro' }: { onClose: () => void; start?: Pane }) {
  const s = useS();
  const c = s.club!;
  const [pane, setPane] = useState<Pane>(start);
  const [player, setPlayer] = useState<string | null>(null);
  // rehber ilk girişte bir kez kendiliğinden açılır (merkez çizildikten sonra, yoksa altında kalır)
  const [guide, setGuide] = useState(false);
  useEffect(() => { if (!c.guide) setGuide(true); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const dispatch = useGame((x) => x.dispatch);
  const tabs: [Pane, string, typeof Shield][] = [['kadro', 'Kadro', LayoutGrid], ['lig', 'Lig', ListOrdered], ['transfer', 'Transfer', ArrowLeftRight], ['kulup', 'Kulüp', Shield]];
  const go = (p: Pane) => { setPane(p); sfx.tick(); };
  return (
    <Overlay onClose={onClose} className="ch" >
      <div className="ch-top" style={{ ['--club' as string]: c.color }}>
        <button className="ch-x" onClick={onClose} aria-label="Kapat"><Ico icon={X} size={18} /></button>
        <ClubLogo c={c} size={42} />
        <div className="ch-name">
          <b>{c.name}</b>
          <small>{kulup.TIERS[c.tier - 1]} · Güç {Math.round(kulup.teamPower(s, c))}</small>
        </div>
        <span className="ch-cash">{money(s.cash)}</span>
      </div>
      <div className="ch-tabs" role="tablist">
        {tabs.map(([k, l, ic]) => (
          <button key={k} role="tab" aria-selected={pane === k} className={pane === k ? 'on' : ''} onClick={() => go(k)}>
            <Ico icon={ic} size={18} />
            <span>{l}</span>
          </button>
        ))}
      </div>
      <div className="ch-body" key={pane}>
        {pane === 'kadro' && <KadroPane onPlayer={setPlayer} />}
        {pane === 'lig' && <LigPane onPlay={onClose} />}
        {pane === 'transfer' && <TransferPane />}
        {pane === 'kulup' && <KulupPane onGuide={() => setGuide(true)} />}
      </div>
      {player && <PlayerSheet id={player} onClose={() => setPlayer(null)} />}
      {c.neg && <NegSheet />}
      {guide && <ClubGuide onClose={() => { setGuide(false); dispatch({ type: 'CLUB_GUIDE_SEEN' }); }} />}
    </Overlay>
  );
}

// ───────────────────────── Kadro ─────────────────────────
function PCard({ p, c, i, at, bench, sel, target, ghost }: { p: Player; c: Club; i: number; at?: Player['pos']; bench?: boolean; sel?: boolean; target?: boolean; ghost?: boolean }) {
  const low = p.mood < 35;
  const why = kulup.unfitReason(p);
  const pos = at ?? p.pos;
  const wrong = pos !== p.pos;
  return (
    <button
      data-k={ghost ? undefined : p.id}
      className={`pc ${grade(p, c.tier)} ${bench ? 'bench' : ''} ${why ? 'inj' : ''} ${wrong ? 'wrong' : ''} ${sel ? 'sel' : ''} ${target ? 'target' : ''} ${ghost ? 'ghost' : ''}`}
      style={{ ['--i' as string]: i }}
      aria-label={`${p.name}, ${POS_LONG[p.pos]}, güç ${kulup.powerAt(p, pos)}${wrong ? `, yabancı mevki: ${POS_LONG[pos]}` : ''}${why ? `, ${why}` : ''}`}
    >
      <span className="pc-top">
        <b className="pc-pow">{kulup.powerAt(p, pos)}</b>
        <small>{POS_SHORT[p.pos]}</small>
        <span className="pc-kit"><Kit st={kitSt(c)} size={30} id={`pk${ghost ? 'g' : ''}${p.id}`} no={p.no} /></span>
      </span>
      <span className="pc-name">{surname(p.name)}</span>
      {wrong && <i className="pc-out">{POS_SHORT[pos]} değil</i>}
      {c.captain === p.id && <i className="pc-c">C</i>}
      {p.injured <= 0 && p.ban ? <i className="pc-ban">{p.ban}</i> : (low || why) && <i className="pc-warn">{why ? '+' : '!'}</i>}
      {p.loanUntil && <i className="pc-loan">K</i>}
    </button>
  );
}

/**
 * Kadroda sürükle-bırak ve dokunma. Kartlar data-k taşır (oyuncu id'si ya da "slot:3").
 * Fare: kıpırdayınca taşır. Dokunmatik: kısa basılı tutunca kart kalkar; öncesinde kaydırma normal çalışır.
 */
function useCardDrag(onTap: (k: string) => void, onDrop: (a: string, b: string) => void) {
  const box = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState<{ k: string; x: number; y: number; over: string | null } | null>(null);
  const cb = useRef({ onTap, onDrop });
  cb.current = { onTap, onDrop };
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    let st: { id: number; k: string; x: number; y: number; on: boolean; touch: boolean } | null = null;
    let hold = 0, raf = 0, px = 0, py = 0;
    const keyAt = (x: number, y: number) => document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-k]')?.dataset.k ?? null;
    const body = () => el.closest<HTMLElement>('.ch-body');
    const show = () => {
      if (!st) return;
      const o = keyAt(px, py);
      setDrag({ k: st.k, x: px, y: py, over: o === st.k ? null : o });
    };
    // kenara gelince liste kayar: yedekten sahaya uzun yol
    const edge = () => {
      if (!st?.on) return;
      const b = body();
      if (b) {
        const r = b.getBoundingClientRect();
        const v = py < r.top + 50 ? -7 : py > r.bottom - 40 ? 7 : 0;
        if (v) { b.scrollTop += v; show(); }
      }
      raf = requestAnimationFrame(edge);
    };
    const lift = () => {
      if (!st || st.on) return;
      st.on = true;
      buzz(12);
      try { el.setPointerCapture(st.id); } catch { /* işaretçi gitmiş olabilir */ }
      show();
      raf = requestAnimationFrame(edge);
    };
    const end = () => { clearTimeout(hold); cancelAnimationFrame(raf); st = null; setDrag(null); };
    const down = (e: PointerEvent) => {
      const k = (e.target as HTMLElement).closest<HTMLElement>('[data-k]')?.dataset.k;
      if (!k || st || e.button > 0) return;
      st = { id: e.pointerId, k, x: e.clientX, y: e.clientY, on: false, touch: e.pointerType !== 'mouse' };
      px = e.clientX; py = e.clientY;
      if (st.touch && !k.startsWith('slot:')) hold = window.setTimeout(lift, 170);
    };
    const move = (e: PointerEvent) => {
      if (!st || e.pointerId !== st.id) return;
      px = e.clientX; py = e.clientY;
      const far = Math.hypot(px - st.x, py - st.y) > 8;
      if (st.on) show();
      else if (far && !st.touch && !st.k.startsWith('slot:')) lift();
      else if (far) end();
    };
    const up = (e: PointerEvent) => {
      if (!st || e.pointerId !== st.id) return;
      const s0 = st;
      const over = s0.on ? keyAt(e.clientX, e.clientY) : null;
      end();
      if (!s0.on) cb.current.onTap(s0.k);
      else if (over && over !== s0.k) cb.current.onDrop(s0.k, over);
    };
    // klavye ile Enter/Boşluk: click, işaretçi olayı olmadan gelir
    const click = (e: MouseEvent) => {
      if (e.detail !== 0) return;
      const k = (e.target as HTMLElement).closest<HTMLElement>('[data-k]')?.dataset.k;
      if (k) cb.current.onTap(k);
    };
    const noScroll = (e: TouchEvent) => { if (st?.on && e.cancelable) e.preventDefault(); };
    const noMenu = (e: Event) => { if ((e.target as HTMLElement).closest('[data-k]')) e.preventDefault(); };
    el.addEventListener('pointerdown', down);
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', end);
    el.addEventListener('click', click);
    el.addEventListener('contextmenu', noMenu);
    el.addEventListener('touchmove', noScroll, { passive: false });
    return () => {
      clearTimeout(hold); cancelAnimationFrame(raf);
      el.removeEventListener('pointerdown', down);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', end);
      el.removeEventListener('click', click);
      el.removeEventListener('contextmenu', noMenu);
      el.removeEventListener('touchmove', noScroll);
    };
  }, []);
  return { box, drag };
}

function RatingBar({ label, v, tone }: { label: string; v: number; tone: string }) {
  const shown = useTween(v, 700, undefined, 0);
  return (
    <div className="rb">
      <small>{label}</small>
      <div><i><b className={tone} style={{ width: `${Math.min(100, shown)}%` }} /></i><em>{Math.round(shown)}</em></div>
    </div>
  );
}

function KadroPane({ onPlayer }: { onPlayer: (id: string) => void }) {
  const s = useS();
  const c = s.club!;
  const dispatch = useGame((x) => x.dispatch);
  const notify = useGame((x) => x.notify);
  const [pick, setPick] = useState(false);
  const [sel, setSel] = useState<string | null>(null);
  const [train, setTrain] = useState(false);
  const f = c.formation ?? '4-4-2';
  const slots = kulup.lineupSlots(c);
  const xi = slots.flatMap((x) => (x.p ? [x.p] : []));
  const xiIds = new Set(xi.map((p) => p.id));
  const r = kulup.lineRatings(c);
  const pow = useTween(Math.round(kulup.teamPower(s, c)), 600, undefined, 0);
  // satırlar: forvet üstte, kaleci altta
  const rows = (['F', 'O', 'D', 'K'] as const).map((pos, ri) => ({ pos, y: [12, 38, 64, 88][ri], xs: slots.filter((x) => x.pos === pos) }));
  const bench = c.players.filter((p) => !xiIds.has(p.id)).sort((a, b) => 'KDOF'.indexOf(a.pos) - 'KDOF'.indexOf(b.pos) || b.power - a.power);
  const tactics = ['savunma', 'dengeli', 'hucum'] as const;
  const TL = { savunma: 'Savunma', dengeli: 'Dengeli', hucum: 'Hücum' };
  const capt = c.players.find((p) => p.id === c.captain);
  const swap = (a: string, b: string) => {
    setSel(null);
    const why = kulup.canSwap(c, a, b);
    if (why) { notify(why); sfx.bad(); return; }
    dispatch({ type: 'CLUB_XI_SWAP', a, b });
    sfx.card(); buzz(15);
  };
  const tap = (k: string) => {
    if (!sel) { if (!k.startsWith('slot:')) { setSel(k); sfx.tick(); } return; }
    if (sel === k) { setSel(null); onPlayer(k); return; } // ikinci dokunuş: oyuncu kartı
    swap(sel, k);
  };
  const { box, drag } = useCardDrag(tap, swap);
  const selP = c.players.find((p) => p.id === sel);
  const held = drag ? c.players.find((p) => p.id === drag.k) : undefined;
  const wrongN = slots.filter((x) => x.p && x.p.pos !== x.pos).length;
  const tgt = (k: string) => (drag ? drag.over === k : !!sel && sel !== k && !kulup.canSwap(c, sel, k));
  const phone = drag ? document.querySelector('.phone') : null;
  let n = 0;
  return (
    <div className={`kd ${drag ? 'dragging' : ''}`} ref={box}>
      <div className="ch-chips">
        <button className={pick ? 'on' : ''} onClick={() => setPick(!pick)}><small>Diziliş</small><b>{f}</b></button>
        <button onClick={() => { dispatch({ type: 'CLUB_TACTIC', tactic: tactics[(tactics.indexOf(c.tactic) + 1) % 3] }); sfx.tick(); }}><small>Taktik</small><b>{TL[c.tactic]}</b></button>
        <button className={capt ? '' : 'gold'} onClick={() => capt ? onPlayer(capt.id) : onPlayer(xi[0]?.id)}><small>Kaptan</small><b>{capt ? surname(capt.name) : 'Seç'}</b></button>
        <button onClick={() => setTrain(true)}><small>Antrenman</small><b>{kulup.trainLeft(s)}/{kulup.trainSlots(s)} hak</b></button>
      </div>
      {pick && (
        <div className="ch-forms">
          {kulup.FORMATION_KEYS.map((k) => (
            <button key={k} className={k === f ? 'on' : ''} onClick={() => { dispatch({ type: 'CLUB_FORMATION', formation: k as Formation }); sfx.tick(); setPick(false); }}>
              <b>{k}</b><small>{kulup.FORMATIONS[k].text}</small>
            </button>
          ))}
        </div>
      )}
      <div className="ch-power">
        <div className="ch-pow"><b>{Math.round(pow)}</b><small>Güç</small></div>
        <RatingBar label="Hücum" v={r.hucum} tone="att" />
        <RatingBar label="Orta saha" v={r.orta} tone="mid" />
        <RatingBar label="Savunma" v={r.savunma} tone="def" />
      </div>
      <div className="ch-pitch" style={{ ['--club' as string]: c.color }}>
        <i className="cp-box top" /><i className="cp-box bot" /><i className="cp-mid" /><i className="cp-circle" />
        {rows.flatMap((row) =>
          row.xs.map((x, i) => (
            <div key={x.i} className={`cp-slot ${held && x.p?.id === held.id ? 'lifted' : ''}`} style={{ left: `${((i + 1) / (row.xs.length + 1)) * 100}%`, top: `${row.y}%` }}>
              {x.p
                ? <PCard key={x.p.id} p={x.p} c={c} at={x.pos} i={n++} sel={sel === x.p.id} target={tgt(x.p.id)} />
                : <button data-k={`slot:${x.i}`} className={`pc empty ${tgt(`slot:${x.i}`) ? 'target' : ''}`}>{POS_SHORT[x.pos]} eksik</button>}
            </div>
          )),
        )}
      </div>
      <div className={`kd-bar ${selP ? 'on' : ''}`}>
        {selP ? (
          <>
            <span><b>{surname(selP.name)}</b><small>Yerine geçecek karta dokun</small></span>
            <Btn kind="sm primary" onClick={() => { setSel(null); onPlayer(selP.id); }}>Oyuncu kartı</Btn>
            <Btn kind="sm ghost" onClick={() => setSel(null)}>Vazgeç</Btn>
          </>
        ) : (
          <>
            <span><b>{c.xi ? 'Elle kadro' : 'Otomatik kadro'}</b><small className={wrongN ? 'warn' : ''}>{wrongN ? `${wrongN} oyuncu yabancı mevkide, gücü düşük` : c.xi ? 'Boşalan yere yedek girer' : 'En güçlü 11 sahada'}</small></span>
            <Btn kind={`sm ${c.xi ? 'primary' : ''}`} disabled={c.xi ? null : 'Zaten otomatik: en güçlü 11 sahada'} onClick={() => { dispatch({ type: 'CLUB_XI_AUTO' }); sfx.ding(); }}><Ico icon={Wand2} size={13} /> Otomatik</Btn>
          </>
        )}
      </div>
      <div className="ch-bench">
        <div className="hub-head"><b>Yedekler</b><small>Kadro {c.players.length}/{kulup.SQUAD_MAX}</small></div>
        <div className="ch-bench-row">
          {bench.map((p, i) => <PCard key={p.id} p={p} c={c} i={i} bench sel={sel === p.id} target={tgt(p.id)} />)}
          {!bench.length && <p className="muted">Yedek yok. Transferden oyuncu al.</p>}
        </div>
        <p className="note">Kartı basılı tutup sürükle ya da iki karta sırayla dokun: yerleri değişir. Aynı karta iki kez dokununca oyuncu kartı açılır: ad, numara, kaptanlık, satış.</p>
      </div>
      {train && <TrainSheet onClose={() => setTrain(false)} onPlayer={onPlayer} />}
      {held && drag && phone && createPortal(
        <div className="kd-ghost" style={{ left: drag.x - phone.getBoundingClientRect().left, top: drag.y - phone.getBoundingClientRect().top }}><PCard p={held} c={c} i={0} ghost /></div>,
        phone,
      )}
    </div>
  );
}

/** Güç → potansiyel çubuğu */
function PotBar({ p }: { p: Player }) {
  const pot = kulup.potOf(p);
  return (
    <div className="pot">
      <small>Potansiyel</small>
      <i><u style={{ width: `${pot}%` }} /><b style={{ width: `${p.power}%` }} /></i>
      <em>{p.power}{pot > p.power ? <span> → {pot}</span> : <span> tavanda</span>}</em>
    </div>
  );
}

function TrainBtn({ p, small }: { p: Player; small?: boolean }) {
  const s = useS();
  const dispatch = useGame((x) => x.dispatch);
  return (
    <Btn kind={small ? 'sm' : 'sm primary'} disabled={kulup.canTrain(s, p.id)} onClick={() => { dispatch({ type: 'CLUB_TRAIN', id: p.id }); sfx.card(); }}>
      <Ico icon={Dumbbell} size={13} /> {small ? '' : 'Antrenman · '}{money(kulup.trainCost(p))}
    </Btn>
  );
}

/** Antrenman listesi: önü en açık oyuncular üstte */
function TrainSheet({ onClose, onPlayer }: { onClose: () => void; onPlayer: (id: string) => void }) {
  const s = useS();
  const c = s.club!;
  const list = c.players.filter((p) => !p.loanUntil && kulup.potOf(p) > p.power).sort((a, b) => kulup.potOf(b) - b.power - (kulup.potOf(a) - a.power) || b.power - a.power);
  const left = kulup.trainLeft(s), all = kulup.trainSlots(s);
  return (
    <Overlay onClose={onClose} className="tn">
      <div className="hub-head"><div><small>Antrenman</small><b>Bugünkü hak {left}/{all}</b></div><span className="tn-dots">{Array.from({ length: all }, (_, i) => <i key={i} className={i < left ? 'on' : ''} />)}</span></div>
      <p className="note">Her çalışma gücü potansiyele doğru artırır; genç daha hızlı öğrenir. Güç artınca maaş da biraz artar.{tesis.lv(s, 'fizyo') > 0 ? '' : ' Fizyoterapi odası kurarsan günde bir hak daha gelir.'}</p>
      <div className="tn-list">
        {list.map((p) => (
          <div key={p.id} className="tn-row">
            <button className="tn-who" onClick={() => onPlayer(p.id)}>
              <span><i className={`pos pos-${p.pos}`}>{POS_SHORT[p.pos]}</i> <b>{p.name}</b> <small>{p.age} yaş</small></span>
              <PotBar p={p} />
            </button>
            <TrainBtn p={p} small />
          </div>
        ))}
        {!list.length && <p className="muted">Kadrodaki herkes potansiyeline ulaştı. Transferden önü açık bir genç al.</p>}
      </div>
    </Overlay>
  );
}

function PlayerSheet({ id, onClose }: { id: string; onClose: () => void }) {
  const s = useS();
  const c = s.club!;
  const p = c.players.find((x) => x.id === id);
  const dispatch = useGame((x) => x.dispatch);
  const ask = useGame((x) => x.confirm);
  const [name, setName] = useState(p?.name ?? '');
  const [no, setNo] = useState(String(p?.no ?? ''));
  if (!p) return null;
  const slot = kulup.lineupSlots(c).find((x) => x.p?.id === p.id);
  const xi = !!slot;
  const saveName = () => { if (name.trim() !== p.name) dispatch({ type: 'PLAYER_EDIT', id: p.id, name }); };
  const saveNo = () => { const v = parseInt(no, 10); if (v >= 1 && v <= 99 && v !== p.no) { dispatch({ type: 'PLAYER_EDIT', id: p.id, no: v }); sfx.tick(); } };
  return (
    <Overlay onClose={onClose} className="ps">
      <div className="ps-hero" style={{ ['--club' as string]: c.color }}>
        <div className="ps-kit"><Kit st={kitSt(c)} size={92} id={`ps${p.id}`} no={p.no} /></div>
        <div className="ps-info">
          <span className={`ps-pow ${grade(p, c.tier)}`}>{p.power}</span>
          <b>{p.name}</b>
          <small>{POS_LONG[p.pos]} · {p.age} yaş · {money(p.wage)}/gün</small>
          <div className="chips">
            <span className={`chip ${xi ? 'good' : ''}`}>{p.injured > 0 ? `Sakat ${p.injured} gün` : p.ban ? `Cezalı ${p.ban} maç` : xi ? 'İlk 11' : 'Yedek'}</span>
            {slot && slot.pos !== p.pos && <span className="chip warn">{POS_LONG[slot.pos]} oynuyor: güç {kulup.powerAt(p, slot.pos)}</span>}
            {!!p.yellow && <span className={`chip ${p.yellow >= kulup.YELLOW_BAN - 1 ? 'warn' : ''}`}><i className="yc" />{p.yellow}/{kulup.YELLOW_BAN} sarı</span>}
            {c.captain === p.id && <span className="chip gold">Kaptan</span>}
            {p.loanUntil && <span className="chip info">Kiralık · {Math.max(0, p.loanUntil - s.day)} gün</span>}
            {p.listed && <span className="chip warn">Transfer listesinde</span>}
          </div>
        </div>
      </div>
      <div className="ps-mood"><small>Moral</small><i><b style={{ width: `${p.mood}%` }} className={p.mood < 35 ? 'bad' : p.mood < 60 ? 'warn' : ''} /></i><em>{Math.round(p.mood)}</em></div>
      <PotBar p={p} />
      <div className="ps-edit">
        <label className="field"><span><Ico icon={Pencil} size={12} /> Ad</span><input value={name} maxLength={22} onChange={(e) => setName(e.target.value)} onBlur={saveName} onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()} /></label>
        <label className="field no"><span>No</span><input inputMode="numeric" value={no} maxLength={2} onChange={(e) => setNo(e.target.value.replace(/\D/g, ''))} onBlur={saveNo} onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()} /></label>
      </div>
      <div className="ps-acts">
        {!p.loanUntil && kulup.potOf(p) > p.power && <TrainBtn p={p} />}
        <Btn kind="sm" disabled={c.captain === p.id ? 'Zaten kaptan' : p.loanUntil ? 'Kiralık oyuncu' : null} onClick={() => { dispatch({ type: 'CLUB_CAPTAIN', id: p.id }); sfx.ding(); }}><Ico icon={Crown} size={13} /> Kaptan yap</Btn>
        {!p.loanUntil && <Btn kind="sm ghost" onClick={() => dispatch({ type: 'CLUB_LIST', id: p.id })}>{p.listed ? 'Listeden çek' : 'Transfer listesine koy'}</Btn>}
        {!p.loanUntil && (
          <Btn kind="sm ghost" disabled={kulup.canSell(s, p.id)} onClick={() => ask({ title: `${p.name} satılsın mı?`, text: `${POS_LONG[p.pos]}, güç ${p.power}. Bonservis olarak ${money(kulup.sellFee(s, p))} kasaya girer. Listeye koyarsan birkaç gün içinde daha iyi teklif gelebilir.`, ok: `Sat · ${money(kulup.sellFee(s, p))}`, danger: true, onOk: () => { dispatch({ type: 'CLUB_SELL', id: p.id }); onClose(); } })}>
            Hemen sat · {money(kulup.sellFee(s, p))}
          </Btn>
        )}
      </div>
      <p className="note">Kaptan ilk 11'de oynarsa takıma +{kulup.CAPTAIN_BONUS} güç verir. Yeni alınan oyuncu ilk {kulup.FRESH_DAYS} gün ödediğinden pahalıya satılamaz.</p>
    </Overlay>
  );
}

// ───────────────────────── Lig ─────────────────────────
/** Hazırlık maçı: rakip gücünü seç, hemen oyna. Ek hak gelirse sayaçta görünür. */
function FriendlyCard({ onPlay }: { onPlay: () => void }) {
  const s = useS();
  const dispatch = useGame((x) => x.dispatch);
  const [open, setOpen] = useState(false);
  const r = kulup.friendlyRights(s), n = r.free + r.extra;
  const why = kulup.canFriendly(s);
  return (
    <div className={`fr ${open ? 'open' : ''}`}>
      <button className="fr-h" onClick={() => setOpen(!open)} aria-expanded={open}>
        <Ico icon={Swords} size={18} />
        <span><b>Hazırlık maçı</b><small>{n > 0 ? why ?? 'Puan yok; gelişim, moral ve bilet var' : `Yeni hak ${r.resetIn} gün sonra`}</small></span>
        <em className={n > 0 ? 'on' : ''}>{n > 0 ? `${n} hak` : 'Kullanıldı'}</em>
      </button>
      {open && (
        <div className="fr-b">
          {(Object.keys(kulup.FRIENDLY) as kulup.FriendlyLevel[]).map((k) => (
            <div key={k} className="fr-row">
              <span><b>{kulup.FRIENDLY[k].label}</b><small>{kulup.FRIENDLY[k].text}</small></span>
              <Btn kind="sm primary" disabled={why} onClick={() => { dispatch({ type: 'CLUB_FRIENDLY', level: k }); onPlay(); }}>Oyna</Btn>
            </div>
          ))}
          <p className="note">Haftada bir bedava. Kart cezası ve sarı sayımı yok ama sakatlık olabilir. Gençler daha çok gelişir.</p>
        </div>
      )}
    </div>
  );
}

/** Kodla meydan okuma: kendi kodunu paylaş, arkadaşının kodunu yapıştırıp dostluk maçına çık */
function DuelCard({ onPlay }: { onPlay: () => void }) {
  const s = useS();
  const c = s.club!;
  const { dispatch, notify } = useGame();
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState('');
  const mine = meydan.myDuelCode(s)!;
  const r = code.trim() ? meydan.decodeDuel(code) : null;
  const why = r?.ok ? meydan.canDuel(s, r.team) : meydan.canDuel(s);
  const invite = `Esnaf oyununda ${c.name} sana meydan okuyor! Kulüp > Lig > Meydan okuma'ya bu kodu yapıştır: ${mine}`;
  const paste = async () => {
    try { const t = await navigator.clipboard.readText(); if (t) setCode(t); } catch { notify('Panoya erişilemedi: kodu kutuya yapıştır'); }
  };
  const t = r?.ok ? r.team : null;
  return (
    <div className={`fr duel ${open ? 'open' : ''}`}>
      <button className="fr-h" onClick={() => setOpen(!open)} aria-expanded={open}>
        <Ico icon={Handshake} size={18} />
        <span><b>Meydan okuma</b><small>Arkadaşınla kodla dostluk maçı · internet gerekmez</small></span>
        <em className="on">Puan yok</em>
      </button>
      {open && (
        <div className="fr-b">
          <small className="duel-l">Senin kodun · kadro gücü {Math.round(kulup.teamPower(s, c))}</small>
          <code className="duel-code" onClick={() => void copyText(mine).then((ok) => ok && notify('Kod kopyalandı', 'good'))}>{mine}</code>
          <div className="duel-btns">
            <Btn kind="sm primary" onClick={() => void shareText(invite, notify, 'Davet panoya kopyalandı')}><Ico icon={Share2} size={14} /> Kodu paylaş</Btn>
            <Btn kind="sm" onClick={() => void copyText(mine).then((ok) => notify(ok ? 'Kod kopyalandı' : 'Kopyalanamadı', ok ? 'good' : 'warn'))}><Ico icon={Copy} size={14} /> Kopyala</Btn>
          </div>
          <small className="duel-l">Arkadaşının kodu</small>
          <textarea className="duel-in" rows={2} value={code} placeholder="ESN1.… kodunu buraya yapıştır" onChange={(e) => setCode(e.target.value)} spellCheck={false} autoCapitalize="off" autoCorrect="off" />
          {!code.trim() && <Btn kind="sm" onClick={() => void paste()}>Panodan yapıştır</Btn>}
          {r && !r.ok && <p className="duel-err">{r.error}</p>}
          {t && (
            <div className="duel-vs">
              <Crest name={t.name} color={t.color} accent={t.c2} shape={t.crest} symbol={t.symbol !== 'harf' ? t.symbol : undefined} size={40} />
              <span>
                <b>{t.name}</b>
                <small>{kulup.TIERS[t.tier - 1]} · güç {t.pow} (sen {Math.round(kulup.teamPower(s, c))})</small>
                {t.res && <small className="duel-res">Rövanş: {t.res.gf}-{t.res.ga} {t.res.opp === c.name ? 'bize karşı' : `· ${t.res.opp}`}</small>}
              </span>
              <Btn kind="sm primary" disabled={why} onClick={() => { dispatch({ type: 'CLUB_DUEL', code }); setCode(''); onPlay(); }}>Maça çık</Btn>
            </div>
          )}
          <p className="note">Puan, para, sakatlık ve kart cezası yok. Kazanırsan oyuncuların morali biraz artar, mahallede +1 güven. Günde bir maç, 09:00-18:00.</p>
        </div>
      )}
    </div>
  );
}

/** Hafta sonu kupası: kura ve tur ağacı */
function CupCard() {
  const s = useS();
  const c = s.club!, k = c.cup;
  const [open, setOpen] = useState(true);
  if (!k) {
    return (
      <div className="cup off">
        <Ico icon={Trophy} size={18} />
        <span><b>Hafta sonu kupası</b><small>Kura ligin {kulup.CUP_DRAW_WEEK}. haftasından sonra çekilir. 8 takım, cumartesi 15:00, tek maç.</small></span>
      </div>
    );
  }
  const opp = kulup.nextCupOpp(k);
  const day = k.days[k.round];
  const when = day === s.day ? 'Bugün' : day === s.day + 1 ? 'Yarın' : `${day}. gün (Cmt)`;
  const status = k.round >= 3
    ? (k.teams.find((t) => t.me)?.name === k.champ ? 'Şampiyonsun!' : `Şampiyon: ${k.champ}`)
    : k.out ? `Elendin · ${kulup.CUP_ROUNDS[k.round]}: ${when}` : `${kulup.CUP_ROUNDS[k.round]}: ${when} 15:00 · ${opp?.name ?? '?'}`;
  const nm = (i: number) => (k.teams[i].me ? c.name : k.teams[i].name);
  const cols = [0, 1, 2].map((r) => {
    const pairs = kulup.pairsOf(k, r);
    const slots = pairs.length ? pairs : Array.from({ length: 4 >> r }, () => [-1, -1] as [number, number]);
    return slots.map(([a, b], j) => {
      const res = k.res[r]?.[j];
      const row = (i: number, g?: number, p?: number) => (
        <div className={`ct-row ${i >= 0 && k.teams[i].me ? 'me' : ''} ${res && res.w === i ? 'w' : res ? 'l' : ''}`}>
          <span>{i < 0 ? '—' : nm(i)}</span>
          {res && <b>{g}{p !== undefined && <sup>{p}</sup>}</b>}
        </div>
      );
      return <div key={j} className="ct-tie">{row(a, res?.ag, res?.pa)}{row(b, res?.bg, res?.pb)}</div>;
    });
  });
  return (
    <div className={`cup ${open ? 'open' : ''}`}>
      <button className="cup-h" onClick={() => setOpen(!open)} aria-expanded={open}>
        <Ico icon={Trophy} size={18} />
        <span><b>Hafta sonu kupası</b><small>{status}</small></span>
        <em className={k.round < 3 && !k.out ? 'on' : ''}>{k.round >= 3 ? 'Bitti' : k.out ? 'Elendi' : 'Sürüyor'}</em>
      </button>
      {open && (
        <>
          <div className="cup-tree" role="table" aria-label="Kupa tur ağacı">
            {cols.map((col, r) => (
              <div key={r} className={`ct-col r${r} ${r === k.round ? 'now' : ''}`}>
                <small>{kulup.CUP_ROUNDS[r]}</small>
                <div className="ct-ties">{col}</div>
              </div>
            ))}
          </div>
          <p className="note">Tarafsız saha, tek maç. Berabere biterse seri penaltı. Tur primi {kulup.CUP_PRIZE.map((x) => money(x * c.tier)).join(' / ')}; final güven getirir, kupa birkaç gün sahaya müşteri çeker. Kupa kartları lige taşınmaz.</p>
        </>
      )}
    </div>
  );
}

/** Galibiyetin parası: prim, seri ve maç havası tek satırda */
function PrimRow() {
  const s = useS();
  const c = s.club!;
  const { amount, firm } = kulup.winBonus(s, c);
  const st = (c.streak ?? 0) % kulup.STREAK_EVERY, hype = Math.round((c.hype ?? 0) * 100);
  return (
    <div className="prim-row" aria-label="Galibiyet primi ve seri">
      <span><small>Galibiyet primi</small><b>{money(amount)}</b><em>{firm ?? 'mahalle esnafı'}</em></span>
      <span><small>Seri</small><b className="prim-dots">{Array.from({ length: kulup.STREAK_EVERY }, (_, i) => <i key={i} className={i < st ? 'on' : ''} />)}</b><em>{kulup.STREAK_EVERY - st} galibiyette seri primi</em></span>
      <span><small>Maç havası</small><b>{hype ? `+%${hype}` : '—'}</b><em>iç saha seyircisi</em></span>
    </div>
  );
}

function LigPane({ onPlay }: { onPlay: () => void }) {
  const s = useS();
  const c = s.club!;
  const weeks = kulup.weeksOf(c), form = kulup.form(c);
  const next = c.tier < kulup.TIERS.length ? kulup.TIERS[c.tier] : null;
  return (
    <>
      <VsCard s={s} c={c} />
      <PrimRow />
      <FriendlyCard onPlay={onPlay} />
      <DuelCard onPlay={onPlay} />
      <CupCard />
      <div className="ch-tiers">
        {kulup.TIERS.map((t, i) => <span key={t} className={i + 1 === c.tier ? 'on' : i + 1 < c.tier ? 'done' : ''}>{TIER_SHORT[i]}</span>)}
      </div>
      <div className="lg-week">
        <span><b>{Math.min(weeks, c.week)}. hafta</b><small>{weeks > kulup.HALF_WEEKS ? `${c.week > kulup.HALF_WEEKS ? 'İkinci' : 'İlk'} devre · ${weeks} hafta` : `${weeks} haftalık sezon`}</small></span>
        <i><b style={{ width: `${Math.min(100, ((c.week - 1) / weeks) * 100)}%` }} />{weeks > kulup.HALF_WEEKS && <u />}</i>
        <span className="lg-form" aria-label="Son maçlar">{form.length ? form.map((r, i) => <em key={i} className={r}>{r}</em>) : <small>Henüz maç yok</small>}</span>
      </div>
      <table className="league ch-table">
        <thead><tr><th>#</th><th>Takım</th><th>Güç</th><th>O</th><th>AV</th><th>P</th></tr></thead>
        <tbody>
          {kulup.sortedTable(c).map((t, i) => (
            <tr key={t.name} className={`${t.me ? 'me' : ''} ${i < 2 ? 'up' : ''} ${i === 1 ? 'cut' : ''}`} style={{ ['--i' as string]: i }}>
              <td>{i + 1}</td>
              <td><span className="tm">{t.me ? <ClubLogo c={c} size={18} /> : <Crest name={t.name} size={18} />}{t.name}{t.me && <em className="me-tag">SEN</em>}</span></td>
              <td>{Math.round(t.me ? kulup.teamPower(s, c) : t.power)}</td>
              <td>{t.played}</td>
              <td>{t.gf - t.ga > 0 ? '+' : ''}{t.gf - t.ga}</td>
              <td><b>{t.pts}</b></td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="legend"><i /> {next ? `İlk iki takım bir üst lige çıkar: ${next}` : 'İlk iki takım kupayı kaldırır'}</p>
      {c.lastResult && (
        <div className={`last-match ${c.lastResult.gf > c.lastResult.ga ? 'good' : c.lastResult.gf < c.lastResult.ga ? 'bad' : ''}`}>
          <small>Son maç</small>
          <b>{c.name} {c.lastResult.gf} – {c.lastResult.ga} {c.lastResult.opp}</b>
          {c.lastResult.goals.length > 0 && <span>Goller: {c.lastResult.goals.join(', ')}</span>}
        </div>
      )}
    </>
  );
}

// ───────────────────────── Transfer ─────────────────────────
type PosFilter = 'hepsi' | Player['pos'];
function TransferPane() {
  const s = useS();
  const c = s.club!;
  const dispatch = useGame((x) => x.dispatch);
  const [f, setF] = useState<PosFilter>('hepsi');
  const [onlyUp, setOnlyUp] = useState(false);
  const [sel, setSel] = useState<string | null>(null);
  const full = c.players.length >= kulup.SQUAD_MAX;
  const inDays = kulup.marketRefreshIn(s, c);
  const list = c.market
    .filter((p) => f === 'hepsi' || p.pos === f)
    .filter((p) => !onlyUp || transfer.upgradeFor(c, p) > 0)
    .sort((a, b) => transfer.upgradeFor(c, b) - transfer.upgradeFor(c, a) || b.power - a.power);
  return (
    <>
      <div className="tr-head">
        <div>
          <b><Ico icon={Search} size={14} /> {inDays === 0 ? 'Yeni oyuncular yarın' : `Yeni oyuncular ${inDays} gün sonra`}</b>
          <small>Kadro {c.players.length}/{kulup.SQUAD_MAX} · maaşlar {money(c.players.reduce((a, p) => a + p.wage, 0))}/gün</small>
        </div>
        <Btn kind="sm" disabled={s.cash < kulup.scoutCost(c) ? 'Kasada yok' : null} onClick={() => { dispatch({ type: 'TRF_SCOUT' }); sfx.card(); }}>Gözlemci · {money(kulup.scoutCost(c))}</Btn>
      </div>
      {full && <p className="tr-warn">Kadro dolu. Yer açmak için Kadro'dan bir oyuncuyu sat ya da listeye koy.</p>}
      <div className="tr-filter">
        {(['hepsi', 'K', 'D', 'O', 'F'] as PosFilter[]).map((k) => (
          <button key={k} className={f === k ? 'on' : ''} onClick={() => setF(k)}>{k === 'hepsi' ? 'Tümü' : POS_SHORT[k as Player['pos']]}</button>
        ))}
        <button className={`up ${onlyUp ? 'on' : ''}`} onClick={() => setOnlyUp(!onlyUp)}><Ico icon={Sparkles} size={12} /> İlk 11</button>
      </div>
      <div className="tr-list">
        {list.map((p, i) => {
          const up = transfer.upgradeFor(c, p);
          const it = transfer.interest(s, c, p);
          return (
            <button key={p.id} className={`tr-card ${p.loanFee ? 'loan' : ''} ${up > 0 ? 'up' : ''}`} style={{ ['--i' as string]: i }} onClick={() => setSel(p.id)}>
              {p.loanFee ? <em className="tr-tag loan">KİRALIK</em> : grade(p, c.tier) === 'top' ? <em className="tr-tag star">YILDIZ</em> : null}
              <span className={`tr-pow ${grade(p, c.tier)}`}>{p.power}</span>
              <span className="tr-mid">
                <b>{p.name}</b>
                <span className="tr-meta"><i className={`pos pos-${p.pos}`}>{POS_SHORT[p.pos]}</i> {p.age} yaş · <span className={`int ${intCls(it)}`}>{transfer.interestLabel(it)}</span></span>
                {up > 0 && <small className="good">↑ İlk 11'i güçlendirir · +{up}</small>}
                {!p.loanFee && kulup.potOf(p) > p.power && <small className={`pt ${kulup.potOf(p) - p.power >= 8 ? 'hi' : ''}`}>Potansiyel {kulup.potOf(p)}</small>}
              </span>
              <span className="tr-fee">{money(p.loanFee ?? kulup.transferFee(p))}{p.loanFee ? <small>{kulup.LOAN_DAYS} gün</small> : null}</span>
            </button>
          );
        })}
        {!list.length && <p className="muted">Bu filtrede oyuncu yok.</p>}
      </div>
      {sel && <TransferSheet id={sel} onClose={() => setSel(null)} />}
    </>
  );
}

function TransferSheet({ id, onClose }: { id: string; onClose: () => void }) {
  const s = useS();
  const c = s.club!;
  const dispatch = useGame((x) => x.dispatch);
  const p = c.market.find((x) => x.id === id);
  useEffect(() => { if (!p) onClose(); }, [p, onClose]);
  if (!p) return null;
  const fee = p.loanFee ?? kulup.transferFee(p);
  const up = transfer.upgradeFor(c, p);
  const rival = transfer.rivalFor(c, p);
  const it = transfer.interest(s, c, p);
  const why = kulup.canBuy(s, p.id);
  return (
    <Overlay onClose={onClose} className="ps">
      <div className="ps-hero" style={{ ['--club' as string]: c.color }}>
        <div className="ps-kit"><Kit st={{ c1: '#6b7570', c2: '#3a423e', pattern: 'duz' }} size={86} id={`tk${p.id}`} /></div>
        <div className="ps-info">
          <span className={`ps-pow ${grade(p, c.tier)}`}>{p.power}</span>
          <b>{p.name}</b>
          <small>{POS_LONG[p.pos]} · {p.age} yaş · maaş {money(p.wage)}/gün</small>
          <div className="chips">
            <span className="chip">{p.loanFee ? `Kiralık · ${kulup.LOAN_DAYS} gün` : `Piyasa ${money(fee)}`}</span>
            <span className={`chip ${it >= 0.52 ? 'good' : it < 0.38 ? 'bad' : ''}`}>{transfer.interestLabel(it)}</span>
          </div>
        </div>
      </div>
      <PotBar p={p} />
      {rival?.p && (
        <div className="cmp">
          <div><small>{p.name.split(' ')[0]}</small><i><b style={{ width: `${p.power}%` }} /></i><em>{p.power}</em></div>
          <div><small>{surname(rival.p.name)} (şimdiki)</small><i><b className="old" style={{ width: `${kulup.powerAt(rival.p, rival.pos)}%` }} /></i><em>{kulup.powerAt(rival.p, rival.pos)}</em></div>
          <p className={up > 0 ? 'good' : 'muted'}>{up > 0 ? `İlk 11'e girer, mevkiye +${up} güç.` : 'Şimdilik yedek kalır; derinlik için.'}</p>
        </div>
      )}
      <p className="note">{p.loanFee ? `Üst ligden ${kulup.LOAN_DAYS} günlüğüne gelir, maaşı senden. Kiralıkta pazarlık olmaz.` : 'Pazarlık masasında menajerle tur tur konuşursun. İlgisi yüksek oyuncu daha sabırlı ve ucuzdur; çok düşük teklif onu masadan kaldırır.'}</p>
      <div className="ps-acts">
        {!p.loanFee && <Btn kind="primary" disabled={transfer.canStart(s, p.id)} onClick={() => { dispatch({ type: 'TRF_NEG_START', id: p.id }); sfx.card(); onClose(); }}><Ico icon={HandCoins} size={15} /> Pazarlık masası</Btn>}
        <Btn kind={p.loanFee ? 'primary' : 'ghost'} disabled={why} onClick={() => { dispatch({ type: 'CLUB_BUY', id: p.id, haggle: false }); sfx.coin(); onClose(); }}>{p.loanFee ? 'Kirala' : 'Hemen al'} · {money(fee)}</Btn>
      </div>
    </Overlay>
  );
}

function NegSheet() {
  const s = useS();
  const c = s.club!;
  const n = c.neg!;
  const dispatch = useGame((x) => x.dispatch);
  const p = transfer.negPlayer(s) ?? c.players.find((x) => x.id === n.id);
  const fee = p ? kulup.transferFee(p) : n.ask;
  const lo = Math.max(500, Math.round((fee * 0.5) / 500) * 500);
  const [amt, setAmt] = useState(() => Math.round((fee * 0.85) / 500) * 500);
  const chat = useRef<HTMLDivElement>(null);
  const prevDone = useRef(n.done);
  useEffect(() => { chat.current?.scrollTo({ top: chat.current.scrollHeight, behavior: 'smooth' }); }, [n.lines.length]);
  useEffect(() => {
    if (n.done && !prevDone.current) n.done === 'imza' ? sfx.win() : sfx.bad();
    prevDone.current = n.done;
  }, [n.done]);
  useEffect(() => { if (amt > n.ask) setAmt(n.ask); }, [n.ask, amt]);
  const ask = useTween(n.ask, 500);
  const close = () => dispatch({ type: 'TRF_NEG_LEAVE' });
  const it = p ? transfer.interest(s, c, p) : 0.5;
  const set = (v: number) => setAmt(Math.max(lo, Math.min(n.ask, Math.round(v / 500) * 500)));
  return (
    <Overlay onClose={close} className="neg">
      <div className="neg-top">
        <div className="neg-who me"><ClubLogo c={c} size={40} /><small>Sen</small></div>
        <div className="neg-vs">
          <b>{p?.name ?? 'Oyuncu'}</b>
          <small>{p ? `${POS_LONG[p.pos]} · güç ${p.power} · piyasa ${money(fee)}` : ''}</small>
          <div className="neg-pat" aria-label="Menajerin sabrı">{Array.from({ length: n.maxPatience + (n.gifted ? 1 : 0) }, (_, i) => <i key={i} className={i < n.patience ? 'on' : ''} />)}</div>
        </div>
        <div className="neg-who"><span className="neg-agent"><Ico icon={UserRound} size={24} /></span><small>Menajer</small></div>
      </div>
      <div className="neg-chat" ref={chat}>
        {n.lines.map((l, i) => (
          <div key={i} className={`nb ${l.me ? 'me' : ''}`}>{l.text}</div>
        ))}
      </div>
      {n.done === 'imza' ? (
        <div className="neg-end ok">
          <div className="stamp">İMZA!</div>
          <p>{p?.name} {money(n.paid ?? 0)} bonservisle kadroda.{(n.paid ?? 0) < fee ? ` Piyasadan ${money(fee - (n.paid ?? 0))} ucuz.` : ''}</p>
          <Btn kind="primary big" onClick={close}><Ico icon={BadgeCheck} size={16} /> Hayırlı olsun</Btn>
        </div>
      ) : n.done === 'kacti' ? (
        <div className="neg-end bad">
          <div className="stamp bad">MASADAN KALKTI</div>
          <p>Oyuncu başka kulübe gitti. Bir dahakine daha yumuşak başla.</p>
          <Btn kind="big" onClick={close}>Kapat</Btn>
        </div>
      ) : (
        <div className="neg-ctl">
          <div className="neg-ask"><small>Menajer istiyor</small><b>{money(Math.round(ask / 500) * 500)}</b><span className={`int ${intCls(it)}`}>{transfer.interestLabel(it)}</span></div>
          <div className="neg-amt"><small>Senin teklifin</small><b>{money(amt)}</b></div>
          <input type="range" min={lo} max={n.ask} step={500} value={amt} onChange={(e) => set(+e.target.value)} />
          <div className="neg-quick">
            <button onClick={() => set(fee * 0.7)}>%70</button>
            <button onClick={() => set(fee * 0.85)}>%85</button>
            <button onClick={() => set(fee)}>Piyasa</button>
            <button onClick={() => set((amt + n.ask) / 2)}>Ortası</button>
          </div>
          <div className="neg-koz">
            <Btn kind="sm ghost" disabled={transfer.canPromise(s)} onClick={() => { dispatch({ type: 'TRF_NEG_PROMISE' }); sfx.tick(); }}><Ico icon={Trophy} size={12} /> İlk 11 sözü</Btn>
            <Btn kind="sm ghost" disabled={transfer.canGift(s)} onClick={() => { dispatch({ type: 'TRF_NEG_GIFT' }); sfx.coin(); }}><Ico icon={Gift} size={12} /> Baklava · {money(transfer.GIFT_COST)}</Btn>
          </div>
          <div className="neg-go">
            <Btn kind="primary" disabled={transfer.canOffer(s, amt)} onClick={() => { dispatch({ type: 'TRF_NEG_OFFER', amount: amt }); sfx.card(); }}><Ico icon={HandCoins} size={15} /> Teklif ver</Btn>
            <Btn kind="sm" disabled={s.cash < n.ask ? 'Kasada yok' : null} onClick={() => { dispatch({ type: 'TRF_NEG_ACCEPT' }); }}>Kabul · {money(n.ask)}</Btn>
          </div>
          <Btn kind="ghost" onClick={close}>Masadan kalk</Btn>
        </div>
      )}
    </Overlay>
  );
}

// ───────────────────────── Kulüp (kimlik) ─────────────────────────
const PATTERNS: [KitPattern, string][] = [['duz', 'Düz'], ['dikey', 'Çubuklu'], ['kusak', 'Kuşak'], ['yarim', 'Yarım'], ['capraz', 'Çapraz'], ['omuz', 'Omuzlu'], ['damali', 'Damalı'], ['yildiz', 'Yıldız']];
const SHAPES: [ClubKit['crest'], string][] = [['kalkan', 'Kalkan'], ['yuvarlak', 'Yuvarlak'], ['eski', 'Eski usul']];
const SYMBOLS: [CrestSymbol, string][] = [['harf', 'Baş harf'], ['yildiz', 'Yıldız'], ['simsek', 'Şimşek'], ['top', 'Top'], ['tac', 'Taç'], ['dalga', 'Dalga'], ['kartal', 'Kartal']];

function KulupPane({ onGuide }: { onGuide: () => void }) {
  const s = useS();
  const c = s.club!;
  const dispatch = useGame((x) => x.dispatch);
  const k = kulup.kitOf(c);
  const [name, setName] = useState(c.name);
  const tab = kulup.sortedTable(c);
  const pos = tab.findIndex((t) => t.me) + 1;
  const age = c.players.length ? Math.round(c.players.reduce((a, p) => a + p.age, 0) / c.players.length) : 0;
  const wages = c.players.reduce((a, p) => a + p.wage, 0);
  const setKit = (kit: Partial<ClubKit>) => { dispatch({ type: 'CLUB_KIT', kit }); sfx.tick(); };
  const crestOf = (patch: Partial<ClubKit>) => {
    const kk = { ...k, ...patch };
    return <Crest name={c.name} color={c.color} size={34} shape={kk.crest} accent={kk.c2} symbol={kk.symbol === 'harf' ? undefined : kk.symbol} />;
  };
  const capt = useMemo(() => c.players.find((p) => p.id === c.captain), [c.players, c.captain]);
  return (
    <>
      <div className="kh-hero" style={{ ['--club' as string]: c.color, ['--club2' as string]: k.c2 }}>
        <div className="kh-lights" aria-hidden><i /><i /><i /><i /></div>
        <div className="kh-art">
          <span className="kh-crest"><ClubLogo c={c} size={86} /></span>
          <span className="kh-kit"><Kit st={kitSt(c)} size={96} id="khkit" no={c.players.find((p) => p.id === c.captain)?.no ?? 10} /></span>
        </div>
        <h2>{c.name}</h2>
        <small>{kulup.TIERS[c.tier - 1]} · {pos}. sıra{capt ? ` · kaptan ${surname(capt.name)}` : ''}</small>
        <div className="kh-stats">
          <div><b>{Math.round(kulup.teamPower(s, c))}</b><small>Güç</small></div>
          <div><b>{c.players.length}</b><small>Oyuncu</small></div>
          <div><b>{age}</b><small>Yaş ort.</small></div>
        </div>
      </div>
      <TierLadder tier={c.tier} />
      <Btn onClick={onGuide}><Ico icon={BookOpen} size={15} /> Nasıl oynanır? Dayı anlatsın</Btn>

      <section className="kh-sec">
        <h4 className="mini-h"><Ico icon={Pencil} size={13} /> Kulüp adı</h4>
        <div className="kh-name">
          <input value={name} maxLength={24} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()} onBlur={() => { if (name.trim().length >= 2 && name.trim() !== c.name) { dispatch({ type: 'CLUB_RENAME', name }); sfx.ding(); } else setName(c.name); }} />
        </div>
        <h4 className="mini-h">Ana renk</h4>
        <div className="colors">{kulup.KIT_COLORS.map((col) => <button key={col} aria-label={col} className={col === c.color ? 'on' : ''} style={{ background: col }} onClick={() => { dispatch({ type: 'CLUB_COLOR', color: col }); sfx.tick(); }} />)}</div>
        <h4 className="mini-h">İkinci renk</h4>
        <div className="colors">{kulup.KIT_COLORS.map((col) => <button key={col} aria-label={col} className={col === k.c2 ? 'on' : ''} style={{ background: col }} onClick={() => setKit({ c2: col })} />)}</div>
        <h4 className="mini-h">Forma deseni</h4>
        <div className="kh-opts">
          {PATTERNS.map(([v, l]) => (
            <button key={v} className={k.pattern === v ? 'on' : ''} onClick={() => setKit({ pattern: v })}>
              <Kit st={{ c1: c.color, c2: k.c2, pattern: v }} size={40} id={`kp-${v}`} />
              <small>{l}</small>
            </button>
          ))}
        </div>
        <h4 className="mini-h">Arma</h4>
        <div className="kh-opts">
          {SHAPES.map(([v, l]) => <button key={v} className={k.crest === v ? 'on' : ''} onClick={() => setKit({ crest: v })}>{crestOf({ crest: v })}<small>{l}</small></button>)}
        </div>
        <h4 className="mini-h">Arma sembolü</h4>
        <div className="kh-opts">
          {SYMBOLS.map(([v, l]) => <button key={v} className={k.symbol === v ? 'on' : ''} onClick={() => setKit({ symbol: v })}>{crestOf({ symbol: v })}<small>{l}</small></button>)}
        </div>
      </section>

      <section className="kh-sec">
        <div className="kh-money">
          <div><small>Maaşlar</small><b className="bad">{money(wages)}<em>/gün</em></b></div>
          <div><small>Kulüp sponsoru</small><b className="good">{money(c.sponsor)}<em>/gün</em></b></div>
        </div>
        <LiderBox c={c} />
        {c.history.length > 0 && (
          <>
            <h4 className="mini-h"><Ico icon={Trophy} size={13} /> Geçmiş sezonlar</h4>
            <div className="club-hist">
              {c.history.map((h, i) => <span key={i} className={`chip ${h.pos <= 2 ? 'good' : ''}`}>{h.season}. sezon · {TIER_SHORT[h.tier - 1]} {h.pos}.</span>)}
            </div>
          </>
        )}
      </section>
    </>
  );
}

/** Saha hub'ındaki kulüp kartından açılır */
export function ClubHubButton({ s }: { s: GameState }) {
  const [open, setOpen] = useState(false);
  if (!s.club) return null;
  return (
    <>
      <Btn kind="primary" onClick={() => setOpen(true)}>Kulübe git <Ico icon={ChevronRight} size={16} /></Btn>
      {open && <ClubHub onClose={() => setOpen(false)} />}
    </>
  );
}
