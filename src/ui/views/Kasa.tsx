import { arsa, clock, finance, money, moneyShort, signedMoney } from '../../engine';
import { Btn, Card, NetChart } from '../common';
import { useGame, useS } from '../store';
import { isOpen } from '../unlocks';

export function KasaView() {
  const s = useS();
  const dispatch = useGame((x) => x.dispatch);
  const confirm = useGame((x) => x.confirm);
  const borc = finance.openNotes(s, 'borc');
  const alacak = finance.openNotes(s, 'alacak');
  const today = s.ledger.tx.filter((t) => t.day === s.day).slice().reverse();
  const free = finance.freeCash(s, 7);
  const nw = finance.netWorth(s);
  return (
    <div className="stack">
      <Card title="Durum">
        <div className="kpis">
          <div><small>Kasa</small><b>{money(s.cash)}</b></div>
          <div><small>Toplam borç</small><b className={finance.totalDebt(s) > 0 ? 'bad' : 'good'}>{money(finance.totalDebt(s))}</b></div>
          <div><small>Alacak</small><b className="good">{money(finance.totalReceivable(s))}</b></div>
          <div><small>Net durum</small><b className={nw >= 0 ? 'good' : 'bad'}>{money(nw)}</b></div>
        </div>
        <div className="free-row">
          <span><b>{free < 0 ? 'Bu hafta açık var' : 'Boşta kalan'}</b><small>Kasadan 7 günün senetleri ayrılınca. Harcarken buna bak.</small></span>
          <b className={free < 0 ? 'bad' : 'good'}>{money(free)}</b>
        </div>
        <p className="note">
          Protesto: <b className={s.protests ? 'bad' : ''}>{s.protests}/2</b>. İkinci protesto icra demek. Senetler gece 24:00'te kasadan otomatik ödenir.
        </p>
      </Card>

      {isOpen(s, 'gidisat') && <Card title="Gidişat" right={<small className="muted">gün sonu net durum</small>}>
        <NetChart data={[...(s.netHist ?? []), Math.round(nw)]} />
        <div className="chart-foot">
          <small>{s.netHist?.length ? `1. gün: ${money(s.netHist[0])}` : 'Bugün'}</small>
          <small className="goal-line">hedef: 0 üstü</small>
          <small>Şu an: <b className={nw >= 0 ? 'good' : 'bad'}>{money(nw)}</b></small>
        </div>
      </Card>}

      <ArsaCard />

      <Card title="Borç senetleri">
        {borc.length === 0 && <p className="note good">Açık borcun yok. Helal olsun.</p>}
        {borc.length > 0 && <p className="note top">Senet, günü yazılı borçtur. Günü gelince gece 24:00'te kasadan kendiliğinden düşer; kasa yetmezse protesto olur. Gününden önce kapatabilir ya da erteleyebilirsin.</p>}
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

      {isOpen(s, 'alacak') && <Card title="Alacaklar">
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
      </Card>}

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

/** Saha arsası: kira mı, tapu mu? */
function ArsaCard() {
  const s = useS();
  const dispatch = useGame((x) => x.dispatch);
  const confirm = useGame((x) => x.confirm);
  if (s.day < 8 && !arsa.share(s)) return null;
  const sh = arsa.share(s);
  const idx = arsa.landIndex(s);
  const trend = idx - arsa.landIndex(s, s.day - 7);
  const rentNow = Math.round(finance.rentToday(s));
  const why = arsa.canBuy(s);
  const step = arsa.stepPrice(s);
  return (
    <Card title="Saha arsası" right={<small className="muted">{sh >= 1 ? 'Tapu senin' : sh > 0 ? 'Yarı hisse senin' : 'Kiradasın'}</small>}>
      <div className="kpis">
        <div><small>Arsanın değeri</small><b>{moneyShort(arsa.fullPrice(s))}</b></div>
        <div><small>Son 7 gün</small><b className={trend >= 0 ? 'good' : 'bad'}>{trend >= 0 ? '+' : '−'}%{Math.abs(trend * 100).toLocaleString('tr-TR', { maximumFractionDigits: 1 })}</b></div>
        <div><small>Günlük kira</small><b className={rentNow ? 'bad' : 'good'}>{rentNow ? money(rentNow) : 'Yok'}</b></div>
        <div><small>Hissen</small><b>%{Math.round(sh * 100)}</b></div>
      </div>
      <p className="note">
        {sh >= 1
          ? 'Kira ödemiyorsun; arsa net durumuna değeriyle eklenir ve yavaş yavaş değer kazanır.'
          : `Yarı hisse ${money(step)}: kira yarıya iner. Bugünkü kirayla kendini ${Math.round(step / Math.max(1, rentNow / (1 - sh) / 2))} günde öder; arsa da değer kazanır.`}
      </p>
      <div className="row">
        {sh < 1 && (
          <Btn kind="primary" disabled={why} onClick={() => confirm({ title: sh ? 'Arsanın kalanını al?' : 'Arsanın yarısını al?', text: `${money(step)} kasadan çıkar. Hisse net durumuna değeriyle eklenir; değeri inip çıkabilir.`, ok: 'Tapuyu al', onOk: () => dispatch({ type: 'ARSA_BUY' }) })}>
            {sh ? 'Kalan yarıyı al' : 'Yarı hisse al'} · {moneyShort(step)}
          </Btn>
        )}
        {sh > 0 && (
          <Btn kind="ghost" onClick={() => confirm({ title: 'Yarı hisseyi sat?', text: `${money(arsa.sellPrice(s))} gelir (%${Math.round(arsa.SELL_CUT * 100)} masraf). Kira yeniden artar.`, ok: 'Sat', danger: true, onOk: () => dispatch({ type: 'ARSA_SELL' }) })}>
            Yarı hisse sat
          </Btn>
        )}
      </div>
      {why && sh < 1 && why !== 'Kasada yeterli para yok' && <small className="muted">{why}</small>}
    </Card>
  );
}
