import { getEventView, newGame, step } from '../index';
import type { GameState } from '../types';
import { carVisibleValue } from '../systems/gallery';

export type Policy = 'pasif' | 'akilli';

/** Basit bot: olaylarda ilk uygun seçeneği seçer. "akilli" ekspertiz/tamir/bakım da yapar. */
export function playGame(seed: number, policy: Policy = 'akilli', maxSteps = 20000): GameState {
  let s = newGame(seed);
  for (let i = 0; i < maxSteps && s.phase !== 'over'; i++) {
    if (s.phase === 'dayEnd') { s = step(s, { type: 'START_NEXT_DAY' }); continue; }
    if (s.negotiation) {
      s = step(s, s.negotiation.result ? { type: 'NEG_CLOSE' } : { type: 'NEG_ACCEPT' });
      if (s.negotiation && !s.negotiation.result) s = step(s, { type: 'NEG_LEAVE' });
      continue;
    }
    if (s.activeEvent) {
      const v = getEventView(s)!;
      let idx = v.choices.findIndex((c) => !c.disabled);
      // senet krizinde protesto yerine tefeciyi dene
      if (s.activeEvent.defId === 'senet_odenemedi') {
        const t = v.choices.findIndex((c) => !c.disabled && c.label.startsWith('Tefeci'));
        if (s.protests === 0 && t >= 0 && Math.random() < 0) idx = t;
      }
      s = step(s, { type: 'RESOLVE', choice: Math.max(0, idx) });
      continue;
    }
    if (policy === 'akilli' && s.minute === 480) {
      const car = s.gallery.vehicles[0];
      if (car.status === 'stokta' && !car.expertiseDone && s.cash > 5000) s = step(s, { type: 'CAR_EXPERTISE', id: car.id });
      const c2 = s.gallery.vehicles[0];
      for (const d of c2.revealed) if (c2.status === 'stokta' && s.cash > d.repairCost + 8000) s = step(s, { type: 'CAR_REPAIR', id: c2.id, defectId: d.id });
      const c3 = s.gallery.vehicles[0];
      if (c3.status === 'stokta') s = step(s, { type: 'CAR_LIST', id: c3.id, price: carVisibleValue(c3) * 1.0 });
      if (s.pitch.facilities.zemin.condition < 55 && s.cash > 12000) s = step(s, { type: 'MAINTAIN', key: 'zemin' });
      if (s.pitch.facilities.soyunma.condition < 50 && s.cash > 8000) s = step(s, { type: 'MAINTAIN', key: 'soyunma' });
      if (s.pitch.facilities.kantin.condition < 40 && s.cash > 8000) s = step(s, { type: 'MAINTAIN', key: 'kantin' });
      s = step(s, { type: 'TICK', minutes: 30 });
      continue;
    }
    s = step(s, { type: 'END_DAY' });
  }
  return s;
}
