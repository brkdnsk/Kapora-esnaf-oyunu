import { useState } from 'react';
import { Building2, Check, Factory, Lock, Plus, UserRound, Waves, Wrench, type LucideIcon, HardHat } from 'lucide-react';
import { kompleks, money, signedMoney, sube, type Branch, type GameState, type SemtId } from '../engine';
import { Btn, Overlay } from './common';
import { Ico } from './icons';
import { useGame, useS } from './store';

export const SEMT_LOOK: Record<SemtId, { icon: LucideIcon; color: string }> = {
  sanayi: { icon: Factory, color: '#f08a3c' },
  sahil: { icon: Waves, color: '#3fa9f5' },
  merkez: { icon: Building2, color: '#b18cff' },
};
const LEVEL_NAME = ['Tek saha', 'İki saha', 'Kapalı saha ve kafe'];
const short = (id: SemtId) => sube.SEMTLER[id].name.replace(' şubesi', '');

/** Seviye kadar küçük saha simgesi; üçüncüsü kapalı */
function Pitches({ level }: { level: number }) {
  return (
    <span className="mini-pitches" aria-label={LEVEL_NAME[level - 1]}>
      {[1, 2, 3].map((i) => <i key={i} className={`${i <= level ? 'on' : ''} ${i === 3 ? 'roof' : ''}`} />)}
    </span>
  );
}

/** Ana tesis: ikinci saha ve kapalı saha (şubelerle aynı sekmede) */
export function KompleksCard() {
  const s = useS();
  const dispatch = useGame((x) => x.dispatch);
  const ask = useGame((x) => x.confirm);
  const k = kompleks.kompleks(s);
  const next = kompleks.nextLevel(s);
  const locked = kompleks.kompleksLocked(s);
  const why = kompleks.canBuild(s);
  const whySenet = kompleks.canBuildSenet(s);
  const cond = Math.round(k.condition);
  const b = k.building;
  return (
    <section className="card branches kompleks">
      <div className="hub-head">
        <div>
          <small>Ana tesis</small>
          <b>{k.level === 0 ? 'Tek saha' : k.level === 1 ? 'İki saha' : 'Kompleks'}</b>
        </div>
        <Pitches level={k.level + 1} />
      </div>
      {k.level > 0 && (
        <div className="br-kpi">
          <div><small>Dün ek maç</small><b>{k.lastMatches}/{kompleks.SLOTS * k.level}</b></div>
          <div><small>Dün net</small><b className={k.lastNet >= 0 ? 'good' : 'bad'}>{k.lastNet >= 0 ? '+' : ''}{money(k.lastNet).replace(/\s₺/, '')}</b></div>
          <div><small>Durum</small><b className={cond < 40 ? 'bad' : cond < 65 ? 'warn' : ''}>%{cond}</b><i className="t-bar static"><b style={{ width: `${cond}%` }} className={cond < 40 ? 'bad' : cond < 65 ? 'warn' : ''} /></i></div>
        </div>
      )}
      {b && (
        <div className="kp-build">
          <b><Ico icon={HardHat} size={14} /> {kompleks.LEVELS[b.lv - 1].name} inşaatı</b>
          <i className="t-bar static"><b style={{ width: `${(b.done / b.days) * 100}%` }} /></i>
          <small>{b.done}/{b.days} gün · {b.days - b.done === 1 ? 'yarın açılış!' : `${b.days - b.done} gün kaldı`}</small>
        </div>
      )}
      {next && !b && (
        <div className="kp-next">
          <b>{next.name}</b>
          <p>{next.desc} İnşaat {next.days} gün sürer.</p>
        </div>
      )}
      {k.level === 0 && <p className="hub-intro">Ana saha akşamları dolunca takımlar geri dönüyor. Yanına saha kur, taşan takımlar orada oynasın. Ek sahalar gece özetlenir; ana saha ne kadar doluysa onlar da o kadar dolar.</p>}
      {locked && <p className="hub-lock"><Ico icon={Lock} size={14} /> {locked}</p>}
      <div className="br-a">
        {k.level > 0 && <Btn kind="sm" onClick={() => dispatch({ type: 'KOMPLEKS_MAINT' })} disabled={kompleks.canMaintain(s)}><Ico icon={Wrench} size={13} /> Bakım · {money(kompleks.MAINT)}</Btn>}
        {next && !b && (
          <Btn kind={`sm ${locked ? '' : 'primary'}`} disabled={why} onClick={() => ask({ title: `${next.name} kurulsun mu?`, text: `${next.desc} İnşaat ${money(next.cost)}, ${next.days} gün sürer; bitince açılış töreni.`, ok: `Kur · ${money(next.cost)}`, onOk: () => dispatch({ type: 'KOMPLEKS_BUILD' }) })}>
            <Ico icon={Plus} size={13} /> {next.name} · {money(next.cost)}
          </Btn>
        )}
        {next && !b && !locked && why && !whySenet && (
          <Btn kind="sm primary" onClick={() => ask({ title: `${next.name} senetle kurulsun mu?`, text: `${kompleks.MUTEAHHIT}: "Peşin ${money(kompleks.downPayment(next))} ver, kalanını üç senede böl." Üç senet ${money(kompleks.installment(next))}'er: 10, 17 ve 24 gün sonra. Toplam ${money(kompleks.downPayment(next) + kompleks.installment(next) * 3)}; peşinden %${Math.round(kompleks.VADE * 70)} kadar pahalı.`, ok: `Senetle kur · ${money(kompleks.downPayment(next))}`, onOk: () => dispatch({ type: 'KOMPLEKS_BUILD', senet: true }) })}>
            <Ico icon={Plus} size={13} /> Senetle · {money(kompleks.downPayment(next))}
          </Btn>
        )}
      </div>
    </section>
  );
}

