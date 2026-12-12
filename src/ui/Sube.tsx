import { useState } from 'react';
import { Lock, MapPin, Plus, Wrench } from 'lucide-react';
import { money, sube, type Branch, type SemtId } from '../engine';
import { Btn, Card } from './common';
import { Ico } from './icons';
import { useGame, useS } from './store';

export function BranchesCard() {
  const s = useS();
  const dispatch = useGame((x) => x.dispatch);
  const [open, setOpen] = useState(false);
  const list = sube.branches(s);
  const locked = sube.branchLocked(s);
  const total = list.reduce((a, b) => a + b.lastNet, 0);
  const canMore = list.length < sube.SEMT_IDS.length;
  return (
    <Card title="Şubeler" right={list.length ? <span className={`chip ${total >= 0 ? 'good' : 'bad'}`}>Dün {total >= 0 ? '+' : ''}{money(total)}</span> : undefined}>
      {list.length === 0 && (
        <p className="br-empty">{locked ? <><Ico icon={Lock} size={14} /> {locked}</> : 'Başka semtte ikinci bir saha aç; müdür işletir, gece ciro gelir.'}</p>
      )}
      <div className="br-list">
        {list.map((b) => <BranchRow key={b.id} b={b} />)}
      </div>
      {canMore && (
        <Btn kind={locked ? 'ghost' : 'primary'} onClick={() => setOpen(true)} disabled={locked}>
          <Ico icon={Plus} size={15} /> Yeni şube aç
        </Btn>
      )}
      {open && <OpenSheet onClose={() => setOpen(false)} onOpen={(semt, manager) => { dispatch({ type: 'BRANCH_OPEN', semt, manager }); setOpen(false); }} />}
    </Card>
  );
}

function BranchRow({ b }: { b: Branch }) {
  const s = useS();
  const dispatch = useGame((x) => x.dispatch);
  const d = sube.SEMTLER[b.semt];
  return (
    <div className="br">
      <div className="br-h">
        <span className="t-ico"><Ico icon={MapPin} size={17} /></span>
        <div>
          <b>{d.name}</b>
          <small>{sube.MANAGER[b.manager].label} · {5 * b.level} maç saati</small>
        </div>
        <span className="pips">{[1, 2, 3].map((i) => <i key={i} className={i <= b.level ? 'on' : ''} />)}</span>
      </div>
      <div className="br-kpi">
        <span>Dün <b>{b.lastMatches}</b> maç</span>
        <span className={b.lastNet >= 0 ? 'good' : 'bad'}>{b.lastNet >= 0 ? '+' : ''}{money(b.lastNet)}</span>
        <i className="t-bar static"><b style={{ width: `${b.condition}%` }} className={b.condition < 40 ? 'bad' : b.condition < 65 ? 'warn' : ''} /></i>
      </div>
      <div className="br-a">
        <Btn kind="sm" onClick={() => dispatch({ type: 'BRANCH_MAINT', id: b.id })} disabled={sube.canMaintainBranch(s, b)}><Ico icon={Wrench} size={13} /> {money(sube.BRANCH_MAINT)}</Btn>
        {b.level < sube.BRANCH_MAX_LEVEL && (
          <Btn kind="sm primary" onClick={() => dispatch({ type: 'BRANCH_UPGRADE', id: b.id })} disabled={sube.canUpgradeBranch(s, b)}>
            {b.level === 1 ? '2. saha' : 'Kapalı saha'} · {money(sube.branchUpgradeCost(b))}
          </Btn>
        )}
      </div>
    </div>
  );
}

function OpenSheet({ onClose, onOpen }: { onClose: () => void; onOpen: (semt: SemtId, m: Branch['manager']) => void }) {
  const s = useS();
  const [semt, setSemt] = useState<SemtId | null>(null);
  const [mgr, setMgr] = useState<Branch['manager']>('usta');
  return (
    <div className="overlay" onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        <h2>Yeni şube</h2>
        <div className="semt-list">
          {sube.SEMT_IDS.map((id) => {
            const d = sube.SEMTLER[id];
            const why = sube.canOpenBranch(s, id);
            const taken = sube.branches(s).some((b) => b.semt === id);
            return (
              <button key={id} className={`semt ${semt === id ? 'on' : ''}`} disabled={taken} onClick={() => setSemt(id)}>
                <b>{d.name.replace(' şubesi', '')}</b>
                <small>{d.pitch}</small>
                <span><em className="gold">{money(d.cost)}</em> · kira {money(d.rent)}/gün · saat {money(d.price)}</span>
                {taken ? <small className="muted">Şuben var</small> : why && why !== 'Kasada yeterli para yok' ? <small className="muted">{why}</small> : null}
              </button>
            );
          })}
        </div>
        <h4 className="mini-h">Müdür</h4>
        <div className="seg">
          {(['usta', 'akraba'] as const).map((m) => (
            <button key={m} className={mgr === m ? 'on' : ''} onClick={() => setMgr(m)}>{sube.MANAGER[m].label} · {money(sube.MANAGER[m].wage)}</button>
          ))}
        </div>
        <p className="note">{sube.MANAGER[mgr].desc}</p>
        <Btn kind="primary" onClick={() => semt && onOpen(semt, mgr)} disabled={!semt ? 'Semt seç' : sube.canOpenBranch(s, semt)}>
          {semt ? `${sube.SEMTLER[semt].name} aç · ${money(sube.SEMTLER[semt].cost)}` : 'Semt seç'}
        </Btn>
        <Btn kind="ghost" onClick={onClose}>Vazgeç</Btn>
      </div>
    </div>
  );
}
