import { useState, type ReactNode } from 'react';
import { ArrowUp, Banknote, ChevronRight, HeartCrack, Lock, Megaphone, Shield, Swords, Trophy, Users } from 'lucide-react';
import { kulup, money, tesis, WEEKDAYS, weekday, type Club, type GameState, type Player } from '../engine';
import { Btn, Overlay } from './common';
import { Crest } from './Crest';
import { Ico } from './icons';
import { useGame, useS } from './store';
import { useStil } from './stil';

const POS: Record<Player['pos'], string> = { K: 'Kaleci', D: 'Defans', O: 'Orta saha', F: 'Forvet' };
const TIER_SHORT = ['Mahalle', 'İlçe', 'Amatör Süper', 'Bölgesel', '3. Lig'];

/** Oyuncu gücünün ligine göre rengi */
const grade = (p: Player, tier: number) => (p.power >= kulup.tierBase(tier) + 7 ? 'top' : p.power >= kulup.tierBase(tier) - 3 ? 'ok' : 'low');
const surname = (n: string) => n.split(' ').slice(-1)[0];

/** Oyuncunun kulüp arması: editördeki arma şekli ve ikinci renk */
function ClubCrest({ c, size }: { c: Club; size: number }) {
  const st = useStil((x) => x.stil);
  return <Crest name={c.name} color={c.color} size={size} shape={st.crest} accent={st.c2} />;
}

function matchWhen(day: number) {
  let d = 0;
  while (d < 7 && !kulup.MATCH_DAYS.includes(weekday(day + d))) d++;
  return d === 0 ? 'Bugün' : d === 1 ? 'Yarın' : WEEKDAYS[weekday(day + d)];
}

/** Sıradaki maç: iki arma arasında gün, saat ve saha */
function VsCard({ s, c }: { s: GameState; c: Club }) {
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
        <small>{matchWhen(s.day)}</small>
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
function TierLadder({ tier }: { tier: number }) {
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
              <div><b>Ya da önce tribün kur</b><small>{tesis.lockedReason(s, 'tribun') ?? `Tesisler sekmesinden · ${money(tesis.EXTRAS.tribun.costs[0])}`}; kulüp ${money(kulup.FOUND_COST)}, kadro güçlü</small></div>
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
        <div><small>Hafta</small><b>{Math.min(7, c.week)}/7</b></div>
        <div><small>Son maç</small><b className={r ? (r.gf > r.ga ? 'good' : r.gf < r.ga ? 'bad' : '') : ''}>{r ? `${r.gf}-${r.ga}` : '–'}</b></div>
        <div><small>Sponsor/gün</small><b>{money(c.sponsor).replace(' ₺', '')}</b></div>
      </div>
      <Btn kind="primary" onClick={() => setOpen(true)}>
        Kulübe git <Ico icon={ChevronRight} size={16} />
      </Btn>
      {open && <ClubSheet onClose={() => setOpen(false)} />}
    </section>
  );
}

function FoundSheet({ onClose, disabled }: { onClose: () => void; disabled: string | null }) {
  const dispatch = useGame((x) => x.dispatch);
  const s = useS();
  const [name, setName] = useState(s.sahaAdi ? `${s.sahaAdi.split(' ')[0]}spor` : 'Esnafspor');
  const [color, setColor] = useState(kulup.COLORS[0]);
  return (
    <Overlay onClose={onClose} className="found-sheet">
      <div className="found-preview" style={{ ['--club' as string]: color }}>
        <Crest name={name || 'Esnafspor'} color={color} size={86} />
        <b>{name || 'Esnafspor'}</b>
        <small>Mahalle Ligi · yeni kulüp</small>
      </div>
      <label className="field"><span>Kulüp adı</span><input value={name} maxLength={24} onChange={(e) => setName(e.target.value)} /></label>
      <div className="colors">{kulup.COLORS.map((c) => <button key={c} aria-label={c} className={c === color ? 'on' : ''} style={{ background: c }} onClick={() => setColor(c)} />)}</div>
      <p className="note">Federasyon tescili, forma ve 14 kişilik kadro. Lig maçları çarşamba ve pazar 15:00'te; ilk iki takım üst lige çıkar.</p>
      <Btn kind="primary big" onClick={() => { dispatch({ type: 'CLUB_FOUND', name, color }); onClose(); }} disabled={disabled}>Kur · {money(kulup.foundCost(s))}</Btn>
      <Btn kind="ghost" onClick={onClose}>Vazgeç</Btn>
    </Overlay>
  );
}

