/**
 * Küçük adımlı geliştirmeler: her temel tesiste büyük seviyelerin yanında 10 küçük adım.
 * Her adım ucuz ve küçük ama kalıcı: tesis puanı +1,5 (10 adım = bir büyük seviye kadar).
 * 5. ve 10. adım "kilometre taşı": memnuniyet ve güven ödülü.
 */
import { UPGRADES } from '../constants';
import { money } from '../format';
import { addCash, adjSat, adjTrust, log } from '../helpers';
import type { FacilityKey, GameState } from '../types';

export const STEP_MAX = 10;
export const STEP_SCORE = 1.5;

/** Adımların adları: oyuncu neyi geliştirdiğini görsün */
export const STEP_NAMES: Record<FacilityKey, string[]> = {
  zemin: ['Kum takviyesi', 'Çizgi boyası', 'Yeni kale fileleri', 'Köşe bayrakları', 'Drenaj kanalı', 'Granül yenileme', 'Yedek kulübesi', 'Dijital skorbord', 'Otomatik sulama', 'Kenar çimleri'],
  isik: ['Ampul değişimi', 'Kablo yenileme', 'Yan projektör', 'Zamanlayıcı', 'Köşe ışıkları', 'Gölgesiz açı', 'Yedek jeneratör', 'Akıllı pano', 'Renkli anons ışığı', 'Gösteri ışığı'],
  soyunma: ['Yeni askılar', 'Ayna ve fön', 'Kilitli dolaplar', 'Bank minderi', 'Sıcak su deposu', 'Havalandırma', 'Fayans yenileme', 'Taktik tahtası', 'Masaj bankı', 'Kaptan odası'],
  kantin: ['Çay ocağı', 'Tost makinesi', 'Soğuk dolap', 'Yeni masalar', 'Menü panosu', 'Kahve makinesi', 'Şemsiyeler', 'Televizyon', 'Dondurma dolabı', 'Bahçe oturağı'],
};

export const stepOf = (s: GameState, k: FacilityKey) => s.pitch.facilities[k].step ?? 0;

/** Adım fiyatı: ilk adım büyük yükseltmenin %4'ü, her adımda biraz artar; 10 adım ≈ bir büyük yükseltme */
export function stepCost(s: GameState, k: FacilityKey) {
  const i = stepOf(s, k);
  return Math.round((UPGRADES[k].cost * (0.4 + 0.13 * i)) / 10 / 100) * 100;
}

export function canStep(s: GameState, k: FacilityKey): string | null {
  if (stepOf(s, k) >= STEP_MAX) return 'Hepsi tamam';
  if (s.cash < stepCost(s, k)) return 'Kasada yeterli para yok';
  return null;
}

export function doStep(s: GameState, k: FacilityKey) {
  const i = stepOf(s, k);
  const name = STEP_NAMES[k][i];
  addCash(s, -stepCost(s, k), 'yatirim_tesis', name);
  s.pitch.facilities[k].step = i + 1;
  if (i + 1 === 5) { adjSat(s, 3); log(s, `${name} de tamam: tesis yarı yolda, müşteriler fark etti (memnuniyet +3).`, 'good'); }
  else if (i + 1 === STEP_MAX) { adjSat(s, 5); adjTrust(s, 3); log(s, `${name} ile tesis eksiksiz! Mahalle konuşuyor (memnuniyet +5, güven +3).`, 'good'); }
  else log(s, `Geliştirme: ${name} (${money(stepCost(s, k))} sonraki).`, 'info');
}

/** Toplam küçük geliştirme sayısı (rozet/hedef için) */
export const totalSteps = (s: GameState) => (Object.keys(STEP_NAMES) as FacilityKey[]).reduce((a, k) => a + stepOf(s, k), 0);
