import { describe, expect, it } from 'vitest';
import { gunduz, newGame, step, type GameState } from './index';

function until(s: GameState, minute: number): GameState {
  for (let i = 0; i < 300 && s.minute < minute && s.phase === 'playing'; i++) {
    if (s.negotiation) s = step(s, s.negotiation.result ? { type: 'NEG_CLOSE' } : { type: 'NEG_LEAVE' });
    else if (s.activeEvent) s = step(s, { type: 'RESOLVE', choice: s.activeEvent.defId === 'turnuva_duzenle' ? 0 : 0 });
    else s = step(s, { type: 'TICK', minutes: 30 });
  }
  return s;
}

describe('gündüz işleri', () => {
  it('futbol okulu hafta içi 18:00\'de aidat getirir', () => {
    let s = newGame(7);
    s.pitch.extras = { okul: { level: 2, condition: 100 } };
    s = until(s, 18 * 60 + 30);
    expect(s.ledger.tx.some((t) => t.text.startsWith('Futbol okulu aidatı'))).toBe(true);
  });

  it('turnuva planlanır ve ertesi gün 18:00\'de gelir yazar', () => {
    let s = newGame(8);
    s.cash = 500000;
    s.pitch.extras = { tribun: { level: 1, condition: 100 } };
    s.pitch.facilities.isik.level = 2;
    expect(gunduz.canHostTournament(s)).toBe(true);
    gunduz.planTournament(s, 1500);
    s.pitch.daytime!.tournament!.day = s.day;
    s = until(s, 18 * 60 + 30);
    expect(s.ledger.tx.some((t) => t.text.startsWith('Turnuva katılım'))).toBe(true);
    expect(s.pitch.daytime!.tournament!.done).toBe(true);
  });
});