/** İlk 11'i 4-4-2 dizilişte sahaya yerleştirir */
function Formation({ c }: { c: Club }) {
  const left = [...kulup.lineup(c)];
  const rows: { pos: Player['pos']; n: number; y: number }[] = [
    { pos: 'F', n: 2, y: 16 },
    { pos: 'O', n: 4, y: 41 },
    { pos: 'D', n: 4, y: 65 },
    { pos: 'K', n: 1, y: 87 },
  ];
  const take = (pos: Player['pos']) => {
    const i = left.findIndex((p) => p.pos === pos);
    return i >= 0 ? left.splice(i, 1)[0] : null;
  };
  const slots = rows.map((r) => ({ ...r, ps: Array.from({ length: r.n }, () => take(r.pos)) }));
  // mevkisi eksik kalan yerlere ilk 11'in geri kalanı geçer
  for (const r of slots) r.ps = r.ps.map((p) => p ?? left.shift() ?? null);
  return (
    <div className="formation">
      <i className="f-box top" /><i className="f-box bot" /><i className="f-mid" /><i className="f-circle" />
      {slots.flatMap((r) =>
        r.ps.map((p, i) => (
          <div key={`${r.pos}${i}`} className={`token ${p ? grade(p, c.tier) : 'none'}`} style={{ left: `${((i + 1) / (r.n + 1)) * 100}%`, top: `${r.y}%` }}>
            <b>{p ? p.power : '?'}</b>
            <small>{p ? surname(p.name) : 'Eksik'}</small>
          </div>
        )),
      )}
    </div>
  );
}

function PlayerRow({ p, c, children, xi }: { p: Player; c: Club; children?: ReactNode; xi?: boolean }) {
  return (
    <li className={`${xi ? 'xi' : ''} ${p.injured > 0 ? 'inj' : ''}`}>
      <span className={`pos pos-${p.pos}`}>{p.pos}</span>
      <div>
        <b>{p.name}{p.injured > 0 && <Ico icon={HeartCrack} size={12} />}{(p.loanFee || p.loanUntil) && <em className="loan-tag">KİRALIK</em>}{p.listed && <em className="loan-tag list">LİSTEDE</em>}</b>
        <small>{POS[p.pos]} · {p.age} yaş · {money(p.wage)}/gün{p.injured > 0 ? ` · sakat ${p.injured} gün` : ''}</small>
      </div>
      <span className={`pow ${grade(p, c.tier)}`}>{p.power}</span>
      {children}
    </li>
  );
}

