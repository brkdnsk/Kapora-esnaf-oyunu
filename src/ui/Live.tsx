import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeftRight, Copy, FastForward, Image as ImageIco, Share2, SkipForward } from 'lucide-react';
import { getEventView, kulup, meydan, money, type GameState, type LiveEvent, type Player } from '../engine';
import { Crest } from './Crest';
import { Ico } from './icons';
import { buzz, crowdLoop, sfx } from './sfx';
import { getLite } from './perf';
import { useGame, useS } from './store';
import { copyText, shareText } from './paylas';

export const LIVE_CARDS = ['kulup_devre', 'kulup_penalti', 'kulup_olay', 'kulup_an', 'kulup_frikik'];
/** Canlı maç ekranı açık mı (oyun saati durur) */
export const liveOpen = (s: GameState | null) => {
  const L = s?.club?.live;
  return !!L && L.day === s!.day && !L.seen && (L.phase === 'bitti' || LIVE_CARDS.includes(s!.activeEvent?.defId ?? ''));
};

const ICON: Record<LiveEvent['kind'], string> = { gol: '⚽', kacti: '😩', kurtaris: '🧤', kart: '🟨', penalti: '🎯', devre: '⏸', bitis: '🏁', kenar: '📣', kirmizi: '🟥', sakat: '🚑', degisiklik: '🔁', an: '⚡' };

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

/** Devre arası konuşması: skora ve morale göre tutar ya da ters teper */
function TalkRow({ s }: { s: GameState }) {
  const dispatch = useGame((x) => x.dispatch);
  const L = s.club!.live!;
  const d = L.gf - L.ga;
  const mood = Math.round(kulup.teamMood(s.club!, L));
  return (
    <div className="talk">
      <small>Soyunma odası · {d > 0 ? 'öndeyiz' : d < 0 ? 'gerideyiz' : 'berabere'} · moral {mood}</small>
      <div className="talk-row" role="radiogroup" aria-label="Devre arası konuşması">
        {(Object.keys(kulup.TALKS) as (keyof typeof kulup.TALKS)[]).map((k) => (
          <button key={k} role="radio" aria-checked={L.talk === k} className={`talk-b ${L.talk === k ? 'on' : ''}`}
            onClick={() => { buzz(10); dispatch({ type: 'CLUB_TALK', talk: L.talk === k ? null : k }); }}>
            <b>{kulup.TALKS[k].label}</b>
          </button>
        ))}
      </div>
      <p className="note">{L.talk ? kulup.TALKS[L.talk].hint : 'Konuşma seçmezsen sessizce planı anlatırsın.'}</p>
    </div>
  );
}

/** Geri sayım: süre dolunca varsayılan seçilir. Çubuk CSS ile akar, her karede render yok */
function useCountdown(sec: number, onEnd: () => void, on = true) {
  const cb = useRef(onEnd);
  cb.current = onEnd;
  useEffect(() => {
    if (!on) return;
    const id = setTimeout(() => cb.current(), sec * 1000);
    return () => clearTimeout(id);
  }, [sec, on]);
}
const Timer = ({ sec }: { sec: number }) => <div className="an-timer"><i style={{ animationDuration: `${sec}s` }} /></div>;

/** Kritik an: üç seçenek, kısa sayaç, seçince küçük top animasyonu */
function AnPanel({ s, onPick }: { s: GameState; onPick: (i: number) => void }) {
  const L = s.club!.live!, an = L.an!;
  const ev = s.activeEvent!;
  const view = getEventView(s)!;
  const hucum = an.side === 'hucum';
  useCountdown(kulup.AN_SECONDS, () => onPick(an.def));
  return (
    <div className={`live-dec an ${hucum ? 'att' : 'def'}`} key={ev.uid}>
      <h3>{hucum ? 'Top bizde!' : 'Rakip geliyor!'} <small>{an.min}'</small></h3>
      <p>{view.text}</p>
      <Timer sec={kulup.AN_SECONDS} />
      <div className="ht-grid three">
        {view.choices.map((ch, i) => (
          <button key={i} className={`choice ${i === an.def ? 'def' : ''}`} onClick={() => onPick(i)}>
            <b>{ch.label}</b>
            {ch.hint && <small>{ch.hint}</small>}
          </button>
        ))}
      </div>
      <small className="an-def">Karar vermezsen: {view.choices[an.def]?.label}</small>
    </div>
  );
}

