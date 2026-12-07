import { it } from 'vitest';
import { newGame, step, getEventView } from '../index';

// Gerçek oyuncu temposu: her olayda ilk seçenek, pazarlık açılırsa bırak. Gün başına kaç kart çıkıyor?
it('tempo', () => {
  const perDay: number[] = []; const byId: Record<string, number> = {}; const byHour: number[] = Array(25).fill(0);
  for (let g = 0; g < 40; g++) {
    let s = newGame(500 + g, 'normal'); let cnt = 0; let last = '';
    for (let i = 0; i < 40000 && s.phase !== 'over'; i++) {
      if (s.phase === 'dayEnd') { perDay.push(cnt); cnt = 0; s = step(s, { type: 'START_NEXT_DAY' }); continue; }
      if (s.negotiation) { s = step(s, s.negotiation.result ? { type: 'NEG_CLOSE' } : { type: 'NEG_LEAVE' }); continue; }
      if (s.activeEvent) {
        const key = s.activeEvent.defId + s.day + s.minute;
        if (key !== last) { cnt++; byId[s.activeEvent.defId] = (byId[s.activeEvent.defId] ?? 0) + 1; byHour[Math.floor(s.minute / 60)]++; last = key; }
        const v = getEventView(s)!; s = step(s, { type: 'RESOLVE', choice: Math.max(0, v.choices.findIndex((c) => !c.disabled)) }); continue;
      }
      s = step(s, { type: 'TICK', minutes: 30 });
    }
  }
  perDay.sort((a, b) => a - b);
  console.log('kart/gün p10/p50/p90/max', perDay[Math.floor(perDay.length * 0.1)], perDay[Math.floor(perDay.length / 2)], perDay[Math.floor(perDay.length * 0.9)], perDay[perDay.length - 1]);
  console.log('saat dağılımı', byHour.map((n, h) => `${h}:${(n / perDay.length).toFixed(2)}`).filter((x) => !x.endsWith(':0.00')).join(' '));
  console.log('en sık', Object.entries(byId).sort((a, b) => b[1] - a[1]).slice(0, 12).map(([k, n]) => `${k} ${(n / perDay.length).toFixed(2)}`).join(' | '));
});
