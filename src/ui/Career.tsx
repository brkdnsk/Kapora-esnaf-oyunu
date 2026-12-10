import { Award, Check, CircleCheck, Circle, ClipboardList, Flag, Lock, X } from 'lucide-react';
import { career, finance, money, type GameState } from '../engine';
import { Ico } from './icons';
import { useGame, useS } from './store';

/** Üst barda rütbe ve bir sonrakine ilerleme; dokununca kariyer ekranı */
export function RankStrip() {
  const s = useS();
  const setCareer = useGame((x) => x.setCareer);
  const r = career.rankOf(s);
  const p = career.rankProgress(s);
  const ch = career.chapterOf(finance.season(s));
  return (
    <button className="rank-strip" onClick={() => setCareer(true)} aria-label="Kariyer">
      <span className="rank-badge"><Ico icon={Award} size={14} /> {r.name}</span>
      <span className="rank-bar"><i style={{ width: `${Math.round(p.pct * 100)}%` }} /></span>
      <span className="rank-ch">Bölüm {ch.n} · {ch.title}</span>
    </button>
  );
}

/** Saha sekmesinin başında: günün 3 işi */
export function JobsCard() {
  const s = useS();
  const c = s.career;
  if (!c || c.jobsDay !== s.day || !c.jobs.length) return null;
  const done = c.jobs.filter((j) => j.done).length;
  return (
    <section className={`card jobs ${done === c.jobs.length ? 'all' : ''}`}>
      <div className="card-h">
        <h3><Ico icon={ClipboardList} size={17} /> Günün işleri</h3>
        <small className="muted">{done}/{c.jobs.length}</small>
      </div>
      <ul className="job-list">
        {c.jobs.map((j, i) => {
          const [v, t] = career.jobProgress(s, j);
          const pct = Math.max(0, Math.min(1, v / t));
          return (
            <li key={i} className={j.done ? 'done' : ''}>
              <Ico icon={j.done ? CircleCheck : Circle} size={18} />
              <div>
                <span>{career.jobText(j)}</span>
                {!j.done && t > 1 && <i className="job-bar"><b style={{ width: `${pct * 100}%` }} /></i>}
              </div>
              <small>+{career.JOB_XP}</small>
            </li>
          );
        })}
      </ul>
      <p className="note">
        {done === c.jobs.length ? 'Hepsi tamam! Dayı harçlığını verdi.' : `Üçü de biterse dayıdan ${money(career.ALL_JOBS_CASH)} harçlık ve +${career.ALL_JOBS_XP} puan.`}
      </p>
    </section>
  );
}

/** Bölümler: nerede olduğunu ve önde ne olduğunu gösterir */
export function CareerRoad({ s }: { s: GameState }) {
  const sn = finance.season(s);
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
          <b>Serbest sezonlar</b>
          <small>Kariyerin bitince rekor kovala.</small>
        </div>
      </li>
    </ol>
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
        <h4 className="sec">Rütbeler</h4>
        <ul className="ranks">
          {career.RANKS.map((r, i) => (
            <li key={r.name} className={i <= ri ? 'on' : ''}>
              <b>{r.name}</b>
              <small>{r.perk}</small>
              <span>{r.xp}</span>
            </li>
          ))}
        </ul>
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
