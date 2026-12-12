import { useState } from 'react';
import { Lock, Shield, Trophy } from 'lucide-react';
import { kulup, money, WEEKDAYS, weekday, type Club, type Player } from '../engine';
import { Btn, Card, Overlay } from './common';
import { Ico } from './icons';
import { useGame, useS } from './store';

const POS: Record<Player['pos'], string> = { K: 'Kaleci', D: 'Defans', O: 'Orta saha', F: 'Forvet' };

function nextMatchText(day: number, c: Club) {
  const m = kulup.nextMatch(c);
  if (!m) return 'Fikstür hazırlanıyor';
  const opp = m.home === c.name ? m.away : m.home;
  let d = 0;
  while (d < 7 && !kulup.MATCH_DAYS.includes(weekday(day + d))) d++;
  const when = d === 0 ? 'Bugün 15:00' : d === 1 ? 'Yarın 15:00' : `${WEEKDAYS[weekday(day + d)]} 15:00`;
  return `${when} · ${m.home === c.name ? 'Evde' : 'Deplasman'} · ${opp}`;
}

export function ClubCard() {
  const s = useS();
  const [found, setFound] = useState(false);
  const [open, setOpen] = useState(false);
  const c = s.club;
  if (!c) {
    const why = kulup.canFound(s);
    const locked = kulup.clubLocked(s);
    return (
      <Card title="Kulüp">
        <p className="br-empty">{locked ? <><Ico icon={Lock} size={14} /> {locked}, sonra kendi takımını kur.</> : 'Kendi takımını kur, Mahalle Ligi\'nden 3. Lig\'e kadar yüksel.'}</p>
        <Btn kind={locked ? 'ghost' : 'primary'} onClick={() => setFound(true)} disabled={locked}>
          <Ico icon={Shield} size={15} /> Kulüp kur · {money(kulup.FOUND_COST)}
        </Btn>
        {found && <FoundSheet onClose={() => setFound(false)} disabled={why} />}
      </Card>
    );
  }
  const tab = kulup.sortedTable(c);
  const pos = tab.findIndex((t) => t.me) + 1;
  const r = c.lastResult;
  return (
    <Card title={<span className="club-title"><i style={{ background: c.color }} />{c.name}</span>} right={<span className="chip gold">{kulup.TIERS[c.tier - 1]}</span>}>
      <div className="club-sum" onClick={() => setOpen(true)}>
        <div><small>Sıra</small><b>{pos}.</b></div>
        <div><small>Puan</small><b>{tab[pos - 1].pts}</b></div>
        <div><small>Hafta</small><b>{Math.min(7, c.week)}/7</b></div>
        <div><small>Son maç</small><b className={r ? (r.gf > r.ga ? 'good' : r.gf < r.ga ? 'bad' : '') : ''}>{r ? `${r.gf}-${r.ga}` : '–'}</b></div>
      </div>
      <p className="club-next">{nextMatchText(s.day, c)}</p>
      <Btn kind="ghost" onClick={() => setOpen(true)}>Kulübe git</Btn>
      {open && <ClubSheet onClose={() => setOpen(false)} />}
    </Card>
  );
}

function FoundSheet({ onClose, disabled }: { onClose: () => void; disabled: string | null }) {
  const dispatch = useGame((x) => x.dispatch);
  const [name, setName] = useState('Esnafspor');
  const [color, setColor] = useState(kulup.COLORS[0]);
  return (
    <Overlay onClose={onClose}>
        <h2>Kulüp kur</h2>
        <p className="note">Federasyon tescili, forma ve 14 kişilik kadro. Lig maçları çarşamba ve pazar 15:00'te; ilk iki takım üst lige çıkar.</p>
        <label className="field"><span>Kulüp adı</span><input value={name} maxLength={24} onChange={(e) => setName(e.target.value)} /></label>
        <div className="colors">{kulup.COLORS.map((c) => <button key={c} aria-label={c} className={c === color ? 'on' : ''} style={{ background: c }} onClick={() => setColor(c)} />)}</div>
        <Btn kind="primary" onClick={() => { dispatch({ type: 'CLUB_FOUND', name, color }); onClose(); }} disabled={disabled}>Kur · {money(kulup.FOUND_COST)}</Btn>
        <Btn kind="ghost" onClick={onClose}>Vazgeç</Btn>
    </Overlay>
  );
}

