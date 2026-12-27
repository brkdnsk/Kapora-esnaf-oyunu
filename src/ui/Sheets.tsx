import { odul, yarin, otobakim, tasinma, career, DIFFICULTY, finance, getEventView, hourLabel, life, lig, money, moneyShort, signedMoney, sonsuz, type GameState, type TxCategory } from '../engine';
import { ArrowRight, Building2, CarFront, Gift, Heart, Home, Infinity as InfinityIco, Medal, Shield, Share2, Smile, Sun, TrendingDown, Trophy, Users, type LucideIcon, PhoneMissed, Lightbulb, MessageSquare, Wrench, UserX, MapPin, Scale, Sunrise, Unlock } from 'lucide-react';
import { eventIcon, Ico } from './icons';
import { Btn, useTween } from './common';
import { sfx } from './sfx';
import { useGame, useS } from './store';
import { FirstHint } from './Tutorial';
import { TestSheet } from './TestSheet';
import { CareerRoad } from './Career';
import { isOpen, opensTomorrow } from './unlocks';
import { AJANDA_ICON } from './Ajanda';
import { useState } from 'react';
import { adsEnabled, showRewarded } from './ads';

const CAT: Record<TxCategory, string> = {
  saha: 'Saha kirası', kantin: 'Kantin', arac: 'Galeri', tamir: 'Tamir', bakim: 'Bakım', yatirim_tesis: 'Tesis yatırımı',
  maas: 'Maaş', kira: 'Kira', fatura: 'Fatura / elektrik', senet: 'Senet ödemesi', alacak: 'Tahsilat', borc_alim: 'Borç alındı',
  borsa: 'Borsa', altin: 'Altın', yan_gelir: 'Yan gelir', ceza: 'Ceza', diger: 'Diğer', isletme: 'İşletmeler', hayat: 'Hayat / ev', sube: 'Şubeler', kulup: 'Kulüp',
};
const TAG: Record<string, string> = { saha: 'Halı saha', galeri: 'Galeri', kasa: 'Kasa', yan: 'Yan iş', ekip: 'Ekip', genel: 'Genel', hayat: 'Hayat' };

export function EventSheet() {
  const s = useS();
  const dispatch = useGame((x) => x.dispatch);
  const v = getEventView(s);
  if (!v) return null;
  return (
    <div className="overlay">
      <div className={`sheet event ${s.activeEvent!.defId === 'gunun_karari' ? 'karar' : ''}`} key={v.uid}>
        {v.top && (
          <div className={`dun-karar ${v.top.tone}`}>
            <small>Dünkü kararın: {v.top.label}</small>
            <p>{v.top.text}</p>
            {v.top.delta && <b>{v.top.delta}</b>}
          </div>
        )}
        <div className="ev-head">
          <span className={`ev-icon tag-${v.tag}`}><Ico icon={eventIcon(s.activeEvent!.defId, v.tag)} size={26} /></span>
          <div>
            <span className={`chip tag-${v.tag}`}>{v.chip ?? TAG[v.tag]}</span>
            <h2>{v.title}</h2>
          </div>
        </div>
        <p className="ev-text">{v.text}</p>
        <FirstHint defId={s.activeEvent!.defId} />
        <div className="choices">
          {v.choices.map((c, i) => (
            <button key={i} className="choice" disabled={!!c.disabled} onClick={() => dispatch({ type: 'RESOLVE', choice: i })}>
              <b>{c.label}</b>
              {(c.disabled || c.hint) && <small>{c.disabled || c.hint}</small>}
            </button>
          ))}
        </div>
        <p className="ev-foot">Kasa {money(s.cash)} · Güven {Math.round(s.trust)}</p>
      </div>
    </div>
  );
}

/** İsteğe bağlı: reklam izle, gün sonu bonusunu al. Günde bir kez. */
function AdBonusRow() {
  const s = useS();
  const dispatch = useGame((x) => x.dispatch);
  const [busy, setBusy] = useState(false);
  if (!adsEnabled() || !s.report) return null;
  const got = s.report.adBonus;
  if (got) return <div className="ad-bonus done"><Ico icon={Gift} size={15} /> Gün sonu bonusu alındı: <b>{money(got)}</b></div>;
  const amount = odul.adBonusAmount(s);
  return (
    <button className="ad-bonus" disabled={busy} onClick={async () => {
      setBusy(true);
      const ok = await showRewarded();
      setBusy(false);
      if (ok) { dispatch({ type: 'AD_BONUS' }); sfx.coin(); }
    }}>
      <Ico icon={Gift} size={15} /> Reklam izle, <b>+{money(amount)}</b> gün sonu bonusu al
    </button>
  );
}

