import { money, round } from '../format';
import { addCash, adjTrust, clamp, log, queueEvent, uid } from '../helpers';
import { chance, gauss, pick, randInt, randRange } from '../rng';
import type { CarOffer, Defect, GameState, Staff, StaffRole, Vehicle } from '../types';
import { ek } from '../tr';

export const ROLE_LABEL: Record<StaffRole, string> = { sahaci: 'Sahacı', usta: 'Galeri ustası', bekci: 'Gece bekçisi', sosyal: 'Sosyal medya uzmanı', kantinci: 'Kantinci' };
export const ROLE_ICON: Record<StaffRole, string> = { sahaci: '🧹', usta: '🔧', bekci: '🔦', sosyal: '📱', kantinci: '☕' };
/** Ne işe yarar: aday kartında ve personel kartında */
export const ROLE_HINT: Record<StaffRole, string> = {
  sahaci: 'Sahayı ve kantini çevirir; yoksa tesisler hızlı yıpranır.',
  usta: 'Galerideki araçları atölyede ucuza tamir eder, kusurları önceden görür.',
  bekci: 'Gece hırsızlık ve kayıp eşya derdini bitirir, tesisler daha az yıpranır, galeri önü güvenli olur.',
  sosyal: 'Sahayı ve galeriyi paylaşır: saha talebi ve galeriye gelen alıcı artar, frikik videosu daha çok yayılır.',
  kantinci: 'Tezgâhı o çevirir: sen geçmediğin her maçta kantin kendiliğinden satar.',
};
/** Yeni roller 5. günden itibaren iş arar */
export const NEW_ROLE_DAY = 5;
/** Kantinci 2. günden itibaren iş arar */
export const KANTINCI_DAY = 2;
const NEW_ROLES: StaffRole[] = ['bekci', 'sosyal'];
export const TIP_COST = 500;
export const RAISE_STEP = 150;
export const PEEK_MINUTES = 60;
export const IN_HOUSE_PARTS = 0.5; // atölyede sadece parça parası

// ───────────── sorgular ─────────────
export const staffOf = (s: GameState, role: StaffRole) => s.staff.find((x) => x.role === role);
/** Bugün işte olan (gelmemiş ya da küs değil) */
export const onDuty = (s: GameState, role: StaffRole) => {
  const x = staffOf(s, role);
  return x && !x.absentToday ? x : undefined;
};
export const staffById = (s: GameState, id: string) => s.staff.find((x) => x.id === id);
export const payroll = (s: GameState) => s.staff.reduce((a, x) => a + x.wage, 0);
export const isTemperamental = (x: Staff) => x.temper >= 0.55;
export const adjMood = (x: Staff, d: number) => (x.mood = clamp(x.mood + d, 0, 100));

/** Sahacıya göre tesis yıpranma çarpanı: iyi sahacı sahayı korur, sahacısız saha hızlı çöker. */
export function wearFactor(s: GameState) {
  const x = onDuty(s, 'sahaci');
  if (!x) return 1.7;
  return 1.3 - x.skill * 0.006 + (x.mood < 30 ? 0.15 : 0);
}
/** Bekçi: gece yıpranmayı azaltır */
export function bekciWear(s: GameState) {
  const x = onDuty(s, 'bekci');
  return x ? 0.94 - x.skill * 0.0006 : 1;
}
/** Sosyal medya uzmanı: saha talebi ve galeri alıcısı çarpanı (~%4-%10) */
export function sosyalMul(s: GameState) {
  const x = onDuty(s, 'sosyal');
  return x ? 1 + 0.02 + x.skill * 0.0009 * (x.mood < 30 ? 0.5 : 1) : 1;
}
/** Bekçi galeri önünü güvenli tutar: alıcı biraz artar */
export const bekciBuyer = (s: GameState) => (onDuty(s, 'bekci') ? 1.04 : 1);

/** Kantinci bir maçta kaç sipariş yetiştirir: iyi bir el oyununun yarısı kadar */
export const kantinciServes = (x: Staff) => Math.round(5 + x.skill * 0.05 * (x.mood < 30 ? 0.7 : 1));

/** Kantin cirosu çarpanı */
export function kantinFactor(s: GameState) {
  const x = onDuty(s, 'sahaci');
  if (!x) return 0.3;
  return 0.75 + x.skill * 0.005;
}

