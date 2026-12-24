import { follow } from './events7';
import { rememberSale } from '../systems/life';
import type { EventDef } from '../events';
import { BAL } from '../constants';
import { hourLabel, money, round } from '../format';
import { addCash, adjSat, adjTrust, clamp, log, queueEvent, weekday } from '../helpers';
import { adjMood, isTemperamental, onDuty, quit, ROLE_LABEL, staffById } from '../systems/staff';
import { chance, pick, randInt, randRange } from '../rng';
import type { GameState } from '../types';
import { addNote, discountRate, payNote } from '../systems/finance';
import { ARCHETYPES, carById, carVisibleValue, payConsignor, revealAll, sellCar, stockCount } from '../systems/gallery';
import { startSell, type SellCtx } from '../systems/negotiation';
import { borrow as dayiBorrow, canBorrow as dayiCan, isDayi, loanAmount as dayiAmount } from '../systems/dayi';
import { bookSlot, demand, freeSlot, randomTeam, slotAt, teamOf } from '../systems/pitch';
import { priceMul, TRAITS } from '../systems/takim';
import { dropped } from '../systems/abone';
import { setOto } from '../systems/otobakim';
import { ek } from '../tr';

const H = (h: number) => h * 60;
/** Tefecinin bir oyuncuya açık tutacağı en fazla borç */
export const TEFECI_LIMIT = 120000;
const noteOf = (s: GameState, id: string) => s.ledger.notes.find((n) => n.id === id)!;

