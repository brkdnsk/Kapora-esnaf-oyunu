import { describe, expect, it } from 'vitest';
import { getEventView, kulup, newGame, step, upgradeSave } from './index';
import { weekday } from './helpers';
import type { GameState } from './types';

const LIVE = ['kulup_devre', 'kulup_penalti', 'kulup_olay', 'kulup_an', 'kulup_frikik'];
function withClub(seed = 9): GameState {
  const s = newGame(seed);
  s.day = 14; s.minute = 12 * 60; s.trust = 60; s.cash = 900_000; s.activeEvent = null; s.eventQueue = [];
  s.pitch.extras = { tribun: { level: 1, condition: 100 } };
  kulup.foundClub(s, 'Deneme Spor', '#3f8fe8');
  return s;
}
/** Kurayı çeker: lig 3. haftaya gelmiş sayılır */
function drawn(seed = 9) {
  const s = withClub(seed);
  s.club!.week = kulup.CUP_DRAW_WEEK;
  kulup.cupDailyClose(s);
  s.eventQueue = [];
  return s;
}
/** Kupa günü 15:00'e gelir, maçı oynatır */
function playCupDay(s: GameState, choice = 0) {
  const k = s.club!.cup!;
  s.day = k.days[k.round]; s.minute = 14 * 60 + 30; s.activeEvent = null; s.eventQueue = [];
  s.club!.live = undefined;
  s = step(s, { type: 'TICK', minutes: 30 });
  for (let i = 0; i < 60 && LIVE.includes(s.activeEvent?.defId ?? ''); i++) s = step(s, { type: 'RESOLVE', choice: s.activeEvent!.defId === 'kulup_an' ? 1 : choice });
  return s;
}

