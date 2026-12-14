import { describe, expect, it } from 'vitest';
import { getEventView, pitch, step, sube } from './index';
import { withGallery } from './testkit';
import type { GameState } from './types';

function playDay(s: GameState) {
  const d = s.day;
  for (let i = 0; i < 800 && s.day === d && s.phase === 'playing'; i++) {
    if (s.negotiation) { s = step(s, { type: s.negotiation.result ? 'NEG_CLOSE' : 'NEG_LEAVE' }); continue; }
    if (s.activeEvent) {
      const c = getEventView(s)!.choices.findIndex((x) => !x.disabled);
      s = step(s, { type: 'RESOLVE', choice: Math.max(0, c) });
      continue;
    }
    s = step(s, { type: 'TICK', minutes: 30 });
  }
  return s;
}

describe('gün sonu teşhisi ve tahminler', () => {
  it('ucuz fiyatta dolu saatler yüzünden geri çevrilen takımlar rapora yazılır', () => {
    let turned = 0;
    for (const seed of [11, 12, 13, 14]) {
      let s = withGallery(seed);
      s = step(s, { type: 'SET_PRICE', price: pitch.PRICE_MIN });
      for (let d = 0; d < 3 && s.phase !== 'over'; d++) {
        s = playDay(s);
        if (s.phase === 'dayEnd') { turned += s.report?.turned ?? 0; s = step(s, { type: 'START_NEXT_DAY' }); }
      }
    }
    expect(turned).toBeGreaterThan(0);
  });

  it('net durum düşen günde en çok iki satırlık neden yazılır', () => {
    let withWhy = 0;
    let losses = 0;
    for (const seed of [21, 22, 23, 24, 25, 26]) {
      let s = withGallery(seed);
      s = step(s, { type: 'SET_PRICE', price: pitch.PRICE_MAX });
      for (let d = 0; d < 4 && s.phase !== 'over'; d++) {
        s = playDay(s);
        if (s.phase !== 'dayEnd' || !s.report) break;
        const r = s.report;
        if (r.endNet! < r.startNet!) { losses++; if (r.why?.length) withWhy++; }
        else expect(r.why).toBeUndefined();
        expect((r.why ?? []).length).toBeLessThanOrEqual(2);
        s = step(s, { type: 'START_NEXT_DAY' });
      }
    }
    expect(losses).toBeGreaterThan(0);
    expect(withWhy).toBe(losses);
  });

  it('fiyat arttıkça tahmini doluluk düşer; semt tahmini kârlar sıralı ve makul', () => {
    const s = withGallery(3);
    const a = pitch.estimate(s, 2000), b = pitch.estimate(s, 2600), c = pitch.estimate(s, 3600);
    expect(a.fill).toBeGreaterThan(b.fill);
    expect(b.fill).toBeGreaterThan(c.fill);
    for (const id of sube.SEMT_IDS) expect(Math.abs(sube.expectedNet(id))).toBeLessThan(20000);
    console.log('fill', a.fill.toFixed(2), b.fill.toFixed(2), c.fill.toFixed(2), 'gelir', a.income, b.income, c.income, sube.SEMT_IDS.map((id) => `${id}:${sube.expectedNet(id)}/${sube.expectedNet(id, 'akraba')}`).join(' '));
  });
});
