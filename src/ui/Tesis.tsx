import { Armchair, Cctv, Coffee, Fence, GraduationCap, Hammer, Heater, HeartPulse, Lightbulb, Lock, Shirt, ShowerHead, Speaker, Sprout, SquareParking, Star, Warehouse, Wrench, type LucideIcon } from 'lucide-react';
import { career, FACILITY_LABEL, gelistir, hourLabel, kantin, MAINTENANCE, money, pitch, staff, tesis, UPGRADES, type ExtraKey, type FacilityKey, type GameState } from '../engine';
import { Btn, Overlay } from './common';
import { Ico } from './icons';
import { useGame, useS } from './store';
import { ek } from '../engine';
import { useState } from 'react';
import { sfx } from './sfx';

const CORE: FacilityKey[] = ['zemin', 'isik', 'soyunma', 'kantin'];
export const TESIS_ICON: Record<FacilityKey | ExtraKey, LucideIcon> = {
  zemin: Sprout, isik: Lightbulb, soyunma: Shirt, kantin: Coffee,
  cit: Fence, dus: ShowerHead, kamera: Cctv, ses: Speaker, otopark: SquareParking, cati: Warehouse, isitma: Heater, tribun: Armchair, okul: GraduationCap, fizyo: HeartPulse,
};
const CORE_EFFECT: Record<FacilityKey, string> = {
  zemin: 'Talebin temeli. Yıprandıkça sakatlık ve şikâyet artar.',
  isik: 'Gece maçlarının ışığı. Yükseldikçe elektrik faturası düşer.',
  soyunma: 'Takımların memnuniyeti ve denetimler.',
  kantin: 'Maç başına kantin cirosu.',
};
const isCore = (k: string): k is FacilityKey => (CORE as string[]).includes(k);
export const isTesis = (k: string) => isCore(k) || k in tesis.EXTRAS;
const MAX_Q = 100;

function state(s: GameState, k: FacilityKey | ExtraKey) {
  if (isCore(k)) {
    const f = s.pitch.facilities[k];
    return { name: FACILITY_LABEL[k], level: f.level, cond: f.condition, locked: null as string | null };
  }
  const f = tesis.extraOf(s, k);
  return { name: tesis.EXTRAS[k].name, level: f?.level ?? 0, cond: f?.condition ?? 0, locked: f ? null : tesis.lockedReason(s, k) };
}

export const qualityWord = (q: number) => (q >= 90 ? 'Yıldız tesis' : q >= 70 ? 'Çok iyi' : q >= 50 ? 'İyi' : q >= 32 ? 'İdare eder' : 'Bakımsız');

/** Kalite halkası: dolan yay ve ortada sayı */
function Ring({ v, max }: { v: number; max: number }) {
  const r = 30, C = 2 * Math.PI * r;
  const pct = Math.max(0, Math.min(1, v / max));
  return (
    <svg className="ring" viewBox="0 0 76 76" width="76" height="76" aria-hidden>
      <circle cx="38" cy="38" r={r} className="ring-bg" />
      <circle cx="38" cy="38" r={r} className="ring-fg" strokeDasharray={`${C * pct} ${C}`} transform="rotate(-90 38 38)" />
      <text x="38" y="44" textAnchor="middle">{Math.round(v)}</text>
    </svg>
  );
}

function Stars({ level, max = 3 }: { level: number; max?: number }) {
  return (
    <span className="stars">
      {Array.from({ length: max }, (_, i) => <Ico key={i} icon={Star} size={11} className={i < level ? 'on' : ''} />)}
    </span>
  );
}

function Tile({ s, k, onOpen, hideLock }: { s: GameState; k: FacilityKey | ExtraKey; onOpen: () => void; hideLock: boolean }) {
  const st = state(s, k);
  const buyable = !isCore(k) && !st.level && !st.locked;
  const cls = st.locked ? 'locked' : buyable ? 'buy' : st.cond < 40 ? 'owned worn' : 'owned';
  return (
    <button className={`tesis ${cls}`} onClick={onOpen}>
      <span className="t-ico"><Ico icon={st.locked && !hideLock ? Lock : TESIS_ICON[k]} size={19} /></span>
      <b>{st.name}</b>
      {st.level > 0 ? (
        <Stars level={st.level} />
      ) : st.locked ? (
        <small>{hideLock ? 'Kilitli' : st.locked.replace(' rütbesinde açılır', '')}</small>
      ) : (
        <small className="price">{money(tesis.nextCost(s, k as ExtraKey)).replace(/\s₺/, '')}</small>
      )}
      {st.level > 0 && <i className="t-bar"><b style={{ width: `${st.cond}%` }} className={st.cond < 40 ? 'bad' : st.cond < 65 ? 'warn' : ''} /></i>}
      {isCore(k) && (gelistir.stepOf(s, k) > 0 || !gelistir.canStep(s, k)) && <em className={`t-step ${!gelistir.canStep(s, k) ? 'can' : ''}`}>+{gelistir.stepOf(s, k) || ''}</em>}
    </button>
  );
}

