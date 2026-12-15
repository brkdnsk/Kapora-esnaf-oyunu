import type { CSSProperties } from 'react';

/**
 * Sahanın etrafındaki mahalle: gökyüzü, ufuk çizgisi, dükkân sokağı, yol ve hava.
 * Sokak hep y = 0 çizgisinde biter; sahne uzadıkça gökyüzü yukarı doğru açılır.
 */
export const W = 360;

type RGB = [number, number, number];
const hex = (h: string): RGB => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as RGB;
export const mix = (a: string, b: string, t: number) => {
  const x = hex(a), y = hex(b);
  return `rgb(${x.map((v, i) => Math.round(v + (y[i] - v) * t)).join(',')})`;
};
/** Saat → gökyüzünün üstü, ufku ve karanlık (0 gündüz, 1 gece) */
const SKY: [number, string, string, number][] = [
  [7 * 60, '#5d8fb5', '#ffd9a0', 0.12],
  [10 * 60, '#4f9fd6', '#cfeaf2', 0],
  [16 * 60, '#4a93c9', '#d8ebe6', 0],
  [17 * 60 + 45, '#3f5f93', '#ffb066', 0.22],
  [19 * 60, '#1b2a4f', '#c96a55', 0.58],
  [20 * 60 + 30, '#0b1430', '#26345c', 0.78],
  [24 * 60, '#070d20', '#16203f', 0.84],
];
export function skyAt(min: number) {
  let i = 0;
  while (i < SKY.length - 2 && min > SKY[i + 1][0]) i++;
  const a = SKY[i], b = SKY[i + 1];
  const t = Math.max(0, Math.min(1, (min - a[0]) / (b[0] - a[0])));
  return { top: mix(a[1], b[1], t), low: mix(a[2], b[2], t), dark: a[3] + (b[3] - a[3]) * t };
}

/** Uzaktaki apartmanlar: [x, genişlik, yükseklik] */
const BLOCKS: [number, number, number][] = [[-6, 34, 62], [30, 26, 84], [58, 36, 54], [130, 30, 70], [162, 24, 92], [188, 38, 60], [262, 30, 76], [294, 26, 58], [322, 42, 88]];

export function Sky({ y0, min }: { y0: number; min: number }) {
  const sky = skyAt(min);
  const day = min < 18 * 60 + 40;
  // güneş sabah soldan doğar, akşam sağda alçalır; sonra ay çıkar
  const t = day ? (min - 420) / (18 * 60 + 40 - 420) : (min - (18 * 60 + 40)) / 400;
  const x = 24 + t * 312;
  const peak = Math.min(150, -y0 - 24);
  const y = -62 - Math.sin(Math.PI * Math.max(0.04, Math.min(0.96, t))) * Math.max(0, peak - 50);
  return (
    <g className="w-sky">
      <defs>
        <linearGradient id="w-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={sky.top} />
          <stop offset="1" stopColor={sky.low} />
        </linearGradient>
        <radialGradient id="w-glow"><stop offset="0" stopColor={day ? '#fff2c4' : '#dfe8ff'} stopOpacity="0.75" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></radialGradient>
      </defs>
      <rect x="-40" y={y0 - 4} width={W + 80} height={-y0 + 8} fill="url(#w-sky)" />
      {sky.dark > 0.5 && Array.from({ length: 26 }, (_, i) => (
        <circle key={i} className="star" cx={(i * 83 + 17) % W} cy={-95 - ((i * 47) % Math.max(20, -y0 - 95))} r={i % 4 ? 0.7 : 1.1} fill="#fff" opacity={(sky.dark - 0.4) * 1.6} style={{ ['--i' as string]: i } as CSSProperties} />
      ))}
      <circle cx={x} cy={y} r="34" fill="url(#w-glow)" />
      <circle cx={x} cy={y} r={day ? 11 : 9} fill={day ? '#ffe28a' : '#eef3ff'} />
      {!day && <circle cx={x + 4} cy={y - 2} r="8" fill={sky.top} opacity="0.9" />}
      {[[0, -118, 1], [1, -160, 1.3], [2, -205, 0.9]].map(([i, cy, k]) => (
        <g key={i} className="cloud" style={{ ['--i' as string]: i } as CSSProperties} opacity={0.75 - sky.dark * 0.65}>
          <path transform={`translate(0 ${cy}) scale(${k})`} d="M0,10 a8,8 0 0 1 8,-9 a11,11 0 0 1 20,-2 a9,9 0 0 1 14,11 z" fill="#fff" />
        </g>
      ))}
      {/* apartmanlar ve cami */}
      {BLOCKS.map(([bx, w, h], i) => (
        <g key={i}>
          <rect x={bx} y={-h - 30} width={w} height={h + 30} fill={mix('#8fa8b4', '#131c30', sky.dark)} />
          <rect x={bx + w * 0.3} y={-h - 35} width="6" height="5" fill={mix('#7d95a1', '#0f1728', sky.dark)} />
          {Array.from({ length: Math.floor(h / 11) * 2 }, (_, k) => {
            const lit = sky.dark > 0.35 && (i * 5 + k * 7) % 3 !== 0;
            return <rect key={k} x={bx + 5 + (k % 2) * (w - 15)} y={-h - 24 + Math.floor(k / 2) * 11} width="5" height="5.5" fill={lit ? '#ffd778' : mix('#bcd0d8', '#1c2740', sky.dark)} opacity={lit ? 0.9 : 0.7} />;
          })}
        </g>
      ))}
      <g fill={mix('#7f99a6', '#0f1728', sky.dark)}>
        <path d="M222,-30 v-34 q18,-30 36,0 v34 z" />
        <path d="M214,-30 v-72 l3,-13 l3,13 v72 z" />
        <rect x="212.5" y="-88" width="9" height="3" />
      </g>
    </g>
  );
}

