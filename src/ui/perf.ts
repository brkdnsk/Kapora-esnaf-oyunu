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
