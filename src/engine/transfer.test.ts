import { describe, expect, it } from 'vitest';
import { kulup, newGame, step, transfer } from './index';
import type { GameState } from './types';

function withClub(seed = 9): GameState {
  const s = newGame(seed);
  s.day = 12; s.trust = 60; s.cash = 500_000; s.activeEvent = null; s.eventQueue = [];
  kulup.foundClub(s, 'Deneme Spor', '#3f8fe8');
  return s;
}

describe('transfer pazarlığı', () => {
  it('istenen fiyat ya da üstü anında imza; oyuncu numaralanır', () => {
    let s = withClub();
    const p = s.club!.market.find((x) => !x.loanFee)!;
    s = step(s, { type: 'TRF_NEG_START', id: p.id });
    const ask = s.club!.neg!.ask;
    s = step(s, { type: 'TRF_NEG_OFFER', amount: ask });
    expect(s.club!.neg!.done).toBe('imza');
    const got = s.club!.players.find((x) => x.id === p.id)!;
    expect(got.no).toBeGreaterThan(0);
  });
  it('sabırlı pazarlık piyasa değerinin altına iner; aşırı düşük teklifler masadan kaldırır', () => {
    let s = withClub(3);
    const p = s.club!.market.find((x) => !x.loanFee)!;
    const fee = kulup.transferFee(p);
    s = step(s, { type: 'TRF_NEG_START', id: p.id });
    // tabana doğru yavaş yavaş yaklaş
    for (let i = 0; i < 10 && !s.club!.neg!.done; i++) {
      const n = s.club!.neg!;
      s = step(s, { type: 'TRF_NEG_OFFER', amount: Math.max(n.floor, n.ask - fee * 0.08) });
    }
    expect(s.club!.neg!.done).toBe('imza');
    expect(s.club!.neg!.paid!).toBeLessThan(fee * 1.05);

    let t = withClub(4);
    const q = t.club!.market.find((x) => !x.loanFee)!;
    t = step(t, { type: 'TRF_NEG_START', id: q.id });
    for (let i = 0; i < 6 && !t.club!.neg!.done; i++) t = step(t, { type: 'TRF_NEG_OFFER', amount: 500 });
    expect(t.club!.neg!.done).toBe('kacti');
    expect(t.club!.market.some((x) => x.id === q.id)).toBe(false);
  });
  it('kimlik: ad, forma, diziliş ve kaptan', () => {
    let s = withClub();
    s = step(s, { type: 'CLUB_RENAME', name: 'Yeni Ad SK' });
    expect(s.club!.name).toBe('Yeni Ad SK');
    expect(s.club!.table.some((t) => t.me && t.name === 'Yeni Ad SK')).toBe(true);
    s = step(s, { type: 'CLUB_KIT', kit: { pattern: 'dikey', symbol: 'yildiz' } });
    expect(kulup.kitOf(s.club!).pattern).toBe('dikey');
    s = step(s, { type: 'CLUB_FORMATION', formation: '4-3-3' });
    expect(kulup.lineupSlots(s.club!).filter((x) => x.pos === 'F' && x.p).length).toBe(3);
    const p0 = s.club!.players[0];
    const p1 = s.club!.players[1];
    s = step(s, { type: 'PLAYER_EDIT', id: p0.id, name: 'Cemil Usta', no: p1.no });
    const a = s.club!.players.find((x) => x.id === p0.id)!, b = s.club!.players.find((x) => x.id === p1.id)!;
    expect(a.name).toBe('Cemil Usta');
    expect(a.no).toBe(p1.no);
    expect(b.no).toBe(p0.no);
    const pw = kulup.teamPower(s, s.club!);
    s = step(s, { type: 'CLUB_CAPTAIN', id: kulup.lineup(s.club!)[0].id });
    expect(kulup.teamPower(s, s.club!)).toBeGreaterThan(pw);
    expect(transfer.interestLabel(0.8)).toBe('Çok istekli');
  });
});