export function TesisGrid({ onOpen }: { onOpen: (k: FacilityKey | ExtraKey) => void }) {
  const s = useS();
  const dispatch = useGame((x) => x.dispatch);
  const q = pitch.quality(s);
  const ownedX = tesis.EXTRA_KEYS.filter((k) => tesis.lv(s, k) > 0);
  const mc = tesis.maintAllCost(s);
  const worn = [...CORE.filter((k) => s.pitch.facilities[k].condition < 40), ...ownedX.filter((k) => (tesis.extraOf(s, k)?.condition ?? 100) < 40)].length;
  const ri = career.rankIndex(s);
  const ranks = [...new Set(tesis.EXTRA_KEYS.map((k) => tesis.EXTRAS[k].rank))].sort((a, b) => a - b);
  return (
    <section className="card tesis-hub">
      <div className="q-hero">
        <Ring v={q} max={MAX_Q} />
        <div>
          <small>Tesis kalitesi</small>
          <b>{qualityWord(q)}</b>
          <div className="q-stats">
            <span><b>{CORE.length + ownedX.length}</b>/{CORE.length + tesis.EXTRA_KEYS.length} tesis</span>
            {worn > 0 ? <span className="bad">{worn} tesis yıprandı</span> : <span className="good">Hepsi bakımlı</span>}
          </div>
        </div>
      </div>
      <div className="t-group">
        <h4>Temel tesisler</h4>
        <div className="tesis-grid">{CORE.map((k) => <Tile key={k} s={s} k={k} onOpen={() => onOpen(k)} hideLock={false} />)}</div>
      </div>
      {ranks.filter((r) => r <= ri + 1).map((r) => {
        const keys = tesis.EXTRA_KEYS.filter((k) => tesis.EXTRAS[k].rank === r);
        const lockedGroup = ri < r;
        const need = career.RANKS[r].xp - career.xpOf(s);
        return (
          <div key={r} className={`t-group ${lockedGroup ? 'locked' : ''}`}>
            <h4>
              {r === 0 ? 'Ek tesisler' : `${career.RANKS[r].name} tesisleri`}
              {lockedGroup && <span className="chip"><Ico icon={Lock} size={11} /> {need} puan kaldı</span>}
            </h4>
            <div className="tesis-grid">{keys.map((k) => <Tile key={k} s={s} k={k} onOpen={() => onOpen(k)} hideLock={lockedGroup} />)}</div>
          </div>
        );
      })}
      {ranks.some((r) => r > ri + 1) && (
        <p className="t-more"><Ico icon={Lock} size={13} /> Daha üst rütbelerde {tesis.EXTRA_KEYS.filter((k) => tesis.EXTRAS[k].rank > ri + 1).length} tesis daha açılacak</p>
      )}
      <button className={`oto-row ${s.autoMaint ? 'on' : ''}`} role="switch" aria-checked={!!s.autoMaint} onClick={() => dispatch({ type: 'SET_AUTO_MAINT', on: !s.autoMaint })}>
        <Ico icon={Wrench} size={17} />
        <span><b>Otomatik bakım</b><small>Yıpranan tesis her sabah bakıma girer. %15 pahalı, vakit almaz.</small></span>
        <i className="oto-sw" />
      </button>
      {ownedX.length > 0 && (
        <Btn kind="ghost" onClick={() => dispatch({ type: 'EXTRA_MAINT' })} disabled={tesis.canMaintainExtras(s)}>
          <Ico icon={Wrench} size={14} /> Ek tesislere toplu bakım{mc ? ` · ${money(mc)}` : ''}
        </Btn>
      )}
    </section>
  );
}

/** Sv.1 → Sv.3 basamakları; ek tesislerde her basamağın fiyatı görünür */
function LevelSteps({ k, level }: { k: FacilityKey | ExtraKey; level: number }) {
  const costs = isCore(k) ? null : tesis.EXTRAS[k].costs;
  return (
    <ol className="lv-steps">
      {[1, 2, 3].map((i) => (
        <li key={i} className={i <= level ? 'done' : i === level + 1 ? 'next' : ''}>
          <span>{i <= level ? <Ico icon={Star} size={13} /> : i}</span>
          <small>{costs ? money(costs[i - 1]).replace(/\s₺/, '') : `Sv.${i}`}</small>
        </li>
      ))}
    </ol>
  );
}

