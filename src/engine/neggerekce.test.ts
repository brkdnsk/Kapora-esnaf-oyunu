import { describe, expect, it } from 'vitest';
import { withGallery } from './testkit';
import { step, negotiation as neg, type GameState } from './index';
import { startSell } from './systems/negotiation';

function buying(seed = 31): GameState {
  let s = withGallery(seed);
  s.cash = 3_000_000;
  s.trust = 60;
  s = step(s, { type: 'NEG_START_BUY', id: s.gallery.offers[0].id });
  return s;
}

describe('pazarlıkta reddin gerekçesi', () => {
  it('reddedilen teklifte gerçek hesaptan gelen gerekçe görünür', () => {
    const s = buying();
    const n = s.negotiation!;
    const low = Math.round((n.reservation * 0.9) / 1000) * 1000;
    const a = step(s, { type: 'NEG_OFFER', amount: low });
    const why = a.negotiation!.messages.filter((m) => m.why);
    expect(why.length).toBeGreaterThan(0);
    expect(why[why.length - 1].why).toMatch(/zarar|kirildi|sabir/);
  });

  it('tabanın üstündeki ama erken teklif "acelesi yok" alır', () => {
    const s = buying(31);
    const n = s.negotiation!;
    const O = (n.reservation + neg.acceptLine(n)) / 2;
    expect(neg.acceptLine(n)).toBeGreaterThan(n.reservation);
    expect(neg.rejectWhy(n, O).why).toBe('acele_yok');
  });

  it('aynı durumda aynı teklif hep aynı sonucu ve gerekçeyi alır', () => {
    const s = buying(33);
    const n = s.negotiation!;
    for (const k of [0.85, 0.92, 0.97, 1]) {
      const amt = Math.round((neg.theirPrice(n) * k) / 1000) * 1000;
      const a = step(s, { type: 'NEG_OFFER', amount: amt });
      const b = step(s, { type: 'NEG_OFFER', amount: amt });
      expect(a.negotiation!.result).toBe(b.negotiation!.result);
      expect(a.negotiation!.messages.map((m) => m.why ?? '')).toEqual(b.negotiation!.messages.map((m) => m.why ?? ''));
      // eşik tutarlı: kabul sınırının üstü kabul, altı ret
      const accepted = a.negotiation!.result === 'deal';
      expect(accepted).toBe(amt / neg.MODE_FACTOR[n.mode] >= neg.acceptLine(n) || amt >= neg.theirPrice(n));
    }
  });

  it('satışta: bilinen kusur ilana yansımadıysa alıcı "kusuru gördü" der', () => {
    const s = withGallery(34);
    const v = s.gallery.vehicles[0];
    v.revealed = [{ id: 'k1', part: 'boya', label: 'Kaput boyalı', repairCost: 9000, valueHit: 40000 }];
    v.listPrice = v.marketValue; // kusuru fiyata koymadık
    startSell(s, { carId: v.id, buyer: 'Ali', arch: 'supheci', offer: Math.round(v.listPrice * 0.9), max: Math.round(v.listPrice * 0.97), risk: 0.1, trade: null });
    const n = s.negotiation!;
    expect(n.defectCut).toBeGreaterThan(0);
    expect(neg.rejectWhy(n, n.reservation + 1000).why).toBe('kusur');
    expect(neg.rejectWhy(n, n.reservation + n.defectCut! + 5000).why).toBe('butce');
  });

  it('kusur ilana yansıtıldıysa alıcı ikinci kez kesmez', () => {
    const s = withGallery(35);
    const v = s.gallery.vehicles[0];
    v.revealed = [{ id: 'k1', part: 'boya', label: 'Kaput boyalı', repairCost: 9000, valueHit: 40000 }];
    v.listPrice = v.marketValue - 60000;
    expect(neg.defectCut(v, 'supheci', v.listPrice).amount).toBe(0);
  });
});
