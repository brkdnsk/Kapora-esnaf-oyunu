import type { EventDef } from '../events';
import { money } from '../format';
import { ek } from '../tr';
import { weekday, addCash, adjSat, adjTrust, clamp, log } from '../helpers';
import { chance, rand } from '../rng';
import type { GameState, Team } from '../types';
import { planTournament, TOURNAMENT_COST } from '../systems/gunduz';
import { lv } from '../systems/tesis';
import { acceptOffer, AN_CHOICES, halftime, resolveAn, resumeOlay, sellFee, shootFreeKick, shootPenalty, SITS, toggleList } from '../systems/kulup';
import { branchById } from '../systems/sube';

/** Kaptanların küçük ricaları: yerine getirilen takım sahaya daha sıkı bağlanır */
interface Istek { id: string; say: string; yes: string; thanks: string; cost: number; sat: number; can?: (s: GameState, t: Team) => boolean; apply?: (s: GameState, t: Team) => void }
const ISTEKLER: Istek[] = [
  { id: 'sebil', say: 'Abi kenara bir su sebili koysan, maç arası pet şişe taşımaktan bıktık.', yes: 'Sebili koyalım', thanks: 'Eyvallah abi, sebil tıkır tıkır.', cost: 2500, sat: 12 },
  { id: 'cay', say: 'Maçtan sonra bir demlik çay olsa, ayaküstü dağılmasak.', yes: 'Çay benden', thanks: 'Çay da sohbet de güzeldi abi.', cost: 1200, sat: 8 },
  { id: 'saat', say: 'Bu saati bize sabitle abi, başkasına verme. Biz her hafta buradayız.', yes: 'Saat sizin', thanks: 'Söz abi, bir hafta bile aksatmayız.', cost: 0, sat: 9, apply: (_s, t) => { t.reliability = Math.min(0.98, t.reliability + 0.06); } },
  { id: 'isik', say: 'Akşam son maçta köşeler karanlık kalıyor, ışığı biraz yükseltsen?', yes: 'Projektörleri ayarlat', thanks: 'Gece maçı gündüz gibi oldu abi.', cost: 1800, sat: 10, can: (s) => s.pitch.facilities.isik.condition < 80, apply: (s) => { s.pitch.facilities.isik.condition = Math.min(100, s.pitch.facilities.isik.condition + 12); } },
  { id: 'file', say: 'Kale fileleri yırtık abi, top arkaya kaçıyor, her gol tartışma.', yes: 'Fileleri değiştir', thanks: 'Artık gol gol, tartışma yok.', cost: 900, sat: 7 },
];
const istek = (id: string) => ISTEKLER.find((x) => x.id === id) ?? ISTEKLER[0];

