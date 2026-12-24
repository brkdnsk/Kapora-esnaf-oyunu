import { isOpen } from './unlocks';
import { Award, Building2, Check, CircleCheck, Circle, ClipboardList, Flag, Gift, Infinity, Lock, Shield, Store, Trophy, X, type LucideIcon } from 'lucide-react';
import { biz, career, finance, kulup, mevsim, money, moneyShort, sonsuz, sube, tesis, type GameState } from '../engine';
import { useEffect, useRef, useState } from 'react';
import { Ico } from './icons';
import { DolapSheet } from './Dolap';
import { buzz, sfx } from './sfx';
import { useGame, useS } from './store';
import { DistrictSection } from './Tasinma';

/** Üst barda rütbe ve bir sonrakine ilerleme; dokununca kariyer ekranı */
export function RankStrip() {
  const s = useS();
  const setCareer = useGame((x) => x.setCareer);
  const r = career.rankOf(s);
  const p = career.rankProgress(s);
  const ch = career.chapterOf(career.chapterNo(s));
  return (
    <button className="rank-strip" onClick={() => setCareer(true)} aria-label="Kariyer">
      <span className="rank-badge"><Ico icon={Award} size={14} /> {r.name}</span>
      <span className="rank-bar"><i style={{ width: `${Math.round(p.pct * 100)}%` }} /></span>
      <span className="rank-ch">Bölüm {ch.n} · {ch.title}</span>
    </button>
  );
}

/** Üst barda günün hedefleri: 1-3 küçük iş ve ödülü; dokununca Görevler paneli */
export function GoalStrip() {
  const s = useS();
  const setTab = useGame((x) => x.setTab);
  const openHub = useGame((x) => x.openHub);
  const c = s.career;
  if (!c || c.jobsDay !== s.day || !c.jobs.length || s.phase !== 'playing') return null;
  const done = c.jobs.filter((j) => j.done).length;
  const all = done === c.jobs.length;
  const tut = career.isTutorialDay(s);
  return (
    <button className={`goal-strip ${all ? 'all' : ''}`} onClick={() => { setTab('saha'); openHub('isler'); }} aria-label="Günün hedefleri">
      <span className="gs-h">{tut ? 'Ders' : 'Hedef'} {done}/{c.jobs.length}</span>
      <span className="gs-list">
        {c.jobs.filter((j) => (all ? true : j === (c.jobs.find((x) => !x.done)))).slice(0, 1).map((j, i) => {
          const [v, t] = career.jobProgress(s, j);
          return (
            <span key={i} className={`gs-goal ${j.done ? 'done' : ''}`}>
              <Ico icon={j.done ? CircleCheck : Circle} size={14} />
              <em>{all ? 'Günün hedefleri tamam' : career.jobText(j)}</em>
              {!j.done && t > 1 && t < 1000 && <small>{Math.min(v, t)}/{t}</small>}
            </span>
          );
        })}
      </span>
      <span className="gs-prize">{all ? <><Ico icon={Check} size={12} /> Tamam</> : `+${moneyShort(career.ALL_JOBS_CASH)}`}</span>
    </button>
  );
}

/** Yeni biten işi ve hepsinin bittiği anı yakalar: kısa kutlama. quiet: sesi başkası çalıyor */
export function useJobCheer(quiet = false) {
  const s = useS();
  const c = s.career;
  const doneKey = c && c.jobsDay === s.day ? c.jobs.map((j) => (j.done ? 1 : 0)).join('') : '';
  const prev = useRef({ day: s.day, key: doneKey });
  const [fresh, setFresh] = useState<number[]>([]);
  const [cheer, setCheer] = useState(false);
  useEffect(() => {
    const p = prev.current;
    prev.current = { day: s.day, key: doneKey };
    if (p.day !== s.day || p.key.length !== doneKey.length) return;
    const newly = [...doneKey].flatMap((ch, i) => (ch === '1' && p.key[i] !== '1' ? [i] : []));
    if (!newly.length) return;
    setFresh(newly);
    const all = !doneKey.includes('0');
    if (all) setCheer(true);
    if (!quiet) { if (all) { sfx.win(); buzz([30, 40, 60]); } else sfx.coin(); }
    const tm = setTimeout(() => { setFresh([]); setCheer(false); }, all ? 2600 : 2000);
    return () => clearTimeout(tm);
  }, [doneKey, s.day]); // eslint-disable-line react-hooks/exhaustive-deps
  return { fresh, cheer };
}

