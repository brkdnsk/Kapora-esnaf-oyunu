import { useState } from 'react';
import { ArrowRight, Coins, Heart, MapPin, Scale, Shield, Users, X } from 'lucide-react';
import { kulup, money, tasinma, type DistrictRecord, type GameState } from '../engine';
import { Btn, Overlay } from './common';
import { Crest } from './Crest';
import { Ico } from './icons';
import { useGame, useS } from './store';

const x = (n: number) => `×${n.toLocaleString('tr-TR', { maximumFractionDigits: 2 })}`;

/** Semtin kimlik kartı: ad, hava, kural ve çarpanlar */
export function DistrictCard({ id, cur }: { id: keyof typeof tasinma.DISTRICTS; cur?: boolean }) {
  const d = tasinma.DISTRICTS[id];
  return (
    <div className={`move-card ${cur ? 'cur' : ''}`}>
      <div className="move-card-h">
        <Ico icon={MapPin} size={16} />
        <b>{d.name}</b>
        {cur && <span className="chip">Buradasın</span>}
      </div>
      <p>{d.pitch}</p>
      <p className="move-rule"><Ico icon={Scale} size={13} /> {d.rule}</p>
      {d.id !== 'carsi' && (
        <div className="move-stats">
          <span><small>Kira</small><b className="bad">{x(d.rent)}</b></span>
          <span><small>Saha fiyatı</small><b className="good">{money(2500 * d.price)}</b></span>
          <span><small>Talep</small><b className="good">{x(d.demand)}</b></span>
          <span><small>Senetler</small><b className="bad">{x(d.debt)}</b></span>
          <span><small>Galeri alıcısı</small><b className="good">{x(d.buyer)}</b></span>
          <span><small>Lig rakipleri</small><b className="bad">+{d.rival} güç</b></span>
        </div>
      )}
    </div>
  );
}

/** Tesisi sat, yeni semtte baştan kur */
export function RelocateSheet() {
  const s = useS();
  const { setRelocate, relocate, confirm } = useGame();
  const [capital, setCapital] = useState(true);
  const nx = tasinma.nextDistrict(s);
  const locked = tasinma.relocateLocked(s);
  const close = () => setRelocate(false);
  const L = nx ? tasinma.buildLegacy(s, capital) : null;
  const one = tasinma.loyalTeams(s, 1), two = tasinma.loyalTeams(s, 2);
  const cap = tasinma.capitalOf(s);
  const go = () => confirm({
    title: `Yeni semt: ${nx!.name}`,
    text: 'Tesis, galeri, dükkânlar, kasa ve rütbe burada kalır; yeni semtte 1. günden başlarsın. Bu kayıt yeni semtin oyunuyla değişir, geri dönüş yok.',
    ok: 'Sat ve taşın',
    danger: true,
    onOk: () => relocate(capital),
  });
  return (
    <Overlay onClose={close} className="move-sheet">
      <div className="sheet-h">
        <h2><Ico icon={MapPin} size={20} /> Sat, yeni semtte baştan kur</h2>
        <button className="icon-btn" onClick={close} aria-label="Kapat"><Ico icon={X} /></button>
      </div>
      {!nx ? (
        <>
          <DistrictCard id={tasinma.districtId(s)} cur />
          <p className="note center">Son semttesin. Şehrin vitrini senin; bundan sonrası rekor.</p>
        </>
      ) : (
        <>
          <div className="move-route">
            <span>{tasinma.districtOf(s).name}</span>
            <Ico icon={ArrowRight} size={16} />
            <b>{nx.name}</b>
          </div>
          <DistrictCard id={nx.id} />
          <h4 className="sec">Nasıl gideceksin?</h4>
          <div className="move-opts">
            <button className={`move-opt ${capital ? 'on' : ''}`} onClick={() => setCapital(true)}>
              <b><Ico icon={Coins} size={15} /> Sermayeyle</b>
              <small>+{money(cap)} kasaya ve 1 sadık takım{one[0] ? `: ${one[0].name}` : ''}</small>
            </button>
            <button className={`move-opt ${!capital ? 'on' : ''}`} onClick={() => setCapital(false)}>
              <b><Ico icon={Users} size={15} /> Takımlarınla</b>
              <small>Sermaye yok, {two.length} sadık takım{two.length ? `: ${two.map((t) => t.name).join(', ')}` : ''}</small>
            </button>
          </div>
          {L && <LegacyList s={s} L={L} />}
          <p className="note">Bırakıp gittiklerin: tesis, galeri, dükkânlar, şubeler, kulübün kadrosu, kasa ve rütbe. Yeni semtte senetler ve kira ağır ama saha fiyatı ve talep yüksek.</p>
          <Btn kind="primary big" disabled={locked} onClick={go}>Tesisi sat ve taşın <Ico icon={ArrowRight} /></Btn>
        </>
      )}
      <Btn kind="ghost" onClick={close}>Şimdi değil</Btn>
    </Overlay>
  );
}

