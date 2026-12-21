import { useState, type ReactNode } from 'react';
import { ArrowUp, Banknote, ChevronRight, HeartCrack, Lock, Megaphone, Shield, Swords, Trophy, Users } from 'lucide-react';
import { kulup, money, tesis, WEEKDAYS, weekday, type Club, type GameState, type Player } from '../engine';
import { Btn, Overlay } from './common';
import { Crest } from './Crest';
import { Ico } from './icons';
import { useGame, useS } from './store';
import { ClubHub, ClubLogo } from './KulupHub';

const POS: Record<Player['pos'], string> = { K: 'Kaleci', D: 'Defans', O: 'Orta saha', F: 'Forvet' };
const TIER_SHORT = ['Mahalle', 'İlçe', 'Amatör Süper', 'Bölgesel', '3. Lig'];

/** Oyuncu gücünün ligine göre rengi */
const grade = (p: Player, tier: number) => (p.power >= kulup.tierBase(tier) + 7 ? 'top' : p.power >= kulup.tierBase(tier) - 3 ? 'ok' : 'low');
const surname = (n: string) => n.split(' ').slice(-1)[0];

/** Oyuncunun kulüp arması: editördeki arma şekli ve ikinci renk */
function ClubCrest({ c, size }: { c: Club; size: number }) {
  return <ClubLogo c={c} size={size} />;
}

/** Bugünkü maç oynandıysa sıradaki günden say */
function matchWhen(day: number, played: boolean) {
  let d = played ? 1 : 0;
  while (d < 8 && !kulup.MATCH_DAYS.includes(weekday(day + d))) d++;
  return d === 0 ? 'Bugün' : d === 1 ? 'Yarın' : WEEKDAYS[weekday(day + d)];
}

/** Sıradaki maç: iki arma arasında gün, saat ve saha */
export function VsCard({ s, c }: { s: GameState; c: Club }) {
  const m = kulup.nextMatch(c);
  if (!m) return <div className="vs empty">Sezon bitti, yeni fikstür hazırlanıyor</div>;
  const home = m.home === c.name;
  const opp = home ? m.away : m.home;
  const oppRow = c.table.find((t) => t.name === opp);
  const edge = oppRow ? kulup.teamPower(s, c) - oppRow.power : 0;
  return (
    <div className="vs">
      <div className="vs-side">
        <ClubCrest c={c} size={38} />
        <b>{c.name}</b>
      </div>
      <div className="vs-mid">
        <small>{matchWhen(s.day, c.live?.day === s.day && !c.live.friendly)}</small>
        <b>{String(kulup.MATCH_HOUR).padStart(2, '0')}:00</b>
        <span className={`chip ${home ? 'good' : 'info'}`}>{home ? 'Evde' : 'Deplasman'}</span>
      </div>
      <div className="vs-side">
        <Crest name={opp} size={38} />
        <b>{opp}</b>
      </div>
      {oppRow && <p className={`vs-edge ${edge > 3 ? 'good' : edge < -3 ? 'bad' : ''}`}>{edge > 3 ? 'Kâğıt üstünde favorisin' : edge < -3 ? 'Rakip daha güçlü, taktiğe dikkat' : 'Denk maç'}</p>}
    </div>
  );
}

/** Mahalle Ligi'nden 3. Lig'e basamaklar */
export function TierLadder({ tier }: { tier: number }) {
  return (
    <ol className="ladder">
      {kulup.TIERS.map((t, i) => (
        <li key={t} className={i + 1 < tier ? 'done' : i + 1 === tier ? 'now' : ''}>
          <i />
          <small>{TIER_SHORT[i]}</small>
        </li>
      ))}
    </ol>
  );
}

