import { describe, expect, it } from 'vitest';
import { step, sube } from './index';
import { quiet, withGallery } from './testkit';
import type { GameState } from './types';

function withBranch(seed: number): GameState {
  const s = quiet(withGallery(seed));
  s.season = 2;
  s.cash = 500000;
  s.activeEvent = null;
  s.eventQueue = [];
  sube.openBranch(s, 'sahil', 'usta');
  return s;
}

describe('şube sözleşmeleri', () => {
  it('kiraya verilen şube her gün sabit kira öder (gecikirse ertesi gün toplu), saha daha hızlı yıpranır', () => {
    const s = withBranch(5);
    const b = s.branches![0];
    let t = step(s, { type: 'BRANCH_DEAL', id: b.id, deal: 'kira' });
    expect(t.branches![0].deal).toBe('kira');
    const lease = sube.leaseOf('sahil', 1);
    let got = 0;
    const kira: GameState = structuredClone(t);
    const maas: GameState = structuredClone(s);
    for (let d = 0; d < 10; d++) {
      sube.branchesDailyClose(kira);
      sube.branchesDailyClose(maas);
      got += kira.branches![0].lastNet;
    }
    expect(got + (kira.branches![0].leaseOwed ?? 0)).toBe(lease * 10);
    expect(kira.branches![0].condition).toBeLessThan(maas.branches![0].condition);
  });

  it('sözleşme haftada bir değişir', () => {
    const s = withBranch(6);
    const id = s.branches![0].id;
    const a = step(s, { type: 'BRANCH_DEAL', id, deal: 'yuzde' });
    expect(a.branches![0].deal).toBe('yuzde');
    const b = step(a, { type: 'BRANCH_DEAL', id, deal: 'kira' });
    expect(b).toBe(a);
    a.day += 7;
    expect(sube.canSetDeal(a, a.branches![0], 'kira')).toBeNull();
  });
});
