import { describe, expect, it } from 'vitest';
import { sponsor, step } from './index';
import { sponsorDailyClose, sponsorMorning } from './systems/sponsor';
import { quiet, withGallery } from './testkit';

describe('sponsorlar', () => {
  it('teklif gelir, anlaşılır, her gece öder; şart bozulursa çekilir', () => {
    let s = quiet(withGallery(3));
    s.day = sponsor.SPONSOR_DAY;
    s.activeEvent = null; s.eventQueue = [];
    sponsorMorning(s);
    const offers = sponsor.offersOf(s, 'pankart');
    expect(offers.length).toBeGreaterThan(0);
    const safe = offers.find((o) => o.cond === 'yok')!;
    s = step(s, { type: 'SPONSOR_ACCEPT', id: safe.id });
    expect(sponsor.activeOf(s, 'pankart')?.firm).toBe(safe.firm);
    expect(sponsor.offersOf(s, 'pankart').length).toBe(0);
    const c0 = s.cash;
    sponsorDailyClose(s);
    expect(s.cash).toBe(c0 + safe.daily);

    // şartlı sponsor: memnuniyet düşerse çekilir
    const t = structuredClone(s);
    t.sponsor!.active = [{ ...safe, id: 'x', cond: 'memnuniyet', min: 60, until: t.day + 10 }];
    t.satisfaction = 40;
    sponsorDailyClose(t);
    expect(sponsor.activeOf(t, 'pankart')).toBeUndefined();
  });
});