/** Tribün lideri: seyirci ve iç saha avantajı, ama taşkınlık riski */
function LiderBox({ c }: { c: Club }) {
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

function ClubSheet({ onClose }: { onClose: () => void }) {
  const s = useS();
  const dispatch = useGame((x) => x.dispatch);
  const ask = useGame((x) => x.confirm);
  const [seg, setSeg] = useState<'lig' | 'kadro' | 'transfer'>('lig');
  const c = s.club!;
  const xi = kulup.lineup(c);
  const xiIds = new Set(xi.map((p) => p.id));
  const wages = c.players.reduce((a, p) => a + p.wage, 0);
  const weakest = (pos: Player['pos']) => Math.min(999, ...xi.filter((p) => p.pos === pos).map((p) => p.power));
  const sorted = [...c.players].sort((a, b) => 'KDOF'.indexOf(a.pos) - 'KDOF'.indexOf(b.pos) || b.power - a.power);
  const next = c.tier < kulup.TIERS.length ? kulup.TIERS[c.tier] : null;
  return (
    <Overlay onClose={onClose} className="club-sheet">
      <div className="club-hero" style={{ ['--club' as string]: c.color }}>
        <ClubCrest c={c} size={58} />
        <div>
          <h2>{c.name}</h2>
          <small>{kulup.TIERS[c.tier - 1]} · {c.players.length} oyuncu</small>
        </div>
        <div className="club-pow"><b>{Math.round(kulup.teamPower(s, c))}</b><small>güç</small></div>
      </div>
      <div className="seg">
        {([['lig', 'Lig', Trophy], ['kadro', 'Kadro', Users], ['transfer', 'Transfer', Banknote]] as const).map(([k, l, ic]) => (
          <button key={k} className={seg === k ? 'on' : ''} onClick={() => setSeg(k)}><Ico icon={ic} size={14} /> {l}</button>
        ))}
      </div>
      {seg === 'lig' && (
        <>
          <VsCard s={s} c={c} />
          <table className="league">
            <thead><tr><th>#</th><th>Takım</th><th>O</th><th>AV</th><th>P</th></tr></thead>
            <tbody>
              {kulup.sortedTable(c).map((t, i) => (
                <tr key={t.name} className={`${t.me ? 'me' : ''} ${i < 2 ? 'up' : ''} ${i === 1 ? 'cut' : ''}`}>
                  <td>{i + 1}</td>
                  <td><span className="tm"><Crest name={t.name} color={t.me ? c.color : undefined} size={16} />{t.name}</span></td>
                  <td>{t.played}</td>
                  <td>{t.gf - t.ga > 0 ? '+' : ''}{t.gf - t.ga}</td>
                  <td><b>{t.pts}</b></td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="legend"><i /> {next ? `İlk iki takım bir üst lige çıkar: ${next}` : 'İlk iki takım kupayı kaldırır'}</p>
          <h4 className="mini-h"><Ico icon={Swords} size={13} /> Taktik</h4>
          <div className="seg">
            {([['savunma', 'Savunma'], ['dengeli', 'Dengeli'], ['hucum', 'Hücum']] as const).map(([k, l]) => <button key={k} className={c.tactic === k ? 'on' : ''} onClick={() => dispatch({ type: 'CLUB_TACTIC', tactic: k })}>{l}</button>)}
          </div>
          <LiderBox c={c} />
          {c.lastResult && (
            <div className={`last-match ${c.lastResult.gf > c.lastResult.ga ? 'good' : c.lastResult.gf < c.lastResult.ga ? 'bad' : ''}`}>
              <small>Son maç</small>
              <b>{c.name} {c.lastResult.gf} – {c.lastResult.ga} {c.lastResult.opp}</b>
              {c.lastResult.goals.length > 0 && <span>Goller: {c.lastResult.goals.join(', ')}</span>}
            </div>
          )}
          {c.history.length > 0 && (
            <div className="club-hist">
              {c.history.map((h, i) => <span key={i} className={`chip ${h.pos <= 2 ? 'good' : ''}`}>{h.season}. sezon · {TIER_SHORT[h.tier - 1]} {h.pos}.</span>)}
            </div>
          )}
        </>
      )}
      {seg === 'kadro' && (
        <>
          <Formation c={c} />
          <div className="kadro-kpi">
            <span>Maaş <b>{money(wages)}</b>/gün</span>
            <span>Sponsor <b className="good">{money(c.sponsor)}</b>/gün</span>
            <span><b>{c.players.length}</b>/{kulup.SQUAD_MAX} kişi</span>
          </div>
          <ul className="squad">
            {sorted.map((p) => (
              <PlayerRow key={p.id} p={p} c={c} xi={xiIds.has(p.id)}>
                {p.loanUntil ? <span className="loan-left">{Math.max(0, p.loanUntil - s.day)} gün</span> : (
                <div className="pl-acts">
                <Btn kind="sm ghost" onClick={() => dispatch({ type: 'CLUB_LIST', id: p.id })}>{p.listed ? 'Çek' : 'Listele'}</Btn>
                <Btn
                  kind="sm ghost"
                  onClick={() => ask({ title: `${p.name} satılsın mı?`, text: `${POS[p.pos]}, güç ${p.power}. Bonservis olarak ${money(kulup.sellFee(p))} kasaya girer.`, ok: `Sat · ${money(kulup.sellFee(p))}`, danger: true, onOk: () => dispatch({ type: 'CLUB_SELL', id: p.id }) })}
                  disabled={kulup.canSell(s, p.id)}
                >
                  Sat
                </Btn>
                </div>
                )}
              </PlayerRow>
            ))}
          </ul>
        </>
      )}
      {seg === 'transfer' && (
        <>
          <p className="note">Serbest oyuncular 3 günde bir yenilenir. Pazarlıkta %50 şansla %20 indirim alırsın; olmazsa oyuncu başka kulübe gider. Kiralıklar üst ligden gelir, {kulup.LOAN_DAYS} gün sonra döner. Kadrodan "Listele" dediğin oyuncuya birkaç gün içinde teklif gelir.</p>
          <ul className="squad market">
            {c.market.map((p) => {
              const better = p.power - weakest(p.pos);
              return (
                <PlayerRow key={p.id} p={p} c={c}>
                  {p.loanFee ? (
                    <div className="buy2">
                      <em className="fee">{money(p.loanFee)}<small> / {kulup.LOAN_DAYS} gün</small></em>
                      <div>
                        <Btn kind="sm primary" onClick={() => dispatch({ type: 'CLUB_BUY', id: p.id, haggle: false })} disabled={kulup.canBuy(s, p.id)}>Kirala</Btn>
                      </div>
                    </div>
                  ) : (
                  <div className="buy2">
                    <em className="fee">{money(kulup.transferFee(p))}</em>
                    <div>
                      <Btn kind="sm primary" onClick={() => dispatch({ type: 'CLUB_BUY', id: p.id, haggle: false })} disabled={kulup.canBuy(s, p.id)}>Al</Btn>
                      <Btn kind="sm ghost" onClick={() => dispatch({ type: 'CLUB_BUY', id: p.id, haggle: true })} disabled={kulup.canBuy(s, p.id)}>Pazarlık</Btn>
                    </div>
                  </div>
                  )}
                  {better > 0 && <span className="upg"><Ico icon={ArrowUp} size={11} /> İlk 11'e girer · +{better} güç</span>}
                </PlayerRow>
              );
            })}
            {!c.market.length && <li className="muted">Bu hafta serbest oyuncu kalmadı.</li>}
          </ul>
        </>
      )}
      <Btn kind="ghost" onClick={onClose}>Kapat</Btn>
    </Overlay>
  );
}