/** Görevler panelinde: günün 3 işi */
export function JobsCard() {
  const s = useS();
  const c = s.career;
  // sesi sahnedeki Görevler simgesi çalar, o hep ekranda
  const { fresh, cheer } = useJobCheer(true);
  if (!c || c.jobsDay !== s.day || !c.jobs.length) return null;
  const done = c.jobs.filter((j) => j.done).length;
  const allDone = done === c.jobs.length;
  return (
    <section className={`card jobs ${allDone ? 'all' : ''} ${cheer ? 'cheer' : ''}`}>
      {cheer && <div className="jobs-burst" aria-hidden>{Array.from({ length: 14 }, (_, i) => <i key={i} style={{ ['--a' as string]: `${i * 26}deg`, ['--d' as string]: `${i % 3 * 60}ms` }} />)}</div>}
      <div className="card-h">
        <h3><Ico icon={ClipboardList} size={17} /> Günün işleri</h3>
        <small className="muted">{done}/{c.jobs.length}</small>
      </div>
      <ul className="job-list">
        {c.jobs.map((j, i) => {
          const [v, t] = career.jobProgress(s, j);
          const pct = Math.max(0, Math.min(1, v / t));
          const near = !j.done && t > 1 && pct >= 0.6;
          return (
            <li key={i} className={`${j.done ? 'done' : ''} ${near ? 'near' : ''} ${fresh.includes(i) ? 'just' : ''}`}>
              <Ico icon={j.done ? CircleCheck : Circle} size={18} />
              <div>
                <span>{career.jobText(j)}</span>
                {!j.done && j.tip && <small className="job-tip">{j.tip}</small>}
                {!j.done && t > 1 && <i className="job-bar"><b style={{ width: `${pct * 100}%` }} /></i>}
                {near && <em className="job-near">{t >= 1000 ? `Az kaldı: ${money(Math.max(0, t - v))}` : `Az kaldı: ${Math.max(0, Math.round(t - v))}`}</em>}
              </div>
              <small>+{career.JOB_XP}</small>
            </li>
          );
        })}
      </ul>
      <p className="note">
        {allDone ? 'Hepsi tamam! Dayı harçlığını verdi.' : done === c.jobs.length - 1 ? `Bir iş kaldı, dayının ${money(career.ALL_JOBS_CASH)} harçlığı kapıda.` : `Üçü de biterse dayıdan ${money(career.ALL_JOBS_CASH)} harçlık ve +${career.ALL_JOBS_XP} puan.`}
      </p>
      <WeekChest />
    </section>
  );
}

