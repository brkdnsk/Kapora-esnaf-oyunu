import { getEventView, kulup, newGame, step, sube, type Action, type GameState } from '../engine';

/**
 * Deneme kaydı: 30 gün oynamadan geç oyunu görmek için. Esnaf ağası rütbesi, tesislerin
 * çoğu kurulu, bir şube ve kendi kulübün açık; birkaç gün otomatik oynanmış, lig başlamış.
 * Yalnızca adres çubuğunda ?demo varken giriş ekranında görünür.
 */
export function demoState(): GameState {
  let s = newGame(undefined, 'normal', 'Elif');
  s.career!.xp = 3200;
  s.cash = 2_400_000;
  s.trust = 72;
  s.ledger.notes = [];
  const go = (a: Action) => { s = step(s, a); };
  for (const k of ['zemin', 'isik', 'kantin'] as const) go({ type: 'UPGRADE', key: k });
  go({ type: 'UPGRADE', key: 'isik' });
  for (const k of ['cit', 'dus', 'kamera', 'ses', 'otopark', 'tribun', 'okul'] as const) go({ type: 'EXTRA_BUY', key: k });
  go({ type: 'EXTRA_BUY', key: 'tribun' });
  go({ type: 'BRANCH_OPEN', semt: sube.SEMT_IDS[1], manager: 'usta' });
  go({ type: 'CLUB_FOUND', name: 'Esnafspor', color: kulup.COLORS[0] });
  for (const k of ['kahvehane', 'yikama'] as const) { s.day = Math.max(s.day, 10); s.trust = Math.max(s.trust, 72); go({ type: 'BIZ_OPEN', id: k, senet: false }); }
  // birkaç gün kendi kendine akar: lig tablosu, şube cirosu ve günlük kayıtlar dolsun
  for (let d = 0; d < 6 && s.phase !== 'over'; d++) {
    let guard = 0;
    while (s.phase === 'playing' && guard++ < 500) {
      if (s.activeEvent) {
        const v = getEventView(s);
        const i = v ? v.choices.findIndex((c) => !c.disabled) : 0;
        s = step(s, { type: 'RESOLVE', choice: Math.max(0, i) });
      } else if (s.negotiation) s = step(s, { type: s.negotiation.result ? 'NEG_CLOSE' : 'NEG_LEAVE' });
      else s = step(s, { type: 'END_DAY' });
    }
    if (s.phase === 'over') break;
    s = step(s, { type: 'START_NEXT_DAY' });
    s.cash = Math.max(s.cash, 1_500_000);
    for (const k of ['zemin', 'isik', 'soyunma', 'kantin'] as const) s.pitch.facilities[k].condition = Math.max(s.pitch.facilities[k].condition, 70);
  }
  return s;
}