describe('hafta sonu kupası', () => {
  it('kura 3. haftadan sonra çekilir: 8 takım, biz varız, turlar cumartesi; lig günleriyle çakışmaz', () => {
    const s = withClub(3);
    kulup.cupDailyClose(s);
    expect(s.club!.cup).toBeUndefined();
    s.club!.week = kulup.CUP_DRAW_WEEK;
    kulup.cupDailyClose(s);
    const k = s.club!.cup!;
    expect(k.teams.length).toBe(kulup.CUP_TEAMS);
    expect(k.teams.filter((t) => t.me).length).toBe(1);
    expect(new Set(k.teams.map((t) => t.name)).size).toBe(8);
    expect(k.days.length).toBe(3);
    for (const d of k.days) {
      expect(weekday(d)).toBe(kulup.CUP_WEEKDAY);
      expect(kulup.MATCH_DAYS).not.toContain(weekday(d));
    }
    expect(k.days[0]).toBeGreaterThan(s.day + 1);
    expect(s.eventQueue.some((e) => e.defId === 'kupa_kura')).toBe(true);
    // aynı sezonda ikinci kura yok
    const before = JSON.stringify(k);
    kulup.cupDailyClose(s);
    expect(JSON.stringify(s.club!.cup)).toBe(before);
  });

  it('kupa günü maç tarafsız sahada oynanır, tur tamamlanır, hazırlık maçı oynanmaz', () => {
    let s = drawn(5);
    const k0 = s.club!.cup!;
    s.day = k0.days[0]; s.minute = 11 * 60;
    expect(kulup.canFriendly(s)).toMatch(/kupa/);
    s = playCupDay(s);
    const L = s.club!.live!, k = s.club!.cup!;
    expect(L.cup).toEqual({ round: 0 });
    expect(L.phase).toBe('bitti');
    expect(k.round).toBe(1);
    expect(k.res[0].length).toBe(4);
    for (const r of k.res[0]) expect([r.a, r.b]).toContain(r.w);
    const mine = k.res[0].find((r) => k.teams[r.a].me || k.teams[r.b].me)!;
    const meA = k.teams[mine.a].me;
    expect(meA ? mine.ag : mine.bg).toBe(L.gf);
    expect(meA ? mine.bg : mine.ag).toBe(L.ga);
    expect(!!k.out).toBe(!k.teams[mine.w].me);
    // lig puan tablosuna dokunmaz
    expect(s.club!.table.every((t) => t.played === 0)).toBe(true);
    expect(s.club!.week).toBe(kulup.CUP_DRAW_WEEK);
  });

  it('berabere biterse seri penaltı; penaltılar skora gol yazmaz, kazanan belli olur', () => {
    let seen = 0;
    for (let seed = 1; seed <= 120 && seen < 6; seed++) {
      let s = drawn(seed);
      s = playCupDay(s, 1);
      const L = s.club!.live!;
      if (!L.so) continue;
      seen++;
      expect(L.gf).toBe(L.ga);
      expect(L.events.filter((e) => e.kind === 'gol').length).toBe(L.gf + L.ga);
      expect(kulup.shootoutDone(L.so)).toBe(true);
      const k = s.club!.cup!;
      const mine = k.res[0].find((r) => k.teams[r.a].me || k.teams[r.b].me)!;
      expect(mine.pa).toBeDefined();
      const won = L.so.me.filter(Boolean).length > L.so.op.filter(Boolean).length;
      expect(!!k.teams[mine.w].me).toBe(won);
    }
    expect(seen).toBeGreaterThan(2);
  });

  it('seri penaltı kuralı: 5 vuruşta yetişilemez fark ya da ani ölüm', () => {
    const T = true, F = false;
    expect(kulup.shootoutDone({ me: [T, T, T], op: [F, F, F] })).toBe(true);
    expect(kulup.shootoutDone({ me: [T, T, T], op: [F, F, T] })).toBe(false);
    expect(kulup.shootoutDone({ me: [T, T, T, T, T], op: [T, T, T, T, T] })).toBe(false);
    expect(kulup.shootoutDone({ me: [T, T, T, T, T, F], op: [T, T, T, T, T, T] })).toBe(true);
  });

  it('seri penaltının ortasında kaydedilen oyun açılınca biter', () => {
    for (let seed = 1; seed <= 150; seed++) {
      let s = drawn(seed);
      const k = s.club!.cup!;
      s.day = k.days[0]; s.minute = 14 * 60 + 30;
      s = step(s, { type: 'TICK', minutes: 30 });
      for (let i = 0; i < 60 && LIVE.includes(s.activeEvent?.defId ?? '') && !s.club!.live!.so; i++) s = step(s, { type: 'RESOLVE', choice: s.activeEvent!.defId === 'kulup_an' ? 1 : 0 });
      if (!s.club!.live!.so || s.club!.live!.phase === 'bitti') continue;
      s = upgradeSave(JSON.parse(JSON.stringify(s)));
      expect(getEventView(s)!.choices.length).toBe(3);
      for (let i = 0; i < 40 && s.activeEvent?.defId === 'kulup_penalti'; i++) s = step(s, { type: 'RESOLVE', choice: i % 3 });
      expect(s.club!.live!.phase).toBe('bitti');
      expect(s.club!.cup!.round).toBe(1);
      return;
    }
    throw new Error('seri penaltıya giden maç bulunamadı');
  });

  it('elenince kupa kendi kendine biter; şampiyonluk prim, güven ve saha talebi getirir', () => {
    // elenme: kalan turlar cumartesi 15:00'te maçsız oynanır
    let s = drawn(11);
    s.club!.cup!.out = true;
    for (let r = 0; r < 3; r++) {
      const k = s.club!.cup!;
      s.day = k.days[k.round]; s.minute = 14 * 60 + 30; s.activeEvent = null; s.eventQueue = [];
      s = step(s, { type: 'TICK', minutes: 30 });
      expect(s.club!.live?.cup).toBeUndefined();
    }
    expect(s.club!.cup!.round).toBe(3);
    expect(s.club!.cup!.champ).toBeTruthy();
    // şampiyonluk: rakipler çok zayıf
    s = drawn(12);
    for (const t of s.club!.cup!.teams) if (!t.me) t.power = 12;
    for (const p of s.club!.players) { p.power = 90; p.injured = 0; }
    const cash = s.cash, trust = s.trust;
    let guard = 0;
    while (s.club!.cup!.round < 3 && !s.club!.cup!.out && guard++ < 3) s = playCupDay(s);
    const k = s.club!.cup!;
    expect(k.teams.find((t) => t.name === k.champ)?.me).toBe(true);
    const prize = kulup.CUP_PRIZE.reduce((a, x) => a + x, 0) * s.club!.tier;
    const got = s.ledger.tx.filter((t) => /Kupa/.test(t.text)).reduce((a, t) => a + t.amount, 0);
    expect(got).toBe(prize);
    expect(s.cash).toBeGreaterThan(cash);
    expect(s.trust).toBeGreaterThan(trust);
    expect(kulup.cupDemandMul(s)).toBeGreaterThan(1);
    s.day += kulup.CUP_BUZZ.champ.days;
    expect(kulup.cupDemandMul(s)).toBe(1);
  });

  it('yeni sezonda yeni kura; eski kayıtta kupa yok, sorun çıkmaz', () => {
    let s = drawn(4);
    s.club!.cup!.round = 3;
    kulup.cupDailyClose(s);
    expect(s.club!.cup!.round).toBe(3);
    s.club!.history.push({ season: 1, tier: 1, pos: 3 });
    kulup.cupDailyClose(s);
    expect(s.club!.cup!.round).toBe(0);
    expect(s.club!.cup!.season).toBe(2);
    s = withClub(4);
    delete s.club!.cup;
    s = upgradeSave(JSON.parse(JSON.stringify(s)));
    expect(kulup.isCupDay(s)).toBe(false);
    expect(kulup.cupDemandMul(s)).toBe(1);
  });
});