export function ClubCard() {
  const s = useS();
  const [found, setFound] = useState(false);
  const [open, setOpen] = useState(false);
  const c = s.club;
  if (!c) {
    const locked = kulup.clubLocked(s);
    const hasTribun = tesis.lv(s, 'tribun') > 0;
    return (
      <section className="card club-promo">
        <div className="promo-crest"><Crest name="Esnafspor" color="#f3c94b" size={64} /></div>
        <h3>Kendi takımını kur</h3>
        <p>Formanı seç, Mahalle Ligi'ne başla. Her sezon ilk iki takım bir üst lige çıkar; 3. Lig'e varmak sezonlar sürer.</p>
        <TierLadder tier={0} />
        <ol className="steps">
          <li className={hasTribun ? 'done' : 'now'}>
            <span>{hasTribun ? '✓' : 'A'}</span>
            <div><b>{hasTribun ? 'Tribünün var: tam kadro' : 'Şimdi kur: mahalle takımı'}</b><small>{hasTribun ? `${money(kulup.FOUND_COST)} · 14 kişilik kadro, tribün dolu` : `${money(kulup.FOUND_COST_EARLY)} · 12 kişilik zayıf kadro, seyirci yarı yarıya. Zor başlarsın, transferle güçlenirsin.`}</small></div>
          </li>
          {!hasTribun && (
            <li>
              <span>B</span>
              <div><b>Ya da önce tribün kur</b><small>{tesis.lockedReason(s, 'tribun') ?? `Tesisler bölümünden · ${money(tesis.EXTRAS.tribun.costs[0])}`}; kulüp ${money(kulup.FOUND_COST)}, kadro güçlü</small></div>
            </li>
          )}
        </ol>
        <Btn kind={locked ? 'ghost' : 'primary big'} onClick={() => setFound(true)} disabled={locked}>
          <Ico icon={locked ? Lock : Shield} size={15} /> {locked ?? `Kulüp kur · ${money(kulup.foundCost(s))}`}
        </Btn>
        {found && <FoundSheet onClose={() => setFound(false)} disabled={kulup.canFound(s)} />}
      </section>
    );
  }
  const tab = kulup.sortedTable(c);
  const pos = tab.findIndex((t) => t.me) + 1;
  const r = c.lastResult;
  return (
    <section className="card club-card" style={{ ['--club' as string]: c.color }}>
      <button className="club-banner" onClick={() => setOpen(true)}>
        <ClubCrest c={c} size={50} />
        <div>
          <b>{c.name}</b>
          <small>{kulup.TIERS[c.tier - 1]} · güç {Math.round(kulup.teamPower(s, c))}</small>
        </div>
        <div className={`club-pos ${pos <= 2 ? 'up' : ''}`}>
          <b>{pos}.</b>
          <small>sıra</small>
        </div>
      </button>
      <TierLadder tier={c.tier} />
      <VsCard s={s} c={c} />
      <div className="club-sum">
        <div><small>Puan</small><b>{tab[pos - 1].pts}</b></div>
        <div><small>Hafta</small><b>{Math.min(kulup.weeksOf(c), c.week)}/{kulup.weeksOf(c)}</b></div>
        <div><small>Son maç</small><b className={r ? (r.gf > r.ga ? 'good' : r.gf < r.ga ? 'bad' : '') : ''}>{r ? `${r.gf}-${r.ga}` : '–'}</b></div>
        <div><small>Sponsor/gün</small><b>{money(c.sponsor).replace(/\s₺/, '')}</b></div>
      </div>
      <Btn kind="primary" onClick={() => setOpen(true)}>
        Kulübe git <Ico icon={ChevronRight} size={16} />
      </Btn>
      {open && <ClubHub onClose={() => setOpen(false)} />}
    </section>
  );
}