/** Kritik anın sonucu: saha şeridinde top kaleye ya da dışarı gider */
function AnAnim({ res, att }: { res: string; att: boolean }) {
  return (
    <div className={`an-anim ${att ? 'att' : 'def'} res-${res}`} aria-hidden>
      <svg viewBox="0 0 300 90">
        <rect x="2" y="2" width="296" height="86" rx="8" className="an-turf" />
        <line x1="150" y1="2" x2="150" y2="88" className="an-line" />
        <rect x={att ? 262 : 2} y="26" width="36" height="38" className="an-box" />
        <rect x={att ? 292 : 2} y="35" width="6" height="20" className="an-goal" />
        <circle className="an-man" cx={att ? 205 : 95} cy="45" r="7" />
        <circle className="an-ball" cx={att ? 214 : 86} cy="47" r="4.5" />
      </svg>
      <b>{{ gol: 'GOL!', kacti: 'Olmadı', kurtardi: 'Temizlendi!', yedik: 'Gol yedik', penalti: 'Penaltı!', frikik: 'Frikik!', kart: 'Kart!' }[res] ?? ''}</b>
    </div>
  );
}

const FK_PERIOD = 1.1; // saniye, gidip gelme yarım tur
const FK_POST = 0.96, FK_LO = 0.4, FK_HI = 0.9, FK_KEEP = 0.22;
/** Üçgen dalga: t0'dan beri geçen süreye göre 0..1 (CSS animasyonuyla aynı) */
const tri = (t0: number) => { const u = ((performance.now() - t0) / 1000 / FK_PERIOD) % 2; return u <= 1 ? u : 2 - u; };

/** Maç içi frikik: önce yön, sonra güç; tek vuruş */
function FrikikPanel({ s, onShot }: { s: GameState; onShot: (q: number) => void }) {
  const taker = (s.activeEvent?.ctx?.taker as string) ?? 'Bizimki';
  const [phase, setPhase] = useState<'aim' | 'power'>('aim');
  const [x, setX] = useState(0);
  const t0 = useRef(performance.now());
  useEffect(() => { t0.current = performance.now(); }, [phase]);
  useCountdown(kulup.FK_SECONDS, () => onShot(1));
  const lock = () => {
    if (phase === 'aim') { setX(tri(t0.current) * 2 - 1); setPhase('power'); return; }
    const p = tri(t0.current);
    const gx = Math.abs(x) >= FK_KEEP && Math.abs(x) <= FK_POST, gp = p >= FK_LO && p <= FK_HI;
    onShot(gx && gp ? 0 : Math.abs(x) <= 1 && (gx || gp) && Math.abs(x) <= FK_POST ? 1 : 2);
  };
  return (
    <div className="live-dec pen fk">
      <h3>Frikik!</h3>
      <p>{taker} topun başında. {phase === 'aim' ? 'Nişan kırmızı bölgenin dışına, köşeye gelince dokun.' : 'Güç yeşil bölgedeyken dokun.'}</p>
      <Timer sec={kulup.FK_SECONDS} />
      <div className="pen-goal">
        <svg viewBox="0 0 300 120" aria-hidden>
          <rect x="20" y="10" width="260" height="100" fill="none" stroke="currentColor" strokeWidth="5" />
          <rect className="fk-keepzone" x={150 - FK_KEEP * 130} y="12" width={FK_KEEP * 260} height="96" />
          <g className="keeper"><circle cx="150" cy="52" r="9" fill="var(--gold)" /><rect x="140" y="62" width="20" height="30" rx="6" fill="var(--gold)" /></g>
          {phase === 'aim'
            ? <g className="fk-sweep" style={{ animationDuration: `${FK_PERIOD}s` }}><g className="pen-aim"><circle cx="20" cy="50" r="11" /></g></g>
            : <g className="pen-aim" transform={`translate(${150 + x * 130} 50)`}><circle r="11" /></g>}
        </svg>
      </div>
      {phase === 'power' && <div className="fk-power"><i className="fk-pow" style={{ animationDuration: `${FK_PERIOD}s` }} /><b style={{ left: `${FK_LO * 100}%`, width: `${(FK_HI - FK_LO) * 100}%` }} /></div>}
      <button className="btn primary big" onClick={lock}>{phase === 'aim' ? 'Yön tamam' : 'Vur!'}</button>
    </div>
  );
}

/** Canlı maç: anlatım dakika dakika akar, devre arası ve penaltıda karar sende */
type Side = { name: string; color?: string; accent?: string; shape?: 'kalkan' | 'yuvarlak' | 'eski'; symbol?: string };

