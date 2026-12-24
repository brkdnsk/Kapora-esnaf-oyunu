import { describe, expect, it } from 'vitest';
import { MAINTENANCE } from './constants';
import { newGame, otobakim, step } from './index';
import { quiet } from './testkit';

describe('otomatik bakım', () => {
  const worn = () => {
    const s = quiet(newGame(4));
    s.cash = 200000;
    s.pitch.facilities.zemin.condition = 30;
    return s;
  };
  it('açıkken yıpranan zemine bakım yapar, elle bakımdan pahalıdır', () => {
    const s = step(worn(), { type: 'SET_AUTO_MAINT', on: true });
    const cash = s.cash, z = s.pitch.facilities.zemin.condition;
    otobakim.otoMorning(s);
    expect(s.pitch.facilities.zemin.condition).toBe(z + MAINTENANCE.zemin.gain);
    expect(cash - s.cash).toBeGreaterThan(MAINTENANCE.zemin.cost);
  });
  it('kapalıyken dokunmaz; para azsa senedin parasına dokunmaz', () => {
    const a = worn();
    otobakim.otoMorning(a);
    expect(a.pitch.facilities.zemin.condition).toBe(30);
    const b = step(worn(), { type: 'SET_AUTO_MAINT', on: true });
    b.cash = 1000;
    otobakim.otoMorning(b);
    expect(b.cash).toBe(1000);
  });
  it('gün sonu raporundan açılır ve kaçanlar listesinde zemin görünür', () => {
    const s = worn();
    s.phase = 'dayEnd';
    expect(otobakim.kacanlar(s)[0].fix).toBe('bakim');
    const t = step(s, { type: 'SET_AUTO_MAINT', on: true });
    expect(t.autoMaint).toBe(true);
    expect(otobakim.kacanlar(t)[0].fix).toBeUndefined();
  });
});
