import { describe, expect, it } from 'vitest';
import { withGallery } from './testkit';
import * as pert from './systems/pert';
import { galleryHourly, doRepair, carVisibleValue } from './systems/gallery';
import { step } from './reducer';
import { getEventView } from './events';
import { queueEvent } from './helpers';

describe('pert araç ihalesi', () => {
  it('aynı gün aynı araç ve rakip teklif çıkar; zar akışı değişmez', () => {
    const s = withGallery(41);
    const rng = s.rng;
    const a = pert.makePert(s), b = pert.makePert(s);
    expect(a).toEqual(b);
    expect(s.rng).toBe(rng);
    expect(a.vehicle.pert).toBe(true);
    expect(a.vehicle.revealed.some((d) => d.repairCost === 0)).toBe(true); // pert kaydı kalıcı
  });

  it('kararlı teklif her zaman kazanır, muhammen bedel rakibin altında kalırsa kaybeder', () => {
    const s = withGallery(42);
    s.cash = 2_000_000;
    const c = pert.makePert(s);
    const n = s.gallery.vehicles.length;
    expect(pert.bid(s, c, pert.BIDS[2])).toBe(true);
    expect(s.gallery.vehicles.length).toBe(n + 1);
    const s2 = withGallery(42);
    s2.cash = 2_000_000;
    const c2 = { ...pert.makePert(s2), rival: Math.round(pert.makePert(s2).value * 0.58) };
    expect(pert.bid(s2, c2, pert.BIDS[0])).toBe(false);
  });

  it('toparlanınca kârlı satılabilir değerde olur ama gizli hasar tamirde çıkar', () => {
    const s = withGallery(43);
    s.cash = 3_000_000;
    const c = pert.makePert(s);
    c.vehicle.hidden = [{ id: 'gx', part: 'motor', label: 'Motor bloğu çatlak çıktı', repairCost: 50000, valueHit: 60000 }];
    pert.bid(s, c, pert.BIDS[1]);
    const v = s.gallery.vehicles[s.gallery.vehicles.length - 1];
    const heavy = v.revealed.find((d) => d.repairCost > 0)!;
    doRepair(s, v, heavy.id);
    expect(v.repairReadyDay).toBe(s.day + 2);
    s.day += 2;
    galleryHourly(s, 13);
    expect(v.status).toBe('stokta');
    expect(v.hidden.length).toBe(0);
    expect(v.revealed.some((d) => d.label.includes('Motor'))).toBe(true);
    // gizli hasar olmasa: alış + ağır tamir < toparlanmış görünen değer
    const clean = pert.makePert(withGallery(44));
    expect(pert.bidAmount(clean, pert.BIDS[1]) + pert.heavyCost(clean)).toBeLessThan(pert.fixedValue(clean));
    void carVisibleValue;
  });

  it('kart açılır, galeri doluyken teklif verilemez', () => {
    const s = withGallery(45);
    s.cash = 2_000_000;
    queueEvent(s, pert.CARD, pert.makePert(s) as never);
    const o = step(s, { type: 'TICK', minutes: 1 });
    const v = getEventView(o)!;
    expect(v.title).toContain('Pert');
    expect(v.choices.length).toBe(4);
    expect(v.choices[0].label).toContain("girme");
    s.gallery.capacity = s.gallery.vehicles.length;
    expect(pert.canBid(s, pert.makePert(s), pert.BIDS[0])).toContain('dolu');
  });

  it('sabah ihale ara sıra gelir, arka arkaya gelmez', () => {
    const s = withGallery(46);
    let n = 0;
    for (let d = 10; d < 70; d++) {
      s.day = d;
      const before = s.eventQueue.length;
      pert.pertMorning(s);
      if (s.eventQueue.length > before) n++;
    }
    expect(n).toBeGreaterThan(0);
    expect(n).toBeLessThanOrEqual(Math.ceil(60 / pert.GAP));
  });
});
