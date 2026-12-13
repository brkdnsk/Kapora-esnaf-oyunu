import { describe, expect, it } from 'vitest';
import { withGallery } from './testkit';
import { newGame, step, negotiation as neg, type GameState } from './index';

function rich(seed = 11): GameState {
  const s = withGallery(seed);
  s.cash = 2_000_000;
  s.trust = 60;
  return s;
}

describe('pazarlık', () => {
  it('ilk gün oto pazarında ilan var', () => {
    const s = withGallery(5);
    expect(s.gallery.offers.length).toBeGreaterThanOrEqual(2);
    for (const o of s.gallery.offers) expect(o.reservation).toBeLessThanOrEqual(o.ask);
  });

  it('karşı taraf her turda tabana yaklaşır, tabanın altına inmez', () => {
    let s = rich();
    const o = s.gallery.offers[0];
    s = step(s, { type: 'NEG_START_BUY', id: o.id });
    expect(s.negotiation?.side).toBe('alis');
    let prevPrice = neg.theirPrice(s.negotiation!);
    for (let i = 0; i < 6 && !s.negotiation!.result; i++) {
      s = step(s, { type: 'NEG_OFFER', amount: Math.round(prevPrice * 0.93 / 1000) * 1000 });
      const n = s.negotiation!;
      if (n.result) break;
      expect(n.current).toBeGreaterThanOrEqual(n.reservation);
      expect(neg.theirPrice(n)).toBeLessThanOrEqual(prevPrice);
      prevPrice = neg.theirPrice(n);
    }
    expect(s.negotiation!.result).not.toBeNull();
  });

  it('kabul edilen alış aracı stoğa ekler ve nakit düşer', () => {
    let s = rich();
    const o = s.gallery.offers[0];
    s = step(s, { type: 'NEG_START_BUY', id: o.id });
    const price = neg.theirPrice(s.negotiation!);
    const cash = s.cash;
    s = step(s, { type: 'NEG_ACCEPT' });
    expect(s.negotiation!.result).toBe('deal');
    expect(s.cash).toBe(cash - price);
    expect(s.gallery.vehicles.some((v) => v.id === o.vehicle.id && v.status === 'stokta')).toBe(true);
    expect(s.gallery.offers.some((x) => x.id === o.id)).toBe(false);
    s = step(s, { type: 'NEG_CLOSE' });
    expect(s.negotiation).toBeNull();
  });

  it('senetli alışta peşinat düşer, borç senedi açılır', () => {
    let s = rich();
    const o = s.gallery.offers[0];
    o.acceptsSenet = true;
    s = step(s, { type: 'NEG_START_BUY', id: o.id });
    s = step(s, { type: 'NEG_MODE', mode: 'senet' });
    const price = neg.theirPrice(s.negotiation!);
    const debtBefore = s.ledger.notes.filter((n) => n.direction === 'borc' && n.status === 'acik').length;
    s = step(s, { type: 'NEG_ACCEPT' });
    expect(s.ledger.notes.filter((n) => n.direction === 'borc' && n.status === 'acik').length).toBe(debtBefore + 1);
    expect(price).toBeGreaterThan(o.ask); // senet farkı
  });

  it('"son oluru ne?" fiyatı kırar ve son söz olur', () => {
    let s = rich();
    s = step(s, { type: 'NEG_START_BUY', id: s.gallery.offers[0].id });
    expect(step(s, { type: 'NEG_LAST_PRICE' })).toBe(s); // önce teklif ver
    s = step(s, { type: 'NEG_OFFER', amount: Math.round((s.negotiation!.current * 0.9) / 1000) * 1000 });
    s.negotiation!.mood = 5; // kalkma ihtimalini dışarıda bırak
    const before = s.negotiation!.current;
    s = step(s, { type: 'NEG_LAST_PRICE' });
    expect(s.negotiation!.current).toBeLessThanOrEqual(before);
    expect(s.negotiation!.final).toBe(true);
    // son sözün altına teklif → masadan kalkar
    s = step(s, { type: 'NEG_OFFER', amount: Math.round((s.negotiation!.reservation * 0.8) / 1000) * 1000 });
    expect(s.negotiation!.result).toBe('left');
  });

  it('pazarlık açıkken saat ilerlemez', () => {
    let s = rich();
    s = step(s, { type: 'NEG_START_BUY', id: s.gallery.offers[0].id });
    const m = s.minute;
    s = step(s, { type: 'TICK', minutes: 60 });
    expect(s.minute).toBe(m);
  });
});

describe('satış pazarlığı', () => {
  function withBuyer(trade = false) {
    const s = rich(21);
    const car = s.gallery.vehicles[0];
    car.hidden = []; // alıcı ekspertizi araya girmesin
    s.negotiation = null;
    neg.startSell(s, {
      carId: car.id, buyer: 'Test Alıcı', arch: 'pazarlikci', offer: 420000, max: 455000, risk: 0.2,
      trade: trade ? { vehicle: { ...s.gallery.offers[0].vehicle, id: 'tv1' }, value: 200000 } : null,
    });
    return s;
  }

  it('alıcı her turda tavana yaklaşır, tavanı aşmaz', () => {
    let s = withBuyer();
    for (let i = 0; i < 4 && !s.negotiation!.result; i++) {
      s = step(s, { type: 'NEG_OFFER', amount: 470000 });
      if (!s.negotiation!.result) expect(s.negotiation!.current).toBeLessThanOrEqual(455000);
    }
  });

  it('nakit satış kasaya girer, araç satılır', () => {
    let s = withBuyer();
    const cash = s.cash;
    s = step(s, { type: 'NEG_ACCEPT' });
    expect(s.cash).toBe(cash + 420000);
    expect(s.gallery.vehicles[0].status).toBe('satildi');
  });

  it('takasta alıcının aracı stoğa girer, fark kasaya', () => {
    let s = withBuyer(true);
    expect(s.negotiation!.mode).toBe('takas');
    const price = neg.theirPrice(s.negotiation!);
    const cash = s.cash;
    s = step(s, { type: 'NEG_ACCEPT' });
    expect(s.cash).toBe(cash + price - 200000);
    expect(s.gallery.vehicles.some((v) => v.id === 'tv1' && v.status === 'stokta')).toBe(true);
  });

  it('senetli satışta peşinat + alacak senedi', () => {
    let s = withBuyer();
    s = step(s, { type: 'NEG_MODE', mode: 'senet' });
    const before = s.ledger.notes.filter((n) => n.direction === 'alacak').length;
    s = step(s, { type: 'NEG_ACCEPT' });
    expect(s.ledger.notes.filter((n) => n.direction === 'alacak').length).toBe(before + 1);
    expect(s.gallery.vehicles[0].status).toBe('satildi');
  });
});
