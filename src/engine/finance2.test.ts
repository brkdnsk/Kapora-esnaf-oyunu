import { describe, expect, it } from 'vitest';
import { newGame } from './state';
import { step } from './reducer';
import { addNote, canDiscount, discountCash } from './systems/finance';
import { DEFS } from './events';

describe('senet kırdırma', () => {
  it('alacak senedi iskontoyla nakde döner, kapanır', () => {
    let s = newGame(3, 'normal');
    s.minute = 10 * 60;
    const n = addNote(s, { direction: 'alacak', amount: 50000, dueDay: s.day + 8, counterparty: 'Test', reason: 'x', defaultRisk: 0.2 });
    expect(canDiscount(s, n)).toBeNull();
    const want = discountCash(s, n);
    expect(want).toBeLessThan(50000);
    expect(want).toBeGreaterThan(30000);
    const cash = s.cash;
    s = step(s, { type: 'NOTE_DISCOUNT', id: n.id });
    expect(s.cash).toBe(cash + want);
    expect(s.ledger.notes.find((x) => x.id === n.id)!.status).toBe('odendi');
    expect(step(s, { type: 'NOTE_DISCOUNT', id: n.id })).toBe(s);
  });

  it('sarraf gece kapalı', () => {
    const s = newGame(3, 'normal');
    s.minute = 22 * 60;
    const n = addNote(s, { direction: 'alacak', amount: 10000, dueDay: s.day + 5, counterparty: 'T', reason: 'x' });
    expect(canDiscount(s, n)).toBeTruthy();
  });
});

describe('riskli kartlar', () => {
  it('her seçenek çalışır, bedava bir çıkış var', () => {
    for (const id of ['risk_ihale', 'risk_ortaklik', 'risk_reklam', 'risk_cay', 'risk_arsa']) {
      const def = DEFS[id];
      expect(def).toBeTruthy();
      const s = newGame(5, 'normal');
      s.cash = 500000;
      s.rhythm = { last: 0, day: 1, opps: [], buyerDay: 0 };
      const ch = def.choices({}, s);
      expect(ch.some((c) => !c.disabled && !/\d/.test(c.label))).toBe(true);
      for (const c of ch) {
        const c2 = structuredClone(s);
        if (!c.disabled) c.apply(c2);
      }
    }
  });
});
