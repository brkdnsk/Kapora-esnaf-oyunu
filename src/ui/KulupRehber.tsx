import { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Btn, Overlay } from './common';
import { Ico } from './icons';
import { DayiFace } from './Rehber';
import { sfx } from './sfx';

const Shirt = ({ x, y, c = '#f3c94b', s = 1, cls = '' }: { x: number; y: number; c?: string; s?: number; cls?: string }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}><g className={cls}>
    <path d="M-16 -12 L-6 -17 Q0 -12 6 -17 L16 -12 L12 -2 L8 -4 V15 H-8 V-4 L-12 -2 Z" fill={c} stroke="#0006" strokeWidth="1.2" />
  </g></g>
);
const Ball = ({ cls = '' }: { cls?: string }) => (
  <g className={cls}><circle r="7" fill="#fff" stroke="#1a231d" strokeWidth="1.2" /><path d="M0 -3.4 L3.2 -1 L2 2.8 H-2 L-3.2 -1 Z" fill="#1a231d" /></g>
);
const Grass = () => (
  <g>
    <rect width="320" height="180" fill="#257a3f" />
    {[0, 2, 4, 6].map((i) => <rect key={i} x={i * 40} width="40" height="180" fill="#2b8747" />)}
  </g>
);
const Man = ({ x, y, shirt, skin = '#e0b48a', cls = '' }: { x: number; y: number; shirt: string; skin?: string; cls?: string }) => (
  <g transform={`translate(${x} ${y})`}><g className={cls}><path d="M-22 40 Q-22 14 0 14 Q22 14 22 40 Z" fill={shirt} /><circle r="14" fill={skin} /><path d="M-14 -2 Q-12 -16 0 -16 Q12 -16 14 -2 Q8 -9 0 -9 Q-8 -9 -14 -2 Z" fill="#3a2e22" /></g></g>
);

