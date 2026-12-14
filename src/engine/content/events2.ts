import type { EventDef } from '../events';
import { callReferee } from '../systems/mini';
import { hourLabel, money, round } from '../format';
import { addCash, adjSat, adjTrust, clamp, log, uid, weekday } from '../helpers';
import { adjMood, onDuty } from '../systems/staff';
import { chance, pick, randInt, randRange } from '../rng';
import type { GameState } from '../types';
import { addNote } from '../systems/finance';
import { carVisibleValue } from '../systems/gallery';
import { randomTeam } from '../systems/pitch';
import { WEEKDAYS } from '../constants';

const H = (h: number) => h * 60;
const live = (s: GameState) => s.pitch.slots.find((x) => x.status === 'oynaniyor');
const fac = (s: GameState) => s.pitch.facilities;

/** İkinci dalga olay kartları: saha ağırlıklı, her seçimin görünür bir sonucu var */
export const MORE_EVENTS: EventDef[] = [
  // ───────────── HALI SAHA ─────────────
  {
    id: 'sabit_takim_teklifi',
    tag: 'saha',
    icon: '🤝',
    random: {
      weight: 3, from: H(11), to: H(18), cooldown: 6, minDay: 2,
      can: (s) => s.pitch.teams.filter((t) => t.active && t.regular).length < 9,
      prepare: (s) => {
        // sadakati yüksek, henüz sabit olmayan bir mahalle takımı
        const cands = s.pitch.teams.filter((t) => t.active && !t.regular && t.satisfaction >= 55 && (t.played ?? 0) >= 2);
        if (!cands.length) return null;
        const tm = pick(s, cands);
        const wd = randInt(s, 0, 6);
        const taken = new Set(s.pitch.teams.filter((t) => t.active && t.regular && t.weekday === wd).map((t) => t.hour));
        const free = [20, 21, 22, 19].filter((h) => !taken.has(h));
        if (!free.length) return null;
        return { id: tm.id, name: tm.name, captain: tm.captain, reliability: tm.reliability, wd, hour: free[0] };
      },
    },
    title: () => 'Sabit takım olmak istiyorlar',
    text: (c) => `${c.captain} (${c.name}): "Abi her ${WEEKDAYS[c.wd]} ${hourLabel(c.hour)} bizim olsun. Düzenli geliriz ama esnaf indirimi yaparsın artık."`,
    choices: (c, s) => {
      const add = (s: GameState, price: number, rel: number) => {
        const tm = s.pitch.teams.find((t) => t.id === c.id);
        if (tm) Object.assign(tm, { regular: true, weekday: c.wd, hour: c.hour, price, reliability: rel, satisfaction: Math.max(tm.satisfaction, 60) });
        else s.pitch.teams.push({ id: uid(s, 't'), name: c.name, captain: c.captain, regular: true, weekday: c.wd, hour: c.hour, price, reliability: rel, satisfaction: 60, active: true });
        log(s, `${c.name} artık her ${WEEKDAYS[c.wd]} ${hourLabel(c.hour)} sabit (${money(price)}).`, 'good');
      };
      const p = s.pitch.basePrice;
      return [
        { label: `Anlaştık, %10 indirim (${money(round(p * 0.9, 100))})`, hint: 'Her hafta garanti gelir, daha az iptal.', apply: (s) => add(s, round(p * 0.9, 100), Math.min(0.95, c.reliability + 0.1)) },
        {
          label: `İndirim yok, ${money(p)}`,
          apply: (s) => {
            if (chance(s, 0.55)) add(s, p, c.reliability);
            else log(s, `${c.captain}: "O zaman biz de bakarız abi." Başka sahaya gittiler.`, 'warn');
          },
        },
        { label: '"Akşamlar dolu abi"', apply: (s) => log(s, `${c.name} kibarca reddedildi.`, 'info') },
      ];
    },
  },
  {
    id: 'sahada_kavga',
    tag: 'saha',
    icon: '🥊',
    random: { weight: 2, from: H(19) + 20, to: H(23) + 30, cooldown: 7, minDay: 2, can: (s) => !!live(s), prepare: (s) => ({ team: live(s)!.teamName, hour: live(s)!.hour }) },
    title: () => 'Sahada kavga çıktı!',
    text: (c) => `${c.team} maçında faul tartışması büyüdü, iki kişi yakalaşıyor. Tribündeki çay bardakları uçuşmaya başladı.`,
    choices: (_c, s) => [
      {
        label: 'Araya gir, ayır (20 dk)',
        hint: 'Ya esnafın saygısını kazanırsın ya bir tane yersin.',
        apply: (s) => {
          if (chance(s, 0.7)) { adjTrust(s, 2); adjSat(s, 1); log(s, 'Herkesi sakinleştirdin, maç tokalaşmayla bitti.', 'good'); }
          else { adjSat(s, -3); log(s, 'Ayırırken dirsek yedin, maç yarıda kaldı. Kimse memnun değil.', 'bad'); }
          return 20;
        },
      },
      {
        label: onDuty(s, 'sahaci') ? `${onDuty(s, 'sahaci')!.name} halletsin` : 'Sahacıyı çağır',
        disabled: onDuty(s, 'sahaci') ? null : 'Sahada sahacı yok',
        apply: (s) => {
          const x = onDuty(s, 'sahaci')!;
          adjMood(x, -6);
          if (chance(s, x.skill / 110)) log(s, `${x.name} iki tarafı da kenara çekti, olay büyümedi.`, 'good');
          else { fac(s).soyunma.condition = clamp(fac(s).soyunma.condition - 10, 0, 100); log(s, 'Kavga soyunma odasına taştı, bir kapı kırıldı.', 'bad'); }
        },
      },
      {
        label: 'Polisi ara',
        apply: (s) => { adjSat(s, -2); adjTrust(s, 1); log(s, 'Ekip geldi, tutanak tutuldu. Takımlar "şikâyetçi sahaya gitmeyiz" diye homurdandı.', 'warn'); },
      },
      {
        label: 'Düdüğü al, maçı sen yönet',
        hint: 'Mini oyun: altı pozisyon, hızlı karar. Doğru kararlar memnuniyet ve güven getirir.',
        apply: (s) => { callReferee(s); log(s, 'Düdüğü aldın, iki takımı orta sahada topladın: "Bundan sonrası benden sorulur!"', 'info'); },
      },
    ],
  },
  {
    id: 'top_cama',
    tag: 'saha',
    icon: '🪟',
    random: { weight: 2, from: H(19), to: H(23), cooldown: 8, can: (s) => !!live(s) },
    title: () => 'Top komşunun camına',
    text: () => 'Tel örgünün üstünden aşan top, karşı apartmanın birinci katındaki camı tuzla buz etti. Ev sahibi balkonda bağırıyor.',
    choices: () => [
      { label: 'Camı yaptır (2.400 ₺)', apply: (s) => { addCash(s, -2400, 'diger', 'Komşunun camı'); adjTrust(s, 2); log(s, 'Camcı yarın geliyor. Komşu "eksik olma" dedi.', 'good'); } },
      {
        label: 'Takıma ödet',
        hint: 'Takım bozulabilir.',
        apply: (s) => {
          if (chance(s, 0.6)) log(s, 'Kaptan söylene söylene camın parasını verdi.', 'good');
          else { adjSat(s, -3); addCash(s, -2400, 'diger', 'Komşunun camı'); log(s, 'Takım "top senin sahandan çıktı" deyip ödemedi; cam yine sana kaldı.', 'bad'); }
        },
      },
      { label: 'Duymamış ol', apply: (s) => { adjTrust(s, -3); log(s, 'Komşu muhtara şikâyet etti. Mahallede adın çıktı.', 'bad'); } },
    ],
  },
  {
    id: 'dogum_gunu',
    tag: 'saha',
    icon: '🎂',
    random: { weight: 2, from: H(9), to: H(13), cooldown: 6, can: (s) => [5, 6].includes(weekday(s.day)) || chance(s, 0.3) },
    title: () => 'Çocuk doğum günü',
    text: () => 'Bir anne aradı: "Oğlumun doğum günü, 15:00\'te iki saat sahayı tutalım. 12 çocuk, pasta getiririz. Kantinden içecek alırız."',
    choices: () => [
      {
        label: 'Tamam (3.000 ₺)',
        hint: 'Gündüz boş saha para kazanır; zemin biraz yıpranır.',
        apply: (s) => { addCash(s, 3000, 'saha', 'Doğum günü kirası'); addCash(s, 600, 'kantin', 'Doğum günü içecekleri'); fac(s).zemin.condition = clamp(fac(s).zemin.condition - 3, 0, 100); log(s, 'Çocuklar kan ter içinde kaldı, anneler memnun.', 'good'); },
      },
      {
        label: 'Organizasyonlu paket (5.000 ₺, 60 dk)',
        hint: 'Süsleme, hakem, madalya. Senin vaktini alır.',
        apply: (s) => { addCash(s, 5000, 'saha', 'Doğum günü paketi'); addCash(s, 600, 'kantin', 'Doğum günü içecekleri'); adjSat(s, 3); fac(s).zemin.condition = clamp(fac(s).zemin.condition - 3, 0, 100); log(s, 'Madalyalı doğum günü mahallede konuşuldu.', 'good'); return 60; },
      },
      { label: 'Çocuk işine girmem', apply: (s) => log(s, 'Anne başka yer buldu.', 'info') },
    ],
  },
  {
    id: 'projektor_patladi',
    tag: 'saha',
    icon: '💡',
    random: { weight: 3, from: H(19), to: H(23), cooldown: 6, can: (s) => !!live(s) && fac(s).isik.condition < 70 },
    title: () => 'Projektör patladı',
    text: (_c, s) => `Maçın ortasında bir projektör "pat" diye söndü. Sahanın yarısı loş. ${live(s)?.teamName ?? 'Takım'} ellerini açmış bakıyor.`,
    choices: () => [
      { label: 'Elektrikçiyi çağır (2.200 ₺)', apply: (s) => { addCash(s, -2200, 'bakim', 'Acil projektör'); fac(s).isik.condition = clamp(fac(s).isik.condition + 15, 0, 100); log(s, 'Elektrikçi 20 dakikada geldi, ışıklar yandı.', 'good'); } },
      { label: 'Yarım ışıkla devam, 300 ₺ indirim', apply: (s) => { addCash(s, -300, 'saha', 'Işık indirimi'); adjSat(s, -2); log(s, 'Loşta oynadılar, söylendiler ama kalmadılar.', 'warn'); } },
      { label: 'Böyle oynansın', apply: (s) => { adjSat(s, -5); log(s, '"Bu sahaya bir daha gelmeyiz" lafı duyuldu.', 'bad'); } },
    ],
  },
  {
    id: 'hakem_istegi',
    tag: 'saha',
    icon: '🟨',
    random: { weight: 1, from: H(14), to: H(18), cooldown: 5, can: (s) => s.pitch.slots.some((x) => x.status === 'rezerve'), prepare: (s) => { const sl = pick(s, s.pitch.slots.filter((x) => x.status === 'rezerve')); return { team: sl.teamName, hour: sl.hour }; } },
    title: () => 'Hakem istiyorlar',
    text: (c) => `${c.team}: "Abi ${hourLabel(c.hour)} maçı derbi, kavga çıkmasın. Bir hakem bulsana, parasını veririz."`,
    choices: (_c, s) => [
      { label: 'Tanıdık hakem (+500 ₺ kâr, 15 dk)', apply: (s) => { addCash(s, 500, 'saha', 'Hakem aracılığı'); adjSat(s, 1); log(s, 'Emekli hakem Selahattin Abi düdüğünü aldı geliyor.', 'good'); return 15; } },
      {
        label: `${onDuty(s, 'sahaci')?.name ?? 'Sahacı'} düdük çalsın (+1.200 ₺)`,
        disabled: onDuty(s, 'sahaci') ? null : 'Sahacı yok',
        hint: 'Sahacı yorulur, morali düşer.',
        apply: (s) => { addCash(s, 1200, 'saha', 'Hakem ücreti'); adjMood(onDuty(s, 'sahaci')!, -8); log(s, `${onDuty(s, 'sahaci')?.name ?? 'Sahacı'} bir saat düdük öttürdü, sesi kısıldı.`, 'info'); },
      },
      { label: '"Kendi aranızda halledin"', apply: (s) => log(s, 'Hakemsiz oynayacaklar. Allah sonunu hayır etsin.', 'info') },
    ],
  },
  {
    id: 'zemin_sikayeti',
    tag: 'saha',
    icon: '🦶',
    random: {
      weight: 3, from: H(19), to: H(23), cooldown: 5,
      can: (s) => fac(s).zemin.condition < 50 && s.pitch.teams.some((t) => t.active && t.regular),
      prepare: (s) => { const t = pick(s, s.pitch.teams.filter((x) => x.active && x.regular)); return { id: t.id, name: t.name, captain: t.captain }; },
    },
    title: () => 'Sabit takım dertli',
    text: (c) => `${c.captain} (${c.name}): "Abi halı yerinden kalkıyor, granül kalmamış. Bizim çocuklar dizini burktu. Böyle giderse başka sahaya bakacağız."`,
    choices: (c) => {
      const team = (s: GameState) => s.pitch.teams.find((t) => t.id === c.id);
      return [
        { label: 'Söz, bu hafta bakım', hint: 'Zemin bakımını yapmazsan daha kötü olur.', apply: (s) => { const t = team(s); if (t) t.satisfaction = clamp(t.satisfaction + 8, 0, 100); log(s, `${c.name} şimdilik sakinleşti. Bakımı unutma.`, 'warn'); } },
        { label: 'Bu ayki maçlara 200 ₺ indirim', apply: (s) => { const t = team(s); if (t) { t.price = Math.max(1500, t.price - 200); t.satisfaction = clamp(t.satisfaction + 15, 0, 100); } log(s, `${c.name} indirimle ikna oldu.`, 'good'); } },
        { label: '"Herkes aynı sahada oynuyor"', apply: (s) => { const t = team(s); if (t) t.satisfaction = clamp(t.satisfaction - 18, 0, 100); log(s, `${c.captain} trip attı. Takım gidebilir.`, 'bad'); } },
      ];
    },
  },
  {
    id: 'sosyal_medya',
    tag: 'saha',
    icon: '📱',
    random: { weight: 1, from: H(11), to: H(17), cooldown: 12, minDay: 4 },
    title: () => 'Futbol fenomeni geliyor',
    text: () => 'Takipçisi bol bir futbol hesabı "mahalle sahaları" serisi çekiyor. Bugün 17:00\'de sahanda bir saat çekim yapmak istiyorlar.',
    choices: (_c, s) => [
      {
        label: 'Bedava, gelsinler',
        hint: 'Saha temiz değilse ters tepebilir.',
        apply: (s) => {
          const q = (fac(s).zemin.condition + fac(s).soyunma.condition) / 2;
          if (q >= 50) { adjSat(s, 7); adjTrust(s, 2); log(s, 'Video patladı! Telefon susmuyor, herkes "o saha" diyor.', 'good'); }
          else { adjSat(s, -4); log(s, 'Videoda yırtık file ve çamurlu soyunma odası göründü. Yorumlar acımasız.', 'bad'); }
        },
      },
      { label: 'Çekim ücreti 2.500 ₺', apply: (s) => { if (chance(s, 0.4)) { addCash(s, 2500, 'yan_gelir', 'Çekim ücreti'); adjSat(s, 3); log(s, 'Ücreti verdiler, çektiler.', 'good'); } else log(s, '"Biz reklam yapıyoruz abi" deyip başka sahaya gittiler.', 'warn'); } },
      { label: 'Uğraşamam', apply: (s) => log(s, 'Çekim karşı mahallede yapıldı.', 'info') },
    ],
  },
  {
    id: 'kayip_esya',
    tag: 'saha',
    icon: '⌚',
    random: { weight: 1, from: H(9), to: H(12), cooldown: 10, minDay: 2 },
    title: () => 'Soyunma odasında saat',
    text: () => 'Sabah temizlikte soyunma odasında pahalı görünen bir kol saati buldun. Dün akşamki takımlardan birinin olmalı.',
    choices: () => [
      { label: 'Kaptanları tek tek ara (20 dk)', apply: (s) => { adjTrust(s, 3); if (chance(s, 0.4)) { addCash(s, 1000, 'diger', 'Saat sahibinden hediye'); log(s, 'Sahibi gözleri dolarak aldı, zorla 1.000 ₺ bıraktı.', 'good'); } else log(s, 'Sahibi bulundu, bol bol dua etti.', 'good'); return 20; } },
      { label: 'Kantine as, gelen alır', apply: (s) => log(s, 'Saat kantinde "kayıp eşya" kutusunda bekliyor.', 'info') },
    ],
  },
  {
    id: 'yerel_lig',
    tag: 'saha',
    icon: '🏅',
    random: { weight: 1, from: H(10), to: H(16), cooldown: 14, minDay: 6 },
    title: () => 'Mahalle ligi kuralım mı?',
    text: () => 'Muhtar uğradı: "Bu sahada 8 takımlı bir mahalle ligi yapalım. Kayıt parasını sen topla, şampiyona kupayı belediye verir."',
    choices: () => [
      {
        label: 'Kuralım (8 × 1.000 ₺ kayıt)',
        hint: 'Kayıt parası şimdi; takımlar her gün daha memnun gelir. Zemin yıpranır.',
        apply: (s) => { addCash(s, 8000, 'yan_gelir', 'Mahalle ligi kayıtları'); adjSat(s, 6); adjTrust(s, 3); fac(s).zemin.condition = clamp(fac(s).zemin.condition - 14, 0, 100); log(s, 'Mahalle ligi başladı! Fikstür kantinin duvarında.', 'good'); },
      },
      { label: 'Şimdi değil', apply: (s) => log(s, 'Muhtar "sen bilirsin" dedi.', 'info') },
    ],
  },

  // ───────────── GALERİ ─────────────
  {
    id: 'eski_sahip_ceza',
    tag: 'galeri',
    icon: '🧾',
    random: {
      weight: 2, from: H(10), to: H(17), cooldown: 7,
      can: (s) => s.gallery.vehicles.some((v) => v.status === 'stokta' && v.id !== 'c1'),
      prepare: (s) => { const v = pick(s, s.gallery.vehicles.filter((x) => x.status === 'stokta' && x.id !== 'c1')); return { id: v.id, title: v.title, fine: round(randRange(s, 1800, 4200), 50) }; },
    },
    title: () => 'Araca ceza çıktı',
    text: (c) => `${c.title} için eski sahibinden kalma ${money(c.fine)} trafik cezası çıktı. Ödenmeden satış devri yapılamıyor.`,
    choices: (c) => [
      { label: `Öde (${money(c.fine)})`, apply: (s) => { addCash(s, -c.fine, 'arac', `${c.title} eski ceza`); log(s, 'Ceza ödendi, devir önünde engel kalmadı.', 'info'); } },
      { label: 'Eski sahibini bul (45 dk)', apply: (s) => { if (chance(s, 0.55)) log(s, 'Eski sahibi mahcup oldu, cezayı kendisi yatırdı.', 'good'); else { addCash(s, -c.fine, 'arac', `${c.title} eski ceza`); log(s, 'Telefonu açmadı; ceza yine sana kaldı.', 'bad'); } return 45; } },
    ],
  },
  {
    id: 'galerici_ortaklik',
    tag: 'galeri',
    icon: '🫱',
    random: { weight: 1, from: H(10), to: H(16), cooldown: 10, minDay: 5, can: (s) => s.gallery.vehicles.some((v) => v.status === 'stokta' && !v.consign) },
    title: () => 'Galerici ortaklık teklifi',
    text: () => 'Yan sokaktaki Doğan Oto: "Senin stoktaki araçları benim vitrine de koyalım. Benim taraftan satılırsa %3 komisyon alırım, alıcı ikiye katlanır."',
    choices: () => [
      { label: 'Anlaştık', hint: 'Satışlar hızlanır, kârdan biraz gider.', apply: (s) => { for (const v of s.gallery.vehicles) if (v.status === 'stokta' && v.listPrice) v.listPrice = round(Math.min(v.listPrice, carVisibleValue(v) * 1.0), 1000); adjTrust(s, 1); log(s, 'Araçların Doğan Oto vitrininde de. Fiyatlar piyasa seviyesine çekildi.', 'good'); } },
      { label: 'Kendi malımı kendim satarım', apply: (s) => log(s, 'Doğan Oto omuz silkti.', 'info') },
    ],
  },

  // ───────────── KASA / GENEL ─────────────
  {
    id: 'banka_kredisi',
    tag: 'kasa',
    icon: '🏦',
    random: { weight: 1, from: H(10), to: H(16), cooldown: 12, minDay: 4, can: (s) => s.trust >= 45 },
    title: () => 'Bankadan esnaf kredisi',
    text: () => 'Şube müdürü aradı: "Esnaf destek paketimiz var. 50.000 ₺, 14 gün sonra 57.500 ₺ ödersin. Tefeciden iyidir."',
    choices: () => [
      { label: 'Gerek yok', apply: (s) => log(s, 'Müdür "kapımız açık" dedi.', 'info') },
      { label: 'Al (50.000 ₺ → 14 günde 57.500 ₺)', hint: 'Senet olarak yazılır, ödenmezse protesto.', apply: (s) => { addCash(s, 50000, 'borc_alim', 'Esnaf kredisi'); addNote(s, { direction: 'borc', amount: 57500, dueDay: s.day + 14, counterparty: 'Banka', reason: 'Esnaf kredisi' }); log(s, '50.000 ₺ hesaba geçti. 14 gün sonra 57.500 ₺.', 'warn'); } },
    ],
  },
  {
    id: 'vergi_denetimi',
    tag: 'genel',
    icon: '📑',
    random: { weight: 1, from: H(10), to: H(15), cooldown: 14, minDay: 6 },
    title: () => 'Vergi denetimi',
    text: () => 'Kapıda iki maliye memuru: "Son üç ayın fişlerini ve kasa defterini görelim."',
    choices: (_c, s) => [
      { label: 'Muhasebeciyi çağır (2.000 ₺)', apply: (s) => { addCash(s, -2000, 'diger', 'Muhasebeci'); log(s, 'Muhasebeci Saim Bey dosyaları dizdi, denetim temiz kapandı.', 'good'); } },
      {
        label: 'Kendin göster (60 dk)',
        apply: (s) => {
          if (chance(s, s.trust / 100)) log(s, 'Defterler düzgün çıktı, memurlar çay içip gitti.', 'good');
          else { addCash(s, -6000, 'ceza', 'Vergi cezası'); log(s, 'Kantin fişlerinde eksik çıktı: 6.000 ₺ ceza.', 'bad'); }
          return 60;
        },
      },
    ],
  },
  {
    id: 'cay_ocagi',
    tag: 'yan',
    icon: '🫖',
    random: { weight: 1, from: H(9), to: H(14), cooldown: 15, minDay: 3 },
    title: () => 'Çay ocağı teklifi',
    text: () => 'Sanayideki çaycı Remzi: "Galerinin önüne çay ocağı kurayım, kiramı sen al. Müşteri de çaysız kalmaz."',
    choices: () => [
      { label: 'Kur (günlük 300 ₺ kira, 10 gün peşin)', apply: (s) => { addCash(s, 3000, 'yan_gelir', 'Çay ocağı kirası'); adjSat(s, 1); log(s, 'Remzi semaveri yaktı. Müşteriler çay içerken araçlara bakıyor.', 'good'); } },
      { label: 'Önüm kapanmasın', apply: (s) => log(s, 'Remzi başka köşeye geçti.', 'info') },
    ],
  },
];

