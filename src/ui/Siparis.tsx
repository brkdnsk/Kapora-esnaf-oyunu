import { BriefcaseBusiness, CalendarClock, Truck, X } from 'lucide-react';
import { kontrat, money, type Contract } from '../engine';
import { Btn } from './common';
import { Ico } from './icons';
import { useGame, useS } from './store';

/** Sipariş panosu: kurumsal teklifler ve süren anlaşmalar */
export function SiparisCard() {
  const s = useS();
  const list = kontrat.contracts(s);
  if (!list.length) return null;
  return (
    <section className="card siparis">
      <div className="hub-head">
        <div>
          <small>Sipariş panosu</small>
          <b>Kurumsal anlaşmalar</b>
        </div>
        {kontrat.offers(s).length > 0 && <span className="chip gold">{kontrat.offers(s).length} yeni</span>}
      </div>
      {list.map((c) => <ContractRow key={c.id} c={c} />)}
    </section>
  );
}

function ContractRow({ c }: { c: Contract }) {
  const s = useS();
  const { dispatch, confirm, setTab } = useGame();
  const offer = c.status === 'teklif';
  const why = offer ? kontrat.canAccept(s, c) : null;
  const saat = c.kind === 'saat';
  return (
    <div className={`kt ${offer ? 'offer' : 'live'}`}>
      <div className="kt-h">
        <span className="kt-ico"><Ico icon={saat ? CalendarClock : Truck} size={18} /></span>
        <div>
          <b>{c.firm}</b>
          <small>
            {saat
              ? `${kontrat.wdName(c.wd!)} ${c.hour}:00 · maç başı ${money(c.price!)} · ${offer ? `${kontrat.SAAT_WEEKS} hafta` : `${c.weeksLeft} hafta kaldı`}`
              : `${c.need} adet ${c.segment} araç · ${c.got ?? 0}/${c.need} teslim · son gün ${c.untilDay}`}
          </small>
        </div>
        {offer && <small className="kt-tag">{c.offerUntil > s.day ? 'Yarına kadar' : 'Bugün son'}</small>}
      </div>
      <p className="kt-t">
        {saat
          ? offer
            ? 'Her hafta aynı akşam gelirler, iptal etmezler. O saati başka takıma veremezsin; bozarsan iki maç parası ceza.'
            : 'Saat her hafta otomatik yazılır. Dolu olursa en yakın boş akşam saatine kaydırılır.'
          : offer
            ? `Firma kendi ekspertiziyle alır: aracın gerçek değeri +%5. Hepsini zamanında verirsen ${money(c.bonus ?? 0)} prim.`
            : `Galeride uygun araç olunca "Siparişe ver" düğmesi çıkar. Tamamlarsan ${money(c.bonus ?? 0)} prim.`}
      </p>
      <div className="kt-a">
        {offer ? (
          <>
            <Btn kind="sm primary" disabled={why} onClick={() => dispatch({ type: 'CONTRACT_ACCEPT', id: c.id })}>
              <Ico icon={BriefcaseBusiness} size={13} /> Anlaş
            </Btn>
            <Btn kind="sm ghost" onClick={() => dispatch({ type: 'CONTRACT_DECLINE', id: c.id })}>Geç</Btn>
          </>
        ) : (
          <>
            {!saat && <Btn kind="sm" onClick={() => setTab('galeri')}><Ico icon={Truck} size={13} /> Galeriye bak</Btn>}
            <Btn
              kind="sm ghost"
              onClick={() => confirm({
                title: `${c.firm} anlaşmasını boz?`,
                text: `${kontrat.cancelPenalty(c) ? `${money(kontrat.cancelPenalty(c))} ceza öder, ` : ''}esnaf güveninden 3 puan kaybedersin.`,
                ok: 'Boz',
                danger: true,
                onOk: () => dispatch({ type: 'CONTRACT_CANCEL', id: c.id }),
              })}
            >
              <Ico icon={X} size={13} /> Boz
            </Btn>
          </>
        )}
      </div>
      {why && <small className="kt-why">{why}</small>}
    </div>
  );
}
