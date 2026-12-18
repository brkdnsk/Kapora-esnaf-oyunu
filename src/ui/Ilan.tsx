import { CalendarDays, Fuel, Gauge, Handshake, Palette, Search, Star, Wrench, X } from 'lucide-react';
import { gallery, ilan, money, negotiation, SELLER_LABEL, staff, type CarOffer } from '../engine';
import { Btn } from './common';
import { CarSide, PAINT } from './GaleriScene';
import { Ico } from './icons';
import { useGame, useS } from './store';

/** İlandaki aracın çizimi: bilinen kusurlar gövdede işaretli, pert araç ezik */
function IlanCar({ o }: { o: CarOffer }) {
  const v = o.vehicle;
  const dents = v.revealed.filter((d) => d.part === 'kaporta' || d.part === 'boya').slice(0, 3);
  const spots = [[30, 14], [62, 17], [82, 19]];
  return (
    <svg className="ilan-car" viewBox="0 0 120 52" aria-hidden>
      <rect x="0" y="40" width="120" height="12" fill="var(--panel-2)" />
      <path d="M0,40 H120" stroke="var(--card-line)" strokeWidth="1" />
      <g transform="translate(12 8)">
        <CarSide paint={PAINT[v.color] ?? '#999'} nadir={!!v.nadir} />
        {v.pert && <path d="M84,13 L93,16 L92,26 L86,24 L88,19 Z" fill="#3a3a3a" opacity=".75" />}
        {dents.map((d, i) => (
          <circle key={d.id} cx={spots[i][0]} cy={spots[i][1]} r="3.2" fill="none" stroke={d.part === 'boya' ? '#f3c94b' : '#ff6355'} strokeWidth="1.3" strokeDasharray="2 1.2" />
        ))}
      </g>
    </svg>
  );
}

/** Oto pazarı ilanı: araç, künye, satıcının notu ve fırsat ipuçları */
export function IlanSheet({ o, onClose }: { o: CarOffer; onClose: () => void }) {
  const s = useS();
  const dispatch = useGame((x) => x.dispatch);
  const live = s.gallery.offers.find((x) => x.id === o.id) ?? o;
  const v = live.vehicle;
  const f = ilan.firsat(live);
  const visible = gallery.carVisibleValue(v);
  const tips = ilan.tips(s, live);
  const gone = !s.gallery.offers.some((x) => x.id === o.id);
  return (
    <div className="overlay top" onClick={onClose}>
      <div className="sheet ilan" onClick={(e) => e.stopPropagation()}>
        <header className="ilan-h">
          <span className={`chip ${live.sellerType === 'acil' ? 'warn' : live.sellerType === 'galerici' ? 'info' : ''}`}>{SELLER_LABEL[live.sellerType]}</span>
          <span className={`ilan-firsat f${f.stars}`} aria-label={`Fırsat: ${f.label}`}>
            {[1, 2, 3].map((i) => <Ico key={i} icon={Star} size={13} className={i <= f.stars ? 'on' : ''} />)} {f.label}
          </span>
          <button className="icon-btn" onClick={onClose} aria-label="Kapat"><Ico icon={X} size={18} /></button>
        </header>
        <IlanCar o={live} />
        <h2 className="ilan-t">{v.title}{v.nadir && <span className="chip gold nadir">Nadir</span>}{v.pert && <span className="chip bad nadir">Pert</span>}</h2>
        <div className="ilan-price">
          <div><small>İstenen</small><b>{money(live.ask)}</b></div>
          <div><small>Senin tahminin</small><b>{money(visible)}</b></div>
        </div>
        <ul className="ilan-spec">
          <li><Ico icon={CalendarDays} size={14} /> {v.year}</li>
          <li><Ico icon={Gauge} size={14} /> {v.km.toLocaleString('tr-TR')} km</li>
          <li><Ico icon={Fuel} size={14} /> {v.fuel}</li>
          <li><Ico icon={Palette} size={14} /> {v.color}</li>
        </ul>
        <blockquote className="ilan-note">
          <b>{live.seller}</b> {live.blurb}
          {v.story && <i> "{v.story}"</i>}
        </blockquote>
        {v.revealed.length > 0 && (
          <ul className="ilan-defects">
            {v.revealed.map((d) => <li key={d.id} className={d.repairCost > 0 ? '' : 'perm'}>{d.label}</li>)}
          </ul>
        )}
        <h4 className="mini-h">İpuçları</h4>
        <ul className="ilan-tips">
          {tips.map((t, i) => <li key={i} className={t.tone}>{t.text}</li>)}
        </ul>
        {gone ? <p className="note warn">Bu ilan kalktı.</p> : (
          <div className="row">
            {!v.expertiseDone && staff.staffOf(s, 'usta') && !v.peeked && (
              <Btn kind="sm" onClick={() => dispatch({ type: 'OFFER_PEEK', id: live.id })} disabled={staff.canPeek(s, v)}><Ico icon={Wrench} size={15} /> Usta</Btn>
            )}
            {!v.expertiseDone && (
              <Btn kind="sm" onClick={() => dispatch({ type: 'OFFER_EXPERTISE', id: live.id })} disabled={gallery.canOfferExpertise(s, live)}>
                <Ico icon={Search} size={15} /> Ekspertiz {money(gallery.expertisePrice(s))}
              </Btn>
            )}
            <Btn kind="sm primary grow" onClick={() => { onClose(); dispatch({ type: 'NEG_START_BUY', id: live.id }); }} disabled={negotiation.canStartBuy(s, live.id)}>
              <Ico icon={Handshake} size={15} /> Pazarlığa otur
            </Btn>
          </div>
        )}
        {!gone && negotiation.affordBlock(s, live) && <p className="note warn">{negotiation.affordBlock(s, live)}</p>}
      </div>
    </div>
  );
}