/** Saha büyümesi kartları: gündüz işleri, şube, takım, yan işler */
export const GROWTH_EVENTS: EventDef[] = [
  {
    id: 'lig_sampiyon',
    tag: 'saha',
    icon: '🏆',
    title: (c) => `Mahalle Ligi ${c.n}: şampiyon ${c.champ}`,
    text: (c) => `Son düdük çaldı; ${c.champ} ${c.p} puanla şampiyon! Kaptan ${c.captain} sahanın ortasında: "Abi kupayı senin elinden alalım, tribüne de bir şeyler ikram et, mahalle burada."`,
    choices: (_c, s) => [
      {
        label: 'Kupa töreni ve kantin ikramı',
        hint: '3.000 ₺ · güven ve memnuniyet artar, yarın kantin dolu',
        disabled: s.cash < 3000 ? 'Kasada yeterli para yok' : null,
        apply: (s) => { addCash(s, -3000, 'saha', 'Lig kupa töreni'); adjTrust(s, 3); adjSat(s, 4); s.pitch.kantinBoostDays = Math.max(s.pitch.kantinBoostDays, 1); log(s, 'Konfeti, davul zurna, kantin bedava çay. Mahalle haftalarca konuştu.', 'good'); return 60; },
      },
      { label: 'Kupayı ver, sade tören', apply: (s) => { adjTrust(s, 1); log(s, 'Kupa verildi, fotoğraf çekildi. Yeni lig için takımlar şimdiden soruyor.', 'info'); } },
    ],
  },
  {
    id: 'galeri_devir',
    tag: 'genel',
    icon: '🔑',
    title: () => 'Dayın galeriyi devretti',
    text: () =>
      'Dayın anahtarları tezgâha bıraktı: "Saha oturdu, eline yakıştı. Şimdi çarşıdaki galeriye de sen bak. İçeride bir sedan var; senedi Cevdet\'te. Bu hafta önce onu sat, senetleri çevir. Oto pazarına gelecek hafta beraber gideriz; acele eden pazarda kazık yer."',
    choices: () => [
      { label: 'Anahtarları al', hint: 'Galeri sekmesi açıldı: alıcılar 11, 14 ve 17\'de uğrar · oto pazarı 8. gün', apply: (s) => { log(s, 'Galeri artık senin. Sedan vitrinde; oto pazarı 8. gün açılıyor.', 'good'); } },
    ],
  },
  {
    id: 'kompleks_haber',
    tag: 'saha',
    icon: '🏗️',
    title: () => 'İkinci saha zamanı',
    text: (c) => `Dayın akşam sahanın kenarında, dolu saatlere bakıyor: "Yeğenim, her akşam takım geri çeviriyorsun. Yanındaki boş arsaya ikinci saha kurulur. Müteahhit Kadir ${money(c.cost)} istiyor; peşin yoksa ${money(c.down)} peşinat, kalanı üç senet (${money(c.inst)}'er). Bir ayda kendini çıkarır ama senetleri unutma."`,
    choices: () => [
      { label: 'Kompleks simgesine bakarım', hint: 'Sahanın altında: Kompleks · ikinci saha', apply: (s) => { log(s, 'İkinci saha kurulabilir: sahanın altındaki Kompleks simgesinden.', 'good'); } },
      { label: 'Şimdi değil dayı', apply: () => {} },
    ],
  },
  {
    id: 'kaptan_istek',
    tag: 'saha',
    icon: '📣',
    random: {
      weight: 1.4, from: 17 * 60, to: 21 * 60, cooldown: 4, minDay: 4,
      can: (s) => s.pitch.teams.some((t) => t.active && (t.played ?? 0) >= 1),
      prepare: (s) => {
        const ts = s.pitch.teams.filter((t) => t.active && (t.played ?? 0) >= 1);
        if (!ts.length) return null;
        const t = ts[Math.floor(rand(s) * ts.length)];
        const opts = ISTEKLER.filter((x) => !x.can || x.can(s, t));
        const k = opts[Math.floor(rand(s) * opts.length)];
        return { id: t.id, team: t.name, captain: t.captain, k: k.id };
      },
    },
    title: (c) => `${ek(c.captain, 'in')} ricası`,
    text: (c) => `${c.team} kaptanı ${c.captain}: "${istek(c.k).say}"`,
    choices: (c, s) => {
      const k = istek(c.k);
      const t = s.pitch.teams.find((x) => x.id === c.id);
      return [
        { label: k.yes, hint: `${k.cost ? `${money(k.cost)} · ` : ''}takımın sadakati artar`, disabled: k.cost && s.cash < k.cost ? 'Kasada yeterli para yok' : null, apply: (s) => {
          if (k.cost) addCash(s, -k.cost, 'saha', `${c.team} ricası`);
          if (t) { t.satisfaction = clamp(t.satisfaction + k.sat, 0, 100); k.apply?.(s, t); }
          adjSat(s, 1);
          log(s, `${c.captain}: "${k.thanks}"`, 'good');
        } },
        { label: 'Şimdilik olmaz', hint: 'kaptan biraz bozulur', apply: (s) => { if (t) t.satisfaction = clamp(t.satisfaction - 4, 0, 100); } },
      ];
    },
  },
  {
    id: 'pazar_acildi',
    tag: 'genel',
    icon: '🚗',
    title: () => 'Oto pazarı açıldı',
    text: () =>
      'Dayın sabah kapıda: "Hadi yeğenim, bugün pazara iniyoruz. Sahadan biriktirdiğinle ucuz bir emektar al, ekspertizsiz alma, değerinin biraz üstüne koy. Al-sat dediğin sabır işi."',
    choices: () => [
      { label: 'Pazara bakalım', hint: 'Galeri sekmesinde Oto pazarı açıldı: ilanlar her sabah yenilenir', apply: (s) => { log(s, 'Oto pazarı açıldı: ilanlar galerinin Oto pazarı sekmesinde.', 'good'); } },
    ],
  },
  {
    id: 'kulup_devre',
    tag: 'saha',
    icon: '⚽',
    title: (_c, s) => `Devre arası: ${s.club?.live?.gf ?? 0}-${s.club?.live?.ga ?? 0}`,
    text: (_c, s) => `${s.club?.name} soyunma odasında. Çocuklar sana bakıyor: önce ne diyeceğini seç, sonra ikinci yarının planını.`,
    choices: () => [
      { label: 'Aynen devam', hint: 'Düzeni bozma.', apply: (s) => { halftime(s, 'devam'); } },
      { label: 'Hücuma kalk', hint: 'Gol arar, arkada boşluk kalır.', apply: (s) => { halftime(s, 'hucum'); } },
      { label: 'Geriye yaslan', hint: 'Skoru korur, gol atmak zorlaşır.', apply: (s) => { halftime(s, 'kapan'); } },
    ],
  },
  {
    id: 'kulup_olay',
    tag: 'saha',
    icon: '🟥',
    title: (c) => (c.kind === 'sakat' ? `${c.min}. dakika: ${c.name} sakatlandı` : `${c.min}. dakika: ${c.name} atıldı`),
    text: (c, s) => `Skor ${s.club?.live?.gf ?? 0}-${s.club?.live?.ga ?? 0}. ${c.kind === 'sakat' ? 'Yerine kimi sokalım? Sen seçmezsen hoca en uygun yedeği sokar.' : 'On kişi kaldık. Değişiklikle düzeni toparlayabilirsin; kalan dakikaları nasıl oynayalım?'}`,
    choices: () => [
      { label: 'Aynen devam', hint: 'Plan değişmesin.', apply: (s) => { resumeOlay(s, 'devam'); } },
      { label: 'Geriye yaslan', hint: 'Gol yemek zorlaşır, atmak da.', apply: (s) => { resumeOlay(s, 'kapan'); } },
      { label: 'Hücuma kalk', hint: 'Riskli ama gol lazımsa.', apply: (s) => { resumeOlay(s, 'hucum'); } },
    ],
  },
  {
    id: 'kulup_an',
    tag: 'saha',
    icon: '⚡',
    title: (c) => `${c.min}. dakika: kritik an`,
    text: (c) => SITS[c.side as 'hucum' | 'savunma'][c.sit]?.text(c.name) ?? 'Top bizde!',
    choices: (c) => AN_CHOICES[c.side as 'hucum' | 'savunma'].map((ch, i) => ({ label: ch.label, hint: ch.hint, apply: (s: GameState) => { resolveAn(s, i); } })),
  },
  {
    id: 'kulup_frikik',
    tag: 'saha',
    icon: '🎯',
    title: () => 'Frikik!',
    text: (c) => `${c.taker} topun başında, önünde dört kişilik baraj.`,
    choices: () => [
      { label: 'Köşeye kıvır', hint: 'Tam isabet: barajın üstünden, kalecinin uzağına.', apply: (s) => { shootFreeKick(s, 0); } },
      { label: 'Çerçeveye vur', hint: 'Kaleyi bulur, kaleci yakalayabilir.', apply: (s) => { shootFreeKick(s, 1); } },
      { label: 'Baraja vur', hint: 'Kötü vuruş.', apply: (s) => { shootFreeKick(s, 2); } },
    ],
  },
  {
    id: 'kupa_kura',
    tag: 'saha',
    icon: '🏆',
    title: () => 'Hafta sonu kupası: kura çekildi',
    text: (c, s) => `Federasyondan telefon: "${s.club?.name} kupada! Sekiz takım, tek maç eleme, cumartesi ${s.day + 1 === c.day ? 'yarın' : 'günleri'} 15:00, ilçe stadında. Çeyrek finalde rakibiniz ${c.opp}. Berabere biterse uzatma yok, direkt penaltı."`,
    choices: () => [
      { label: 'Kupayı alacağız', hint: 'Her tur prim; final güven getirir, kupa sahaya müşteri çeker. Ağaç: Kulüp > Lig', apply: (s) => { log(s, 'Soyunma odasına kupa fotoğrafı asıldı.', 'info'); } },
    ],
  },
  {
    id: 'kulup_teklif',
    tag: 'saha',
    icon: '📝',
    title: () => 'Transfer teklifi',
    text: (c) => `${c.club} yöneticisi aradı: "Listedeki ${ek(c.name, 'i')} istiyoruz, ${money(c.fee)} bonservis veririz."`,
    choices: (c, s) => {
      const p = s.club?.players.find((x) => x.id === c.id);
      return [
        { label: `Sat (${money(c.fee)})`, hint: p ? `Hemen sat derdin ${money(sellFee(s, p))} olurdu.` : undefined, disabled: !p ? 'Oyuncu artık kadroda değil' : null, apply: (st) => acceptOffer(st, c.id, c.fee) },
        { label: 'Az, listede kalsın', apply: () => {} },
        { label: 'Listeden çıkar, satmıyorum', disabled: !p ? 'Oyuncu artık kadroda değil' : null, apply: (st) => toggleList(st, c.id) },
      ];
    },
  },
  {
    id: 'kulup_penalti',
    tag: 'saha',
    icon: '🥅',
    title: () => 'PENALTI!',
    text: (c) => `${c.taker} topu beyaz noktaya koydu. Hangi köşeye vursun?`,
    choices: () => [
      { label: 'Sol köşe', apply: (s) => { shootPenalty(s, 'sol'); } },
      { label: 'Ortaya aşırt', hint: 'Kaleci atlarsa kesin gol, kalırsa rezil.', apply: (s) => { shootPenalty(s, 'orta'); } },
      { label: 'Sağ köşe', apply: (s) => { shootPenalty(s, 'sag'); } },
    ],
  },
  {
    id: 'sube_sorun',
    tag: 'saha',
    icon: '🏟️',
    title: (c) => `${c.name}: müdür arıyor`,
    text: (c, s) => {
      const b = branchById(s, c.id);
      return b && b.condition < 50
        ? 'Müdür telefonda: "Abi zemin yarılmış, iki takım bu hafta gelmeyeceğini söyledi. Ne yapalım?"'
        : 'Müdür telefonda: "Abi karşıya yeni bir saha açılıyor, fiyat kırıyorlar. Biz de indirim yapalım mı?"';
    },
    choices: (c, s) => {
      const b = branchById(s, c.id);
      if (b && b.condition < 50) return [
        { label: 'Acil bakım (8.000 ₺)', apply: (st) => { const x = branchById(st, c.id); if (!x) return; addCash(st, -8000, 'bakim', `${c.name} acil bakım`); x.condition = clamp(x.condition + 50, 0, 100); log(st, `${c.name} toparlandı.`, 'good'); } },
        { label: 'Haftaya bakarız', apply: (st) => { const x = branchById(st, c.id); if (x) x.condition = Math.max(0, x.condition - 10); adjTrust(st, -1); } },
      ];
      return [
        { label: 'Bir hafta %10 kampanya', hint: 'Fiyat düşer, doluluk artar; hafta bitince eski fiyata döner.', apply: (st) => { const x = branchById(st, c.id); if (x) { x.promoDays = 7; log(st, `${c.name} bir hafta kampanyada: saat ${money(Math.round(x.price * 0.9))}.`, 'info'); } } },
        { label: 'Kaliteyle rekabet et (bakım 6.000 ₺)', apply: (st) => { const x = branchById(st, c.id); if (!x) return; addCash(st, -6000, 'bakim', `${c.name} bakım`); x.condition = clamp(x.condition + 30, 0, 100); } },
        { label: 'Fiyatı koru', apply: (st) => { if (chance(st, 0.5)) { const x = branchById(st, c.id); if (x) x.condition = Math.max(0, x.condition - 8); log(st, `${c.name}: birkaç takım karşıya kaydı.`, 'warn'); } } },
      ];
    },
  },
  {
    id: 'kurumsal_mac',
    tag: 'saha',
    icon: '💼',
    title: () => 'Şirket öğle arası maç istiyor',
    text: (c) => `Yan plazadaki yazılım firmasının İK'sı aradı: "Çalışanlar öğle arası bir saat top oynamak istiyor, ${money(c.price)} veririz, faturalı."`,
    choices: (c, s) => [
      {
        label: `Kabul (${money(c.price)})`,
        hint: 'Zemin biraz yıpranır.',
        apply: (st) => {
          addCash(st, c.price, 'saha', 'Şirket öğle arası maçı');
          st.pitch.facilities.zemin.condition = clamp(st.pitch.facilities.zemin.condition - 1.5, 0, 100);
          if (lv(st, 'dus') === 0 && chance(st, 0.4)) { adjSat(st, -2); log(st, 'Beyaz yakalılar "duş yok mu?" diye söylendi.', 'warn'); }
          else log(st, 'Şirket memnun kaldı, "her ay yaparız" dediler.', 'good');
        },
      },
      {
        label: 'Aylık anlaşma öner (%15 indirim)',
        disabled: s.pitch.facilities.zemin.condition < 50 ? 'Zemin kötü, ciddiye almazlar' : null,
        apply: (st) => {
          if (chance(st, 0.55)) {
            addCash(st, Math.round(c.price * 0.85 * 4), 'saha', 'Şirket aylık anlaşması (4 maç peşin)');
            st.pitch.facilities.zemin.condition = clamp(st.pitch.facilities.zemin.condition - 1.5, 0, 100);
            st.pitch.daytime ??= {};
            st.pitch.daytime.corpLeft = 3;
            st.pitch.daytime.corpWd = weekday(st.day);
            adjTrust(st, 2);
            log(st, 'Firma 4 maçlık paketi peşin ödedi. Önümüzdeki 3 hafta aynı gün öğlen gelecekler; zemin her seferinde yıpranır.', 'good');
          } else {
            addCash(st, c.price, 'saha', 'Şirket öğle arası maçı');
            log(st, '"Önce bir deneyelim" dediler; bugünkü maçı oynadılar.', 'info');
          }
        },
      },
      { label: 'Gündüz saha bakımda', apply: () => {} },
    ],
  },
  {
    id: 'okul_veli',
    tag: 'saha',
    icon: '🎓',
    title: () => 'Futbol okulu veli toplantısı',
    text: (c) => `${c.kids} öğrencinin velileri toplandı: "Forma ve servis olursa arkadaşlarımızı da getiririz." Bir veli de "antrenör sık değişiyor" diye söyleniyor.`,
    choices: () => [
      { label: 'Forma ve servis (12.000 ₺)', apply: (s) => { addCash(s, -12000, 'yatirim_tesis', 'Okul forması ve servis'); adjTrust(s, 3); s.pitch.extras!.okul!.condition = 100; log(s, 'Veliler memnun; okulun adı mahallede duyuldu.', 'good'); } },
      { label: 'Aidatı biraz artır', hint: 'Bazı veliler çocuğunu alabilir.', apply: (s) => { addCash(s, 6000, 'saha', 'Okul aidat farkı'); adjTrust(s, -2); log(s, 'Aidat farkı tahsil edildi; iki veli homurdandı.', 'warn'); } },
      { label: 'Dinleyip geçiştir', apply: (s) => { s.pitch.extras!.okul!.condition = Math.max(0, s.pitch.extras!.okul!.condition - 20); log(s, 'Veliler pek tatmin olmadı.', 'warn'); } },
    ],
  },
  {
    id: 'turnuva_duzenle',
    tag: 'saha',
    icon: '🏆',
    title: () => 'Yarın turnuva düzenleyelim mi?',
    text: () => `Tribün ve projektörler hazır. Cumartesi gündüz bir mahalle turnuvası: kupa, hakem ve afiş ${money(TOURNAMENT_COST)}. Kayıt ücretini sen belirlersin; ucuz olursa çok takım gelir.`,
    choices: (_c, s) => [
      { label: 'Düzenle, kayıt 1.500 ₺', disabled: s.cash < TOURNAMENT_COST ? 'Kasada para yok' : null, apply: (st) => planTournament(st, 1500) },
      { label: 'Düzenle, kayıt 2.500 ₺', hint: 'Az takım gelir, kişi başı çok kazanırsın.', disabled: s.cash < TOURNAMENT_COST ? 'Kasada para yok' : null, apply: (st) => planTournament(st, 2500) },
      { label: 'Bu hafta olmaz', apply: () => {} },
    ],
  },
];
