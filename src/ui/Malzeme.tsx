import { Footprints, Hand, PackagePlus } from 'lucide-react';
import { malzeme, money } from '../engine';
import type { GearId } from '../engine/systems/malzeme';
import { Btn, Card } from './common';
import { Ico } from './icons';
import { sfx } from './sfx';
import { useGame, useS } from './store';

const ICON = { krampon: Footprints, eldiven: Hand } as const;

/** Krampon ve eldiven kiralama dolabı */
export function MalzemeCard() {
  const s = useS();
  if (s.day < malzeme.GEAR_DAY) return null;
  const earned = malzeme.GEAR_IDS.reduce((a, id) => a + (s.malzeme?.[id]?.earned ?? 0), 0);
  return (
    <Card title={<><Ico icon={PackagePlus} size={17} /> Malzeme dolabı</>} right={earned > 0 ? <small className="good">toplam +{money(earned)}</small> : <small className="muted">kiralık krampon, eldiven</small>}>
      <p className="note top">Kramponunu unutan, eldivensiz kaleci çok. Dolaba koy, maçta kiralasınlar. Kiralandıkça yıpranır, yırtılan çöpe gider; ara sıra biri de geri getirmez.</p>
      {malzeme.GEAR_IDS.map((id) => <GearRow key={id} id={id} />)}
    </Card>
  );
}

function GearRow({ id }: { id: GearId }) {
  const s = useS();
  const dispatch = useGame((x) => x.dispatch);
  const g = malzeme.GEAR[id];
  const st = s.malzeme?.[id];
  const n = st?.count ?? 0;
  const wear = Math.round(st?.wear ?? 0);
  return (
    <div className={`gear ${n === 0 ? 'empty' : n <= 1 ? 'low' : ''}`}>
      <span className="gear-ico"><Ico icon={ICON[id]} size={18} /></span>
      <div className="gear-mid">
        <b>{g.label}</b>
        <small>{n > 0 ? `${n}/${g.max} ${g.unit} · maç başı ~${Math.round(g.perMatch * 10) / 10} kiralanır` : 'Dolap boş: kiralama yok'}</small>
        {n > 0 && <i className="gear-bar" title="Sıradaki çiftin yıpranması"><b style={{ width: `${wear}%` }} /></i>}
        <small className="muted">Paket {g.pack} {g.unit} {money(g.cost)} · kira {money(g.rent)} · ~{malzeme.paybackMatches(id)} maçta kendini çıkarır</small>
      </div>
      <Btn kind="sm primary" disabled={malzeme.canBuy(s, id)} onClick={() => { dispatch({ type: 'GEAR_BUY', id }); sfx.coin(); }}>+{g.pack}</Btn>
    </div>
  );
}
