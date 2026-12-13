import { create } from 'zustand';

/**
 * Forma, bayrak ve pankart (panel kararı C12) ve haftalık sandıktan çıkan süsler (C13).
 * Tamamen kozmetik: cihazda saklanır, bütün oyunlarda geçerli. Oyunun dengesine dokunmaz.
 */
export type Pattern = 'duz' | 'dikey' | 'kusak' | 'yarim' | 'capraz' | 'omuz' | 'damali' | 'yildiz';
export type FlagShape = 'ucgen' | 'kirlangic' | 'kare' | 'yuvarlak';
export type BannerStyle = 'sade' | 'yildizli' | 'alevli' | 'seritli';
export type CrestShape = 'kalkan' | 'yuvarlak' | 'eski';
export interface Stil { c1: string; c2: string; pattern: Pattern; flag: FlagShape; banner: BannerStyle; text: string; crest: CrestShape }

export interface Item { id: string; kind: 'renk' | 'desen' | 'bayrak' | 'pankart' | 'arma'; label: string; value: string; free?: boolean }
export const COLORS: Item[] = [
  { id: 'r-sari', kind: 'renk', label: 'Sarı', value: '#f3c94b', free: true },
  { id: 'r-kirmizi', kind: 'renk', label: 'Kırmızı', value: '#e8473c', free: true },
  { id: 'r-mavi', kind: 'renk', label: 'Mavi', value: '#3f8fe8', free: true },
  { id: 'r-beyaz', kind: 'renk', label: 'Beyaz', value: '#f4f4f4', free: true },
  { id: 'r-siyah', kind: 'renk', label: 'Siyah', value: '#1d2420', free: true },
  { id: 'r-yesil', kind: 'renk', label: 'Yeşil', value: '#2fa85a' },
  { id: 'r-lacivert', kind: 'renk', label: 'Lacivert', value: '#1f3a78' },
  { id: 'r-bordo', kind: 'renk', label: 'Bordo', value: '#7d1f33' },
  { id: 'r-turuncu', kind: 'renk', label: 'Turuncu', value: '#f08a3c' },
  { id: 'r-mor', kind: 'renk', label: 'Mor', value: '#8a5cf0' },
  { id: 'r-turkuaz', kind: 'renk', label: 'Turkuaz', value: '#22b8b0' },
  { id: 'r-pembe', kind: 'renk', label: 'Pembe', value: '#ec6fa8' },
  { id: 'r-gri', kind: 'renk', label: 'Füme', value: '#6b7570' },
  { id: 'r-altin', kind: 'renk', label: 'Altın', value: '#c9a227' },
];
export const PATTERNS: Item[] = [
  { id: 'd-duz', kind: 'desen', label: 'Düz', value: 'duz', free: true },
  { id: 'd-dikey', kind: 'desen', label: 'Çubuklu', value: 'dikey', free: true },
  { id: 'd-kusak', kind: 'desen', label: 'Kuşak', value: 'kusak' },
  { id: 'd-yarim', kind: 'desen', label: 'Yarım yarım', value: 'yarim' },
  { id: 'd-capraz', kind: 'desen', label: 'Çapraz şerit', value: 'capraz' },
  { id: 'd-omuz', kind: 'desen', label: 'Omuzlu', value: 'omuz' },
  { id: 'd-damali', kind: 'desen', label: 'Damalı', value: 'damali' },
  { id: 'd-yildiz', kind: 'desen', label: 'Yıldızlı', value: 'yildiz' },
];
export const FLAGS: Item[] = [
  { id: 'b-ucgen', kind: 'bayrak', label: 'Üçgen', value: 'ucgen', free: true },
  { id: 'b-kirlangic', kind: 'bayrak', label: 'Kırlangıç', value: 'kirlangic' },
  { id: 'b-kare', kind: 'bayrak', label: 'Kare', value: 'kare' },
  { id: 'b-yuvarlak', kind: 'bayrak', label: 'Yuvarlak', value: 'yuvarlak' },
];
export const BANNERS: Item[] = [
  { id: 'p-sade', kind: 'pankart', label: 'Sade', value: 'sade', free: true },
  { id: 'p-yildizli', kind: 'pankart', label: 'Yıldızlı', value: 'yildizli' },
  { id: 'p-alevli', kind: 'pankart', label: 'Alevli', value: 'alevli' },
  { id: 'p-seritli', kind: 'pankart', label: 'Şeritli', value: 'seritli' },
];
export const CRESTS: Item[] = [
  { id: 'a-kalkan', kind: 'arma', label: 'Kalkan', value: 'kalkan', free: true },
  { id: 'a-yuvarlak', kind: 'arma', label: 'Yuvarlak', value: 'yuvarlak' },
  { id: 'a-eski', kind: 'arma', label: 'Eski usul', value: 'eski' },
];
export const ALL_ITEMS = [...COLORS, ...PATTERNS, ...FLAGS, ...BANNERS, ...CRESTS];
export const LOCKED_ITEMS = ALL_ITEMS.filter((x) => !x.free);
export const KIND_LABEL: Record<Item['kind'], string> = { renk: 'Renk', desen: 'Forma deseni', bayrak: 'Bayrak', pankart: 'Pankart', arma: 'Arma' };

export const DEFAULT_STIL: Stil = { c1: '#f3c94b', c2: '#1d2420', pattern: 'duz', flag: 'ucgen', banner: 'sade', text: '', crest: 'kalkan' };

const KEY = 'esnaf-dolap-v1';
interface Dolap { owned: string[]; stil: Stil; opened: number }
function load(): Dolap {
  try {
    const d = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    return { owned: d.owned ?? [], stil: { ...DEFAULT_STIL, ...(d.stil ?? {}) }, opened: d.opened ?? 0 };
  } catch {
    return { owned: [], stil: { ...DEFAULT_STIL }, opened: 0 };
  }
}
function save(d: Dolap) {
  try { localStorage.setItem(KEY, JSON.stringify(d)); } catch { /* önemsiz */ }
}

interface StilStore extends Dolap {
  setStil: (p: Partial<Stil>) => void;
  /** Sandıktan rastgele, sahip olunmayan bir süs; hepsi varsa null */
  rollChest: () => Item | null;
  has: (id: string) => boolean;
}
export const useStil = create<StilStore>((set, get) => ({
  ...load(),
  setStil: (p) => { const d = { ...get(), stil: { ...get().stil, ...p } }; save(d); set({ stil: d.stil }); },
  has: (id) => !!ALL_ITEMS.find((x) => x.id === id)?.free || get().owned.includes(id),
  rollChest: () => {
    const left = LOCKED_ITEMS.filter((x) => !get().owned.includes(x.id));
    const opened = get().opened + 1;
    if (!left.length) { save({ ...get(), opened }); set({ opened }); return null; }
    const it = left[Math.floor(Math.random() * left.length)];
    const owned = [...get().owned, it.id];
    save({ owned, stil: get().stil, opened });
    set({ owned, opened });
    return it;
  },
}));

/** Forma desenini SVG'de çizmek için: kumaş deseni (x,y,w,h kutusuna) */
export function patternDefs(id: string, st: Stil) {
  return { id, c1: st.c1, c2: st.c2, p: st.pattern };
}