// ── sahneler: hepsi 320x180, hareket hub.css'te ──
const ArtKadro = () => (
  <>
    <Grass />
    <path d="M0 90 H320" stroke="#fff6" strokeWidth="2" /><circle cx="160" cy="90" r="30" fill="none" stroke="#fff6" strokeWidth="2" />
    {[[60, 45], [260, 45], [60, 138], [260, 138]].map(([x, y]) => <Shirt key={`${x}${y}`} x={x} y={y} s={1.1} />)}
    <g className="kr-swap-a"><rect x="112" y="18" width="44" height="54" rx="8" fill="#f4f6f8" /><Shirt x={134} y={46} /><rect x="112" y="60" width="44" height="12" rx="3" fill="#182230" /></g>
    <g className="kr-swap-b"><rect x="164" y="108" width="44" height="54" rx="8" fill="#e8c25a" /><Shirt x={186} y={136} c="#e8473c" /><rect x="164" y="150" width="44" height="12" rx="3" fill="#182230" /></g>
    <g className="kr-finger"><circle r="15" fill="#ffffff40" /><circle r="8" fill="#ffffffd0" /></g>
  </>
);
const ArtMac = () => (
  <>
    <rect width="320" height="180" fill="#0f1d16" /><rect y="120" width="320" height="60" fill="#257a3f" />
    <rect x="96" y="12" width="128" height="34" rx="9" fill="#05090a" stroke="#f5b83d" strokeWidth="1.5" />
    <text x="134" y="36" textAnchor="middle" className="kr-num kr-g1">1</text><text x="134" y="36" textAnchor="middle" className="kr-num kr-g2">0</text>
    <text x="160" y="36" textAnchor="middle" className="kr-num">–</text><text x="186" y="36" textAnchor="middle" className="kr-num">0</text>
    <g stroke="#fff" fill="none"><path d="M212 130 V68 H300 V130" strokeWidth="4" />{[0, 1, 2, 3, 4, 5].map((i) => <path key={i} d={`M${226 + i * 13} 70 V130`} strokeOpacity=".25" />)}{[0, 1, 2].map((i) => <path key={i} d={`M214 ${84 + i * 15} H298`} strokeOpacity=".25" />)}</g>
    <g className="kr-keeper"><circle cx="256" cy="92" r="8" fill="#e0b48a" /><rect x="247" y="101" width="18" height="28" rx="6" fill="#3f8fe8" /></g>
    <g className="kr-kicker"><circle cx="62" cy="92" r="9" fill="#e0b48a" /><rect x="52" y="102" width="20" height="26" rx="6" fill="#f3c94b" /><path d="M57 128 L52 150 M67 128 L78 146" stroke="#1d2420" strokeWidth="7" strokeLinecap="round" /></g>
    <g className="kr-shot"><Ball /></g>
  </>
);
const ArtLig = () => (
  <>
    <rect width="320" height="180" fill="#122019" />
    {[0, 1, 2, 3, 4].map((i) => (
      <g key={i}>
        <rect x="34" y={16 + i * 31} width="252" height="26" rx="8" fill={i < 2 ? '#1d4a30' : '#1c2a22'} />
        <text x="50" y={34 + i * 31} className="kr-t">{i + 1}</text>
      </g>
    ))}
    {[['#3f8fe8', 0, 'kr-r1'], ['#e8473c', 1, 'kr-r2'], ['#8a5cf0', 2, 'kr-r3'], ['#22b8b0', 4, '']].map(([c, i, cls]) => (
      <g key={c as string} className={cls as string}><circle cx="76" cy={29 + (i as number) * 31} r="7" fill={c as string} /><rect x="92" y={25 + (i as number) * 31} width={90 - (i as number) * 8} height="8" rx="4" fill="#ffffff3a" /></g>
    ))}
    <g className="kr-climb"><rect x="64" y="111" width="220" height="22" rx="7" fill="#f5b83d" /><Shirt x={78} y={122} s={0.55} c="#fff" /><text x="96" y="127" className="kr-t ink">BİZİM TAKIM</text></g>
    <path className="kr-arrow" d="M302 66 V22 M294 31 L302 21 L310 31" stroke="#3ccf8e" strokeWidth="4" fill="none" strokeLinecap="round" />
  </>
);
const ArtTransfer = () => (
  <>
    <rect width="320" height="180" fill="#2a2116" /><circle cx="160" cy="0" r="120" fill="#f5b83d" opacity=".08" />
    <Man x={66} y={78} shirt="#f3c94b" cls="kr-nod" /><Man x={254} y={78} shirt="#3a3f4a" skin="#c99a70" cls="kr-nod late" />
    <rect x="20" y="118" width="280" height="62" rx="8" fill="#6d4a2a" /><rect x="20" y="118" width="280" height="8" rx="4" fill="#8a613a" />
    <g transform="translate(160 138)"><path d="M-8 -6 Q-9 4 -5 12 H5 Q9 4 8 -6 Z" fill="#c8552b" opacity=".9" /><ellipse cy="13" rx="13" ry="3" fill="#eee" /><path className="kr-steam" d="M-3 -10 q3 -5 0 -9 M4 -10 q3 -5 0 -9" stroke="#fff9" strokeWidth="2" fill="none" strokeLinecap="round" /></g>
    <g className="kr-b1"><rect x="168" y="14" width="92" height="28" rx="11" fill="#443a26" /><text x="214" y="33" textAnchor="middle" className="kr-t">30.000 ₺</text></g>
    <g className="kr-b2"><rect x="60" y="20" width="92" height="28" rx="11" fill="#f5b83d" /><text x="106" y="39" textAnchor="middle" className="kr-t ink">24.000 ₺</text></g>
    <g className="kr-stamp"><rect x="112" y="60" width="96" height="36" rx="8" fill="#122019" stroke="#3ccf8e" strokeWidth="3" /><text x="160" y="85" textAnchor="middle" className="kr-num ok">İMZA!</text></g>
  </>
);
const ArtAntrenman = () => (
  <>
    <Grass />
    {[70, 120, 170, 220].map((x) => <path key={x} d={`M${x} 132 l9 -22 l9 22 z`} fill="#f08a3c" stroke="#0003" />)}
    <g className="kr-run"><circle cy="-44" r="9" fill="#e0b48a" /><rect x="-10" y="-34" width="20" height="25" rx="6" fill="#f3c94b" /><path className="kr-leg" d="M-4 -9 V12" stroke="#1d2420" strokeWidth="7" strokeLinecap="round" /><path className="kr-leg b" d="M4 -9 V12" stroke="#1d2420" strokeWidth="7" strokeLinecap="round" /><g transform="translate(20 10)"><Ball /></g></g>
    <rect x="40" y="18" width="240" height="32" rx="12" fill="#0d130fe0" /><rect x="54" y="30" width="170" height="9" rx="4.5" fill="#ffffff22" />
    <rect x="54" y="30" width="136" height="9" rx="4.5" fill="#f5b83d66" /><rect className="kr-fill" x="54" y="30" width="136" height="9" rx="4.5" fill="#3ccf8e" />
    <text x="252" y="40" textAnchor="middle" className="kr-t">45→60</text>
  </>
);
const ArtPara = () => (
  <>
    <rect width="320" height="180" fill="#101c2a" /><rect y="138" width="320" height="42" fill="#257a3f" />
    {[0, 1, 2].map((r) => <rect key={r} x={14 + r * 6} y={118 - r * 28} width={196 - r * 12} height="24" rx="4" fill={['#3a4a58', '#334250', '#2c3946'][r]} />)}
    {Array.from({ length: 18 }, (_, i) => { const r = Math.floor(i / 6), x = 34 + (i % 6) * 29 + r * 4; return <g key={i} className={`kr-fan f${i % 3}`}><circle cx={x} cy={104 - r * 28} r="7" fill={['#e0b48a', '#c99a70', '#f0cba6'][i % 3]} /><rect x={x - 8} y={111 - r * 28} width="16" height="10" rx="4" fill={i % 4 ? '#f3c94b' : '#e8473c'} /></g>; })}
    <path d="M14 34 H214" stroke="#7a8794" strokeWidth="5" strokeLinecap="round" />
    <g transform="translate(258 0)"><rect x="-32" y="106" width="64" height="46" rx="8" fill="#6d4a2a" /><rect x="-38" y="98" width="76" height="12" rx="5" fill="#8a613a" /><rect x="-11" y="122" width="22" height="13" rx="3" fill="#f5b83d" />{[0, 1, 2].map((i) => <g key={i} className={`kr-coin c${i}`}><circle r="9" fill="#f5b83d" stroke="#a8760f" strokeWidth="2" /><text y="4.5" textAnchor="middle" className="kr-t ink">₺</text></g>)}</g>
  </>
);

