import { describe, expect, it } from 'vitest';
import { withGallery } from './testkit';
import { biz, gallery, newGame, step } from './index';

describe('yan işler derinleşti', () => {
  it('eklenti alınır ve müşteri beklentisini artırır; program değişir', () => {
    let s = newGame(21);
    s.cash = 1_000_000;
    s.day = 15; s.trust = 60;
    s = step(s, { type: 'BIZ_OPEN', id: 'kahvehane', senet: false });
    const e0 = biz.expectedPerHour(s, 'kahvehane', 20);
    s = step(s, { type: 'BIZ_ADDON', id: 'kahvehane', addon: 'bahce' });
    expect(biz.hasAddon(s, 'kahvehane', 'bahce')).toBe(true);
    expect(biz.expectedPerHour(s, 'kahvehane', 20)).toBeGreaterThan(e0);
    s = step(s, { type: 'BIZ_MODE', id: 'kahvehane', mode: 'mac' });
    expect(s.biz!.kahvehane!.mode).toBe('mac');
  });

  it('lastik deposu ve galeri yıkama çalışır', () => {
    let s = withGallery(22);
    s.cash = 1_000_000;
    s.day = 15; s.trust = 60;
    s = step(s, { type: 'BIZ_OPEN', id: 'lastikci', senet: false });
    s = step(s, { type: 'TIRES_BUY', n: 5 });
    expect(s.biz!.lastikci!.stock).toBe(5);
    s = step(s, { type: 'BIZ_OPEN', id: 'yikama', senet: false });
    const v = s.gallery.vehicles.find((x) => x.status === 'stokta')!;
    const before = gallery.carVisibleValue(v);
    s = step(s, { type: 'WASH_GALLERY' });
    const after = gallery.carVisibleValue(s.gallery.vehicles.find((x) => x.id === v.id)!);
    expect(after).toBeGreaterThan(before);
  });
});