export function BranchesCard() {
  const s = useS();
  const dispatch = useGame((x) => x.dispatch);
  const [open, setOpen] = useState(false);
  const list = sube.branches(s);
  const locked = sube.branchLocked(s);
  const total = list.reduce((a, b) => a + b.lastNet, 0);
  const canMore = list.length < sube.SEMT_IDS.length;
  return (
    <section className="card branches">
      <div className="hub-head">
        <div>
          <small>Şubeler</small>
          <b>{list.length}/{sube.SEMT_IDS.length} semt</b>
        </div>
        {list.length > 0 && (
          <div className="right">
            <small>Dün toplam</small>
            <b className={total >= 0 ? 'good' : 'bad'}>{total >= 0 ? '+' : ''}{money(total)}</b>
          </div>
        )}
      </div>
      {list.length === 0 && (
        <>
          <p className="hub-intro">Başka semtte ikinci bir saha aç. Müdür işletir, gece ciro kasana gelir; sen yalnızca büyük kararları verirsin.</p>
          <div className="semt-preview">
            {sube.SEMT_IDS.map((id) => (
              <div key={id} className="sp" style={{ ['--semt' as string]: SEMT_LOOK[id].color }}>
                <span className="sp-ico"><Ico icon={SEMT_LOOK[id].icon} size={18} /></span>
                <b>{short(id)}</b>
                <small>{money(sube.SEMTLER[id].cost)}</small>
              </div>
            ))}
          </div>
        </>
      )}
      {list.length > 0 && <div className="br-list">{list.map((b) => <BranchRow key={b.id} b={b} />)}</div>}
      {locked && <p className="hub-lock"><Ico icon={Lock} size={14} /> {locked}</p>}
      {canMore && (
        <Btn kind={locked ? 'ghost' : 'primary'} onClick={() => setOpen(true)} disabled={locked}>
          <Ico icon={Plus} size={15} /> Yeni şube aç
        </Btn>
      )}
      {open && <OpenSheet onClose={() => setOpen(false)} onOpen={(semt, manager) => { dispatch({ type: 'BRANCH_OPEN', semt, manager }); setOpen(false); }} />}
    </section>
  );
}