interface Page { t: string; say: string; pts: string[]; art: () => JSX.Element }
export const GUIDE: Page[] = [
  { t: 'Kadronu kur', art: ArtKadro, say: 'Yeğenim, takım dediğin yerli yerinde oynar.', pts: ['Kartı basılı tutup sürükle ya da iki karta sırayla dokun, yer değiştirsinler.', 'Yabancı mevkide gücü düşer: defanstan golcü olmaz.', 'Üşenirsen Otomatik\'e bas, en güçlü 11 çıkar.'] },
  { t: 'Maç günü', art: ArtMac, say: 'Çarşamba ve pazar, saat 15:00. Dükkânı bırak, kenara geç.', pts: ['Maçta 2-3 kritik an gelir: şut, pas, çalım ya da müdahale. Durumu oku; sen seçmezsen oyuncu bildiğini yapar.', 'Devre arasında önce konuş, sonra planı seç. Öndeyken "bastırın" arkayı açar; gerideyken sert konuşma bazen tutar.', 'Penaltıda köşeyi sen seç. Kayarak giren kart görebilir; 4 sarı bir maç ceza.'] },
  { t: 'Ligi tırman', art: ArtLig, say: 'Mahalleden başladık, gözümüz 3. Lig\'de.', pts: ['Çift devre, 14 hafta. İlk iki takım bir üst lige çıkar, son sıra düşer.', 'Cumartesi hafta sonu kupası: 8 takım, tek maç, berabere biterse penaltı. Prim, güven ve sahaya müşteri getirir.', 'Üst ligde sponsor ve bilet büyür, rakipler de.'] },
  { t: 'Pazarlık masası', art: ArtTransfer, say: 'Galericilikte ne öğrendiysen burada da o.', pts: ['Menajer yüksekten açar; yavaş yavaş in.', 'Çok düşük teklif sabrını taşırır, kalkar gider.', 'İlk 11 sözü ve baklava iki kozun.'] },
  { t: 'Genci yetiştir', art: ArtAntrenman, say: 'Hazırını almak kolay. Marifet ham çocuğu pişirmek.', pts: ['Her oyuncunun bir potansiyeli var; gençte daha yüksek.', 'Özel antrenman günde birkaç hak. Haftada bir hazırlık maçı da geliştirir.', 'Ucuza al, yetiştir, pahalıya sat. Ama maaşı da büyür.'] },
  { t: 'Kasayı unutma', art: ArtPara, say: 'Kulüp sahayı beslesin, dükkânı batırmasın.', pts: ['İç sahada bilet ve kantin parası kasaya girer; tribün büyüdükçe artar.', 'Sponsor her gün öder, maaşlar da her gün çıkar.', 'Oynamayanı listeye koy, maaşı boşa gitmesin.'] },
];

