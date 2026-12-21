import { describe, expect, it } from 'vitest';
import { kulup, meydan, newGame, step, type GameState } from '../engine';
import { moments } from './shareCard';

function clubDay(seed = 4): GameState {
  const s = newGame(seed);
  s.day = 14; s.minute = 11 * 60; s.trust = 60; s.cash = 900_000; s.activeEvent = null; s.eventQueue = [];
  s.pitch.extras = { tribun: { level: 1, condition: 100 } };
  kulup.foundClub(s, 'Deneme Spor', '#3f8fe8');
  while (kulup.isMatchDay(s) || kulup.isCupDay(s)) s.day++;
  return s;
}

describe('paylaşım kartı anları', () => {
  it('yeni oyunda gün sonu yok; gün kapanınca gün kartı gelir', () => {
    let s = newGame(3);
    expect(moments(s).some((m) => m.kind === 'gun')).toBe(false);
    for (let i = 0; i < 40 && s.phase === 'playing'; i++) s = s.activeEvent ? step(s, { type: 'RESOLVE', choice: 0 }) : step(s, { type: 'END_DAY' });
    const m = moments(s);
    const g = m.find((x) => x.kind === 'gun')!;
    expect(g.tag).toBe('1. gün kapandı');
    expect(g.big).toMatch(/₺/);
    expect(g.stats).toHaveLength(3);
    expect(m[0].fresh).toBe(true);
  });

  it('dostluk maçı skor kartı olur ve en başta gelir; borçsuzluk ayrı an', () => {
    let s = clubDay();
    const code = meydan.encodeDuel({ name: 'Rakip FK', color: '#e8473c', c2: '#ffffff', pattern: 'duz', crest: 'kalkan', symbol: 'top', pow: 40, tier: 1, district: 0 });
    s = step(s, { type: 'CLUB_DUEL', code });
    for (let i = 0; i < 80 && /^kulup_/.test(s.activeEvent?.defId ?? ''); i++) s = step(s, { type: 'RESOLVE', choice: s.activeEvent!.defId === 'kulup_an' ? 1 : 0 });
    const m = moments(s);
    expect(m[0].kind).toBe('dostluk');
    expect(m[0].vs?.name).toBe('Rakip FK');
    expect(m[0].big).toBe(`${s.club!.live!.gf} – ${s.club!.live!.ga}`);
    expect(m[0].text).toContain('ESN1.');
    for (const n of s.ledger.notes) n.status = 'odendi';
    expect(moments(s).find((x) => x.kind === 'borc')?.title).toBe('Bütün senetler kapandı');
  });

  it('kulüp sezonu ve bölüm anları', () => {
    const s = clubDay();
    s.club!.history.push({ season: 1, tier: 1, pos: 1 });
    s.club!.tier = 2;
    s.chapter = 3;
    const m = moments(s);
    expect(m.find((x) => x.kind === 'sezon')?.title).toBe('Şampiyon!');
    expect(m.find((x) => x.kind === 'bolum')?.tag).toBe('2. bölüm tamam');
  });
});
