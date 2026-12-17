import { useEffect, useRef, useState } from 'react';
import { Footprints, Frown, Handshake, Meh, Repeat2, Smile, Wrench } from 'lucide-react';
import { Ico } from './icons';
import { gallery, money, negotiation as neg, round, staff, type PayMode, type Vehicle } from '../engine';
import { Btn } from './common';
import { useGame, useS } from './store';

const MOOD = (m: number) => <Ico icon={m >= 3 ? Smile : m >= 2 ? Meh : Frown} size={18} className={m >= 3 ? 'good' : m >= 2 ? 'warn' : 'bad'} />;

function TradeCar({ v, value }: { v: Vehicle; value: number }) {
  return (
    <div className="trade">
      <div className="trade-h">
        <span className="ico-tile"><Ico icon={Repeat2} /></span>
        <div>
          <b>Takas: {v.title}</b>
          <small>{v.km.toLocaleString('tr-TR')} km · {v.fuel}</small>
        </div>
        <div className="trade-v">
          <b>{money(value)}</b>
          <small>onun biçtiği</small>
        </div>
      </div>
      <p className="note">
        Senin tahminin {money(gallery.carVisibleValue(v))}.{' '}
        {v.revealed.length ? `Görünen: ${v.revealed.map((d) => d.label).join(', ')}.` : 'Görünen kusur yok.'} Ekspertizsiz takas risklidir.
      </p>
    </div>
  );
}

