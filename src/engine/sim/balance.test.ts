import { it } from 'vitest';
import { playGame } from './bot';
import { finance } from '../index';

it('denge raporu', () => {
  for (const policy of ['pasif', 'akilli'] as const) {
    const N = 300;
    let wins = 0, icra = 0, days = 0, nw = 0, matches = 0;
    for (let i = 0; i < N; i++) {
      const s = playGame(1000 + i, policy);
      if (s.outcome?.won) wins++;
      if (s.protests >= 2) icra++;
      days += s.day;
      nw += finance.netWorth(s);
    }
    console.log(`[${policy}] kazanma %${((wins / N) * 100).toFixed(0)} · icra %${((icra / N) * 100).toFixed(0)} · ort. gün ${(days / N).toFixed(1)} · ort. net ${Math.round(nw / N).toLocaleString('tr-TR')} ₺`);
  }
}, 120000);
