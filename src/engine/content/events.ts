import type { EventDef } from '../events';
import { BAL } from '../constants';
import { hourLabel, money, round } from '../format';
import { addCash, adjSat, adjStaff, adjTrust, clamp, log, queueEvent, weekday } from '../helpers';
import { chance, pick, randInt, randRange } from '../rng';
import type { GameState } from '../types';
import { addNote, payNote } from '../systems/finance';
import { ARCHETYPES, carById, revealAll, sellCar } from '../systems/gallery';
import { goldSellPrice, sellGold } from '../systems/market';
import { bookSlot, demand, freeSlot, randomTeam, slotAt, teamOf } from '../systems/pitch';

const H = (h: number) => h * 60;
const noteOf = (s: GameState, id: string) => s.ledger.notes.find((n) => n.id === id)!;

export const EVENT_DEFS: EventDef[] = [
  // ───────────────────────── HALI SAHA (sistem) ─────────────────────────
  {
    id: 'rezervasyon_talebi',
    tag: 'saha',
    icon: '📞',
    title: () => 'Telefon çalıyor',
    text: (c) => `${c.captain} (${c.team}): "Abi bu akşam ${hourLabel(c.hour)} boş mu? Bir saat yazar mısın?"`,
    choices: (c) => {
      const release = (s: GameState) => {
        const sl = slotAt(s, c.hour);
        if (sl) sl.callPending = false;
      };
      const t = { name: c.team, captain: c.captain, reliability: c.rel };
      return [
        {
          label: `Yazdım, ${money(c.price)}`,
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
              log(s, `${c.team} söylene söylene ${money(c.price + 300)}'ye razı oldu.`, 'good');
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
      return `${sl.teamName} kaptanı ${sl.captain}: "Abi kusura bakma, adam toplayamadık. ${hourLabel(c.hour)}'ı iptal edelim."${sl.deposit ? ` (Kapora: ${money(sl.deposit)})` : ''}`;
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
    text: (c, s) => `${slotAt(s, c.hour)?.teamName} sahaya çıktı ama bir kişi eksik. Kaptan: "Abi bir adam bulsan, maçı yakmayalım."`,
    choices: (c, s) => [
      {
        label: `${s.pitch.staffName} girsin`,
        hint: 'Sahacı sever ama yorulur.',
        disabled: s.pitch.staffMood < 15 ? `${s.pitch.staffName} küs, girmez` : null,
        apply: (s) => {
          adjStaff(s, -10);
          adjSat(s, 1.5);
          log(s, `${s.pitch.staffName} kaleye geçti, maç kurtuldu.`, 'good');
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
    text: (c) => `${hourLabel(c.hour)} maçında bir oyuncu bileğini burktu. Oyuncular "bu zemin bitmiş" diye söyleniyor.`,
    choices: () => [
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
    text: (c) => `${c.team} maçı bitirdi. ${c.captain}: "Abi bu hafta biraz sıkışığız, ${money(c.amount)}'yi haftaya vereyim, söz."`,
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
        : 'Belediyeden denetim geldi. Soyunma odası, yangın tüpü, ruhsat... Her şey yerli yerinde.',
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
            if (chance(s, 0.65)) { adjTrust(s, 1); log(s, 'Nermin Teyze yumuşadı: "Sen iyi çocuksun."', 'good'); }
            else { adjTrust(s, -2); log(s, 'Baklavayı aldı ama söylenmeye devam etti.', 'warn'); }
          },
        },
        { label: 'Duymazdan gel', apply: (s) => { adjTrust(s, -5); } },
      ];
    },
  },
  {
    id: 'file_yirtildi',
    tag: 'saha',
    icon: '🥅',
    random: { weight: 2, from: H(17), to: H(21), cooldown: 6 },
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
  {
    id: 'sahaci_zam',
    tag: 'saha',
    icon: '🧹',
    random: { weight: 2, from: H(10), to: H(16), cooldown: 10, minDay: 4 },
    title: (_c, s) => `${s.pitch.staffName} zam istiyor`,
    text: (_c, s) => `${s.pitch.staffName}: "Abi her şey zamlandı, yevmiye yetmiyor. Günlük 150 lira artırsan..." İşini iyi yapıyor ama bazen kaprisli.`,
    choices: (_c, s) => [
      { label: 'Tamam, +150 ₺/gün', apply: (s) => { s.pitch.staffWageBonus += 150; adjStaff(s, 30); } },
      { label: 'Bayramda bakarız', apply: (s) => { adjStaff(s, -12); } },
      {
        label: '"Beğenmiyorsan..."',
        hint: 'Ucuz çırak bulunur ama riskli.',
        apply: (s) => {
          adjStaff(s, -30);
          if (s.pitch.staffMood < 20) log(s, `${s.pitch.staffName} kapıyı çarpıp çıktı, yarın gelir mi belli değil.`, 'bad');
        },
      },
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
    random: { weight: 3, from: H(10), to: H(17), cooldown: 5, prepare: (s) => ({ fee: round(randRange(s, 6000, 12000), 500) }) },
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
    id: 'kahve_tuyo',
    tag: 'yan',
    icon: '☕',
    random: {
      weight: 3, from: H(9), to: H(16), cooldown: 3,
      prepare: (s) => {
        const st = pick(s, s.market.stocks);
        const dir = chance(s, 0.5) ? 1 : -1;
        const truthful = chance(s, 0.5);
        st.pendingShock += truthful ? dir * randRange(s, 0.04, 0.08) : -dir * randRange(s, 0.01, 0.04);
        return { ticker: st.ticker, name: st.name, dir };
      },
    },
    title: () => 'Kahvede borsa tüyosu',
    text: (c) =>
      c.dir > 0
        ? `Emekli öğretmen Necati Bey kulağına eğildi: "${c.name} (${c.ticker}) yarın uçacakmış, damadı içeriden biliyor."`
        : `Kahvede biri anlatıyor: "${c.name} (${c.ticker}) batıyormuş, elinde varsa hemen sat."`,
    choices: () => [
      { label: 'Not aldım', hint: 'Kahve tüyosu... yarısı doğru çıkar.', apply: () => {} },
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
    id: 'arac_alicisi',
    tag: 'galeri',
    icon: '🚗',
    title: (c) => (c.round === 1 ? 'Alıcı geldi' : 'Alıcı tekrar arıyor'),
    text: (c, s) => {
      const v = carById(s, c.carId)!;
      const a = ARCHETYPES[c.arch as keyof typeof ARCHETYPES];
      return c.round === 1
        ? `${c.buyer} (${a.label}) ${v.title}'e baktı, kaputu açtı, lastiklere vurdu. "İlan ${money(v.listPrice ?? 0)} ama ben ${money(c.offer)} veririm. Nakit."`
        : `${c.buyer}: "Eşimle konuştum. ${money(c.offer)}, son sözüm bu. Yoksa kalsın."`;
    },
    choices: (c, s) => {
      const v = carById(s, c.carId)!;
      const counter = round((c.offer + (v.listPrice ?? c.offer)) / 2, 1000);
      const settle = (s: GameState, price: number) => {
        const v = carById(s, c.carId)!;
        if (v.hidden.length && chance(s, c.arch === 'supheci' ? 0.8 : 0.5)) {
          queueEvent(s, 'alici_ekspertiz', { carId: c.carId, buyer: c.buyer, price, cut: round(v.hidden.reduce((a, d) => a + d.valueHit, 0) * 0.9, 1000) });
        } else sellCar(s, v, price, c.buyer);
      };
      const out: ReturnType<EventDef['choices']> = [
        { label: `Kabul, ${money(c.offer)}`, apply: (s) => settle(s, c.offer) },
      ];
      if (c.round === 1 && counter > c.offer)
        out.push({
          label: `"Son olur ${money(counter)}"`,
          hint: 'Pazarlık. Tutmazsa kaçabilir.',
          apply: (s) => {
            if (counter <= c.max) {
              log(s, `${c.buyer} biraz düşündü: "Tamam, hayırlı olsun."`, 'good');
              settle(s, counter);
            } else if (chance(s, 0.55)) {
              queueEvent(s, 'arac_alicisi', { ...c, offer: round(Math.min(c.max, counter * 0.98), 1000), round: 2 });
            } else log(s, `${c.buyer}: "Ben bakarım başka yerlere." Gitti.`, 'warn');
          },
        });
      out.push({
        label: 'Kapora al, yarın ödesin (10.000 ₺)',
        hint: 'Bugün nakit girer; yarın vazgeçebilir.',
        apply: (s) => {
          const v = carById(s, c.carId)!;
          v.status = 'kaporali';
          v.deposit = { amount: 10000, price: c.offer, buyer: c.buyer, dueDay: s.day + 1 };
          addCash(s, 10000, 'arac', `${v.title} kapora (${c.buyer})`);
        },
      });
      out.push({ label: 'Bu paraya olmaz', apply: (s) => log(s, `${c.buyer} el sıkışmadan gitti.`, 'info') });
      return out;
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
      return `${v.deposit!.buyer} ${v.title} için kalan ${money(v.deposit!.price - v.deposit!.amount)}'yi getirecekti. Kapıda bekliyorsun...`;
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
      if (s.market.goldGrams > 0)
        out.push({
          label: `Altını bozdur (${money(s.market.goldGrams * goldSellPrice(s))})`,
          hint: 'Kuyumcu tanıdık, gece de açar.',
          apply: (s) => { sellGold(s, s.market.goldGrams); retry(s); },
        });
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
