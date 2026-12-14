import { useState } from 'react';
import { CalendarDays, Trophy, Users } from 'lucide-react';
import { hourLabel, lig, money, takim, WEEKDAYS, type Team } from '../engine';
import { Ico } from './icons';
import { Bar, Btn, Card } from './common';
import { Crest } from './Crest';
import { useGame, useS } from './store';

const SHORT = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'];

/** Mahalle ligi: kur, bu akşamın maçı, puan tablosu */
export function LigCard() {
  const s = useS();
  const dispatch = useGame((x) => x.dispatch);
  const ask = useGame((x) => x.confirm);
  const L = s.lig;
  const [all, setAll] = useState(false);
  const active = lig.ligActive(s);
  if (!active) {
    const why = lig.canStartLig(s);
    const nextN = (L?.n ?? 0) + 1;
    return (
      <Card title={<><Ico icon={Trophy} size={17} /> Mahalle Ligi{L ? ` ${L.n + 1}` : ''}</>} right={<small className="muted">{lig.LIG_SIZE} takım · 15 akşam</small>}>
        <div className="lig-pitch">
          <p>Sahanın kendi ligini kur: en sadık {lig.LIG_SIZE} takım herkesle bir kez oynar, her akşam bir lig maçı senin sahanda.</p>
          <ul>
            <li>Kurulum {money(lig.LIG_COST)}, takımlar <b>+{money(lig.LIG_FEE * lig.LIG_SIZE)}</b> katılım öder: kurulum kendini çıkarır</li>
            <li>15 akşam dolu saat: kira <b>%{Math.round((lig.LIG_PRICE_MUL - 1) * 100)}</b> fazla, kantin <b>%{Math.round((lig.LIG_KANTIN_MUL - 1) * 100)}</b> dolu, maç başı <b>+{money(lig.ligCrowd(nextN))}</b> seyirci</li>
            <li>Lig sürerken saha talebi <b>+%{Math.round((lig.LIG_LIVE_DEMAND - 1) * 100)}</b>; bitince esnaf sponsorluğu <b>+{money(lig.ligSponsor(nextN))}</b> ve bir hafta talep <b>+%{Math.round((lig.LIG_BUZZ - 1) * 100)}</b></li>
            <li>Takımların sadakati artar, sonunda kupa töreni</li>
          </ul>
        </div>
        <Btn kind="primary" disabled={why} onClick={() => ask({ title: 'Mahalle Ligi kurulsun mu?', text: `Kupa, hakem ve forma numarası için ${money(lig.LIG_COST)}. Takımlar ${money(lig.LIG_FEE)} katılım öder. Yarından itibaren her akşam bir lig maçı bir saatini tutar.`, ok: `Ligi kur · ${money(lig.LIG_COST)}`, onOk: () => dispatch({ type: 'LIG_START' }) })}>
          {why ?? `Ligi kur · ${money(lig.LIG_COST)}`}
        </Btn>
        {!!L?.history.length && (
          <div className="lig-cups">
            <span className="cups">{L.history.map((h) => <Ico key={h.n} icon={Trophy} size={16} />)}</span>
            <small>Şampiyonlar: {L.history.map((h) => `${h.n}. ${h.champ}`).join(' · ')}{L.earn ? ` · son lig kasaya ${money(L.earn)} getirdi` : ''}</small>
            {(L.buzzUntil ?? 0) >= s.day && <small className="good">Lig konuşuluyor: {L.buzzUntil! - s.day + 1} gün daha talep +%{Math.round((lig.LIG_BUZZ - 1) * 100)}</small>}
          </div>
        )}
      </Card>
    );
  }
  const rows = lig.table(s);
  const played = L!.fix.filter((f) => f.gh !== undefined);
  const today = lig.todayFix(s);
  const wk = Math.min(5, Math.floor(played.length / 3) + 1);
  return (
    <Card title={<><Ico icon={Trophy} size={17} /> Mahalle Ligi {L!.n}</>} right={<small className="muted">{wk}. hafta · {played.length}/15</small>}>
      <div className="lig-earn">
        <span><small>Bu lig kasaya getirdi</small><b className="good">+{money(L!.earn ?? 0)}</b></span>
        <span><small>Saha talebi</small><b>+%{Math.round((lig.LIG_LIVE_DEMAND - 1) * 100)}</b></span>
        <span><small>Bitince sponsor</small><b>+{money(lig.ligSponsor(L!.n))}</b></span>
      </div>
      {today && (
        <div className={`lig-next ${today.today ? 'on' : ''}`}>
          <small>{today.today ? `Bu akşam ${today.at}` : 'Sıradaki maç'}</small>
          <div>
            <Crest name={lig.teamName(s, today.f.h)} size={24} />
            <b>{today.label}</b>
            <Crest name={lig.teamName(s, today.f.a)} size={24} />
          </div>
        </div>
      )}
      <table className="lig-t">
        <thead><tr><th /><th className="l">Takım</th><th>O</th><th>AV</th><th>P</th></tr></thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={r.id} className={i === 0 && r.o ? 'lead' : ''}>
              <td>{i + 1}</td>
              <td className="l"><Crest name={r.name} size={18} /> {r.name}</td>
              <td>{r.o}</td>
              <td className={r.at - r.ye > 0 ? 'good' : r.at - r.ye < 0 ? 'bad' : ''}>{r.at - r.ye > 0 ? '+' : ''}{r.at - r.ye}</td>
              <td><b>{r.p}</b></td>
            </tr>
          ))}
        </tbody>
      </table>
      {played.length > 0 && (
        <>
          <ul className="lig-res">
            {(all ? played : played.slice(-3)).slice().reverse().map((f) => (
              <li key={`${f.h}-${f.a}`}><span>{lig.teamName(s, f.h)}</span><b>{f.gh}–{f.ga}</b><span>{lig.teamName(s, f.a)}</span></li>
            ))}
          </ul>
          {played.length > 3 && <button className="linkish" onClick={() => setAll(!all)}>{all ? 'Son 3 maç' : `Tüm sonuçlar (${played.length})`}</button>}
        </>
      )}
    </Card>
  );
}

