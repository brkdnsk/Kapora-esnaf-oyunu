import { describe, expect, it } from 'vitest';
import { newGame } from './state';
import { macSkor, skorAt } from './systems/skor';
import { afterScore } from './systems/takim';
import { getEventView } from './events';
import { queueEvent } from './helpers';
import { step } from './reducer';

describe('maç skoru ve kaptanlar', () => {
  it('aynı maç hep aynı skoru verir, skor dakikayla artar', () => {
    const s = newGame(5);
    const slot = { hour: 20, teamName: 'Çarşı Veteranlar' };
    const a = macSkor(s, slot), b = macSkor(s, slot);
    expect(a).toEqual(b);
    expect(a.a + a.b).toBeGreaterThanOrEqual(3);
    expect(skorAt(a, 0).n).toBe(0);
    expect(skorAt(a, 60).n).toBe(a.goals.length);
    // zar akışına dokunmaz
    const rng = JSON.stringify(s.rng);
    macSkor(s, slot);
    expect(JSON.stringify(s.rng)).toBe(rng);
  });

  it('üç maç üst üste yenilen takım küser', () => {
    const s = newGame(5);
    const t = s.pitch.teams[0];
    t.satisfaction = 60;
    for (let i = 0; i < 3; i++) afterScore(s, t, { a: 1, b: 4 });
    expect(t.run).toBe(3);
    expect(t.satisfaction).toBeLessThan(60);
  });

  it('kaptanın ricası kabul edilince takım sadakati artar', () => {
    const s = newGame(5);
    const t = s.pitch.teams[0];
    t.satisfaction = 50; t.played = 2;
    s.cash = 50000;
    queueEvent(s, 'kaptan_istek', { id: t.id, team: t.name, captain: t.captain, k: 'sebil' });
    const n = step(s, { type: 'TICK', minutes: 1 } as never);
    const v = n.activeEvent ? getEventView(n) : null;
    expect(v?.title).toContain('ricası');
    const after = step(n, { type: 'RESOLVE', choice: 0 });
    const t2 = after.pitch.teams.find((x) => x.id === t.id)!;
    expect(t2.satisfaction).toBeGreaterThan(50);
    expect(after.cash).toBeLessThan(n.cash);
  });
});