export function TesisSheet({ k, onClose }: { k: FacilityKey | ExtraKey; onClose: () => void }) {
  const s = useS();
  const dispatch = useGame((x) => x.dispatch);
  const st = state(s, k);
  const sahaci = staff.staffOf(s, 'sahaci');
  const cond = Math.round(st.cond);
  return (
    <Overlay onClose={onClose} className="tesis-sheet">
      <div className={`ts-hero ${st.locked ? 'locked' : st.level ? 'owned' : 'buy'}`}>
        <span className="t-ico big"><Ico icon={st.locked ? Lock : TESIS_ICON[k]} size={30} /></span>
        <div>
          <small>{isCore(k) ? 'Temel tesis' : tesis.EXTRAS[k].rank === 0 ? 'Ek tesis' : `${career.RANKS[tesis.EXTRAS[k].rank].name} tesisi`}</small>
          <h2>{st.name}</h2>
          {st.level > 0 ? <Stars level={st.level} /> : <span className="muted">{st.locked ?? 'Henüz kurulmadı'}</span>}
        </div>
      </div>
      <p className="ts-eff">{isCore(k) ? CORE_EFFECT[k] : tesis.EXTRAS[k].effect}</p>
      <LevelSteps k={k} level={st.level} />
      {isCore(k) && <GelistirBox k={k} />}
      {k === 'kantin' && <KantinMenu />}
      {!isCore(k) && (
        <div className="ts-gain">
          <div>
            <small>{st.level ? 'Şu an getirisi' : 'Kurunca getirisi'}</small>
            {tesis.estDaily(s, k, Math.max(1, st.level)) > 0 ? <b className="good">≈ +{money(tesis.estDaily(s, k, Math.max(1, st.level)))}<em>/gün</em></b> : <b>Dert önler</b>}
          </div>
          {st.level > 0 && st.level < tesis.MAX_EXTRA && tesis.estDaily(s, k, st.level + 1) > 0 && (
            <div>
              <small>Sv.{st.level + 1} olunca</small>
              <b>≈ +{money(tesis.estDaily(s, k, st.level + 1))}<em>/gün</em></b>
            </div>
          )}
          <p>Her ek tesis seviyesi gündüz maç saatlerine de sayılır{pitch.nextDayHour(s) ? `: ${pitch.nextDayHour(s)!.need} seviye sonra ${hourLabel(pitch.nextDayHour(s)!.hour)} açılır` : ''}.</p>
        </div>
      )}
      {st.level > 0 && (
        <div className="ts-cond">
          <div><span>Durum</span><b className={cond < 40 ? 'bad' : cond < 65 ? 'warn' : 'good'}>%{cond}</b></div>
          <i className="t-bar static big"><b style={{ width: `${cond}%` }} className={cond < 40 ? 'bad' : cond < 65 ? 'warn' : ''} /></i>
          {cond < 40 && <small className="bad">Bakımsız tesis yarım verimle çalışır.</small>}
        </div>
      )}
      <div className="ts-actions">
        {isCore(k) ? (
          <>
            {st.level < 3 && (
              <Btn kind="primary big" onClick={() => dispatch({ type: 'UPGRADE', key: k })} disabled={pitch.canUpgrade(s, k)}>
                {pitch.upgradeLabel(s, k)} · {money(pitch.upgradeCost(s, k))}
              </Btn>
            )}
            <Btn onClick={() => dispatch({ type: 'MAINTAIN', key: k })} disabled={pitch.canMaintain(s, k)}>
              <Ico icon={Wrench} size={14} /> {MAINTENANCE[k].label} · {money(MAINTENANCE[k].cost)}
            </Btn>
            {st.level === 1 && <small className="muted">{UPGRADES[k].desc}</small>}
          </>
        ) : (
          <>
            {st.level < tesis.MAX_EXTRA && (
              <Btn kind="primary big" onClick={() => dispatch({ type: 'EXTRA_BUY', key: k })} disabled={tesis.canBuyExtra(s, k)}>
                {st.level ? `Sv.${ek(st.level + 1, 'e')} yükselt` : 'Satın al'} · {money(tesis.nextCost(s, k))}
              </Btn>
            )}
            {st.level > 0 && <small className="muted">Toplu bakımdaki payı {money(tesis.EXTRAS[k].maint)}. Ek tesislerin bakımı Tesisler ekranından tek düğmeyle yapılır.</small>}
          </>
        )}
      </div>
      {k === 'zemin' && <p className="note">{sahaci ? <>Sahacı <b>{sahaci.name}</b>{sahaci.absentToday ? ' bugün yok' : `, moral %${Math.round(sahaci.mood)}`}</> : <b className="bad">Sahacı yok, saha hızlı yıpranıyor</b>}</p>}
      <Btn kind="ghost" onClick={onClose}>Kapat</Btn>
    </Overlay>
  );
}

