import { describe, expect, it } from 'vitest';
import { getEventView, newGame, step, sonsuz } from './index';
import type { GameState } from './types';

function nextDay(s: GameState) {
  for (let i = 0; i < 400 && s.phase !== 'dayEnd' && s.phase !== 'over'; i++) {
    if (s.negotiation) s = step(s, { type: s.negotiation.result ? 'NEG_CLOSE' : 'NEG_LEAVE' });
    else if (s.activeEvent) s = step(s, { type: 'RESOLVE', choice: Math.max(0, getEventView(s)!.choices.findIndex((c) => !c.disabled)) });
    else s = step(s, { type: 'END_DAY' });
  }
  return s.phase === 'over' ? s : step(s, { type: 'START_NEXT_DAY' });
}

describe('sonsuz mod', () => {
  it('haftalık hedef çıkar; 30. günde oyun bitmez, yeni mevsim ve senet gelir', () => {
    let s = newGame(21, 'kolay', 'Elif', [], true);
    expect(s.endless).toBe(true);
    expect(s.weekly?.goals.length).toBe(3);
    s.cash = 2_000_000; // batmasın
    let wk = 0;
    for (let d = 0; d < 33 && s.phase !== 'over'; d++) {
      s = nextDay(s);
      if (s.weekly && s.weekly.week !== wk) wk = s.weekly.week;
    }
    expect(s.phase).not.toBe('over');
    expect(s.season).toBe(2);
    expect(s.day).toBeGreaterThan(31);
    expect(wk).toBeGreaterThanOrEqual(4);
    expect(s.ledger.notes.some((n) => n.dueDay > 31 && n.direction === 'borc')).toBe(true);
  });
  it('bölüm hedef: 30. gün net artıdaysa 1. bölüm tamam, oyun sürer; batınca biter', () => {
    let s = newGame(8, 'kolay');
    expect(s.endless).toBe(true);
    expect(s.chapter).toBe(1);
    s.cash = 3_000_000;
    for (let d = 0; d < 31 && s.phase !== 'over'; d++) s = nextDay(s);
    expect(s.phase).not.toBe('over');
    expect(s.chapter).toBeGreaterThanOrEqual(2);
    expect(s.season).toBe(2);
    // batış: iki protesto
    s = structuredClone(s);
    s.protests = 2;
    for (let i = 0; i < 400 && s.phase !== 'over'; i++) s = s.activeEvent ? step(s, { type: 'RESOLVE', choice: Math.max(0, getEventView(s)!.choices.findIndex((c) => !c.disabled)) }) : s.phase === 'dayEnd' ? step(s, { type: 'START_NEXT_DAY' }) : step(s, { type: 'END_DAY' });
    expect(s.phase).toBe('over');
    expect(s.outcome?.won).toBe(false);
  });
  it('sandık: haftada 3 tam gün sandık verir, açınca azalır', () => {
    let s = newGame(3);
    s = structuredClone(s);
    s.day = 7;
    s.career!.starsWeek = 0;
    s.career!.stars = 3;
    sonsuz.chestWeekClose(s);
    expect(s.chests).toBe(1);
    s = step(s, { type: 'CHEST_OPEN' });
    expect(s.chests).toBe(0);
  });
});
