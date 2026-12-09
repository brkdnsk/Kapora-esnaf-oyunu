import type { EventDef } from '../events';
import { money } from '../format';
import { adjTrust, log } from '../helpers';
import { chance } from '../rng';
import type { GameState } from '../types';
import { carById, sellCar } from '../systems/gallery';
import { startSell } from '../systems/negotiation';

const carOk = (s: GameState, id: string) => {
  const v = carById(s, id);
  return v && v.status === 'stokta' && v.listPrice ? v : null;
};

/** Ritim yöneticisinin çıkardığı kısa kartlar */
export const RHYTHM_EVENTS: EventDef[] = [
  {
    id: 'kapi_musterisi',
    tag: 'galeri',
    icon: 'door',
    title: () => 'Kapıda müşteri',
    text: (c, s) => {
      const v = carById(s, c.carId);
      return `${c.buyer} galeriye girdi, ${v?.title ?? 'araca'} bakıyor: "Usta, ${money(c.offer)} nakit veririm, şimdi alırım."`;
    },
    choices: (c, s) => {
      const v = carOk(s, c.carId);
      const gone = v ? null : 'Araç artık satılık değil';
      return [
        {
          label: `Tamam, ${money(c.offer)}`,
          hint: 'Hemen satılır, nakit kasaya girer.',
          disabled: gone,
          apply: (s) => {
            const car = carOk(s, c.carId);
            if (car) sellCar(s, car, c.offer, c.buyer);
          },
        },
        {
          label: `"${money(c.counter)}, son fiyat"`,
          hint: c.p >= 0.5 ? 'İlan fiyatın makul, büyük ihtimalle razı olur.' : c.p >= 0.35 ? 'Yarı yarıya. Kaçabilir.' : 'İlan pahalı, büyük ihtimalle gider.',
          disabled: gone,
          apply: (s) => {
            const car = carOk(s, c.carId);
            if (!car) return;
            if (chance(s, c.p)) sellCar(s, car, c.counter, c.buyer);
            else log(s, `${c.buyer} "pahalı" deyip çıktı gitti.`, 'warn');
          },
        },
        {
          label: 'Otur, pazarlık edelim',
          hint: 'Uzun pazarlık masası açılır.',
          disabled: gone,
          apply: (s) => {
            if (!carOk(s, c.carId)) return;
            startSell(s, { carId: c.carId, buyer: c.buyer, arch: 'aceleci', offer: c.offer, max: Math.round(c.counter * 1.0), risk: 0.15, trade: null });
          },
        },
        {
          label: 'Satılık değil, sağ ol',
          apply: (s) => {
            adjTrust(s, -0.5);
          },
        },
      ];
    },
  },
];
