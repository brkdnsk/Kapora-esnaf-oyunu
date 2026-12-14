import { describe, expect, it } from 'vitest';
import { withGallery } from './testkit';
import { newGame, step, staff as st, type GameState } from './index';

function day(s: GameState): GameState {
  for (let i = 0; i < 400 && s.phase === 'playing'; i++) {
    if (s.negotiation) s = step(s, s.negotiation.result ? { type: 'NEG_CLOSE' } : { type: 'NEG_LEAVE' });
    else if (s.activeEvent) s = step(s, { type: 'RESOLVE', choice: 0 });
    else s = step(s, { type: 'END_DAY' });
  }
  return s;
}

describe('ekip', () => {
  it('oyun Cemil ve 3 adayla başlar', () => {
    const s = newGame(1);
    expect(st.staffOf(s, 'sahaci')?.name).toBe('Cemil');
    expect(s.candidates.length).toBe(3);
  });

  it('usta işe alınır, atölye tamiri yarı fiyatına aynı gün biter', () => {
    let s = withGallery(2);
    s.cash = 500000;
    const usta = s.candidates.find((c) => c.role === 'usta')!;
    s = step(s, { type: 'HIRE', id: usta.id });
    expect(st.staffOf(s, 'usta')?.id).toBe(usta.id);
    const car = s.gallery.vehicles[0];
    const d = car.revealed[0];
    const cash = s.cash;
    s = step(s, { type: 'CAR_REPAIR_INHOUSE', id: car.id, defectId: d.id });
    expect(s.cash).toBe(cash - st.inHouseCost(d));
    expect(s.gallery.vehicles[0].status).toBe('tamirde');
    expect(s.gallery.vehicles[0].repairReadyDay).toBe(s.day);
  });

  it('aynı role ikinci kişi alınamaz', () => {
    let s = newGame(3);
    const sahaci = s.candidates.find((c) => c.role === 'sahaci')!;
    expect(st.canHire(s, sahaci.id)).not.toBeNull();
  });

  it('kovunca hakkı ödenir', () => {
    let s = newGame(4);
    const c = st.staffOf(s, 'sahaci')!;
    const cash = s.cash;
    s = step(s, { type: 'FIRE', id: c.id });
    expect(st.staffOf(s, 'sahaci')).toBeUndefined();
    expect(s.cash).toBe(cash - st.severance(c));
  });

  it('yevmiye gün sonunda kasadan düşer, sahacısız saha daha hızlı yıpranır', () => {
    const a = day(newGame(9));
    const b = step(newGame(9), { type: 'FIRE', id: 'p0' });
    expect(a.report?.expense.maas).toBeGreaterThan(0);
    expect(st.wearFactor(b)).toBeGreaterThan(st.wearFactor(newGame(9)));
    expect(st.kantinFactor(b)).toBeLessThan(st.kantinFactor(newGame(9)));
  });

  it('usta göz atması bedava ve tek sefer', () => {
    let s = withGallery(5);
    s = step(s, { type: 'HIRE', id: s.candidates.find((c) => c.role === 'usta')!.id });
    const car = s.gallery.vehicles[0];
    const cash = s.cash;
    s = step(s, { type: 'CAR_PEEK', id: car.id });
    expect(s.cash).toBe(cash);
    expect(s.gallery.vehicles[0].peeked).toBe(true);
    expect(st.canPeek(s, s.gallery.vehicles[0])).not.toBeNull();
  });
});

import { describe as d2, expect as e2, it as i2 } from 'vitest';
import { newGame as ng2, staff as st2, pitch as pt2 } from './index';
d2('bekçi ve sosyal medya uzmanı', () => {
  i2('5. günden sonra adaylarda çıkar; tutulunca etkisi görünür', () => {
    const s = ng2(21);
    s.day = st2.NEW_ROLE_DAY;
    st2.refreshCandidates(s);
    const c = s.candidates.find((x) => x.role === 'bekci' || x.role === 'sosyal');
    e2(c).toBeTruthy();
    const d0 = pt2.demand(s, 20);
    s.staff.push(st2.makeStaff(s, 'sosyal', 'hi'));
    e2(pt2.demand(s, 20)).toBeGreaterThan(d0);
    s.staff.push(st2.makeStaff(s, 'bekci', 'mid'));
    e2(st2.bekciWear(s)).toBeLessThan(1);
  });
});
