import { useState } from 'react';
import { BookMarked, Check, X } from 'lucide-react';
import { defter } from '../engine';
import { buyPerk, loadDefter } from './defterStore';
import { Ico } from './icons';
import { buzz, sfx } from './sfx';

/** Usta defteri: oyunlar arası biriken puan ve kalıcı avantajlar */
export function DefterSheet({ onClose }: { onClose: () => void }) {
  const [d, setD] = useState(loadDefter);
  const buy = (id: string) => {
    if (buyPerk(id)) { sfx.win(); buzz(40); setD(loadDefter()); }
  };
  return (
    <div className="overlay top" onClick={onClose}>
      <div className="sheet help defter" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-h">
          <h2><Ico icon={BookMarked} size={20} /> Usta defteri</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Kapat"><Ico icon={X} /></button>
        </div>
        <div className="defter-hero">
          <b>{d.points}</b>
          <small>defter puanı</small>
        </div>
        <p className="note">Her oyun bittiğinde, kazansan da kaybetsen de, rütbe puanına ve dayandığın güne göre deftere puan yazılır. Aldığın avantajlar sonraki bütün oyunlarda geçerli.</p>
        <ul className="perks">
          {defter.PERKS.map((p) => {
            const own = d.owned.includes(p.id);
            const can = !own && d.points >= p.cost;
            return (
              <li key={p.id} className={own ? 'own' : ''}>
                <div>
                  <b>{p.name}</b>
                  <small>{p.desc}</small>
                </div>
                {own ? (
                  <span className="perk-own"><Ico icon={Check} size={14} /> Senin</span>
                ) : (
                  <button className={`btn sm ${can ? 'primary' : ''}`} disabled={!can} onClick={() => buy(p.id)}>{p.cost} puan</button>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}

/** Giriş ekranındaki defter düğmesi */
export function DefterButton() {
  const [open, setOpen] = useState(false);
  const d = loadDefter();
  const affordable = defter.PERKS.some((p) => !d.owned.includes(p.id) && d.points >= p.cost);
  return (
    <>
      <button className={`btn ghost defter-btn ${affordable ? 'glow' : ''}`} onClick={() => setOpen(true)}>
        <Ico icon={BookMarked} size={16} /> Usta defteri · {d.points} puan{d.owned.length ? ` · ${d.owned.length} avantaj` : ''}
      </button>
      {open && <DefterSheet onClose={() => setOpen(false)} />}
    </>
  );
}
