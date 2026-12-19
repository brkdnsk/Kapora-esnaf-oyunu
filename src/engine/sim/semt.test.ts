import { it } from 'vitest';
import { newGame, tasinma } from '../index';
import type { DistrictId, Legacy } from '../types';
import { newTracker, playFrom, statsOf } from './bot';

/**
 * Semt dengesi: her semtte ilk 30 gün, ortalama bir mirasla (güven +4, 15 bin sermaye, bir sadık takım).
 * SIM_N=200 SIM_DIFF=normal npx vitest run src/engine/sim/semt.test.ts --exclude ".claude/**"
 */
const N = Number(process.env.SIM_N ?? 100);
const D = (process.env.SIM_DIFF ?? 'normal') as 'kolay' | 'normal' | 'zor';

it('semt dengesi', () => {
  for (const id of tasinma.DISTRICT_ORDER as DistrictId[]) {
    const out: { won: boolean; net: number; income: number }[] = [];
    for (let i = 0; i < N; i++) {
      const seed = 5000 + i;
      let L: Legacy | undefined;
      if (id !== 'carsi') {
        const base = newGame(seed, D, 'Elif', [], false);
        const t = base.pitch.teams.find((x) => x.id === 't1')!;
        L = { from: 'carsi', to: id, trust: 4, capital: 15000, teams: [{ ...t, satisfaction: 70 }], history: [] };
      }
      const s0 = newGame(seed, D, 'Elif', [], false, L);
      const tr = newTracker();
      const s = playFrom(s0, 'usta', tr, 30000, 1);
      const st = statsOf(s, tr);
      out.push({ won: st.won, net: st.netWorth, income: s.ledger.tx.filter((x) => x.category === 'saha' && x.amount > 0).reduce((a, x) => a + x.amount, 0) / 7 });
    }
    const nets = out.map((o) => o.net).sort((a, b) => a - b);
    const k = (x: number) => `${Math.round(x / 1000)}B`;
    console.log(`[${D}/${id}] kazanma %${Math.round((out.filter((o) => o.won).length / N) * 100)} · net medyan ${k(nets[Math.floor(N / 2)])} (p10 ${k(nets[Math.floor(N * 0.1)])}, p90 ${k(nets[Math.floor(N * 0.9)])}) · son hafta saha geliri/gün ${k(out.reduce((a, o) => a + o.income, 0) / N)}`);
  }
}, 900000);
