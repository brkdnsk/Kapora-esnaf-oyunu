import { describe, expect, it } from 'vitest';
import { anlik, step } from './index';
import { quiet, withGallery } from './testkit';

describe('anlık işler', () => {
  it('ödül verir, günde en çok ANLIK_MAX kez; ertesi gün sıfırlanır', () => {
    let s = quiet(withGallery(3));
    s.activeEvent = null; s.eventQueue = [];
    const c0 = s.cash;
    s = step(s, { type: 'ANLIK', id: 'bahsis' });
    expect(s.cash).toBe(c0 + 100);
    for (let i = 1; i < anlik.ANLIK_MAX; i++) s = step(s, { type: 'ANLIK', id: 'selam' });
    expect(anlik.left(s)).toBe(0);
    expect(step(s, { type: 'ANLIK', id: 'kantin' })).toBe(s);
    expect(anlik.pool(s)).toEqual([]);
    const t = structuredClone(s);
    t.day += 1;
    expect(anlik.left(t)).toBe(anlik.ANLIK_MAX);
  });

  it('kantin ve bahşiş yalnızca maç oynanırken çıkar', () => {
    const s = quiet(withGallery(3));
    s.minute = 10 * 60;
    for (const x of s.pitch.slots) x.status = 'bos';
    expect(anlik.pool(s)).not.toContain('kantin');
    s.pitch.slots[0].status = 'oynaniyor';
    expect(anlik.pool(s)).toContain('kantin');
  });
});
