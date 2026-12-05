const nf = new Intl.NumberFormat('tr-TR');
const cf = new Intl.NumberFormat('tr-TR', { notation: 'compact', maximumFractionDigits: 1 });

export const money = (n: number) => `${nf.format(Math.round(n))} ₺`;
export const moneyShort = (n: number) => (Math.abs(n) >= 100000 ? `${cf.format(Math.round(n))} ₺` : money(n));
export const signedMoney = (n: number) => (n > 0 ? '+' : n < 0 ? '−' : '') + money(Math.abs(n));
export const pad = (n: number) => String(n).padStart(2, '0');
export const clock = (minute: number) => `${pad(Math.floor(minute / 60) % 24)}:${pad(minute % 60)}`;
export const hourLabel = (h: number) => `${pad(h % 24)}:00`;
export const pct = (n: number, digits = 1) => `${n >= 0 ? '+' : ''}${(n * 100).toFixed(digits).replace('.', ',')}%`;
export const round = (n: number, step = 50) => Math.round(n / step) * step;
