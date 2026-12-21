import { describe, expect, it } from 'vitest';
import { newGame, upgradeSave } from './state';
import { step } from './reducer';
import { quiet } from './testkit';
import * as abone from './systems/abone';
import { generateSlots } from './systems/pitch';
import { weekday } from './helpers';
import { runFollowups } from './content/events7';
import { getEventView } from './events';
import type { GameState } from './types';

const fresh = (s: GameState) => s.pitch.teams.find((t) => t.id === 'm1')!;

/** Takımı oynatmış gibi: maç sonu çağrısı */
function playOnce(s: GameState, id: string, hour = 21) {
  const t = s.pitch.teams.find((x) => x.id === id)!;
  t.played = (t.played ?? 0) + 1;
  abone.afterMatch(s, t, { hour, regular: false, teamId: id } as never);
}

describe('sadık takım aboneliği', () => {
  it('üçüncü maçtan sonra ertesi gün abonelik kartı gelir, önce gelmez', () => {
    const s = quiet(newGame(11));
    const t = fresh(s);
    t.satisfaction = 55;
    playOnce(s, t.id);
    playOnce(s, t.id);
    expect(s.followups?.some((f) => f.defId === abone.CARD)).toBeFalsy();
    playOnce(s, t.id);
    const f = s.followups!.find((x) => x.defId === abone.CARD)!;
    expect(f.day).toBe(s.day + 1);
    expect(f.ctx.id).toBe(t.id);
    // bir kez sorar, kuyrukta ikinci kopya olmaz
    playOnce(s, t.id);
    expect(s.followups!.filter((x) => x.defId === abone.CARD).length).toBe(1);
  });

  it('kabul edilince o gün ve saat her hafta sabit fiyatla dolu gelir', () => {
    const s = quiet(newGame(12));
    const t = fresh(s);
    const wd = weekday(s.day + 7);
    expect(abone.subscribe(s, t.id, wd, 22, 2300, 0.9)).toBe(true);
    s.pitch.basePrice = 3500; // sonradan zam aboneyi etkilemez
    s.day += 7;
    generateSlots(s);
    const sl = s.pitch.slots.find((x) => x.hour === 22)!;
    expect(sl.teamId).toBe(t.id);
    expect(sl.status).toBe('rezerve');
    expect(sl.price).toBe(2300);
    expect(sl.regular).toBe(true);
  });

  it('kart: abone ol seçeneği aboneliği başlatır, reddetmek sadakati düşürür', () => {
    const base = quiet(newGame(13));
    const t = fresh(base);
    t.satisfaction = 50;
    for (let i = 0; i < 3; i++) playOnce(base, t.id);
    base.followups!.forEach((f) => (f.day = base.day));
    runFollowups(base, 12);
    const opened = step(base, { type: 'TICK', minutes: 1 });
    expect(getEventView(opened)?.title).toContain('abone');
    const yes = step(opened, { type: 'RESOLVE', choice: 0 });
    const ty = yes.pitch.teams.find((x) => x.id === t.id)!;
    expect(ty.regular).toBe(true);
    expect(ty.price).toBe(abone.subPrice(opened));
    const no = step(opened, { type: 'RESOLVE', choice: 2 });
    const tn = no.pitch.teams.find((x) => x.id === t.id)!;
    expect(tn.regular).toBe(false);
    expect(tn.satisfaction).toBe(50 - abone.RED_HIT);
    // indirimsiz teklif: sadakat düşükse aynı koşulda hep ret
    const full = step(opened, { type: 'RESOLVE', choice: 1 });
    expect(full.pitch.teams.find((x) => x.id === t.id)!.regular).toBe(false);
  });

  it('saat kaçırılınca sadakat düşer, iki kez üst üste kaçınca abonelik biter', () => {
    const s = quiet(newGame(14));
    const t = s.pitch.teams.find((x) => x.regular)!;
    t.satisfaction = 80;
    abone.missed(s, t, 'test');
    expect(t.satisfaction).toBe(80 - abone.MISS_HIT);
    expect(t.regular).toBe(true);
    abone.missed(s, t, 'test');
    expect(t.regular).toBe(false);
  });

  it('sabah saat kapalıysa abone takım kaçırılmış sayılır', () => {
    const s = quiet(newGame(15));
    const t = fresh(s);
    t.satisfaction = 70;
    abone.subscribe(s, t.id, weekday(s.day), 18, 2300, 0.9); // 18:00 henüz açık değil
    generateSlots(s);
    expect(t.satisfaction).toBe(70 - abone.MISS_HIT);
  });

  it('dolu gün/saat ikinci aboneye verilmez; eski kayıt açılır', () => {
    const s = quiet(newGame(16));
    const r = s.pitch.teams.find((x) => x.regular)!;
    expect(abone.taken(s, r.weekday, r.hour)).toBe(true);
    const p = abone.pickSlot(s, fresh(s), r.hour)!;
    expect(abone.taken(s, p.wd, p.hour)).toBe(false);
    const old = JSON.parse(JSON.stringify(s));
    for (const x of old.pitch.teams) { delete x.askAt; delete x.missed; delete x.since; }
    expect(() => step(upgradeSave(old), { type: 'TICK', minutes: 60 })).not.toThrow();
  });
});
