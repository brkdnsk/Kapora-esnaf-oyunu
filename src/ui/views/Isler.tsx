import { useState } from 'react';
import { ArrowUpCircle, Link2, Lock, Store, Target, TrendingUp } from 'lucide-react';
import { BIZ_ICO, Ico } from '../icons';
import { biz, career, finance, money, type BizId } from '../../engine';
import { Bar, Btn, Card } from '../common';
import { useGame, useS } from '../store';
import { YatirimView } from './Yatirim';

function BizCard({ id }: { id: BizId }) {
  const s = useS();
  const dispatch = useGame((x) => x.dispatch);
  const ask = useGame((x) => x.confirm);
  const d = biz.BIZ[id];
  const b = biz.bizOf(s, id);
  const locked = biz.lockedReason(s, id);
  const H = Math.floor(s.minute / 60);
  const open = b && H >= d.hours[0] && H < d.hours[1];

  if (!b) {
    return (
      <section className={`card bizc ${locked ? 'locked' : ''}`}>
        <div className="biz-h">
          <span className={`biz-ico biz-${id}`}><Ico icon={BIZ_ICO[id]} size={22} /></span>
          <div>
            <b>{d.name}</b>
            <small>{d.pitch}</small>
          </div>
        </div>
        <p className="biz-syn"><Ico icon={Link2} size={14} /> {d.synergy}</p>
        <dl className="specs">
          <div><dt>Kuruluş</dt><dd>{money(d.cost)}</dd></div>
          <div><dt>Günlük gider</dt><dd>{money(d.dailyCost)}</dd></div>
          <div><dt>Açık</dt><dd>{String(d.hours[0]).padStart(2, '0')}:00–{d.hours[1]}:00</dd></div>
          <div><dt>Müşteri başı</dt><dd>~{money(d.ticket)}</dd></div>
        </dl>
        {locked && locked !== 'Zaten senin' ? (
          <p className="note lock"><Ico icon={Lock} size={14} /> {locked}</p>
        ) : (
          <div className="row">
            <Btn kind="primary" onClick={() => ask({ title: `${d.name} kurulsun mu?`, text: `Nakit ${money(d.cost)} kasadan çıkar. Günlük gider ${money(d.dailyCost)}.`, ok: `Kur · ${money(d.cost)}`, onOk: () => dispatch({ type: 'BIZ_OPEN', id, senet: false }) })} disabled={biz.canOpen(s, id, false)}>
              Nakit kur
            </Btn>
            <Btn
              onClick={() =>
                ask({ title: `${d.name} senetle kurulsun mu?`, text: `Şimdi ${money(d.cost * biz.BIZ_SENET_DOWN)} peşin. Kalanı %10 fazlasıyla ${biz.BIZ_SENET_DAYS} gün sonra senet olarak ödenir; ödeyemezsen protesto.`, ok: 'Senetle kur', onOk: () => dispatch({ type: 'BIZ_OPEN', id, senet: true }) })
              }
              disabled={biz.canOpen(s, id, true)}
            >
              Senetle (%{biz.BIZ_SENET_DOWN * 100} peşin)
            </Btn>
          </div>
        )}
      </section>
    );
  }

  return (
    <section className="card bizc owned">
      <div className="biz-h">
        <span className={`biz-ico biz-${id}`}><Ico icon={BIZ_ICO[id]} size={22} /></span>
        <div>
          <b>{d.name} <small className="chip">Sv.{b.level}</small></b>
          <small>{open ? `Açık · saatte ~${biz.expectedPerHour(s, id, H).toFixed(1)} müşteri` : 'Kapalı'}{b.boostDays > 0 ? ` · kampanya ${b.boostDays} gün` : ''}</small>
        </div>
      </div>
      <div className="biz-kpi">
        <div><small>Bugün</small><b>{b.todayCustomers} müşteri</b></div>
        <div><small>Bugün ciro</small><b className="good">{money(b.todayIncome)}</b></div>
        <div><small>Dün net</small><b className={b.lastDayIncome >= 0 ? 'good' : 'bad'}>{money(b.lastDayIncome)}</b></div>
      </div>
      <div className="biz-cond">
        <small>Bakım %{Math.round(b.condition)}</small>
        <Bar v={b.condition} />
      </div>
      <p className="biz-syn"><Ico icon={Link2} size={14} /> {d.synergy}</p>
      <div className="row">
        <Btn kind="sm" onClick={() => dispatch({ type: 'BIZ_MAINTAIN', id })} disabled={biz.canMaintainBiz(s, id)}>
          Bakım · {money(d.maintCost)}
        </Btn>
        {b.level < biz.MAX_BIZ_LEVEL && (
          <Btn kind="sm ghost" onClick={() => ask({ title: `${d.name} büyütülsün mü?`, text: `${b.level + 1}. seviye: daha çok müşteri, daha yüksek ciro.`, ok: `Büyüt · ${money(d.upgradeCost * b.level)}`, onOk: () => dispatch({ type: 'BIZ_UPGRADE', id }) })} disabled={biz.canUpgradeBiz(s, id)}>
            <Ico icon={ArrowUpCircle} size={15} /> Büyüt · {money(d.upgradeCost * b.level)}
          </Btn>
        )}
      </div>
    </section>
  );
}

function SeasonGoal() {
  const s = useS();
  const sn = finance.season(s);
  const nw = finance.netWorth(s);
  const target = s.seasonTarget ?? 0;
  const left = finance.seasonEnd(s) - s.day;
  return (
    <Card title={<><Ico icon={Target} size={17} /> Bölüm {sn}: {career.chapterOf(sn).title}</>} right={<small className="muted">{left} gün kaldı</small>}>
      <p className="note top">{career.chapterOf(sn).goal}</p>
      <div className="goal">
        <div>
          <small>Net durum</small>
          <b className={nw >= target ? 'good' : 'bad'}>{money(nw)}</b>
        </div>
        <div>
          <small>Hedef</small>
          <b>{target > 0 ? money(target) : 'Batmamak (≥ 0 ₺)'}</b>
        </div>
      </div>
      {career.chapterOf(sn).needBiz > 0 && (
        <p className={`note ${career.bizCount(s) >= career.chapterOf(sn).needBiz ? 'good' : 'warn'}`}>
          Dükkân: {career.bizCount(s)}/{career.chapterOf(sn).needBiz}
        </p>
      )}
      <p className="note">Net durum: kasa + araçlar + dükkânlar + yatırımlar + alacaklar − borçlar.</p>
    </Card>
  );
}

export function IslerView() {
  const [sub, setSub] = useState<'dukkan' | 'borsa'>('dukkan');
  return (
    <div className="stack">
      <div className="seg top">
        <button className={sub === 'dukkan' ? 'on' : ''} onClick={() => setSub('dukkan')}><Ico icon={Store} size={15} /> Dükkânlar</button>
        <button className={sub === 'borsa' ? 'on' : ''} onClick={() => setSub('borsa')}><Ico icon={TrendingUp} size={15} /> Borsa & Altın</button>
      </div>
      {sub === 'dukkan' ? (
        <>
          <SeasonGoal />
          {biz.BIZ_IDS.map((id) => (
            <BizCard key={id} id={id} />
          ))}
        </>
      ) : (
        <YatirimView />
      )}
    </div>
  );
}
