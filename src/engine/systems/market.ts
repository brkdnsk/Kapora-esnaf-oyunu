import { money } from '../format';
import { addCash, log } from '../helpers';
import type { GameState, Market } from '../types';

/**
 * Borsa ve altın oyundan kaldırıldı (panel kararı S1). Tip ve kayıt uyumu için
 * boş bir piyasa durumu tutulur; eski kayıtlardaki hisse ve altın sabah nakde çevrilir.
 */
export function initMarket(): Market {
  return { stocks: [], holdings: {}, goldPrice: 4150, goldPrev: 4150, goldHistory: [4150], goldGrams: 0, goldAvgCost: 0, pending: [] };
}

/** Eski kayıtlar için: elde kalan hisse ve altının değeri (net durumda sayılır) */
export function portfolioValue(s: GameState) {
  const m = s.market;
  if (!m) return 0;
  let v = (m.goldGrams ?? 0) * m.goldPrice * 0.99;
  for (const [t, h] of Object.entries(m.holdings ?? {})) v += h.qty * (m.stocks.find((x) => x.ticker === t)?.price ?? 0);
  return v + (m.pending ?? []).reduce((a, p) => a + p.amount, 0);
}

/** Sabah: eski kayıttan kalan yatırım varsa bir kez nakde çevrilir */
export function closeMarket(s: GameState) {
  const m = s.market;
  if (!m) return;
  const v = Math.round(portfolioValue(s));
  if (v > 0) {
    addCash(s, v, 'diger', 'Borsa ve altın bozduruldu');
    log(s, `Çarşıda borsa ve kuyumcu işi kapandı; elindeki hisse ve altın ${money(v)} olarak kasaya geçti.`, 'info');
  }
  s.market = initMarket();
}
