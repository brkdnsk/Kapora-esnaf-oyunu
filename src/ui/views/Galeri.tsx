import { GaleriScene } from '../GaleriScene';
import { useState } from 'react';
import { BriefcaseBusiness, CarFront, CircleCheck, Handshake, KeyRound, Search, Wrench } from 'lucide-react';
import { Ico } from '../icons';
import { BAL, gallery, koleksiyon, kontrat, money, negotiation, pct, round, SELLER_LABEL, staff, type CarOffer, type Vehicle } from '../../engine';
import { Btn, Card, Spark } from '../common';
import { useGame, useS } from '../store';

const STATUS: Record<Vehicle['status'], { label: string; cls: string }> = {
  stokta: { label: 'Galeride', cls: 'info' },
  tamirde: { label: 'Sanayide', cls: 'warn' },
  kaporali: { label: 'Kaporalı', cls: 'warn' },
  satildi: { label: 'Satıldı', cls: 'good' },
};

/** Satıcının anlattığı geçmiş; ekspertizden sonra doğru mu yalan mı belli olur */
function StoryLine({ v }: { v: Vehicle }) {
  if (!v.story) return null;
  const verdict = !v.expertiseDone ? null : v.storyLie ? 'bad' : 'good';
  return (
    <p className={`story-tag ${verdict ?? ''}`}>
      <i>"{v.story}"</i>
      {verdict === 'good' && <b> · Ekspertiz doğruladı</b>}
      {verdict === 'bad' && <b> · Ekspertiz yalanladı, pazarlıkta koz</b>}
      {!verdict && <small> · doğruluğunu ekspertiz söyler</small>}
    </p>
  );
}

function DefectList({ v, repair }: { v: Vehicle; repair?: boolean }) {
  const s = useS();
  const dispatch = useGame((x) => x.dispatch);
  return (
    <>
      {v.revealed.length === 0 && <p className="note">{v.expertiseDone ? 'Ekspertiz temiz.' : 'Gözle görülen kusur yok ama ekspertizsiz bilinmez.'}</p>}
      {v.revealed.map((d) => (
        <div key={d.id} className="defect">
          <div>
            <b>{d.label}</b>
            <small>Değer kaybı {money(d.valueHit)}{d.repairCost <= 0 ? ' · tamir edilemez' : ''}</small>
          </div>
          {repair && d.repairCost > 0 && (
            <div className="defect-a">
              {staff.staffOf(s, 'usta') && (
                <Btn kind="sm primary" onClick={() => dispatch({ type: 'CAR_REPAIR_INHOUSE', id: v.id, defectId: d.id })} disabled={staff.canInHouseRepair(s, v, d)}>
                  Atölye {money(staff.inHouseCost(d))}
                </Btn>
              )}
              <Btn kind="sm" onClick={() => dispatch({ type: 'CAR_REPAIR', id: v.id, defectId: d.id })} disabled={gallery.canRepair(s, v, d.id)}>
                Sanayi {money(gallery.repairPrice(s, d))}
              </Btn>
            </div>
          )}
        </div>
      ))}
    </>
  );
}

