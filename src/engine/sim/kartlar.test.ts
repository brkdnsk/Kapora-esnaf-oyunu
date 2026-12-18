import { it } from 'vitest';
import { newTracker, playGame } from './bot';

/**
 * Kart diyeti ölçümü: usta bot SIM_DAYS günlük (varsayılan 60) oyunlarda hangi kartı günde kaç kez görüyor.
 * SIM_N oyun (varsayılan 60). Çıktı: kart/gün, aynı kartın 7 gün içinde yeniden gelme oranı,
 * otomatik kurala dönmüş kartların sorulmadan uygulanma sayısı ve en sık 15 kart.
 */
const N = Number(process.env.SIM_N ?? 60);
const SEASONS = Math.ceil(Number(process.env.SIM_DAYS ?? 60) / 30);
it('kart sıklığı', () => {
  const cards: Record<string, number> = {};
  let days = 0, total = 0, repeat = 0, auto = 0;
  for (let g = 0; g < N; g++) {
    const t = newTracker();
    t.cards = {};
    t.cardDays = {};
    const s = playGame(7000 + g, 'usta', 'normal', t, 30000, SEASONS, SEASONS > 1);
    days += s.day;
    for (const [k, n] of Object.entries(t.cards)) { cards[k] = (cards[k] ?? 0) + n; total += n; }
    for (const ds of Object.values(t.cardDays)) for (let i = 1; i < ds.length; i++) if (ds[i] - ds[i - 1] <= 7) repeat++;
    auto += Object.values((s as { rules?: Record<string, { n?: number }> }).rules ?? {}).reduce((a, r) => a + (r.n ?? 0), 0);
  }
  const top = Object.entries(cards).sort((a, b) => b[1] - a[1]);
  const top5 = top.slice(0, 5).reduce((a, [, n]) => a + n, 0);
  console.log(`[kartlar] ${N} oyun · ${days} gün · kart/gün ${(total / days).toFixed(2)} · 7 gün içinde aynı kart %${Math.round((repeat / total) * 100)} · sorulmadan kural ${(auto / days).toFixed(2)}/gün · çeşit ${top.length} · ilk 5 payı %${Math.round((top5 / total) * 100)}`);
  console.log(top.slice(0, 15).map(([k, n]) => `  ${k.padEnd(24)} ${(n / days).toFixed(3)}/gün  %${((n / total) * 100).toFixed(1)}`).join('\n'));
}, 900000);
