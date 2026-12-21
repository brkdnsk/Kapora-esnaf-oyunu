import { describe, expect, it } from 'vitest';
import { getEventView, kulup, newGame, step, upgradeSave } from './index';
import type { GameState } from './types';

function withClub(seed = 9): GameState {
  const s = newGame(seed);
  s.day = 14; s.minute = 12 * 60; s.trust = 60; s.cash = 900_000; s.activeEvent = null; s.eventQueue = [];
  s.pitch.extras = { tribun: { level: 1, condition: 100 } };
  kulup.foundClub(s, 'Deneme Spor', '#3f8fe8');
  return s;
}
/** Maçı düdükten devre arası kartına getirir */
function toHalf(s: GameState) {
  const m = kulup.nextMatch(s.club!)!, home = m.home === s.club!.name;
  kulup.kickoff(s, s.club!, { opp: home ? m.away : m.home, home });
  s.activeEvent = s.eventQueue.shift()!;
  return pastFirst(s);
}
/** İlk yarıdaki kritik an (ve doğurduğu penaltı/frikik) kartlarını geçer: devre arasına gelir */
function pastFirst(s: GameState) {
  for (let i = 0; i < 6 && s.activeEvent && s.activeEvent.defId !== 'kulup_devre'; i++) s = step(s, { type: 'RESOLVE', choice: 1 });
  return s;
}
const LIVE = ['kulup_devre', 'kulup_penalti', 'kulup_olay', 'kulup_an', 'kulup_frikik'];
function finish(s: GameState, pickChoice = 0) {
  for (let i = 0; i < 20 && LIVE.includes(s.activeEvent?.defId ?? ''); i++) s = step(s, { type: 'RESOLVE', choice: pickChoice });
  return s;
}

