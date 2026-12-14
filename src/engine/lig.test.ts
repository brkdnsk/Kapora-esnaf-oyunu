import { describe, expect, it } from 'vitest';
import { getEventView, newGame, step, lig } from './index';
import type { GameState } from './types';
import { quiet } from './testkit';

function nextDay(s: GameState) {
  for (let i = 0; i < 400 && s.phase !== 'dayEnd'; i++) {
    if (s.negotiation) s = step(s, { type: s.negotiation.result ? 'NEG_CLOSE' : 'NEG_LEAVE' });
    else if (s.activeEvent) s = step(s, { type: 'RESOLVE', choice: Math.max(0, getEventView(s)!.choices.findIndex((c) => !c.disabled)) });
    else s = step(s, { type: 'END_DAY' });
  }
  return step(s, { type: 'START_NEXT_DAY' });
}

describe('mahalle ligi', () => {
  it('kurulur, her gün bir maç oynanır, 15 maç sonra şampiyon çıkar', () => {
    let s = quiet(newGame(5));
    s.day = 2;
    s.cash = 100000;
    expect(lig.canStartLig(s)).toBeNull();
    s = step(s, { type: 'LIG_START' });
    expect(s.lig?.fix.length).toBe(15);
    expect(s.cash).toBe(100000 - lig.LIG_COST + lig.LIG_FEE * 6);
    // her takım 5 maç: herkes herkesle bir kez
    const pairs = new Set(s.lig!.fix.map((f) => [f.h, f.a].sort().join('-')));
    expect(pairs.size).toBe(15);
    for (let d = 0; d < 22 && !s.lig!.done && s.phase !== 'over'; d++) s = nextDay(s);
    expect(s.lig!.done).toBe(true);
    const t = lig.table(s);
    expect(t.reduce((a, r) => a + r.o, 0)).toBe(30);
    expect(s.lig!.history[0].champ).toBe(t[0].name);
    // görünür kazanç: maçlar + seyirci + sponsor toplanır; bir hafta talep artışı
    expect(s.lig!.earn!).toBeGreaterThan(15 * lig.ligCrowd(1) + lig.ligSponsor(1));
    expect(s.lig!.buzzUntil).toBeGreaterThanOrEqual(s.day);
    expect(lig.ligDemandMul(s)).toBe(lig.LIG_BUZZ);
  });
});