/** Bugün kaçırdıkların: ne ters gitti ve tek dokunuşla ne yapılabilir */
function KacanBox({ s }: { s: GameState }) {
  const dispatch = useGame((x) => x.dispatch);
  // rapor açıkken satırlar değişmesin (düğmeye basınca satır kaybolmasın)
  const [list] = useState(() => otobakim.kacanlar(s));
  if (!list.length) return null;
  return (
    <div className="kacan">
      <h4 className="report-sub">Bugün kaçırdıkların</h4>
      {list.map((k) => (
        <div key={k.text} className="kacan-row">
          <span><b>{k.text}</b><small>{k.sub}</small></span>
          {k.fix && (s.autoMaint
            ? <em><Ico icon={Wrench} size={14} /> Sabah bakıma giriyor</em>
            : <button className="btn sm" onClick={() => dispatch({ type: 'SET_AUTO_MAINT', on: true })}>Bakımı otomatiğe al</button>)}
        </div>
      ))}
    </div>
  );
}

export function DayReportSheet() {
  const s = useS();
  const dispatch = useGame((x) => x.dispatch);
  const setCard = useGame((x) => x.setCard);
  const r = s.report;
  const delta = r ? (r.startNet !== undefined && r.endNet !== undefined ? r.endNet - r.startNet : r.net) : 0;
  // gün sonu sonucu sayarak dolar, tık tık
  const shown = useTween(delta, 1100, (i) => sfx.tick(i), 0);
  if (!r) return null;
  const inc = Object.entries(r.income) as [TxCategory, number][];
  const exp = Object.entries(r.expense) as [TxCategory, number][];
  const upcoming = finance.openNotes(s, 'borc').filter((n) => n.dueDay <= s.day + 3);
  return (
    <div className="overlay">
      <div className="sheet report">
        {s.sahaAdi && <small className="report-name">{s.sahaAdi}</small>}
        <h2>{r.day}. gün kapandı</h2>
        {r.startNet !== undefined && r.endNet !== undefined ? (
          <>
            <small className="report-lbl">Net durum değişimi</small>
            <p className={`big-num count ${r.endNet - r.startNet >= 0 ? 'good' : 'bad'}`}>{signedMoney(Math.round(shown))}</p>
            <p className="note center">Net durum {moneyShort(r.startNet)} <Ico icon={ArrowRight} size={13} /> {moneyShort(r.endNet)} · {r.matchesPlayed} maç</p>
            <p className="note center muted">Kasa {moneyShort(r.startCash)} <Ico icon={ArrowRight} size={13} /> {moneyShort(r.endCash)}{Math.abs(r.net) > Math.abs(r.endNet - r.startNet) * 3 && Math.abs(r.net) > 20000 ? ' · araç alım-satımı nakit akışıdır, kâr değil' : ''}</p>
          </>
        ) : (
          <>
            <p className={`big-num count ${r.net >= 0 ? 'good' : 'bad'}`}>{signedMoney(Math.round(shown))}</p>
            <p className="note center">{money(r.startCash)} <Ico icon={ArrowRight} size={13} /> {money(r.endCash)} · {r.matchesPlayed} maç oynandı</p>
          </>
        )}
        {r.why && r.why.length > 0 && (
          <div className="why-box">
            <h4><Ico icon={Lightbulb} size={14} /> Neden düştü?</h4>
            {r.why.map((w, i) => <p key={i}>{w}</p>)}
          </div>
        )}
        {r.macs && r.macs.length > 0 && (
          <div className="mac-box">
            <h4 className="report-sub">Bu akşamın maçları</h4>
            {r.macs.slice(-4).map((m) => (
              <div key={m.hour} className="mac-line">
                <span className="mac-h">{hourLabel(m.hour)}</span>
                <span className="mac-t">{m.team}</span>
                <b className="mac-s">{m.a}–{m.b}</b>
                <small className="mac-n">{m.kavga ? 'Maç sonu itiş kakış, araya girdin' : m.starGoals >= 3 ? `${m.star} ${m.starGoals} gol attı, maçın adamı` : `Maçın adamı ${m.star}`}</small>
              </div>
            ))}
          </div>
        )}
        <h4 className="report-sub">Kasa hareketi</h4>
        <div className="report-cols">
          <div>
            <h4>Giren</h4>
            {inc.length === 0 && <small className="muted">Gelir yok</small>}
            {inc.sort((a, b) => b[1] - a[1]).map(([k, v]) => (
              <div key={k} className="rline"><span>{CAT[k]}</span><b className="good">{money(v)}</b></div>
            ))}
          </div>
          <div>
            <h4>Çıkan</h4>
            {exp.sort((a, b) => b[1] - a[1]).map(([k, v]) => (
              <div key={k} className="rline"><span>{CAT[k]}</span><b className="bad">{money(v)}</b></div>
            ))}
          </div>
        </div>
        <KacanBox s={s} />
        <NightSummary s={s} day={r.day} />
        {s.career && (
          <div className="day-career">
            <div>
              <small>Günün işleri</small>
              <b>{s.career.jobs.filter((j) => j.done).length}/{s.career.jobs.length}</b>
            </div>
            <div>
              <small>Kazanılan puan</small>
              <b className="good">+{s.career.xp - (s.career.xp0 ?? s.career.xp)}</b>
            </div>
            <div className="grow">
              <small>{career.rankOf(s).name}{career.rankProgress(s).next ? ` → ${career.rankProgress(s).next!.name}` : ''}</small>
              <span className="rank-bar"><i style={{ width: `${Math.round(career.rankProgress(s).pct * 100)}%` }} /></span>
            </div>
          </div>
        )}
        {upcoming.length > 0 && (
          <div className="upcoming">
            <h4>Yaklaşan senetler</h4>
            {upcoming.map((n) => (
              <div key={n.id} className="rline">
                <span>{n.dueDay === s.day + 1 ? 'Yarın' : `${n.dueDay - s.day} gün sonra`} · {n.counterparty}</span>
                <b className={s.cash >= n.amount ? '' : 'bad'}>{money(n.amount)}</b>
              </div>
            ))}
          </div>
        )}
        <YarinBox s={s} />
        <AdBonusRow />
        <button className="btn ghost sm report-card" onClick={() => setCard(true)}><Ico icon={Share2} size={15} /> Günün kartını paylaş</button>
        <Btn kind="primary big" onClick={() => dispatch({ type: 'START_NEXT_DAY' })}>
          <Ico icon={Sun} /> {r.day + 1}. güne başla
        </Btn>
      </div>
    </div>
  );
}

