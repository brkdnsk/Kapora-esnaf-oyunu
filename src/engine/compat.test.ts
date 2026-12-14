import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { finance, getEventView, step, upgradeSave } from './index';
import { newTracker, playFrom } from './sim/bot';
import type { GameState } from './types';

/**
 * Eski sürümlerin (Paket 4, A ve B listesi yayınları) kayıtları yeni kodla açılabilmeli:
 * yükseltilir, ekranların okuduğu yardımcılar çalışır, botla 30 güne yakın oynanır.
 */
const FIX: Record<string, GameState> = JSON.parse(gunzipSync(readFileSync(new URL('./fixtures/eski-kayitlar.json.gz', import.meta.url))).toString());

describe('eski kayıtlar', () => {
  for (const [name, raw] of Object.entries(FIX)) {
    it(name, () => {
      let s = upgradeSave(structuredClone(raw));
      if (s.phase === 'over' && s.outcome?.won) s = step(s, { type: 'CONTINUE_SEASON' });
      if (s.activeEvent) expect(getEventView(s)).toBeTruthy();
      const day0 = s.day;
      const over0 = s.phase === 'over';
      s = playFrom(s, 'usta', newTracker(), 650, 9);
      expect(Number.isFinite(s.cash)).toBe(true);
      expect(Number.isFinite(finance.netWorth(s))).toBe(true);
      if (!over0) expect(s.day).toBeGreaterThan(day0);
      for (const t of s.pitch.teams) expect(Number.isFinite(t.satisfaction)).toBe(true);
    });
  }
});