function StockCar({ v }: { v: Vehicle }) {
  const s = useS();
  const dispatch = useGame((x) => x.dispatch);
  const visible = gallery.carVisibleValue(v);
  const [open, setOpen] = useState(false);
  const [price, setPrice] = useState(v.listPrice ?? round(visible * 1.03, 1000));
  const [confirmQuick, setConfirmQuick] = useState(false);
  const st = STATUS[v.status];
  const margin = visible - v.boughtFor;

  return (
    <section id={`car-${v.id}`} className={`card car ${open ? 'open' : ''}`}>
      <button className="car-sum" onClick={() => setOpen(!open)}>
        <span className="car-ico"><Ico icon={CarFront} size={22} /></span>
        <div>
          <b>{v.title}{v.nadir && <span className="chip gold nadir">Nadir</span>}</b>
          <small>
            {v.consign && <span className="chip warn">Emanet · {v.consign.untilDay - s.day} gün</span>} {v.km.toLocaleString('tr-TR')} km · {v.listPrice ? `İlanda ${money(v.listPrice)}` : 'İlanda değil'}
          </small>
        </div>
        <div className="car-sum-r">
          <span className={`chip ${st.cls}`}>{st.label}</span>
          <small className={margin >= 0 ? 'good' : 'bad'}>{margin >= 0 ? '+' : ''}{money(margin)}</small>
        </div>
      </button>

      {open && (
        <div className="car-body">
          <dl className="specs">
            <div><dt>Yakıt</dt><dd>{v.fuel}</dd></div>
            <div><dt>Renk</dt><dd>{v.color}</dd></div>
            {v.consign ? (
              <div><dt>Sahibine ({v.consign.owner})</dt><dd>{money(v.consign.payout)} · satınca</dd></div>
            ) : (
              <div><dt>Alış</dt><dd>{money(v.boughtFor)}</dd></div>
            )}
            <div><dt>Elde</dt><dd>{v.daysInStock} gün · {money(BAL.carHoldingCost)}/gün</dd></div>
            <div><dt>Piyasa (temiz)</dt><dd>{money(v.marketValue)}</dd></div>
            <div><dt>Bildiğin değer</dt><dd><b>{money(visible)}</b></dd></div>
          </dl>
          <h4>Ekspertiz {v.expertiseDone ? <Ico icon={CircleCheck} size={14} className="good" /> : <span className="muted">(yapılmadı)</span>}</h4>
          <DefectList v={v} repair />
          {!v.expertiseDone && (
            <div className="row">
              {staff.staffOf(s, 'usta') && (
                <Btn kind="sm grow" onClick={() => dispatch({ type: 'CAR_PEEK', id: v.id })} disabled={staff.canPeek(s, v)}><Ico icon={Wrench} size={15} /> Usta baksın (1 sa)</Btn>
              )}
              <Btn kind="sm grow" onClick={() => dispatch({ type: 'CAR_EXPERTISE', id: v.id })} disabled={gallery.canExpertise(s, v)}>
                <Ico icon={Search} size={15} /> Ekspertiz {money(gallery.expertisePrice(s))} · 2 sa
              </Btn>
            </div>
          )}

          {v.status === 'kaporali' && v.deposit && (
            <p className="note warn">{v.deposit.buyer} {money(v.deposit.amount)} kapora verdi, kalan {money(v.deposit.price - v.deposit.amount)} yarın 13:00'te.</p>
          )}

          {v.status !== 'kaporali' && (
            <>
              <h4>İlan</h4>
              <div className="stepper">
                <Btn onClick={() => setPrice((p) => p - 5000)}>−5B</Btn>
                <div className="stepper-v">
                  <b>{money(price)}</b>
                  <small>%{Math.round((price / visible) * 100)} · günde alıcı ihtimali %{Math.round(gallery.buyerDayChance(s, v, price) * 100)}</small>
                </div>
                <Btn onClick={() => setPrice((p) => p + 5000)}>+5B</Btn>
              </div>
              <div className="row">
                <Btn kind="primary" onClick={() => dispatch({ type: 'CAR_LIST', id: v.id, price })} disabled={gallery.canList(s, v, price)}>
                  {v.listPrice ? 'Fiyatı güncelle' : 'İlana koy'}
                </Btn>
                {v.listPrice && <Btn kind="ghost" onClick={() => dispatch({ type: 'CAR_UNLIST', id: v.id })}>Kaldır</Btn>}
              </div>
              <p className="note">Alıcılar 11:00, 14:00, 17:00 civarı uğrar; pazarlığa oturursun. Tamirdeyken gelmezler.</p>
            </>
          )}

          <OrderDeliver v={v} />
          {v.status === 'stokta' && !v.consign && (
            <div className="quick">
              {!confirmQuick ? (
                <Btn kind="danger ghost wide" onClick={() => setConfirmQuick(true)}>Toptancıya bas (anında nakit)</Btn>
              ) : (
                <div className="confirm">
                  <p>Toptancı Cevdet kusurları bilir ve <b>{money(gallery.quickSellPrice(v))}</b> verir. Emin misin?</p>
                  <div className="row">
                    <Btn kind="danger" onClick={() => dispatch({ type: 'CAR_QUICK_SELL', id: v.id })}>Sat</Btn>
                    <Btn kind="ghost" onClick={() => setConfirmQuick(false)}>Vazgeç</Btn>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}

type OfferSort = 'yeni' | 'firsat' | 'ucuz';
/** Piyasa altı: ilan fiyatı / senin tahminin oranı en düşük olan üstte */
function sortOffers(list: CarOffer[], sort: OfferSort) {
  if (sort === 'yeni') return list;
  const ratio = (o: CarOffer) => o.ask / Math.max(1, gallery.carVisibleValue(o.vehicle));
  return list.slice().sort((a, b) => (sort === 'firsat' ? ratio(a) - ratio(b) : a.ask - b.ask));
}

function OfferCard({ o }: { o: CarOffer }) {
  const s = useS();
  const dispatch = useGame((x) => x.dispatch);
  const v = o.vehicle;
  const visible = gallery.carVisibleValue(v);
  const left = o.expiresDay - s.day;
  return (
    <section className="card offer">
      <div className="offer-h">
        <div>
          <b>{v.title}{v.nadir && <span className="chip gold nadir">Nadir</span>}</b>
          <small>{v.km.toLocaleString('tr-TR')} km · {v.fuel} · {v.color}</small>
        </div>
        <div className="offer-p">
          <b>{money(o.ask)}</b>
          <small>istiyor</small>
        </div>
      </div>
      <div className="chips">
        <span className={`chip ${o.sellerType === 'acil' ? 'warn' : o.sellerType === 'galerici' ? 'info' : ''}`}>{SELLER_LABEL[o.sellerType]}</span>
        {o.acceptsSenet && <span className={`chip ${negotiation.senetOnly(s, o) ? 'info' : ''}`}>{negotiation.senetOnly(s, o) ? 'Senetle alınabilir' : 'Senet olur'}</span>}
        <span className={`chip ${left <= 0 ? 'bad' : ''}`}>{left <= 0 ? 'Bugün son' : 'Yarına kadar'}</span>
        {o.ask <= visible * 0.95 && <span className="chip good">Piyasa altı %{Math.round((1 - o.ask / visible) * 100)}</span>}
      </div>
      <p className="blurb">{o.seller}: {o.blurb}</p>
      <StoryLine v={v} />
      <DefectList v={v} />
      <p className="note">
        Senin tahminin: <b>{money(visible)}</b> <span className={o.ask <= visible ? 'good' : 'bad'}>({pct(o.ask / visible - 1, 0)} ilan)</span>
      </p>
      <div className="row">
        {!v.expertiseDone && staff.staffOf(s, 'usta') && !v.peeked && (
          <Btn kind="sm" onClick={() => dispatch({ type: 'OFFER_PEEK', id: o.id })} disabled={staff.canPeek(s, v)}><Ico icon={Wrench} size={15} /> Usta</Btn>
        )}
        {!v.expertiseDone && (
          <Btn kind="sm" onClick={() => dispatch({ type: 'OFFER_EXPERTISE', id: o.id })} disabled={gallery.canOfferExpertise(s, o)}>
            <Ico icon={Search} size={15} /> Ekspertiz {money(gallery.expertisePrice(s))}
          </Btn>
        )}
        <Btn kind="sm primary grow" onClick={() => dispatch({ type: 'NEG_START_BUY', id: o.id })} disabled={negotiation.canStartBuy(s, o.id)}>
          <Ico icon={Handshake} size={15} /> Pazarlığa otur
        </Btn>
      </div>
      {negotiation.affordBlock(s, o) && <p className="note warn">{negotiation.affordBlock(s, o)}</p>}
    </section>
  );
}

const PAINT: Record<string, string> = { Beyaz: '#f4f1ea', Siyah: '#2b2b2e', 'Gümüş gri': '#b9bcc2', Füme: '#5d6168', Lacivert: '#24365e', Kırmızı: '#c0392b', Bej: '#d8c6a3', Mavi: '#3d7cc9' };
const LOT_TAG: Record<Vehicle['status'], string> = { stokta: '', tamirde: 'Sanayide', kaporali: 'Kaparolu', satildi: '' };

/** Galerinin üstten görünüşü: her araç renginde bir kart, boş yerler kesik çizgi */
function CarLot({ vehicles, capacity }: { vehicles: Vehicle[]; capacity: number }) {
  const slots = Math.max(capacity, vehicles.length);
  return (
    <div className="lot" aria-label="Galeri alanı">
      {Array.from({ length: slots }).map((_, i) => {
        const v = vehicles[i];
        if (!v) return <span key={i} className="lot-slot empty" />;
        const tag = LOT_TAG[v.status] || (v.listPrice ? 'İlanda' : 'Fiyat yok');
        return (
          <button key={v.id} onClick={() => document.getElementById(`car-${v.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })} className={`lot-slot car ${v.status} ${v.listPrice ? 'listed' : ''}`} style={{ ['--paint' as string]: PAINT[v.color] ?? '#999' }}>
            <span className="lot-car"><i className="w f" /><i className="w b" /></span>
            <small>{v.title.split(' ').slice(0, 2).join(' ')}</small>
            <em>{tag}</em>
          </button>
        );
      })}
    </div>
  );
}

export function GaleriView() {
  const s = useS();
  return gallery.galleryOpen(s) ? <GaleriMain /> : <GaleriLocked />;
}

/** İlk iki gün: galeri kapalı, dayın 3. gün devreder */
function GaleriLocked() {
  const s = useS();
  const left = gallery.GALLERY_DAY - s.day;
  const car = s.gallery.vehicles.find((v) => v.status !== 'satildi');
  return (
    <div className="stack">
      <section className="card gl-lock">
        <span className="gl-key"><Ico icon={KeyRound} size={30} /></span>
        <b>Galeri {left === 1 ? 'yarın' : `${left} gün sonra`} senin</b>
        <p>Dayın önce sahayı oturtmanı istiyor. {gallery.GALLERY_DAY}. gün sabahı anahtarları sana verecek.</p>
        {car && <small>Vitrinde bekleyen: <b>{car.title}</b> · {money(car.listPrice ?? car.marketValue)}</small>}
        <small className="muted">O zamana kadar akşam maçlarını doldur, sahaya bakım yap, Cemil'le tanış.</small>
      </section>
    </div>
  );
}

function GaleriMain() {
  const s = useS();
  const [sub, setSub] = useState<'stok' | 'pazar'>('stok');
  const [sort, setSort] = useState<OfferSort>('yeni');
  const markTut = useGame((x) => x.markTut);
  const g = s.gallery;
  const inStock = g.vehicles.filter((v) => v.status !== 'satildi');
  const sold = g.vehicles.filter((v) => v.status === 'satildi');
  const idxChg = g.indexHistory.length > 1 ? g.index / g.indexHistory[g.indexHistory.length - 2] - 1 : 0;
  const full = inStock.length >= g.capacity;

  return (
    <div className="stack">
      <Card className="gal-head">
        <div className="gal-h">
          <div>
            <small>İkinci el piyasası</small>
            <b>{(g.index * 100).toFixed(1).replace('.', ',')}</b>
            <small className={idxChg >= 0 ? 'good' : 'bad'}>{pct(idxChg)} dün</small>
          </div>
          <Spark data={g.indexHistory} w={90} h={30} />
        </div>
        <div className="seg">
          <button className={sub === 'stok' ? 'on' : ''} onClick={() => setSub('stok')}>Stoğum {inStock.length}/{g.capacity}</button>
          <button className={sub === 'pazar' ? 'on' : ''} onClick={() => { setSub('pazar'); markTut('pazar'); }}>Oto pazarı ({g.offers.length})</button>
        </div>
      </Card>

      {sub === 'stok' && (
        <>
          <GaleriScene vehicles={inStock} capacity={g.capacity} />
          {inStock.length === 0 && (
            <Card>
              <p className="note">Galeri boş. Oto pazarından araç bul; acil satılıklar ucuzdur ama ekspertizsiz alma.</p>
            </Card>
          )}
          {inStock.map((v) => <StockCar key={v.id} v={v} />)}
          <AlbumCard />
          {sold.length > 0 && (
            <Card title="Satılanlar">
              <ul className="tx">
                {sold.map((v) => (
                  <li key={v.id}>
                    <span className="muted"><Ico icon={CarFront} size={16} /></span>
                    <span>{v.title}</span>
                    <b className={(v.soldFor ?? 0) >= v.boughtFor ? 'good' : 'bad'}>{money((v.soldFor ?? 0) - v.boughtFor)}</b>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </>
      )}

      {sub === 'pazar' && (
        <>
          {full && <p className="note warn center">Galeri dolu. Yeni araç için önce birini sat.</p>}
          {g.offers.length === 0 && <Card><p className="note">Bugün düzgün ilan yok. Yarın yenileri düşer.</p></Card>}
          {g.offers.length > 1 && (
            <div className="sort-row" role="group" aria-label="Sırala">
              <small>Sırala</small>
              {(['yeni', 'firsat', 'ucuz'] as const).map((k) => (
                <button key={k} className={`chip-btn sm ${sort === k ? 'on' : ''}`} onClick={() => setSort(k)}>
                  {k === 'yeni' ? 'Yeni' : k === 'firsat' ? 'Piyasa altı' : 'En ucuz'}
                </button>
              ))}
            </div>
          )}
          {sortOffers(g.offers, sort).map((o) => <OfferCard key={o.id} o={o} />)}
          <p className="note center">İlanlar her sabah yenilenir. Ekspertiz raporu pazarlıkta koz olur: çıkan kusur kadar fiyat kırılır.</p>
        </>
      )}
    </div>
  );
}

/** Aktif filo siparişine uyan araç: firmaya teslim et */
function OrderDeliver({ v }: { v: Vehicle }) {
  const s = useS();
  const { dispatch, confirm } = useGame();
  const c = kontrat.orderFor(s, v);
  if (!c) return null;
  const why = kontrat.canDeliver(s, c, v);
  const est = kontrat.deliverEstimate(v);
  return (
    <div className="order-deliver">
      <p><Ico icon={BriefcaseBusiness} size={14} /> <b>{c.firm}</b> {c.segment} araç arıyor ({c.got ?? 0}/{c.need}). Firma ≈ <b>{money(est)}</b> verir{(c.got ?? 0) + 1 >= (c.need ?? 1) ? `, üstüne ${money(c.bonus ?? 0)} prim` : ''}.</p>
      <Btn
        kind="primary wide"
        disabled={why}
        onClick={() => confirm({
          title: `${c.firm} firmasına teslim et?`,
          text: `Firma kendi ekspertizine sokar. Gizli kusur çıkarsa fiyattan düşer ve güven sarsılır. Tahmini: ${money(est)}.`,
          ok: 'Teslim et',
          onOk: () => dispatch({ type: 'CONTRACT_DELIVER', id: c.id, vehicleId: v.id }),
        })}
      >
        Siparişe ver
      </Btn>
      {why && <small className="muted">{why}</small>}
    </div>
  );
}

/** Koleksiyon albümü: galeriden geçen nadir modeller */
function AlbumCard() {
  const s = useS();
  const got = koleksiyon.album(s);
  if (!got.length && s.day < 6) return null;
  const next = koleksiyon.MILESTONES.find((m) => m.n > got.length);
  return (
    <Card title="Koleksiyon albümü" right={<small className="muted">{got.length}/{koleksiyon.NADIR.length}</small>}>
      <div className="album">
        {koleksiyon.NADIR.map((n) => {
          const has = got.includes(n.id);
          return (
            <div key={n.id} className={`al-slot ${has ? 'has' : ''}`} title={has ? n.story : 'Henüz görülmedi'}>
              <Ico icon={CarFront} size={18} />
              <small>{has ? n.title.slice(5) : '?'}</small>
            </div>
          );
        })}
      </div>
      <p className="note">{next ? `${next.n}. modelde: ${next.text}` : 'Albüm tamam. Helal olsun!'} Nadir modeller oto pazarına ara sıra düşer; galerine girdiği an albüme yazılır.</p>
    </Card>
  );
}
