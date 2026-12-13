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

export function Crest({ name, color, size = 44, shape = 'kalkan', accent }: { name: string; color?: string; size?: number; shape?: 'kalkan' | 'yuvarlak' | 'eski'; accent?: string }) {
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
      <text x="20" y="30" textAnchor="middle" fontFamily="Barlow Condensed, sans-serif" fontWeight="800" fontSize={initials(name).length > 1 ? 13.5 : 16} fill={ink}>
        {initials(name)}
      </text>
    </svg>
  );
}