function FoundSheet({ onClose, disabled }: { onClose: () => void; disabled: string | null }) {
  const dispatch = useGame((x) => x.dispatch);
  const s = useS();
  const pre = s.clubPreset;
  const [name, setName] = useState(pre?.name ?? (s.sahaAdi ? `${s.sahaAdi.split(' ')[0]}spor` : 'Esnafspor'));
  const [color, setColor] = useState(pre?.color ?? kulup.COLORS[0]);
  const kit = pre?.kit && pre.name === name ? pre.kit : undefined;
  return (
    <Overlay onClose={onClose} className="found-sheet">
      <div className="found-preview" style={{ ['--club' as string]: color }}>
        <Crest name={name || 'Esnafspor'} color={color} size={86} shape={kit?.crest} accent={kit?.c2} symbol={kit && kit.symbol !== 'harf' ? kit.symbol : undefined} />
        <b>{name || 'Esnafspor'}</b>
        <small>{pre && pre.name === name ? 'Eski semtten gelen arma ve forma' : 'Mahalle Ligi · yeni kulüp'}</small>
      </div>
      <label className="field"><span>Kulüp adı</span><input value={name} maxLength={24} onChange={(e) => setName(e.target.value)} /></label>
      <div className="colors">{kulup.COLORS.map((c) => <button key={c} aria-label={c} className={c === color ? 'on' : ''} style={{ background: c }} onClick={() => setColor(c)} />)}</div>
      <p className="note">Federasyon tescili, forma ve 14 kişilik kadro. Lig maçları çarşamba ve pazar 15:00'te; çift devre, 14 hafta; ilk iki takım üst lige çıkar.</p>
      <Btn kind="primary big" onClick={() => { dispatch({ type: 'CLUB_FOUND', name, color }); onClose(); }} disabled={disabled}>Kur · {money(kulup.foundCost(s))}</Btn>
      <Btn kind="ghost" onClick={onClose}>Vazgeç</Btn>
    </Overlay>
  );
}



/** Tribün lideri: seyirci ve iç saha avantajı, ama taşkınlık riski */
export function LiderBox({ c }: { c: Club }) {
  const s = useS();
  const dispatch = useGame((x) => x.dispatch);
  const ask = useGame((x) => x.confirm);
  const L = c.lider;
  if (!L) {
    return (
      <div className="lider">
        <h4 className="mini-h"><Ico icon={Megaphone} size={13} /> Tribün lideri</h4>
        <p className="note">Davulu, megafonu, tezahüratıyla tribünü ayağa kaldırır: iç saha maçlarında seyirci +%{Math.round((kulup.LIDER_FANS - 1) * 100)}, takım daha çok gol atar. Ama sinirlenirse taşkınlık çıkar, federasyon ceza keser.</p>
        <Btn kind="sm primary" disabled={kulup.canHireLider(s)} onClick={() => dispatch({ type: 'LIDER', op: 'hire' })}>
          <Ico icon={Megaphone} size={13} /> Tut · {money(kulup.LIDER_HIRE)} + {money(kulup.LIDER_WAGE)}/gün
        </Btn>
      </div>
    );
  }
  const risk = Math.round(kulup.liderRisk(L.heat, false) * 100);
  return (
    <div className="lider on">
      <h4 className="mini-h"><Ico icon={Megaphone} size={13} /> Tribün lideri · {L.name}</h4>
      <div className="lider-heat">
        <small>Sinir</small>
        <i><b style={{ width: `${L.heat}%` }} className={L.heat > 60 ? 'hot' : L.heat > 35 ? 'warm' : ''} /></i>
        <small className={risk >= 20 ? 'bad' : 'muted'}>olay riski ~%{risk}</small>
      </div>
      <p className="note">Yenilgiler sinirini artırır. Sinir 60'ı geçerse ceza iki katı olur. Arada bir oturup konuş.</p>
      <div className="kt-a">
        <Btn kind="sm" disabled={s.cash < kulup.CALM_COST ? 'Kasada yok' : L.heat < 10 ? 'Zaten sakin' : null} onClick={() => dispatch({ type: 'LIDER', op: 'calm' })}>Sakinleştir · {money(kulup.CALM_COST)}</Btn>
        <Btn kind="sm ghost" onClick={() => ask({ title: `${L.name} gönderilsin mi?`, text: 'Seyirci ve iç saha avantajı gider, taşkınlık riski de.', ok: 'Gönder', danger: true, onOk: () => dispatch({ type: 'LIDER', op: 'fire' }) })}>Gönder</Btn>
      </div>
    </div>
  );
}
