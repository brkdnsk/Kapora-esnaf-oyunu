import { describe, expect, it } from 'vitest';
import { getEventView, newGame, step } from './index';
import { playGame } from './sim/bot';

describe('motor', () => {
  it('aynı tohum aynı oyunu üretir', () => {
    const a = playGame(42);
    const b = playGame(42);
    expect(a.cash).toBe(b.cash);
    expect(a.log.map((l) => l.text)).toEqual(b.log.map((l) => l.text));
  });

  it('bir gün akar, kapanış raporu çıkar', () => {
    let s = newGame(7);
    for (let i = 0; i < 500 && s.phase === 'playing'; i++) {
      if (s.negotiation) s = step(s, s.negotiation.result ? { type: 'NEG_CLOSE' } : { type: 'NEG_LEAVE' });
      else s = s.activeEvent ? step(s, { type: 'RESOLVE', choice: 0 }) : step(s, { type: 'END_DAY' });
    }
    expect(s.phase).toBe('dayEnd');
    expect(s.report?.day).toBe(1);
    s = step(s, { type: 'START_NEXT_DAY' });
    expect(s.day).toBe(2);
    expect(s.minute).toBe(480);
  });

  it('olay açıkken başka aksiyon yapılamaz', () => {
    let s = newGame(3);
    for (let i = 0; i < 200 && !s.activeEvent; i++) s = step(s, { type: 'TICK', minutes: 30 });
    if (!s.activeEvent) return;
    const before = s.minute;
    const after = step(s, { type: 'TICK', minutes: 60 });
    expect(after.minute).toBe(before);
    expect(getEventView(after)?.choices.length).toBeGreaterThan(0);
  });

  it('30 gün çökmeden biter', () => {
    for (const seed of [1, 2, 3, 4, 5]) {
      const s = playGame(seed);
      expect(s.phase).toBe('over');
      expect(s.outcome).not.toBeNull();
    }
  });
});

describe('zorluk', () => {
  it('zorluk başlangıç kasasını ve senetleri değiştirir', async () => {
    const { newGame: ng } = await import('./index');
    const k = ng(1, 'kolay');
    const z = ng(1, 'zor');
    expect(k.cash).toBeGreaterThan(z.cash);
    const debt = (s: typeof k) => s.ledger.notes.filter((n) => n.direction === 'borc').reduce((a, n) => a + n.amount, 0);
    expect(debt(k)).toBeLessThan(debt(z));
    expect(z.difficulty).toBe('zor');
  });
});
