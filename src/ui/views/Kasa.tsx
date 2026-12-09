import { clock, finance, money, signedMoney } from '../../engine';
import { Btn, Card, NetChart } from '../common';
import { useGame, useS } from '../store';

export function KasaView() {
  const s = useS();
  const dispatch = useGame((x) => x.dispatch);
  const confirm = useGame((x) => x.confirm);
  const borc = finance.openNotes(s, 'borc');
  const alacak = finance.openNotes(s, 'alacak');
  const today = s.ledger.tx.filter((t) => t.day === s.day).slice().reverse();
  const nw = finance.netWorth(s);
  return (
    <div className="stack">
      <Card title="Durum">
        <div className="kpis">
          <div><small>Kasa</small><b>{money(s.cash)}</b></div>
          <div><small>Toplam borç</small><b className="bad">{money(finance.totalDebt(s))}</b></div>
          <div><small>Alacak</small><b className="good">{money(finance.totalReceivable(s))}</b></div>
          <div><small>Net durum</small><b className={nw >= 0 ? 'good' : 'bad'}>{money(nw)}</b></div>
        </div>
        <p className="note">
          Protesto: <b className={s.protests ? 'bad' : ''}>{s.protests}/2</b>. İkinci protesto icra demek. Senetler gece 24:00'te kasadan otomatik ödenir.
        </p>
      </Card>

      <Card title="Gidişat" right={<small className="muted">gün sonu net durum</small>}>
        <NetChart data={[...(s.netHist ?? []), Math.round(nw)]} />
        <div className="chart-foot">
          <small>{s.netHist?.length ? `1. gün: ${money(s.netHist[0])}` : 'Bugün'}</small>
          <small className="goal-line">hedef: 0 üstü</small>
          <small>Şu an: <b className={nw >= 0 ? 'good' : 'bad'}>{money(nw)}</b></small>
        </div>
      </Card>

      <Card title="Borç senetleri">
        {borc.length === 0 && <p className="note good">Açık borcun yok. Helal olsun.</p>}
        <ul className="notes">
          {borc.map((n) => {
            const d = n.dueDay - s.day;
            return (
              <li key={n.id} className={d <= 0 ? 'due' : d <= 2 ? 'soon' : ''}>
                <div>
                  <b>{n.counterparty}</b>
                  <small>{n.reason}{n.protested ? ' · protestolu' : ''}{n.rescheduled ? ` · ${n.rescheduled}× ertelendi` : ''}</small>
                </div>
                <div className="note-r">
                  <b>{money(n.amount)}</b>
                  <small>{d <= 0 ? 'BUGÜN' : `${n.dueDay}. gün (${d}g)`}</small>
                  <Btn kind="sm ghost" onClick={() => dispatch({ type: 'NOTE_PAY', id: n.id })} disabled={finance.canPayNote(s, n)}>Erken öde</Btn>
                </div>
              </li>
            );
          })}
        </ul>
      </Card>

      <Card title="Alacaklar">
        {alacak.length === 0 && <p className="note">Kimseden alacağın yok. Senetle araç satınca burada görünür; nakit sıkışınca sarrafa kırdırabilirsin.</p>}
        <ul className="notes">
          {alacak.map((n) => (
            <li key={n.id}>
              <div>
                <b>{n.counterparty}</b>
                <small>{n.reason} · risk %{Math.round(n.defaultRisk * 100)}</small>
              </div>
              <div className="note-r">
                <b className="good">{money(n.amount)}</b>
                <small>{n.dueDay}. gün</small>
                <Btn
                  kind="sm ghost"
                  disabled={finance.canDiscount(s, n)}
                  onClick={() =>
                    confirm({
                      title: 'Senedi kırdır',
                      text: `${finance.DISCOUNTER} ${n.counterparty} senedini şimdi alır: ${money(n.amount)} yerine ${money(finance.discountCash(s, n))} nakit (%${Math.round(finance.discountRate(s, n) * 100)} iskonto). Ödenmeme riski artık sarrafın. 20 dakika sürer.`,
                      ok: `${money(finance.discountCash(s, n))} al`,
                      onOk: () => dispatch({ type: 'NOTE_DISCOUNT', id: n.id }),
                    })
                  }
                >
                  Kırdır
                </Btn>
              </div>
            </li>
          ))}
        </ul>
      </Card>

      <Card title="Bugünün kasa hareketleri">
        {today.length === 0 && <p className="note">Henüz hareket yok.</p>}
        <ul className="tx">
          {today.map((t, i) => (
            <li key={i}>
              <time>{clock(t.minute)}</time>
              <span>{t.text}</span>
              <b className={t.amount >= 0 ? 'good' : 'bad'}>{signedMoney(t.amount)}</b>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
