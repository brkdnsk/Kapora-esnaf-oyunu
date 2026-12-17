/** Açık / koyu tema. Varsayılan açık: gündüz çarşısı. */
import { nativeKeyboard, nativeStatusBar } from './native';

export type Theme = 'light' | 'dark';
const KEY = 'esnaf-theme';

export function getTheme(): Theme {
  try {
    return localStorage.getItem(KEY) === 'light' ? 'light' : 'dark';
  } catch {
    return 'dark';
  }
}

export function applyTheme(t: Theme = getTheme()) {
  document.documentElement.dataset.theme = t;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', t === 'light' ? '#f1efe7' : '#0d130f');
  nativeStatusBar(t === 'light');
  nativeKeyboard(t === 'light');
}

export function setTheme(t: Theme) {
  try {
    localStorage.setItem(KEY, t);
  } catch {
    /* önemsiz */
  }
  applyTheme(t);
}