const YARIN_ICO: Record<yarin.YarinKind, LucideIcon> = { karar: Scale, randevu: CarFront, mac: Shield, kupa: Trophy, lig: Trophy, tamir: Wrench, insaat: Building2, sandik: Gift, ozelgun: Sun };
/** Yarın ne var: en çok üç satır, en çok merak ettiren önce */
function YarinBox({ s }: { s: GameState }) {
  const open = opensTomorrow(s).filter((u) => u.id !== 'gidisat').map((u) => ({ icon: Unlock, title: `Yeni açılıyor: ${u.label}`, sub: u.text }));
  const rows = yarin.yarin(s).map((l) => ({ icon: l.ajanda ? AJANDA_ICON[l.ajanda] : YARIN_ICO[l.kind], title: l.title, sub: l.sub }));
  const list = [...rows.slice(0, 1), ...open.slice(0, 1), ...rows.slice(1), ...open.slice(1)].slice(0, 3);
  if (!list.length) return null;
  return (
    <div className="yarin">
      <h4><Ico icon={Sunrise} size={15} /> Yarın</h4>
      {list.map((x) => (
        <div key={x.title} className="yarin-row">
          <Ico icon={x.icon} size={17} />
          <span><b>{x.title}</b>{x.sub && <small>{x.sub}</small>}</span>
        </div>
      ))}
    </div>
  );
}

