import { describe, expect, it } from 'vitest';
import { newGame } from './state';
import { step } from './reducer';
import { quiet } from './testkit';
import * as cosku from './systems/cosku';
import type { GameState } from './types';

function liveGame(seed: number): GameState {
  const s = quiet(newGame(seed));
  const sl = s.pitch.slots.find((x) => x.hour === 21)!;
  Object.assign(sl, { status: 'oynaniyor', teamName: 'Test FK', captain: 'Ali' });
  s.minute = 21 * 60 + 10;
  return s;
}

describe('sahaya dokunup coşturma', () => {
  it('maç yokken çalışmaz', () => {
    const s = quiet(newGame(3));
    expect(cosku.canCheer(s)).toBeTruthy();
    expect(step(s, { type: 'CHEER' })).toBe(s);
  });

  it('maç başına en çok CHEER_MAX kez bahşiş gelir; saat ve zar akışı değişmez', () => {
    let s = liveGame(4);
    const cash0 = s.cash, min0 = s.minute, rng0 = s.rng;
    for (let i = 0; i < cosku.CHEER_MAX; i++) s = step(s, { type: 'CHEER' });
    const gained = s.cash - cash0;
    expect(gained).toBeGreaterThan(0);
    expect(gained).toBeLessThan(700);
    expect(s.minute).toBe(min0);
    expect(s.rng).toBe(rng0);
    const again = step(s, { type: 'CHEER' });
    expect(again).toBe(s); // sınır doldu: para basılamaz
  });

  it('aynı maçta aynı sıradaki dokunuş hep aynı bahşişi verir', () => {
    const a = liveGame(5), b = liveGame(5);
    expect(cosku.cheerTip(a, cosku.liveSlot(a)!)).toBe(cosku.cheerTip(b, cosku.liveSlot(b)!));
  });
});
