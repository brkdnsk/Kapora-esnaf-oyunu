/** iPhone / Android paketindeyken telefonun kendi özelliklerine köprü. Tarayıcıda hepsi etkisizdir. */
import { App as NativeApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { Directory, Filesystem } from '@capacitor/filesystem';
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';
import { Keyboard, KeyboardStyle } from '@capacitor/keyboard';
import { Preferences } from '@capacitor/preferences';
import { Share } from '@capacitor/share';
import { SplashScreen } from '@capacitor/splash-screen';
import { StatusBar, Style } from '@capacitor/status-bar';
import { packSaves, unpackSaves } from './yedek';

export const isNative = Capacitor.isNativePlatform();

const BACKUP = 'esnaf-yedek';
let last = '';
/** Yedek okunamadıysa üstüne yazılmaz: içinde oyuncunun tek kaydı olabilir */
let readable = false;

/** iOS yer darlığında web deposunu silebilir; kaydın ikizi telefonun kendi deposunda durur */
async function backup() {
  if (!readable) return;
  try {
    const blob = packSaves(localStorage);
    if (blob === last) return;
    await Preferences.set({ key: BACKUP, value: blob });
    last = blob;
  } catch {
    /* yedek alınamazsa asıl kayıt yerinde */
  }
}

/** Oyun kodu yüklenmeden önce çağrılır: web deposu silinmişse yedekten geri koyar */
export async function restoreBackup() {
  if (!isNative) return;
  try {
    const { value } = await Preferences.get({ key: BACKUP });
    readable = true;
    unpackSaves(localStorage, value);
  } catch {
    /* yedek okunamadı: oyun eldekiyle açılır */
  }
}

/** İlk ekran çizildikten sonra çağrılır */
export function initNative() {
  if (!isNative) return;
  void backup();
  setInterval(() => void backup(), 15000);
  document.addEventListener('visibilitychange', () => { if (document.hidden) void backup(); });
  // tek satırlık kutularda klavyenin "bitti" tuşu klavyeyi kapatır
  document.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target instanceof HTMLInputElement) e.target.blur(); });
  void NativeApp.addListener('pause', () => void backup());
  requestAnimationFrame(() => requestAnimationFrame(() => void SplashScreen.hide().catch(() => {})));
}

/** Saat ve pil yazısı: açık zeminde siyah, koyu zeminde beyaz */
export function nativeStatusBar(light: boolean) {
  if (isNative) void StatusBar.setStyle({ style: light ? Style.Light : Style.Dark }).catch(() => {});
}

export function nativeKeyboard(light: boolean) {
  if (!isNative) return;
  void Keyboard.setStyle({ style: light ? KeyboardStyle.Light : KeyboardStyle.Dark }).catch(() => {});
}

/** Titreşim süresini iPhone'un dokunuş hissine çevirir */
export function nativeBuzz(ms: number | number[]) {
  const go = Array.isArray(ms)
    ? Haptics.notification({ type: ms[0] >= 100 ? NotificationType.Error : ms[0] >= 80 ? NotificationType.Warning : NotificationType.Success })
    : Haptics.impact({ style: ms <= 20 ? ImpactStyle.Light : ms <= 50 ? ImpactStyle.Medium : ImpactStyle.Heavy });
  void go.catch(() => {});
}

/** Dosyayı (resim, kayıt) telefonun paylaşma penceresine verir: gönderilebilir ya da Dosyalar'a kaydedilebilir */
export async function nativeShareFile(blob: Blob, name: string, text?: string) {
  const data = await new Promise<string>((ok, no) => {
    const r = new FileReader();
    r.onload = () => ok(String(r.result).split(',')[1]);
    r.onerror = () => no(r.error);
    r.readAsDataURL(blob);
  });
  const { uri } = await Filesystem.writeFile({ path: name, data, directory: Directory.Cache });
  await Share.share({ title: 'Esnaf', text, files: [uri] });
}
