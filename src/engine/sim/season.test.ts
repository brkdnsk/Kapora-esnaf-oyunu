import { it } from 'vitest';
import { newTracker, playGame } from './bot';
import { netWorth } from '../systems/finance';
import { chapterNo } from '../systems/career';

// 2. sezon: 1. sezonu kazanan usta bot 2. sezonu de kazanabiliyor mu?
it('sezon 2', () => {
  for (const d of ['kolay', 'normal', 'zor'] as const) {
    let s1 = 0, s2won = 0, s2lost = 0;
    const nets: number[] = [];
    const n = Number(process.env.SIM_N ?? 60);
    for (let i = 0; i < n; i++) {
      const s = playGame(3000 + i, 'usta', d, newTracker(), 30000, 2);
      if (chapterNo(s) >= 2 || (s.season ?? 1) >= 2 && s.phase !== 'over' && chapterNo(s) >= 2) {
        s1++;
        if (chapterNo(s) >= 3 && s.phase !== 'over') s2won++; else s2lost++;
        nets.push(netWorth(s));
      }
    }
    nets.sort((a, b) => a - b);
    console.log(`[${d}] 1. sezonu geçen %${Math.round((s1 / n) * 100)} · bunların 2. sezonu kazanan %${Math.round((s2won / Math.max(1, s1)) * 100)} · 2. sezon sonu net medyan ${Math.round((nets[Math.floor(nets.length / 2)] ?? 0) / 1000)}B`);
  }
});
