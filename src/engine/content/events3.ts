import type { EventDef } from '../events';
import { money } from '../format';
import { addCash, adjSat, adjTrust, clamp, log } from '../helpers';
import { chance } from '../rng';
import type { BizId, GameState } from '../types';
import { addNote } from '../systems/finance';
import { bizOf, owns } from '../systems/business';

const H = (h: number) => h * 60;
const has = (id: BizId) => (s: GameState) => owns(s, id);
const wear = (s: GameState, id: BizId, d: number) => {
  const b = bizOf(s, id);
  if (b) b.condition = clamp(b.condition - d, 0, 100);
};

/** Yeni işletmelerin kendi kartları */
export const BIZ_EVENTS: EventDef[] = [
  // ───── Kahvehane ─────
  {
    id: 'okey_kavgasi',
    tag: 'yan',
    icon: '🀄',
    random: { weight: 2, from: H(15), to: H(23), cooldown: 6, can: has('kahvehane') },
    title: () => 'Okey masasında kavga',
    text: () => 'Kahvehanede "taşı sakladın" kavgası çıktı. Bir sandalye devrildi, çay bardakları kırıldı.',
    choices: () => [
      { label: 'İkisini de barıştır (20 dk)', apply: (s) => { if (chance(s, 0.65)) { adjTrust(s, 1); log(s, 'Tokalaştırdın, bir çay da senden.', 'good'); } else { wear(s, 'kahvehane', 8); log(s, 'Kavga büyüdü, bir masa kırıldı.', 'bad'); } return 20; } },
      { label: 'İkisini de men et', apply: (s) => { const b = bizOf(s, 'kahvehane'); if (b) b.boostDays = 0; adjSat(s, -1); log(s, 'Müdavimlerden ikisi gitti; masa boş kaldı.', 'warn'); } },
    ],
  },
  {
    id: 'veresiye_defteri',
    tag: 'yan',
    icon: '📒',
    random: { weight: 2, from: H(10), to: H(18), cooldown: 8, can: has('kahvehane') },
    title: () => 'Veresiye defteri',
    text: () => 'Kahvehanenin müdavimleri: "Ay sonuna kadar yaz abi, maaşlar yatınca kapatırız." Defter kalınlaşacak gibi.',
    choices: (_c, s) => [
      { label: 'Yaz (2.500 ₺ alacak)', hint: 'Müdavim artar, alacak gecikebilir.', apply: (s) => { addCash(s, -2500, 'isletme', 'Veresiye çay/okey'); addNote(s, { direction: 'alacak', amount: 2800, dueDay: s.day + 7, counterparty: 'Kahvehane müdavimleri', reason: 'Veresiye', defaultRisk: 0.25 }); const b = bizOf(s, 'kahvehane'); if (b) b.boostDays = 5; log(s, 'Veresiye açıldı; kahvehane bu hafta dolu.', 'good'); } },
      { label: '"Veresiye yok, kusura bakmayın"', apply: (s) => { adjTrust(s, -1); log(s, 'Bazıları söylendi ama nakit akıyor.', 'info'); } },
    ],
  },
  // ───── Oto yıkama ─────
  {
    id: 'cizik_iddiasi',
    tag: 'yan',
    icon: '🧽',
    random: { weight: 2, from: H(11), to: H(19), cooldown: 6, can: has('yikama') },
    title: () => 'Yıkamada çizik iddiası',
    text: () => 'Yıkamadan çıkan cipin sahibi kapıyı gösteriyor: "Bu çizik sabah yoktu! Ya boyasını yaptırırsın ya burayı karıştırırım."',
    choices: () => [
      { label: 'Boyasını öde (2.200 ₺)', apply: (s) => { addCash(s, -2200, 'isletme', 'Çizik tazminatı'); adjTrust(s, 1); log(s, 'Müşteri memnun ayrıldı.', 'good'); } },
      { label: 'Kamerayı göster (15 dk)', hint: 'Kamera kaydı her şeyi gösterir… ya da göstermez.', apply: (s) => { if (chance(s, 0.6)) log(s, 'Kayıtta çizik zaten varmış. Müşteri özür diledi.', 'good'); else { addCash(s, -2200, 'isletme', 'Çizik tazminatı'); adjTrust(s, -2); log(s, 'Kayıt net değil; hem ödedin hem adın çıktı.', 'bad'); } return 15; } },
    ],
  },
  {
    id: 'filo_anlasmasi',
    tag: 'yan',
    icon: '🚕',
    random: { weight: 2, from: H(9), to: H(14), cooldown: 10, can: has('yikama') },
    title: () => 'Taksi durağı anlaşması',
    text: () => 'Taksi durağı başkanı: "12 taksi, 10 gün boyunca her sabah yıkansın. Toptan 9.000 ₺ peşin veririm."',
    choices: () => [
      { label: 'Anlaştık (9.000 ₺ peşin)', hint: 'Makineler çok yıpranır.', apply: (s) => { addCash(s, 9000, 'isletme', 'Taksi filosu yıkama'); wear(s, 'yikama', 18); log(s, 'Her sabah sarı taksi kuyruğu var artık.', 'good'); } },
      { label: '"12.000 olur"', apply: (s) => { if (chance(s, 0.45)) { addCash(s, 12000, 'isletme', 'Taksi filosu yıkama'); wear(s, 'yikama', 18); log(s, 'Başkan söylene söylene 12.000\'e razı oldu.', 'good'); } else log(s, 'Durak karşıdaki yıkamacıyla anlaştı.', 'warn'); } },
      { label: 'Normal müşteriye yer kalmaz', apply: (s) => log(s, 'Başkan "sen bilirsin" dedi.', 'info') },
    ],
  },
  // ───── Lastikçi ─────
  {
    id: 'lastik_partisi',
    tag: 'yan',
    icon: '🛞',
    random: { weight: 2, from: H(9), to: H(15), cooldown: 8, can: (s) => owns(s, 'lastikci') && s.cash > 20000 },
    title: () => 'Toptan lastik partisi',
    text: () => 'İthalatçının deposunda kalan 80 takım lastik: "Hepsini 18.000 ₺\'ye bırakırım, kış geliyor, kapışırlar."',
    choices: () => [
      { label: 'Al (18.000 ₺)', hint: '5 gün boyunca lastikçiye %40 fazla müşteri.', apply: (s) => { addCash(s, -18000, 'isletme', 'Toptan lastik'); const b = bizOf(s, 'lastikci'); if (b) b.boostDays = 5; log(s, 'Depo lastik doldu, vitrine "kampanya" yazdın.', 'good'); } },
      { label: 'Depom dolu', apply: (s) => log(s, 'Parti başka lastikçiye gitti.', 'info') },
    ],
  },
  {
    id: 'servis_sikayet',
    tag: 'yan',
    icon: '🔧',
    random: { weight: 2, from: H(10), to: H(18), cooldown: 6, can: has('lastikci') },
    title: () => 'Servis şikayeti',
    text: () => 'Dün yağını değiştirdiğiniz minibüsün şoförü: "Motor yağ damlatıyor, filtre yanlış takılmış! İşimden oldum."',
    choices: (_c, s) => [
      { label: 'Ücretsiz yeniden yap (40 dk)', apply: (s) => { addCash(s, -900, 'isletme', 'Filtre ve yağ'); adjTrust(s, 2); log(s, 'Hatayı düzelttin; şoför başka şoförleri de getireceğini söyledi.', 'good'); return 40; } },
      { label: `Yarı yarıya (${money(450)})`, apply: (s) => { addCash(s, -450, 'isletme', 'Servis telafisi'); log(s, 'Şoför ikna oldu ama yüzü gülmedi.', 'info'); } },
      { label: '"Bizden değil o"', apply: (s) => { adjTrust(s, -3); wear(s, 'lastikci', 5); log(s, 'Şoför durakta seni anlatıyor.', 'bad'); } },
    ],
  },
];
