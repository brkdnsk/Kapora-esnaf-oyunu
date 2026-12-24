import { describe, expect, it } from 'vitest';
import { career, finance, getEventView, newGame } from './index';
import { quiet } from './testkit';

describe('uzun oyun', () => {
  it('rütbeler artan puanla ilerler, üst rütbeler ayrıcalığı büyütür', () => {
    const xs = career.RANKS.map((r) => r.xp);
    expect([...xs].sort((a, b) => a - b)).toEqual(xs);
    expect(career.RANKS.length).toBe(10);
    const s = newGame(1);
    s.career = { ...s.career!, xp: 4000 };
    const r5 = career.perkRent(s), b5 = career.perkBuyers(s);
    s.career.xp = 18000;
    expect(career.perkRent(s)).toBeLessThan(r5);
    expect(career.perkBuyers(s)).toBeGreaterThan(b5);
  });

  it('dönem senetleri büyür ama 9. dönemde durur', () => {
    const sum = (sn: number) => {
      const s = quiet(newGame(2)); s.ledger.notes = []; s.day = 30;
      finance.addSeasonNotes(s, sn, 1);
      return finance.openNotes(s, 'borc').reduce((a, n) => a + n.amount, 0);
    };
    expect(sum(4)).toBeGreaterThan(sum(2));
    expect(sum(20)).toBe(sum(9));
    expect(sum(6)).toBeLessThan(400000);
  });

  it('bölüm bitince yeni senetler yüzünden netin düştüğü açıklanır; boşta kalan para hesaplanır', () => {
    const s = quiet(newGame(3)); s.ledger.notes = []; s.day = 30; s.cash = 500000;
    finance.addSeasonNotes(s, 2, 1);
    expect(finance.freeCash(s, 7)).toBeLessThan(500000);
    expect(finance.freeCash(s, 7)).toBeGreaterThan(finance.freeCash(s, 30));
    s.activeEvent = { uid: 'b', defId: 'bolum_tamam', ctx: { n: 1, title: 'Batmamak', nw: 12000, bonus: 10000, finale: false } };
    expect(getEventView(s)!.text).toContain('Kaybetmedin');
  });
});
