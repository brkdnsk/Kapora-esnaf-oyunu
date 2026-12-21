import { useEffect, useRef, useState } from 'react';
import { mevsim, moneyShort, staff, type Vehicle } from '../engine';
import { sfx } from './sfx';
import { useS } from './store';
import { mix, Sky, skyAt, Weather } from './World';

export const PAINT: Record<string, string> = { Beyaz: '#f4f1ea', Siyah: '#2b2b2e', 'Gümüş gri': '#b9bcc2', Füme: '#5d6168', Lacivert: '#24365e', Kırmızı: '#c0392b', Bej: '#d8c6a3', Mavi: '#3d7cc9' };
const TAG: Record<Vehicle['status'], string> = { stokta: '', tamirde: 'Sanayide', kaporali: 'Kaporalı', satildi: 'Satıldı' };
const W = 360, H = 224, TOP = -24, BASE = 176;
/** Alıcıların uğradığı saatler (gallery: 11, 14, 17 civarı) */
const BUYER_WINDOWS = [[10 * 60 + 30, 12 * 60], [13 * 60 + 30, 15 * 60], [16 * 60 + 30, 18 * 60]];

/** Yandan araba: 96×36 birimlik kutuya çizilir */
export function CarSide({ paint, nadir }: { paint: string; nadir?: boolean }) {
  return (
    <g>
      <ellipse cx="48" cy="35" rx="44" ry="3" fill="#000" opacity=".35" />
      {nadir ? (
        <path d="M4,27 L6,19 Q10,15 22,14 L32,6 Q36,3 44,3 L58,3 Q66,3 72,12 L88,15 Q93,17 93,23 L92,28 Z" fill={paint} />
      ) : (
        <path d="M5,28 L8,18 Q12,14 24,13 L34,5 Q38,3 46,3 L62,3 Q70,3 76,11 L86,13 Q92,15 92,21 L92,28 Z" fill={paint} />
      )}
      <path d="M36,7 L45,5 L59,5 L59,12 L31,12 Z" fill="#a9cbe0" opacity=".75" />
      <path d="M62,5 Q68,5 72,12 L62,12 Z" fill="#a9cbe0" opacity=".75" />
      <path d="M8,21 L92,21" stroke="#000" strokeOpacity=".18" strokeWidth="1" />
      <rect x="88" y="16" width="4" height="3" rx="1" fill="#ffe39a" />
      <rect x="5" y="18" width="3" height="3" rx="1" fill="#e2463a" />
      {[24, 74].map((x) => (
        <g key={x} className="wheel">
          <circle cx={x} cy="28" r="6.5" fill="#141414" />
          <circle cx={x} cy="28" r="2.6" fill="#8b8f96" />
        </g>
      ))}
    </g>
  );
}

interface Props {
  vehicles: Vehicle[];
  capacity: number;
  /** Galeri henüz dayıda: kepenkler inik, dokunulmaz */
  closed?: boolean;
  onCar?: (id: string) => void;
  onEmpty?: () => void;
}

