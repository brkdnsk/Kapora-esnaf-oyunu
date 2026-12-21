import { describe, expect, it } from 'vitest';
import { newGame } from './state';
import { step } from './reducer';
import { quiet } from './testkit';
import { queueEvent } from './helpers';
import { HABIT_N } from './events';
import type { GameState } from './types';

/** Kartı aç ve seçeneği ver */
function answer(s0: GameState, defId: string, ctx: Record<string, unknown>, choice: number) {
  const s = structuredClone(s0);
  queueEvent(s, defId, ctx);
  s.cardRest = 0;
  let n = step(s, { type: 'TICK', minutes: 1 });
  if (n.activeEvent?.defId !== defId) return { s: n, opened: false };
  n = step(n, { type: 'RESOLVE', choice });
  n.cardRest = 0;
  return { s: n, opened: true };
}

describe('kart diyeti', () => {
  it('üst üste aynı cevap verilen kart kurala döner, sonra sorulmadan uygulanır', () => {
    let s = quiet(newGame(71));
    s.minute = 10 * 60;
    s.cash = 100000;
    for (let k = 0; k < HABIT_N; k++) {
      const r = answer(s, 'elektrik_faturasi', { amount: 8000 }, 0);
      expect(r.opened).toBe(true);
      s = r.s;
    }
    expect(s.rules?.elektrik_faturasi?.i).toBe(0);
    const cash = s.cash;
    const r = answer(s, 'elektrik_faturasi', { amount: 8000 }, 0);
    expect(r.opened).toBe(false); // oyun durmadı
    expect(r.s.cash).toBe(cash - 8000); // kural uygulandı
    expect(r.s.log.some((l) => l.text.startsWith('Otomatik:'))).toBe(true);
  });

  it('cevap değişirse sayaç sıfırlanır; riskli kartlar kurala dönmez', () => {
    let s = quiet(newGame(72));
    s.minute = 10 * 60;
    s.cash = 100000;
    s = answer(s, 'elektrik_faturasi', { amount: 8000 }, 0).s;
    s = answer(s, 'elektrik_faturasi', { amount: 8000 }, 1).s;
    s = answer(s, 'elektrik_faturasi', { amount: 8000 }, 0).s;
    expect(s.rules?.elektrik_faturasi).toBeUndefined();
    expect(s.habits?.elektrik_faturasi?.n).toBe(1);
    expect(s.habits?.dost_borc).toBeUndefined();
  });

  it('kural yapılamıyorsa (para yok) kart yine açılır; kural kaldırılabilir', () => {
    let s = quiet(newGame(73));
    s.minute = 10 * 60;
    s.cash = 100000;
    for (let k = 0; k < HABIT_N; k++) s = answer(s, 'elektrik_faturasi', { amount: 8000 }, 0).s;
    s.cash = 100;
    expect(answer(s, 'elektrik_faturasi', { amount: 8000 }, 1).opened).toBe(true);
    const c = step(s, { type: 'RULE_CLEAR', id: 'elektrik_faturasi' });
    expect(c.rules?.elektrik_faturasi).toBeUndefined();
  });

  it('eski kayıt (kuralsız) açılır', () => {
    const s = quiet(newGame(74));
    delete (s as Partial<GameState>).rules;
    delete (s as Partial<GameState>).habits;
    expect(() => step(s, { type: 'TICK', minutes: 120 })).not.toThrow();
  });
});
