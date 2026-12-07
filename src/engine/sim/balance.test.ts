import { it } from 'vitest';
import { fmtReport, simulate } from './bot';

const N = Number(process.env.SIM_N ?? 120);
const DIFFS = (process.env.SIM_DIFF ?? 'normal').split(',') as ('kolay' | 'normal' | 'zor')[];

it('denge raporu', () => {
  for (const d of DIFFS) for (const p of ['pasif', 'usta'] as const) console.log(fmtReport(simulate(p, d, N)));
}, 600000);
