import { describe, expect, it } from 'vitest';
import { newGame } from './state';
import { step } from './reducer';
import { quiet } from './testkit';
import * as kapanis from './systems/kapanis';
import { queueEvent } from './helpers';
import type { GameState } from './types';

function evening(seed: number): GameState {
  const s = quiet(newGame(seed));
  s.minute = 22 * 60;
  for (const sl of s.pitch.slots) sl.status = 'oynandi';
  return s;
}

describe('günü bitir (tek dokunuş)', () => {
  it('maç kalmadıysa gün tek dokunuşla kapanır', () => {
    const s = evening(21);
    expect(kapanis.closeCheck(s).block).toBeNull();
    const n = step(s, { type: 'CLOSE_DAY' });
    expect(n.closing || n.phase !== 'playing' || n.activeEvent).toBeTruthy();
    expect(n.minute).toBe(24 * 60);
  });

  it('oynanacak maç varken kapanmaz', () => {
    const s = evening(22);
    s.pitch.slots[s.pitch.slots.length - 1].status = 'rezerve';
    expect(kapanis.closeCheck(s).block).toContain('maç');
    expect(step(s, { type: 'CLOSE_DAY' })).toBe(s);
  });

  it('bekleyen kart ya da erken saat kapatmayı engeller', () => {
    const s = evening(23);
    queueEvent(s, 'eksik_oyuncu', { hour: 21 });
    expect(kapanis.closeCheck(s).block).toBeTruthy();
    const e = evening(24);
    e.minute = 12 * 60;
    expect(kapanis.closeCheck(e).block).toBeTruthy();
  });

  it('gece ödenemeyecek senet varsa uyarır', () => {
    const s = evening(25);
    s.ledger.notes[0].dueDay = s.day;
    s.cash = 100;
    const c = kapanis.closeCheck(s);
    expect(c.block).toBeNull();
    expect(c.warn.join(' ')).toContain('senet');
  });
});
