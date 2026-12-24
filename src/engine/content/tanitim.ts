import type { EventDef } from '../events';
import { money } from '../format';
import { queueEvent } from '../helpers';
import type { GameState } from '../types';
import { kompleksLocked, LEVELS } from '../systems/kompleks';
import { clubLocked } from '../systems/kulup';
import { LIG_COST, LIG_MIN_DAY } from '../systems/lig';
import { MEVSIM, mevsimOf } from '../systems/mevsim';
import { branchLocked } from '../systems/sube';
import { DONEM_SENET } from '../systems/finance';
import { chapterNo, chapterOf } from '../systems/career';
import { nextDistrict, RELOCATE_FROM_CHAPTER } from '../systems/tasinma';

/**
 * Yeni özellik tanıtımları: bir özellik ilk açıldığı sabah tek seferlik kısa kart.
 * Günde en çok bir kart; zaten kullanılan özellik için kart çıkmaz.
 * "Göster" seçeneği arayüzde ilgili sekmeyi açar (YENI_GOTO).
 */
interface Intro { id: string; when: (s: GameState) => boolean; used?: (s: GameState) => boolean; title: string; text: (s: GameState) => string; icon: string }

const INTROS: Intro[] = [
  {
    id: 'yeni_lig', icon: '🏆', title: 'Yeni: Mahalle takımları ve lig',
    when: (s) => s.day >= Math.max(LIG_MIN_DAY, 4), used: (s) => !!s.lig,
    text: () => `Sahana gelen takımların çoğu artık tanıdık: her birinin kaptanı, huyu ve sadakati var. Sahanın altındaki Lig simgesinden onları görebilir, ${money(LIG_COST)} ile Mahalle Ligi kurabilirsin: 6 takım 15 akşam boyunca senin sahanda oynar.`,
  },
  {
    id: 'yeni_mevsim', icon: '☀️', title: 'Mevsim değişti',
    when: (s) => mevsimOf(s) !== 'ilkbahar',
    text: (s) => `${MEVSIM[mevsimOf(s)].intro} Her 30 günde bir mevsim döner; talep, kantin ve zemin buna göre değişir. Hangi mevsimde olduğun üst barda yazar.`,
  },
  {
    id: 'yeni_kompleks', icon: '🏟️', title: 'Yeni: İkinci saha kurabilirsin',
    when: (s) => !kompleksLocked(s), used: (s) => (s.pitch.kompleks?.level ?? 0) > 0,
    text: () => `Akşamları ana saha dolunca takımlar geri dönüyor. Sahanın altındaki Kompleks simgesinden ${money(LEVELS[0].cost)} ile ikinci saha, sonra kapalı saha kurabilirsin. Ek sahalar taşan takımlarla dolar, gece kasana yazılır.`,
  },
  {
    id: 'yeni_sube', icon: '🏙️', title: 'Yeni: Şube açabilirsin',
    when: (s) => !branchLocked(s), used: (s) => (s.branches?.length ?? 0) > 0,
    text: () => 'Artık başka semtlerde şube açabilirsin. Şubeyi bir müdür işletir, gece cirosu kasana gelir; sen yalnızca büyük kararları verirsin. Sahanın altındaki Kompleks simgesinde.',
  },
  {
    id: 'yeni_kulup', icon: '🛡️', title: 'Yeni: Kendi takımını kur',
    when: (s) => !clubLocked(s), used: (s) => !!s.club,
    text: () => 'Artık kendi amatör kulübünü kurabilirsin. Mahalle çocuklarıyla zayıf başlarsın; transferle güçlenip lig lig yükselirsin. Çarşamba ve pazar 15:00\'te maça çıkarsın. Sahanın altındaki Kulüp simgesinde.',
  },
  {
    id: 'yeni_sandik', icon: '🎁', title: 'Haftalık sandık kazandın',
    when: (s) => (s.chests ?? 0) > 0,
    text: () => 'Bu hafta günün işlerini en az 3 gün bitirdin, sandık senin. Sahanın sağ altındaki hediye düğmesinden aç: forma rengi, desen, bayrak, pankart ya da arma çıkar. Süsler bütün oyunlarda kalır.',
  },
  {
    id: 'yeni_sonsuz', icon: '♾️', title: 'Haftanın hedefleri',
    when: (s) => !!s.endless && s.day >= 3,
    text: () => 'Her hafta üç hedef çıkar (sahanın altındaki Görevler simgesinde); her biri para ve puan verir, üçü birden sandık. Oyun 30. günde bitmez: bölümler hedeftir, her 30 günde mevsim döner, kira zamlanır ve yeni senetler gelir. Batana kadar ne kadar büyüyebilirsin?',
  },

];

