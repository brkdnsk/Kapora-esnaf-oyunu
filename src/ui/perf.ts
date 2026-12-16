/** Hafif mod: eski telefonlarda animasyonları ve parçacıkları kapatır */
const KEY = 'esnaf-lite';
export function getLite(): boolean {
  try {
    const v = localStorage.getItem(KEY);
    if (v !== null) return v === '1';
  } catch {
    /* önemsiz */
  }
  const n = navigator as Navigator & { deviceMemory?: number };
  return (n.hardwareConcurrency ?? 8) <= 4 && (n.deviceMemory ?? 4) <= 2;
}
export function applyLite(v = getLite()) {
  document.documentElement.classList.toggle('lite', v);
}
export function setLite(v: boolean) {
  try {
    localStorage.setItem(KEY, v ? '1' : '0');
  } catch {
    /* önemsiz */
  }
  applyLite(v);
}

/**
 * Akıcı mod: oyun kare hızını kendisi ölçer, telefon yetişemiyorsa süs animasyonlarını
 * (yıldız, ağaç, bacak, bulanıklık) durdurur ve sahneyi saniyede 30 kareye sabitler.
 * Oyuncular, top ve olaylar hareket etmeye devam eder. Her açılışta yeniden ölçülür.
 */
let eco = false;
export const isEco = () => eco;
const LOW_FPS = 42, SAMPLE_MS = 1500;
export function watchFps() {
  let slow = 0;
  const sample = () => {
    if (document.hidden) { setTimeout(sample, 3000); return; }
    const t0 = performance.now();
    let n = 0;
    const tick = (now: number) => {
      n++;
      if (now - t0 < SAMPLE_MS) { requestAnimationFrame(tick); return; }
      // örnek sırasında uygulama arkaya gittiyse ölçüm sayılmaz
      if (now - t0 < SAMPLE_MS * 2) slow = (n * 1000) / (now - t0) < LOW_FPS ? slow + 1 : 0;
      if (slow >= 2) { eco = true; document.documentElement.classList.add('eco'); return; }
      setTimeout(sample, slow ? 300 : 4000);
    };
    requestAnimationFrame(tick);
  };
  setTimeout(sample, 2500);
}