/** Galerinin önü: alınan araba gelip yerine park eder, alıcı uğrar, satılan araba yola çıkar */
export function GaleriScene({ vehicles, capacity, closed, onCar, onEmpty }: Props) {
  const s = useS();
  const { dark } = skyAt(s.minute);
  const night = s.minute >= 18 * 60 + 30;
  const root = useRef<HTMLDivElement>(null);
  const n = Math.max(3, Math.min(6, Math.max(capacity, vehicles.length)));
  const slotW = (W - 20) / n;
  const k = Math.min(1, (slotW - 6) / 96);
  const xOf = (i: number) => 10 + i * slotW + (slotW - 96 * k) / 2;

  // satılan araba yola çıkar, alınan araba yoldan gelir; pazarlık penceresi kapanınca oynar ki görülsün
  const prev = useRef<Vehicle[]>(vehicles);
  const [leaving, setLeaving] = useState<{ v: Vehicle; i: number; key: number } | null>(null);
  const [came, setCame] = useState<string | null>(null);
  const busy = !!s.negotiation || !!s.activeEvent;
  useEffect(() => {
    if (busy) return;
    const old = prev.current;
    prev.current = vehicles;
    const gone = old.findIndex((p) => !vehicles.some((v) => v.id === p.id));
    const sold = gone >= 0 ? s.gallery.vehicles.find((v) => v.id === old[gone].id) : undefined;
    const fresh = vehicles.find((v) => !old.some((p) => p.id === v.id));
    if (sold?.status === 'satildi') setLeaving({ v: sold, i: gone, key: Date.now() });
    if (fresh) setCame(fresh.id);
    if (sold || fresh) root.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [vehicles, s.gallery.vehicles, busy]);
  useEffect(() => {
    if (!came) return;
    const t = setTimeout(() => setCame(null), 2200);
    return () => clearTimeout(t);
  }, [came]);
  useEffect(() => {
    if (!leaving) return;
    const t = setTimeout(() => setLeaving(null), 2600);
    return () => clearTimeout(t);
  }, [leaving]);

  // alıcı: alıcı saatlerinde ilandaki bir arabaya bakmaya gelir
  const listed = vehicles.map((v, i) => ({ v, i })).filter((x) => x.v.status === 'stokta' && x.v.listPrice);
  const win = BUYER_WINDOWS.findIndex(([a, b]) => s.minute >= a && s.minute < b);
  const target = win >= 0 && listed.length ? listed[(s.day * 3 + win) % listed.length] : null;
  const name = s.sahaAdi ? `${s.sahaAdi.split(' ')[0]} Oto` : 'Dayı Oto';
  const cameCar = came ? vehicles.find((v) => v.id === came) : undefined;
  const usta = staff.staffOf(s, 'usta');
  const wet = s.pitch.rainTonight && s.minute >= 16 * 60;
  const lit = dark > 0.35 && !closed;

  return (
    <div ref={root} className={`gs ${night ? 'night' : ''}`} aria-label="Galeri">
      <svg viewBox={`0 ${TOP} ${W} ${H}`} preserveAspectRatio="xMidYMax slice">
        {/* mahalleyle aynı gökyüzü ve apartmanlar */}
        <g transform="translate(0 118)"><Sky y0={TOP - 118} min={s.minute} /></g>
        {/* bina */}
        <rect x="18" y="30" width={W - 36} height="92" rx="3" fill={mix('#e6dcc6', '#2b313d', dark)} />
        <rect x="14" y="27" width={W - 28} height="9" rx="2" fill={mix('#8b5a3c', '#33272b', dark)} />
        {[0, 1, 2, 3].map((i) => (
          <g key={i}>
            <rect x={34 + i * 78} y="62" width="62" height="50" rx="2" fill={mix('#5d6f78', '#1b222c', dark)} />
            {closed ? (
              Array.from({ length: 9 }, (_, j) => <rect key={j} x={36 + i * 78} y={64 + j * 5.2} width="58" height="4.2" fill={mix('#a3a5a1', '#434a58', dark)} />)
            ) : (
              <>
                <rect x={36 + i * 78} y="64" width="58" height="46" rx="1" fill={lit ? '#ffdf94' : '#a5cbd9'} />
                {!lit && <path d={`M${44 + i * 78},110 l22,-46 h9 l-22,46 z`} fill="#fff" opacity=".28" />}
              </>
            )}
          </g>
        ))}
        {/* tabela */}
        <g className="gs-sign">
          <rect x={W / 2 - 92} y="40" width="184" height="18" rx="3" fill="#1d2420" stroke="var(--gold)" strokeWidth="1.5" />
          <text x={W / 2} y="53" textAnchor="middle" fontSize="11" fontWeight="800" fill="var(--gold)" letterSpacing="1">{name.toLocaleUpperCase('tr-TR')} · GALERİ</text>
        </g>
        {/* bayrak ipi */}
        <g className="bunting">
          <path d={`M18,30 Q${W / 2},44 ${W - 18},30`} fill="none" stroke="#c9d3cc" strokeOpacity=".6" strokeWidth=".8" />
          {Array.from({ length: 15 }, (_, i) => {
            const u = (i + 0.5) / 15;
            const x = 18 + u * (W - 36);
            const y = 30 + 7 * (1 - (2 * u - 1) ** 2) - 0.5;
            return <path key={i} className="flag" d={`M${x - 4},${y} l8,0 l-4,8 Z`} fill={['#e8473c', '#f3c94b', '#3f8fe8'][i % 3]} style={{ ['--i' as string]: i % 5 }} />;
          })}
        </g>
        {/* direkler ve lambalar */}
        {[10, W - 10].map((x) => (
          <g key={x}>
            <rect x={x - 1.5} y="84" width="3" height={BASE - 84} fill="#6c7570" />
            <circle cx={x} cy="84" r="4" fill={night ? '#ffe39a' : '#cfd6d2'} className={night ? 'gs-lamp' : ''} />
          </g>
        ))}
        {/* asfalt */}
        <rect y="122" width={W} height="80" fill={mix('#5b625e', '#1c222b', dark)} />
        <rect y="119" width={W} height="5" fill={mix('#c4bda9', '#39404d', dark)} />
        {lit && [0, 1, 2, 3].map((i) => <path key={i} d={`M${36 + i * 78},124 h58 l10,26 h-78 z`} fill="#ffdf94" opacity=".13" />)}
        {Array.from({ length: n + 1 }, (_, i) => (
          <line key={i} x1={10 + i * slotW} y1="132" x2={10 + i * slotW - 6} y2={200} stroke="#fff" strokeOpacity=".22" strokeWidth="1.2" />
        ))}
        {/* boş yerler: dokununca oto pazarı açılır */}
        {onEmpty && Array.from({ length: n }, (_, i) => (vehicles[i] || i >= capacity ? null : (
              <g key={`bos${i}`} className="gs-empty" role="button" aria-label="Boş yer: oto pazarına bak" onClick={() => { sfx.tap(); onEmpty(); }}>
                <rect x={10 + i * slotW + 8} y="140" width={slotW - 16} height="42" rx="6" fill="#fff" fillOpacity=".07" stroke="#fff" strokeOpacity=".4" strokeDasharray="5 4" />
                <path d={`M${10 + (i + 0.5) * slotW},153 v16 M${2 + (i + 0.5) * slotW},161 h16`} stroke="#fff" strokeOpacity=".8" strokeWidth="2.6" strokeLinecap="round" />
              </g>
        )))}
        {/* arabalar */}
        {Array.from({ length: n }, (_, i) => {
          const v = vehicles[i];
          if (!v) return null;
          const tag = TAG[v.status] || (v.listPrice ? moneyShort(v.listPrice) : 'Fiyat yok');
          const washed = v.washedDay !== undefined && s.day - v.washedDay < 3;
          return (
            <g key={v.id} className={`gs-car ${v.status}`} transform={`translate(${xOf(i)} ${BASE - 36 * k}) scale(${k})`} onClick={() => { sfx.tap(); onCar?.(v.id); }}>
              <g className={came === v.id ? 'gs-come' : 'gs-body'}>
              <CarSide paint={PAINT[v.color] ?? '#999'} nadir={!!v.nadir} />
              {washed && <path className="gs-shine" d="M40,4 l3,-6 l3,6 l6,3 l-6,3 l-3,6 l-3,-6 l-6,-3 Z" fill="#fff" />}
              <g transform="translate(48 -14)">
                <rect x="-26" y="-9" width="52" height="14" rx="3" fill={v.status === 'stokta' && v.listPrice ? '#2fa85a' : v.status === 'stokta' ? '#8a8f8b' : '#f3c94b'} />
                <text y="1.5" textAnchor="middle" fontSize="9" fontWeight="800" fill="#0b120e">{tag}</text>
              </g>
              </g>
            </g>
          );
        })}
        {/* yola çıkan satılmış araba */}
        {leaving && (
          <g key={leaving.key} className="gs-leave" style={{ ['--dx' as string]: `${W - xOf(leaving.i) + 40}px` }}>
            {/* öndeki şeride çıkıp gider */}
            <g transform={`translate(${xOf(leaving.i)} ${BASE - 36 * k + 14}) scale(${k})`}>
              <CarSide paint={PAINT[leaving.v.color] ?? '#999'} nadir={!!leaving.v.nadir} />
              <g transform="translate(48 -14)">
                <rect x="-30" y="-9" width="60" height="14" rx="3" fill="#e8473c" />
                <text y="1.5" textAnchor="middle" fontSize="9" fontWeight="800" fill="#fff">SATILDI</text>
              </g>
            </g>
          </g>
        )}
        {/* galeri ustası kapının önünde bekler */}
        {usta && !closed && (
          <g className="gs-usta" transform="translate(344 0)">
            <ellipse cx="0" cy="136" rx="6" ry="2" fill="#000" opacity=".3" />
            <rect x="-3.5" y="122" width="3" height="14" fill="#2a2f3a" /><rect x="0.5" y="122" width="3" height="14" fill="#2a2f3a" />
            <rect x="-5" y="108" width="10" height="16" rx="3" fill="#2f78b8" /><circle cx="0" cy="103.5" r="4.4" fill="#e0b48a" />
            <path d="M-5,102 q5,-6 10,0 z" fill="#f3c94b" />
          </g>
        )}
        {/* alıcı */}
        {target && (
          <g key={`${s.day}-${win}`} className="gs-buyer" style={{ ['--tx' as string]: `${xOf(target.i) + 92 * k}px` }}>
            <circle cx="0" cy={BASE - 30} r="4" fill="#e0b48a" />
            <rect x="-4" y={BASE - 26} width="8" height="13" rx="3" fill="#3f6fb0" />
            <rect x="-3.5" y={BASE - 14} width="3" height="10" fill="#2a2f3a" className="leg l" />
            <rect x="0.5" y={BASE - 14} width="3" height="10" fill="#2a2f3a" className="leg r" />
            {/* arabaya varınca aklından geçen */}
            <g className="gs-think" transform={`translate(0 ${BASE - 74})`}>
              <path d="M-23,-13 h46 a4,4 0 0 1 4,4 v11 a4,4 0 0 1 -4,4 h-19 l-4,6 l-4,-6 h-19 a4,4 0 0 1 -4,-4 v-11 a4,4 0 0 1 4,-4 z" fill="#fff" />
              <text y="2" textAnchor="middle" fontSize="11" fontWeight="800" fill="#17211a">{['Kaça?', 'Temiz mi?', 'Olur mu?'][win]}</text>
            </g>
          </g>
        )}
      </svg>
      <Weather kind={wet ? (mevsim.mevsimOf(s) === 'kis' ? 'kar' : 'yagmur') : null} />
      <div className="gs-cap">
        {closed ? <>Galeri şimdilik dayıda</> : cameCar ? <><b>{cameCar.title}</b> galerine geldi</> : leaving ? <><b>{leaving.v.title}</b> yeni sahibiyle yola çıktı</> : target ? <>Bir alıcı <b>{target.v.title}</b> için bakıyor</> : vehicles.length ? <>{vehicles.length}/{capacity} araç vitrinde{win < 0 ? ' · alıcılar 11, 14 ve 17 civarı uğrar' : ''}</> : <>Vitrin boş: oto pazarından araç bul</>}
      </div>
    </div>
  );
}