/** Dayının kulüp rehberi: kulübe ilk girişte bir kez, sonra Kulüp sekmesinden */
export function ClubGuide({ onClose }: { onClose: () => void }) {
  const [i, setI] = useState(0);
  const [x0, setX0] = useState<number | null>(null);
  const p = GUIDE[i], last = i === GUIDE.length - 1;
  const go = (n: number) => { if (n < 0 || n >= GUIDE.length) return; setI(n); sfx.card(); };
  return (
    <Overlay onClose={onClose} className="kr">
      <div className="kr-head"><small>Nasıl oynanır? · {i + 1}/{GUIDE.length}</small>{!last && <button onClick={onClose}>Geç</button>}</div>
      <div
        className="kr-page" key={i}
        onPointerDown={(e) => setX0(e.clientX)}
        onPointerUp={(e) => { if (x0 !== null && Math.abs(e.clientX - x0) > 45) go(e.clientX < x0 ? i + 1 : i - 1); setX0(null); }}
      >
        <svg className="kr-art" viewBox="0 0 320 180" aria-hidden><p.art /></svg>
        <h2>{p.t}</h2>
        <div className="kr-say"><DayiFace size={44} /><p>{p.say}</p></div>
        <ul>{p.pts.map((t, k) => <li key={t} style={{ ['--i' as string]: k }}>{t}</li>)}</ul>
      </div>
      <div className="kr-dots" aria-hidden>{GUIDE.map((_, k) => <button key={k} tabIndex={-1} className={k === i ? 'on' : ''} onClick={() => go(k)} />)}</div>
      <div className="kr-nav">
        <Btn kind="ghost" disabled={i === 0} onClick={() => go(i - 1)}><Ico icon={ChevronLeft} size={16} /> Geri</Btn>
        <Btn kind="primary" onClick={() => (last ? onClose() : go(i + 1))}>{last ? 'Hadi sahaya' : <>Devam <Ico icon={ChevronRight} size={16} /></>}</Btn>
      </div>
    </Overlay>
  );
}
