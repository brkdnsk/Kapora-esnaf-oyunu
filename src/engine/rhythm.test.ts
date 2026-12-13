import { describe, expect, it } from 'vitest';
import { withGallery } from './testkit';
import { newGame } from './state';
import { step } from './reducer';
import { liveOpps } from './systems/rhythm';
import type { GameState } from './types';

/** Olayları ilk seçenekle geçerek saati ilerlet */
function runUntil(s: GameState, pred: (s: GameState) => boolean, max = 4000) {
  for (let i = 0; i < max && !pred(s); i++) {
    if (s.negotiation) s = step(s, { type: s.negotiation.result ? 'NEG_CLOSE' : 'NEG_LEAVE' });
    else if (s.activeEvent) s = step(s, { type: 'RESOLVE', choice: 0 });
    else if (s.phase === 'dayEnd') s = step(s, { type: 'START_NEXT_DAY' });
    else s = step(s, { type: 'TICK', minutes: 10 });
  }
  return s;
}

describe('ritim', () => {
  it('boşta kalınca fırsat balonu çıkar ve alınabilir', () => {
    let s = runUntil(withGallery(11, 'normal'), (x) => liveOpps(x).length > 0);
    const o = liveOpps(s)[0];
    expect(o).toBeTruthy();
    const cash = s.cash;
    s = step(s, { type: 'OPP_TAKE', id: o.id });
    expect(liveOpps(s).some((x) => x.id === o.id)).toBe(false);
    // kola/hurda/çay bir karar kartı açar; para kartta el değiştirir
    if (o.kind === 'sosyal') expect(s.cash).toBe(cash - o.cost);
    else if (o.kind !== 'acil_satici') expect(s.activeEvent?.defId ?? s.eventQueue[0]?.defId).toBe(`balon_${o.kind}`);
  });

  it('tezgâh yalnız maç sırasında ve maç başına bir kez', () => {
    let s = newGame(12, 'normal');
    expect(step(s, { type: 'TEZGAH', served: 10, best: 5 })).toBe(s);
    s = runUntil(s, (x) => !x.activeEvent && !x.eventQueue.length && !x.negotiation && x.pitch.slots.some((sl) => sl.status === 'oynaniyor'));
    const cash = s.cash;
    s = step(s, { type: 'TEZGAH', served: 999, best: 999 });
    expect(s.cash).toBeGreaterThan(cash);
    expect(s.cash - cash).toBeLessThan(8000); // 30 siparişle sınırlı (saha cirosunun ~%30'u üstü olmaz)
    expect(step(s, { type: 'TEZGAH', served: 5, best: 1 })).toBe(s);
  });
});
