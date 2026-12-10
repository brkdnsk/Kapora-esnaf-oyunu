import { FACILITY_LABEL, hourLabel, MAINTENANCE, money, pitch, staff, UPGRADES, type FacilityKey, type PitchSlot } from '../../engine';
import { ArrowUpCircle } from 'lucide-react';
import { Ico } from '../icons';
import { Bar, Btn, Card, LogFeed } from '../common';
import { useGame, useS } from '../store';
import { TutorialCard } from '../Tutorial';
import { JobsCard } from '../Career';

const STATUS: Record<PitchSlot['status'], { label: string; cls: string }> = {
  bos: { label: 'Boş', cls: 'muted' },
  rezerve: { label: 'Rezerve', cls: 'info' },
  oynaniyor: { label: 'Sahada', cls: 'live' },
  oynandi: { label: 'Oynandı', cls: 'good' },
  iptal: { label: 'İptal', cls: 'bad' },
  gelmedi: { label: 'Gelmedi', cls: 'bad' },
};

const BIZ_SIGN = { kahvehane: 'Kahvehane', yikama: 'Oto yıkama', lastikci: 'Lastikçi' } as const;

function PitchScene() {
  const s = useS();
  const live = s.pitch.slots.find((x) => x.status === 'oynaniyor');
  const night = s.minute >= 18 * 60;
  const q = pitch.quality(s);
  // kantin kuyruğu: maç sırasında kalabalık, kantin seviyesine göre
  const k = s.pitch.facilities.kantin.level;
  const queue = live ? Math.min(6, 1 + k + (s.pitch.kantinBoostDays > 0 ? 2 : 0)) : night ? Math.min(2, k) : 0;
  const bizOwned = (Object.keys(s.biz ?? {}) as (keyof typeof BIZ_SIGN)[]).filter((b) => (s.biz?.[b]?.level ?? 0) > 0);
  return (
    <div className={`pitch ${night ? 'night' : ''} ${live ? 'live' : ''}`} style={{ ['--grass' as string]: `${Math.round(q)}` }}>
      <div className="pitch-field">
        <span className="pitch-center" />
        <span className="pitch-box l" />
        <span className="pitch-box r" />
        {live && (
          <>
            <span className="ball" />
            {Array.from({ length: 10 }).map((_, i) => (
              <span key={i} className={`dot ${i < 5 ? 'a' : 'b'}`} style={{ ['--i' as string]: i }} />
            ))}
          </>
        )}
      </div>
      <div className="pitch-caption">
        {live ? (
          <>
            <b>{live.teamName}</b> sahada · {hourLabel(live.hour)}
          </>
        ) : night ? (
          'Projektörler hazır, sıradaki maç bekleniyor'
        ) : (
          'Saha gündüz boş. Akşam 19:00–24:00 maç saatleri.'
        )}
      </div>
      {night && <div className="lights" />}
      <div className="pitch-side">
        <span className="kantin-sign">Kantin</span>
        {Array.from({ length: queue }).map((_, i) => <span key={i} className="q-dot" style={{ ['--i' as string]: i }} />)}
        <span className="pitch-biz">
          {bizOwned.map((b) => <span key={b} className="biz-sign">{BIZ_SIGN[b]}</span>)}
        </span>
      </div>
    </div>
  );
}