export interface Shop { id: string; x: number; w: number; label: string; color: string; open: boolean; cars?: number }

/** Dükkân sokağı: açık olanın ışığı yanar, olmayanın kepengi iniktir */
export function Street({ shops, min, onPick }: { shops: Shop[]; min: number; onPick?: (id: string) => void }) {
  const { dark } = skyAt(min);
  const lit = dark > 0.35;
  return (
    <g className="w-street">
      <rect x="-40" y="-6" width={W + 80} height="10" fill={mix('#c4bda9', '#2a3140', dark)} />
      <rect x="-40" y="4" width={W + 80} height="13" fill={mix('#6d7378', '#1a202c', dark)} />
      <path d={`M-40,10.5 H${W + 40}`} stroke="#fff" strokeOpacity="0.4" strokeWidth="1" strokeDasharray="8 8" />
      {shops.map((b) => {
        const h = b.id === 'galeri' ? 46 : 40;
        const wall = b.open ? mix('#efe3c8', '#4b4a57', dark) : mix('#b3b0a6', '#2b3140', dark);
        return (
          <g key={b.id} className={`shop ${b.open ? 'open' : 'shut'}`} onClick={() => onPick?.(b.id)}>
            <rect x={b.x} y={-h} width={b.w} height={h} rx="2" fill={wall} />
            <rect x={b.x - 1.5} y={-h - 3} width={b.w + 3} height="4" rx="1" fill={mix('#8b5a3c', '#3a2a2c', dark)} />
            {/* tabela */}
            <rect x={b.x + 3} y={-h + 4} width={b.w - 6} height="12" rx="2" fill={b.open ? b.color : mix('#8d8f8c', '#394050', dark)} />
            <text x={b.x + b.w / 2} y={-h + 13} textAnchor="middle" className="w-sign" fill={b.open ? '#fff' : '#d5d8dc'}>{b.label}</text>
            {b.open ? (
              <>
                <path d={`M${b.x + 1},${-h + 18} h${b.w - 2} l3,6 h-${b.w + 4} z`} fill={b.color} opacity="0.9" />
                <rect x={b.x + 4} y={-h + 25} width={b.w - 20} height={h - 29} rx="1" fill={lit ? '#ffdf94' : '#9fc7d6'} />
                <rect x={b.x + b.w - 13} y={-h + 25} width="9" height={h - 25} rx="1" fill={lit ? '#f7c86a' : '#5f7f8c'} />
                {Array.from({ length: Math.min(3, b.cars ?? 0) }, (_, i) => <MiniCar key={i} x={b.x + 8 + i * 30} y={-6} color={['#c9ced3', '#e8473c', '#3f8fe8'][i]} />)}
                {lit && <ellipse cx={b.x + b.w / 2} cy="0" rx={b.w / 2} ry="5" fill="#ffdf94" opacity="0.22" />}
              </>
            ) : (
              Array.from({ length: Math.floor((h - 21) / 4) }, (_, i) => <rect key={i} x={b.x + 5} y={-h + 20 + i * 4} width={b.w - 10} height="3" fill={mix('#9a9c99', '#3a4152', dark)} />)
            )}
          </g>
        );
      })}
      {/* ağaçlar, yayalar, geçen araba */}
      {[3, 78, 206, 356].map((x, i) => (
        <g key={i} className="tree" style={{ ['--i' as string]: i } as CSSProperties}>
          <rect x={x - 1} y="-12" width="2.4" height="12" fill={mix('#6b4a30', '#231d20', dark)} />
          <circle cx={x} cy="-17" r="8" fill={mix('#4e9a4b', '#173027', dark)} />
          <circle cx={x + 4} cy="-13" r="5.5" fill={mix('#3f8640', '#12271f', dark)} />
        </g>
      ))}
      {[['#ff6355', 0], ['#5fb3ff', 1], ['#f3c94b', 2]].map(([c, i]) => (
        <g key={i} className="walker" style={{ ['--i' as string]: i } as CSSProperties}>
          <rect x="-2" y="-7" width="4" height="7" rx="1.6" fill={c as string} /><circle cx="0" cy="-9" r="2" fill="#e8c39e" />
        </g>
      ))}
      <g className="w-car"><MiniCar x={0} y={13} color="#f3c94b" lights={lit} /></g>
    </g>
  );
}

function MiniCar({ x, y, color, lights }: { x: number; y: number; color: string; lights?: boolean }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <path d="M1,0 v-5 q0,-1.5 2,-1.5 h2.5 l3,-4 h8 l4,4 h3 q2.5,0.4 2.5,3 v3.5 z" fill={color} stroke="#0005" strokeWidth="0.5" />
      <path d="M7,-6.6 l2.2,-2.9 h3 v2.9 z M13.2,-9.5 h3 l2.8,2.9 h-5.8 z" fill="#22323c" />
      <circle cx="6.5" cy="0" r="2.4" fill="#15181a" /><circle cx="20" cy="0" r="2.4" fill="#15181a" />
      {lights && <path d="M26,-4 l22,-4 v10 z" fill="#ffe9a8" opacity="0.35" />}
    </g>
  );
}

/** Yağmur ve kar: sahnenin üstünde hafif katman */
export function Weather({ kind }: { kind: 'yagmur' | 'kar' | null }) {
  return kind ? <div className={`weather ${kind}`} aria-hidden /> : null;
}
