import type { EventDef } from '../events';
import { money } from '../format';
import { addCash, adjTrust, log } from '../helpers';
import { chance } from '../rng';
import type { GameState } from '../types';
import { addNote, season } from '../systems/finance';
import { ek } from '../tr';

/** Riskli büyük kararlar: ya batırır ya uçurur. Beklenen değer hafif artı, sapma yüksek. */
const k = (s: GameState) => 1 + 0.5 * (season(s) - 1);
const R = (n: number) => Math.round(n / 1000) * 1000;
const need = (s: GameState, n: number) => (s.cash < n ? 'Kasada yeterli para yok' : null);
const pool = (minDay: number, cooldown: number, stake: (s: GameState) => number) => ({
  weight: 0.55,
  from: 10 * 60,
  to: 17 * 60,
  cooldown,
  minDay,
  can: (s: GameState) => s.cash >= stake(s) * 0.5,
});

const ihaleStake = (s: GameState) => R(20000 * k(s));
const ortakStake = (s: GameState) => R(30000 * k(s));
const reklamStake = (s: GameState) => R(12000 * k(s));
const cayStake = (s: GameState) => R(8000 * k(s));
const arsaStake = (s: GameState) => R(40000 * k(s));

export const RISK_EVENTS: EventDef[] = [
  {
    id: 'risk_ihale',
    tag: 'kasa',
    icon: 'gavel',
    random: pool(6, 9, ihaleStake),
    title: () => 'Belediye ihalesi',
    text: (_c, s) => `Belediye hurdaya ayırdığı servis araçlarını kapalı zarfla satıyor. Tutarsa parçası bile iki katı eder; tutmazsa zarf sahibine gider, sen hurda fiyatına kalırsın. Büyük zarf ${money(ihaleStake(s))}.`,
    choices: (_c, s) => {
      const go = (stake: number) => (s: GameState) => {
        addCash(s, -stake, 'yan_gelir', 'İhale zarfı');
        if (chance(s, 0.42)) {
          addCash(s, stake * 2, 'yan_gelir', 'İhale kazanıldı, parçalar satıldı');
          log(s, `İhaleyi aldın! Parçaları sanayiye ${ek(money(stake * 2), 'e')} dağıttın.`, 'good');
        } else {
          addCash(s, R(stake * 0.55), 'yan_gelir', 'İhale kaybedildi, hurda payı');
          log(s, `Zarf başkasına çıktı; elinde kalan hurda ${money(R(stake * 0.55))} etti.`, 'bad');
        }
        return 60;
      };
      return [
        { label: `Büyük zarf (${money(ihaleStake(s))})`, hint: '%42 iki katı · %58 yarısı gider', disabled: need(s, ihaleStake(s)), apply: go(ihaleStake(s)) },
        { label: `Küçük zarf (${money(R(ihaleStake(s) / 2))})`, hint: 'Aynı şans, yarı risk', disabled: need(s, R(ihaleStake(s) / 2)), apply: go(R(ihaleStake(s) / 2)) },
        { label: 'Bulaşma', apply: () => {} },
      ];
    },
  },
  {
    id: 'risk_ortaklik',
    tag: 'kasa',
    icon: 'handshake',
    random: pool(5, 12, ortakStake),
    title: () => 'Emlakçı Rıza\'nın teklifi',
    text: (_c, s) => `Emlakçı Rıza: "Sanayideki boş dükkânı yarı yarıya alalım. On güne iki katına satarız, söz." Payın ${money(ortakStake(s))}. Rıza'nın sözü genelde tutar. Genelde.`,
    choices: (_c, s) => {
      const go = (stake: number) => (s: GameState) => {
        addCash(s, -stake, 'yan_gelir', 'Rıza ile dükkân ortaklığı');
        addNote(s, { direction: 'alacak', amount: stake * 2, dueDay: s.day + 10, counterparty: 'Emlakçı Rıza', reason: 'Dükkân ortaklığı', defaultRisk: 0.3 });
        log(s, `Rıza ile el sıkıştınız. 10 gün sonra ${money(stake * 2)} alacağın var (Kasa'da görünür).`, 'info');
        return 30;
      };
      return [
        { label: `Gir (${money(ortakStake(s))})`, hint: '10 gün sonra iki katı · %30 gecikme ya da batma', disabled: need(s, ortakStake(s)), apply: go(ortakStake(s)) },
        { label: `Yarısıyla gir (${money(R(ortakStake(s) / 2))})`, disabled: need(s, R(ortakStake(s) / 2)), apply: go(R(ortakStake(s) / 2)) },
        { label: '"Benim işim araba"', apply: () => {} },
      ];
    },
  },
  {
    id: 'risk_reklam',
    tag: 'galeri',
    icon: 'megaphone',
    random: pool(4, 10, reklamStake),
    title: () => 'Yerel TV reklamı',
    text: (_c, s) => `Yerel kanal akşam haberlerinden önce reklam kuşağı satıyor: ${money(reklamStake(s))}. Tutarsa bir hafta galeriye alıcı yağar; tutmazsa kimse izlememiş olur.`,
    choices: (_c, s) => [
      {
        label: `Reklamı ver (${money(reklamStake(s))})`,
        hint: '%55 bir hafta alıcı yağar',
        disabled: need(s, reklamStake(s)),
        apply: (s) => {
          addCash(s, -reklamStake(s), 'yan_gelir', 'Yerel TV reklamı');
          if (chance(s, 0.55)) {
            if (s.rhythm) s.rhythm.boostUntil = s.day + 6;
            adjTrust(s, 2);
            log(s, 'Reklam tuttu! "Seni televizyonda gördük" diyen alıcılar kapıda. Bir hafta alıcı bol.', 'good');
          } else log(s, 'Reklam maç saatine denk geldi; kimse izlememiş.', 'bad');
          return 30;
        },
      },
      { label: 'Ağızdan ağıza yeter', apply: () => {} },
    ],
  },
  {
    id: 'risk_cay',
    tag: 'saha',
    icon: 'truck',
    random: pool(4, 8, cayStake),
    title: () => 'Faturasız çay',
    text: (_c, s) => `Bir TIR şoförü 200 koli çayı acil bozdurmak istiyor: ${money(cayStake(s))}, fatura yok. Kahvehanelere dağıtırsan iki katı eder. Zabıta görürse iş değişir.`,
    choices: (_c, s) => [
      {
        label: `Hepsini al (${money(cayStake(s))})`,
        hint: '%70 iki kat kâr · %30 zabıta cezası ve güven kaybı',
        disabled: need(s, cayStake(s)),
        apply: (s) => {
          const st = cayStake(s);
          addCash(s, -st, 'kantin', 'Faturasız çay');
          if (chance(s, 0.7)) {
            addCash(s, st * 2, 'kantin', 'Çay kahvehanelere dağıtıldı');
            s.pitch.kantinBoostDays = Math.max(s.pitch.kantinBoostDays, 2);
            log(s, `Çaylar kapış kapış gitti: ${money(st * 2)}. Kantin de iki gün dolu.`, 'good');
          } else {
            addCash(s, -R(st * 0.6), 'ceza', 'Zabıta: faturasız mal');
            adjTrust(s, -6);
            log(s, 'Zabıta depoya girdi. Mallara el kondu, üstüne ceza. Çarşı konuşuyor.', 'bad');
          }
          return 45;
        },
      },
      { label: '"Faturasız iş yapmam"', hint: 'Güven artar', apply: (s) => { adjTrust(s, 1); } },
    ],
  },
  {
    id: 'risk_arsa',
    tag: 'kasa',
    icon: 'map',
    random: pool(10, 30, arsaStake),
    title: () => 'Köydeki tarla',
    text: (_c, s) => `Uzak bir akraban köydeki tarlayı ${ek(money(arsaStake(s)), 'e')} satıyor. Söylentiye göre yanından otoyol geçecek; geçerse iki hafta içinde üç katına alıcı çıkar. Geçmezse tarla tarla kalır.`,
    choices: (_c, s) => [
      {
        label: `Tarlayı al (${money(arsaStake(s))})`,
        hint: '14 gün sonra üç katı · %55 yol geçmez, tarla elde kalır',
        disabled: need(s, arsaStake(s)),
        apply: (s) => {
          const st = arsaStake(s);
          addCash(s, -st, 'yan_gelir', 'Köydeki tarla');
          if (chance(s, 0.45)) {
            addNote(s, { direction: 'alacak', amount: st * 3, dueDay: s.day + 14, counterparty: 'Otoyol müteahhidi', reason: 'Tarla satışı', defaultRisk: 0.05 });
            log(s, `Tapu senin. Kulağına fısıldadılar: yol kesin geçiyor. Müteahhit ${money(st * 3)} için söz verdi.`, 'good');
          } else {
            addNote(s, { direction: 'alacak', amount: R(st * 0.7), dueDay: s.day + 14, counterparty: 'Köylü komşu', reason: 'Tarla geri satışı', defaultRisk: 0.1 });
            log(s, `Yol başka köyden geçecekmiş. Komşu tarlayı ${ek(money(R(st * 0.7)), 'e')} almaya razı.`, 'warn');
          }
          return 60;
        },
      },
      { label: '"Toprak bilmem ben"', apply: () => {} },
    ],
  },
];
