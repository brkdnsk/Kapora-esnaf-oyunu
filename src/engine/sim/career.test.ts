import { it } from 'vitest';
import { newTracker, playGame } from './bot';
import { netWorth } from '../systems/finance';
import { bizCount, rankOf } from '../systems/career';

// Kariyer yolu: usta bot kaçıncı bölüme kadar gidiyor, hangi rütbeye çıkıyor?
it('kariyer', () => {
  for (const d of ['kolay', 'normal', 'zor'] as const) {
    const n = Number(process.env.SIM_N ?? 40);
    const reached = [0, 0, 0, 0, 0];
    const ranks: Record<string, number> = {};
    const fails: string[] = [];
    let s1won = 0;
    for (let i = 0; i < n; i++) {
      const s = playGame(5000 + i, 'usta', d, newTracker(), 30000, 4);
      const sn = s.season ?? 1;
      const cleared = s.outcome?.won ? sn : sn - 1;
      for (let k = 0; k < cleared; k++) reached[k]++;
      if (cleared >= 1) s1won++;
      ranks[rankOf(s).name] = (ranks[rankOf(s).name] ?? 0) + 1;
      if (!s.outcome?.won && sn >= 3) fails.push(`S${sn} net ${Math.round(netWorth(s) / 1000)}B biz ${bizCount(s)}`);
    }
    console.log(`[${d}] bölüm geçme %: ${reached.slice(0, 4).map((r, i) => `B${i + 1} ${Math.round((r / n) * 100)}`).join(' · ')} | rütbe: ${JSON.stringify(ranks)}`);
    if (fails.length) console.log(`   kayıplar(S3+): ${fails.slice(0, 8).join(' | ')}`);
  }
});