function Slots() {
  const s = useS();
  const filled = s.pitch.slots.filter((x) => x.status !== 'bos' && x.status !== 'iptal').length;
  return (
    <Card title="Bu akşamın maçları" right={<span className="chip">{filled}/5 dolu</span>}>
      <ul className="slots">
        {s.pitch.slots.map((sl) => {
          const st = STATUS[sl.status];
          return (
            <li key={sl.hour} className={`slot ${sl.status}`}>
              <time>{hourLabel(sl.hour)}</time>
              <div className="slot-main">
                <b>{sl.teamName || (sl.callPending ? 'Telefonda biri var' : 'Boş')}</b>
                <small>
                  {sl.status === 'bos' ? `Talep ${pitch.demand(s, sl.hour) > 1.1 ? 'yüksek' : pitch.demand(s, sl.hour) > 0.7 ? 'orta' : 'düşük'}` : money(sl.price)}
                  {sl.regular && ' · sabit'}
                  {sl.deposit > 0 && ' · kaporalı'}
                </small>
              </div>
              <span className={`chip ${st.cls}`}>{st.label}</span>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

function PriceControl() {
  const s = useS();
  const dispatch = useGame((x) => x.dispatch);
  const p = s.pitch.basePrice;
  const set = (v: number) => dispatch({ type: 'SET_PRICE', price: v });
  return (
    <Card title="Saatlik ücret" right={<small className="muted">Yeni rezervasyonlara uygulanır</small>}>
      <div className="stepper">
        <Btn onClick={() => set(p - 100)} disabled={p <= pitch.PRICE_MIN}>−100</Btn>
        <div className="stepper-v">
          <b>{money(p)}</b>
          <small>{p < 2300 ? 'Ucuz, çok arar' : p > 3000 ? 'Pahalı, az arar' : 'Piyasa fiyatı'}</small>
        </div>
        <Btn onClick={() => set(p + 100)} disabled={p >= pitch.PRICE_MAX}>+100</Btn>
      </div>
      <h4 className="mini-h">Telefonla gelen rezervasyonlar</h4>
      <div className="seg">
        {(
          [
            ['yaz', 'Hepsini yaz'],
            ['kapora', 'Kapora iste'],
            ['sor', 'Bana sor'],
          ] as const
        ).map(([k, l]) => (
          <button key={k} className={(s.pitch.bookingPolicy ?? 'yaz') === k ? 'on' : ''} onClick={() => dispatch({ type: 'SET_BOOKING_POLICY', policy: k })}>
            {l}
          </button>
        ))}
      </div>
      <p className="note">
        {(s.pitch.bookingPolicy ?? 'yaz') === 'yaz'
          ? 'Arayan herkes yazılır, oyun durmaz.'
          : (s.pitch.bookingPolicy ?? 'yaz') === 'kapora'
            ? 'Kapora isteyince bazıları vazgeçer ama gelenler kesin gelir.'
            : 'Her arayanda kart açılır; akşam saatine zam isteyebilirsin.'}
      </p>
    </Card>
  );
}

function Facilities() {
  const s = useS();
  const dispatch = useGame((x) => x.dispatch);
  const ask = useGame((x) => x.confirm);
  const keys: FacilityKey[] = ['zemin', 'isik', 'soyunma', 'kantin'];
  const sahaci = staff.staffOf(s, 'sahaci');
  return (
    <Card title="Tesis" right={<span className="chip">Kalite {Math.round(pitch.quality(s))}</span>}>
      <ul className="facilities">
        {keys.map((k) => {
          const f = s.pitch.facilities[k];
          const m = MAINTENANCE[k];
          const u = UPGRADES[k];
          return (
            <li key={k}>
              <div className="fac-h">
                <b>{FACILITY_LABEL[k]}</b>
                <small>Sv.{f.level} · %{Math.round(f.condition)}</small>
              </div>
              <Bar v={f.condition} />
              <div className="fac-a">
                <Btn kind="sm" onClick={() => dispatch({ type: 'MAINTAIN', key: k })} disabled={pitch.canMaintain(s, k)}>
                  {m.label} · {money(m.cost)}
                </Btn>
                {f.level < 2 && (
                  <Btn kind="sm ghost" onClick={() => ask({ title: `${u.label} yapılsın mı?`, text: `${u.desc}\nMaliyet: ${money(u.cost)}`, ok: `Yap · ${money(u.cost)}`, onOk: () => dispatch({ type: 'UPGRADE', key: k }) })} disabled={pitch.canUpgrade(s, k)}>
                    <Ico icon={ArrowUpCircle} size={14} /> {money(u.cost)}
                  </Btn>
                )}
              </div>
            </li>
          );
        })}
      </ul>
      <p className="note">
        {sahaci ? <>Sahacı <b>{sahaci.name}</b>{sahaci.absentToday ? ' bugün yok' : ` · moral %${Math.round(sahaci.mood)}`}</> : <b className="bad">Sahacı yok, saha hızlı yıpranıyor</b>}
        {s.pitch.kantinBoostDays > 0 && ` · Kantin kampanyası ${s.pitch.kantinBoostDays} gün`}
      </p>
    </Card>
  );
}

export function SahaView() {
  const s = useS();
  return (
    <div className="stack">
      <TutorialCard />
      <JobsCard />
      <PitchScene />
      <Card title="Son olaylar">
        <LogFeed entries={s.log} limit={5} />
      </Card>
      <Slots />
      <PriceControl />
      <Facilities />
    </div>
  );
}
