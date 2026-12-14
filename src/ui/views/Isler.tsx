import { useState } from 'react';
import { ArrowUpCircle, Landmark, Link2, Lock, Store, Target, Trophy } from 'lucide-react';
import { BIZ_ICO, Ico } from '../icons';
import { sonsuz, biz, carsi, career, dayi, finance, money, moneyShort, type BizId } from '../../engine';
import { Btn, Card } from '../common';
import { useGame, useS } from '../store';
import { SiparisCard } from '../Siparis';
import { SponsorCard } from '../Sponsor';
import { isOpen } from '../unlocks';

/** Çarşı dükkânları: üç dükkân tek kartta. Satıra dokununca ayrıntı açılır. */
function DukkanCard() {
  const s = useS();
  const [open, setOpen] = useState<BizId | null>(null);
  const owned = biz.BIZ_IDS.filter((id) => biz.owns(s, id));
  const total = owned.reduce((a, id) => a + (s.biz?.[id]?.lastDayIncome ?? 0), 0);
  return (
    <Card title={<><Ico icon={Store} size={17} /> Çarşı dükkânları</>} right={owned.length ? <small className={total >= 0 ? 'good' : 'bad'}>dün {total >= 0 ? '+' : ''}{moneyShort(total)}</small> : <small className="muted">henüz yok</small>}>
      <p className="note top">Dükkânlar kendi kendine döner; çırak her gece bakımı yapar. Her biri sahaya ya da galeriye katkı verir.</p>
      <ul className="dukkan">
        {biz.BIZ_IDS.map((id) => (
          <DukkanRow key={id} id={id} open={open === id} onToggle={() => setOpen(open === id ? null : id)} />
        ))}
      </ul>
    </Card>
  );
}

function DukkanRow({ id, open, onToggle }: { id: BizId; open: boolean; onToggle: () => void }) {
  const s = useS();
  const dispatch = useGame((x) => x.dispatch);
  const ask = useGame((x) => x.confirm);
  const d = biz.BIZ[id];
  const b = biz.bizOf(s, id);
  const locked = biz.lockedReason(s, id);
  const H = Math.floor(s.minute / 60);
  const isOpen = b && H >= d.hours[0] && H < d.hours[1];
  return (
    <li className={`dk ${b ? 'owned' : locked ? 'locked' : 'buy'} ${open ? 'open' : ''}`}>
      <button className="dk-h" onClick={onToggle} aria-expanded={open}>
        <span className={`biz-ico biz-${id}`}><Ico icon={BIZ_ICO[id]} size={20} /></span>
        <div>
          <b>{d.name}{b && <small className="chip">Sv.{b.level}</small>}</b>
          <small>{b ? (isOpen ? `Açık · bugün ${b.todayCustomers} müşteri` : 'Kapalı') : locked ?? `Kuruluş ${moneyShort(d.cost)}`}</small>
        </div>
        {b ? <em className={b.lastDayIncome >= 0 ? 'good' : 'bad'}>{b.lastDayIncome >= 0 ? '+' : ''}{moneyShort(b.lastDayIncome)}<small>dün</small></em> : locked ? <Ico icon={Lock} size={16} /> : <span className="chip gold">Kurulabilir</span>}
      </button>
      {open && (
        <div className="dk-b">
          <p className="biz-syn"><Ico icon={Link2} size={14} /> {d.synergy}</p>
          {!b ? (
            <>
              <small className="muted">{d.pitch}</small>
              <dl className="specs">
                <div><dt>Kuruluş</dt><dd>{money(d.cost)}</dd></div>
                <div><dt>Günlük gider</dt><dd>{money(d.dailyCost)}</dd></div>
                <div><dt>Açık</dt><dd>{String(d.hours[0]).padStart(2, '0')}:00–{d.hours[1]}:00</dd></div>
                <div><dt>Müşteri başı</dt><dd>~{money(d.ticket)}</dd></div>
              </dl>
              {!locked && (
                <div className="row">
                  <Btn kind="primary" onClick={() => ask({ title: `${d.name} kurulsun mu?`, text: `Nakit ${money(d.cost)} kasadan çıkar. Günlük gider ${money(d.dailyCost)}.`, ok: `Kur · ${money(d.cost)}`, onOk: () => dispatch({ type: 'BIZ_OPEN', id, senet: false }) })} disabled={biz.canOpen(s, id, false)}>
                    Nakit kur
                  </Btn>
                  <Btn
                    onClick={() => ask({ title: `${d.name} senetle kurulsun mu?`, text: `Şimdi ${money(d.cost * biz.BIZ_SENET_DOWN)} peşin. Kalanı %10 fazlasıyla ${biz.BIZ_SENET_DAYS} gün sonra senet olarak ödenir; ödeyemezsen protesto.`, ok: 'Senetle kur', onOk: () => dispatch({ type: 'BIZ_OPEN', id, senet: true }) })}
                    disabled={biz.canOpen(s, id, true)}
                  >
                    Senetle (%{biz.BIZ_SENET_DOWN * 100} peşin)
                  </Btn>
                </div>
              )}
            </>
          ) : (
            <>
              <div className="biz-kpi">
                <div><small>Bugün ciro</small><b className="good">{money(b.todayIncome)}</b></div>
                <div><small>Saatte</small><b>~{biz.expectedPerHour(s, id, H).toFixed(1)} müşteri</b></div>
                <div><small>Dün net</small><b className={b.lastDayIncome >= 0 ? 'good' : 'bad'}>{money(b.lastDayIncome)}</b></div>
              </div>
              <BizExtras id={id} />
              {b.level < biz.MAX_BIZ_LEVEL && (
                <Btn kind="sm ghost" onClick={() => ask({ title: `${d.name} büyütülsün mü?`, text: `${b.level + 1}. seviye: daha çok müşteri, daha yüksek ciro.`, ok: `Büyüt · ${money(d.upgradeCost * b.level)}`, onOk: () => dispatch({ type: 'BIZ_UPGRADE', id }) })} disabled={biz.canUpgradeBiz(s, id)}>
                  <Ico icon={ArrowUpCircle} size={15} /> Büyüt · {money(d.upgradeCost * b.level)}
                </Btn>
              )}
            </>
          )}
        </div>
      )}
    </li>
  );
}