/** Gün sonu: ana sahanın dışında bu gece ne oldu (ek sahalar, şubeler, lig, kulüp, haftalık hedef, sandık) */
function NightSummary({ s, day }: { s: GameState; day: number }) {
  const rows: { icon: LucideIcon; text: string; val?: string; tone?: 'good' | 'bad' | 'gold'; sub?: string }[] = [];
  const k = s.pitch.kompleks;
  if (k?.level) rows.push({ icon: Building2, text: `Ek sahalar: ${k.lastMatches} maç`, val: signedMoney(k.lastNet), tone: k.lastNet >= 0 ? 'good' : 'bad' });
  const br = s.branches ?? [];
  if (br.length) {
    const net = br.reduce((a, b) => a + b.lastNet, 0);
    rows.push({ icon: Building2, text: `Şubeler: ${br.reduce((a, b) => a + b.lastMatches, 0)} maç`, val: signedMoney(net), tone: net >= 0 ? 'good' : 'bad' });
  }
  const L = s.lig;
  const f = L?.fix.find((x) => x.day === day && x.gh !== undefined);
  if (L && f) rows.push({ icon: Trophy, text: `Lig: ${lig.teamName(s, f.h)} ${f.gh}–${f.ga} ${lig.teamName(s, f.a)}`, val: L.done ? `Şampiyon ${L.history[L.history.length - 1]?.champ ?? ''}` : `Lider ${lig.table(s)[0]?.name ?? ''}`, tone: L.done ? 'gold' : undefined });
  const c = s.club;
  if (c?.lastResult && c.live?.day === day) {
    const { gf, ga, opp } = c.lastResult;
    rows.push({ icon: Shield, text: `${c.name} – ${opp}`, val: `${gf}–${ga} ${gf > ga ? 'galibiyet' : gf === ga ? 'beraberlik' : 'yenilgi'}`, tone: gf > ga ? 'good' : gf < ga ? 'bad' : undefined });
  }
  if (s.endless && s.weekly && isOpen(s, 'haftalik')) {
    const n = s.weekly.goals.filter((g) => g.done).length;
    rows.push({ icon: InfinityIco, text: `${s.weekly.week + 1}. haftanın hedefleri`, val: `${n}/${s.weekly.goals.length}`, tone: n === s.weekly.goals.length ? 'good' : undefined });
  }
  const stars = sonsuz.weekStars(s);
  if (day % 7 === 0) rows.push({ icon: Gift, text: stars >= sonsuz.CHEST_STARS ? 'Haftalık sandık kazandın' : 'Hafta bitti, sandık çıkmadı', val: `${stars}/${sonsuz.CHEST_STARS} tam gün`, tone: stars >= sonsuz.CHEST_STARS ? 'gold' : undefined });
  else if (stars > 0) rows.push({ icon: Gift, text: 'Haftalık sandık', val: `${stars}/${sonsuz.CHEST_STARS} tam gün · ${7 - (day % 7)} gün kaldı` });
  const m = s.report?.day === day ? s.report.missed : undefined;
  if (m) {
    const parts = [m.kapi && `${m.kapi} kapı müşterisi`, m.telefon && `${m.telefon} telefon`, m.teklif && `${m.teklif} maç sonu teklifi`, m.firsat && `${m.firsat} fırsat`].filter(Boolean);
    if (parts.length) rows.push({ icon: PhoneMissed, text: 'Hızlı geçerken kaçanlar', val: parts.join(', '), tone: 'bad' });
  }
  const tn = s.report?.day === day ? s.report.turned : undefined;
  if (tn) {
    const cheap = s.pitch.basePrice < 3400;
    const sub = tn < 3 ? undefined
      : !isOpen(s, 'kompleks') ? (cheap ? 'Talep fazla: fiyatı biraz artırabilirsin.' : undefined)
      : !s.pitch.kompleks?.level ? (cheap ? 'Talep fazla: ikinci saha ya da küçük bir zam düşün.' : 'Talep fazla: ikinci saha düşün.')
      : cheap ? 'Talep fazla: fiyatı biraz artırabilirsin.' : undefined;
    rows.push({ icon: UserX, text: `Dolu diye ~${tn} takım döndü`, val: `≈${moneyShort(tn * s.pitch.basePrice)}`, tone: 'gold', sub });
  }
  if (!rows.length) return null;
  return (
    <div className="night-sum">
      <h4 className="report-sub">Gecenin özeti</h4>
      {rows.map((x, i) => (
        <div key={i} className="ns-row">
          <Ico icon={x.icon} size={15} />
          <span>{x.text}{x.sub && <small className="ns-sub">{x.sub}</small>}</span>
          {x.val && <b className={x.tone ?? ''}>{x.val}</b>}
        </div>
      ))}
    </div>
  );
}

