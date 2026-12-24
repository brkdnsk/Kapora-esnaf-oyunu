/**
 * Ödüllü reklam köprüsü. Şimdilik gerçek reklam ağı yok: kısa bir yer tutucu gösterilir.
 * Mağaza sürümünde yalnızca `showRewarded` içi gerçek reklam eklentisine bağlanır;
 * oyun tarafı (düğmeler, ödüller, sınırlar) değişmez.
 */
import { useSyncExternalStore } from 'react';
import { isNative } from './native';

/** Gerçek reklam ağı: mağaza eklentisi açılışta kendini buraya kaydeder; sonuna kadar izlenirse true döner */
let provider: (() => Promise<boolean>) | null = null;
export const setRewardedProvider = (f: (() => Promise<boolean>) | null) => { provider = f; };
/** Reklam düğmeleri görünsün mü. Uygulamada gerçek ağ bağlanana kadar gizli: deneme reklamı mağazaya çıkmaz. */
export const adsEnabled = () => !!provider || !isNative;
/** Yer tutucunun süresi (saniye) */
export const PLACEHOLDER_SEC = 5;

type Pending = { resolve: (ok: boolean) => void } | null;
let pending: Pending = null;
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());

/** Reklamı göster; sonuna kadar izlenirse true */
export function showRewarded(): Promise<boolean> {
  if (provider) return provider().catch(() => false);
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
