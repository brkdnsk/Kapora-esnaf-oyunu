import { useState } from 'react';
import { Gift, Lock, Paintbrush, Sparkles, X } from 'lucide-react';
import { Btn, Overlay } from './common';
import { cleanName } from '../engine';
import { Crest, inkFor } from './Crest';
import { Ico } from './icons';
import { sfx, buzz } from './sfx';
import { useGame, useS } from './store';
import { ALL_ITEMS, BANNERS, COLORS, CRESTS, FLAGS, KIND_LABEL, LOCKED_ITEMS, PATTERNS, useStil, type FlagShape, type Item, type Stil } from './stil';

/** Pankart yazısı: boşsa kulüp adı ya da sahanın adı */
/** Pankart: sahanın adı varsa o; yoksa eski serbest yazı, kulüp adı */
export const bannerText = (st: Stil, name?: string, club?: string) => (name?.trim() || st.text.trim() || club || 'MAHALLENİN SAHASI').toLocaleUpperCase('tr-TR').slice(0, 22);

/** Forma: gövde + kollar, desen kumaşa kırpılır */
export function Kit({ st, size = 70, id = 'kit', no }: { st: Pick<Stil, 'c1' | 'c2' | 'pattern'>; size?: number; id?: string; no?: number }) {
  const body = 'M14 6 L22 3 Q30 9 38 3 L46 6 L58 16 L51 27 L45 23 L45 56 L15 56 L15 23 L9 27 L2 16 Z';
  const { c1, c2, pattern: p } = st;
  return (
    <svg viewBox="0 0 60 60" width={size} height={size} aria-hidden className="kit-svg">
      <defs><clipPath id={`${id}-c`}><path d={body} /></clipPath></defs>
      <g clipPath={`url(#${id}-c)`}>
        <rect width="60" height="60" fill={c1} />
        {p === 'dikey' && [16, 26, 36, 46].map((x) => <rect key={x} x={x} y="0" width="5" height="60" fill={c2} />)}
        {p === 'kusak' && <rect x="0" y="24" width="60" height="10" fill={c2} />}
        {p === 'yarim' && <rect x="30" y="0" width="30" height="60" fill={c2} />}
        {p === 'capraz' && <path d="M8 6 L20 2 L56 52 L44 58 Z" fill={c2} />}
        {p === 'omuz' && <><path d="M0 0 H60 V20 Q30 12 0 20 Z" fill={c2} /></>}
        {p === 'damali' && Array.from({ length: 36 }, (_, i) => (i + Math.floor(i / 6)) % 2 ? <rect key={i} x={(i % 6) * 10} y={Math.floor(i / 6) * 10} width="10" height="10" fill={c2} /> : null)}
        {p === 'yildiz' && <path d="M30 18 L33 27 L42 27 L35 32 L38 41 L30 36 L22 41 L25 32 L18 27 L27 27 Z" fill={c2} />}
        <path d="M22 3 Q30 11 38 3" fill="none" stroke={c2} strokeWidth="2.4" />
      </g>
      <path d={body} fill="none" stroke="#0007" strokeWidth="1.2" />
      {no !== undefined && (
        <text x="30" y="44" textAnchor="middle" fontFamily="Barlow Condensed, sans-serif" fontWeight="800" fontSize="21" fill={inkFor(c1)} stroke={c2} strokeWidth="0.9" paintOrder="stroke">{no}</text>
      )}
    </svg>
  );
}

/** Bayrak dizisinin tek bayrağı (x,y: asıldığı nokta) */
export function flagPath(shape: FlagShape, x: number, y: number, w = 4, h = 8) {
  switch (shape) {
    case 'kirlangic': return `M${x - w},${y} L${x + w},${y} L${x + w},${y + h} L${x},${y + h * 0.6} L${x - w},${y + h} Z`;
    case 'kare': return `M${x - w},${y} L${x + w},${y} L${x + w},${y + h * 0.8} L${x - w},${y + h * 0.8} Z`;
    case 'yuvarlak': return `M${x - w},${y} L${x + w},${y} L${x + w},${y + h * 0.4} A${w},${w} 0 0 1 ${x - w},${y + h * 0.4} Z`;
    default: return `M${x - w},${y} L${x + w},${y} L${x},${y + h} Z`;
  }
}

