import { Armchair, Cctv, Coffee, Fence, GraduationCap, Heater, HeartPulse, Lightbulb, Lock, Shirt, ShowerHead, Speaker, Sprout, SquareParking, Warehouse, Wrench, type LucideIcon } from 'lucide-react';
import { FACILITY_LABEL, MAINTENANCE, money, pitch, staff, tesis, UPGRADES, type ExtraKey, type FacilityKey, type GameState } from '../engine';
import { Bar, Btn, Card } from './common';
import { Ico } from './icons';
import { useGame, useS } from './store';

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

function state(s: GameState, k: FacilityKey | ExtraKey) {
  if (isCore(k)) {
    const f = s.pitch.facilities[k];
    return { name: FACILITY_LABEL[k], level: f.level, cond: f.condition, locked: null as string | null };
  }
  const f = tesis.extraOf(s, k);
  return { name: tesis.EXTRAS[k].name, level: f?.level ?? 0, cond: f?.condition ?? 0, locked: f ? null : tesis.lockedReason(s, k) };
}

export function TesisGrid({ onOpen }: { onOpen: (k: FacilityKey | ExtraKey) => void }) {
  const s = useS();
  const dispatch = useGame((x) => x.dispatch);
  const all: (FacilityKey | ExtraKey)[] = [...CORE, ...tesis.EXTRA_KEYS];
  const owned = tesis.EXTRA_KEYS.filter((k) => tesis.lv(s, k) > 0).length;
  const mc = tesis.maintAllCost(s);
  return (
    <Card title="Tesisler" right={<span className="chip">Kalite {Math.round(pitch.quality(s))}</span>}>
      <div className="tesis-grid">
        {all.map((k) => {
          const st = state(s, k);
          const buyable = !isCore(k) && !st.level && !st.locked;
          return (
            <button key={k} className={`tesis ${st.locked ? 'locked' : ''} ${buyable ? 'buy' : ''} ${st.level && st.cond < 40 ? 'worn' : ''}`} onClick={() => onOpen(k)}>
              <span className="t-ico"><Ico icon={st.locked ? Lock : TESIS_ICON[k]} size={18} /></span>
              <b>{st.name}</b>
              {st.level > 0 ? (
                <span className="pips">{[1, 2, 3].map((i) => <i key={i} className={i <= st.level ? 'on' : ''} />)}</span>
              ) : st.locked ? (
                <small>{st.locked.replace(' rütbesinde açılır', '')}</small>
              ) : (
                <small className="gold">{money(tesis.nextCost(s, k as ExtraKey))}</small>
              )}
              {st.level > 0 && <i className="t-bar"><b style={{ width: `${st.cond}%` }} className={st.cond < 40 ? 'bad' : st.cond < 65 ? 'warn' : ''} /></i>}
            </button>
          );
        })}
      </div>
      {owned > 0 && (
        <Btn kind="sm ghost" onClick={() => dispatch({ type: 'EXTRA_MAINT' })} disabled={tesis.canMaintainExtras(s)}>
          <Ico icon={Wrench} size={14} /> Ek tesislere bakım{mc ? ` · ${money(mc)}` : ''}
        </Btn>
      )}
    </Card>
  );
}

export function TesisSheet({ k, onClose }: { k: FacilityKey | ExtraKey; onClose: () => void }) {
  const s = useS();
  const dispatch = useGame((x) => x.dispatch);
  const st = state(s, k);
  const sahaci = staff.staffOf(s, 'sahaci');
  return (
    <div className="overlay" onClick={onClose}>
      <div className="sheet tesis-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="ts-h">
          <span className={`t-ico big ${st.locked ? 'locked' : ''}`}><Ico icon={st.locked ? Lock : TESIS_ICON[k]} size={24} /></span>
          <div>
            <h2>{st.name}</h2>
            {st.level > 0 ? <span className="pips">{[1, 2, 3].map((i) => <i key={i} className={i <= st.level ? 'on' : ''} />)} <small>Sv.{st.level}</small></span> : <small className="muted">{st.locked ?? 'Henüz yok'}</small>}
          </div>
        </div>
        <p className="ts-eff">{isCore(k) ? CORE_EFFECT[k] : tesis.EXTRAS[k].effect}</p>
        {st.level > 0 && (
          <div className="ts-cond">
            <span>Durum %{Math.round(st.cond)}</span>
            <Bar v={st.cond} />
          </div>
        )}
        <div className="ts-actions">
          {isCore(k) ? (
            <>
              <Btn onClick={() => dispatch({ type: 'MAINTAIN', key: k })} disabled={pitch.canMaintain(s, k)}>
                {MAINTENANCE[k].label} · {money(MAINTENANCE[k].cost)}
              </Btn>
              {st.level < 3 && (
                <Btn kind="primary" onClick={() => dispatch({ type: 'UPGRADE', key: k })} disabled={pitch.canUpgrade(s, k)}>
                  {pitch.upgradeLabel(s, k)} · {money(pitch.upgradeCost(s, k))}
                </Btn>
              )}
              {st.level === 1 && <small className="muted">{UPGRADES[k].desc}</small>}
            </>
          ) : (
            <>
              {st.level < tesis.MAX_EXTRA && (
                <Btn kind="primary" onClick={() => dispatch({ type: 'EXTRA_BUY', key: k })} disabled={tesis.canBuyExtra(s, k)}>
                  {st.level ? `Sv.${st.level + 1}'e yükselt` : 'Satın al'} · {money(tesis.nextCost(s, k))}
                </Btn>
              )}
              {st.level > 0 && <small className="muted">Bakım: {money(tesis.EXTRAS[k].maint)} (ek tesislerin bakımı topluca yapılır)</small>}
            </>
          )}
        </div>
        {k === 'zemin' && <p className="note">{sahaci ? <>Sahacı <b>{sahaci.name}</b>{sahaci.absentToday ? ' bugün yok' : `, moral %${Math.round(sahaci.mood)}`}</> : <b className="bad">Sahacı yok, saha hızlı yıpranıyor</b>}</p>}
        <Btn kind="ghost" onClick={onClose}>Kapat</Btn>
      </div>
    </div>
  );
}