/** Dostluk maçı sonu: rövanş kodu ve sonuç paylaşımı */
function DuelEnd({ s }: { s: GameState }) {
  const notify = useGame((x) => x.notify);
  const setCard = useGame((x) => x.setCard);
  const c = s.club!, L = c.live!, d = L.duel!;
  const text = meydan.duelText(c, L);
  return (
    <div className="duel-end">
      <p>{L.gf > L.ga ? 'Kazandın! Oyuncuların morali yükseldi, mahallede +1 güven.' : L.gf === L.ga ? 'Berabere. Rövanş kodunu gönder, bir daha oynayın.' : 'Kaybettin ama puan da para da gitmedi. Rövanşı iste!'}</p>
      <code className="duel-code" onClick={() => void copyText(d.rematch ?? '').then((ok) => ok && notify('Rövanş kodu kopyalandı', 'good'))}>{d.rematch}</code>
      <div className="duel-btns">
        <button className="btn sm primary" onClick={() => void shareText(text, notify, 'Sonuç ve rövanş kodu kopyalandı')}><Ico icon={Share2} size={14} /> Paylaş</button>
        <button className="btn sm" onClick={() => void copyText(d.rematch ?? '').then((ok) => notify(ok ? 'Rövanş kodu kopyalandı' : 'Kopyalanamadı', ok ? 'good' : 'warn'))}><Ico icon={Copy} size={14} /> Kopyala</button>
        <button className="btn sm" onClick={() => setCard('dostluk')}><Ico icon={ImageIco} size={14} /> Kart</button>
      </div>
    </div>
  );
}

