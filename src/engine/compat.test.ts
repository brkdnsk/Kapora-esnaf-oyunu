import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { finance, getEventView, kulup, step, upgradeSave } from './index';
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

/** 91d57e6 sürümünden kulüplü kayıtlar: tek devreli sezon ortası, devre arası ve penaltıda kalmış maçlar */
const CLUBS: Record<string, GameState> = JSON.parse(gunzipSync(readFileSync(new URL('./fixtures/eski-kulup.json.gz', import.meta.url))).toString());
describe('eski kulüplü kayıtlar', () => {
  for (const [name, raw] of Object.entries(CLUBS)) {
    it(name, () => {
      let s = upgradeSave(structuredClone(raw));
      const hist = s.club!.history.length;
      const weeks = kulup.weeksOf(s.club!);
      expect(weeks).toBe(7);
      for (let g = 0; g < 3000 && s.club!.history.length < hist + 2 && s.day < raw.day + 100 && s.phase !== 'over'; g++) {
        s.cash = 2_000_000; s.protests = 0; s.trust = 70;
        if (s.phase === 'dayEnd') s = step(s, { type: 'START_NEXT_DAY' });
        else if (s.negotiation) s = step(s, { type: s.negotiation.result ? 'NEG_CLOSE' : 'NEG_LEAVE' });
        else if (s.activeEvent) s = step(s, { type: 'RESOLVE', choice: Math.max(0, getEventView(s)!.choices.findIndex((c) => !c.disabled)) });
        else s = step(s, { type: 'END_DAY' });
        for (const t of s.club!.table) expect(t.played).toBeLessThanOrEqual(kulup.weeksOf(s.club!));
      }
      // eski sezon 7 haftada bitti, ardından 14 haftalık sezon da tamamlandı
      expect(s.club!.history.length).toBe(hist + 2);
      expect(kulup.weeksOf(s.club!)).toBe(14);
    });
  }
});