// ───────────── aday üretimi ─────────────
const NAMES = ['Rıfat', 'Emir', 'Nuri', 'Hamdi', 'Sabri', 'Tuncay', 'Ali Rıza', 'Yasin', 'Kenan', 'Orhan', 'Bekir', 'Halil', 'Cihan', 'Mesut', 'Erol', 'Furkan'];
const BIO: Record<StaffRole, { hi: string[]; mid: string[]; lo: string[] }> = {
  usta: {
    hi: ['Sanayide 25 yıl. Motoru sesinden tanır, ama kimseden laf kaldırmaz.', 'Yetkili serviste şefmiş. "Benim işime karışılmaz."'],
    mid: ['Kaporta-boya bilir, motor işlerinde biraz yavaş.', 'Eli yatkın, dürüst, ama bazı işleri yarım bırakır.'],
    lo: ['Meslek lisesinden yeni mezun çırak. Hevesli, hata yapabilir.', 'Amcasının dükkanında çıraklık yapmış, öğrenmeye açık.'],
  },
  sahaci: {
    hi: ['Üç halı sahada çalışmış, takımların hepsini tanır.', 'Saha bakımında usta, müşteri ilişkisi iyi; huysuz biraz.'],
    mid: ['Çalışkan, ama rezervasyon defterini karıştırabiliyor.', 'Güler yüzlü, kantini iyi çevirir.'],
    lo: ['Ek iş arıyor, deneyimi yok ama ucuz.', 'Üniversite öğrencisi, akşamları çalışabilir.'],
  },
  bekci: {
    hi: ['Emekli polis. Mahallede her yüzü tanır, uykusu hafif.', 'Yirmi yıl fabrika bekçiliği yapmış; düdüğü hâlâ cebinde.'],
    mid: ['Gece vardiyasına alışık, köpeğiyle tur atar.', 'Sessiz sakin, ama arada termosla uyuklar.'],
    lo: ['Gece iş arayan genç; cesur ama tecrübesiz.', 'Askerden yeni dönmüş, ilk işi.'],
  },
  sosyal: {
    hi: ['Mahallenin en çok takip edilen hesabı onda. Biraz kaprisli.', 'Ajansta çalışmış; her videosu tutar ama pahalıya.'],
    mid: ['Telefonu elinden düşmez, maç özetlerini güzel keser.', 'Fotoğrafı iyi, yazıları biraz uzun.'],
    lo: ['Lise son sınıf, takipçisi az ama hevesli.', 'Kuzeninin kuaförünün hesabını yönetmiş.'],
  },
  kantinci: {
    hi: ['Stadyum büfesinde on yıl. Aynı anda üç sipariş hazırlar, ama işine karışılmasından hoşlanmaz.', 'Çay ocağının kralı; demini kimse tutturamaz. Maaşı da ona göre.'],
    mid: ['Okul kantininde çalışmış, hızlı ve güler yüzlü.', 'Tostu iyi basar, hesabı arada karıştırır.'],
    lo: ['Yaz tatilinde iş arayan genç. Yavaş ama dürüst.', 'İlk işi; tepsiyi taşırken bile heyecanlı.'],
  },
};

export function makeStaff(
  s: GameState,
  role: StaffRole,
  tier: 'hi' | 'mid' | 'lo',
  over: Partial<Staff> = {},
): Staff {
  const skill = { hi: randInt(s, 82, 95), mid: randInt(s, 55, 72), lo: randInt(s, 30, 48) }[tier];
  const temper = { hi: randRange(s, 0.55, 0.9), mid: randRange(s, 0.2, 0.55), lo: randRange(s, 0.05, 0.3) }[tier];
  const base = { usta: 1300, sahaci: 800, bekci: 650, sosyal: 900, kantinci: 600 }[role];
  const wage = round(base + skill * { usta: 11, sahaci: 6, bekci: 4, sosyal: 8, kantinci: 5 }[role], 50);
  return {
    id: uid(s, 'p'),
    name: pick(s, NAMES),
    role,
    skill,
    temper: Math.round(temper * 100) / 100,
    wage,
    expect: wage,
    mood: randInt(s, 55, 75),
    days: 0,
    absentToday: false,
    lowMoodDays: 0,
    bio: pick(s, BIO[role][tier]),
    ...over,
  };
}