function ClubSheet({ onClose }: { onClose: () => void }) {
  const s = useS();
  const dispatch = useGame((x) => x.dispatch);
  const [seg, setSeg] = useState<'lig' | 'kadro' | 'transfer'>('lig');
  const c = s.club!;
  const xi = new Set(kulup.lineup(c).map((p) => p.id));
  const wages = c.players.reduce((a, p) => a + p.wage, 0);
  return (
    <Overlay onClose={onClose} className="club-sheet">
        <div className="club-h">
          <span className="crest" style={{ background: c.color }}><Ico icon={Shield} size={20} /></span>
          <div><h2>{c.name}</h2><small>{kulup.TIERS[c.tier - 1]} · güç {Math.round(kulup.teamPower(s, c))}</small></div>
        </div>
        <div className="seg">
          {([['lig', 'Lig'], ['kadro', 'Kadro'], ['transfer', 'Transfer']] as const).map(([k, l]) => <button key={k} className={seg === k ? 'on' : ''} onClick={() => setSeg(k)}>{l}</button>)}
        </div>
        {seg === 'lig' && (
          <>
            <table className="league">
              <thead><tr><th>#</th><th>Takım</th><th>O</th><th>A</th><th>P</th></tr></thead>
              <tbody>
                {kulup.sortedTable(c).map((t, i) => (
                  <tr key={t.name} className={`${t.me ? 'me' : ''} ${i < 2 ? 'up' : ''}`}>
                    <td>{i + 1}</td><td>{t.name}</td><td>{t.played}</td><td>{t.gf - t.ga > 0 ? '+' : ''}{t.gf - t.ga}</td><td><b>{t.pts}</b></td>
                  </tr>
                ))}
              </tbody>
            </table>
            <h4 className="mini-h">Taktik</h4>
            <div className="seg">
              {([['savunma', 'Savunma'], ['dengeli', 'Dengeli'], ['hucum', 'Hücum']] as const).map(([k, l]) => <button key={k} className={c.tactic === k ? 'on' : ''} onClick={() => dispatch({ type: 'CLUB_TACTIC', tactic: k })}>{l}</button>)}
            </div>
            {c.lastResult && <p className="note"><Ico icon={Trophy} size={13} /> Son maç: {c.lastResult.gf}-{c.lastResult.ga} {c.lastResult.opp}{c.lastResult.goals.length ? ` · ${c.lastResult.goals.join(', ')}` : ''}</p>}
            {c.history.length > 0 && <p className="note">Geçmiş: {c.history.map((h) => `${kulup.TIERS[h.tier - 1]} ${h.pos}.`).join(' · ')}</p>}
          </>
        )}
        {seg === 'kadro' && (
          <>
            <p className="note">Günlük maaş {money(wages)} · sponsor {money(c.sponsor)}/gün · {c.players.length}/{kulup.SQUAD_MAX} oyuncu</p>
            <ul className="squad">
              {[...c.players].sort((a, b) => 'KDOF'.indexOf(a.pos) - 'KDOF'.indexOf(b.pos) || b.power - a.power).map((p) => (
                <li key={p.id} className={`${xi.has(p.id) ? 'xi' : ''} ${p.injured > 0 ? 'inj' : ''}`}>
                  <span className="pos">{p.pos}</span>
                  <div><b>{p.name}</b><small>{POS[p.pos]} · {p.age} yaş · {money(p.wage)}/gün{p.injured > 0 ? ` · sakat ${p.injured} gün` : ''}</small></div>
                  <span className="pow">{p.power}</span>
                  <Btn kind="sm ghost" onClick={() => dispatch({ type: 'CLUB_SELL', id: p.id })} disabled={kulup.canSell(s, p.id)}>Sat</Btn>
                </li>
              ))}
            </ul>
          </>
        )}
        {seg === 'transfer' && (
          <>
            <p className="note">Serbest oyuncular 3 günde bir yenilenir. Pazarlık ederse %20 indirim olabilir ama oyuncu başka kulübe de gidebilir.</p>
            <ul className="squad">
              {c.market.map((p) => (
                <li key={p.id}>
                  <span className="pos">{p.pos}</span>
                  <div><b>{p.name}</b><small>{p.age} yaş · {money(p.wage)}/gün · bonservis <em className="gold">{money(kulup.transferFee(p))}</em></small></div>
                  <span className="pow">{p.power}</span>
                  <div className="buy2">
                    <Btn kind="sm primary" onClick={() => dispatch({ type: 'CLUB_BUY', id: p.id, haggle: false })} disabled={kulup.canBuy(s, p.id)}>Al</Btn>
                    <Btn kind="sm ghost" onClick={() => dispatch({ type: 'CLUB_BUY', id: p.id, haggle: true })} disabled={kulup.canBuy(s, p.id)}>Pazarlık</Btn>
                  </div>
                </li>
              ))}
              {!c.market.length && <li className="muted">Bu hafta serbest oyuncu kalmadı.</li>}
            </ul>
          </>
        )}
        <Btn kind="ghost" onClick={onClose}>Kapat</Btn>
    </Overlay>
  );
}
