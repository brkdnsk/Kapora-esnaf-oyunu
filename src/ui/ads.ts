/**
 * Ödüllü reklam köprüsü. Şimdilik gerçek reklam ağı yok: kısa bir yer tutucu gösterilir.
 * Mağaza sürümünde yalnızca `showRewarded` içi gerçek reklam eklentisine bağlanır;
 * oyun tarafı (düğmeler, ödüller, sınırlar) değişmez.
 */
import { useSyncExternalStore } from 'react';

/** Reklam düğmeleri görünsün mü. Kapatmak için false yeter. */
export const ADS_ENABLED = true;
/** Yer tutucunun süresi (saniye) */
export const PLACEHOLDER_SEC = 5;

type Pending = { resolve: (ok: boolean) => void } | null;
let pending: Pending = null;
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());

/** Reklamı göster; sonuna kadar izlenirse true */
export function showRewarded(): Promise<boolean> {
  if (pending) return Promise.resolve(false);
  return new Promise((resolve) => {
    pending = { resolve };
    emit();
  });
}

/** Yer tutucu ekranı bitince ya da kapatılınca çağırır */
export function finishRewarded(ok: boolean) {
  const p = pending;
  pending = null;
  emit();
  p?.resolve(ok);
}

export const useAdOpen = () =>
  useSyncExternalStore((f) => (subs.add(f), () => subs.delete(f)), () => pending !== null);
