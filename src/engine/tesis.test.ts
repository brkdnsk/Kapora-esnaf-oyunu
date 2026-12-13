import { describe, expect, it } from 'vitest';
import { newGame, pitch, step, tesis } from './index';

describe('tesis ağacı', () => {
  it('kilitli tesis alınamaz, rütbe gelince alınır ve 3 seviyeye çıkar', () => {
    let s = newGame(3);
    s.cash = 2_000_000;
    expect(tesis.canBuyExtra(s, 'cit')).toBeNull();
    expect(tesis.canBuyExtra(s, 'ses')).toMatch(/Kalfa/);
    expect(step(s, { type: 'EXTRA_BUY', key: 'ses' })).toBe(s);
    s.career!.xp = 300;
    for (let i = 0; i < 3; i++) s = step(s, { type: 'EXTRA_BUY', key: 'ses' });
    expect(tesis.lv(s, 'ses')).toBe(3);
    expect(tesis.canBuyExtra(s, 'ses')).toBe('En üst seviye');
  });

  it('ısıtma çatısız açılmaz; çatı yağmur kartını engeller', () => {
    let s = newGame(4);
    s.cash = 2_000_000;
    s.career!.xp = 900;
    expect(tesis.canBuyExtra(s, 'isitma')).toMatch(/çatı/);
    expect(tesis.eventBlocked(s, 'yagmur')).toBe(false);
    s = step(s, { type: 'EXTRA_BUY', key: 'cati' });
    expect(tesis.eventBlocked(s, 'yagmur')).toBe(true);
    expect(tesis.canBuyExtra(s, 'isitma')).toBeNull();
  });

  it('tesisler kaliteyi ve talebi artırır, çekirdek tesis Sv.3 olur', () => {
    let s = newGame(5);
    s.cash = 2_000_000;
    s.career!.xp = 900;
    const q0 = pitch.quality(s), d0 = pitch.demand(s, 21);
    s = step(s, { type: 'EXTRA_BUY', key: 'dus' });
    s = step(s, { type: 'EXTRA_BUY', key: 'otopark' });
    expect(pitch.quality(s)).toBeGreaterThan(q0);
    expect(pitch.demand(s, 21)).toBeGreaterThan(d0);
    s = step(s, { type: 'UPGRADE', key: 'kantin' });
    s = step(s, { type: 'UPGRADE', key: 'kantin' });
    expect(s.pitch.facilities.kantin.level).toBe(3);
  });
});
