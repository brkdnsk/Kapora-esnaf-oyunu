/** Kulüp arması: kalkan, yarım parlaklık, baş harfler. Rakipler için renk addan türetilir. */
export function teamColor(name: string) {
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) % 360;
  return `hsl(${h} 52% 44%)`;
}

export function inkFor(color: string) {
  const m = /^#([0-9a-f]{6})$/i.exec(color);
  if (!m) return '#fff';
  const n = parseInt(m[1], 16);
  const l = (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
  return l > 0.62 ? '#14110a' : '#fff';
}

export const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toLocaleUpperCase('tr'))
    .join('');

/** Arma sembolleri (40x46 kutuda, ortası 20,26) */
export const SYMBOLS: Record<string, (ink: string) => JSX.Element> = {
  yildiz: (ink) => <path d="M20 15 L22.9 22.4 L30.8 22.8 L24.7 27.8 L26.7 35.5 L20 31.2 L13.3 35.5 L15.3 27.8 L9.2 22.8 L17.1 22.4 Z" fill={ink} />,
  simsek: (ink) => <path d="M23 14 L13 28 H19.5 L17 38 L27.5 23 H21 Z" fill={ink} />,
  top: (ink) => <g><circle cx="20" cy="26" r="9" fill={ink} /><path d="M20 21.5 L24.2 24.6 L22.6 29.5 H17.4 L15.8 24.6 Z" fill="#00000088" /></g>,
  tac: (ink) => <path d="M11 33 V20 L16 25.5 L20 17 L24 25.5 L29 20 V33 Z" fill={ink} />,
  dalga: (ink) => <g fill="none" stroke={ink} strokeWidth="2.6" strokeLinecap="round"><path d="M10 22 q2.5 -3 5 0 t5 0 t5 0 t5 0" /><path d="M10 28 q2.5 -3 5 0 t5 0 t5 0 t5 0" /><path d="M10 34 q2.5 -3 5 0 t5 0 t5 0 t5 0" /></g>,
  kartal: (ink) => <path d="M20 21 C15 15 8 16 5 20 C10 20 13 22 15 25 C12 26 10 28 9 31 C13 30 17 30 20 34 C23 30 27 30 31 31 C30 28 28 26 25 25 C27 22 30 20 35 20 C32 16 25 15 20 21 Z" fill={ink} />,
};

export function Crest({ name, color, size = 44, shape = 'kalkan', accent, symbol }: { name: string; color?: string; size?: number; shape?: 'kalkan' | 'yuvarlak' | 'eski'; accent?: string; symbol?: string }) {
  const c = color ?? teamColor(name);
  const ink = inkFor(c);
  const body = shape === 'yuvarlak'
    ? 'M20 3 A19 19 0 1 1 19.99 3 Z'
    : shape === 'eski'
      ? 'M3 3 H37 V30 Q37 36 31 37 L20 44 L9 37 Q3 36 3 30 Z'
      : 'M20 1.5 L37.5 7.5 V22 C37.5 33.5 30 40.6 20 44.5 C10 40.6 2.5 33.5 2.5 22 V7.5 Z';
  return (
    <svg className="crest-svg" viewBox="0 0 40 46" width={size} height={(size * 46) / 40} aria-hidden>
      <path d={body} fill={c} stroke={accent ?? '#00000055'} strokeWidth={accent ? 2.4 : 1.5} />
      {shape === 'kalkan' && <path d="M20 5 L34 9.8 V22 C34 31.6 28 37.2 20 40.6 Z" fill="#ffffff" opacity="0.16" />}
      {shape !== 'yuvarlak' && <path d="M3 13 H37" stroke={accent ?? ink} strokeOpacity={accent ? 0.8 : 0.25} strokeWidth="2" />}
      {symbol && SYMBOLS[symbol] ? SYMBOLS[symbol](ink) : (
        <text x="20" y="30" textAnchor="middle" fontFamily="Barlow Condensed, sans-serif" fontWeight="800" fontSize={initials(name).length > 1 ? 13.5 : 16} fill={ink}>
          {initials(name)}
        </text>
      )}
    </svg>
  );
}
