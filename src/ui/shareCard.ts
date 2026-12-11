import { career, DIFFICULTY, finance, life, money, type GameState } from '../engine';

/** Bitiş ekranı için paylaşılabilir görsel: sonuç, rakamlar ve "Hikâyen" satırları */
export async function makeShareCard(s: GameState): Promise<Blob | null> {
  const o = s.outcome;
  if (!o || typeof document === 'undefined') return null;
  const W = 1080, H = 1350;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d');
  if (!g) return null;
  const font = (w: number, px: number) => `${w} ${px}px 'Barlow Condensed', Barlow, system-ui, sans-serif`;

  // zemin
  const bg = g.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, o.won ? '#fff4dc' : '#f6e9e6');
  bg.addColorStop(1, '#f3ece0');
  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);

  // rozet
  g.fillStyle = '#e9a23b';
  roundRect(g, 80, 80, 200, 64, 18);
  g.fill();
  g.fillStyle = '#2a2117';
  g.font = font(800, 30);
  g.fillText('ESNAF', 122, 124);

  g.fillStyle = '#2a2117';
  g.font = font(800, 76);
  wrap(g, o.title, 80, 260, W - 160, 84);

  g.fillStyle = '#7a6a58';
  g.font = font(500, 34);
  const sub = `${DIFFICULTY[s.difficulty ?? 'normal'].label} · ${finance.season(s)}. bölüm · ${career.rankOf(s).name}`;
  g.fillText(sub, 80, 400);

  // rakamlar
  const kpis: [string, string][] = [
    ['Net durum', money(o.netWorth)],
    ['Gün', String(s.day)],
    ['Protesto', String(s.protests)],
  ];
  kpis.forEach(([k, v], i) => {
    const x = 80 + i * 315;
    g.fillStyle = '#ffffffcc';
    roundRect(g, x, 450, 290, 150, 26);
    g.fill();
    g.fillStyle = '#7a6a58';
    g.font = font(600, 28);
    g.fillText(k, x + 26, 500);
    g.fillStyle = i === 0 ? (o.netWorth >= 0 ? '#2e8b57' : '#c0392b') : '#2a2117';
    g.font = font(800, i === 0 ? 40 : 54);
    g.fillText(v, x + 26, 570);
  });

  // hikâye
  g.fillStyle = '#7a6a58';
  g.font = font(800, 28);
  g.fillText('HİKÂYEN', 80, 680);
  let y = 740;
  for (const l of life.storyLines(s).slice(0, 6)) {
    g.fillStyle = l.tone === 'good' ? '#2e8b57' : l.tone === 'bad' ? '#c0392b' : '#9a8b78';
    g.beginPath();
    g.arc(96, y - 12, 9, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#2a2117';
    g.font = font(500, 36);
    y = wrap(g, l.text, 128, y, W - 210, 46) + 26;
    if (y > H - 170) break;
  }

  g.fillStyle = '#7a6a58';
  g.font = font(600, 30);
  g.fillText('Sen kaç gün dayanırsın?  brkdnsk.github.io/Kapora-esnaf-oyunu', 80, H - 80);

  return new Promise((res) => c.toBlob((b) => res(b), 'image/png'));
}

function roundRect(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

/** Satır kaydırarak yazar; son satırın y'sini döndürür */
function wrap(g: CanvasRenderingContext2D, text: string, x: number, y: number, max: number, lh: number) {
  let line = '';
  for (const w of text.split(' ')) {
    const t = line ? `${line} ${w}` : w;
    if (g.measureText(t).width > max && line) {
      g.fillText(line, x, y);
      line = w;
      y += lh;
    } else line = t;
  }
  if (line) g.fillText(line, x, y);
  return y;
}