/** Kantin menüsü: stok al, fiyat ayarla */
function KantinMenu() {
  const s = useS();
  const dispatch = useGame((x) => x.dispatch);
  return (
    <div className="kmenu">
      <h3>Menü</h3>
      {kantin.MENU_KEYS.map((k) => {
        const d = kantin.MENU[k];
        const it = kantin.itemOf(s, k);
        const lock = kantin.menuLocked(s, k);
        const price = it?.price ?? d.base;
        const exp = kantin.expectedSale(s, k);
        return (
          <div key={k} className={`km-row ${lock ? 'locked' : ''}`}>
            <div className="km-top">
              <b>{d.name}</b>
              <small>{lock ?? `maliyet ${money(d.cost)} · stok ${it?.stock ?? 0}`}</small>
            </div>
            {!lock && (
              <div className="km-ctl">
                <div className="stepper">
                  <button className="btn sm ghost" onClick={() => dispatch({ type: 'MENU_PRICE', item: k, price: price - 10 })} aria-label="Fiyatı düşür">−</button>
                  <b>{money(price)}</b>
                  <button className="btn sm ghost" onClick={() => dispatch({ type: 'MENU_PRICE', item: k, price: price + 10 })} aria-label="Fiyatı artır">+</button>
                </div>
                <Btn kind="sm primary" onClick={() => dispatch({ type: 'MENU_STOCK', item: k })} disabled={kantin.canStock(s, k)}>+{d.batch} · {money(d.cost * d.batch)}</Btn>
              </div>
            )}
            {!lock && <small className={`km-hint ${!it?.stock ? '' : price > d.base * 1.4 ? 'bad' : price <= d.base ? 'good' : ''}`}>{it?.stock ? `Maç başı ~${exp.toFixed(1)} satar, porsiyon kârı ${money(price - d.cost)}` : 'Stok yok; malzeme al'}</small>}
          </div>
        );
      })}
      <p className="note">Her gece stokun %{Math.round(kantin.SPOIL * 100)}'i bozulur; az ve sık al. Pahalı fiyat satışı hızla düşürür.</p>
    </div>
  );
}

const STEP_EXTRA: Partial<Record<FacilityKey, string>> = { isik: ', elektrik −%2', kantin: ', kantin cirosu +%2' };

/** Küçük geliştirmeler: 10 adım, her biri ucuz ve kalıcı */
function GelistirBox({ k }: { k: FacilityKey }) {
  const s = useS();
  const dispatch = useGame((x) => x.dispatch);
  const n = gelistir.stepOf(s, k);
  const done = n >= gelistir.STEP_MAX;
  const [pop, setPop] = useState(0);
  return (
    <div className="gel-box">
      <div className="gel-h">
        <b>Küçük geliştirmeler</b>
        <small>{n}/{gelistir.STEP_MAX}{n >= 5 ? ' · yarı yol ödülü alındı' : ' · 5. ve 10. adımda ödül'}</small>
      </div>
      <ol className="gel-pips">
        {gelistir.STEP_NAMES[k].map((nm, i) => (
          <li key={i} className={`${i < n ? 'on' : i === n ? 'next' : ''} ${i === 4 || i === 9 ? 'mile' : ''} ${i === n - 1 && pop ? 'pop' : ''}`} title={nm} />
        ))}
      </ol>
      {done ? (
        <p className="gel-done">Hepsi tamam: tesis eksiksiz.</p>
      ) : (
        <>
          <p className="gel-next">Sıradaki: <b>{gelistir.STEP_NAMES[k][n]}</b> <small>kalite +{String(gelistir.STEP_SCORE).replace('.', ',')}{STEP_EXTRA[k] ?? ''}</small></p>
          <Btn kind="primary" disabled={gelistir.canStep(s, k)} onClick={() => { dispatch({ type: 'FAC_STEP', key: k }); setPop((x) => x + 1); sfx.coin(); }}>
            <Ico icon={Hammer} size={14} /> Geliştir · {money(gelistir.stepCost(s, k))}
          </Btn>
        </>
      )}
    </div>
  );
}
