import type { EventDef } from '../events';
import { money, round } from '../format';
import { addCash, adjSat, clamp, log } from '../helpers';
import { mevsimOf } from '../systems/mevsim';
import { lv } from '../systems/tesis';
import { ek } from '../tr';
import { chance, pick, randRange } from '../rng';
import type { GameState } from '../types';
import { generateOffer } from './cars';
import { carById, carVisibleValue, sellCar } from '../systems/gallery';

/** Galeri–saha bağları (panel kararı B8): sahanın takımları galerinin müşterisi, galerinin müşterisi sahanın takımı */
const H = (h: number) => h * 60;
const team = (s: GameState, id: string) => s.pitch.teams.find((t) => t.id === id);
const listed = (s: GameState) => s.gallery.vehicles.filter((v) => v.status === 'stokta' && v.listPrice && !v.deposit);

export const BAG_EVENTS: EventDef[] = [
  {
    id: 'kar_yagdi',
    tag: 'saha',
    icon: '❄️',
    random: {
      weight: 3, from: H(12), to: H(17), cooldown: 5,
      can: (s) => mevsimOf(s) === 'kis' && lv(s, 'cati') === 0 && s.pitch.slots.some((x) => x.hour >= 19 && x.status === 'rezerve'),
    },
    title: () => 'Kar yağıyor',
    text: () => 'Öğleden beri lapa lapa kar yağıyor; saha bembeyaz. Akşamki takımlar "oynanır mı abi?" diye arıyor.',
    choices: (_c, s) => [
      {
        label: 'Sahacıyla kar küre',
        hint: '1.500 ₺ yevmiye + 2 saat · maçlar oynanır',
        disabled: s.cash < 1500 ? 'Kasada yeterli para yok' : null,
        apply: (s) => { addCash(s, -1500, 'bakim', 'Kar küreme'); s.pitch.facilities.zemin.condition = Math.max(0, s.pitch.facilities.zemin.condition - 3); log(s, 'Saha küreklendi, çizgiler yeniden boyandı. Maçlar oynanacak.', 'good'); return 120; },
      },
      {
        label: 'Akşam maçlarını ertele',
        hint: 'Bu akşam gelir yok; takımlar anlayışla karşılar.',
        apply: (s) => {
          let n = 0;
          for (const x of s.pitch.slots) if (x.hour >= 19 && x.status === 'rezerve') { if (x.deposit) addCash(s, -x.deposit, 'saha', `${x.teamName} kapora iadesi`); x.status = 'iptal'; n++; }
          for (const t of s.pitch.teams) if (t.active) t.satisfaction = clamp(t.satisfaction + 1, 0, 100);
          log(s, `Kar yüzünden ${n} maç ertelendi.`, 'warn');
        },
      },
      { label: '"Karda top güzel olur"', hint: 'Memnuniyet düşer, sakatlık riski', apply: (s) => { adjSat(s, -6); s.pitch.facilities.zemin.condition = Math.max(0, s.pitch.facilities.zemin.condition - 8); } },
    ],
  },
  {
    id: 'kaptan_araba',
    tag: 'galeri',
    icon: '🚗',
    random: {
      weight: 2.5, from: H(11), to: H(18), cooldown: 6, minDay: 4,
      can: (s) => listed(s).length > 0 && s.pitch.teams.some((t) => t.active && t.satisfaction >= 60 && (t.played ?? 0) >= 2),
      prepare: (s) => {
        const tm = pick(s, s.pitch.teams.filter((t) => t.active && t.satisfaction >= 60 && (t.played ?? 0) >= 2));
        const v = pick(s, listed(s));
        return { id: tm.id, carId: v.id, offer: round(v.listPrice! * randRange(s, 0.94, 0.97), 1000) };
      },
    },
    title: () => 'Kaptan galeride',
    text: (c, s) => {
      const t = team(s, c.id), v = carById(s, c.carId);
      return `${t?.captain} (${t?.name}) maçtan önce galeriye uğradı, ${v?.title ?? 'araca'} bakıyor: "Abi her hafta sahandayız, bir güzellik yap. ${money(c.offer)} nakit, hemen alırım."`;
    },
    choices: (c, s) => {
      const v = carById(s, c.carId);
      const ok = v && v.status === 'stokta' && v.listPrice ? null : 'Araç artık satılık değil';
      return [
        {
          label: `Tamam, ${money(c.offer)}`,
          hint: 'Hemen satılır; takımın sadakati artar.',
          disabled: ok,
          apply: (s) => { const v = carById(s, c.carId)!; const t = team(s, c.id); sellCar(s, v, c.offer, `${t?.captain} (${t?.name})`); if (t) { t.satisfaction = clamp(t.satisfaction + 12, 0, 100); t.reliability = Math.min(0.97, t.reliability + 0.03); } },
        },
        {
          label: `"İlan fiyatı ${money(v?.listPrice ?? 0)}, kardeşim"`,
          hint: 'Yarı yarıya alır; almazsa biraz bozulur.',
          disabled: ok,
          apply: (s) => {
            const v = carById(s, c.carId)!; const t = team(s, c.id);
            if (chance(s, 0.5)) sellCar(s, v, v.listPrice!, `${t?.captain} (${t?.name})`);
            else { if (t) t.satisfaction = clamp(t.satisfaction - 5, 0, 100); log(s, `${t?.captain}: "Esnaflık bu değil abi." Almadı.`, 'warn'); }
          },
        },
        { label: '"O araba satılık değil"', apply: () => {} },
      ];
    },
  },
  {
    id: 'mac_sonu_satici',
    tag: 'galeri',
    icon: '🔑',
    random: {
      weight: 2.5, from: H(20), to: H(23), cooldown: 5, minDay: 4,
      watch: 'maçtan çıkan bir oyuncu araba satacaktı, seni bulamadı.',
      can: (s) => s.pitch.slots.some((x) => x.status === 'oynandi' && x.teamId) && s.gallery.offers.length < 6,
      prepare: (s) => {
        const slot = pick(s, s.pitch.slots.filter((x) => x.status === 'oynandi' && x.teamId));
        const o = generateOffer(s);
        const vis = carVisibleValue(o.vehicle);
        return { team: slot.teamName, who: pick(s, ['Sinan', 'Erdem', 'Uğur', 'Taner', 'Onur', 'Cem']), offer: o, ask: round(vis * randRange(s, 0.86, 0.91), 1000) };
      },
    },
    title: () => 'Maçtan sonra bir teklif',
    text: (c) => `${c.team} oyuncusu ${c.who} soyunma odasından çıkarken yanaştı: "Abi ${c.offer.vehicle.title} satıyorum, düğün masrafı var. Galeriye yakışır, sana ${money(c.ask)} veririm."`,
    choices: (c) => [
      {
        label: 'Oto pazarına ekle, yarın bakarım',
        hint: 'Piyasanın altında; ekspertizi sen yaptırırsın.',
        apply: (s) => {
          const o = structuredClone(c.offer);
          o.sellerType = 'sahibinden';
          o.seller = `${c.who} (${c.team})`;
          o.ask = c.ask;
          o.reservation = round(c.ask * 0.93, 1000);
          o.expiresDay = s.day + 2;
          o.blurb = 'Sahanın müdavimi. Acelesi var, pazarlığa açık.';
          s.gallery.offers.unshift(o);
          log(s, `${o.vehicle.title} ${ek(money(c.ask), 'e')} oto pazarına düştü (2 gün).`, 'good');
        },
      },
      { label: '"Şimdilik almıyorum"', apply: () => {} },
    ],
  },
];

