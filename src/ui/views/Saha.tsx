import { clock, FACILITY_LABEL, hourLabel, MAINTENANCE, money, pitch, staff, UPGRADES, type FacilityKey, type PitchSlot } from '../../engine';
import { useEffect, useState } from 'react';
import { ArrowUpCircle, Settings2, X } from 'lucide-react';
import { PitchScene } from '../Scene';
import { clean, Ico } from '../icons';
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

function Ticker() {
  const s = useS();
  const [i, setI] = useState(0);
  const [all, setAll] = useState(false);
  const recent = s.log.slice(-4).reverse();
  useEffect(() => { setI(0); }, [s.log.length]);
  useEffect(() => {
    if (recent.length < 2) return;
    const t = setInterval(() => setI((x) => (x + 1) % recent.length), 4200);
    return () => clearInterval(t);
  }, [recent.length]);
  const l = recent[i];
  if (!l) return null;
  if (all) return (
    <Card title="Son olaylar" right={<button className="icon-btn" onClick={() => setAll(false)} aria-label="Kapat"><Ico icon={X} size={16} /></button>}>
      <LogFeed entries={s.log} limit={8} />
    </Card>
  );
  return (
    <div className={`ticker ${l.tone}`} onClick={() => setAll(true)}>
      <time>{clock(l.minute)}</time>
      <span key={`${l.day}-${l.minute}-${i}`}>{clean(l.text)}</span>
      <button aria-label="Tüm olaylar">Tümü</button>
    </div>
  );
}

function Slots() {
  const s = useS();
  const [sel, setSel] = useState<number | null>(null);
  const [settings, setSettings] = useState(false);
  const filled = s.pitch.slots.filter((x) => x.status !== 'bos' && x.status !== 'iptal').length;
  const cur = s.pitch.slots.find((x) => x.hour === sel);
  return (
    <Card title="Bu akşam" right={<><span className="chip">{filled}/5 dolu</span><button className="icon-btn" onClick={() => setSettings(true)} aria-label="Saha ayarları"><Ico icon={Settings2} size={16} /></button></>}>
      <div className="strip">
        {s.pitch.slots.map((sl) => (
          <button key={sl.hour} className={sl.status} onClick={() => setSel(sel === sl.hour ? null : sl.hour)}>
            <time>{hourLabel(sl.hour).slice(0, 2)}</time>
            <small>{sl.status === 'bos' ? (sl.callPending ? 'Telefon' : 'Boş') : sl.status === 'oynaniyor' ? 'Sahada' : sl.status === 'oynandi' ? '✓ ' + money(sl.price).replace(' ₺', '') : sl.status === 'iptal' ? 'İptal' : sl.status === 'gelmedi' ? 'Gelmedi' : sl.teamName.split(' ')[0]}</small>
          </button>
        ))}
      </div>
      {cur && (
        <div className="strip-detail">
          <b>{hourLabel(cur.hour)} · {cur.teamName || 'Boş saat'}</b>
          <span>{cur.status === 'bos' ? `Talep ${pitch.demand(s, cur.hour) > 1.1 ? 'yüksek' : pitch.demand(s, cur.hour) > 0.7 ? 'orta' : 'düşük'}, fiyat ${money(s.pitch.basePrice)}` : `${money(cur.price)}${cur.regular ? ', sabit takım' : ''}${cur.deposit > 0 ? ', kaporalı' : ''}${cur.captain ? `, kaptan ${cur.captain}` : ''}`}</span>
        </div>
      )}
      {settings && (
        <div className="overlay" onClick={() => setSettings(false)}>
          <div className="sheet" onClick={(e) => e.stopPropagation()}>
            <PriceControl />
            <Btn kind="ghost" onClick={() => setSettings(false)}>Tamam</Btn>
          </div>
        </div>
      )}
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
      <PitchScene />
      <TutorialCard />
      <Ticker />
      <JobsCard />
      <Slots />
      <Facilities />
    </div>
  );
}
