import { describe, expect, it } from 'vitest';
import { newGame, step, finance, dayi } from './index';

describe('dayının kasası', () => {
  it('borç bir tane, emanet iki tane; emanet net durumda tam sayılır', () => {
    let s = newGame(11);
    const c0 = s.cash;
    s = step(s, { type: 'DAYI_BORROW' });
    expect(s.cash).toBe(c0 + dayi.loanAmount(s));
    expect(dayi.openLoan(s)?.amount).toBe(33500);
    const again = step(s, { type: 'DAYI_BORROW' });
    expect(again).toBe(s);
    const nw = finance.netWorth(s);
    s = step(s, { type: 'DAYI_DEPOSIT', amount: 20000 });
    expect(finance.netWorth(s)).toBeCloseTo(nw + 1000, -2);
    s = step(s, { type: 'DAYI_DEPOSIT', amount: 20000 });
    expect(dayi.canDeposit(s, 20000)).toBeTruthy();
    expect(step(s, { type: 'DAYI_DEPOSIT', amount: 12345 })).toBe(s);
  });
});