/** Pankart: SVG içine çizilir (cx: orta, y: üst) */
export function Banner({ st, text, cx, y, w = 96, h = 12 }: { st: Stil; text: string; cx: number; y: number; w?: number; h?: number }) {
  const ink = inkFor(st.c1);
  const x = cx - w / 2;
  return (
    <g className="banner">
      {st.banner === 'alevli' && Array.from({ length: 8 }, (_, i) => <path key={i} d={`M${x + 4 + i * ((w - 8) / 7) - 3},${y + h} l3,6 l3,-6 Z`} fill={st.c2} opacity="0.9" />)}
      <rect x={x} y={y} width={w} height={h} rx="2" fill={st.c1} stroke={st.c2} strokeWidth={st.banner === 'sade' ? 0.6 : 1.2} />
      {st.banner === 'seritli' && <><rect x={x} y={y + 1.5} width={w} height="1.4" fill={st.c2} /><rect x={x} y={y + h - 2.9} width={w} height="1.4" fill={st.c2} /></>}
      {st.banner === 'yildizli' && [x + 6, x + w - 6].map((sx) => <path key={sx} d={`M${sx},${y + 2.5} l1.6,3.4 l3.5,0.3 l-2.7,2.3 l0.9,3.5 l-3.3,-2 l-3.3,2 l0.9,-3.5 l-2.7,-2.3 l3.5,-0.3 Z`} fill={st.c2} transform={`scale(0.7) translate(${sx * 0.4286} ${(y + 2.5) * 0.4286})`} />)}
      <text x={cx} y={y + h * 0.72} textAnchor="middle" fontSize={h * 0.66} fontWeight="800" fill={ink} letterSpacing="0.6">{text}</text>
    </g>
  );
}

function Swatches({ items, value, onPick }: { items: Item[]; value: string; onPick: (v: string) => void }) {
  const has = useStil((x) => x.has);
  return (
    <div className="dl-row">
      {items.map((it) => {
        const ok = has(it.id);
        return (
          <button key={it.id} className={`dl-opt ${it.kind === 'renk' ? 'sw' : ''} ${value === it.value ? 'on' : ''} ${ok ? '' : 'locked'}`} disabled={!ok} onClick={() => onPick(it.value)} title={ok ? it.label : `${it.label}: haftalık sandıktan çıkar`} style={it.kind === 'renk' ? { background: it.value } : undefined}>
            {it.kind !== 'renk' && <span>{it.label}</span>}
            {!ok && <Ico icon={Lock} size={11} />}
          </button>
        );
      })}
    </div>
  );
}

/** Sandık açma anı */
function ChestOpen({ onDone }: { onDone: () => void }) {
  const dispatch = useGame((x) => x.dispatch);
  const roll = useStil((x) => x.rollChest);
  const [got, setGot] = useState<Item | null | undefined>(undefined);
  const open = () => {
    const it = roll();
    dispatch({ type: 'CHEST_OPEN' });
    setGot(it);
    sfx.win();
    buzz([30, 40, 60]);
  };
  return (
    <div className={`chest ${got !== undefined ? 'opened' : ''}`}>
      {got === undefined ? (
        <>
          <div className="chest-box"><Ico icon={Gift} size={44} /></div>
          <b>Haftalık sandık</b>
          <Btn kind="primary" onClick={open}><Ico icon={Sparkles} size={15} /> Sandığı aç</Btn>
        </>
      ) : (
        <>
          <div className="chest-prize">
            {got ? (got.kind === 'renk' ? <i className="chest-sw" style={{ background: got.value }} /> : <Ico icon={Sparkles} size={36} />) : <Ico icon={Gift} size={36} />}
          </div>
          <b>{got ? `${KIND_LABEL[got.kind]}: ${got.label}` : 'Dolap dolu!'}</b>
          <small>{got ? 'Dolaba eklendi, hemen kullanabilirsin.' : 'Bütün süsler sende. Sandık bu sefer boş çıktı.'}</small>
          <Btn kind="sm" onClick={onDone}>Tamam</Btn>
        </>
      )}
    </div>
  );
}

