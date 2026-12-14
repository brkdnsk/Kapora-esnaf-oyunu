import type { Choice, EventDef, EventTag } from '../events';
import { money } from '../format';
import { addCash, adjSat, adjTrust, log, queueEvent } from '../helpers';
import { chance, pick, randInt } from '../rng';
import type { GameState } from '../types';
import { onDuty } from '../systems/staff';

/** Zincir kartlar: n gün sonra takip kartı */
export function follow(s: GameState, defId: string, days: number, ctx: Record<string, any> = {}) {
  s.followups = [...(s.followups ?? []), { day: s.day + days, defId, ctx }];
}
/** Saat başı: vadesi gelen ilk takip kartını sıraya koy (11:00–19:00, saatte en fazla bir) */
export function runFollowups(s: GameState, H: number) {
  if (H < 11 || H > 19 || !s.followups?.length) return;
  const i = s.followups.findIndex((f) => f.day <= s.day);
  if (i < 0) return;
  const [f] = s.followups.splice(i, 1);
  queueEvent(s, f.defId, f.ctx);
}

const H = (h: number) => h * 60;
const flag = (s: GameState, k: string) => !!s.cooldowns[`f_${k}`];
const setFlag = (s: GameState, k: string) => {
  s.cooldowns[`f_${k}`] = 1;
};
const need = (s: GameState, n: number) => (s.cash < n ? 'Kasada yeterli para yok' : null);
const spend = (s: GameState, n: number, text: string, cat: 'diger' | 'saha' | 'arac' | 'kantin' | 'yan_gelir' | 'bakim' = 'diger') => addCash(s, -n, cat, text);

/** Kısa yazım: rastgele havuz kartı */
function R(
  id: string,
  tag: EventTag,
  from: number,
  to: number,
  cooldown: number,
  title: string,
  text: (s: GameState, c: any) => string,
  choices: (s: GameState, c: any) => Choice[],
  extra: { minDay?: number; weight?: number; can?: (s: GameState) => boolean; prepare?: (s: GameState) => Record<string, any> | null } = {},
): EventDef {
  return {
    id,
    tag,
    icon: tag,
    random: { weight: extra.weight ?? 1.5, from: H(from), to: H(to), cooldown, minDay: extra.minDay, can: extra.can, prepare: extra.prepare },
    title: () => title,
    text: (c, s) => text(s, c),
    choices: (c, s) => choices(s, c),
  };
}
/** Takip kartı: havuzda değil, zincirle gelir */
function F(id: string, tag: EventTag, title: (s: GameState) => string, text: (s: GameState, c: any) => string, choices: (s: GameState, c: any) => Choice[]): EventDef {
  return { id, tag, icon: tag, title: (_c, s) => title(s), text: (c, s) => text(s, c), choices: (c, s) => choices(s, c) };
}
const listed = (s: GameState) => s.gallery.vehicles.find((v) => v.status === 'stokta' && v.listPrice);

