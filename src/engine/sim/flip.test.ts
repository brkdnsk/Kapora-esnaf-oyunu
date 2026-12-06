import { it } from 'vitest';
import { newGame } from '../index';
import { generateOffer } from '../content/cars';
import { carTrueValue } from '../systems/gallery';

it('al-sat marjı (ilan tabanında alıp gerçek değerin ~%95i ile satarsa)', () => {
  const s = newGame(99);
  const by: Record<string, { n: number; blind: number; inspected: number; bad: number }> = {};
  for (let i = 0; i < 3000; i++) {
    const o = generateOffer(s);
    const b = (by[o.sellerType] ??= { n: 0, blind: 0, inspected: 0, bad: 0 });
    const hit = o.vehicle.hidden.reduce((a, d) => a + d.valueHit, 0);
    const sale = carTrueValue(o.vehicle) * 0.95;
    b.n++;
    b.blind += (sale - o.reservation) / o.reservation; // ekspertizsiz al
    b.inspected += (sale - (o.reservation - hit * 0.75) - 2500) / o.reservation; // ekspertizli
    if (sale < o.reservation) b.bad++;
  }
  for (const [k, b] of Object.entries(by))
    console.log(`${k}: kör alım %${((b.blind / b.n) * 100).toFixed(1)} · ekspertizli %${((b.inspected / b.n) * 100).toFixed(1)} · zarar ihtimali (kör) %${((b.bad / b.n) * 100).toFixed(0)}`);
});
