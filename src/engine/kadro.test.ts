import { describe, expect, it } from 'vitest';
import { kulup, newGame, step } from './index';
import type { GameState } from './types';

export function withClub(seed = 9): GameState {
  const s = newGame(seed);
  s.day = 12; s.trust = 60; s.cash = 900_000; s.activeEvent = null; s.eventQueue = [];
  s.pitch.extras = { tribun: { level: 1, condition: 100 } };
  kulup.foundClub(s, 'Deneme Spor', '#3f8fe8');
  return s;
}
const ids = (s: GameState) => kulup.lineupSlots(s.club!).map((x) => x.p?.id ?? null);
const benchOf = (s: GameState) => s.club!.players.filter((p) => !ids(s).includes(p.id));

describe('elle kadro', () => {
  it('otomatik 11 hiçbir elle dizilişten zayıf değil', () => {
    for (let seed = 1; seed <= 12; seed++) {
      let s = withClub(seed);
      s.club!.captain = s.club!.players[seed % 14].id;
      const best = kulup.teamPower(s, s.club!);
      for (let k = 0; k < 40; k++) {
        const ps = s.club!.players;
        s = step(s, { type: 'CLUB_XI_SWAP', a: ps[(k * 7 + seed) % ps.length].id, b: ps[(k * 5 + 3) % ps.length].id });
        expect(kulup.teamPower(s, s.club!)).toBeLessThanOrEqual(best + 1e-6);
      }
      s = step(s, { type: 'CLUB_XI_AUTO' });
      expect(kulup.teamPower(s, s.club!)).toBeCloseTo(best, 6);
    }
  });

  it('iki oyuncu yer değiştirir, yedek sahaya girer; yabancı mevki gücü düşürür', () => {
    let s = withClub();
    const slots = kulup.lineupSlots(s.club!);
    const d = slots.find((x) => x.pos === 'D')!, f = slots.find((x) => x.pos === 'F')!;
    const pow = kulup.teamPower(s, s.club!);
    s = step(s, { type: 'CLUB_XI_SWAP', a: d.p!.id, b: f.p!.id });
    const now = kulup.lineupSlots(s.club!);
    expect(now[d.i].p!.id).toBe(f.p!.id);
    expect(now[f.i].p!.id).toBe(d.p!.id);
    expect(kulup.powerAt(f.p!, 'D')).toBeLessThan(f.p!.power);
    expect(kulup.teamPower(s, s.club!)).toBeLessThan(pow);
    const b = benchOf(s)[0];
    s = step(s, { type: 'CLUB_XI_SWAP', a: b.id, b: f.p!.id });
    expect(ids(s)[d.i]).toBe(b.id);
    expect(new Set(ids(s)).size).toBe(11);
  });

  it('sakatın yeri dolar, iyileşince döner; satılanın yeri de dolar', () => {
    let s = withClub();
    const [a, b] = kulup.lineupSlots(s.club!).filter((x) => x.pos === 'D');
    s = step(s, { type: 'CLUB_XI_SWAP', a: a.p!.id, b: b.p!.id });
    const want = ids(s);
    const hurt = want[a.i]!;
    s.club!.players.find((p) => p.id === hurt)!.injured = 4;
    expect(ids(s)).not.toContain(hurt);
    expect(ids(s).filter(Boolean).length).toBe(11);
    // sakat yedekteyken başka bir değişiklik onun yerini silmez
    const os = kulup.lineupSlots(s.club!).filter((x) => x.pos === 'O');
    s = step(s, { type: 'CLUB_XI_SWAP', a: os[0].p!.id, b: os[1].p!.id });
    expect(kulup.canSwap(s.club, hurt, os[0].p!.id)).toMatch(/Sakat/);
    s.club!.players.find((p) => p.id === hurt)!.injured = 0;
    expect(ids(s)[a.i]).toBe(hurt);
    s = step(s, { type: 'CLUB_SELL', id: hurt });
    expect(ids(s).filter(Boolean).length).toBe(11);
    expect(ids(s)).not.toContain(hurt);
  });

  it('kirası biten ve 11 altına düşen kadro bozulmaz; boş yuva seçilebilir', () => {
    let s = withClub();
    const ps = s.club!.players;
    s = step(s, { type: 'CLUB_XI_SWAP', a: ids(s)[2]!, b: ids(s)[3]! });
    for (const p of s.club!.players.slice(0, 5)) p.injured = 3;
    const sl = kulup.lineupSlots(s.club!);
    expect(sl.filter((x) => x.p).length).toBe(ps.length - 5);
    const hole = sl.find((x) => !x.p)!, pl = sl.find((x) => x.p)!;
    s = step(s, { type: 'CLUB_XI_SWAP', a: pl.p!.id, b: `slot:${hole.i}` });
    expect(kulup.lineupSlots(s.club!)[hole.i].p!.id).toBe(pl.p!.id);
    expect(kulup.teamPower(s, s.club!)).toBeGreaterThan(0);
  });

  it('diziliş değişince elle seçilen oyuncular sahada kalır', () => {
    let s = withClub();
    const b = benchOf(s)[0];
    const out = kulup.lineupSlots(s.club!).find((x) => x.pos === b.pos)!;
    s = step(s, { type: 'CLUB_XI_SWAP', a: b.id, b: out.p!.id });
    const before = [...ids(s)].sort();
    s = step(s, { type: 'CLUB_FORMATION', formation: '3-5-2' });
    expect([...ids(s)].sort()).toEqual(before);
    expect(kulup.lineupSlots(s.club!).filter((x) => x.pos === 'O').length).toBe(5);
  });
});