export function LiveMatch() {
  const s = useS();
  const dispatch = useGame((x) => x.dispatch);
  const c = s.club!;
  const L = c.live!;
  const defId = s.activeEvent?.defId;
  const target = defId === 'kulup_devre' ? 45 : defId === 'kulup_penalti' ? L.pen!.min : defId === 'kulup_olay' ? L.olay?.min ?? 90 : defId === 'kulup_an' || defId === 'kulup_frikik' ? L.an?.min ?? L.t ?? 90 : 90;
  const [min, setMin] = useState(0);
  const [fast, setFast] = useState(false);
  const [kick, setKick] = useState<null | 'sol' | 'orta' | 'sag'>(null);
  const feed = useRef<HTMLDivElement>(null);
  // penaltı ve kritik an sonucu, animasyon bitene dek akışta görünmesin
  const [hideFrom, setHideFrom] = useState(-1);
  const [anim, setAnim] = useState<null | { res: string; att: boolean }>(null);
  const busy = !!kick || !!anim;
  const shown = useMemo(() => L.events.filter((e, i) => e.min <= min && !(busy && hideFrom >= 0 && i >= hideFrom)), [L.events, min, busy, hideFrom]);
  const score = useMemo(() => shown.reduce((a, e) => (e.kind === 'gol' ? (e.me ? [a[0] + 1, a[1]] : [a[0], a[1] + 1]) : a), [0, 0]), [shown]);
  const lastGoals = useRef(0);

  useEffect(() => {
    if (min >= target || busy) return;
    const id = setTimeout(() => setMin((m) => Math.min(target, m + 1)), fast ? 70 : 170);
    return () => clearTimeout(id);
  }, [min, target, fast, busy]);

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
  const mk = kulup.kitOf(c);
  const me: Side = { name: c.name, color: c.color, accent: mk.c2, shape: mk.crest, symbol: mk.symbol };
  const dt = L.duel?.team;
  const opp: Side = dt ? { name: L.opp, color: dt.color, accent: dt.c2, shape: dt.crest, symbol: dt.symbol } : { name: L.opp };
  const [left, right] = L.home ? [me, opp] : [opp, me];
  const [ls, rs] = L.home ? score : [score[1], score[0]];

  const [keeper, setKeeper] = useState<'sol' | 'orta' | 'sag'>('orta');
  const shoot = (i: number, dir: 'sol' | 'orta' | 'sag') => {
    const n0 = L.events.length;
    setHideFrom(n0);
    setKick(dir);
    sfx.kick();
    dispatch({ type: 'RESOLVE', choice: i });
    const after = useGame.getState().state?.club?.live?.events[n0];
    const saved = !!after && /KURTARDI/.test(after.text);
    setKeeper(saved ? dir : dir === 'orta' ? 'sol' : dir === 'sol' ? 'sag' : 'sol');
    setTimeout(() => setKick(null), 1400);
  };
  /** Kritik an ve frikik: kararı gönder, sonucu kısa animasyonla göster */
  const decide = (i: number) => {
    if (busy) return;
    const n0 = L.events.length, att = L.an?.side !== 'savunma' || defId === 'kulup_frikik';
    setHideFrom(n0);
    buzz(12);
    if (defId === 'kulup_frikik') sfx.kick();
    dispatch({ type: 'RESOLVE', choice: i });
    const an = useGame.getState().state?.club?.live?.an;
    const res = an?.res ?? 'kacti';
    // penaltı ve frikik kendi ekranına geçer: animasyon beklemez
    if (res === 'penalti' && att) return;
    if (res === 'frikik') return;
    setAnim({ res, att });
    setTimeout(() => setAnim(null), getLite() ? 500 : 950);
  };

  return (
    <div className="overlay live-wrap">
      <div className="sheet live">
        <div className="live-board">
          <div className="lb-team"><Crest name={left.name} color={left.color} accent={left.accent} shape={left.shape} symbol={left.symbol !== 'harf' ? left.symbol : undefined} size={40} /><b>{left.name}</b><Reds n={reds(L.home)} /></div>
          <div className="lb-score">
            <strong>{ls}<i>–</i>{rs}</strong>
            <span className={min >= 90 ? 'ft' : 'on'}>{min >= 90 ? 'MS' : min === 45 && atStop ? 'İY' : `${min}'`}</span>
          </div>
          <div className="lb-team"><Crest name={right.name} color={right.color} accent={right.accent} shape={right.shape} symbol={right.symbol !== 'harf' ? right.symbol : undefined} size={40} /><b>{right.name}</b><Reds n={reds(!L.home)} /></div>
        </div>
        {L.friendly && <span className="fr-tag">Hazırlık maçı · puan yok</span>}
        {L.duel && <span className="fr-tag">Dostluk maçı · meydan okuma · puan ve para yok</span>}
        {L.cup && <span className="fr-tag cup-tag">Hafta sonu kupası · {kulup.CUP_ROUNDS[L.cup.round]} · tarafsız saha{L.so ? ` · penaltılar ${L.so.me.filter(Boolean).length}-${L.so.op.filter(Boolean).length}` : ''}</span>}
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

        {anim && <AnAnim res={anim.res} att={anim.att} />}
        {view && atStop && !anim && defId === 'kulup_an' && L.an && <AnPanel key={s.activeEvent!.uid} s={s} onPick={decide} />}
        {view && atStop && !anim && defId === 'kulup_frikik' && <FrikikPanel key={s.activeEvent!.uid} s={s} onShot={decide} />}

        {view && atStop && (defId === 'kulup_devre' || defId === 'kulup_olay') && (
          <div className="live-dec" key={defId + L.t}>
            <h3>{view.title}</h3>
            <p>{view.text}</p>
            {defId === 'kulup_devre' && <TalkRow s={s} />}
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
            <h3>{L.so ? `Seri penaltı · ${L.so.me.length + (kick ? 0 : 1)}. vuruş` : 'PENALTI!'}</h3>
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

        {L.friendly && L.phase === 'bitti' && atStop && !view && !busy && (
          <div className="fr-end">
            <span><small>Seyirci</small><b>{L.friendly.fans}</b></span>
            <span><small>Bilet</small><b className="good">+{money(L.friendly.income ?? 0)}</b></span>
            <span><small>Gelişen</small><b>{L.friendly.grew?.length ? L.friendly.grew.slice(0, 3).join(', ') + (L.friendly.grew.length > 3 ? ` +${L.friendly.grew.length - 3}` : '') : 'Yolda'}</b></span>
          </div>
        )}
        {L.duel && L.phase === 'bitti' && atStop && !view && !busy && <DuelEnd s={s} />}
        <div className="live-ctl">
          {!atStop && (
            <>
              <button className={`btn sm ${fast ? 'primary' : ''}`} onClick={() => setFast((f) => !f)}><Ico icon={FastForward} size={15} /> 2x</button>
              <button className="btn sm" onClick={() => setMin(target)}><Ico icon={SkipForward} size={15} /> Atla</button>
            </>
          )}
          {atStop && L.phase === 'bitti' && !view && !busy && (
            <button className="btn primary big" onClick={() => dispatch({ type: 'CLUB_LIVE_SEEN' })}>
              {L.so ? (L.so.me.filter(Boolean).length > L.so.op.filter(Boolean).length ? 'Penaltılarla tur bizim! Devam' : 'Penaltılarda elendik. Devam') : score[0] > score[1] ? 'Kazandık! Devam' : score[0] === score[1] ? 'Berabere. Devam' : 'Olsun, devam'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
