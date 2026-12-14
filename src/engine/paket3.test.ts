import { describe, expect, it } from 'vitest';
import { arsa, finance, koleksiyon, step } from './index';
import { galleryMorning } from './systems/gallery';
import { quiet, withGallery } from './testkit';

describe('arsa', () => {
  it('yarı hisse kirayı yarıya, tam hisse sıfıra indirir; değer net duruma eklenir; satınca geri gelir', () => {
    const s = quiet(withGallery(3));
    s.day = 12;
    s.cash = 3_000_000;
    s.activeEvent = null; s.eventQueue = [];
    const r0 = finance.rentToday(s);
    const nw0 = finance.netWorth(s);
    let t = step(s, { type: 'ARSA_BUY' });
    expect(arsa.share(t)).toBe(0.5);
    expect(finance.rentToday(t)).toBeCloseTo(r0 / 2, 5);
    expect(Math.abs(finance.netWorth(t) - nw0)).toBeLessThan(arsa.fullPrice(t) * 0.01);
    t = step(t, { type: 'ARSA_BUY' });
    expect(arsa.share(t)).toBe(1);
    expect(finance.rentToday(t)).toBe(0);
    expect(step(t, { type: 'ARSA_BUY' })).toBe(t);
    const c = t.cash;
    t = step(t, { type: 'ARSA_SELL' });
    expect(arsa.share(t)).toBe(0.5);
    expect(t.cash).toBeGreaterThan(c);
  });

  it('arsa endeksi zamanla değer kazanır ama dalgalanır', () => {
    const s = quiet(withGallery(4));
    const a = arsa.landIndex(s, 10), b = arsa.landIndex(s, 300);
    expect(b).toBeGreaterThan(a);
    let down = 0;
    for (let d = 10; d < 200; d++) if (arsa.landIndex(s, d + 7) < arsa.landIndex(s, d)) down++;
    expect(down).toBeGreaterThan(10);
  });
});

describe('koleksiyon', () => {
  it('nadir ilanlar seyrek düşer; galeriye giren model albüme yazılır ve ödül verir', () => {
    let nadir = 0;
    let s = quiet(withGallery(5));
    for (let d = 6; d < 106; d++) {
      s.day = d;
      galleryMorning(s);
      const o = s.gallery.offers.find((x) => x.vehicle.nadir);
      if (o) { nadir++; s.gallery.offers = s.gallery.offers.filter((x) => x !== o); }
    }
    expect(nadir).toBeGreaterThan(3);
    expect(nadir).toBeLessThan(30);
    s = quiet(withGallery(6));
    s.activeEvent = null; s.eventQueue = [];
    const v = s.gallery.vehicles[0];
    v.nadir = 'taksi';
    const t0 = s.trust;
    const t = step(s, { type: 'TICK', minutes: 30 });
    expect(koleksiyon.album(t)).toEqual(['taksi']);
    expect(t.trust).toBeGreaterThan(t0);
  });
});
