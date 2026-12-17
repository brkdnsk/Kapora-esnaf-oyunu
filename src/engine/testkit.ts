import type { Difficulty } from './difficulty';
import { newGame } from './state';
import { GALLERY_DAY, galleryMorning } from './systems/gallery';
import type { GameState } from './types';

/** Testler için: galerinin açıldığı güne atlanmış yeni oyun (devir kartı olmadan) */
export function withGallery(seed: number, d?: Difficulty): GameState {
  const s = newGame(seed, d);
  quiet(s);
  s.day = GALLERY_DAY;
  s.gallery.market = true;
  galleryMorning(s);
  s.eventQueue = s.eventQueue.filter((e) => e.defId !== 'galeri_devir');
  return s;
}

/** Mekanik testleri için: haftalık hedefler ve sonsuz yapı devre dışı (kasayı elle değiştiren testler hedefi anında tutturmasın) */
export function quiet(s: GameState): GameState {
  s.endless = false;
  s.weekly = undefined;
  return s;
}
