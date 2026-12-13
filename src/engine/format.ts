const nf = new Intl.NumberFormat('tr-TR');
const df = new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 1 });

export const money = (n: number) => `${nf.format(Math.round(n))} ₺`;
/** Kısa para: 131 bin ₺, 3,1 milyon ₺ (B/Mn kısaltmaları milyar sanılıyordu) */
export function moneyShort(n: number) {
  const a = Math.abs(n), sg = n < 0 ? '-' : '';
  if (a >= 1e9) return `${sg}${df.format(a / 1e9)} milyar ₺`;
  if (a >= 1e6) return `${sg}${df.format(a / 1e6)} milyon ₺`;
  if (a >= 100000) return `${sg}${nf.format(Math.round(a / 1000))} bin ₺`;
  return money(n);
}
export const signedMoney = (n: number) => (n > 0 ? '+' : n < 0 ? '−' : '') + money(Math.abs(n));
export const pad = (n: number) => String(n).padStart(2, '0');
export const clock = (minute: number) => `${pad(Math.floor(minute / 60) % 24)}:${pad(minute % 60)}`;
export const hourLabel = (h: number) => `${pad(h % 24)}:00`;
export const pct = (n: number, digits = 1) => `${n >= 0 ? '+' : ''}${(n * 100).toFixed(digits).replace('.', ',')}%`;
export const round = (n: number, step = 50) => Math.round(n / step) * step;