export function refreshCandidates(s: GameState) {
  const list: Staff[] = [];
  const roles: StaffRole[] = ['usta', 'usta', 'sahaci'];
  if (chance(s, 0.5)) roles.push(chance(s, 0.5) ? 'sahaci' : 'usta');
  const tiers = ['hi', 'mid', 'lo'] as const;
  for (const r of roles) list.push(makeStaff(s, r, pick(s, tiers)));
  // bekçi ve sosyal medya uzmanı: henüz tutulmamışsa biri iş arar (hangisi olduğu güne göre değişir)
  if (s.day >= NEW_ROLE_DAY) {
    const open = NEW_ROLES.filter((r) => !staffOf(s, r));
    if (open.length) list.push(makeStaff(s, open[s.day % open.length], pick(s, tiers)));
  }
  // kantinci: tezgâh angaryası başlamadan iş arar, tutulana kadar listede durur
  if (s.day >= KANTINCI_DAY && !staffOf(s, 'kantinci')) list.push(makeStaff(s, 'kantinci', pick(s, tiers)));
  // aynı isim olmasın
  const used = new Set(s.staff.map((x) => x.name));
  for (const c of list) {
    while (used.has(c.name)) c.name = pick(s, NAMES);
    used.add(c.name);
  }
  s.candidates = list;
  s.candidatesDay = s.day;
}

// ───────────── oyuncu aksiyonları ─────────────
export function canHire(s: GameState, id: string): string | null {
  const c = s.candidates.find((x) => x.id === id);
  if (!c) return 'Aday kalmamış';
  if (staffOf(s, c.role)) return `Zaten bir ${ROLE_LABEL[c.role].toLowerCase()} var`;
  return null;
}
export function hire(s: GameState, id: string) {
  const c = s.candidates.find((x) => x.id === id)!;
  s.candidates = s.candidates.filter((x) => x.id !== id);
  c.days = 0;
  s.staff.push(c);
  log(s, `${c.name} işe başladı (${ROLE_LABEL[c.role]}, ${money(c.wage)}/gün).`, 'good');
}

export const severance = (x: Staff) => x.wage * (x.days >= 10 ? 7 : 3);
export function canFire(s: GameState, id: string): string | null {
  const x = staffById(s, id);
  if (!x) return 'Kimse yok';
  if (s.cash < severance(x)) return 'Hakkını ödeyecek para yok';
  return null;
}
export function fire(s: GameState, id: string) {
  const x = staffById(s, id)!;
  addCash(s, -severance(x), 'maas', `${x.name} hakkı`);
  s.staff = s.staff.filter((y) => y.id !== id);
  adjTrust(s, x.days >= 10 ? -2 : -1);
  log(s, `${x.name} ile yollar ayrıldı. Hakkı ${money(severance(x))} ödendi.`, 'warn');
}

export function canTip(s: GameState, id: string): string | null {
  const x = staffById(s, id);
  if (!x) return 'Kimse yok';
  if (s.cash < TIP_COST) return 'Kasada yok';
  if (x.mood >= 95) return 'Keyfi yerinde';
  return null;
}
export function tip(s: GameState, id: string) {
  const x = staffById(s, id)!;
  addCash(s, -TIP_COST, 'maas', `${x.name} bahşiş`);
  adjMood(x, isTemperamental(x) ? 10 : 15);
}

export function raise(s: GameState, id: string) {
  const x = staffById(s, id)!;
  x.wage += RAISE_STEP;
  adjMood(x, x.wage >= x.expect ? 18 : 10);
  log(s, `${ek(x.name, 'e')} zam: yeni yevmiye ${money(x.wage)}.`, 'info');
}

// ───────────── usta işleri ─────────────
export function canInHouseRepair(s: GameState, v: Vehicle, d: Defect): string | null {
  const u = onDuty(s, 'usta');
  if (!u) return 'Usta yok / bugün gelmedi';
  if (d.repairCost <= 0) return 'Tamir edilemez';
  if (v.status !== 'stokta') return 'Araç müsait değil';
  if (s.cash < inHouseCost(d)) return 'Kasada yeterli para yok';
  if (s.minute > 18 * 60) return 'Usta paydos etti';
  return null;
}
export const inHouseCost = (d: Defect) => round(d.repairCost * IN_HOUSE_PARTS, 500);