/** Dayının kasası: borsa ve altının yerine tek finans kararı */
function DayiCard() {
  const s = useS();
  const dispatch = useGame((x) => x.dispatch);
  const ask = useGame((x) => x.confirm);
  const loan = dayi.openLoan(s);
  const deps = dayi.openDeposits(s);
  const amt = dayi.loanAmount(s);
  const back = Math.round((amt * (1 + dayi.LOAN_RATE)) / 500) * 500;
  return (
    <Card title={<><Ico icon={Landmark} size={17} /> Dayının kasası</>} right={<small className="muted">esnafın bankası</small>}>
      <div className="dayi">
        <div className="dy-row">
          <div>
            <b>Borç iste</b>
            {loan ? <small>Açık borç: <b className="bad">{money(loan.amount)}</b> · {loan.dueDay - s.day <= 0 ? 'bu gece' : `${loan.dueDay - s.day} gün sonra`}</small> : <small>{money(amt)} al, {dayi.LOAN_DAYS} gün sonra {money(back)} öde. Aynı anda tek borç.</small>}
          </div>
          <Btn kind="sm" disabled={dayi.canBorrow(s)} onClick={() => ask({ title: `Dayından ${money(amt)} borç alınsın mı?`, text: `${dayi.LOAN_DAYS} gün sonra ${money(back)} borç senedi olarak ödenir. Tefeciden ucuz ama dayın da senet ister.`, ok: `Al · ${money(amt)}`, onOk: () => dispatch({ type: 'DAYI_BORROW' }) })}>
            Borç al
          </Btn>
        </div>
        <div className="dy-row">
          <div>
            <b>Emanet bırak</b>
            <small>Boştaki parayı {dayi.DEPOSIT_DAYS} gün dayına bırak, %{dayi.DEPOSIT_RATE * 100} fazlasıyla geri al. Sıkışınca sarrafa kırdırılır.</small>
          </div>
          <div className="dy-btns">
            {dayi.depositAmounts(s).map((a) => (
              <Btn key={a} kind="sm ghost" disabled={dayi.canDeposit(s, a)} onClick={() => dispatch({ type: 'DAYI_DEPOSIT', amount: a })}>+{moneyShort(a)}</Btn>
            ))}
          </div>
        </div>
        {deps.length > 0 && (
          <p className="note good">Dayında: {deps.map((n) => `${money(n.amount)} (${n.dueDay - s.day} gün)`).join(', ')}</p>
        )}
      </div>
    </Card>
  );
}