/** Forma, bayrak ve pankart editörü + haftalık sandık */
export function DolapSheet({ onClose }: { onClose: () => void }) {
  const s = useS();
  const dispatch = useGame((x) => x.dispatch);
  const { stil: st, setStil, owned } = useStil();
  const [chest, setChest] = useState(false);
  const set = (p: Partial<Stil>) => {
    setStil(p);
    if (p.c1 && s.club) dispatch({ type: 'CLUB_COLOR', color: p.c1 });
  };
  const name = s.club?.name ?? 'Mahallenin Sahası';
  const total = LOCKED_ITEMS.length;
  const got = owned.filter((id) => ALL_ITEMS.some((x) => x.id === id)).length;
  return (
    <Overlay onClose={onClose} className="dolap">
      <div className="sheet-h">
        <h2><Ico icon={Paintbrush} size={18} /> Forma, bayrak, pankart</h2>
        <button className="icon-btn" onClick={onClose} aria-label="Kapat"><Ico icon={X} /></button>
      </div>
      {(s.chests ?? 0) > 0 && !chest && (
        <button className="chest-cta" onClick={() => setChest(true)}><Ico icon={Gift} size={18} /> {s.chests} haftalık sandık seni bekliyor · aç</button>
      )}
      {chest && <ChestOpen onDone={() => setChest(false)} />}
      <div className="dl-preview">
        <Kit st={st} size={84} id="pv" />
        <Crest name={name} color={st.c1} accent={st.c2} shape={st.crest} size={54} />
        <svg viewBox="0 0 130 34" width="170" aria-hidden>
          <path d="M2,4 Q65,16 128,4" fill="none" stroke="#c9d3cc" strokeOpacity="0.5" strokeWidth="0.6" />
          {Array.from({ length: 9 }, (_, i) => { const u = (i + 0.5) / 9; const x = 2 + u * 126; const y = 4 + 12 * (1 - (2 * u - 1) ** 2) * 0.5; return <path key={i} d={flagPath(st.flag, x, y, 5, 9)} fill={i % 2 ? st.c2 : st.c1} />; })}
          <Banner st={st} text={bannerText(st, s.sahaAdi, s.club?.name)} cx={65} y={20} w={110} h={12} />
        </svg>
      </div>
      <h4 className="sec">Ana renk</h4>
      <Swatches items={COLORS} value={st.c1} onPick={(v) => set({ c1: v })} />
      <h4 className="sec">İkinci renk</h4>
      <Swatches items={COLORS} value={st.c2} onPick={(v) => set({ c2: v })} />
      <h4 className="sec">Forma deseni</h4>
      <Swatches items={PATTERNS} value={st.pattern} onPick={(v) => set({ pattern: v as Stil['pattern'] })} />
      <h4 className="sec">Bayrak</h4>
      <Swatches items={FLAGS} value={st.flag} onPick={(v) => set({ flag: v as Stil['flag'] })} />
      <h4 className="sec">Pankart</h4>
      <Swatches items={BANNERS} value={st.banner} onPick={(v) => set({ banner: v as Stil['banner'] })} />
      <NameField />
      <h4 className="sec">Arma</h4>
      <Swatches items={CRESTS} value={st.crest} onPick={(v) => set({ crest: v as Stil['crest'] })} />
      <p className="note">Kilitli süsler haftalık sandıktan çıkar: bir haftada en az 3 gün günün üç işini bitir. Dolap: {got}/{total}. Süsler bütün oyunlarda geçerli{s.club ? '; ana renk kulübünün rengi olur' : ''}.</p>
    </Overlay>
  );
}

/** Pankart yazısı = sahanın adı; yazarken önizlenir, bırakınca tabelaya da işlenir */
function NameField() {
  const s = useS();
  const dispatch = useGame((x) => x.dispatch);
  const [v, setV] = useState(s.sahaAdi ?? '');
  const commit = () => { if (v.trim().length >= 2 && v.trim() !== s.sahaAdi) dispatch({ type: 'SAHA_ADI', name: v }); };
  return (
    <input className="dl-text" maxLength={22} placeholder="Sahanın adı" value={v} onChange={(e) => setV(cleanName(e.target.value))} onBlur={commit} onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()} aria-label="Sahanın adı (pankart)" />
  );
}