export const EVENT_DEFS: EventDef[] = [
  // ───────────────────────── HALI SAHA (sistem) ─────────────────────────
  {
    id: 'rezervasyon_talebi',
    tag: 'saha',
    icon: '📞',
    title: () => 'Telefon çalıyor',
    text: (c, s) => {
      const tm = s.pitch.teams.find((x) => x.id === c.teamId);
      const who = tm?.played ? ` ${tm.played} maçtır bizde oynuyorlar.` : '';
      return `${c.captain} (${c.team}): "Abi bu akşam ${hourLabel(c.hour)} boş mu? Bir saat yazar mısın?"${who}`;
    },
    choices: (c, s) => {
      const release = (s: GameState) => {
        const sl = slotAt(s, c.hour);
        if (sl) sl.callPending = false;
      };
      const team = s.pitch.teams.find((x) => x.id === c.teamId);
      const t = { name: c.team, captain: c.captain, reliability: c.rel, team };
      const shown = team ? round(c.price * priceMul(team), 100) : c.price;
      return [
        {
          label: `Yazdım, ${money(shown)}`,
          hint: team?.trait ? `${TRAITS[team.trait].label}: ${TRAITS[team.trait].hint}` : undefined,
          apply: (s) => {
            bookSlot(s, c.hour, { ...t, price: c.price });
            log(s, `${c.team} → ${hourLabel(c.hour)} yazıldı.`, 'good');
          },
        },
        {
          label: `Kapora iste (${money(BAL.depositAmount)})`,
          hint: 'Gelmezlerse kapora sende kalır. Herkes sevmez.',
          apply: (s) => {
            if (chance(s, 0.72)) {
              bookSlot(s, c.hour, { ...t, price: c.price, deposit: BAL.depositAmount, reliability: Math.min(0.97, c.rel + 0.08) });
              log(s, `${c.team} kaporayı IBAN'a attı, ${hourLabel(c.hour)} kesin.`, 'good');
            } else {
              release(s);
              log(s, `Kapora deyince "tamam abi sonra ararım" dedi, aramadı.`, 'warn');
            }
          },
        },
        {
          label: `"${money(c.price + 300)}, akşam saati abi"`,
          hint: 'Akşam saatinde pazarlık payı var ama kaçabilir.',
          apply: (s) => {
            const p = clamp(0.25 + demand(s, c.hour) * 0.3, 0.2, 0.8);
            if (chance(s, p)) {
              bookSlot(s, c.hour, { ...t, price: c.price + 300 });
              log(s, `${c.team} söylene söylene ${ek(money(c.price + 300), 'e')} razı oldu.`, 'good');
            } else {
              release(s);
              log(s, `${c.team}: "Karşı saha daha ucuz abi" deyip kapattı.`, 'warn');
            }
          },
        },
        { label: 'Dolu de, kapat', apply: (s) => release(s) },
      ];
    },
  },
  {
    id: 'son_dakika_iptal',
    tag: 'saha',
    icon: '❌',
    title: (c) => `${hourLabel(c.hour)} maçı iptal mi?`,
    text: (c, s) => {
      const sl = slotAt(s, c.hour)!;
      const h = ek(hourLabel(c.hour), 'i');
      const why = [
        `"Abi kusura bakma, adam toplayamadık. ${h} iptal edelim."`,
        `"Abi yarısı işten çıkamadı, bugünkü ${h} yakalım mı, haftaya telafi?"`,
        `"Abi bizim kalecinin düğünü varmış, kimse hatırlamamış. ${h} iptal etsek?"`,
        `"Abi maç var akşam, derbi! Çocuklar maçı izlemek istiyor, ${h} bıraksak?"`,
        `"Abi hava bozuyor diyorlar, çocuklar gelmek istemiyor. ${h} iptal edelim mi?"`,
        `"Abi iki kişi grip oldu, beş kişi kaldık. ${h} vazgeçiyoruz."`,
      ][(s.day + c.hour) % 6];
      return `${sl.teamName} kaptanı ${sl.captain}: ${why}${sl.deposit ? ` (Kapora: ${money(sl.deposit)})` : ''}`;
    },
    choices: (c, s) => {
      const sl = slotAt(s, c.hour)!;
      const team = teamOf(s, sl);
      const out: ReturnType<EventDef['choices']> = [];
      if (sl.deposit > 0)
        out.push({
          label: 'Kapora yanar, kusura bakma',
          apply: (s) => {
            const sl = slotAt(s, c.hour)!;
            const team = teamOf(s, sl);
            sl.status = 'iptal';
            if (team) team.satisfaction = clamp(team.satisfaction - 8, 0, 100);
            log(s, `${sl.teamName} iptal etti, kapora kasada kaldı.`, 'warn');
          },
        });
      out.push({
        label: sl.deposit ? 'Tamam, kaporayı iade et' : 'Tamam, hayırlısı',
        hint: 'Esnaflık bu. Takım bunu unutmaz.',
        apply: (s) => {
          const sl = slotAt(s, c.hour)!;
          const team = teamOf(s, sl);
          if (sl.deposit) addCash(s, -sl.deposit, 'saha', `${sl.teamName} kapora iadesi`);
          sl.status = 'iptal';
          if (team) team.satisfaction = clamp(team.satisfaction + 6, 0, 100);
          adjTrust(s, 1);
        },
      });
      out.push({
        label: 'Yerine takım bul (30 dk telefon)',
        hint: 'Gruplara yaz, eski müşterileri ara.',
        apply: (s) => {
          const sl = slotAt(s, c.hour)!;
          const oldName = sl.teamName;
          const keptDeposit = sl.deposit;
          if (chance(s, clamp(0.25 + demand(s, c.hour) * 0.25, 0.2, 0.75))) {
            const t = randomTeam(s);
            freeSlot(sl);
            bookSlot(s, c.hour, { ...t, price: round(s.pitch.basePrice * 0.9, 100) });
            log(s, `${oldName} yerine ${t.name} bulundu!${keptDeposit ? ' Kapora da kasada.' : ''}`, 'good');
          } else {
            sl.status = 'iptal';
            log(s, `Kimse bulunamadı, ${hourLabel(c.hour)} boş geçecek.`, 'bad');
          }
          return 30;
        },
      });
      if (team)
        out.push({
          label: '"Ya gelin ya parasını ödeyin"',
          hint: 'Sabit takım. Sert çıkmak ilişkiyi zedeler.',
          apply: (s) => {
            const sl = slotAt(s, c.hour)!;
            const team = teamOf(s, sl)!;
            team.satisfaction = clamp(team.satisfaction - 12, 0, 100);
            if (chance(s, 0.5)) {
              log(s, `${team.name} söylendi ama eksik de olsa gelecek.`, 'info');
            } else {
              sl.status = 'iptal';
              addCash(s, Math.round(sl.price / 2) - sl.deposit, 'saha', `${team.name} iptal bedeli`);
              log(s, `${team.name} yarım ücret ödedi, gelmeyecek.`, 'warn');
            }
          },
        });
      return out;
    },
  },
  {
    id: 'eksik_oyuncu',
    tag: 'saha',
    icon: '🙋',
    title: () => 'Acil adam lazım!',
    text: (c, s) => {
      const tm = slotAt(s, c.hour)?.teamName;
      return [
        `${tm} sahaya çıktı ama bir kişi eksik. Kaptan: "Abi bir adam bulsan, maçı yakmayalım."`,
        `${tm} kalecisi trafiğe takılmış, gelemiyor. Kaptan eldivenleri sallıyor: "Abi kaleye geçecek biri var mı?"`,
        `${tm} takımından biri işten çıkamamış. "Abi 6'ya 6 olmaz, bir adam ayarla, maç sonu çaylar bizden."`,
        `${tm} bir kişi eksik geldi; kaptan telefonla son bir arkadaşı arıyor, açan yok. Gözler sende.`,
        `${tm} sahada beş kişi; altıncıları "nişanlımla kavga ettim, gelemem" diye mesaj atmış. Kaptan sana bakıyor.`,
        `${tm} oyuncularından biri ısınırken baldırını çekti. "Abi yerine birini bul, para bizden."`,
        `${tm} takımının forveti yanlış sahaya gitmiş, öbür semtte bekliyor. "Abi yetişemez, bir adam lazım."`,
        `${tm} kaptanı kenarda bekleyen gençlere bakıp sana fısıldadı: "Abi şunlardan biri gelir mi bizim tarafa?"`,
      ][(s.day + c.hour) % 8];
    },
    choices: (c, s) => [
      {
        label: onDuty(s, 'sahaci') ? `${onDuty(s, 'sahaci')!.name} girsin` : 'Sahacı girsin',
        hint: 'Sahacı sever ama yorulur.',
        disabled: !onDuty(s, 'sahaci') ? 'Bugün sahacı yok' : onDuty(s, 'sahaci')!.mood < 15 ? 'Sahacı küs, girmez' : null,
        apply: (s) => {
          const x = onDuty(s, 'sahaci')!;
          adjMood(x, -10);
          adjSat(s, 1.5);
          log(s, `${x.name} kaleye geçti, maç kurtuldu.`, 'good');
        },
      },
      {
        label: 'Kantindeki gence sor (çay benden)',
        apply: (s) => {
          addCash(s, -100, 'kantin', 'Çay ikramı');
          if (chance(s, 0.7)) {
            adjSat(s, 1);
            log(s, 'Kantindeki genç kramponu kaptı geldi.', 'good');
          } else {
            adjSat(s, -2);
            log(s, '"Abi dizim sakat" dedi. Eksik oynadılar.', 'warn');
          }
        },
      },
      {
        label: 'Eksik oynasınlar, 300 ₺ indirim',
        apply: (s) => {
          const sl = slotAt(s, c.hour);
          if (sl) sl.price = Math.max(0, sl.price - 300);
        },
      },
      {
        label: 'Benim işim değil',
        apply: (s) => {
          adjSat(s, -3);
          const sl = slotAt(s, c.hour);
          const team = sl && teamOf(s, sl);
          if (team) team.satisfaction = clamp(team.satisfaction - 6, 0, 100);
        },
      },
    ],
  },
  {
    id: 'sakatlik',
    tag: 'saha',
    icon: '🩹',
    title: () => 'Sakatlık',
    text: (c) => `${hourLabel(c.hour)} maçında bir oyuncu bileğini burktu. Oyuncular "bu zemin bitmiş" diye söyleniyor. Zemin bakımsız kaldıkça bu tekrarlar.`,
    choices: (_c, s) => [
      ...(s.autoMaint ? [] : [{ label: 'Bakımı otomatiğe al', hint: 'Yıpranan tesis her sabah bakıma girer · %15 pahalı, vakit almaz', apply: (s: GameState) => { setOto(s, true); adjSat(s, -2); } }]),
      { label: 'Buz + taksi parası (500 ₺)', apply: (s) => { addCash(s, -500, 'saha', 'Sakatlık taksi'); adjTrust(s, 1); adjSat(s, -2); } },
      { label: 'Acile kendin götür (90 dk)', hint: 'Mahallede duyulur.', apply: (s) => { adjTrust(s, 3); adjSat(s, -1); return 90; } },
      { label: '"Geçmiş olsun" de geç', apply: (s) => { adjSat(s, -5); adjTrust(s, -2); } },
    ],
  },
  {
    id: 'haftaya_vereyim',
    tag: 'saha',
    icon: '🗓️',
    title: () => '"Haftaya vereyim abi"',
    text: (c, s) => [
      `${c.team} maçı bitirdi. ${c.captain}: "Abi bu hafta biraz sıkışığız, ${ek(money(c.amount), 'i')} haftaya vereyim, söz."`,
      `${c.captain} cüzdanını açıp kapadı: "Abi maaşlar yatmadı, ${ek(money(c.amount), 'i')} gelecek maça getirsem?"`,
      `${c.team} soyunma odasından çıkarken ${c.captain} yanına geldi: "Abi ${money(c.amount)} eksik toplandı, kalanı haftaya, namusum üstüne."`,
      `${c.captain} gülümseyerek geldi: "Abi bizim saymanı bilirsin, parayı evde unutmuş. ${money(c.amount)} haftaya, tamam mı?"`,
      `${c.captain}: "Abi iki kişi parasını vermeden kaçtı, ${money(c.amount)} açığımız var. Haftaya ben kapatırım."`,
      `${c.team} kantinde oyalanırken ${c.captain} kulağına eğildi: "Abi bu ay kira, okul taksiti… ${money(c.amount)} biraz beklesin."`,
      `${c.captain} cebindeki bozuklukları saydı: "Abi ${money(c.amount)} tutmadı. Deftere yaz, haftaya fazlasıyla."`,
    ][(s.day + c.hour) % 7],
    choices: (c) => [
      {
        label: 'Tamam, deftere yaz',
        hint: 'Alacak senedi olur, ödenmeyebilir.',
        apply: (s) => {
          addNote(s, { direction: 'alacak', amount: c.amount, dueDay: s.day + 7, counterparty: c.team, reason: 'Veresiye maç', defaultRisk: 0.25 });
          adjSat(s, 1);
        },
      },
      {
        label: 'Yarısını şimdi ver',
        apply: (s) => {
          const half = round(c.amount / 2, 50);
          if (chance(s, 0.65)) {
            addCash(s, half, 'saha', `${c.team} kısmi ödeme`);
            addNote(s, { direction: 'alacak', amount: c.amount - half, dueDay: s.day + 7, counterparty: c.team, reason: 'Veresiye maç (kalan)', defaultRisk: 0.2 });
          } else {
            addNote(s, { direction: 'alacak', amount: c.amount, dueDay: s.day + 7, counterparty: c.team, reason: 'Veresiye maç', defaultRisk: 0.3 });
            log(s, `${c.captain}: "Valla üstümde yok abi."`, 'warn');
          }
        },
      },
      {
        label: '"Olmaz, şimdi ödeyin"',
        apply: (s) => {
          if (chance(s, 0.6)) {
            addCash(s, c.amount, 'saha', `${c.team} maç ücreti`);
            adjSat(s, -2);
            log(s, 'Aralarında toplayıp ödediler, suratlar asık.', 'info');
          } else {
            adjSat(s, -4);
            log(s, `${c.team} parayı vermeden gitti. Bir daha gelmezler.`, 'bad');
          }
        },
      },
    ],
  },

  // ───────────────────────── HALI SAHA (rastgele) ─────────────────────────
  {
    id: 'zabita_denetim',
    tag: 'saha',
    icon: '🏛️',
    random: { weight: 3, from: H(18), to: H(22), cooldown: 6, minDay: 2, prepare: (s) => ({ bad: s.pitch.facilities.soyunma.condition < 55 }) },
    title: () => 'Belediye denetimi',
    text: (c) =>
      c.bad
        ? 'Belediyeden iki görevli geldi. Soyunma odasının hijyenine ve yangın tüpünün tarihine bakıyorlar. Durum iç açıcı değil.'
        : 'Belediyeden denetim geldi. Soyunma odası, yangın tüpü, ruhsat: her şey yerli yerinde.',
    choices: (c) =>
      c.bad
        ? [
            { label: 'Cezayı öde (6.500 ₺)', apply: (s) => { addCash(s, -6500, 'ceza', 'Belediye cezası'); adjTrust(s, -1); } },
            {
              label: 'Hemen toparlayalım (2.000 ₺ + 60 dk)',
              apply: (s) => {
                addCash(s, -2000, 'bakim', 'Acil temizlik');
                s.pitch.facilities.soyunma.condition = clamp(s.pitch.facilities.soyunma.condition + 20, 0, 100);
                if (chance(s, 0.55)) log(s, 'Görevliler "bu sefer tutanak tutmuyoruz" dedi.', 'good');
                else { addCash(s, -6500, 'ceza', 'Belediye cezası'); log(s, 'Toparladın ama tutanak yine yazıldı.', 'bad'); }
                return 60;
              },
            },
            {
              label: 'Tutanağa itiraz et',
              hint: 'Yarı yarıya. Kaybedersen esnaf içinde adın çıkar.',
              apply: (s) => {
                if (chance(s, 0.45)) log(s, 'İtirazın kabul edildi, ceza düştü.', 'good');
                else { addCash(s, -6500, 'ceza', 'Belediye cezası'); adjTrust(s, -3); log(s, 'İtiraz reddedildi.', 'bad'); }
              },
            },
          ]
        : [
            { label: 'Çay ikram et', apply: (s) => { adjTrust(s, 2); log(s, 'Denetim temiz geçti.', 'good'); } },
          ],
  },
  {
    id: 'komsu_sikayet',
    tag: 'saha',
    icon: '🏠',
    random: { weight: 3, from: H(21), to: H(22) + 30, cooldown: 7 },
    title: () => 'Komşu şikayeti',
    text: () => 'Arka apartmandan Nermin Teyze aradı: "Her gece gece yarısına kadar bağırış çağırış, projektör gözüme vuruyor! Ya 23\'te kapatırsın ya zabıtayı ararım."',
    choices: (_c, s) => {
      const late = slotAt(s, 23);
      return [
        {
          label: '23:00 maçını iptal et',
          disabled: !late || late.status === 'bos' ? null : null,
          hint: late && late.status === 'rezerve' ? `${late.teamName} bozulur, kapora iade edilir.` : 'Bu akşam 23:00 boş zaten.',
          apply: (s) => {
            const sl = slotAt(s, 23);
            if (sl && sl.status === 'rezerve') {
              if (sl.deposit) addCash(s, -sl.deposit, 'saha', 'Kapora iadesi');
              const team = teamOf(s, sl);
              if (team) team.satisfaction = clamp(team.satisfaction - 10, 0, 100);
              dropped(s, sl, '23:00 komşu yüzünden iptal');
              sl.status = 'iptal';
              adjSat(s, -2);
            }
            s.pitch.curfewTonight = true;
            adjTrust(s, 2);
          },
        },
        {
          label: 'Baklavayla gönlünü al (1.200 ₺)',
          apply: (s) => {
            addCash(s, -1200, 'diger', 'Komşuya baklava');
            if (chance(s, 0.65)) { adjTrust(s, 1); s.cooldowns.f_nermin_dost = 1; log(s, 'Nermin Teyze yumuşadı: "Sen iyi çocuksun."', 'good'); }
            else { adjTrust(s, -2); log(s, 'Baklavayı aldı ama söylenmeye devam etti.', 'warn'); }
            follow(s, 'zabita_nermin', 5);
          },
        },
        { label: 'Duymazdan gel', apply: (s) => { adjTrust(s, -5); follow(s, 'zabita_nermin', 4); } },
      ];
    },
  },
  {
    id: 'file_yirtildi',
    tag: 'saha',
    icon: '🥅',
    random: { weight: 2, from: H(17), to: H(21), cooldown: 10 },
    title: () => 'Kale filesi yırtıldı',
    text: () => 'Akşam maçlarından önce fark ettin: kale filesi yırtılmış, top dışarı kaçıyor.',
    choices: () => [
      { label: 'Yenisini taktır (1.400 ₺)', apply: (s) => addCash(s, -1400, 'bakim', 'Kale filesi') },
      { label: 'İple bağla, idare et', apply: (s) => { adjSat(s, -3); } },
    ],
  },
  {
    id: 'su_kesintisi',
    tag: 'saha',
    icon: '🚿',
    random: { weight: 2, from: H(16), to: H(20), cooldown: 9 },
    title: () => 'Su kesintisi',
    text: () => 'Su idaresinden mesaj: "Arıza nedeniyle bölgenizde gece 02:00\'ye kadar su kesintisi." Maç sonrası duş yok.',
    choices: () => [
      { label: 'Su tankeri çağır (1.800 ₺)', apply: (s) => addCash(s, -1800, 'fatura', 'Su tankeri') },
      { label: 'Takımlara önceden haber ver', apply: (s) => { adjSat(s, -2); adjTrust(s, 1); } },
      { label: 'Bir şey olmaz', apply: (s) => { adjSat(s, -5); } },
    ],
  },
  {
    id: 'yagmur',
    tag: 'saha',
    icon: '🌧️',
    random: { weight: 2, from: H(12), to: H(16), cooldown: 5 },
    title: () => 'Akşama sağanak var',
    text: () => 'Meteoroloji akşam için kuvvetli sağanak uyarısı verdi. Takımlar iptal etmeye meyilli olur.',
    choices: () => [
      {
        label: 'Takımlara "saha kuru, gelin" mesajı at',
        apply: (s) => { s.pitch.rainTonight = chance(s, 0.5); },
      },
      { label: 'Yapacak bir şey yok', apply: (s) => { s.pitch.rainTonight = true; } },
    ],
  },
  // ───────────────────────── EKİP ─────────────────────────
  {
    id: 'zam_talebi',
    tag: 'ekip',
    icon: '💸',
    random: {
      weight: 3, from: H(10), to: H(16), cooldown: 4, minDay: 3,
      can: (s) => s.staff.some((x) => !x.absentToday && x.expect > x.wage * 1.06),
      prepare: (s) => {
        const x = s.staff.filter((x) => !x.absentToday && x.expect > x.wage * 1.06).sort((a, b) => b.expect / b.wage - a.expect / a.wage)[0];
        return x ? { id: x.id, ask: round(x.expect - x.wage, 50) } : null;
      },
    },
    title: (c, s) => `${staffById(s, c.id)?.name ?? 'Eleman'} zam istiyor`,
    text: (c, s) => {
      const x = staffById(s, c.id)!;
      return `${x.name} (${ROLE_LABEL[x.role]}): "Abi her şey zamlandı, kira, mutfak. Yevmiyeye ${money(c.ask)} eklesen?"${isTemperamental(x) ? ' Sesi biraz yüksek çıkıyor.' : ''}`;
    },
    choices: (c, s) => {
      const x = staffById(s, c.id);
      const gone = !x ? 'Artık burada çalışmıyor' : null;
      return [
        { label: `Tamam, +${money(c.ask)}/gün`, disabled: gone, apply: (s) => { const x = staffById(s, c.id)!; x.wage += c.ask; adjMood(x, 22); } },
        { label: `Yarısı: +${money(round(c.ask / 2, 50))}/gün`, disabled: gone, apply: (s) => { const x = staffById(s, c.id)!; x.wage += round(c.ask / 2, 50); adjMood(x, isTemperamental(x) ? -2 : 6); } },
        { label: '"Bayramda bakarız"', disabled: gone, apply: (s) => { const x = staffById(s, c.id)!; adjMood(x, isTemperamental(x) ? -22 : -12); } },
      ];
    },
  },
  {
    id: 'personel_gelmedi',
    tag: 'ekip',
    icon: '📵',
    title: (c, s) => `${staffById(s, c.id)?.name ?? 'Eleman'} işe gelmedi`,
    text: (c, s) => {
      const x = staffById(s, c.id)!;
      return x.mood < 25
        ? `${x.name} telefonu açmıyor. Son günlerde keyfi yoktu, belli ki küstü. ${x.role === 'sahaci' ? 'Akşam saha ve kantin ona emanet.' : x.role === 'usta' ? 'Atölye bugün kapalı.' : x.role === 'bekci' ? 'Bu gece saha bekçisiz.' : 'Bugün paylaşım yok.'}`
        : `${x.name} mesaj attı: "Abi kusura bakma, çocuk hastalandı, bugün gelemiyorum."`;
    },
    choices: (c, s) => {
      const x = staffById(s, c.id)!;
      const out: ReturnType<EventDef['choices']> = [];
      if (x.mood < 25)
        out.push({
          label: 'Evine git, gönlünü al (60 dk)',
          hint: 'Gelebilir de gelmeyebilir de.',
          apply: (s) => {
            const x = staffById(s, c.id)!;
            adjMood(x, 15);
            if (chance(s, 0.6)) { x.absentToday = false; log(s, `${x.name} söylene söylene işe geldi.`, 'good'); }
            else log(s, `${x.name}: "Bugün olmaz abi."`, 'warn');
            return 60;
          },
        });
      if (x.role === 'sahaci')
        out.push({ label: 'Yevmiyeci çağır (1.500 ₺)', hint: 'Bugünlük sahayı ve kantini idare eder.', apply: (s) => { addCash(s, -1500, 'maas', 'Günlükçü sahacı'); staffById(s, c.id)!.absentToday = false; log(s, 'Günlükçü geldi, akşamı kurtarır.', 'info'); } });
      out.push({ label: x.mood < 25 ? 'Boş ver, kendim idare ederim' : '"Geçmiş olsun, sen bak çocuğa"', apply: (s) => { const x = staffById(s, c.id)!; if (x.mood >= 25) adjMood(x, 6); } });
      return out;
    },
  },
  {
    id: 'kompleks_acilis',
    tag: 'saha',
    icon: '🎀',
    title: (c) => `${c.name} açılıyor!`,
    text: (c, s) => `İnşaat bitti, halı serildi, ışıklar yandı. Muhtar, komşular, sabit takımların kaptanları kapıda. ${c.name} için kurdeleyi kim kesecek?`,
    choices: () => [
      { label: 'Davul zurna, kurdele, lokma (4.000 ₺)', hint: 'Mahalle konuşur: güven +4, memnuniyet +6', apply: (s) => { addCash(s, -4000, 'saha', 'Açılış töreni'); adjTrust(s, 4); adjSat(s, 6); s.pitch.kompleks!.condition = 100; log(s, 'Kurdele kesildi, davul zurna çaldı, lokma dağıtıldı. Bütün mahalle yeni sahayı konuşuyor.', 'good'); } },
      { label: 'Muhtara kurdeleyi kestir, çay ikram et (800 ₺)', apply: (s) => { addCash(s, -800, 'saha', 'Açılış çayı'); adjTrust(s, 2); log(s, 'Muhtar kurdeleyi kesti, iki çift laf etti. Mütevazı ama güzel bir açılış.', 'good'); } },
      { label: 'Tören yok, top yuvarlaktır', apply: (s) => { log(s, 'Sessiz sedasız açıldı; ilk maç akşam oynanır.', 'info'); } },
    ],
  },
  {
    id: 'istifa',
    tag: 'ekip',
    icon: '🚪',
    title: (c, s) => `${staffById(s, c.id)?.name ?? 'Eleman'} istifa ediyor`,
    text: (c, s) => {
      const x = staffById(s, c.id)!;
      return `${x.name}: "Abi kusura bakma, ben bu şartlarda devam edemem. Yarından itibaren yokum." Önlüğünü masaya bıraktı.`;
    },
    choices: (c, s) => {
      const x = staffById(s, c.id);
      if (!x) return [{ label: 'Tamam', apply: () => {} }];
      const big = round(x.wage * 0.25, 50);
      return [
        { label: `Kalsın: +${money(big)}/gün zam`, apply: (s) => { const x = staffById(s, c.id)!; x.wage += big; x.expect = Math.max(x.expect, x.wage); adjMood(x, 45); log(s, `${x.name} kalmaya ikna oldu.`, 'good'); } },
        { label: 'Hakkını helal et, yolun açık olsun', apply: (s) => { quit(s, c.id); adjTrust(s, 1); } },
      ];
    },
  },
  {
    id: 'transfer_teklifi',
    tag: 'ekip',
    icon: '🕵️',
    random: {
      weight: 2, from: H(10), to: H(17), cooldown: 8, minDay: 5,
      can: (s) => s.staff.some((x) => x.skill >= 75 && !x.absentToday),
      prepare: (s) => {
        const x = s.staff.find((x) => x.skill >= 75 && !x.absentToday);
        return x ? { id: x.id, rival: x.role === 'usta' ? 'Karşıdaki Ozan Oto' : x.role === 'sosyal' ? 'Şehirdeki reklam ajansı' : x.role === 'bekci' ? 'Sanayi sitesinin güvenliği' : 'Yeni açılan Arena Halı Saha' } : null;
      },
    },
    title: (c, s) => `${ek(staffById(s, c.id)?.name ?? 'Eleman', 'e')} transfer teklifi`,
    text: (c, s) => {
      const x = staffById(s, c.id)!;
      return `Çarşıda duydun: ${c.rival}, ${ek(x.name, 'e')} %30 fazla yevmiye teklif etmiş. ${x.name} bir şey demedi ama gözü kaymış gibi.`;
    },
    choices: (c, s) => {
      const x = staffById(s, c.id);
      if (!x) return [{ label: 'Tamam', apply: () => {} }];
      const match = round(x.wage * 0.3, 50);
      return [
        { label: `Eşitle: +${money(match)}/gün`, apply: (s) => { const x = staffById(s, c.id)!; x.wage += match; x.expect = Math.max(x.expect, x.wage); adjMood(x, 25); } },
        {
          label: 'Çay söyle, oturup konuş',
          hint: 'Keyfi yerindeyse kalır.',
          apply: (s) => {
            const x = staffById(s, c.id)!;
            if (chance(s, x.mood / 110)) { adjMood(x, 10); log(s, `${x.name}: "Abi ben ekmek yediğim yere ihanet etmem."`, 'good'); }
            else { quit(s, c.id); log(s, `${x.name} ${ek(c.rival, 'e')} geçti.`, 'bad'); }
            return 30;
          },
        },
        { label: 'Giderse gitsin', apply: (s) => { const x = staffById(s, c.id)!; if (chance(s, 0.6)) { quit(s, c.id); } else adjMood(x, -15); } },
      ];
    },
  },
  {
    id: 'cift_rezervasyon',
    tag: 'ekip',
    icon: '📒',
    random: {
      weight: 3, from: H(17), to: H(18) + 30, cooldown: 4,
      can: (s) => { const x = onDuty(s, 'sahaci'); return !!x && x.skill < 65 && s.pitch.slots.some((sl) => sl.status === 'rezerve'); },
      prepare: (s) => {
        const sl = s.pitch.slots.filter((x) => x.status === 'rezerve');
        if (!sl.length) return null;
        const t = randomTeam(s);
        return { hour: pick(s, sl).hour, team: t.name, captain: t.captain };
      },
    },
    title: () => 'Aynı saate iki takım!',
    text: (c, s) => {
      const x = onDuty(s, 'sahaci');
      return `${x?.name ?? 'Sahacı'} deftere bakarken bembeyaz kesildi: ${ek(hourLabel(c.hour), 'e')} ${slotAt(s, c.hour)?.teamName} ile ${ek(c.team, 'i')} birlikte yazmış. İkisi de yolda.`;
    },
    choices: (c, s) => {
      const free = s.pitch.slots.find((x) => x.status === 'bos' && x.hour > Math.floor(s.minute / 60));
      return [
        {
          label: free ? `${ek(c.team, 'i')} ${ek(hourLabel(free.hour), 'e')} kaydır` : 'Başka boş saat yok',
          disabled: free ? null : 'Akşam dolu',
          apply: (s) => {
            const f = s.pitch.slots.find((x) => x.status === 'bos' && x.hour > Math.floor(s.minute / 60))!;
            if (chance(s, 0.7)) { bookSlot(s, f.hour, { name: c.team, captain: c.captain, reliability: 0.8, price: s.pitch.basePrice }); log(s, `${c.team} söylendi ama ${ek(hourLabel(f.hour), 'e')} razı oldu.`, 'good'); }
            else { adjSat(s, -3); log(s, `${c.team}: "Biz o saatte oynayamayız" deyip gitti.`, 'warn'); }
          },
        },
        { label: 'Özür + bir sonraki maç bedava', apply: (s) => { adjSat(s, -1); adjTrust(s, 1); addCash(s, -s.pitch.basePrice, 'saha', 'Telafi maçı'); } },
        { label: '"Kim önce geldiyse"', apply: (s) => { adjSat(s, -5); } },
      ];
    },
  },
  {
    id: 'usta_kavga',
    tag: 'ekip',
    icon: '😤',
    random: {
      weight: 2, from: H(11), to: H(17), cooldown: 6,
      can: (s) => { const u = onDuty(s, 'usta'); return !!u && isTemperamental(u) && s.gallery.vehicles.some((v) => v.status === 'stokta'); },
    },
    title: () => 'Usta müşteriyle atıştı',
    text: (_c, s) => `${onDuty(s, 'usta')?.name ?? 'Usta'} araca bakmaya gelen müşteriye "Sen ne anlarsın motordan!" diye çıkıştı. Müşteri kapıda söyleniyor.`,
    choices: () => [
      { label: 'Ustayı içeri al, uyar', hint: 'Kaprisli usta bunu sevmez.', apply: (s) => { const u = onDuty(s, 'usta'); if (u) adjMood(u, -12); adjTrust(s, 1); } },
      { label: 'Müşteriden özür dile, çay ısmarla', apply: (s) => { adjTrust(s, -1); } },
      { label: 'Görmezden gel', apply: (s) => { adjTrust(s, -3); } },
    ],
  },
  {
    id: 'kantin_kampanya',
    tag: 'saha',
    icon: '🥤',
    random: { weight: 2, from: H(10), to: H(14), cooldown: 7, can: (s) => s.pitch.kantinBoostDays === 0 },
    title: () => 'Toptancı kampanyası',
    text: () => 'İçecek toptancısı: "Abi bu hafta kampanyalı, 5.000\'lik mal alırsan buzdolabını da ben doldururum." Kantin cirosu birkaç gün uçar.',
    choices: () => [
      { label: 'Al (5.000 ₺, 4 gün +%50 kantin)', disabled: null, apply: (s) => { addCash(s, -5000, 'kantin', 'Kampanyalı mal'); s.pitch.kantinBoostDays = 4; s.pitch.facilities.kantin.condition = 100; } },
      { label: 'Nakit sıkışık, sonra', apply: () => {} },
    ],
  },
  {
    id: 'turnuva_teklifi',
    tag: 'yan',
    icon: '🏆',
    random: { weight: 2, from: H(10), to: H(15), cooldown: 8, can: (s) => [1, 2, 3].includes(weekday(s.day)) },
    title: () => 'Şirket turnuvası teklifi',
    text: () => 'Bir lojistik firmasının İK\'sı aradı: "Pazar sabahı 4 saatlik çalışan turnuvası yapacağız, 14.000 ₺ veririz. Yarısı peşin."',
    choices: () => [
      {
        label: 'Kabul (7.000 peşin + 7.000 alacak)',
        hint: 'Zemin biraz yıpranır.',
        apply: (s) => {
          addCash(s, 7000, 'yan_gelir', 'Turnuva peşinatı');
          const toSunday = (6 - weekday(s.day) + 7) % 7 || 7;
          addNote(s, { direction: 'alacak', amount: 7000, dueDay: s.day + toSunday, counterparty: 'Lojistik firması', reason: 'Turnuva kalanı', defaultRisk: 0.05 });
          s.pitch.facilities.zemin.condition = clamp(s.pitch.facilities.zemin.condition - 8, 0, 100);
        },
      },
      {
        label: '"17.000 olursa olur"',
        apply: (s) => {
          if (chance(s, 0.5)) {
            addCash(s, 8500, 'yan_gelir', 'Turnuva peşinatı');
            const toSunday = (6 - weekday(s.day) + 7) % 7 || 7;
            addNote(s, { direction: 'alacak', amount: 8500, dueDay: s.day + toSunday, counterparty: 'Lojistik firması', reason: 'Turnuva kalanı', defaultRisk: 0.05 });
            s.pitch.facilities.zemin.condition = clamp(s.pitch.facilities.zemin.condition - 8, 0, 100);
            log(s, 'Firma 17.000\'e razı oldu.', 'good');
          } else log(s, '"Bütçemiz bu kadar" dediler, başka saha buldular.', 'warn');
        },
      },
      { label: 'Zemini yormayayım', apply: () => {} },
    ],
  },

  // ───────────────────────── YAN İŞLER ─────────────────────────
  {
    id: 'husnu_komisyon',
    tag: 'yan',
    icon: '🤝',
    random: { weight: 2, from: H(10), to: H(17), cooldown: 9, prepare: (s) => ({ fee: round(randRange(s, 6000, 12000), 500) }) },
    title: () => 'Aracılık işi',
    text: (c) => `Kahvedeki Hüsnü Abi: "Bacanağın kamyoneti satılık, alıcıyı sen bulursan komisyon senin. ${money(c.fee)} eder." Birkaç telefon, biraz da zaman lazım.`,
    choices: (c) => [
      {
        label: 'Uğraş (90 dk)',
        hint: 'Tutmayabilir.',
        apply: (s) => {
          if (chance(s, 0.55 + s.trust / 400)) { addCash(s, c.fee, 'yan_gelir', 'Aracılık komisyonu'); log(s, `Kamyonet satıldı, ${money(c.fee)} komisyon cepte.`, 'good'); }
          else log(s, 'Alıcı son anda caydı, emek boşa gitti.', 'warn');
          return 90;
        },
      },
      { label: 'Vaktim yok abi', apply: () => {} },
    ],
  },
  {
    id: 'dost_borc',
    tag: 'kasa',
    icon: '🫱',
    random: { weight: 1, from: H(10), to: H(20), cooldown: 15, minDay: 5, can: (s) => s.cash > 20000 },
    title: () => 'Eski dost borç istiyor',
    text: () => 'Askerlik arkadaşın Tayfun: "Kardeşim zor durumdayım, 15.000 lazım. Ay sonu maaşı alınca veriyorum, namusum üzerine."',
    choices: () => [
      { label: 'Ver (15.000 ₺)', hint: 'Geri gelmeyebilir ama mahalle bunu konuşur.', apply: (s) => { addCash(s, -15000, 'diger', 'Tayfun\'a borç'); addNote(s, { direction: 'alacak', amount: 15000, dueDay: s.day + 8, counterparty: 'Tayfun', reason: 'Elden borç', defaultRisk: 0.35 }); adjTrust(s, 4); } },
      { label: '"Valla ben de sıkışığım"', apply: (s) => adjTrust(s, -1) },
    ],
  },
  {
    id: 'elektrik_faturasi',
    tag: 'kasa',
    icon: '⚡',
    random: { weight: 2, from: H(9), to: H(17), cooldown: 9, minDay: 2, prepare: (s) => ({ amount: round(randRange(s, 7200, 9800), 10) }) },
    title: () => 'Elektrik faturası',
    text: (c) => `Projektörlerin bedeli geldi: ${money(c.amount)}. Son ödeme 5 gün sonra.`,
    choices: (c, s) => [
      { label: `Şimdi öde (${money(c.amount)})`, disabled: s.cash < c.amount ? 'Kasada yok' : null, apply: (s) => addCash(s, -c.amount, 'fatura', 'Elektrik faturası') },
      { label: 'Son güne bırak (+%3 gecikme)', apply: (s) => { addNote(s, { direction: 'borc', amount: c.amount * 1.03, dueDay: s.day + 5, counterparty: 'Elektrik dağıtım', reason: 'Fatura' }); } },
    ],
  },

  // ───────────────────────── GALERİ ─────────────────────────
  {
    id: 'emanet_teklifi',
    tag: 'galeri',
    icon: '🤝',
    title: () => 'Emanet araç teklifi',
    text: (c) =>
      `${c.owner}: "${c.vehicle.title} var elimde, uğraşamıyorum. Galerine koy, sat. Bana ${money(c.payout)} ver, üstü senin. Bir haftada satamazsan geri alırım."`,
    choices: (c, s) => [
      {
        label: 'Anlaştık, galeriye koy',
        hint: `Para ödemezsin. Satınca ${money(c.payout)} sahibine gider, üstü kâr.`,
        disabled: stockCount(s) >= s.gallery.capacity ? 'Galeride yer yok' : null,
        apply: (s) => {
          const v = structuredClone(c.vehicle);
          v.boughtFor = c.payout;
          v.daysInStock = 0;
          v.consign = { owner: c.owner, payout: c.payout, untilDay: s.day + 7 };
          v.listPrice = Math.round((carVisibleValue(v) * 1.03) / 1000) * 1000;
          s.gallery.vehicles.push(v);
          log(s, `${v.title} emanete alındı, ilana ${ek(money(v.listPrice), 'den')} kondu.`, 'good');
          return 20;
        },
      },
      { label: '"Yerim yok abi"', apply: (s) => log(s, `${c.owner} başka galeriye gitti.`, 'info') },
    ],
  },
  {
    id: 'arac_alicisi',
    tag: 'galeri',
    icon: '🚗',
    title: () => 'Galeriye alıcı geldi',
    text: (c, s) => {
      const v = carById(s, c.carId)!;
      const a = ARCHETYPES[c.arch as keyof typeof ARCHETYPES];
      return `${c.buyer} (${a.label}) ${ek(v.title, 'in')} etrafında dolanıyor, kaputu açtı, lastiklere vurdu.${c.trade ? ` Kendi ${ek(c.trade.vehicle.title, 'le')} gelmiş, takas soracak gibi.` : ''} "Sahibi kim burada?"`;
    },
    choices: (c, s) => {
      const v = carById(s, c.carId);
      return [
        {
          label: 'Pazarlığa otur',
          disabled: !v || v.status !== 'stokta' ? 'Araç artık müsait değil' : null,
          apply: (s) => startSell(s, c as SellCtx),
        },
        { label: '"Şu an meşgulüm, sonra gel"', hint: 'Büyük ihtimalle gelmez.', apply: (s) => log(s, `${c.buyer} bekleyemedi, gitti.`, 'info') },
      ];
    },
  },
  {
    id: 'alici_ekspertiz',
    tag: 'galeri',
    icon: '🔧',
    title: () => 'Alıcının ekspertizi',
    text: (c, s) => {
      const v = carById(s, c.carId)!;
      return `${c.buyer} aracı kendi ekspertizine götürdü: ${v.hidden.map((d) => d.label).join(', ')} çıktı! "Bunu söylemedin. ${money(c.cut)} kırarsan alırım."`;
    },
    choices: (c) => [
      {
        label: `Kabul, ${money(c.price - c.cut)}`,
        apply: (s) => { const v = carById(s, c.carId)!; revealAll(s, v); sellCar(s, v, c.price - c.cut, c.buyer); },
      },
      {
        label: `Yarısını kır: ${money(c.price - round(c.cut / 2, 1000))}`,
        apply: (s) => {
          const v = carById(s, c.carId)!;
          revealAll(s, v);
          if (chance(s, 0.45)) sellCar(s, v, c.price - round(c.cut / 2, 1000), c.buyer);
          else { adjTrust(s, -2); log(s, `${c.buyer}: "Kusurlu malı bilerek sattın" deyip gitti.`, 'bad'); }
        },
      },
      { label: 'Olmaz', apply: (s) => { revealAll(s, carById(s, c.carId)!); adjTrust(s, -1); } },
    ],
  },
  {
    id: 'kapora_gunu',
    tag: 'galeri',
    icon: '💵',
    title: () => 'Kapora günü',
    text: (c, s) => {
      const v = carById(s, c.carId)!;
      return `${v.deposit!.buyer} ${v.title} için kalan ${ek(money(v.deposit!.price - v.deposit!.amount), 'i')} getirecekti. Saat geçiyor, kapıya bakıyorsun.`;
    },
    choices: (c) => [
      {
        label: 'Bekle bakalım',
        apply: (s) => {
          const v = carById(s, c.carId)!;
          const d = v.deposit!;
          if (v.hidden.length && chance(s, 0.45)) {
            revealAll(s, v);
            queueEvent(s, 'kapora_iade', { carId: c.carId, buyer: d.buyer, amount: d.amount });
            return;
          }
          if (chance(s, 0.85)) {
            addCash(s, d.price - d.amount, 'arac', `${v.title} kalan ödeme`);
            rememberSale(s, v, d.price, d.buyer);
            payConsignor(s, v);
            v.status = 'satildi';
            v.soldFor = d.price;
            v.deposit = null;
            v.listPrice = null;
            adjTrust(s, 2);
            log(s, `${d.buyer} parayı saydı, anahtarı aldı. ${v.title} satıldı!`, 'good');
          } else {
            v.status = 'stokta';
            v.deposit = null;
            log(s, `${d.buyer} vazgeçti. Kapora (${money(d.amount)}) sende kaldı, araç yeniden satışta.`, 'warn');
          }
        },
      },
    ],
  },
  {
    id: 'kapora_iade',
    tag: 'galeri',
    icon: '😠',
    title: () => 'Kaporayı geri istiyor',
    text: (c) => `${c.buyer} aracı ekspertize götürmüş, kusur çıkmış. "Kusurlu araç sattın, ${money(c.amount)} kaporamı geri ver!"`,
    choices: (c, s) => [
      {
        label: 'Haklısın, iade et',
        disabled: s.cash < c.amount ? 'Kasada yok' : null,
        apply: (s) => { const v = carById(s, c.carId)!; addCash(s, -c.amount, 'arac', 'Kapora iadesi'); v.status = 'stokta'; v.deposit = null; adjTrust(s, 1); },
      },
      {
        label: '"Kapora yanar, kural bu"',
        hint: 'Para sende kalır, adın çıkar.',
        apply: (s) => { const v = carById(s, c.carId)!; v.status = 'stokta'; v.deposit = null; adjTrust(s, -10); log(s, `${c.buyer} çarşıda herkese anlattı.`, 'bad'); },
      },
    ],
  },

  // ───────────────────────── KASA / SENET ─────────────────────────
  {
    id: 'senet_odenemedi',
    tag: 'kasa',
    icon: '🧾',
    title: () => 'Senet günü, kasa yetmiyor',
    text: (c, s) => {
      const n = noteOf(s, c.noteId);
      return `${n.counterparty} senedi bugün: ${money(n.amount)}. Kasada ${money(s.cash)} var.${c.tried ? ' Erteleme isteğin reddedildi.' : ''}`;
    },
    choices: (c, s) => {
      const n = noteOf(s, c.noteId);
      const short = n.amount - Math.max(0, s.cash);
      const retry = (s: GameState, extra: Record<string, any> = {}) => {
        const n = noteOf(s, c.noteId);
        if (n.status !== 'acik' || n.dueDay > s.day) return;
        if (s.cash >= n.amount) payNote(s, n);
        else queueEvent(s, 'senet_odenemedi', { ...c, ...extra });
      };
      const out: ReturnType<EventDef['choices']> = [];
      if (!isDayi(n) && dayiAmount(s) >= short)
        out.push({
          label: `Dayını ara (${money(dayiAmount(s))} borç)`,
          hint: 'Gece yarısı da açar; 10 gün sonra %12 fazlasıyla.',
          disabled: dayiCan(s),
          apply: (s) => { dayiBorrow(s); retry(s); },
        });
      {
        // alacak senetlerini gece tarifesiyle (+%5) sarrafa kırdır
        const recv = s.ledger.notes.filter((x) => x.status === 'acik' && x.direction === 'alacak' && x.dueDay > s.day);
        const night = (x: (typeof recv)[number]) => Math.floor((x.amount * (1 - Math.min(0.5, discountRate(s, x) + 0.05))) / 100) * 100;
        const total = recv.reduce((a, x) => a + night(x), 0);
        if (recv.length)
          out.push({
            label: `Sarrafı ara, alacakları kırdır (${money(total)})`,
            hint: `${recv.length} senet · gece tarifesi, iskonto yüksek.`,
            apply: (s) => {
              for (const x of s.ledger.notes.filter((x) => x.status === 'acik' && x.direction === 'alacak' && x.dueDay > s.day)) {
                const cash = night(x);
                addCash(s, cash, 'alacak', `Gece kırdırma: ${x.counterparty}`);
                x.status = 'odendi';
              }
              log(s, `Gece yarısı Sarraf Nuri'yi uyandırdın; alacak senetleri ${ek(money(total), 'e')} gitti.`, 'warn');
              retry(s);
            },
          });
      }
      out.push({
        label: 'Erteleme iste (3 gün, +%10)',
        disabled: n.rescheduled >= 2 ? 'Daha fazla ertelemez' : c.tried ? 'Zaten reddetti' : null,
        hint: `Güvenine bağlı (şu an ${Math.round(s.trust)}).`,
        apply: (s) => {
          const n = noteOf(s, c.noteId);
          if (chance(s, clamp(0.3 + s.trust / 140 - n.rescheduled * 0.2, 0.05, 0.9))) {
            n.amount = round(n.amount * 1.1, 50);
            n.dueDay = s.day + 3;
            n.rescheduled++;
            adjTrust(s, -4);
            log(s, `${n.counterparty} 3 gün süre verdi, yeni tutar ${money(n.amount)}.`, 'warn');
          } else retry(s, { tried: 1 });
        },
      });
      if (s.cash >= n.amount * 0.3)
        out.push({
          label: `Kasadakini ver, kalanı 2 gün sonra`,
          hint: 'Kalan %5 farkla yazılır.',
          disabled: n.rescheduled >= 2 ? 'Daha fazla ertelemez' : null,
          apply: (s) => {
            const n = noteOf(s, c.noteId);
            const paid = Math.max(0, s.cash);
            addCash(s, -paid, 'senet', `Kısmi ödeme: ${n.counterparty}`);
            n.amount = round((n.amount - paid) * 1.05, 50);
            n.dueDay = s.day + 2;
            n.rescheduled++;
            adjTrust(s, -2);
          },
        });
      out.push({
        label: `Tefeciden al (${money(short)}, %25 faiz, 7 gün)`,
        hint: 'Bugünü kurtarır, haftaya daha büyük dert.',
        disabled: (() => {
          const open = s.ledger.notes.filter((x) => x.status === 'acik' && x.counterparty === 'Tefeci Kâzım').reduce((a, x) => a + x.amount, 0);
          if (open + short > TEFECI_LIMIT) return `Kâzım: "Önce eski borcu kapat." (açık ${money(open)})`;
          if (s.trust < 15) return 'Kâzım bile yüzüne bakmıyor';
          return null;
        })(),
        apply: (s) => {
          addCash(s, short, 'borc_alim', 'Tefeci Kâzım');
          addNote(s, { direction: 'borc', amount: short * 1.25, dueDay: s.day + 7, counterparty: 'Tefeci Kâzım', reason: '%25 faizli borç' });
          payNote(s, noteOf(s, c.noteId));
          adjTrust(s, -2);
        },
      });
      out.push({
        label: 'Protesto olsun',
        hint: `İkinci protesto icra demek! (Şu an ${s.protests})`,
        apply: (s) => {
          const n = noteOf(s, c.noteId);
          s.protests++;
          n.protested = true;
          n.amount = round(n.amount * 1.15, 50);
          n.dueDay = s.day + 5;
          adjTrust(s, -25);
          log(s, `${n.counterparty} senedi protesto edildi. Çarşıda duyuldu.`, 'bad');
        },
      });
      return out;
    },
  },
];
