import { describe, expect, it } from 'vitest';
import { getEventView, step } from './index';
import { withGallery } from './testkit';
import type { GameState } from './types';

/** Günü bitir gibi oyna: hızlı TICK, kartlarda ilk uygun seçenek */
function ffDay(s: GameState, seen: string[]) {
  const d = s.day;
  for (let i = 0; i < 600 && s.day === d && s.phase === 'playing'; i++) {
    if (s.negotiation) { s = step(s, { type: s.negotiation.result ? 'NEG_CLOSE' : 'NEG_LEAVE' }); continue; }
    if (s.activeEvent) {
      const c = getEventView(s)!.choices.findIndex((x) => !x.disabled);
      s = step(s, { type: 'RESOLVE', choice: Math.max(0, c) });
      continue;
    }
    s = step(s, { type: 'TICK', minutes: 10, ff: true });
    // hızlı akış sırasında çıkan kartlar (karar süresinde oyuncu zaten dükkânda)
    if (s.activeEvent && !s.activeEvent.ctx.randevu) seen.push(s.activeEvent.defId);
  }
  return s;
}

describe('günü bitir', () => {
  it('hızlı geçerken kapı müşterisi ve telefon gelmez, kaçanlar rapora yazılır; günün kartı yine çıkar', () => {
    let missed = 0;
    const seen: string[] = [];
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      let s = withGallery(seed);
      s.pitch.bookingPolicy = 'sor';
      for (let d = 0; d < 4 && s.phase !== 'over'; d++) {
        s = ffDay(s, seen);
        if (s.phase === 'dayEnd') {
          const m = s.report?.missed;
          missed += (m?.kapi ?? 0) + (m?.telefon ?? 0) + (m?.teklif ?? 0) + (m?.firsat ?? 0);
          s = step(s, { type: 'START_NEXT_DAY' });
        }
      }
    }
    expect(seen).not.toContain('kapi_musterisi'); // randevulu müşteri hariç: o söz verdiği saatte gelir
    expect(seen).not.toContain('rezervasyon_talebi');
    expect(missed).toBeGreaterThan(0);
    expect(seen.length).toBeGreaterThan(0);
  });
});
