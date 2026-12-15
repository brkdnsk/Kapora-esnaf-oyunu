import { describe, expect, it } from 'vitest';
import { getEventView, kulup, newGame, step, type GameState } from './index';

function day(s: GameState): GameState {
  for (let i = 0; i < 400 && s.phase === 'playing'; i++) {
    if (s.negotiation) s = step(s, s.negotiation.result ? { type: 'NEG_CLOSE' } : { type: 'NEG_LEAVE' });
    else if (s.activeEvent) s = step(s, { type: 'RESOLVE', choice: Math.max(0, getEventView(s)!.choices.findIndex((c) => !c.disabled)) });
    else s = step(s, { type: 'END_DAY' });
  }
  return s.phase === 'dayEnd' ? step(s, { type: 'START_NEXT_DAY' }) : s;
}

describe('kulüp ve lig', () => {
  it('tribünsüz kurulamaz; kurulunca 14 kişilik kadro ve 8 takımlı lig', () => {
    let s = newGame(11);
    s.cash = 3_000_000;
    expect(kulup.canFound(s)).toMatch(/tribün/);
    // tribünsüz erken kuruluş: 8. gün, ucuz, zayıf ve az kadro
    const e = structuredClone(s);
    e.day = kulup.CLUB_EARLY_DAY; e.trust = 50; e.activeEvent = null; e.eventQueue = [];
    expect(kulup.canFound(e)).toBeNull();
    const c0 = e.cash;
    const ef = step(e, { type: 'CLUB_FOUND', name: 'Mahallespor', color: '#f3c94b' });
    expect(c0 - ef.cash).toBe(kulup.FOUND_COST_EARLY);
    expect(ef.club!.players.length).toBe(12);
    s.pitch.extras = { tribun: { level: 1, condition: 100 } };
    s = step(s, { type: 'CLUB_FOUND', name: 'Dayıspor', color: '#f3c94b' });
    expect(s.club!.players.length).toBe(14);
    expect(s.club!.table.length).toBe(8);
    expect(s.club!.fixtures.length).toBe(56);
  });

  it('maç günleri oynanır, 14 hafta sonunda lig yenilenir; transfer çalışır', () => {
    let s = newGame(12);
    s.cash = 5_000_000;
    s.pitch.extras = { tribun: { level: 2, condition: 100 } };
    s = step(s, { type: 'CLUB_FOUND', name: 'Dayıspor', color: '#f3c94b' });
    const target = s.club!.market[0];
    s = step(s, { type: 'CLUB_BUY', id: target.id, haggle: false });
    expect(s.club!.players.some((p) => p.id === target.id)).toBe(true);
    for (let d = 0; d < 54 && s.phase !== 'over'; d++) { s.cash = Math.max(s.cash, 1_000_000); s = day(s); }
    expect(s.club!.history.length).toBeGreaterThanOrEqual(1);
    expect(s.ledger.tx.some((t) => t.category === 'kulup')).toBe(true);
  });
});

import { describe as dL, expect as eL, it as iL } from 'vitest';
import { kulup as kL, newGame as ngL, step as stL } from './index';
dL('tribün lideri', () => {
  iL('tutulur, harçlık alır, sakinleştirilir; risk yenilgide ve sinirde artar', () => {
    let s = ngL(5);
    s.day = 12; s.trust = 60; s.cash = 200_000; s.activeEvent = null; s.eventQueue = [];
    kL.foundClub(s, 'Deneme', '#f3c94b');
    s = stL(s, { type: 'LIDER', op: 'hire' });
    eL(s.club!.lider).toBeTruthy();
    s.club!.lider!.heat = 70;
    s = stL(s, { type: 'LIDER', op: 'calm' });
    eL(s.club!.lider!.heat).toBe(40);
    eL(kL.liderRisk(80, true)).toBeGreaterThan(kL.liderRisk(10, false));
    s = stL(s, { type: 'LIDER', op: 'fire' });
    eL(s.club!.lider).toBeUndefined();
  });
});
