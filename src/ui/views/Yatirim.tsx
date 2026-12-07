import { BAL, market, money, pct } from '../../engine';
import { CandlestickChart, Coins } from 'lucide-react';
import { Ico } from '../icons';
import { Btn, Card, Spark } from '../common';
import { useGame, useS } from '../store';

export function YatirimView() {
  const s = useS();
  const dispatch = useGame((x) => x.dispatch);
  const m = s.market;
  const gBuy = market.goldBuyPrice(s);
  const gSell = market.goldSellPrice(s);
  const gChg = m.goldPrice / m.goldPrev - 1;
  const goldPL = m.goldGrams ? m.goldGrams * gSell - m.goldGrams * m.goldAvgCost : 0;
  const pending = m.pending.reduce((a, p) => a + p.amount, 0);
  const open = market.isSessionOpen(s);

  return (
    <div className="stack">
      <Card title={<><Ico icon={Coins} size={17} /> Gram altın</>} right={<span className={`chip ${market.isJewelerOpen(s) ? 'good' : 'muted'}`}>Kuyumcu {market.isJewelerOpen(s) ? 'açık' : 'kapalı'}</span>}>
        <div className="asset-row">
          <div>
            <small>Alış / Satış</small>
            <b>{money(gBuy)} / {money(gSell)}</b>
            <small className={gChg >= 0 ? 'good' : 'bad'}>{pct(gChg)} dün</small>
          </div>
          <Spark data={m.goldHistory} />
        </div>
        <p className="note">
          Elinde <b>{m.goldGrams} gr</b>
          {m.goldGrams > 0 && <> · K/Z <b className={goldPL >= 0 ? 'good' : 'bad'}>{money(goldPL)}</b></>}. Makas %{(BAL.goldSpread * 100).toFixed(1).replace('.', ',')}. Altın anında nakde döner, senet gecesi can simidi.
        </p>
        <div className="row wrap">
          {[5, 10].map((g) => (
            <Btn key={g} kind="sm" onClick={() => dispatch({ type: 'GOLD_BUY', grams: g })} disabled={market.canBuyGold(s, g)}>+{g} gr</Btn>
          ))}
          <Btn kind="sm ghost" onClick={() => dispatch({ type: 'GOLD_SELL', grams: Math.min(5, m.goldGrams) })} disabled={market.canSellGold(s, Math.min(5, m.goldGrams))}>−5 gr</Btn>
          <Btn kind="sm ghost" onClick={() => dispatch({ type: 'GOLD_SELL', grams: m.goldGrams })} disabled={market.canSellGold(s, m.goldGrams)}>Hepsini boz</Btn>
        </div>
      </Card>

      <Card title={<><Ico icon={CandlestickChart} size={17} /> Borsa</>} right={<span className={`chip ${open ? 'good' : 'muted'}`}>Seans {open ? 'açık' : 'kapalı'} · 10–18</span>}>
        <p className="note">Kurgusal şirketler. Fiyatlar gün sonunda değişir, günlük ±%10 limit. Satışta para <b>T+2</b> gün sonra kasaya girer{pending ? ` (bekleyen ${money(pending)})` : ''}. Kahve tüyolarına dikkat.</p>
        <ul className="stocks">
          {m.stocks.map((st) => {
            const chg = st.price / st.prevClose - 1;
            const h = m.holdings[st.ticker];
            const lot = Math.max(1, Math.floor(10000 / st.price));
            return (
              <li key={st.ticker}>
                <div className="stk-h">
                  <div>
                    <b>{st.ticker}</b>
                    <small>{st.name}</small>
                  </div>
                  <Spark data={st.history} w={64} />
                  <div className="stk-p">
                    <b>{st.price.toFixed(2).replace('.', ',')} ₺</b>
                    <small className={chg >= 0 ? 'good' : 'bad'}>{pct(chg)}</small>
                  </div>
                </div>
                {h && (
                  <p className="note">
                    {h.qty} lot · maliyet {h.avgCost.toFixed(2).replace('.', ',')} · K/Z{' '}
                    <b className={st.price >= h.avgCost ? 'good' : 'bad'}>{money(h.qty * (st.price - h.avgCost))}</b>
                  </p>
                )}
                <div className="row">
                  <Btn kind="sm" onClick={() => dispatch({ type: 'STOCK_BUY', ticker: st.ticker, qty: lot })} disabled={market.canBuyStock(s, st.ticker, lot)}>
                    Al {lot} lot (~{money(lot * st.price)})
                  </Btn>
                  {h && (
                    <Btn kind="sm ghost" onClick={() => dispatch({ type: 'STOCK_SELL', ticker: st.ticker, qty: h.qty })} disabled={market.canSellStock(s, st.ticker, h.qty)}>
                      Hepsini sat
                    </Btn>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      </Card>
      <Card title="Yan işler">
        <p className="note">Aracılık komisyonu, şirket turnuvası gibi fırsatlar gün içinde kart olarak gelir. Esnaf güvenin yüksekse daha çok tutar.</p>
      </Card>
    </div>
  );
}