function TeamRow({ t }: { t: Team }) {
  const tr = t.trait ? takim.TRAITS[t.trait] : null;
  return (
    <li className={t.active ? '' : 'gone'}>
      <Crest name={t.name} size={30} />
      <div>
        <b>{t.name}</b>
        <small>{t.captain} · {t.played ?? 0} maç{t.regular && t.active ? ` · her ${SHORT[t.weekday]} ${hourLabel(t.hour)}` : ''}</small>
        <Bar v={t.satisfaction} />
      </div>
      <span className={`chip ${t.active ? (t.regular ? 'good' : '') : 'bad'}`} title={tr?.hint}>{t.active ? tr?.label ?? '' : 'Küstü'}</span>
    </li>
  );
}

/** Mahalle takımları: kim, huyu ne, sadakati nerede */
export function TakimlarCard() {
  const s = useS();
  const [open, setOpen] = useState(false);
  const list = s.pitch.teams.slice().sort((a, b) => Number(b.active) - Number(a.active) || Number(b.regular) - Number(a.regular) || b.satisfaction - a.satisfaction);
  const shown = open ? list : list.slice(0, 5);
  const reg = list.filter((t) => t.active && t.regular).length;
  return (
    <Card title={<><Ico icon={Users} size={17} /> Mahalle takımları</>} right={<small className="muted">{reg} sabit · {list.filter((t) => t.active).length} aktif</small>}>
      <p className="note top">Rezervasyonların çoğu bu takımlardan gelir. Sadakati yüksek takım daha sık arar, sabit olmak ister; düşerse küsüp gider. <Ico icon={CalendarDays} size={13} /> Sabit takımlar her hafta aynı gün gelir ({WEEKDAYS[0]}–{WEEKDAYS[6]}).</p>
      <ul className="teams">{shown.map((t) => <TeamRow key={t.id} t={t} />)}</ul>
      {list.length > 5 && <button className="linkish" onClick={() => setOpen(!open)}>{open ? 'Daha az' : `Tümü (${list.length})`}</button>}
    </Card>
  );
}
