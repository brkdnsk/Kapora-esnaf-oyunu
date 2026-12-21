/**
 * Ortak paylaşım yolu: iPhone uygulamasında telefonun paylaşma penceresi (Capacitor Share),
 * tarayıcıda Web Share; ikisi de yoksa panoya kopyalama ya da (resimde) indirme. İnternet gerekmez.
 */
import { Share } from '@capacitor/share';
import { isNative, nativeShareFile } from './native';

type Notify = (t: string, tone?: 'good' | 'warn') => void;
export const GAME_URL = 'https://brkdnsk.github.io/Kapora-esnaf-oyunu/';

/** Panoya yazar; eski tarayıcılarda gizli metin kutusuyla */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      return ok;
    } catch {
      return false;
    }
  }
}

/** Metin paylaşır: önce paylaşma penceresi, olmazsa panoya kopyalar */
export async function shareText(text: string, notify: Notify, copied = 'Panoya kopyalandı') {
  try {
    if (isNative) { await Share.share({ title: 'Esnaf', text }); return; }
    if (navigator.share) { await navigator.share({ title: 'Esnaf', text }); return; }
  } catch (e) {
    if ((e as Error)?.name === 'AbortError' || /cancel/i.test(String((e as Error)?.message))) return; // vazgeçti
  }
  if (await copyText(text)) notify(copied, 'good');
  else notify('Kopyalanamadı: metni elle seç');
}

/** Resmi indirir (paylaşma yoksa) */
export function downloadBlob(blob: Blob, name: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

/** PNG kartı paylaşır: telefonun penceresi, Web Share (dosyalı), yoksa indirir */
export async function shareImage(blob: Blob, name: string, text: string, notify: Notify) {
  try {
    if (isNative) { await nativeShareFile(blob, name, text); return; }
    const file = new File([blob], name, { type: 'image/png' });
    if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file], title: 'Esnaf', text }); return; }
  } catch (e) {
    if ((e as Error)?.name === 'AbortError' || /cancel/i.test(String((e as Error)?.message))) return;
  }
  downloadBlob(blob, name);
  notify('Kart indirildi', 'good');
}
