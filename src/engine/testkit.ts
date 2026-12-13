import type { Difficulty } from './difficulty';
import { newGame } from './state';
import { GALLERY_DAY, galleryMorning } from './systems/gallery';
import type { GameState } from './types';

/** Testler için: galerinin açıldığı güne atlanmış yeni oyun (devir kartı olmadan) */
export function withGallery(seed: number, d?: Difficulty): GameState {
  const s = newGame(seed, d);
  s.day = GALLERY_DAY;
  galleryMorning(s);
  s.eventQueue = s.eventQueue.filter((e) => e.defId !== 'galeri_devir');
  return s;
}
