import { describe, expect, it } from 'vitest';
import { getEventView, newGame, step } from './index';
import { playGame } from './sim/bot';

describe('motor', () => {
  it('aynı tohum aynı oyunu üretir', () => {
    const a = playGame(42);
    const b = playGame(42);
    expect(a.cash).toBe(b.cash);
    expect(a.log.map((l) => l.text)).toEqual(b.log.map((l) => l.text));
  });

  it('bir gün akar, kapanış raporu çıkar', () => {
    let s = newGame(7);
    for (let i = 0; i < 500 && s.phase === 'playing'; i++) {
      if (s.negotiation) s = step(s, s.negotiation.result ? { type: 'NEG_CLOSE' } : { type: 'NEG_LEAVE' });
      else s = s.activeEvent ? step(s, { type: 'RESOLVE', choice: 0 }) : step(s, { type: 'END_DAY' });
    }
    expect(s.phase).toBe('dayEnd');
    expect(s.report?.day).toBe(1);
    s = step(s, { type: 'START_NEXT_DAY' });
    expect(s.day).toBe(2);
    expect(s.minute).toBe(480);
  });

  it('olay açıkken başka aksiyon yapılamaz', () => {
    let s = newGame(3);
    for (let i = 0; i < 200 && !s.activeEvent; i++) s = step(s, { type: 'TICK', minutes: 30 });
    if (!s.activeEvent) return;
    const before = s.minute;
    const after = step(s, { type: 'TICK', minutes: 60 });
    expect(after.minute).toBe(before);
    expect(getEventView(after)?.choices.length).toBeGreaterThan(0);
  });

  it('30 gün çökmeden oynanır; oyun 30. günde bitmez, yalnızca batınca biter', () => {
    for (const seed of [1, 2, 3, 4, 5]) {
      const s = playGame(seed);
      expect(s.day).toBeGreaterThanOrEqual(30);
      if (s.phase === 'over') expect(s.outcome?.won).toBe(false);
      else expect(s.phase).toBe('dayEnd');
    }
  });
});

describe('zorluk', () => {
  it('zorluk başlangıç kasasını ve senetleri değiştirir', async () => {
    const { newGame: ng } = await import('./index');
    const k = ng(1, 'kolay');
    const z = ng(1, 'zor');
    expect(k.cash).toBeGreaterThan(z.cash);
    const debt = (s: typeof k) => s.ledger.notes.filter((n) => n.direction === 'borc').reduce((a, n) => a + n.amount, 0);
    expect(debt(k)).toBeLessThan(debt(z));
    expect(z.difficulty).toBe('zor');
  });
});

describe('emanet araç', () => {
  it('satılınca sahibine öder, toptancıya verilmez, süre dolunca geri alınır', async () => {
    const { newGame: ng, gallery: g } = await import('./index');
    const s = ng(3);
    const v = structuredClone(s.gallery.vehicles[0]);
    v.id = 'emanet1';
    v.consign = { owner: 'Halil Bey', payout: 100000, untilDay: s.day + 7 };
    v.boughtFor = 100000;
    s.gallery.vehicles.push(v);
    expect(g.canQuickSell(s, v)).toBeTruthy();
    const before = s.cash;
    g.sellCar(s, v, 130000, 'Alıcı');
    expect(s.cash - before).toBe(30000);
    expect(v.consign).toBeNull();

    const w = structuredClone(s.gallery.vehicles[0]);
    w.id = 'emanet2';
    w.status = 'stokta';
    w.consign = { owner: 'Sibel Hanım', payout: 90000, untilDay: s.day };
    s.gallery.vehicles.push(w);
    g.galleryDailyClose(s);
    expect(s.gallery.vehicles.find((x) => x.id === 'emanet2')).toBeUndefined();
  });
});

describe('işletmeler ve sezon', () => {
  it('kahvehane açılır, saat saat müşteri alır, gün sonunda gider düşer', async () => {
    const { newGame: ng, step: st, biz: B } = await import('./index');
    let s = ng(7);
    s.endless = false;
    s.weekly = undefined;
    s.day = 5;
    s.cash = 200000;
    s = st(s, { type: 'BIZ_OPEN', id: 'kahvehane', senet: false });
    expect(s.biz?.kahvehane?.level).toBe(1);
    expect(s.cash).toBe(200000 - B.BIZ.kahvehane.cost);
    for (let H = 10; H <= 18; H++) B.bizHourly(s, H);
    expect(s.biz!.kahvehane!.todayCustomers).toBeGreaterThan(0);
    const before = s.cash;
    const wear = 100 - s.biz!.kahvehane!.condition;
    B.bizDailyClose(s);
    const fix = B.nightFix('kahvehane', 100 - wear);
    expect(s.cash).toBe(before - B.BIZ.kahvehane.dailyCost - (wear >= 1 ? fix : 0));
    expect(s.biz!.kahvehane!.condition).toBe(wear >= 1 ? 100 : 100 - wear); // çırak gece bakımı yapar
    expect(B.canOpen(s, 'lastikci', false)).toBeTruthy(); // 14. günden önce kilitli
  });

  it('senetle kurulum peşinat alır ve borç senedi yazar', async () => {
    const { newGame: ng, step: st, biz: B, finance: F } = await import('./index');
    let s = ng(8);
    s.day = 10;
    s.trust = 50;
    s.cash = 60000;
    const debt0 = F.totalDebt(s);
    s = st(s, { type: 'BIZ_OPEN', id: 'yikama', senet: true });
    expect(s.cash).toBe(60000 - B.BIZ.yikama.cost * B.BIZ_SENET_DOWN);
    expect(F.totalDebt(s)).toBeGreaterThan(debt0);
  });

  it('kazanılan sezondan sonra 2. sezon başlar', async () => {
    const { newGame: ng, step: st, finance: F } = await import('./index');
    const s = ng(9);
    s.phase = 'over';
    s.outcome = { won: true, title: '', text: '', netWorth: 1 };
    const t = st(s, { type: 'CONTINUE_SEASON' });
    expect(t.phase).toBe('playing');
    expect(F.season(t)).toBe(2);
    expect(F.seasonEnd(t)).toBe(s.day + 30);
    expect(t.seasonTarget).toBe(100000);
    // kaybedilen oyunda devam yok
    const l = ng(9);
    l.phase = 'over';
    l.outcome = { won: false, title: '', text: '', netWorth: -1 };
    expect(st(l, { type: 'CONTINUE_SEASON' })).toBe(l);
  });
});
