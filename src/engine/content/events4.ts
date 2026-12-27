import type { EventDef } from '../events';
import { money } from '../format';
import { addCash, adjTrust, log } from '../helpers';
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
    id: 'balon_hurda',
    tag: 'galeri',
    icon: 'recycle',
    title: () => 'Hurdacı kapıda',
    text: (c) => `${c.text} Ya da parçaları saklarsın; sanayide bir sonraki tamir %20 ucuza gelir.`,
    choices: (c) => [
      { label: `Sat, ${money(c.gain)} al`, apply: (s) => { addCash(s, c.gain, 'yan_gelir', 'Hurdacıya eski parçalar'); log(s, `Hurdacıya parçaları verdin: +${money(c.gain)}.`, 'good'); } },
      { label: 'Parçaları sakla', hint: 'Bir sonraki tamir %20 indirimli', apply: (s) => { if (s.rhythm) s.rhythm.parts = true; log(s, 'Parçalar depoda. Sıradaki tamir %20 ucuz.', 'info'); } },
    ],
  },
  {
    id: 'balon_cay',
    tag: 'genel',
    icon: 'coffee',
    title: () => 'Esnaf çayı',
    text: () => 'Karşı dükkânda çay demlenmiş, esnaf toplanmış. Oturursan güven kazanırsın; ama sen çaydayken galeriye gelen alıcı bekler mi bilinmez.',
    choices: () => [
      { label: 'Otur, yarım saat sohbet', hint: 'Güven +2 · 30 dk · ilandaki aracın alıcısı kaçabilir', apply: (s) => { adjTrust(s, 2); if (s.gallery.vehicles.some((v) => v.status === 'stokta' && v.listPrice) && chance(s, 0.3)) { if (s.rhythm) s.rhythm.skipBuyer = s.day; log(s, 'Sen çaydayken biri galeriye bakıp gitmiş; bugünkü sıradaki alıcı kaçtı.', 'warn'); } else log(s, 'Esnafla dertleştiniz. Güven +2.', 'good'); return 30; } },
      { label: 'Ayaküstü selam ver', hint: 'Güven +0,5 · 5 dk', apply: (s) => { adjTrust(s, 0.5); return 5; } },
    ],
  },
  {
    id: 'balon_kola',
    tag: 'saha',
    icon: 'cup',
    title: () => 'Toptancı',
    text: (c) => `${c.text} Bu akşam rezerveli ${c.evening} maç var. ${c.evening ? 'Mal akşam satılır.' : 'Maç yoksa mal elde kalır, bozulur.'}`,
    choices: (c, s) => [
      { label: `Koliyi al (${money(c.cost)})`, hint: c.evening ? 'Bu akşam kantin cirosu %50 fazla' : 'Akşam maç yok: risk', disabled: s.cash < c.cost ? 'Kasada yeterli para yok' : null, apply: (s) => { addCash(s, -c.cost, 'kantin', 'Toptancıdan koli'); s.pitch.kantinBoostDays = Math.max(s.pitch.kantinBoostDays, 1); log(s, 'Kantin dolu: bu akşam ciro %50 fazla.', 'good'); } },
      { label: 'Gerek yok', apply: () => {} },
    ],
  },
  {
    id: 'kapi_musterisi',
    tag: 'galeri',
    icon: 'door',
    title: (c) => (c.randevu ? 'Randevulu müşteri geldi' : 'Kapıda müşteri'),
    text: (c, s) => {
      const v = carById(s, c.carId);
      const car = v?.title ?? 'araca';
      const o = money(c.offer);
      if (c.randevu) return `${c.buyer} söz verdiği saatte kapıda. ${car} etrafında iki tur attı, lastiğe bir tekme: "${o} nakit veririm, bugün biter."`;
      return [
        `${c.buyer} galeriye girdi, ${car} bakıyor: "Usta, ${o} nakit veririm, şimdi alırım."`,
        `${c.buyer} elinde poşetle içeri girdi, poşeti tezgâha koydu: "${o} içinde. ${car} benim olsun, akşam yola çıkacağım."`,
        `${c.buyer} kapıdan seslendi: "Ustam, şu ${car} kaç? Yok yok söyleme; ben ${o} diyorum, el sıkışalım."`,
        `${c.buyer} telefondaki karısıyla konuşa konuşa girdi: "Hanım tamam dedi. ${o} nakit, hemen şimdi."`,
        `${c.buyer} aylardır bu modeli arıyormuş: "${o}, son sözüm. Kayınbiraderim noterde bekliyor."`,
        `${c.buyer} cebinden bir deste para çıkardı: "Pazarlık sevmem usta. ${o}. Olur mu, olmaz mı?"`,
      ][(s.day * 7 + (c.offer % 997)) % 6];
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
