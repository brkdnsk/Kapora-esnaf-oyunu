import type { Choice, EventDef } from '../events';
import { money } from '../format';
import { addCash, adjSat, adjTrust, log } from '../helpers';
import { chance, randInt } from '../rng';
import type { GameState } from '../types';
import { adjHuzur, ensureLife, isDone, markDone, partnerOf } from '../systems/life';
import { freeSlot } from '../systems/pitch';
import { dropped } from '../systems/abone';
import { ek } from '../tr';

const spend = (s: GameState, n: number, text: string) => addCash(s, -n, 'hayat', text);
const need = (s: GameState, n: number) => (s.cash < n ? 'Kasada yeterli para yok' : null);
const P = (s: GameState) => partnerOf(s);
/** Bir hayat kartı: hepsi aynı kalıpta */
const card = (id: string, title: (s: GameState) => string, text: (s: GameState) => string, choices: (s: GameState) => Choice[]): EventDef => ({
  id,
  tag: 'hayat',
  icon: 'heart',
  title: (_c, s) => title(s),
  text: (_c, s) => text(s),
  choices: (_c, s) => choices(s),
});
const later = (s: GameState, days: number) => {
  ensureLife(s).loveDay = s.day + days;
};

/** Düğünde geçmişin yankısı: Kerem, anne, memnun müşteriler */
function weddingGuests(s: GameState) {
  if (isDone(s, 'kerem_iyi')) { addCash(s, 3000, 'hayat', 'Kerem\'in takısı'); log(s, 'Kerem en öne geçip çeyrek altın taktı: "Zor günümde yanımdaydın."', 'good'); }
  else if (isDone(s, 'kerem_kacti')) log(s, 'Kerem düğüne gelmedi. Masası boş kaldı.', 'warn');
  if (isDone(s, 'anne_yaninda')) { adjHuzur(s, 4); log(s, 'Annen gözyaşları içinde gelinle damadı alnından öptü.', 'good'); }
  const happy = (ensureLife(s).customers ?? []).filter((c) => c.back === 'mutlu').length;
  if (happy) { adjTrust(s, happy); log(s, `Araba sattığın ${happy} müşterin de düğündeydi; çarşıda adın iyiye çıktı.`, 'good'); }
}