/** Arayüz: "Göster" seçilince açılacak yer */
export const YENI_GOTO: Record<string, { tab: 'saha'; hub?: 'tesis' | 'lig' | 'kulup' | 'sube'; dolap?: boolean }> = {
  yeni_lig: { tab: 'saha', hub: 'lig' },
  yeni_mevsim: { tab: 'saha' },
  yeni_kompleks: { tab: 'saha', hub: 'sube' },
  yeni_sube: { tab: 'saha', hub: 'sube' },
  yeni_kulup: { tab: 'saha', hub: 'kulup' },
  yeni_sandik: { tab: 'saha', dolap: true },
  yeni_sonsuz: { tab: 'saha' },
};

/** Bölüm hedefi tuttu: kutlama ve sıradaki hedef */
const BOLUM: EventDef = {
  id: 'bolum_tamam',
  tag: 'genel',
  icon: '🏆',
  title: (c) => (c.finale ? 'Şehrin efsanesi oldun!' : `${c.n}. bölüm tamam: ${c.title}`),
  text: (c, s) => {
    const next = chapterOf(c.n + 1);
    // yeni dönem senetleri aynı gece geldiyse net bir anda eksiye döner: oyuncu bunu kayıp sanmasın
    const fresh = s.ledger.notes.filter((n) => n.status === 'acik' && n.direction === 'borc' && n.dueDay > s.day && DONEM_SENET.includes(n.reason)).reduce((a, n) => a + n.amount, 0);
    const note = fresh > 0 && !c.finale ? ` Yeni ayın senetleri (${money(fresh)}) de bugün yazıldı; net durumun o yüzden düşük görünür. Kaybetmedin, bu ay kazandıkça ödersin.` : '';
    return c.finale
      ? `Dayının borç batağındaki dükkânını çarşının en büyük işine çevirdin. Net durumun ${money(c.nw)}. Kariyer tamam; bundan sonrası rekor: ${next.goal}`
      : `Dayın sırtını sıvazladı: "Aferin yeğenim." Net durumun ${money(c.nw)}. Hediye ${money(c.bonus)} ve bir sandık. Sıradaki hedef: ${next.title}. ${next.goal}${note}`;
  },
  // iki bölümden sonra: tesisi satıp yeni semtte baştan kurma seçeneği (arayüz taşınma ekranını açar)
  choices: (_c, s) => {
    const nx = nextDistrict(s);
    return [
      { label: 'Devam', apply: () => {} },
      ...(nx && chapterNo(s) >= RELOCATE_FROM_CHAPTER ? [{ label: `Tesisi sat, yeni semtte baştan kur: ${nx.name}`, hint: 'Seçenekleri gösterir; karar sende', apply: () => {} }] : []),
    ];
  },
};

export const TANITIM_EVENTS: EventDef[] = [BOLUM, ...INTROS.map((it): EventDef => ({
  id: it.id,
  tag: 'genel',
  icon: it.icon,
  title: () => it.title,
  text: (_c, s) => it.text(s),
  choices: () => [
    { label: 'Göster', hint: 'İlgili ekranı açar', apply: () => {} },
    { label: 'Tamam, sonra bakarım', apply: () => {} },
  ],
}))];

/** Sabah: açılmış ama tanıtılmamış ilk özelliğin kartı (günde en çok bir) */
export function queueIntro(s: GameState) {
  if (s.phase !== 'playing') return;
  s.intros ??= [];
  for (const it of INTROS) {
    if (s.intros.includes(it.id)) continue;
    if (it.used?.(s)) { s.intros.push(it.id); continue; }
    if (!it.when(s)) continue;
    s.intros.push(it.id);
    queueEvent(s, it.id);
    return;
  }
}