function BizExtras({ id }: { id: BizId }) {
  const s = useS();
  const dispatch = useGame((x) => x.dispatch);
  const b = biz.bizOf(s, id)!;
  const modes = biz.MODES[id];
  const cur = biz.modeOf(s, id);
  return (
    <div className="biz-x">
      {modes.length > 0 && (
        <>
          <div className="seg sm">
            {modes.map((m) => <button key={m.id} className={cur === m.id ? 'on' : ''} onClick={() => dispatch({ type: 'BIZ_MODE', id, mode: m.id })}>{m.name}</button>)}
          </div>
          <small className="muted">{modes.find((m) => m.id === cur)?.hint}</small>
        </>
      )}
      {id === 'lastikci' && (
        <div className="tires">
          <div><small>Depo</small><b>{b.stock ?? 0} takım</b></div>
          <div><small>Toptan fiyat</small><b className={biz.tirePrice(s) < 1400 ? 'good' : biz.tirePrice(s) > 1900 ? 'bad' : ''}>{money(biz.tirePrice(s))}</b></div>
          <div><small>Satış (şimdi)</small><b>{money(biz.tireSell(s))}</b></div>
          <div><small>Takım başı kâr</small><b className={biz.tireSell(s) - biz.tirePrice(s) > 600 ? 'good' : biz.tireSell(s) - biz.tirePrice(s) < 300 ? 'bad' : ''}>{money(biz.tireSell(s) - biz.tirePrice(s))}</b></div>
          <Btn kind="sm" onClick={() => dispatch({ type: 'TIRES_BUY', n: 5 })} disabled={biz.canBuyTires(s, 5)}>+5 takım</Btn>
          {biz.tireSeason(s) && <span className="chip gold">Mevsim geçişi: talep çok yüksek</span>}
        </div>
      )}
      {id === 'yikama' && (
        <Btn kind="sm" onClick={() => dispatch({ type: 'WASH_GALLERY' })} disabled={biz.canWashGallery(s)}>
          Galerideki araçları yıka · {biz.washable(s).length} araç × {money(biz.WASH_COST)}
        </Btn>
      )}
      <div className="addons">
        {biz.ADDONS[id].map((a) => {
          const has = b.addons?.includes(a.id);
          return (
            <button key={a.id} className={`addon ${has ? 'has' : ''}`} disabled={!has && !!biz.canBuyAddon(s, id, a.id)} onClick={() => !has && dispatch({ type: 'BIZ_ADDON', id, addon: a.id })}>
              <b>{a.name}</b>
              <small>{a.effect}</small>
              <em>{has ? 'Var' : money(a.cost)}</em>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function SeasonGoal() {
  const s = useS();
  const n = career.chapterNo(s);
  const ch = career.chapterOf(n);
  const nw = finance.netWorth(s);
  const target = s.endless ? ch.target : s.seasonTarget ?? 0;
  const left = finance.seasonEnd(s) - s.day;
  const pct = target > 0 ? Math.max(0, Math.min(1, nw / target)) : nw >= 0 ? 1 : 0;
  return (
    <Card title={<><Ico icon={Target} size={17} /> Bölüm {n}: {ch.title}</>} right={<small className="muted">{s.endless ? `yeni mevsime ${left} gün` : `${left} gün kaldı`}</small>}>
      <p className="note top">{ch.goal}</p>
      <div className="goal">
        <div>
          <small>Net durum</small>
          <b className={nw >= target ? 'good' : 'bad'}>{money(nw)}</b>
        </div>
        <div>
          <small>Hedef</small>
          <b>{target > 0 ? money(target) : n === 1 ? `30. gün ≥ 0 ₺${s.day < 30 ? ` · ${30 - s.day} gün` : ''}` : 'Batmamak (≥ 0 ₺)'}</b>
        </div>
      </div>
      {target > 0 && <i className="job-bar goal-bar"><b style={{ width: `${pct * 100}%` }} /></i>}
      {career.chapterReqs(s, ch).map((r) => (
        <p key={r.label} className={`note ${r.ok ? 'good' : 'warn'}`}>
          {r.label}: {r.cur}/{r.need}
        </p>
      ))}
      <p className="note">{s.endless ? 'Hedef tuttuğu gece bölüm tamamlanır, ödülünü alır ve sıradakine geçersin. Oyun yalnızca batınca biter: iki protesto ya da sıfır güven. Her 30 günde mevsim döner, kira zamlanır, yeni senetler gelir.' : 'Net durum: kasa + araçlar + saha ve dükkânlar + alacaklar − borçlar.'}</p>
    </Card>
  );
}

/** Çarşı sıralaması: mahallenin esnafıyla yarış */
export function CarsiCard() {
  const s = useS();
  const rows = carsi.ranking(s);
  return (
    <Card title={<><Ico icon={Trophy} size={17} /> Çarşı sıralaması</>} right={<small className="muted">pazar gecesi açıklanır</small>}>
      <ol className="carsi">
        {rows.map((r, i) => (
          <li key={r.name} className={r.me ? 'me' : ''}>
            <span className={`cr-pos p${i + 1}`}>{i + 1}</span>
            <div><b>{r.name}</b><small>{r.trade}</small></div>
            <em className={r.net < 0 ? 'bad' : ''}>{moneyShort(r.net)}</em>
          </li>
        ))}
      </ol>
    </Card>
  );
}

export function IslerView() {
  const s = useS();
  return (
    <div className="stack">
      <SeasonGoal />
      <SponsorCard />
      <SiparisCard />
      {isOpen(s, 'carsi') && <CarsiCard />}
      {isOpen(s, 'dukkan') && <DukkanCard />}
      <DayiCard />
    </div>
  );
}
