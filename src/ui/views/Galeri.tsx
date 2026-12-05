import { useState } from 'react';
import { BAL, gallery, money, round, type Vehicle } from '../../engine';
import { Btn, Card } from '../common';
import { useGame, useS } from '../store';

const STATUS: Record<Vehicle['status'], string> = { stokta: 'Galeride', tamirde: 'Sanayide', kaporali: 'Kaporalı', satildi: 'Satıldı' };

function CarCard({ v }: { v: Vehicle }) {
  const s = useS();
  const dispatch = useGame((x) => x.dispatch);
  const visible = gallery.carVisibleValue(v);
  const [price, setPrice] = useState(v.listPrice ?? round(visible * 1.02, 1000));
  const [confirmQuick, setConfirmQuick] = useState(false);

  if (v.status === 'satildi')
    return (
      <Card title={v.title} right={<span className="chip good">Satıldı</span>}>
        <p className="big-num good">{money(v.soldFor ?? 0)}</p>
        <p className="note">Alış: {money(v.boughtFor)} · {v.daysInStock} gün elde kaldı.</p>
      </Card>
    );

  return (
    <Card title={v.title} right={<span className={`chip ${v.status === 'stokta' ? 'info' : 'warn'}`}>{STATUS[v.status]}</span>}>
      <div className="car-visual">🚘</div>
      <dl className="specs">
        <div><dt>Kilometre</dt><dd>{v.km.toLocaleString('tr-TR')}</dd></div>
        <div><dt>Yakıt</dt><dd>{v.fuel}</dd></div>
        <div><dt>Renk</dt><dd>{v.color}</dd></div>
        <div><dt>Elde</dt><dd>{v.daysInStock} gün</dd></div>
        <div><dt>Piyasa (temiz)</dt><dd>{money(v.marketValue)}</dd></div>
        <div><dt>Bildiğin değer</dt><dd><b>{money(visible)}</b></dd></div>
      </dl>

      <div className="defects">
        <h4>Ekspertiz {v.expertiseDone ? '✓' : <span className="muted">(yapılmadı)</span>}</h4>
        {v.revealed.length === 0 && <p className="note">{v.expertiseDone ? 'Bilinen kusur yok.' : 'Gözle görülen bir şey yok… ama kim bilir?'}</p>}
        {v.revealed.map((d) => (
          <div key={d.id} className="defect">
            <div>
              <b>{d.label}</b>
              <small>Değer kaybı {money(d.valueHit)}</small>
            </div>
            <Btn kind="sm" onClick={() => dispatch({ type: 'CAR_REPAIR', id: v.id, defectId: d.id })} disabled={gallery.canRepair(s, v, d.id)}>
              Tamir {money(d.repairCost)}
            </Btn>
          </div>
        ))}
        {!v.expertiseDone && (
          <Btn onClick={() => dispatch({ type: 'CAR_EXPERTISE', id: v.id })} disabled={gallery.canExpertise(s, v)}>
            🔍 Ekspertize götür · {money(BAL.expertiseCost)} · 2 saat
          </Btn>
        )}
      </div>

      {v.status === 'kaporali' && v.deposit && (
        <p className="note warn">
          {v.deposit.buyer} {money(v.deposit.amount)} kapora verdi, kalan {money(v.deposit.price - v.deposit.amount)} yarın 13:00'te.
        </p>
      )}

      {v.status !== 'kaporali' && (
        <div className="listing">
          <h4>İlan {v.listPrice ? <span className="chip info">Yayında: {money(v.listPrice)}</span> : <span className="chip muted">Yayında değil</span>}</h4>
          <div className="stepper">
            <Btn onClick={() => setPrice((p) => p - 5000)}>−5B</Btn>
            <div className="stepper-v">
              <b>{money(price)}</b>
              <small>%{Math.round((price / visible) * 100)} · {price / visible > 1.06 ? 'Alıcı zor gelir' : price / visible < 0.96 ? 'Hızlı satar' : 'Makul'}</small>
            </div>
            <Btn onClick={() => setPrice((p) => p + 5000)}>+5B</Btn>
          </div>
          <div className="row">
            <Btn kind="primary" onClick={() => dispatch({ type: 'CAR_LIST', id: v.id, price })} disabled={gallery.canList(s, v, price)}>
              {v.listPrice ? 'Fiyatı güncelle' : 'İlana koy'}
            </Btn>
            {v.listPrice && <Btn kind="ghost" onClick={() => dispatch({ type: 'CAR_UNLIST', id: v.id })}>İlandan kaldır</Btn>}
          </div>
          <p className="note">Alıcılar 11:00, 14:00 ve 17:00 civarı uğrar. Tamirdeyken gelmezler.</p>
        </div>
      )}

      {v.status === 'stokta' && (
        <div className="quick">
          {!confirmQuick ? (
            <Btn kind="danger ghost" onClick={() => setConfirmQuick(true)}>
              Toptancıya bas (anında nakit)
            </Btn>
          ) : (
            <div className="confirm">
              <p>Toptancı Cevdet aracı görür, kusurları bilir ve <b>{money(gallery.quickSellPrice(v))}</b> verir. Emin misin?</p>
              <div className="row">
                <Btn kind="danger" onClick={() => dispatch({ type: 'CAR_QUICK_SELL', id: v.id })}>Sat</Btn>
                <Btn kind="ghost" onClick={() => setConfirmQuick(false)}>Vazgeç</Btn>
              </div>
            </div>
          )}
        </div>
      )}
    </Card>
  );
}

export function GaleriView() {
  const s = useS();
  return (
    <div className="stack">
      {s.gallery.vehicles.map((v) => (
        <CarCard key={v.id} v={v} />
      ))}
      <Card title="Araç alımı">
        <p className="note">Oto pazarından araç alma, takas ve senetli satış bir sonraki sürümde geliyor. Şimdilik elindeki sedanı en iyi fiyata çevir.</p>
      </Card>
    </div>
  );
}