/** Kart diyeti: üst üste aynı cevap verilen kartlar otomatik kural olur; buradan kaldırılır */
export function RulesCard() {
  const s = useS();
  const dispatch = useGame((x) => x.dispatch);
  const list = Object.entries(s.rules ?? {});
  if (!list.length) return null;
  return (
    <section className="card rules">
      <div className="card-h">
        <h3><Ico icon={ClipboardList} size={17} /> Otomatik kurallar</h3>
        <small className="muted">{list.length} kural</small>
      </div>
      <p className="note top">Aynı karta üst üste aynı cevabı verince artık sorulmuyor, oyun durmadan böyle yapılıyor. Kaldırırsan kart yine sorulur.</p>
      <ul className="rule-list">
        {list.map(([id, r]) => (
          <li key={id}>
            <div><b>{r.title ?? id}</b><small>→ {r.label}{r.n ? ` · ${r.n} kez uygulandı` : ''}</small></div>
            <button className="btn ghost sm" onClick={() => dispatch({ type: 'RULE_CLEAR', id })}>Kaldır</button>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Haftalık sandık şeridi: üç işin de bittiği gün sayısı */
function WeekChest() {
  const s = useS();
  const n = sonsuz.weekStars(s);
  const left = 7 - ((s.day - 1) % 7) - 1;
  const ok = n >= sonsuz.CHEST_STARS;
  const [open, setOpen] = useState(false);
  return (
    <div className={`week-chest ${ok ? 'ok' : ''}`}>
      <Ico icon={Gift} size={16} />
      <span className="wc-stars">{Array.from({ length: sonsuz.CHEST_STARS }, (_, i) => <i key={i} className={i < n ? 'on' : ''} />)}</span>
      <small>{ok ? `Sandık hazır · ${left ? `${left} gün sonra` : 'bu gece'} gelir` : `Haftalık sandık: ${n}/${sonsuz.CHEST_STARS} tam gün · ${left ? `${left} gün kaldı` : 'son gün'}`}</small>
      {(s.chests ?? 0) > 0 && <button className="wc-open" onClick={() => setOpen(true)}>Aç ({s.chests})</button>}
      {open && <DolapSheet onClose={() => setOpen(false)} />}
    </div>
  );
}

/** Sonsuz mod: haftanın üç hedefi */
export function WeeklyCard() {
  const s = useS();
  const W = s.weekly;
  if (!s.endless || !W || !isOpen(s, 'haftalik')) return null;
  const left = 7 - ((s.day - 1) % 7) - 1;
  return (
    <section className="card jobs weekly">
      <div className="card-h">
        <h3><Ico icon={Infinity} size={17} /> {W.week + 1}. haftanın hedefleri</h3>
        <small className="muted">{left ? `${left} gün kaldı` : 'son gün'}{W.streak ? ` · seri ${W.streak}` : ''}</small>
      </div>
      <ul className="job-list">
        {W.goals.map((g, i) => {
          const [v, t] = sonsuz.goalProgress(s, g);
          const pct = Math.max(0, Math.min(1, v / t));
          return (
            <li key={i} className={g.done ? 'done' : ''}>
              <Ico icon={g.done ? CircleCheck : Circle} size={18} />
              <div>
                <span>{sonsuz.goalText(g)}</span>
                {!g.done && <i className="job-bar"><b style={{ width: `${pct * 100}%` }} /></i>}
              </div>
              <small>+{moneyShort(sonsuz.weekCash(s))}</small>
            </li>
          );
        })}
      </ul>
      <p className="note">Her hedef {money(sonsuz.weekCash(s))} ve +{sonsuz.WEEK_XP} puan. Üçü de biterse haftalık sandık.</p>
    </section>
  );
}

/** Bölümler: nerede olduğunu ve önde ne olduğunu gösterir */
export function CareerRoad({ s }: { s: GameState }) {
  const sn = career.chapterNo(s);
  const cleared = s.phase === 'over' && s.outcome?.won ? sn : sn - 1;
  return (
    <ol className="road">
      {career.CHAPTERS.map((c) => {
        const st = c.n <= cleared ? 'done' : c.n === sn ? 'now' : 'next';
        return (
          <li key={c.n} className={st}>
            <span className="road-dot">{st === 'done' ? <Ico icon={Check} size={14} /> : st === 'next' ? <Ico icon={Lock} size={12} /> : c.n}</span>
            <div>
              <b>{c.n}. {c.title}</b>
              <small>{c.goal}</small>
            </div>
          </li>
        );
      })}
      <li className={cleared >= career.FINAL_CHAPTER ? 'done' : 'next'}>
        <span className="road-dot"><Ico icon={Flag} size={13} /></span>
        <div>
          <b>Rekor</b>
          <small>Kariyer bitince de oyun sürer: her yeni bölümün hedefi bir öncekinden büyük.</small>
        </div>
      </li>
    </ol>
  );
}

interface Unlock { key: string; icon: LucideIcon; title: string; text: string; open: boolean; when: string; pct?: number; next?: boolean }

/** Oyunun önünde ne var: rütbeyle, günle ya da tesisle açılan her şey sırayla */
export function unlocksOf(s: GameState): Unlock[] {
  const ri = career.rankIndex(s);
  const xp = career.xpOf(s);
  const out: Unlock[] = [];
  for (const id of biz.BIZ_IDS) {
    const d = biz.BIZ[id];
    const open = s.day >= d.unlock.day && s.trust >= d.unlock.trust;
    out.push({ key: id, icon: Store, title: d.name, text: d.pitch, open, when: open ? 'Açık' : `${d.unlock.day}. gün${d.unlock.trust ? ` · güven ${d.unlock.trust}` : ''}` });
  }
  career.RANKS.forEach((r, i) => {
    if (i === 0) return;
    const names = tesis.EXTRA_KEYS.filter((k) => tesis.EXTRAS[k].rank === i).map((k) => tesis.EXTRAS[k].name.toLocaleLowerCase('tr'));
    const extra = [names.length ? `Yeni tesis: ${names.join(', ')}` : '', i === 3 ? 'şubeler' : ''].filter(Boolean).join(' · ');
    const prev = career.RANKS[i - 1].xp;
    out.push({
      key: `r${i}`, icon: Award, title: r.name, text: [r.perk, extra].filter(Boolean).join(' '), open: ri >= i,
      when: ri >= i ? 'Açık' : `${r.xp - xp} puan`, pct: ri === i - 1 ? (xp - prev) / (r.xp - prev) : undefined,
    });
  });
  const tribun = tesis.lv(s, 'tribun') > 0;
  out.push({ key: 'kulup', icon: Shield, title: 'Kendi kulübün', text: `${kulup.CLUB_EARLY_DAY}. günden ${money(kulup.FOUND_COST_EARLY)} ile mahalle takımı, ya da tribünle ${money(kulup.FOUND_COST)} ile tam kadro; Mahalle Ligi'nden 3. Lig'e.`, open: !kulup.clubLocked(s), when: s.club ? 'Kuruldu' : kulup.clubLocked(s) ?? 'Açık' });
  out.push({ key: 'cup', icon: Trophy, title: 'Cuma turnuvaları', text: 'Tribün ve Sv.2 aydınlatmayla her cuma turnuva teklifi gelir.', open: tribun && s.pitch.facilities.isik.level >= 2, when: tribun && s.pitch.facilities.isik.level >= 2 ? 'Açık' : 'Tribün + Sv.2 ışık' });
  const brOpen = !sube.branchLocked(s);
  out.push({ key: 'sube', icon: Building2, title: 'Şubeler', text: 'Sanayi, sahil ve merkezde ikinci saha; müdür işletir.', open: brOpen, when: brOpen ? 'Açık' : '2. sezon ya da Esnaf' });
  // açıklar sonda kalsın; sıradaki hedef en üstte
  const firstLocked = out.findIndex((u) => !u.open);
  return [...out.filter((u) => !u.open), ...out.filter((u) => u.open)].map((u) => (firstLocked >= 0 && u === out[firstLocked] ? { ...u, next: true } : u));
}

function Unlocks({ s }: { s: GameState }) {
  const list = unlocksOf(s);
  return (
    <ul className="unlocks">
      {list.map((u) => (
        <li key={u.key} className={u.open ? 'open' : u.next ? 'next' : ''}>
          <span><Ico icon={u.open ? Check : u.icon} size={17} /></span>
          <div>
            <b>{u.title}</b>
            <small>{u.text}</small>
          </div>
          <em>{u.when}</em>
          {u.pct !== undefined && !u.open && <i className="ul-bar"><i style={{ width: `${Math.round(u.pct * 100)}%` }} /></i>}
        </li>
      ))}
    </ul>
  );
}

export function CareerSheet() {
  const s = useS();
  const setCareer = useGame((x) => x.setCareer);
  const ri = career.rankIndex(s);
  const p = career.rankProgress(s);
  return (
    <div className="overlay top" onClick={() => setCareer(false)}>
      <div className="sheet help" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-h">
          <h2><Ico icon={Award} size={20} /> Kariyer</h2>
          <button className="icon-btn" onClick={() => setCareer(false)} aria-label="Kapat"><Ico icon={X} /></button>
        </div>
        <div className="rank-hero">
          <small>Rütben</small>
          <b>{career.RANKS[ri].name}</b>
          <span className="rank-bar big"><i style={{ width: `${Math.round(p.pct * 100)}%` }} /></span>
          <small>{p.next ? `${p.next.name} için ${p.need} puan daha` : 'En yüksek rütbedesin'} · toplam {career.xpOf(s)} puan</small>
        </div>
        <h4 className="sec">Bölümler</h4>
        <CareerRoad s={s} />
        <DistrictSection s={s} />
        <h4 className="sec">Yol haritası: neler açılacak</h4>
        <Unlocks s={s} />
        <p className="note">Puan: araç sat (kârına göre daha çok), araç al, dükkân aç, günün işlerini bitir, bölüm kazan.</p>
      </div>
    </div>
  );
}

/** Rütbe atlayınca tam ekran an: yeni ayrıcalık ve sıradaki hedef */
export function RankUpSheet() {
  const s = useS();
  const ri = useGame((x) => x.rankUp);
  const close = useGame((x) => x.closeRankUp);
  if (ri === null || s.phase === 'over') return null;
  const r = career.RANKS[ri];
  const next = career.RANKS[ri + 1];
  return (
    <div className="overlay top rankup-wrap" onClick={close}>
      <div className="sheet rankup" onClick={(e) => e.stopPropagation()}>
        <div className="rankup-badge"><Ico icon={Award} size={46} /></div>
        <small>Rütbe atladın</small>
        <h2>{r.name}</h2>
        <div className="rankup-perk">
          <b>Yeni ayrıcalık</b>
          <span>{r.perk}</span>
        </div>
        {next && <p className="note center">Sıradaki: <b>{next.name}</b> · {next.perk}</p>}
        <button className="btn primary big" onClick={close}>Devam</button>
      </div>
    </div>
  );
}
