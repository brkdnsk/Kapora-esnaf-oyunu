import { describe, expect, it } from 'vitest';
import { getEventView, newGame, step, type GameState } from './index';
import { choicesOf, DEFS } from './events';

const at = (cash: number, day = 40): GameState => {
  const s = newGame(7);
  s.day = day;
  s.cash = cash;
  s.eventQueue = [];
  return s;
};

describe('kart kilitlenmesi', () => {
  it('kasa boşken hiçbir rastgele kart çıkışsız kalmaz ve cevaplanınca kapanır', () => {
    let n = 0;
    for (const def of Object.values(DEFS)) {
      if (!def.random) continue;
      const s = at(0);
      if (def.random.can && !def.random.can(s)) continue;
      const ctx = def.random.prepare ? def.random.prepare(s) : {};
      if (ctx === null) continue;
      s.activeEvent = { uid: 'k', defId: def.id, ctx };
      const v = getEventView(s)!;
      if (!v.choices.length) continue;
      const i = v.choices.findIndex((c) => !c.disabled);
      expect(i, def.id).toBeGreaterThanOrEqual(0);
      const t = step(s, { type: 'RESOLVE', choice: i });
      expect(t.activeEvent?.uid, def.id).not.toBe('k');
      n++;
    }
    expect(n).toBeGreaterThan(150);
  });

  it('para yetiyorsa çıkış seçeneği görünmez, seçeneklerin sırası bozulmaz', () => {
    const def = DEFS.y_hirsiz;
    const poor = at(0), rich = at(50000);
    const base = def.choices({}, rich).length;
    expect(choicesOf(rich, def, {})).toHaveLength(base);
    expect(choicesOf(poor, def, {})).toHaveLength(base + 1);
  });

  it('kilitli kalmış eski kayıt da açılınca kurtulur', () => {
    const s = at(0);
    s.activeEvent = { uid: 'k', defId: 'y_hirsiz', ctx: { T: '', K: '', A: '', S: '' } };
    const v = getEventView(s)!;
    const t = step(s, { type: 'RESOLVE', choice: v.choices.length - 1 });
    expect(t.activeEvent).toBeNull();
    expect(t.cash).toBe(0);
  });
});
