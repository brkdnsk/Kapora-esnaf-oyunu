/**
 * Kademeli açılış: ilk günlerde ekran kalabalık olmasın. Her bölüm oyuncunun işine yarayacağı gün görünür.
 * Motoru değiştirmez, yalnızca arayüzde gizler. İkinci bölümden sonra (ya da eski kayıtlarda) her şey açıktır.
 */
import { finance, gallery, kompleks, kulup, sube, type GameState } from '../engine';
import type { Tab } from './store';

export type UnlockId = 'ekip' | 'galeri' | 'isler' | 'sponsor' | 'haftalik' | 'lig' | 'kulup' | 'kompleks' | 'gidisat' | 'adaylar' | 'dukkan' | 'carsi' | 'alacak';
export interface UnlockDef { id: UnlockId; tab: Tab; label: string; text: string; open: (s: GameState) => boolean }

export const UNLOCKS: UnlockDef[] = [
  { id: 'ekip', tab: 'ekip', label: 'Ekip sekmesi', text: 'Cemil\'in morali ve yevmiyesi burada; ilgilenirsen işi sıkı tutar.', open: (s) => s.day >= 2 },
  { id: 'galeri', tab: 'galeri', label: 'Oto galeri', text: 'Dayın anahtarları veriyor: içerideki sedanı satıp senetleri çevireceksin.', open: (s) => gallery.galleryOpen(s) },
  { id: 'isler', tab: 'yatirim', label: 'İşler sekmesi', text: 'Bölüm hedefin ve Dayı\'nın kasası burada.', open: (s) => s.day >= 4 },
  { id: 'gidisat', tab: 'kasa', label: 'Gidişat grafiği', text: 'Hesap sekmesinde net durumunun gün gün grafiği.', open: (s) => s.day >= 2 },
  { id: 'haftalik', tab: 'saha', label: 'Haftanın hedefleri', text: 'Her hafta üç hedef: tutturursan para, puan ve sandık.', open: (s) => s.day >= 5 },
  { id: 'adaylar', tab: 'ekip', label: 'İş arayanlar', text: 'Ekip sekmesinden galeri ustası ya da yeni sahacı tutabilirsin.', open: (s) => s.day >= 6 },
  { id: 'lig', tab: 'saha', label: 'Mahalle Ligi', text: 'Sahanın altındaki Lig simgesi: mahalle takımlarıyla kendi ligini kur.', open: (s) => s.day >= 7 },
  { id: 'dukkan', tab: 'yatirim', label: 'Çarşı dükkânları', text: 'İşler sekmesinde kahvehane, oto yıkama ve lastikçi açabilirsin.', open: (s) => s.day >= 5 },
  { id: 'alacak', tab: 'kasa', label: 'Alacaklar', text: 'Senetle sattığın araçların alacakları Hesap sekmesinde.', open: (s) => s.day >= 5 || finance.openNotes(s, 'alacak').length > 0 },
  { id: 'sponsor', tab: 'yatirim', label: 'Sponsorlar', text: 'İşler sekmesinde: mahalle esnafı pankartına logo koymak istiyor, teklifleri seç.', open: (s) => s.day >= 6 },
  { id: 'carsi', tab: 'yatirim', label: 'Çarşı sıralaması', text: 'Mahallenin esnafı arasında kaçıncısın? Her pazar gecesi açıklanır.', open: (s) => s.day >= 9 },
  { id: 'kulup', tab: 'saha', label: 'Kulüp', text: 'Sahanın altındaki Kulüp simgesi: kendi takımını kur, lig lig yüksel. 8. gün ve esnaf güveni 40 olunca kurulabilir.', open: (s) => !!s.club || s.day >= 8 || !kulup.clubLocked(s) },
  { id: 'kompleks', tab: 'saha', label: 'Kompleks ve şubeler', text: 'Sahanın altındaki Kompleks simgesi: ikinci saha ve başka semtlerde şube.', open: (s) => !!s.pitch.kompleks?.level || sube.branches(s).length > 0 || !kompleks.kompleksLocked(s) || !sube.branchLocked(s) },
];

const byId = Object.fromEntries(UNLOCKS.map((u) => [u.id, u])) as Record<UnlockId, UnlockDef>;
/** İkinci bölüm ve sonrası: hepsi açık */
const veteran = (s: GameState) => (s.season ?? 1) > 1 || (s.chapter ?? 1) > 1;
export const isOpen = (s: GameState, id: UnlockId) => veteran(s) || byId[id].open(s);

/** prev → next arasında yeni açılanlar (duyuru için) */
export function newlyOpened(prev: GameState, next: GameState): UnlockDef[] {
  if (veteran(next) || prev.day === 0) return [];
  return UNLOCKS.filter((u) => !isOpen(prev, u.id) && isOpen(next, u.id));
}

/** Sekme görünür mü: ilk günlerde alt menü yalnızca açılmış sekmeleri gösterir */
const TAB_UNLOCK: Partial<Record<Tab, UnlockId>> = { ekip: 'ekip', galeri: 'galeri', yatirim: 'isler' };
export const tabOpen = (s: GameState, t: Tab) => { const u = TAB_UNLOCK[t]; return !u || isOpen(s, u); };

/** Yarın açılacak bölümler (gün sonu raporu) */
export const opensTomorrow = (s: GameState) => newlyOpened(s, { ...s, day: s.day + 1 });

/** Sekme rozeti imzası: o sekmede açılmış bölümler */
export const openSig = (s: GameState, tab: Tab) => UNLOCKS.filter((u) => u.tab === tab && isOpen(s, u.id)).map((u) => u.id).join(',');
