import { useEffect, useRef, useState } from 'react';
import { moneyShort, type Vehicle } from '../engine';
import { useS } from './store';

export const PAINT: Record<string, string> = { Beyaz: '#f4f1ea', Siyah: '#2b2b2e', 'Gümüş gri': '#b9bcc2', Füme: '#5d6168', Lacivert: '#24365e', Kırmızı: '#c0392b', Bej: '#d8c6a3', Mavi: '#3d7cc9' };
const TAG: Record<Vehicle['status'], string> = { stokta: '', tamirde: 'Sanayide', kaporali: 'Kaporalı', satildi: 'Satıldı' };
const W = 360, H = 200, BASE = 176;
/** Alıcıların uğradığı saatler (gallery: 11, 14, 17 civarı) */
const BUYER_WINDOWS = [[10 * 60 + 30, 12 * 60], [13 * 60 + 30, 15 * 60], [16 * 60 + 30, 18 * 60]];

/** Yandan araba: 96×36 birimlik kutuya çizilir */
function CarSide({ paint, nadir }: { paint: string; nadir?: boolean }) {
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

/** Galerinin önü: tabela, bayraklar, sıralı arabalar; alıcı uğrar, satılan araba yola çıkar */
export function GaleriScene({ vehicles, capacity }: { vehicles: Vehicle[]; capacity: number }) {
  const s = useS();
  const night = s.minute >= 18 * 60 + 30;
  const dusk = !night && s.minute >= 17 * 60;
  const n = Math.max(3, Math.min(6, Math.max(capacity, vehicles.length)));
  const slotW = (W - 20) / n;
  const k = Math.min(1, (slotW - 6) / 96);
  const xOf = (i: number) => 10 + i * slotW + (slotW - 96 * k) / 2;

  // satılan araba: listeden düşünce yerinde kalıp sağa doğru gider
  const prev = useRef<Vehicle[]>(vehicles);
  const [leaving, setLeaving] = useState<{ v: Vehicle; i: number; key: number } | null>(null);
  useEffect(() => {
    const gone = prev.current.findIndex((p) => !vehicles.some((v) => v.id === p.id));
    if (gone >= 0) {
      const sold = s.gallery.vehicles.find((v) => v.id === prev.current[gone].id);
      if (sold?.status === 'satildi') setLeaving({ v: sold, i: gone, key: Date.now() });
    }
    prev.current = vehicles;
  }, [vehicles, s.gallery.vehicles]);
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
  const sky = night ? ['#0b1622', '#142433'] : dusk ? ['#3a2a3a', '#a2593c'] : ['#6fa6cf', '#b9d6e6'];

  return (
    <div className={`gs ${night ? 'night' : ''}`} aria-label="Galeri">
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid slice">
        <defs>
          <linearGradient id="gs-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={sky[0]} /><stop offset="1" stopColor={sky[1]} /></linearGradient>
        </defs>
        <rect width={W} height="110" fill="url(#gs-sky)" />
        {/* bina */}
        <rect x="18" y="30" width={W - 36} height="92" rx="3" fill={night ? '#1f2a26' : '#d9d2c3'} />
        <rect x="18" y="30" width={W - 36} height="8" fill={night ? '#2a3832' : '#bfb6a4'} />
        {[0, 1, 2, 3].map((i) => (
          <rect key={i} x={36 + i * 78} y="62" width="60" height="44" rx="2" fill={night ? '#f6d78a' : '#8fb4c9'} opacity={night ? 0.55 : 0.8} />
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
        <rect y="122" width={W} height={H - 122} fill={night ? '#1a1f1c' : '#4a514c'} />
        {Array.from({ length: n + 1 }, (_, i) => (
          <line key={i} x1={10 + i * slotW} y1="132" x2={10 + i * slotW - 6} y2={H} stroke="#fff" strokeOpacity=".22" strokeWidth="1.2" />
        ))}
        {/* arabalar */}
        {Array.from({ length: n }, (_, i) => {
          const v = vehicles[i];
          if (!v) return null;
          const tag = TAG[v.status] || (v.listPrice ? moneyShort(v.listPrice) : 'Fiyat yok');
          const washed = v.washedDay !== undefined && s.day - v.washedDay < 3;
          return (
            <g key={v.id} className={`gs-car ${v.status}`} transform={`translate(${xOf(i)} ${BASE - 36 * k}) scale(${k})`} onClick={() => document.getElementById(`car-${v.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })}>
              <CarSide paint={PAINT[v.color] ?? '#999'} nadir={!!v.nadir} />
              {washed && <path className="gs-shine" d="M40,4 l3,-6 l3,6 l6,3 l-6,3 l-3,6 l-3,-6 l-6,-3 Z" fill="#fff" />}
              <g transform="translate(48 -14)">
                <rect x="-26" y="-9" width="52" height="14" rx="3" fill={v.status === 'stokta' && v.listPrice ? '#2fa85a' : v.status === 'stokta' ? '#8a8f8b' : '#f3c94b'} />
                <text y="1.5" textAnchor="middle" fontSize="9" fontWeight="800" fill="#0b120e">{tag}</text>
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
        {/* alıcı */}
        {target && (
          <g key={`${s.day}-${win}`} className="gs-buyer" style={{ ['--tx' as string]: `${xOf(target.i) + 20 * k + 8}px` }}>
            <circle cx="0" cy={BASE - 30} r="4" fill="#e0b48a" />
            <rect x="-4" y={BASE - 26} width="8" height="13" rx="3" fill="#3f6fb0" />
            <rect x="-3.5" y={BASE - 14} width="3" height="10" fill="#2a2f3a" className="leg l" />
            <rect x="0.5" y={BASE - 14} width="3" height="10" fill="#2a2f3a" className="leg r" />
          </g>
        )}
      </svg>
      <div className="gs-cap">
        {leaving ? <><b>{leaving.v.title}</b> yeni sahibiyle yola çıktı</> : target ? <>Bir alıcı <b>{target.v.title}</b> için bakıyor</> : vehicles.length ? <>{vehicles.length}/{capacity} araç vitrinde{win < 0 ? ' · alıcılar 11, 14 ve 17 civarı uğrar' : ''}</> : <>Vitrin boş: oto pazarından araç bul</>}
      </div>
    </div>
  );
}
