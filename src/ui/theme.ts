/** Açık / koyu tema. Varsayılan açık: gündüz çarşısı. */
export type Theme = 'light' | 'dark';
const KEY = 'esnaf-theme';

export function getTheme(): Theme {
  try {
    return localStorage.getItem(KEY) === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

export function applyTheme(t: Theme = getTheme()) {
  document.documentElement.dataset.theme = t;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', t === 'light' ? '#1b6b78' : '#154a57');
}

export function setTheme(t: Theme) {
  try {
    localStorage.setItem(KEY, t);
  } catch {
    /* önemsiz */
  }
  applyTheme(t);
}
