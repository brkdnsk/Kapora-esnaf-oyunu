import { describe, expect, it } from 'vitest';
import { newGame } from './state';
import { step } from './reducer';
import { DEFS, getEventView } from './events';
import type { GameState } from './types';

function play(seed: number, choice: (s: GameState) => number) {
  let s = newGame(seed, 'normal', 'Zeynep');
  const lifeDays = new Map<number, number>();
  for (let i = 0; i < 20000 && s.phase !== 'over'; i++) {
    if (s.negotiation) s = step(s, { type: s.negotiation.result ? 'NEG_CLOSE' : 'NEG_LEAVE' });
    else if (s.activeEvent) {
      if (DEFS[s.activeEvent.defId]?.tag === 'hayat') lifeDays.set(s.day, (lifeDays.get(s.day) ?? 0) + 1);
      const v = getEventView(s)!;
      const want = choice(s);
      const pick = v.choices[want] && !v.choices[want].disabled ? want : Math.max(0, v.choices.findIndex((c) => !c.disabled));
      s = step(s, { type: 'RESOLVE', choice: pick });
    } else if (s.phase === 'dayEnd') s = step(s, { type: 'START_NEXT_DAY' });
    else if (s.phase !== 'playing') break;
    else s = step(s, { type: 'TICK', minutes: 10 });
  }
  return { s, lifeDays };
}

describe('hayat', () => {
  it('günde en fazla bir hayat kartı, huzur 0–100 arasında', () => {
    for (const seed of [1, 2, 3]) {
      const { s, lifeDays } = play(seed, () => 0);
      expect(lifeDays.size).toBeGreaterThan(3);
      for (const n of lifeDays.values()) expect(n).toBeLessThanOrEqual(1);
      expect(s.life!.huzur).toBeGreaterThanOrEqual(0);
      expect(s.life!.huzur).toBeLessThanOrEqual(100);
      expect(s.life!.partner).toBe('Zeynep');
    }
  });

  it('ilgilenen oyuncunun aşk hikâyesi ilerler', () => {
    const stages = [4, 5, 6, 7].map((seed) => play(seed, () => 0).s.life!.stage);
    expect(stages.some((x) => x === 'sevgili' || x === 'nisanli' || x === 'evli')).toBe(true);
  });
});
