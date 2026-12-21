import { expect, it } from 'vitest';
import { getEventView, kulup, newGame, step } from '../index';
import type { GameState } from '../types';

/**
 * Kulüp ekonomisi: bot kulüp kurmadığı için denge simülasyonundan ayrı ölçülür.
 * CLUB_N=40 CLUB_DAYS=98 npx vitest run src/engine/sim/kulup.test.ts --exclude ".claude/**"
 * ilgisiz: yalnızca kurulur. ilgili: her gün antrenman, haftada bir hazırlık maçı, pazardan güçlendirme.
 */
const N = Number(process.env.CLUB_N ?? 12), DAYS = Number(process.env.CLUB_DAYS ?? 98);
const K = kulup as Record<string, any>;

function play(seed: number, active: boolean) {
  let s: GameState = newGame(seed);
  s.day = 12; s.trust = 70; s.cash = 2_000_000; s.activeEvent = null; s.eventQueue = []; s.ledger.notes = [];
  s.pitch.extras = { tribun: { level: 1, condition: 100 } };
  kulup.foundClub(s, 'Deneme Spor', '#3f8fe8');
  const parts: Record<string, number> = {};
  let net = 0, trans = 0;
  const pw0 = kulup.teamPower(s, s.club!);
  const end = s.day + DAYS;
  for (let g = 0; g < 20000 && s.day < end && s.phase !== 'over'; g++) {
    if (s.phase === 'dayEnd') {
      for (const t of s.ledger.tx) if (t.day === s.day && (t.category === 'kulup' || /Kulüp maçı|Federasyon/.test(t.text))) { net += t.amount; const k = /maaş/.test(t.text) ? 'maaş' : /sponsor/.test(t.text) ? 'sponsor' : /Kupa/.test(t.text) ? 'kupa' : /ödül/.test(t.text) ? 'ödül' : /Transfer|Satış/.test(t.text) ? 'transfer' : /antrenman/.test(t.text) ? 'antrenman' : /Hazırlık/.test(t.text) ? 'hazırlık' : 'gişe'; parts[k] = (parts[k] ?? 0) + t.amount / DAYS; if (/Transfer|Satış/.test(t.text)) trans += t.amount; }
      s.cash = 2_000_000; s.protests = 0; s.trust = 70;
      s = step(s, { type: 'START_NEXT_DAY' });
      s.ledger.notes = [];
      continue;
    }
    if (s.negotiation) { s = step(s, { type: s.negotiation.result ? 'NEG_CLOSE' : 'NEG_LEAVE' }); continue; }
    if (s.activeEvent) { s = step(s, { type: 'RESOLVE', choice: Math.max(0, getEventView(s)!.choices.findIndex((c) => !c.disabled)) }); continue; }
    if (active) {
      const c = s.club!;
      for (const p of [...c.players].sort((a, b) => K.potOf(b) - b.power - (K.potOf(a) - a.power))) if (!K.canTrain(s, p.id)) s = step(s, { type: 'CLUB_TRAIN', id: p.id } as never);
      const up = s.club!.market.filter((p) => !p.loanFee).sort((a, b) => b.power - a.power)[0];
      if (up && s.club!.players.length < 16 && !kulup.canBuy(s, up.id)) s = step(s, { type: 'CLUB_BUY', id: up.id, haggle: false });
      if (s.minute < 10 * 60) s = step(s, { type: 'TICK', minutes: 10 * 60 - s.minute });
      if (s.activeEvent || s.negotiation || s.phase !== 'playing') continue;
      const before = s;
      if (!K.canFriendly(s)) s = step(s, { type: 'CLUB_FRIENDLY', level: 'zor' } as never);
      if (s !== before) continue;
    }
    s = step(s, { type: 'END_DAY' });
  }
  return { parts, net: net / DAYS, trans: trans / DAYS, tier: s.club!.tier, seasons: s.club!.history.length, gain: kulup.teamPower(s, s.club!) - pw0 };
}

it('kulüp ekonomisi', () => {
  for (const active of K.canTrain ? [false, true] : [false]) {
    const r = Array.from({ length: N }, (_, i) => play(i + 1, active));
    const avg = (f: (x: (typeof r)[0]) => number) => r.reduce((a, x) => a + f(x), 0) / N;
    console.log(`[${active ? 'ilgili' : 'ilgisiz'}] günlük kulüp neti ${Math.round(avg((x) => x.net))} ₺ (transfer payı ${Math.round(avg((x) => x.trans))}) · son lig ${avg((x) => x.tier).toFixed(2)} · sezon ${avg((x) => x.seasons).toFixed(1)} · güç ${avg((x) => x.gain) >= 0 ? '+' : ''}${avg((x) => x.gain).toFixed(1)}`);
    console.log([...new Set(r.flatMap((x) => Object.keys(x.parts)))].map((k) => `${k} ${Math.round(avg((x) => x.parts[k] ?? 0))}`).join(' · '));
    expect(Number.isFinite(avg((x) => x.net))).toBe(true);
  }
}, 600_000);
