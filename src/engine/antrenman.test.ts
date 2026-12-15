import { describe, expect, it } from 'vitest';
import { kulup, newGame, step, transfer, upgradeSave } from './index';
import type { GameState } from './types';

function withClub(seed = 9): GameState {
  const s = newGame(seed);
  s.day = 12; s.trust = 60; s.cash = 900_000; s.activeEvent = null; s.eventQueue = [];
  kulup.foundClub(s, 'Deneme Spor', '#3f8fe8');
  return s;
}

describe('antrenman ve potansiyel', () => {
  it('gençlerin potansiyel payı yaşlılardan yüksek; potansiyel güçten düşük değil', () => {
    const young: number[] = [], old: number[] = [];
    for (let seed = 1; seed < 40; seed++) {
      const c = withClub(seed).club!;
      for (const p of [...c.players, ...c.market]) {
        expect(kulup.potOf(p)).toBeGreaterThanOrEqual(p.power);
        (p.age <= 21 ? young : p.age >= 29 ? old : []).push(kulup.potOf(p) - p.power);
      }
    }
    const avg = (x: number[]) => x.reduce((a, b) => a + b, 0) / x.length;
    expect(avg(young)).toBeGreaterThan(avg(old) + 6);
  });

  it('günlük hak sınırlı, oyuncu günde bir çalışır, güç potansiyelde durur', () => {
    let s = withClub();
    for (const p of s.club!.players) { p.age = 19; p.pot = p.power + 3; p.injured = 0; }
    const [a, b, c] = s.club!.players.map((p) => p.id);
    const p0 = s.club!.players[0].power, cash = s.cash;
    s = step(s, { type: 'CLUB_TRAIN', id: a });
    expect(s.cash).toBeLessThan(cash);
    expect(s.club!.players[0].power).toBe(p0 + 1);
    expect(step(s, { type: 'CLUB_TRAIN', id: a })).toBe(s);
    s = step(s, { type: 'CLUB_TRAIN', id: b });
    expect(kulup.canTrain(s, c)).toMatch(/hakkı bitti/);
    for (let d = 0; d < 10; d++) { s.day++; s = step(s, { type: 'CLUB_TRAIN', id: a }); }
    expect(s.club!.players[0].power).toBe(p0 + 3);
    expect(kulup.canTrain({ ...s, day: s.day + 1 }, a)).toMatch(/Potansiyeline/);
  });

  it('eski kayıttaki oyuncular potansiyel kazanır ve hep aynı çıkar', () => {
    const s = withClub();
    for (const p of [...s.club!.players, ...s.club!.market]) delete p.pot;
    const a = upgradeSave(structuredClone(s)), b = upgradeSave(structuredClone(s));
    expect(a.club!.players.every((p) => p.pot! >= p.power)).toBe(true);
    expect(a.club).toEqual(b.club);
  });

  it('yeni alınan oyuncu hemen kârla satılamaz', () => {
    for (let seed = 1; seed < 30; seed++) {
      const s = withClub(seed);
      s.club!.tier = 5;
      const p = s.club!.market.find((x) => !x.loanFee)!;
      transfer.start(s, p.id);
      s.club!.neg!.ask = s.club!.neg!.floor;
      transfer.acceptAsk(s);
      const got = s.club!.players.find((x) => x.id === p.id)!;
      expect(kulup.sellFee(s, got)).toBeLessThanOrEqual(got.paid!);
    }
  });

  it('al, yetiştir, sat: kâr bırakır ama günlük kazanç küçük kalır', () => {
    const rep: string[] = [];
    for (const tier of [1, 3, 5]) {
      let profit = 0, days = 0, n = 0;
      for (let seed = 1; seed <= 60; seed++) {
        const s = withClub(seed);
        s.club!.tier = tier;
        kulup.refreshMarket(s);
        // pazardaki en parlak genç, iyi pazarlıkla %82'ye
        const p = s.club!.market.filter((x) => !x.loanFee).sort((a, b) => kulup.potOf(b) - b.power - (kulup.potOf(a) - a.power))[0];
        const pay = kulup.transferFee(p) * 0.82;
        let cost = pay, d = 0;
        while (p.power < kulup.potOf(p) || d < 10) {
          if (p.power < kulup.potOf(p)) { cost += kulup.trainCost(p); kulup.develop(p, kulup.trainGain(p)); }
          cost += p.wage;
          d++;
        }
        profit += kulup.transferFee(p) * 0.95 - cost; // listeden gelen ortalama teklif
        days += d; n++;
      }
      const perDay = (profit / days) * 2; // günde iki hak: aynı anda iki oyuncu
      rep.push(`lig ${tier}: oyuncu başı ${Math.round(profit / n)}, iki oyuncuyla günde ${Math.round(perDay)}`);
      expect(profit / n).toBeGreaterThan(1500);
      expect(perDay).toBeLessThan(3000);
    }
    console.log(rep.join('\n'));
  });
});