function LegacyList({ s, L }: { s: GameState; L: ReturnType<typeof tasinma.buildLegacy> }) {
  const c = s.club;
  const kit = c ? kulup.kitOf(c) : null;
  return (
    <div className="move-legacy">
      <h4 className="sec">Yanına geçenler</h4>
      <div className="ml-row"><Ico icon={Heart} size={15} /><span>Esnaf güveni</span><b>{L.trust ? `+${L.trust}` : 'yok'}</b></div>
      <div className="ml-row"><Ico icon={Users} size={15} /><span>Sadık takım</span><b>{L.teams.length ? L.teams.map((t) => t.name).join(', ') : 'yok'}</b></div>
      {c && kit && (
        <div className="ml-row">
          <Crest name={c.name} color={c.color} size={18} shape={kit.crest} accent={kit.c2} symbol={kit.symbol !== 'harf' ? kit.symbol : undefined} />
          <span>Kulüp adı ve arması</span><b>{c.name}</b>
        </div>
      )}
      {!c && <div className="ml-row"><Ico icon={Shield} size={15} /><span>Kulüp</span><b className="muted">kurulmadı</b></div>}
      <div className="ml-row"><Ico icon={Coins} size={15} /><span>Sermaye</span><b>{L.capital ? `+${money(L.capital)}` : 'yok'}</b></div>
    </div>
  );
}

/** Kariyer ekranında: bulunduğun semt, getirdiklerin ve taşınma düğmesi */
export function DistrictSection({ s }: { s: GameState }) {
  const setRelocate = useGame((x) => x.setRelocate);
  const nx = tasinma.nextDistrict(s);
  const locked = tasinma.relocateLocked(s);
  return (
    <>
      <h4 className="sec">Semt</h4>
      <DistrictCard id={tasinma.districtId(s)} cur />
      {s.legacy && (
        <p className="note">
          Önceki semtten ({tasinma.DISTRICTS[s.legacy.from].name}) getirdiklerin: güven +{s.legacy.trust}
          {s.legacy.teams.length ? `, ${s.legacy.teams.join(', ')}` : ''}
          {s.legacy.club ? `, ${s.legacy.club} arması` : ''}
          {s.legacy.capital ? `, ${money(s.legacy.capital)} sermaye` : ''}.
        </p>
      )}
      {s.districtLog && s.districtLog.length > 0 && <DistrictHistory list={s.districtLog} />}
      {nx && (
        <Btn kind={locked ? 'ghost' : 'primary'} disabled={locked} onClick={() => setRelocate(true)}>
          <Ico icon={MapPin} size={16} /> Tesisi sat, yeni semte taşın: {nx.name}
        </Btn>
      )}
    </>
  );
}

/** Semt geçmişi: her semtte kaç gün, kaç bölüm, net durum */
export function DistrictHistory({ list, cur }: { list: DistrictRecord[]; cur?: string }) {
  return (
    <div className="move-hist">
      {list.map((h, i) => (
        <div key={i} className="mh-row">
          <span className="mh-n">{i + 1}</span>
          <span className="mh-name"><b>{tasinma.DISTRICTS[h.district]?.name ?? h.district}</b><small>{h.days} gün · {h.chapters} bölüm · {h.rank}{h.club ? ` · ${h.club}` : ''}</small></span>
          <b className={h.net >= 0 ? 'good' : 'bad'}>{money(h.net)}</b>
        </div>
      ))}
      {cur && (
        <div className="mh-row now">
          <span className="mh-n">{list.length + 1}</span>
          <span className="mh-name"><b>{cur}</b><small>şu an burada</small></span>
        </div>
      )}
    </div>
  );
}
