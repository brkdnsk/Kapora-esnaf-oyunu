import { Handshake, Megaphone, Shirt } from 'lucide-react';
import { money, sponsor } from '../engine';
import type { SponsorDeal, SponsorSlot } from '../engine/systems/sponsor';
import { Btn } from './common';
import { Ico } from './icons';
import { sfx } from './sfx';
import { useGame, useS } from './store';

/** Sponsor panosu: pankart (ve kulüp varsa forma) için teklifler ve süren anlaşmalar */
export function SponsorCard() {
  const s = useS();
  if (s.day < sponsor.SPONSOR_DAY && !s.sponsor) return null;
  const slots: SponsorSlot[] = s.club ? ['pankart', 'forma'] : ['pankart'];
  const nOffers = s.sponsor?.offers.length ?? 0;
  return (
    <section className="card siparis sponsor">
      <div className="hub-head">
        <div>
          <small>Sponsorlar</small>
          <b>Logonu kim asacak?</b>
        </div>
        {nOffers > 0 && <span className="chip gold">{nOffers} teklif</span>}
      </div>
      {slots.map((slot) => <SlotBlock key={slot} slot={slot} />)}
      {(s.sponsor?.total ?? 0) === 0 && !nOffers && <p className="note">Mahalle esnafı sahana göz koydu; ilk teklifler yakında gelir. Saha kalitesi ve memnuniyet yükseldikçe teklifler büyür.</p>}
    </section>
  );
}

function SlotBlock({ slot }: { slot: SponsorSlot }) {
  const s = useS();
  const a = sponsor.activeOf(s, slot);
  const offers = sponsor.offersOf(s, slot);
  const label = slot === 'pankart' ? 'Saha pankartı' : `${s.club?.name ?? 'Kulüp'} forması`;
  return (
    <div className="sp-slot">
      <h4 className="mini-h"><Ico icon={slot === 'pankart' ? Megaphone : Shirt} size={14} /> {label}</h4>
      {a ? <Active d={a} /> : offers.length ? offers.map((o) => <Offer key={o.id} o={o} />) : <p className="note">Boş. Yeni teklif bekleniyor.</p>}
    </div>
  );
}

function CondBar({ d }: { d: SponsorDeal }) {
  const s = useS();
  if (d.cond === 'yok') return <small className="muted">Şartsız: ne olursa olsun öder.</small>;
  const v = Math.round(sponsor.condValue(s, d.cond));
  const ok = v >= d.min;
  return (
    <small className={ok ? (v - d.min < 5 ? 'warn' : 'good') : 'bad'}>
      Şart: {sponsor.COND_TEXT[d.cond]} {d.min} altına düşmesin · şu an {v}{ok && v - d.min < 5 ? ' (sınırda!)' : ''}
    </small>
  );
}

function Active({ d }: { d: SponsorDeal }) {
  const s = useS();
  const left = (d.until ?? s.day) - s.day + 1;
  return (
    <div className="kt live">
      <div className="kt-h">
        <span className="kt-ico"><Ico icon={Handshake} size={18} /></span>
        <div>
          <b>{d.firm}</b>
          <small>Günde {money(d.daily)} · {left} gün kaldı</small>
        </div>
      </div>
      <CondBar d={d} />
    </div>
  );
}

function Offer({ o }: { o: SponsorDeal }) {
  const s = useS();
  const dispatch = useGame((x) => x.dispatch);
  const why = sponsor.canAccept(s, o.id);
  return (
    <div className="kt offer">
      <div className="kt-h">
        <span className="kt-ico"><Ico icon={o.slot === 'pankart' ? Megaphone : Shirt} size={18} /></span>
        <div>
          <b>{o.firm}</b>
          <small>Günde {money(o.daily)} · {o.days} gün · toplam&nbsp;{money(o.daily * o.days)}</small>
        </div>
        <small className="kt-tag">{(o.offerUntil ?? s.day) > s.day ? 'Yarına kadar' : 'Bugün son'}</small>
      </div>
      <CondBar d={o} />
      <div className="kt-a">
        <Btn kind="sm primary" disabled={why} onClick={() => { dispatch({ type: 'SPONSOR_ACCEPT', id: o.id }); sfx.win(); }}>
          <Ico icon={Handshake} size={13} /> Anlaş
        </Btn>
        <Btn kind="sm ghost" onClick={() => dispatch({ type: 'SPONSOR_DECLINE', id: o.id })}>Geç</Btn>
      </div>
    </div>
  );
}