describe('maç içi', () => {
  it('yüzlerce maç: skor olaylarla tutar, kurallar bozulmaz', () => {
    let reds = 0, yellows = 0, hurt = 0, stops = 0, subs = 0;
    for (let seed = 1; seed <= 400; seed++) {
      let s = toHalf(withClub(seed));
      expect(s.activeEvent!.defId).toBe('kulup_devre');
      const week = s.club!.week;
      let guard = 0;
      while (LIVE.includes(s.activeEvent?.defId ?? '') && guard++ < 20) {
        if (s.activeEvent!.defId === 'kulup_olay') stops++;
        expect(getEventView(s)!.choices.length).toBeGreaterThan(2);
        s = step(s, { type: 'RESOLVE', choice: seed % 3 });
      }
      const L = s.club!.live!;
      expect(L.phase).toBe('bitti');
      expect(s.club!.week).toBe(week + 1);
      expect(L.events.filter((e) => e.kind === 'gol' && e.me).length).toBe(L.gf);
      expect(L.events.filter((e) => e.kind === 'gol' && !e.me).length).toBe(L.ga);
      const mins = L.events.map((e) => e.min);
      expect(mins).toEqual([...mins].sort((a, b) => a - b));
      expect(L.subs!).toBeLessThanOrEqual(kulup.MAX_SUBS);
      const on = L.xi!.flatMap((x) => (x.id ? [x.id] : []));
      expect(new Set(on).size).toBe(on.length);
      expect(on.some((id) => L.out!.includes(id))).toBe(false);
      expect(on.length).toBeLessThanOrEqual(11 - L.red!.length);
      expect(L.xi!.find((x) => x.pos === 'K')!.id).toBeTruthy(); // kale hiç boş kalmaz
      for (const r of L.red!) expect(s.club!.players.find((p) => p.id === r.id)!.ban).toBe(r.ban);
      for (const id of L.hurt!) expect(s.club!.players.find((p) => p.id === id)!.injured).toBeGreaterThan(0);
      reds += L.red!.length; yellows += L.yellow!.length; hurt += L.hurt!.length; subs += L.subs!; stops += 0;
    }
    expect(yellows / 400).toBeGreaterThan(0.7);
    expect(yellows / 400).toBeLessThan(1.7);
    expect(reds / 400).toBeGreaterThan(0.01);
    expect(reds / 400).toBeLessThan(0.12);
    expect(hurt / 400).toBeGreaterThan(0.12);
    expect(hurt / 400).toBeLessThan(0.32);
    expect(stops).toBeGreaterThan(10);
    expect(subs).toBeGreaterThan(40);
  });

  it('devre arasında üç değişiklik hakkı; çıkan geri giremez', () => {
    let s = toHalf(withClub(3));
    const c = () => s.club!;
    for (const p of c().players) { p.injured = 0; p.ban = undefined; }
    c().players.push(...['a', 'b'].map((id) => ({ ...c().players[5], id })));
    const L0 = c().live!;
    L0.subs = 0;
    const outs = kulup.onPitch(c(), L0).filter((x) => x.pos !== 'K').slice(0, 4).map((x) => x.p.id);
    for (let i = 0; i < 3; i++) {
      const inn = kulup.liveBench(c(), c().live!)[0].id;
      s = step(s, { type: 'CLUB_SUB', out: outs[i], in: inn });
      expect(c().live!.xi!.some((x) => x.id === inn && x.fresh)).toBe(true);
      expect(kulup.liveBench(c(), c().live!).some((p) => p.id === outs[i])).toBe(false);
    }
    const inn = kulup.liveBench(c(), c().live!)[0]?.id ?? 'x';
    expect(step(s, { type: 'CLUB_SUB', out: outs[3], in: inn })).toBe(s);
    s = finish(s);
    expect(step(s, { type: 'CLUB_SUB', out: outs[3], in: inn }).club).toEqual(s.club);
  });

  it('kırmızı kart gücü düşürür, atılanın yerine oyuncu girmez', () => {
    const s = toHalf(withClub(5));
    const L = s.club!.live!;
    const p0 = kulup.livePower(s, s.club!, L);
    const i = L.xi!.findIndex((x) => x.pos === 'O' && x.id);
    const id = L.xi![i].id!;
    L.xi![i] = { id: null, pos: 'O', red: true };
    L.out!.push(id);
    expect(kulup.livePower(s, s.club!, L)).toBeLessThan(p0 * 0.92);
    expect(kulup.canSub(s, `slot:${i}`, kulup.liveBench(s.club!, L)[0].id)).toMatch(/Atılan/);
  });

  it('cezalı oyuncu sonraki maçta yok, maç geçince döner; 4 sarı bir maç ceza', () => {
    let s = withClub(8);
    const [a, b] = kulup.lineup(s.club!).slice(1, 3).map((p) => p.id);
    const P = (id: string) => s.club!.players.find((p) => p.id === id)!;
    P(a).ban = 1; P(b).yellow = 3;
    expect(kulup.lineup(s.club!).some((p) => p.id === a)).toBe(false);
    s = toHalf(s);
    expect(s.club!.live!.xi!.some((x) => x.id === a)).toBe(false);
    s.club!.live!.yellow = [b];
    s.club!.live!.red = [];
    s = finish(s);
    expect(P(a).ban).toBeFalsy();
    expect(P(b).ban).toBeGreaterThanOrEqual(1);
    expect(kulup.canSwap(s.club, b, kulup.lineup(s.club!)[2].id)).toMatch(/Cezalı|Sakat/);
  });

  it('olaysız maçta güç dengesi eskisi gibi: eşit takımda iç saha hafif önde', () => {
    let w = 0, d = 0, gf = 0, ga = 0;
    const N = 500;
    for (let seed = 1; seed <= N; seed++) {
      let s = withClub(seed);
      const pow = kulup.teamPower(s, s.club!);
      kulup.kickoff(s, s.club!, { opp: kulup.nextMatch(s.club!)!.home === s.club!.name ? kulup.nextMatch(s.club!)!.away : kulup.nextMatch(s.club!)!.home, home: true, pow });
      s.activeEvent = s.eventQueue.shift()!;
      s = finish(s);
      const L = s.club!.live!;
      if (L.gf > L.ga) w++; else if (L.gf === L.ga) d++;
      gf += L.gf; ga += L.ga;
    }
    console.log(`eşit güç, evde: G ${((w / N) * 100).toFixed(0)}% B ${((d / N) * 100).toFixed(0)}% · gol ${(gf / N).toFixed(2)}-${(ga / N).toFixed(2)} (kâğıt üstünde 1,50-1,15 + penaltı 0,13)`);
    expect(w / N).toBeGreaterThan(0.4);
    expect(w / N).toBeLessThan(0.56);
    expect(gf / N).toBeGreaterThan(1.35);
    expect(gf / N).toBeLessThan(1.85);
    expect(ga / N).toBeLessThan(1.4);
  });

  it('eski sürümde yarım kalan maç: devre arası ve penaltı tamamlanır', () => {
    for (const phase of ['devre', 'penalti'] as const) {
      let s = withClub(6);
      const m = kulup.nextMatch(s.club!)!, home = m.home === s.club!.name;
      s.club!.live = {
        day: s.day, opp: home ? m.away : m.home, home, gf: 1, ga: 0, phase,
        events: [{ min: 20, kind: 'gol', me: true, text: 'GOL!' }, { min: 45, kind: 'devre', me: true, text: 'İlk yarı bitti' }],
        ...(phase === 'penalti' ? { pen: { min: 70, taker: 'Can' } } : {}),
      };
      s.activeEvent = { uid: 'e1', defId: phase === 'devre' ? 'kulup_devre' : 'kulup_penalti', ctx: { taker: 'Can' } };
      s = finish(upgradeSave(s));
      expect(s.club!.live!.phase).toBe('bitti');
      expect(s.club!.week).toBe(2);
      expect(s.club!.table.find((t) => t.me)!.played).toBe(1);
    }
  });
});

