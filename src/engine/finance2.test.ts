import { describe, expect, it } from 'vitest';
import { withGallery } from './testkit';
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

describe('pazarlık dürüstlüğü', () => {
  it('son fiyat teklifsiz sorulamaz; sorulunca yarı yola iner', async () => {
    const { startBuy } = await import('./systems/negotiation');
    let s = withGallery(21, 'normal');
    s.cash = 5_000_000;
    const o = s.gallery.offers[0];
    startBuy(s, o.id);
    const before = s.negotiation!.current;
    expect(step(s, { type: 'NEG_LAST_PRICE' })).toBe(s);
    s = step(s, { type: 'NEG_OFFER', amount: Math.round(o.reservation * 0.7) });
    if (!s.negotiation || s.negotiation.result) return;
    s.negotiation.mood = 5;
    const cur = s.negotiation.current;
    s = step(s, { type: 'NEG_LAST_PRICE' });
    const r = o.reservation;
    expect(s.negotiation!.current).toBeGreaterThanOrEqual(r + (cur - r) * 0.5 - 1000);
    expect(before).toBeGreaterThan(r);
  });

  it('kasa ve senet yetmiyorsa masaya oturulmaz; günlük alıcı ihtimali makul', async () => {
    const { affordBlock } = await import('./systems/negotiation');
    const { buyerDayChance, carVisibleValue } = await import('./systems/gallery');
    const s = newGame(22, 'normal');
    s.cash = 1000;
    for (const o of s.gallery.offers) expect(affordBlock(s, o)).toBeTruthy();
    s.cash = 10_000_000;
    for (const o of s.gallery.offers) expect(affordBlock(s, o)).toBeNull();
    const v = s.gallery.vehicles[0];
    const val = carVisibleValue(v);
    expect(buyerDayChance(s, v, val * 0.95)).toBeGreaterThan(buyerDayChance(s, v, val * 1.05));
    expect(buyerDayChance(s, v, val * 1.05)).toBeLessThan(0.6);
  });
});