const STORY_ICO = { ask: Heart, aile: Home, dost: Users, musteri: CarFront, huzur: Smile };
function LifeStory({ s }: { s: GameState }) {
  const lines = life.storyLines(s);
  if (!lines.length) return null;
  return (
    <section className="story">
      <h3>Hikâyen</h3>
      {lines.map((l, i) => (
        <div key={i} className={`story-line ${l.tone}`}>
          <Ico icon={STORY_ICO[l.kind]} size={16} />
          <span>{l.text}</span>
        </div>
      ))}
    </section>
  );
}

export function EndScreen() {
  const s = useS();
  const [gorus, setGorus] = useState(false);
  const { newGame, quit, dispatch, newRecord, defterGain, setRelocate, setCard } = useGame();
  const o = s.outcome!;
  const nextSn = finance.season(s) + 1;
  return (
    <div className="overlay end-wrap">
      <div className={`sheet end ${o.won ? 'won' : 'lost'}`}>
        <div className="end-icon"><Ico icon={o.won ? Trophy : TrendingDown} size={44} /></div>
        {newRecord && <span className="chip good record"><Ico icon={Medal} size={14} /> Yeni rekor!</span>}
        {defterGain > 0 && <span className="chip gold record">Usta defterine +{defterGain} puan yazıldı</span>}
        <h2>{o.title}</h2>
        <p>{o.text}</p>
        <div className="kpis">
          <div><small>Gün</small><b>{s.day}</b></div>
          <div><small>Bölüm</small><b>{career.chapterNo(s)}</b></div>
          <div><small>Kasa</small><b>{money(s.cash)}</b></div>
          <div><small>Net durum</small><b className={o.netWorth >= 0 ? 'good' : 'bad'}>{money(o.netWorth)}</b></div>
          <div><small>Protesto</small><b>{s.protests}</b></div>
          <div><small>Zorluk</small><b>{DIFFICULTY[s.difficulty ?? 'normal'].label}</b></div>
        </div>
        <LifeStory s={s} />
        <CareerRoad s={s} />
        {o.won && (
          <>
            <Btn kind="primary big" onClick={() => dispatch({ type: 'CONTINUE_SEASON' })}>{`${nextSn}. bölüme geç`} <Ico icon={ArrowRight} /></Btn>
            <p className="note center">Dükkânların, paran ve rütben seninle. Yeni senetler gelir, kira zamlanır. Sıradaki bölüm: {career.chapterOf(nextSn).goal}</p>
          </>
        )}
        {o.won && tasinma.canRelocate(s) && (
          <Btn kind="ghost" onClick={() => setRelocate(true)}><Ico icon={MapPin} size={16} /> Tesisi sat, yeni semtte baştan kur</Btn>
        )}
        <Btn kind="ghost" onClick={() => setCard('son')}><Ico icon={Share2} size={16} /> Hikâye kartını paylaş</Btn>
        {!o.won && <p className="note center">{s.day} gün ayakta kaldın. Emeğin boşa gitmedi: ana menüdeki Usta defterinden kalıcı avantaj alabilirsin.</p>}
        <Btn kind={o.won ? 'ghost' : 'primary big'} onClick={() => newGame()}>Yeniden başla</Btn>
        <Btn kind="ghost" onClick={() => setGorus(true)}><Ico icon={MessageSquare} size={16} /> Görüş gönder</Btn>
        <Btn kind="ghost" onClick={() => quit()}>Ana menü</Btn>
        {gorus && <TestSheet onClose={() => setGorus(false)} />}
      </div>
    </div>
  );
}