describe('çift devreli lig', () => {
  it('14 hafta; herkes herkesle bir evde bir deplasmanda oynar', () => {
    const c = withClub().club!;
    expect(kulup.weeksOf(c)).toBe(14);
    const pairs = new Set(c.fixtures.map((f) => `${f.home}|${f.away}`));
    expect(pairs.size).toBe(56);
    for (const t of c.table) {
      expect(c.fixtures.filter((f) => f.home === t.name).length).toBe(7);
      for (let w = 1; w <= 14; w++) expect(c.fixtures.filter((f) => f.week === w && (f.home === t.name || f.away === t.name)).length).toBe(1);
    }
  });
  it('eski tek devreli sezon 7. haftada biter, yenisi 14 hafta olur', () => {
    let s = withClub(4);
    s.club!.fixtures = s.club!.fixtures.filter((f) => f.week <= 7);
    s = upgradeSave(s);
    for (let w = 1; w <= 7; w++) {
      expect(kulup.weeksOf(s.club!)).toBe(7);
      expect(s.club!.history.length).toBe(0);
      for (const p of s.club!.players) { p.injured = 0; p.ban = undefined; }
      s = finish(toHalf(s));
      if (w < 7) expect(kulup.form(s.club!, 9).length).toBe(w);
    }
    expect(s.club!.history.length).toBe(1);
    expect(s.club!.week).toBe(1);
    expect(kulup.weeksOf(s.club!)).toBe(14);
    expect(s.club!.table.every((t) => t.played === 0)).toBe(true);
    expect(s.club!.players.every((p) => !p.yellow)).toBe(true);
  });
});

describe('hazırlık maçı', () => {
  const ready = (seed: number) => { const s = withClub(seed); s.day = 15; s.minute = 11 * 60; while (kulup.isMatchDay(s)) s.day++; return s; };
  it('puan vermez, cezaya karışmaz; gelişim, moral ve bilet getirir', () => {
    for (let seed = 1; seed <= 60; seed++) {
      let s = ready(seed);
      for (const p of s.club!.players) { p.age = 19; p.pot = p.power + 10; p.mood = 50; }
      s.club!.players[0].ban = 2; s.club!.players[1].yellow = 3;
      const table = structuredClone(s.club!.table), cash = s.cash, rng = JSON.stringify(s.club!.fixtures);
      s = pastFirst(step(s, { type: 'CLUB_FRIENDLY', level: 'zor' }));
      expect(s.activeEvent!.defId).toBe('kulup_devre');
      s = finish(s);
      const L = s.club!.live!;
      expect(L.phase).toBe('bitti');
      expect(s.club!.table).toEqual(table);
      expect(JSON.stringify(s.club!.fixtures)).toBe(rng);
      expect(s.club!.week).toBe(1);
      expect(s.cash).toBeGreaterThan(cash);
      expect(s.cash - cash).toBeLessThan(8000);
      expect(s.club!.players.find((p) => p.ban)!.ban).toBe(2);
      expect(s.club!.players.filter((p) => p.yellow).length).toBe(1);
      const some = s.club!.players.find((p) => kulup.playedIds(L).has(p.id))!;
      expect(some.xp).toBeGreaterThan(0);
      expect(some.mood).toBeGreaterThan(50);
    }
  });
  it('haftada bir bedava; lig günü oynanmaz; ek hak kapısı', () => {
    let s = ready(3);
    const start = s.day;
    s = finish(step(s, { type: 'CLUB_FRIENDLY', level: 'kolay' }));
    s.activeEvent = null; s.eventQueue = [];
    for (const p of s.club!.players) p.injured = 0;
    expect(kulup.canFriendly(s)).toMatch(/Bugün/);
    s.day++;
    while (kulup.isMatchDay(s)) s.day++;
    s.minute = 11 * 60;
    if (Math.floor((s.day - 1) / 7) === Math.floor((start - 1) / 7)) {
      expect(kulup.canFriendly(s)).toMatch(/hak kullanıldı/);
      expect(kulup.grantFriendly(s)).toBe(true);
      expect(kulup.canFriendly(s)).toBeNull();
      s = finish(step(s, { type: 'CLUB_FRIENDLY', level: 'denk' }));
      expect(kulup.friendlyRights(s).extra).toBe(0);
      s.activeEvent = null; s.eventQueue = [];
    }
    s.day = Math.floor((s.day - 1) / 7) * 7 + 8;
    expect(kulup.friendlyRights(s).free).toBe(1);
    while (!kulup.isMatchDay(s)) s.day++;
    expect(kulup.canFriendly(s)).toMatch(/lig maçı/);
    expect(step(s, { type: 'CLUB_FRIENDLY', level: 'kolay' })).toBe(s);
  });
});
