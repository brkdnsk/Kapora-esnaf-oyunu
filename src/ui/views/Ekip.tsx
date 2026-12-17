import { isOpen } from '../unlocks';
import { money, staff as st, type Staff } from '../../engine';
import { Ico, ROLE_ICO } from '../icons';
import { Bar, Btn, Card } from '../common';
import { useGame, useS } from '../store';

function Traits({ x }: { x: Staff }) {
  return (
    <div className="chips">
      <span className="chip"><Ico icon={ROLE_ICO[x.role]} size={14} /> {st.ROLE_LABEL[x.role]}</span>
      {st.isTemperamental(x) ? <span className="chip warn">Kaprisli</span> : x.temper < 0.25 ? <span className="chip good">Sakin</span> : <span className="chip">Normal huy</span>}
      {x.skill >= 80 && <span className="chip info">Ustalığı yüksek</span>}
      {x.skill < 50 && <span className="chip bad">Hata yapabilir</span>}
    </div>
  );
}

function effectLine(x: Staff) {
  if (x.role === 'sahaci') {
    const wear = Math.round((1.3 - x.skill * 0.006) * 100);
    const kantin = Math.round((0.75 + x.skill * 0.005) * 100);
    return `Saha yıpranması %${wear} · kantin cirosu %${kantin}`;
  }
  if (x.role === 'bekci') return `Gece hırsızlık ve kayıp eşya yok · tesis yıpranması %${Math.round((0.94 - x.skill * 0.0006) * 100)} · galeri alıcısı +%4`;
  if (x.role === 'kantinci') return `Senin geçmediğin her maçta tezgâhta ~${st.kantinciServes(x)} sipariş`;
  if (x.role === 'sosyal') return `Saha talebi ve galeri alıcısı +%${Math.round((0.02 + x.skill * 0.0009) * 100)} (moral düşükse yarısı)`;
  const fail = Math.round((1 - x.skill / 100) * 50);
  return `Atölye tamiri yarı fiyat · işçilik hatası ~%${fail} · göz atınca kusur yakalama ~%${Math.round(x.skill * 0.85)}`;
}

function StaffCard({ x }: { x: Staff }) {
  const s = useS();
  const dispatch = useGame((g) => g.dispatch);
  const ask = useGame((g) => g.confirm);
  const underpaid = x.expect > x.wage * 1.04;
  return (
    <Card title={<>{x.name}</>} right={x.absentToday ? <span className="chip bad">Bugün yok</span> : <span className="chip good">İşte</span>}>
      <Traits x={x} />
      <p className="blurb">{x.bio}</p>
      <div className="meters2">
        <div><small>Ustalık</small><Bar v={x.skill} tone="info" /><b>{x.skill}</b></div>
        <div><small>Moral</small><Bar v={x.mood} /><b>{Math.round(x.mood)}</b></div>
      </div>
      <p className="note">
        Yevmiye <b>{money(x.wage)}</b>
        {underpaid && <span className="warn-t"> · {money(x.expect)} bekliyor</span>} · {x.days} gündür burada
      </p>
      <p className="note">{effectLine(x)}</p>
      <div className="row wrap">
        <Btn kind="sm" onClick={() => dispatch({ type: 'TIP', id: x.id })} disabled={st.canTip(s, x.id)}>Bahşiş {money(st.TIP_COST)}</Btn>
        <Btn kind="sm" onClick={() => dispatch({ type: 'RAISE', id: x.id })}>Zam +{money(st.RAISE_STEP)}/gün</Btn>
        <Btn kind="sm danger ghost" onClick={() => ask({ title: `${x.name} işten çıkarılsın mı?`, text: `Tazminat hakkı ${money(st.severance(x))} kasadan ödenir. Esnaf arasında laf olur.`, ok: 'Çıkar', danger: true, onOk: () => dispatch({ type: 'FIRE', id: x.id }) })} disabled={st.canFire(s, x.id)}>
          Çıkar ({money(st.severance(x))})
        </Btn>
      </div>
    </Card>
  );
}

function Candidate({ x }: { x: Staff }) {
  const s = useS();
  const dispatch = useGame((g) => g.dispatch);
  return (
    <li className="cand">
      <div className="cand-h">
        <div>
          <b>{x.name}</b>
          <small>{st.ROLE_LABEL[x.role]} · ustalık {x.skill}</small>
        </div>
        <b>{money(x.wage)}<small>/gün</small></b>
      </div>
      <Traits x={x} />
      <p className="blurb">{x.bio}</p>
      <p className="cand-eff">{st.ROLE_HINT[x.role]} <small>{effectLine(x)}</small></p>
      <Btn kind="sm primary" onClick={() => dispatch({ type: 'HIRE', id: x.id })} disabled={st.canHire(s, x.id)}>İşe al</Btn>
    </li>
  );
}

export function EkipView() {
  const s = useS();
  const nextRefresh = s.candidatesDay + 3 - s.day;
  const missing = (['sahaci', 'usta'] as const).filter((r) => !st.staffOf(s, r));
  return (
    <div className="stack">
      <Card title="Kadro" right={<span className="chip">Günlük maaş {money(st.payroll(s))}</span>}>
        <p className="note">
          İyi usta pahalı ve kaprisli; çırak ucuz ama işçilik hatası gizli kusur olarak alıcının ekspertizinde patlar. Morali düşen gelmez, iki gün dipte kalan istifa eder.
        </p>
        {missing.includes('sahaci') && <p className="note warn">Sahacı yok: saha hızlı yıpranır, kantin neredeyse kapalı.</p>}
        {missing.includes('usta') && <p className="note">Usta yok: tamirler sanayiye gider (tam fiyat, ertesi gün).</p>}
      </Card>
      {s.staff.map((x) => <StaffCard key={x.id} x={x} />)}
      {isOpen(s, 'adaylar') && <Card title="İş arayanlar" right={<small className="muted">{nextRefresh > 0 ? `${nextRefresh} gün sonra yenilenir` : 'Yarın yenilenir'}</small>}>
        {s.candidates.length === 0 && <p className="note">Şu an kapıya iş soran gelmedi.</p>}
        <ul className="cands">{s.candidates.map((x) => <Candidate key={x.id} x={x} />)}</ul>
        <p className="note">Her rolde bir kişi çalışabilir. Yenisini almak için önce eskisini çıkar. 5. günden sonra gece bekçisi ve sosyal medya uzmanı da iş arar.</p>
      </Card>}
    </div>
  );
}