export function NegotiationSheet() {
  const s = useS();
  const dispatch = useGame((x) => x.dispatch);
  const n = s.negotiation!;
  const their = neg.theirPrice(n);
  const bounds = neg.offerBounds(n);
  const start = n.side === 'alis' ? round(their * 0.92, 1000) : round(their * 1.06, 1000);
  const [amount, setAmount] = useState(start);
  const chatRef = useRef<HTMLDivElement>(null);

  // karşı teklif gelince teklif kutusunu makul bir yere çek
  useEffect(() => {
    setAmount((a) => Math.max(bounds.min, Math.min(bounds.max, a)));
    chatRef.current?.scrollTo({ top: chatRef.current.scrollHeight, behavior: 'smooth' });
  }, [n.messages.length, their]);

  const v = n.side === 'alis' ? s.gallery.offers.find((o) => o.id === n.refId)?.vehicle ?? s.gallery.vehicles.find((x) => x.id === n.refId) : s.gallery.vehicles.find((x) => x.id === n.refId);
  const visible = v ? gallery.carVisibleValue(v) : 0;
  const lastMineShown = n.lastMine !== null ? neg.shownPrice(n, n.lastMine) : null;
  const mid = lastMineShown !== null ? round((lastMineShown + their) / 2, 1000) : null;
  const offerErr = neg.canOffer(s, amount);
  const bump = (d: number) => setAmount((a) => Math.max(bounds.min, Math.min(bounds.max, a + d)));

  const breakdown = (price: number) => {
    if (n.mode === 'senet') {
      const down = round(price * (n.side === 'alis' ? neg.SENET_DOWN_BUY : neg.SENET_DOWN_SELL), 1000);
      return `${money(down)} peşin + ${money(price - down)} senet`;
    }
    if (n.mode === 'takas' && n.trade) return `Araç + ${money(price - n.trade.value)} fark`;
    if (n.mode === 'kapora') return `${money(neg.KAPORA)} kapora, kalanı yarın`;
    return 'Peşin';
  };

  return (
    <div className="overlay">
      <div className="sheet neg">
        <div className="neg-head">
          <span className={`neg-av ${n.side === 'alis' ? 'buy' : 'sell'}`} aria-hidden>
            {n.npc.replace(/\(.*\)/, '').trim().split(' ').map((w) => w[0]).slice(0, 2).join('')}
            <em>{n.side === 'alis' ? 'Alış' : 'Satış'}</em>
          </span>
          <div className="neg-who">
            <b>{n.npc}</b>
            <small>{n.archLabel} · {n.title}</small>
          </div>
          <div className="neg-meter" title="Sabır ve keyif">
            <span className="mood">{MOOD(n.mood)}</span>
            <span className="dots">
              {Array.from({ length: n.maxPatience }).map((_, i) => (
                <i key={i} className={i < n.patience ? 'on' : ''} />
              ))}
            </span>
          </div>
        </div>

        {n.trade && n.mode === 'takas' && <TradeCar v={n.trade.vehicle} value={n.trade.value} />}
        {n.trade && n.mode === 'takas' && !n.result && staff.staffOf(s, 'usta') && !n.trade.vehicle.peeked && (
          <Btn kind="sm" onClick={() => dispatch({ type: 'NEG_PEEK' })} disabled={staff.canPeek(s, n.trade.vehicle)}><Ico icon={Wrench} size={15} /> Takas aracını ustaya göster</Btn>
        )}

        <div className="chat" ref={chatRef}>
          {n.messages.map((m, i) => (
            m.why ? (
              <div key={i} className={`bubble sys why why-${m.why}`}><b>{m.text.split(': ')[0]}</b>{m.text.slice(m.text.indexOf(': ') + 1)}</div>
            ) : <div key={i} className={`bubble ${m.from}`}>{m.text}</div>
          ))}
        </div>

        {!n.result ? (
          <>
            {n.modes.length > 1 && (
              <div className="seg modes">
                {n.modes.map((m: PayMode) => (
                  <button key={m} className={n.mode === m ? 'on' : ''} onClick={() => dispatch({ type: 'NEG_MODE', mode: m })}>
                    {neg.MODE_LABEL[m]}
                  </button>
                ))}
              </div>
            )}
            <div className="neg-prices">
              <div>
                <small>{n.side === 'alis' ? 'Satıcı istiyor' : 'Alıcı veriyor'}{n.final ? ' · son söz' : ''}</small>
                <b>{money(their)}</b>
                <small>{breakdown(their)}</small>
              </div>
              <div>
                <small>Bildiğin değer</small>
                <b className="muted">{money(visible)}</b>
                <small>{n.side === 'satis' && v ? `Alış: ${money(v.boughtFor)}` : `Kasa: ${money(s.cash)}`}</small>
              </div>
            </div>

            <div className="offer-box">
              <small>Senin teklifin</small>
              <div className="offer-step">
                <button onClick={() => bump(-5000)}>−5B</button>
                <button onClick={() => bump(-1000)}>−1B</button>
                <b>{money(amount)}</b>
                <button onClick={() => bump(1000)}>+1B</button>
                <button onClick={() => bump(5000)}>+5B</button>
              </div>
              {mid !== null && mid !== their && (
                <button className="link" onClick={() => setAmount(mid)}>Ortası: {money(mid)}</button>
              )}
            </div>

            <div className="neg-actions">
              <Btn kind="primary" onClick={() => dispatch({ type: 'NEG_OFFER', amount })} disabled={offerErr}>
                {offerErr ?? `Teklif ver`}
              </Btn>
              <Btn onClick={() => dispatch({ type: 'NEG_ACCEPT' })} disabled={neg.canAcceptTheirs(s)}>
                Kabul: {money(their)}
              </Btn>
              <Btn kind="ghost" onClick={() => dispatch({ type: 'NEG_LAST_PRICE' })} disabled={n.askedLast ? 'Sordun zaten' : n.lastMine === null ? 'Önce bir teklif ver' : n.patience <= 1 ? 'Sabrı kalmadı' : null}>
                "Son oluru ne?"
              </Btn>
              <Btn kind="ghost danger" onClick={() => dispatch({ type: 'NEG_LEAVE' })}>Kalk</Btn>
            </div>
            <p className="note center">Sert teklif keyfini kaçırır; sabrı biterse masadan kalkar. Son sözün altına inersen gider.</p>
          </>
        ) : (
          <div className={`neg-result ${n.result}`}>
            <b><Ico icon={n.result === 'deal' ? Handshake : Footprints} size={20} /> {n.result === 'deal' ? `Anlaşma: ${money(n.dealPrice ?? 0)}` : 'Anlaşma olmadı'}</b>
            <Btn kind="primary big" onClick={() => dispatch({ type: 'NEG_CLOSE' })}>Tamam</Btn>
          </div>
        )}
      </div>
    </div>
  );
}