export const MORE_EVENTS2: EventDef[] = [
  // ─────────── zincir 1: Nermin Teyze → zabıta ───────────
  F('zabita_nermin', 'saha', () => 'Zabıta kapıda', (s) => `Belediye zabıtası gürültü şikâyeti üzerine geldi.${flag(s, 'nermin_dost') ? ' Arkasından Nermin Teyze de çıktı geldi, terlikleriyle.' : ' Şikâyetçi belli: arka apartman.'}`, (s) =>
    flag(s, 'nermin_dost')
      ? [{ label: 'Nermin Teyze\'ye bırak', hint: 'Baklavanın hatırı', apply: (s) => { adjTrust(s, 2); log(s, 'Nermin Teyze: "Bu çocuk benim oğlum gibi, gece 11\'de kapatıyor zaten." Zabıta çay içip gitti.', 'good'); } }]
      : [
          { label: 'Cezayı öde (4.000 ₺)', disabled: need(s, 4000), apply: (s) => { spend(s, 4000, 'Gürültü cezası', 'saha'); adjTrust(s, -1); } },
          { label: 'Gece maçlarını 23:00\'te bitirmeye söz ver', hint: 'Bir hafta gece maçı az', apply: (s) => { adjSat(s, -4); log(s, 'Söz verdin; gece takımları biraz bozuldu.', 'warn'); } },
        ]),

  // ─────────── zincir 2: rakip galeri ───────────
  R('rakip_galeri', 'galeri', 10, 16, 99, 'Karşıya rakip geldi', () => 'Caddenin karşısına "Kartal Motors" açıldı. Camlarında kocaman yazı: "Her aracı piyasanın altında alırız!" Müşterilerin bir kısmı oraya bakıyor.', (s) => [
    { label: 'Hoş geldin ziyareti, tatlı götür', hint: '1.000 ₺ · iyi komşuluk', apply: (s) => { spend(s, 1000, 'Rakibe hoş geldin tatlısı'); setFlag(s, 'kartal_dost'); follow(s, 'rakip_galeri2', 6); log(s, 'Kartal\'ın sahibi Tayfun Bey şaşırdı: "Esnaf adamsın."', 'good'); } },
    { label: 'Fiyat savaşı: ilanlarını %3 kır', hint: 'Bu hafta alıcı sende kalır', apply: (s) => { for (const v of s.gallery.vehicles) if (v.listPrice) v.listPrice = Math.round((v.listPrice * 0.97) / 1000) * 1000; if (s.rhythm) s.rhythm.boostUntil = s.day + 4; follow(s, 'rakip_galeri2', 6); } },
    { label: 'Umursama', apply: (s) => { adjTrust(s, -1); follow(s, 'rakip_galeri2', 6); } },
  ], { minDay: 6, weight: 1 }),
  F('rakip_galeri2', 'galeri', () => 'Tayfun Bey\'in teklifi', (s) => flag(s, 'kartal_dost') ? 'Kartal Motors\'un sahibi Tayfun Bey çaya geldi: "Elimde fazla müşteri var, senin galeriye yönlendireyim; sattığından komisyon alırım."' : 'Tayfun Bey kapıda, yüzü asık: "Bu fiyat kırma işi ikimizi de batırır. Gel anlaşalım: ikimiz de piyasa fiyatından aşağı ilan vermeyelim."', (s) =>
    flag(s, 'kartal_dost')
      ? [
          { label: 'Anlaştık', hint: 'Bir hafta alıcı bol, satıştan küçük pay', apply: (s) => { if (s.rhythm) s.rhythm.boostUntil = s.day + 7; adjTrust(s, 2); log(s, 'Kartal\'dan müşteri akmaya başladı.', 'good'); } },
          { label: '"Kendi müşterim yeter"', apply: () => {} },
        ]
      : [
          { label: 'El sıkış', hint: 'Güven artar', apply: (s) => { adjTrust(s, 3); } },
          { label: '"Piyasa serbest abi"', hint: 'Rakip küser', apply: (s) => { adjTrust(s, -2); log(s, 'Tayfun Bey çarşıda arkandan konuşuyor.', 'warn'); } },
        ]),

  // ─────────── zincir 3: çaycı çocuk Ali ───────────
  R('caycı_ali', 'saha', 15, 18, 99, 'Çaycı çocuk', () => 'Mahalleden 14 yaşında Ali kapıda: "Abi okuldan sonra kantinde çay taşıyayım, harçlığımı çıkarayım." Hevesli, gözleri parlıyor.', (s) => [
    { label: 'Al, günlüğü 300 ₺', hint: 'Kantin cirosu artar', apply: (s) => { setFlag(s, 'ali'); s.pitch.kantinBoostDays = Math.max(s.pitch.kantinBoostDays, 3); follow(s, 'caycı_ali2', 5); log(s, 'Ali tepsiyi kaptı; kantin şenlendi.', 'good'); } },
    { label: '"Önce okul, aslanım"', hint: 'Bir simit parası ver', apply: (s) => { spend(s, 100, 'Ali\'ye harçlık'); adjTrust(s, 1); } },
  ], { minDay: 4, weight: 1 }),
  F('caycı_ali2', 'saha', () => 'Ali\'nin annesi geldi', () => 'Ali\'nin annesi kapıda: "Öğretmeni aradı, ödevleri yapmıyormuş. Sen ne biçim abisin?"', (s) => [
    { label: 'Hafta içi çalışmasın, ödevine yardım et', hint: 'Güven çok artar', apply: (s) => { adjTrust(s, 3); log(s, 'Ali artık hafta sonları geliyor; matematiği de düzeldi.', 'good'); } },
    { label: 'Ali\'yi gönder', apply: (s) => { adjTrust(s, -1); log(s, 'Ali boynunu büküp gitti.', 'warn'); } },
  ]),

  // ─────────── saha ───────────
  R('forma_sponsor', 'saha', 11, 16, 12, 'Fırın sponsorluğu', () => 'Köşedeki Has Fırın sahadaki turnuvaya forma sponsoru olmak istiyor. Karşılığında tabelasını kale arkasına asacak.', (s) => [
    { label: 'Kabul, 6.000 ₺', apply: (s) => { addCash(s, 6000, 'saha', 'Fırın sponsorluğu'); log(s, 'Kale arkasında "Has Fırın" tabelası. Simitler de bedava geldi.', 'good'); } },
    { label: 'Tabela yerine her akşam simit-poğaça', hint: 'Bir hafta kantin dolu', apply: (s) => { s.pitch.kantinBoostDays = Math.max(s.pitch.kantinBoostDays, 4); } },
  ], { minDay: 3 }),
  R('kayip_cuzdan', 'saha', 21, 23, 10, 'Soyunma odasında cüzdan', () => 'Temizlikte soyunma odasında dolu bir cüzdan buldun. İçinde 3.000 ₺ ve bir kimlik var.', (s) => [
    { label: 'Sahibini ara', hint: 'Güven artar', apply: (s) => { adjTrust(s, 3); if (chance(s, 0.5)) { addCash(s, 500, 'saha', 'Cüzdan sahibinden teşekkür'); } log(s, 'Cüzdanın sahibi takımını her hafta getireceğine söz verdi.', 'good'); } },
    { label: 'Kayıp eşyaya koy', apply: () => {} },
  ]),
  R('hakem_istegi', 'saha', 17, 20, 9, 'Hakem istiyorlar', () => 'Akşam maçındaki iki takım kavgalı. Kaptanlar "Hakem bul, parasını veririz" diyor.', (s) => [
    { label: 'Mahalleden emekli hakem Rasim\'i çağır', hint: '+800 ₺ · memnuniyet artar', apply: (s) => { addCash(s, 800, 'saha', 'Hakem hizmeti'); adjSat(s, 3); return 20; } },
    { label: 'Kendin düdük çal', hint: '1 saat · bedava ama riskli', apply: (s) => { if (chance(s, 0.6)) { adjSat(s, 4); log(s, 'Düdüğün sesi sahayı susturdu. Maç tatlı bitti.', 'good'); } else { adjSat(s, -4); log(s, '"Hakem satılmış!" Kaptanlar sana küstü.', 'warn'); } return 60; } },
    { label: '"Kendi aranızda halledin"', apply: (s) => { adjSat(s, -1); } },
  ]),
  R('kadin_takimi', 'saha', 11, 16, 14, 'Kadın futbol takımı', () => 'Mahallenin kadın futbol takımı haftada iki gün sabah saati istiyor. Sabahlar zaten boş.', (s) => [
    { label: 'Tabii, indirimli ver', hint: 'Güven artar · sabahlar dolar', apply: (s) => { addCash(s, 1500, 'saha', 'Kadın takımı sabah saatleri'); adjTrust(s, 2); log(s, 'Sabah saatleri doldu; takım ilk maçını kazandı.', 'good'); } },
    { label: 'Tam fiyat', apply: (s) => { addCash(s, 2500, 'saha', 'Kadın takımı sabah saatleri'); } },
  ], { minDay: 3 }),
  R('youtube_cekim', 'saha', 12, 17, 15, 'YouTuber çekim istiyor', () => 'Takipçisi bol bir futbol YouTuber\'ı sahada "1 vs 1 meydan okuma" videosu çekmek istiyor.', (s) => [
    { label: 'Bedava ver, reklam olsun', hint: '%60 video tutar, saha dolar', apply: (s) => { if (chance(s, 0.6)) { adjSat(s, 5); s.pitch.kantinBoostDays = Math.max(s.pitch.kantinBoostDays, 2); log(s, 'Video tuttu! "Bu saha nerede?" yorumları yağıyor.', 'good'); } else log(s, 'Video pek izlenmedi.', 'info'); } },
    { label: 'Saat ücreti iste (2.500 ₺)', apply: (s) => { addCash(s, 2500, 'saha', 'Video çekimi'); } },
  ], { minDay: 5 }),
  R('kedi_yavrulari', 'saha', 9, 14, 20, 'Kale arkasında kedi yavruları', () => 'Kale filesinin arkasında dört kedi yavrusu miyavlıyor. Anneleri ortada yok.', (s) => [
    { label: 'Kantinin arkasına kutu yap, süt ver', hint: 'Huzur ve memnuniyet artar', apply: (s) => { adjSat(s, 2); if (s.life) s.life.huzur = Math.min(100, s.life.huzur + 3); log(s, 'Yavrular sahanın maskotu oldu. Adlarını takımlar koydu.', 'good'); } },
    { label: 'Belediyeyi ara', apply: () => {} },
  ]),

  // ─────────── galeri ───────────
  R('plaka_hatasi', 'galeri', 10, 16, 12, 'Noterde aksilik', () => 'Noter, son satışın evrakında plaka numarasının bir hanesini yanlış yazmış. Düzeltme için yeniden gitmek lazım.', (s) => [
    { label: 'Hemen git (2 saat)', apply: () => 120 },
    { label: 'Takipçiye ver (1.000 ₺)', disabled: need(s, 1000), apply: (s) => { spend(s, 1000, 'Noter takipçisi', 'arac'); } },
  ], { minDay: 4 }),
  R('ilan_sitesi', 'galeri', 10, 15, 10, 'İlan sitesi vitrin teklifi', () => 'İlan sitesinden aradılar: "Araçlarınızı bir hafta vitrine çıkaralım, ilk sayfada görünsün."', (s) => [
    { label: 'Vitrin al (5.000 ₺)', hint: 'Bir hafta alıcı daha sık', disabled: need(s, 5000), apply: (s) => { spend(s, 5000, 'İlan vitrini', 'arac'); if (s.rhythm) s.rhythm.boostUntil = Math.max(s.rhythm.boostUntil ?? 0, s.day + 6); } },
    { label: 'Gerek yok', apply: () => {} },
  ], { can: (s) => !!listed(s) }),
  R('test_surusu', 'galeri', 11, 17, 8, 'Test sürüşü', (s) => `Genç bir müşteri ${listed(s)?.title ?? 'araçla'} test sürüşüne çıkmak istiyor. Ehliyeti yeni, gözü kara.`, (s) => [
    { label: 'Yanına otur, birlikte çıkın', hint: '45 dk · %35 alıcı ciddileşir', apply: (s) => { if (chance(s, 0.35) && s.rhythm) { s.rhythm.buyerDay = s.day; log(s, 'Çocuk arabaya âşık oldu; babasını getirecek.', 'good'); } return 45; } },
    { label: 'Anahtarı ver gitsin', hint: '%15 kaporta çizilir', apply: (s) => { if (chance(s, 0.15)) { spend(s, 3000, 'Test sürüşü çiziği', 'arac'); log(s, 'Araba sağ aynasız döndü.', 'bad'); } } },
    { label: '"Ehliyet 2 yıldan yeniyse olmaz"', apply: () => {} },
  ], { can: (s) => !!listed(s) }),
  R('yikama_firsat', 'galeri', 9, 13, 9, 'Seyyar yıkamacı', () => 'Seyyar oto yıkamacı Hamza geldi: "Galerideki bütün arabaları pırıl pırıl yaparım, toplu fiyat."', (s) => [
    { label: 'Yıkat (1.500 ₺)', hint: 'Bugün alıcılar daha sık', disabled: need(s, 1500), apply: (s) => { spend(s, 1500, 'Toplu araç yıkama', 'arac'); if (s.rhythm) s.rhythm.buyerDay = s.day; } },
    { label: 'Hortumu kendin tut', hint: '1 saat', apply: (s) => { if (s.rhythm && chance(s, 0.5)) s.rhythm.buyerDay = s.day; return 60; } },
    { label: 'Yağmur yağar nasılsa', apply: () => {} },
  ], { can: (s) => s.gallery.vehicles.some((v) => v.status === 'stokta') }),
  R('eski_musteri_tavsiye', 'galeri', 11, 17, 12, 'Esnaf tavsiyesi', () => 'Berber Muzaffer, müşterisi bir öğretmenin araba aradığını söyledi: "Senin galeriyi tavsiye ettim, bugün uğrar."', (s) => [
    { label: 'Berbere teşekkür et, tıraş ol', hint: '300 ₺ · bugün alıcı daha sık', apply: (s) => { spend(s, 300, 'Berber'); if (s.rhythm) s.rhythm.buyerDay = s.day; if (s.life) s.life.huzur = Math.min(100, s.life.huzur + 2); return 30; } },
    { label: 'Sağ ol de', apply: (s) => { if (s.rhythm && chance(s, 0.5)) s.rhythm.buyerDay = s.day; } },
  ], { can: (s) => !!listed(s) }),
  R('sahte_alici', 'galeri', 12, 18, 14, 'Fazla iyi bir teklif', (s) => `Biri telefonda ${listed(s)?.title ?? 'aracı'} görmeden almak istiyor: "Parayı havale ederim, fazlasını da yollarım, farkı bana geri gönderirsin."`, (s) => [
    { label: 'Bu dolandırıcılık, kapat', hint: 'Güven artar', apply: (s) => { adjTrust(s, 1); log(s, 'Esnaf grubuna numarayı yazdın; üç kişi daha aynı aramayı almış.', 'good'); } },
    { label: 'Hesap numarası ver', hint: 'Riskli', apply: (s) => { spend(s, 4000, 'Sahte havale dolandırıcılığı', 'arac'); adjTrust(s, -2); log(s, 'Havale sahte çıktı; "fark" diye yolladığın 4.000 ₺ gitti.', 'bad'); } },
  ], { can: (s) => !!listed(s), minDay: 5 }),
  R('kiralik_arac', 'galeri', 10, 15, 12, 'Dizi setinden telefon', () => 'Mahallede dizi çekiliyor. Yapım şirketi bir hafta için eski model bir araç kiralamak istiyor.', (s) => [
    { label: 'Stoktakini kirala (+6.000 ₺)', hint: 'Bir hafta satılamaz değil, sadece setlerde görünür', apply: (s) => { addCash(s, 6000, 'arac', 'Dizi setine araç kirası'); adjTrust(s, 1); log(s, 'Araç dizide göründü; "o araba sizde mi?" diye soran oldu.', 'good'); } },
    { label: 'Riskli, olmaz', apply: () => {} },
  ], { can: (s) => s.gallery.vehicles.some((v) => v.status === 'stokta'), minDay: 4 }),

  // ─────────── kasa / genel ───────────
  R('elektrik_zammi', 'kasa', 9, 12, 15, 'Elektriğe zam', () => 'Sabah haberlerinde: elektriğe %15 zam. Projektörlerin faturası şimdiden kabarıyor.', (s) => [
    ...(s.pitch.led || s.pitch.facilities.isik.level >= 3 ? [] : [{ label: 'LED dönüşümü yap (8.000 ₺)', hint: 'Maç başı aydınlatma gideri kalıcı olarak %25 düşer', disabled: need(s, 8000), apply: (s: GameState) => { spend(s, 8000, 'LED dönüşümü', 'saha'); s.pitch.led = true; adjSat(s, 2); log(s, 'Saha bembeyaz aydınlandı; maç başı elektrik %25 azaldı.', 'good'); } }]),
    { label: 'Maç fiyatlarına yansıt', hint: 'Memnuniyet düşer', apply: (s) => { adjSat(s, -3); } },
    { label: 'Kendin karşıla', apply: (s) => { spend(s, 1500, 'Elektrik zammı farkı', 'saha'); } },
  ], { minDay: 6 }),
  R('vergi_denetimi', 'kasa', 10, 15, 20, 'Vergi memuru', () => 'Vergi dairesinden bir memur geldi, son ayın faturalarını görmek istiyor.', (s) => [
    { label: 'Defterleri aç (1 saat)', hint: 'Faturasız iş yaptıysan ceza', apply: (s) => { if (flag(s, 'faturasiz')) { spend(s, 7000, 'Vergi cezası'); log(s, 'Faturasız çay satışı ortaya çıktı: ceza.', 'bad'); } else { adjTrust(s, 2); log(s, 'Defterler tertemiz. Memur "Böyle esnaf az" dedi.', 'good'); } return 60; } },
    { label: 'Mali müşavire yönlendir (2.000 ₺)', disabled: need(s, 2000), apply: (s) => { spend(s, 2000, 'Mali müşavir'); } },
  ], { minDay: 8 }),
  R('esnaf_dernegi', 'genel', 18, 21, 15, 'Esnaf derneği toplantısı', () => 'Esnaf derneği akşam toplanıyor: çarşının otopark sorunu konuşulacak. Gidersen sesin duyulur.', (s) => [
    { label: 'Git, konuş (2 saat)', hint: 'Güven artar', apply: (s) => { adjTrust(s, 3); return 120; } },
    { label: 'Aidatı yolla, gitme (500 ₺)', apply: (s) => { spend(s, 500, 'Dernek aidatı'); adjTrust(s, 1); } },
    { label: 'Boş ver', apply: (s) => { adjTrust(s, -1); } },
  ], { minDay: 3 }),
  R('su_kesintisi', 'saha', 10, 16, 12, 'Su kesintisi', () => 'İSKİ duyurdu: bu akşam mahallede su kesik. Soyunma odasında duş olmayacak.', (s) => [
    { label: 'Tanker su getirt (2.000 ₺)', disabled: need(s, 2000), apply: (s) => { spend(s, 2000, 'Tanker su', 'saha'); adjSat(s, 2); } },
    { label: 'Takımlara önceden haber ver, %10 indirim', apply: (s) => { spend(s, 1000, 'Su kesintisi indirimi', 'saha'); } },
    { label: 'Bir şey olmaz', apply: (s) => { adjSat(s, -4); log(s, 'Terli takımlar söylenerek gitti.', 'warn'); } },
  ]),
  R('yagmur_firtina', 'saha', 14, 17, 10, 'Fırtına uyarısı', () => 'Meteoroloji akşam için turuncu uyarı verdi. Rüzgâr file direklerini zorlayabilir.', (s) => [
    { label: 'Direkleri sağlamlaştır (1.500 ₺)', disabled: need(s, 1500), apply: (s) => { spend(s, 1500, 'Fırtına önlemi', 'saha'); log(s, 'Fırtına geldi geçti, saha sapasağlam.', 'good'); } },
    { label: 'Şansa bırak', hint: '%35 file yırtılır', apply: (s) => { if (chance(s, 0.35)) { spend(s, 5000, 'Fırtına hasarı: file', 'saha'); log(s, 'Fırtına fileyi yırttı.', 'bad'); } } },
  ], { minDay: 2 }),
  R('kayip_kopek', 'genel', 9, 17, 18, 'Kayıp köpek', () => 'Galerinin önünde tasmalı, korkmuş bir köpek. Tasmada bir telefon numarası var.', (s) => [
    { label: 'Ara, sahibine teslim et', hint: '30 dk · huzur artar', apply: (s) => { if (s.life) s.life.huzur = Math.min(100, s.life.huzur + 4); adjTrust(s, 1); if (chance(s, 0.3)) { addCash(s, 2000, 'yan_gelir', 'Köpek sahibinden teşekkür'); } log(s, 'Sahibi gözyaşları içinde geldi. "Bir ihtiyacın olursa ben buradayım."', 'good'); return 30; } },
    { label: 'Su ver, yoluna gitsin', apply: () => {} },
  ]),
  R('mahalle_dugunu', 'genel', 17, 19, 14, 'Sokak düğünü', () => 'Sokakta düğün var; davulcular galerinin önünde. Çalgıcılar bahşiş bekliyor, misafirler arabalara yaslanmış.', (s) => [
    { label: 'Bahşiş ver, halaya gir', hint: '500 ₺ · huzur ve güven', apply: (s) => { spend(s, 500, 'Davulcu bahşişi'); adjTrust(s, 1); if (s.life) s.life.huzur = Math.min(100, s.life.huzur + 4); return 30; } },
    { label: 'Arabaları korumaya al', hint: 'Kenara çek, 30 dk', apply: () => 30 },
    { label: 'Ses etme', hint: '%25 çizik', apply: (s) => { if (chance(s, 0.25)) { spend(s, 2500, 'Düğün çiziği', 'arac'); log(s, 'Birinin kemeri arabanın kapısını çizmiş.', 'warn'); } } },
  ], { minDay: 3 }),
  R('bankaci_ziyaret', 'kasa', 10, 15, 16, 'Banka temsilcisi', () => 'Bankadan genç bir temsilci: "Esnaf kartı açalım, POS cihazı verelim; müşteriniz kartla ödesin."', (s) => [
    { label: 'POS al (aylık 600 ₺)', hint: 'Satışlar biraz kolaylaşır', apply: (s) => { spend(s, 600, 'POS cihazı'); setFlag(s, 'pos'); adjSat(s, 2); log(s, 'Kantinde kartla ödeme başladı; gençler bayıldı.', 'good'); } },
    { label: '"Nakit iyidir"', apply: () => {} },
  ], { minDay: 4 }),
  R('kuzen_is', 'genel', 11, 17, 18, 'Kuzenin iş istiyor', () => 'Teyzenin oğlu Serkan askerden döndü, iş arıyor. Teyzen telefonda: "Bir el at evladım, akraba akrabanın..."', (s) => [
    { label: 'Bir hafta yanında çalıştır', hint: 'Günlük 400 ₺ · %50 iş bilir', apply: (s) => { spend(s, 2800, 'Serkan\'ın haftalığı'); if (chance(s, 0.5)) { adjSat(s, 4); log(s, 'Serkan çalışkan çıktı; saha pırıl pırıl.', 'good'); } else log(s, 'Serkan gün boyu telefonla oynadı.', 'warn'); } },
    { label: 'Tanıdık bir yere yerleştir', hint: '1 saat telefon', apply: (s) => { if (s.life) s.life.huzur = Math.min(100, s.life.huzur + 2); return 60; } },
    { label: '"Şu an olmaz teyze"', apply: (s) => { if (s.life) s.life.huzur = Math.max(0, s.life.huzur - 3); } },
  ], { minDay: 5 }),
  R('hayir_kermesi', 'genel', 10, 16, 18, 'Okul kermesi', () => 'Mahalledeki ilkokul kermes düzenliyor; esnaftan bağış topluyorlar. Müdür hanım bizzat geldi.', (s) => [
    { label: '2.000 ₺ bağış', hint: 'Güven artar', disabled: need(s, 2000), apply: (s) => { spend(s, 2000, 'Okul kermesi bağışı'); adjTrust(s, 3); } },
    { label: 'Sahayı bir gün bedava ver', hint: 'Saha geliri kaybı, güven artar', apply: (s) => { adjTrust(s, 2); adjSat(s, -1); } },
    { label: 'Nazikçe reddet', apply: () => {} },
  ]),
  R('kaza_onunde', 'genel', 9, 18, 16, 'Galerinin önünde kaza', () => 'Galerinin önünde iki araç çarpıştı; sürücüler tartışıyor. Biri sana dönüp "Sen gördün, şahitlik et" diyor.', (s) => [
    { label: 'Gördüğünü anlat (1 saat)', hint: 'Güven artar', apply: (s) => { adjTrust(s, 2); if (chance(s, 0.4)) log(s, 'Haklı çıkan sürücü aracını senin galeriye satmaya getireceğini söyledi.', 'good'); return 60; } },
    { label: 'Karışmam', apply: () => {} },
  ]),
  R('kantin_menusu', 'saha', 12, 17, 12, 'Kantine yeni menü', () => 'Kantinci Gülten Abla: "Tost tostu bıktırdı. Gözleme ve kumpir koyalım, gençler çok sever."', (s) => [
    { label: 'Ekipman al (6.000 ₺)', hint: 'Bir hafta kantin dolu', disabled: need(s, 6000), apply: (s) => { spend(s, 6000, 'Kantin ekipmanı', 'kantin'); s.pitch.kantinBoostDays = Math.max(s.pitch.kantinBoostDays, 6); log(s, 'Gözlemenin kokusu sokağa taştı.', 'good'); } },
    { label: 'Sadece gözleme dene (2.000 ₺)', disabled: need(s, 2000), apply: (s) => { spend(s, 2000, 'Gözleme sacı', 'kantin'); s.pitch.kantinBoostDays = Math.max(s.pitch.kantinBoostDays, 2); } },
    { label: 'Tost güzel', apply: () => {} },
  ], { minDay: 4 }),
  R('lise_mezun', 'saha', 12, 17, 20, 'Mezuniyet maçı', () => 'Lise son sınıflar mezuniyet için öğretmenler-öğrenciler maçı yapmak istiyor, sahayı bir akşam kapatacaklar.', (s) => [
    { label: 'Organizasyon yap (+5.000 ₺)', hint: '2 saat hazırlık', apply: (s) => { addCash(s, 5000, 'saha', 'Mezuniyet maçı organizasyonu'); adjSat(s, 3); return 120; } },
    { label: 'Normal saat ücreti', apply: (s) => { addCash(s, 2500, 'saha', 'Mezuniyet maçı'); } },
  ], { minDay: 8 }),
  R('ucuz_lastik', 'galeri', 10, 16, 12, 'Lastikçinin kampanyası', () => 'Lastikçi Rıza\'nın deposunda kış lastiği kampanyası: "Stoktaki arabalara takarsan ilan değeri artar."', (s) => [
    { label: 'Takla (4.000 ₺)', hint: 'Stoktaki araçların değeri biraz artar', disabled: need(s, 4000), apply: (s) => { spend(s, 4000, 'Kış lastiği', 'arac'); for (const v of s.gallery.vehicles) if (v.status === 'stokta') v.marketValue = Math.round(v.marketValue * 1.015); } },
    { label: 'Gerek yok', apply: () => {} },
  ], { can: (s) => s.gallery.vehicles.filter((v) => v.status === 'stokta').length >= 2, minDay: 5 }),
  R('gece_bekci', 'genel', 20, 23, 14, 'Bekçi uyarısı', () => 'Mahalle bekçisi: "Son günlerde sanayide teyp hırsızlığı var. Galerinin önünü aydınlat, kamera tak."', (s) => [
    { label: 'Kamera tak (5.000 ₺)', disabled: need(s, 5000), apply: (s) => { spend(s, 5000, 'Güvenlik kamerası', 'arac'); setFlag(s, 'kamera'); log(s, 'Kameralar takıldı; huzurla uyuyorsun.', 'good'); if (s.life) s.life.huzur = Math.min(100, s.life.huzur + 2); } },
    { label: 'Bekçiye bahşiş, gözü üstünde olsun', hint: '300 ₺', apply: (s) => { spend(s, 300, 'Bekçiye bahşiş'); } },
    { label: 'Bize bir şey olmaz', hint: '%20 hırsızlık', apply: (s) => { if (chance(s, 0.2)) { spend(s, 3500, 'Hırsızlık: teyp ve ayna', 'arac'); log(s, 'Sabah bir aracın teybi sökülmüş.', 'bad'); } } },
  ], { minDay: 4 }),
  R('sosyal_paylasim', 'saha', 12, 18, 4, 'Paylaşım hazır', (s) => `${onDuty(s, 'sosyal')?.name ?? 'Sosyal medyacı'}: "Abi dünkü maçtan video kestim, mahalle grubuna ve hesaba atacağım. Nasıl gidelim?"`, (s) => {
    const sk = (onDuty(s, 'sosyal')?.skill ?? 50) / 100;
    return [
      { label: 'Gol anları, coşkulu müzik', hint: `tutma şansı ~%${Math.round((0.35 + sk * 0.4) * 100)}`, apply: (s) => {
        if (chance(s, 0.35 + sk * 0.4)) { adjSat(s, 3); adjTrust(s, 2); log(s, `Paylaşım tuttu! ${randInt(s, 8, 40)} bin izlenme; "bu saha nerede?" diye soran çok.`, 'good'); }
        else log(s, `Paylaşım tutmadı: ${randInt(s, 200, 900)} izlenme, iki beğeni biri teyzenden.`, 'info');
      } },
      { label: 'Reklamla öne çıkar (1.500 ₺)', disabled: need(s, 1500), hint: 'tutma şansı yüksek', apply: (s) => {
        spend(s, 1500, 'Sosyal medya reklamı', 'saha');
        if (chance(s, 0.6 + sk * 0.3)) { adjSat(s, 4); adjTrust(s, 3); log(s, 'Reklamlı paylaşım tuttu: semtin dışından bile arayan oldu.', 'good'); }
        else { adjSat(s, 1); log(s, 'Reklam parası gitti, ilgi orta karar kaldı.', 'info'); }
      } },
      { label: 'Komik bir an paylaş (kalecinin kaçırdığı)', hint: 'ya patlar ya ters teper', apply: (s) => {
        if (chance(s, 0.5)) { adjSat(s, 5); adjTrust(s, 1); log(s, 'Video patladı! Kaleci bile güldü, saha mahallede dillerde.', 'good'); }
        else { adjSat(s, -3); log(s, 'Kaleci küstü, takımı "bizi rezil ettiniz" diye söylendi.', 'bad'); }
      } },
    ];
  }, { minDay: 5, can: (s) => !!onDuty(s, 'sosyal') }),
  R('takim_kupasi', 'saha', 18, 21, 12, 'Kupa töreni', (s) => `Lig sezonunu bitiren ${pick(s, ['Sanayi Spor', 'Pazar Gücü', 'Garajlılar', 'Mahalle Yıldızları'])} sahada kupa töreni yapmak istiyor.`, (s) => [
    { label: 'Kantinde ikram hazırla', hint: '+3.000 ₺ · memnuniyet artar', apply: (s) => { addCash(s, 3000, 'kantin', 'Kupa töreni ikramı'); adjSat(s, 3); return 60; } },
    { label: 'Sadece sahayı ver', apply: (s) => { addCash(s, 1000, 'saha', 'Kupa töreni'); } },
  ], { minDay: 7 }),
  R('kuyumcu_firsat', 'kasa', 10, 17, 14, 'Kuyumcunun eski altını', () => 'Kuyumcu Hikmet: "Elimde bir müşterinin bozdurduğu çeyrekler var, piyasanın biraz altında veririm."', (s) => [
    { label: 'Al (10.000 ₺)', hint: '%65 değerinden ucuz, %35 sahte çıkar', disabled: need(s, 10000), apply: (s) => { spend(s, 10000, 'Kuyumcudan çeyrekler', 'yan_gelir'); if (chance(s, 0.65)) { addCash(s, 12500, 'yan_gelir', 'Çeyrekler piyasadan bozduruldu'); log(s, 'Çeyrekler sağlam çıktı, üstüne kâr.', 'good'); } else { addCash(s, 4000, 'yan_gelir', 'Sahte çeyrekler hurda'); log(s, 'İkisi sahte çıktı. Hikmet "Ben de bilmiyordum" diyor.', 'bad'); } } },
    { label: 'Kuyumcudan altın alınmaz, bozdurulur', apply: () => {} },
  ], { minDay: 6, weight: 0.8 }),
  R('rakip_saha', 'saha', 11, 16, 30, 'Yeni halı saha', () => 'İki sokak öteye kapalı, ısıtmalı yeni bir halı saha açıldı. Takımlarından ikisi oraya kaydı bile.', (s) => [
    { label: 'Sadakat kartı: 10 maça 1 bedava', hint: 'Memnuniyet artar, gelir biraz düşer', apply: (s) => { adjSat(s, 5); spend(s, 1500, 'Sadakat kampanyası', 'saha'); } },
    { label: 'Zemini elden geçir (3.500 ₺)', hint: 'Zemin bakımı · memnuniyet artar', disabled: need(s, 3500), apply: (s) => { spend(s, 3500, 'Rakibe karşı zemin bakımı', 'bakim'); s.pitch.facilities.zemin.condition = Math.min(100, s.pitch.facilities.zemin.condition + 25); adjSat(s, 3); log(s, 'Zemin yenilendi; takımlar "burası daha iyi" dedi.', 'good'); return 90; } },
    { label: 'Kalite kendini gösterir', apply: (s) => { adjSat(s, -2); } },
  ], { minDay: 10, weight: 0.8 }),
];
