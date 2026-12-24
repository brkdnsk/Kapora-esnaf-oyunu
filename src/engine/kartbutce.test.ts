import { describe, expect, it } from 'vitest';
import { getEventView, newGame, step } from './index';
import { choicesOf, DEFS } from './events';

describe('günlük kart bütçesi', () => {
  it('günü bitir diyen oyuncuya ortalama en çok 5,5 kart gelir', () => {
    let cards = 0, days = 0, quiet = 0;
    for (let g = 0; g < 4; g++) {
      let s = newGame(300 + g, 'normal', 'Elif', [], false);
      let last = '';
      for (let i = 0; i < 4000 && s.phase !== 'over' && days < (g + 1) * 20; i++) {
        if (s.phase === 'dayEnd') { days++; quiet += s.rhythm?.quiet ?? 0; s = step(s, { type: 'START_NEXT_DAY' }); continue; }
        if (s.negotiation) { s = step(s, s.negotiation.result ? { type: 'NEG_CLOSE' } : { type: 'NEG_LEAVE' }); continue; }
        if (s.activeEvent) {
          if (s.activeEvent.uid !== last) { last = s.activeEvent.uid; cards++; }
          s = step(s, { type: 'RESOLVE', choice: getEventView(s)!.choices.findIndex((c) => !c.disabled) });
          continue;
        }
        s = step(s, { type: 'END_DAY' });
      }
    }
    expect(cards / days).toBeLessThan(5.5);
    expect(cards / days).toBeGreaterThan(3);
    expect(quiet).toBeGreaterThan(0);
  });

  it('sormadan hallolan seçenek para harcamaz, güven ve memnuniyeti düşürmez', () => {
    let n = 0;
    for (const d of Object.values(DEFS)) {
      if (!d.id.startsWith('y_')) continue;
      const s = newGame(5); s.day = 12; s.cash = 50000;
      const ctx = d.random!.prepare!(s);
      const c = choicesOf(s, d, ctx).find((x) => x.safe);
      if (!c) continue;
      const { cash, trust, satisfaction } = s;
      c.apply(s);
      expect(s.cash, d.id).toBeGreaterThanOrEqual(cash);
      expect(s.trust, d.id).toBeGreaterThanOrEqual(trust);
      expect(s.satisfaction, d.id).toBeGreaterThanOrEqual(satisfaction);
      n++;
    }
    expect(n).toBeGreaterThan(60);
  });
});
