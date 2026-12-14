import { describe, expect, it } from 'vitest';
import { step } from './index';
import { queueEvent } from './helpers';
import { quiet, withGallery } from './testkit';

describe('kart molası', () => {
  it('sıradaki kart hemen değil, yarım saat sonra açılır; acil kart beklemez', () => {
    let s = quiet(withGallery(3));
    s.minute = 10 * 60;
    s.activeEvent = null; s.eventQueue = [];
    queueEvent(s, 'eksik_oyuncu', {});
    queueEvent(s, 'eksik_oyuncu', {});
    s = step(s, { type: 'TICK', minutes: 1 });
    expect(s.activeEvent).toBeTruthy();
    s = step(s, { type: 'RESOLVE', choice: 0 });
    expect(s.activeEvent).toBeNull();
    expect(s.eventQueue.length).toBe(1);
    s = step(s, { type: 'TICK', minutes: 40 });
    expect(s.activeEvent?.defId).toBe('eksik_oyuncu');

    s = step(s, { type: 'RESOLVE', choice: 0 });
    s.eventQueue = [];
    queueEvent(s, 'senet_odenemedi', {});
    s = step(s, { type: 'TICK', minutes: 1 });
    expect(s.activeEvent?.defId).toBe('senet_odenemedi');
  });
});
