import { describe, expect, it } from 'vitest';
import { newGame } from './state';
import { step } from './reducer';
import { quiet } from './testkit';
import * as kulup from './systems/kulup';
import * as odul from './systems/odul';
import type { GameState } from './types';

function clubGame(seed = 5): GameState {
  const s = quiet(newGame(seed));
  s.cash = 500000;
  kulup.foundClub(s, 'Deneme Spor', '#3f8fe8');
  return s;
}

describe('galibiyet primi, seri ve maç havası', () => {
  it('galibiyet prim getirir, beraberlik üçte birini, mağlubiyet hiçbir şey', () => {
    const s = clubGame();
    const c = s.club!;
    const { amount } = kulup.winBonus(s, c);
    let cash = s.cash;
    kulup.resultMoney(s, c, 2, 0);
    expect(s.cash - cash).toBe(amount);
    cash = s.cash;
    kulup.resultMoney(s, c, 1, 1);
    expect(s.cash - cash).toBe(Math.round(amount / 3 / 10) * 10);
    cash = s.cash;
    kulup.resultMoney(s, c, 0, 1);
    expect(s.cash).toBe(cash);
    expect(c.streak).toBe(0);
  });

  it('üç galibiyette seri primi ve forma sponsoruna zam; RNG akışı değişmez', () => {
    const s = clubGame();
    const c = s.club!;
    s.sponsor = { offers: [], active: [{ id: 'x', slot: 'forma', firm: 'Kent Optik', daily: 1000, days: 14, cond: 'yok', min: 0, until: s.day + 14 }], seq: 1, total: 1 };
    const { amount } = kulup.winBonus(s, c);
    const rng0 = s.rng, cash0 = s.cash;
    for (let i = 0; i < 3; i++) kulup.resultMoney(s, c, 1, 0);
    expect(s.cash - cash0).toBe(amount * 3 + amount * kulup.STREAK_EVERY);
    expect(s.sponsor.active[0].daily).toBe(1100);
    expect(s.rng).toBe(rng0);
  });

  it('forma sponsoru primi büyütür, lig basamağı da', () => {
    const s = clubGame();
    const c = s.club!;
    const plain = kulup.winBonus(s, c).amount;
    s.sponsor = { offers: [], active: [{ id: 'x', slot: 'forma', firm: 'Kent Optik', daily: 1000, days: 14, cond: 'yok', min: 0 }], seq: 1, total: 1 };
    expect(kulup.winBonus(s, c).amount).toBeGreaterThan(plain);
    c.tier = 3;
    expect(kulup.winBonus(s, c).amount).toBeGreaterThan(plain * 2);
  });

  it('galibiyet sonraki iç saha seyircisini artırır, sınırı var; mağlubiyet havayı yarıya indirir', () => {
    const s = clubGame();
    const c = s.club!;
    const f0 = kulup.crowd(s, c, true).fans;
    for (let i = 0; i < 10; i++) kulup.resultMoney(s, c, 1, 0);
    expect(c.hype).toBeCloseTo(kulup.HYPE_MAX);
    expect(kulup.crowd(s, c, true).fans).toBeGreaterThan(f0);
    kulup.resultMoney(s, c, 0, 2);
    expect(c.hype).toBeCloseTo(kulup.HYPE_MAX / 2);
  });
});

describe('gün sonu reklam bonusu', () => {
  const withReport = (saha: number): GameState => {
    const s = quiet(newGame(8));
    s.phase = 'dayEnd';
    s.report = { day: s.day, income: { saha }, expense: {}, net: 0, startCash: s.cash, endCash: s.cash, matchesPlayed: 0, highlights: [] };
    return s;
  };

  it('günde bir kez; alt ve üst sınırlı', () => {
    expect(odul.adBonusAmount(withReport(0))).toBe(odul.AD_MIN);
    expect(odul.adBonusAmount(withReport(1e6))).toBe(odul.AD_MAX);
    const s = withReport(4000);
    const a = step(s, { type: 'AD_BONUS' });
    expect(a.cash - s.cash).toBe(1000);
    expect(a.report!.adBonus).toBe(1000);
    expect(step(a, { type: 'AD_BONUS' })).toBe(a);
  });

  it('gün içinde (rapor ekranı dışında) çalışmaz', () => {
    const s = withReport(4000);
    s.phase = 'playing';
    expect(step(s, { type: 'AD_BONUS' })).toBe(s);
  });

  it('rapor yoksa çalışmaz', () => {
    const s = quiet(newGame(9));
    s.phase = 'dayEnd';
    s.report = null;
    expect(step(s, { type: 'AD_BONUS' })).toBe(s);
  });
});