/** Şube sözleşmesi: maaşlı, yüzdelik ya da kiraya ver. Haftada bir değişir. */
function DealPicker({ b }: { b: Branch }) {
  const s = useS();
  const dispatch = useGame((x) => x.dispatch);
  const ask = useGame((x) => x.confirm);
  const cur = sube.dealOf(b);
  const [show, setShow] = useState(false);
  const pick = (d: sube.BranchDeal) => {
    ask({ title: `${short(b.semt)}: ${sube.DEALS[d].label}`, text: `${sube.DEALS[d].desc} Sözleşme ${sube.DEAL_GAP} gün değişmez.`, ok: 'Anlaş', onOk: () => { dispatch({ type: 'BRANCH_DEAL', id: b.id, deal: d }); setShow(false); } });
  };
  return (
    <div className="deal">
      <button className="deal-h" onClick={() => setShow(!show)}>
        <span>Sözleşme: <b>{sube.DEALS[cur].short}</b></span>
        <small>Günde ≈ {signedMoney(sube.expectedNet(b.semt, b.manager, b.level, cur))} · {show ? 'kapat' : 'değiştir'}</small>
      </button>
      {show && (
        <div className="deal-opts">
          {sube.DEAL_IDS.map((d) => {
            const why = sube.canSetDeal(s, b, d);
            const net = sube.expectedNet(b.semt, b.manager, b.level, d);
            return (
              <button key={d} className={`deal-o ${cur === d ? 'on' : ''}`} disabled={!!why} onClick={() => pick(d)}>
                <b>{sube.DEALS[d].label}</b>
                <small>{sube.DEALS[d].desc}</small>
                <em className={net >= 0 ? 'good' : 'bad'}>Günde ≈ {signedMoney(net)}{d === 'kira' ? ' sabit' : ''}</em>
                {why && cur !== d && <i>{why}</i>}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

function BranchRow({ b }: { b: Branch }) {
  const s = useS();
  const dispatch = useGame((x) => x.dispatch);
  const look = SEMT_LOOK[b.semt];
  const cond = Math.round(b.condition);
  return (
    <div className="br" style={{ ['--semt' as string]: look.color }}>
      <div className="br-h">
        <span className="sp-ico"><Ico icon={look.icon} size={19} /></span>
        <div>
          <b>{short(b.semt)}</b>
          <small><Ico icon={UserRound} size={11} /> {sube.dealOf(b) === 'kira' ? 'Kiracı işletiyor' : `${sube.MANAGER[b.manager].label} · ${sube.DEALS[sube.dealOf(b)].short}`}{(b.promoDays ?? 0) > 0 ? ` · kampanya ${b.promoDays} gün` : ''}</small>
        </div>
        <Pitches level={b.level} />
      </div>
      <div className="br-kpi">
        <div><small>Dün maç</small><b>{b.lastMatches}/{sube.branchSlots(b.level)}</b></div>
        <div><small>Dün net</small><b className={b.lastNet >= 0 ? 'good' : 'bad'}>{b.lastNet >= 0 ? '+' : ''}{money(b.lastNet).replace(/\s₺/, '')}</b></div>
        <div><small>Durum</small><b className={cond < 40 ? 'bad' : cond < 65 ? 'warn' : ''}>%{cond}</b><i className="t-bar static"><b style={{ width: `${cond}%` }} className={cond < 40 ? 'bad' : cond < 65 ? 'warn' : ''} /></i></div>
      </div>
      <DealPicker b={b} />
      <div className="br-a">
        <Btn kind="sm" onClick={() => dispatch({ type: 'BRANCH_MAINT', id: b.id })} disabled={sube.canMaintainBranch(s, b)}><Ico icon={Wrench} size={13} /> Bakım · {money(sube.BRANCH_MAINT)}</Btn>
        {b.level < sube.BRANCH_MAX_LEVEL && (
          <Btn kind="sm primary" onClick={() => dispatch({ type: 'BRANCH_UPGRADE', id: b.id })} disabled={sube.canUpgradeBranch(s, b)}>
            {b.level === 1 ? '2. saha' : 'Kapalı saha'} · {money(sube.branchUpgradeCost(b))}
          </Btn>
        )}
      </div>
    </div>
  );
}

function SemtBar({ label, v, bad }: { label: string; v: number; bad?: boolean }) {
  return (
    <span className={`sbar ${bad ? 'bad' : ''}`}>
      <small>{label}</small>
      <i><u style={{ width: `${Math.round(Math.min(1, v) * 100)}%` }} /></i>
    </span>
  );
}

function SemtCard({ s, id, on, onPick }: { s: GameState; id: SemtId; on: boolean; onPick: () => void }) {
  const d = sube.SEMTLER[id];
  const look = SEMT_LOOK[id];
  const taken = sube.branches(s).some((b) => b.semt === id);
  const why = sube.canOpenBranch(s, id);
  return (
    <button className={`semt ${on ? 'on' : ''}`} disabled={taken} onClick={onPick} style={{ ['--semt' as string]: look.color }}>
      <span className="sp-ico"><Ico icon={taken ? Check : look.icon} size={20} /></span>
      <div>
        <b>{short(id)}</b>
        <small>{d.pitch}</small>
        <div className="semt-bars">
          <SemtBar label="Hafta içi talep" v={d.demand / 1.1} />
          <SemtBar label="Hafta sonu" v={(d.demand * d.weekendMul) / 1.6} />
          <SemtBar label="Saat ücreti" v={d.price / 3200} />
          <SemtBar label="Kira yükü" v={d.rent / 5000} bad />
        </div>
        <div className="semt-stats">
          <span>Kira <b>{money(d.rent)}</b>/gün</span>
          <span>Saat <b>{money(d.price)}</b></span>
          <span>Günde ≈ <b className={sube.expectedNet(id) >= 0 ? 'good' : 'bad'}>{signedMoney(sube.expectedNet(id))}</b></span>
        </div>
        {taken ? <em>Şuben var</em> : why && why !== 'Kasada yeterli para yok' ? <em>{why}</em> : null}
      </div>
      <strong className="gold">{money(d.cost)}</strong>
    </button>
  );
}

function OpenSheet({ onClose, onOpen }: { onClose: () => void; onOpen: (semt: SemtId, m: Branch['manager']) => void }) {
  const s = useS();
  const [semt, setSemt] = useState<SemtId | null>(null);
  const [mgr, setMgr] = useState<Branch['manager']>('usta');
  return (
    <Overlay onClose={onClose} className="open-branch">
      <h2>Yeni şube</h2>
      <p className="note">Her semtin kendine göre müşterisi var. Şube her gece kendi cirosunu ve sorunlarını getirir.</p>
      <div className="semt-list">
        {sube.SEMT_IDS.map((id) => <SemtCard key={id} s={s} id={id} on={semt === id} onPick={() => setSemt(id)} />)}
      </div>
      <h4 className="mini-h">Müdür</h4>
      <div className="mgr">
        {(['usta', 'akraba'] as const).map((m) => (
          <button key={m} className={mgr === m ? 'on' : ''} onClick={() => setMgr(m)}>
            <span className="sp-ico"><Ico icon={UserRound} size={17} /></span>
            <b>{sube.MANAGER[m].label}</b>
            <small>{sube.MANAGER[m].desc}</small>
            <em>{money(sube.MANAGER[m].wage)}/gün{sube.MANAGER[m].setup < 1 ? ` · kuruluş −%${Math.round((1 - sube.MANAGER[m].setup) * 100)}` : ''}</em>
          </button>
        ))}
      </div>
      <Btn kind="primary big" onClick={() => semt && onOpen(semt, mgr)} disabled={!semt ? 'Önce bir semt seç' : sube.canOpenBranch(s, semt, mgr)}>
        {semt ? `${short(semt)} şubesini aç · ${money(sube.openCost(semt, mgr))}` : 'Semt seç'}
      </Btn>
      <Btn kind="ghost" onClick={onClose}>Vazgeç</Btn>
    </Overlay>
  );
}