/** Atölye tamiri: yarı fiyat, öğlene kadar başlanırsa akşam hazır. Ustanın becerisine göre işçilik hatası olabilir. */
export function inHouseRepair(s: GameState, v: Vehicle, d: Defect) {
  const u = onDuty(s, 'usta')!;
  const cost = inHouseCost(d);
  addCash(s, -cost, 'tamir', `${v.title}: ${d.label} (atölye)`);
  v.revealed = v.revealed.filter((x) => x.id !== d.id);
  v.status = 'tamirde';
  // pertin ağır hasarı atölyede de bir günü bulur
  const sameDay = s.minute <= 13 * 60 && !(v.pert && (d.part === 'kaporta' || d.part === 'elektrik'));
  v.repairReadyDay = sameDay ? s.day : s.day + 1;
  v.repairReadyHour = sameDay ? 18 : 12;
  const fail = (1 - u.skill / 100) * 0.5 + (u.mood < 30 ? 0.12 : 0);
  if (chance(s, fail)) {
    // kötü işçilik gizli kusur olarak kalır; alıcının ekspertizi bulur
    v.hidden.push({ id: uid(s, 'd'), part: d.part, label: `Kötü işçilik (${d.label.toLowerCase()})`, repairCost: d.repairCost, valueHit: round(d.valueHit * 0.6, 1000) });
  }
  adjMood(u, -2);
  log(s, `${u.name} ${v.title} için ${d.label.toLowerCase()} işine girişti (${money(cost)} parça).`, 'info');
}

export function canPeek(s: GameState, v: Vehicle): string | null {
  const u = onDuty(s, 'usta');
  if (!u) return 'Usta yok / bugün gelmedi';
  if (v.expertiseDone) return 'Ekspertiz zaten yapıldı';
  if (v.peeked) return 'Usta baktı zaten';
  if (s.minute + PEEK_MINUTES > 19 * 60) return 'Usta paydos etti';
  return null;
}
/** Usta göz atar: her gizli kusuru becerisi oranında yakalar. Bedava ama eksik bilgi. */
export function peek(s: GameState, v: Vehicle, offer?: CarOffer): number {
  const u = onDuty(s, 'usta')!;
  v.peeked = true;
  const found = v.hidden.filter(() => chance(s, (u.skill / 100) * 0.85));
  if (found.length) {
    v.hidden = v.hidden.filter((d) => !found.includes(d));
    v.revealed.push(...found);
    const hit = found.reduce((a, d) => a + d.valueHit, 0);
    if (offer) {
      offer.ask = round(offer.ask - hit * 0.4, 1000);
      offer.reservation = round(offer.reservation - hit * 0.6, 1000);
    }
    log(s, `${u.name}: "Bak burada ${found.map((d) => d.label.toLowerCase()).join(', ')} var."`, 'warn');
  } else {
    log(s, `${u.name} aracı kurcaladı: "Bir şey göremedim${u.skill < 60 ? ', ama ben de emin değilim' : ''}."`, 'info');
  }
  return PEEK_MINUTES;
}

// ───────────── günlük döngü ─────────────
/** Sabah: kim geldi, kim gelmedi */
export function staffMorning(s: GameState) {
  for (const x of s.staff) {
    x.absentToday = false;
    const p = x.mood < 25 ? (25 - x.mood) / 60 + x.temper * 0.05 : x.temper * 0.015;
    if (chance(s, p)) {
      x.absentToday = true;
      queueEvent(s, 'personel_gelmedi', { id: x.id });
    }
  }
  if (s.day - s.candidatesDay >= 3) refreshCandidates(s);
}

/** Gece: yevmiye, moral değişimi, istifa */
export function staffDailyClose(s: GameState, matchesPlayed: number) {
  for (const x of [...s.staff]) {
    if (!x.absentToday) addCash(s, -x.wage, 'maas', `${x.name} yevmiye`);
    x.days++;
    x.expect = Math.round(x.expect * 1.004); // hayat pahalılığı
    const underpaid = (x.expect - x.wage) / x.expect; // >0 az ödeniyor
    let d = (62 - x.mood) * 0.08 - underpaid * 40 + gauss(s) * x.temper * 6;
    if (x.role === 'sahaci' && matchesPlayed >= 5) d -= 3;
    adjMood(x, d);
    x.lowMoodDays = x.mood < 12 ? x.lowMoodDays + 1 : 0;
    if (x.lowMoodDays >= 2) {
      queueEvent(s, 'istifa', { id: x.id });
      x.lowMoodDays = 0;
    }
  }
}

export function quit(s: GameState, id: string) {
  const x = staffById(s, id);
  if (!x) return;
  s.staff = s.staff.filter((y) => y.id !== id);
  log(s, `${x.name} işi bıraktı.`, 'bad');
}
