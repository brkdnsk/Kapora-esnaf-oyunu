import { describe, expect, it } from 'vitest';
import { malzeme, step } from './index';
import { gearAfterMatch } from './systems/malzeme';
import { quiet, withGallery } from './testkit';

describe('malzeme dolabı', () => {
  it('alınır, maçta kiralanır ve para getirir; yıprananlar eksilir; paket kârlıdır', () => {
    let s = quiet(withGallery(3));
    s.day = malzeme.GEAR_DAY; s.cash = 50_000; s.activeEvent = null; s.eventQueue = [];
    s = step(s, { type: 'GEAR_BUY', id: 'krampon' });
    expect(malzeme.countOf(s, 'krampon')).toBe(4);
    const c0 = s.cash;
    let matches = 0;
    for (let d = 0; d < 40 && malzeme.countOf(s, 'krampon') > 0; d++) {
      s.day++;
      for (const h of [19, 20, 21, 22]) { gearAfterMatch(s, h); matches++; }
    }
    expect(malzeme.countOf(s, 'krampon')).toBe(0);
    // bir paket, maliyetinden fazlasını kazandırmış olmalı
    expect(s.cash - c0).toBeGreaterThan(malzeme.GEAR.krampon.cost);
    expect(matches).toBeGreaterThan(10);
  });
});