export const LIFE_EVENTS: EventDef[] = [
  // ───────────── eski müşteriler (hafıza) ─────────────
  {
    id: 'eski_musteri_mutlu',
    tag: 'galeri',
    icon: 'heart',
    title: (c) => `${c.name} geri geldi`,
    text: (c, s) => [
      `Geçen gün senden ${c.car} alan ${c.name} yanında bir akrabasıyla kapıda: "Usta, araba saat gibi. Kuzenim de araba bakıyor, sana getirdim."`,
      `${c.name} elinde bir kutu lokumla geldi: "${c.car} ile memlekete gidip geldik, tık yok. İş yerinden iki arkadaş da senden almak istiyor."`,
      `${c.name} kornaya basıp önünden geçti, sonra geri döndü: "Usta, ${c.car} yağ gibi gidiyor! Bacanağım burada, ona da bir şey bul."`,
      `${c.name} kapıda, yanında komşusu: "${c.car} için teşekküre geldim. Komşum da 'güvenilir galeri' arıyordu, aklıma sen geldin."`,
    ][(s.day + c.name.length) % 4],
    choices: () => [
      { label: 'Buyur, çay demleyelim', hint: '30 dakika · bugün alıcılar daha sık · güven artar', apply: (s) => { const r = s.rhythm; if (r) r.buyerDay = s.day; adjTrust(s, 2); log(s, 'Kuzen galeriyi gezdi; ağızdan ağıza ünün yayılıyor. Bugün alıcı bol.', 'good'); return 30; } },
      { label: '"Sağ ol, şu an çok yoğunum"', apply: (s) => { adjTrust(s, 0.5); } },
    ],
  },
  {
    id: 'eski_musteri_sikayet',
    tag: 'galeri',
    icon: 'heart',
    title: (c) => `${c.name} kızgın`,
    text: (c) => `Senden ${c.car} alan ${c.name} kapıya dayandı: "Araba yolda kaldı! Usta söyledi, bu arıza eskiden beri varmış. Sen bilmiyor muydun?" Çarşı kulak kesildi.`,
    choices: (c, s) => [
      { label: `Tamirini üstlen (${money(c.cost)})`, hint: 'Güven artar; çarşı dürüstlüğünü konuşur', disabled: need(s, c.cost), apply: (s) => { spend(s, c.cost, `${ek(c.name, 'in')} arabasının tamiri`); adjTrust(s, 3); log(s, `${c.name}: "Helal olsun usta, böylesi kalmadı."`, 'good'); } },
      { label: `Yarısını öde (${money(Math.round(c.cost / 2))})`, disabled: need(s, Math.round(c.cost / 2)), apply: (s) => { spend(s, Math.round(c.cost / 2), `${ek(c.name, 'e')} tamir payı`); adjTrust(s, -0.5); } },
      { label: '"Sattık, bitti. Ekspertiz yaptırsaydın"', hint: 'Bedava ama adın çıkar', apply: (s) => { adjTrust(s, -5); adjHuzur(s, -2); log(s, `${c.name} çarşıda herkese anlattı. Bakışlar değişti.`, 'bad'); } },
    ],
  },

  // ───────────── aşk hikâyesi ─────────────
  card(
    'ask_tanisma',
    () => 'Kantinde biri',
    (s) => `${P(s)} birkaç gündür kantine uğruyor; bugün çayını alıp gitmedi, tezgâhın önünde sohbet uzadı. Gülünce insanın içi açılıyor.`,
    (s) => [
      { label: 'Bir çay daha ısmarla, sohbet et', hint: '30 dakika · huzur artar', apply: (s) => { ensureLife(s).stage = 'tanisti'; adjHuzur(s, 6); later(s, 3); log(s, `${P(s)} ile uzun uzun konuştunuz. Numaralar alındı.`, 'good'); return 30; } },
      { label: '"Yine bekleriz" deyip işine dön', hint: 'Kısa bir gülümseme; belki tekrar gelir', apply: (s) => { ensureLife(s).stage = 'tanisti'; markDone(s, 'tanisma_soguk'); adjHuzur(s, 2); later(s, 5); } },
      { label: 'Şu an hiç sırası değil', apply: (s) => { adjHuzur(s, -2); later(s, 7); } },
    ],
  ),
  card(
    'ask_yemek',
    (s) => `${P(s)} yemeğe çağırıyor`,
    (s) => `${isDone(s, 'tanisma_soguk') ? 'O gün pek yüz vermemiştin ama yine de yazdı. ' : ''}Telefona mesaj düştü: "Akşam bir şeyler yiyelim mi? Sahil tarafında güzel bir yer biliyorum."`,
    (s) => [
      { label: 'Git, 2 saat dükkân Cemil\'e emanet', hint: '1.000 ₺ · 2 saat yoksun · huzur çok artar', disabled: need(s, 1000), apply: (s) => { spend(s, 1000, 'Akşam yemeği'); ensureLife(s).stage = 'sevgili'; adjHuzur(s, 14); later(s, 4); log(s, `${P(s)} ile güzel bir akşam. Artık sevgilisiniz.`, 'good'); if (chance(s, 0.25)) { adjSat(s, -3); log(s, 'Sen yokken Cemil bir takımla tartışmış.', 'warn'); } return 120; } },
      { label: 'Öğlen kahvesi öner', hint: '30 dakika · daha temkinli', apply: (s) => { adjHuzur(s, 5); if (chance(s, 0.6)) { ensureLife(s).stage = 'sevgili'; log(s, `${P(s)} ile kahve içtiniz; sevgilisiniz artık.`, 'good'); } later(s, 4); return 30; } },
      { label: '"Bu akşam maç var, olmaz"', apply: (s) => { markDone(s, 'yemek_red'); adjHuzur(s, -6); later(s, 4); log(s, `${P(s)} "Peki" yazdı. Soğuk bir peki.`, 'warn'); } },
    ],
  ),
  card(
    'ask_sitem',
    (s) => `${P(s)} kırgın`,
    (s) => `${P(s)}: "Seni sadece dükkânda görüyorum.${isDone(s, 'yemek_red') ? ' İlk yemeğimizi bile maç yüzünden ertelemiştin.' : ''} Bir hafta sonu da bana ayıramaz mısın?"`,
    (s) => [
      { label: 'Hafta sonu kaçamağı planla', hint: '2.000 ₺ · huzur çok artar', disabled: need(s, 2000), apply: (s) => { spend(s, 2000, 'Hafta sonu kaçamağı'); adjHuzur(s, 12); markDone(s, 'ask_sitem'); later(s, 5); } },
      { label: 'Çiçek gönder, akşam ara', hint: '600 ₺', disabled: need(s, 600), apply: (s) => { spend(s, 600, 'Çiçek'); adjHuzur(s, 5); markDone(s, 'ask_sitem'); later(s, 5); } },
      { label: '"Haklısın ama dönem zor"', apply: (s) => { adjHuzur(s, -6); markDone(s, 'ask_sitem'); later(s, 4); } },
    ],
  ),
  card(
    'ask_sitem2',
    (s) => `${P(s)} ile gergin günler`,
    (s) => `Son günlerde hep yorgunsun, ${P(s)} de bunu hissediyor. "Böyle devam edemeyiz" dedi.`,
    (s) => [
      { label: 'Akşamı tamamen ona ayır', hint: '3 saat yoksun · huzur çok artar', apply: (s) => { adjHuzur(s, 15); later(s, 4); return 180; } },
      { label: 'Küçük bir hediye al', hint: '1.000 ₺', disabled: need(s, 1000), apply: (s) => { spend(s, 1000, 'Hediye'); adjHuzur(s, 7); later(s, 4); } },
      { label: '"Senet dönemi bitince"', apply: (s) => { adjHuzur(s, -8); later(s, 4); if (chance(s, 0.35)) { ensureLife(s).stage = 'ayrildi'; adjHuzur(s, -10); log(s, `${P(s)} beklemedi. Ayrıldınız.`, 'bad'); } } },
    ],
  ),
  card(
    'ask_nisan',
    () => 'Yüzük zamanı mı?',
    (s) => `${P(s)} ile her şey yolunda. Annen de soruyor: "Ne zaman gidip isteyeceğiz?" Kuyumcunun vitrininde bir yüzük göz kırpıyor.`,
    (s) => [
      { label: 'Yüzük al, nişan yap', hint: '8.000 ₺ · huzur ve güven artar', disabled: need(s, 8000), apply: (s) => { spend(s, 8000, 'Nişan ve yüzük'); ensureLife(s).stage = 'nisanli'; adjHuzur(s, 15); adjTrust(s, 3); later(s, 7); log(s, `${P(s)} ile nişanlandınız! Çarşıda herkes tebrik ediyor.`, 'good'); } },
      { label: 'Biraz daha bekleyelim', apply: (s) => { adjHuzur(s, -3); later(s, 6); } },
    ],
  ),
  card(
    'ask_dugun',
    () => 'Düğün hazırlığı',
    (s) => `Salon, yemek, davul zurna. ${P(s)} heyecanlı. Takılar masrafın bir kısmını çıkarır ama önce kasadan para çıkacak.`,
    (s) => [
      { label: 'Salon düğünü yap', hint: '30.000 ₺ şimdi · takılar çoğunu geri getirir · güven çok artar', disabled: need(s, 30000), apply: (s) => { spend(s, 30000, 'Düğün salonu'); const taki = randInt(s, 26, 44) * 1000; addCash(s, taki, 'hayat', 'Düğün takıları'); ensureLife(s).stage = 'evli'; adjHuzur(s, 22); adjTrust(s, 6); log(s, `Davullar çaldı, ${P(s)} ile evlendiniz! Takılar ${money(taki)} tuttu.`, 'good'); weddingGuests(s); return 240; } },
      { label: 'Sade nikâh', hint: '3.000 ₺ · sakin ve az masraflı', disabled: need(s, 3000), apply: (s) => { spend(s, 3000, 'Nikâh'); ensureLife(s).stage = 'evli'; adjHuzur(s, 12); adjTrust(s, 1); log(s, `Belediyede sade bir nikâh: ${P(s)} ile evlendiniz.`, 'good'); weddingGuests(s); return 120; } },
      { label: 'Düğünü erteleyelim', apply: (s) => { adjHuzur(s, -8); later(s, 6); } },
    ],
  ),

  // ───────────── arkadaş: Kerem ─────────────
  card(
    'kerem_borc',
    () => 'Kerem kapıda',
    () => 'Mahalleden çocukluk arkadaşın Kerem: "Kardeşim zor durumdayım, 10 bin lazım. İki haftaya kuruşu kuruşuna veririm."',
    (s) => [
      { label: '10.000 ₺ ver', hint: 'Dostluk sağlam kalır; parayı geri alabilirsin', disabled: need(s, 10000), apply: (s) => { spend(s, 10000, 'Kerem\'e borç'); ensureLife(s).kerem = { amount: 10000, dueDay: s.day + 10, delayed: false }; adjHuzur(s, 4); } },
      { label: 'Yarısını ver (5.000 ₺)', disabled: need(s, 5000), apply: (s) => { spend(s, 5000, 'Kerem\'e borç'); ensureLife(s).kerem = { amount: 5000, dueDay: s.day + 10, delayed: false }; adjHuzur(s, 1); } },
      { label: '"Kusura bakma, veremem"', apply: (s) => { markDone(s, 'kerem_red'); adjHuzur(s, -4); log(s, 'Kerem bozuldu ama belli etmedi.', 'warn'); } },
    ],
  ),
  card(
    'kerem_donus',
    () => 'Kerem geldi',
    (s) => `Kerem elinde poşetle geldi. Borç ${money(ensureLife(s).kerem?.amount ?? 0)}.`,
    () => [
      {
        label: 'Hoş geldin, otur bir çay iç',
        apply: (s) => {
          const l = ensureLife(s);
          const k = l.kerem;
          if (!k) return;
          if (chance(s, k.delayed ? 0.75 : 0.55)) {
            addCash(s, Math.round(k.amount * 1.1), 'hayat', 'Kerem borcunu ödedi');
            adjTrust(s, 2);
            adjHuzur(s, 4);
            l.kerem = null;
            markDone(s, 'kerem_iyi');
            log(s, `Kerem borcunu üstüne koyarak ödedi, bir de müşteri getirdi: "Abim gibidir, ona güvenin."`, 'good');
          } else if (!k.delayed && chance(s, 0.6)) {
            k.delayed = true;
            k.dueDay = s.day + 5;
            log(s, 'Kerem: "Beş gün daha kardeşim, söz." Mahcup.', 'warn');
          } else {
            l.kerem = null;
            markDone(s, 'kerem_kacti');
            adjHuzur(s, -6);
            log(s, 'Kerem bir daha görünmedi. Telefonu da kapalı. Para da dostluk da gitti.', 'bad');
          }
          return 30;
        },
      },
    ],
  ),

  // ───────────── aile ─────────────
  card(
    'anne_hastane',
    () => 'Annen hastanede',
    () => 'Kardeşin aradı: annen tansiyondan hastaneye kaldırılmış. Tahlil, ilaç, refakat.',
    (s) => [
      { label: 'Özel hastaneye götür', hint: '4.000 ₺ · 1 saat', disabled: need(s, 4000), apply: (s) => { spend(s, 4000, 'Annenin hastanesi'); markDone(s, 'anne_yaninda'); adjHuzur(s, 8); return 60; } },
      { label: 'Devlet hastanesi, yanında bekle', hint: '3 saat yoksun', apply: (s) => { markDone(s, 'anne_yaninda'); adjHuzur(s, 5); return 180; } },
      { label: '"Kardeşim ilgilensin"', apply: (s) => { markDone(s, 'anne_ihmal'); adjHuzur(s, -9); log(s, 'Annen "evladım hiç gelmedi" diye sitem etmiş.', 'warn'); } },
    ],
  ),
  card(
    'bayram',
    () => 'Bayram geldi',
    (s) => `Bayram sabahı: el öpülecek, çocuklara harçlık dağıtılacak.${isDone(s, 'anne_yaninda') ? ' Annen hastanede yanında durduğunu herkese anlatmış.' : isDone(s, 'anne_ihmal') ? ' Annen hastaneye gelmediğin için hâlâ kırgın.' : ''} Dükkânı açsan mı, aileye mi gitsen?`,
    (s) => [
      { label: 'Önce aile: harçlıkları dağıt', hint: '1.500 ₺ · 2 saat', disabled: need(s, 1500), apply: (s) => { spend(s, 1500, 'Bayram harçlıkları'); adjHuzur(s, isDone(s, 'anne_ihmal') ? 14 : 10); if (isDone(s, 'anne_ihmal')) log(s, 'Annenin elini öptün; kırgınlık bayramda kaldı.', 'good'); return 120; } },
      { label: 'Kısa uğra, dükkâna dön', hint: '1 saat', apply: (s) => { adjHuzur(s, 3); return 60; } },
      { label: 'Gidemem, dükkân açık', apply: (s) => { adjHuzur(s, isDone(s, 'anne_ihmal') ? -12 : -8); } },
    ],
  ),

  // ───────────── gündelik dertler ─────────────
  card(
    'dugun_davetiyesi',
    () => 'Düğün davetiyesi',
    () => 'Karşı dükkândaki Hacı Abi\'nin oğlu evleniyor. Esnaf düğünü: herkes takıyı izler.',
    (s) => [
      { label: 'Çeyrek altın tak', hint: '3.000 ₺ · 2 saat · güven artar', disabled: need(s, 3000), apply: (s) => { spend(s, 3000, 'Düğün takısı'); adjTrust(s, 2); adjHuzur(s, 3); return 120; } },
      { label: 'Zarf ver, kısa uğra', hint: '1.000 ₺ · 1 saat', disabled: need(s, 1000), apply: (s) => { spend(s, 1000, 'Düğün zarfı'); adjHuzur(s, 1); return 60; } },
      { label: 'Gitme', apply: (s) => { adjTrust(s, -2); log(s, 'Hacı Abi düğünde seni sordu.', 'warn'); } },
    ],
  ),
  card(
    'kuzen_nisan',
    () => 'Kuzenin nişanı',
    () => 'Teyzen aradı: "Kuzenin bu akşam nişan yapıyor, salon bulamadık. Senin sahanın kenarına masa atsak?"',
    (s) => [
      {
        label: 'Sahada yapılsın',
        hint: 'İlk akşam maçı boşalır · kantin dolar · güven ve huzur artar',
        apply: (s) => {
          const slot = s.pitch.slots.find((x) => x.hour >= 19 && x.status === 'rezerve');
          if (slot) { log(s, `${slot.teamName ?? 'Takım'} maçını başka akşama aldı; ${slot.hour}:00'da saha nişan için süslendi.`, 'info'); dropped(s, slot, 'saha nişana verildi'); freeSlot(slot); slot.status = 'iptal'; }
          s.pitch.kantinBoostDays = Math.max(s.pitch.kantinBoostDays, 1);
          adjTrust(s, 2);
          adjHuzur(s, 8);
        },
      },
      { label: 'Git, bir saat otur', hint: '1.000 ₺ takı · 1 saat', disabled: need(s, 1000), apply: (s) => { spend(s, 1000, 'Nişan takısı'); adjHuzur(s, 4); return 60; } },
      { label: '"Akşam işim var teyze"', apply: (s) => { adjHuzur(s, -6); log(s, 'Teyzen telefonu kırgın kapattı.', 'warn'); } },
    ],
  ),
  card(
    'yorgunluk',
    () => 'Tükenmişlik',
    () => 'Gözlerin kapanıyor, her şeye sinirleniyorsun. Aynada kendini tanımadın.',
    (s) => [
      { label: 'Öğleden sonrayı kendine ayır', hint: '3 saat yoksun · huzur çok artar', apply: (s) => { adjHuzur(s, 14); return 180; } },
      { label: 'Spor salonuna yazıl', hint: '1.000 ₺ · 1 saat', disabled: need(s, 1000), apply: (s) => { spend(s, 1000, 'Spor salonu'); adjHuzur(s, 8); return 60; } },
      { label: 'Çay üstüne çay, devam', apply: (s) => { adjHuzur(s, -3); adjSat(s, -2); } },
    ],
  ),
  card(
    'mac_bileti',
    () => 'Derbi bileti',
    () => 'Sahaya gelen bir müdavim: "Abi pazar derbisine bir bilet fazlam var, gel beraber gidelim."',
    (s) => [
      { label: 'Git, stadyumda bağır', hint: '800 ₺ · 3 saat · huzur çok artar', disabled: need(s, 800), apply: (s) => { spend(s, 800, 'Derbi bileti'); adjHuzur(s, 11); return 180; } },
      { label: 'Kantinde televizyondan izle', hint: 'Akşam maçında kantin dolar', apply: (s) => { adjHuzur(s, 3); s.pitch.kantinBoostDays = Math.max(s.pitch.kantinBoostDays, 1); } },
    ],
  ),
  card(
    'komsu_cocuk',
    () => 'Mahallenin çocukları',
    () => 'Mahallenin çocukları sahanın kenarında top oynamak için bekliyor: "Abi boş saat varsa bize verir misin?"',
    (s) => [
      { label: 'Bedava ver, oynasınlar', hint: '1 saatlik zemin aşınması · gönüller kazanılır', apply: (s) => { adjTrust(s, 2); adjHuzur(s, 5); s.pitch.facilities.zemin.condition = Math.max(0, s.pitch.facilities.zemin.condition - 1.5); } },
      { label: 'Yarı fiyata ver', hint: '+400 ₺', apply: (s) => { addCash(s, 400, 'saha', 'Çocuklara yarım fiyat saat'); adjTrust(s, 1); } },
      { label: '"Saha boş değil"', apply: (s) => { adjHuzur(s, -1); } },
    ],
  ),
];
