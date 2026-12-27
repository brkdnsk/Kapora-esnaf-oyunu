import { DAY_END, DAY_START } from './constants';
import { rollRandomEvents } from './events';
import { log, pullQueue } from './helpers';
import type { GameState } from './types';
import { beginClose, checkEnd, financeDailyClose, finishReport, netWorth, openNotes, settleOverdraft } from './systems/finance';
import { galleryDailyClose, galleryHourly, galleryMorning } from './systems/gallery';
import { pertMorning } from './systems/pert';
import { closeMarket } from './systems/market';
import { ensureTeams, teamsDailyClose } from './systems/takim';
import { generateSlots, pitchDailyClose, pitchHalfHourly, pitchHourly } from './systems/pitch';
import { money } from './format';
import { staffDailyClose, staffMorning } from './systems/staff';
import { bizDailyClose, bizHourly } from './systems/business';
import { careerDayClose, rollJobs } from './systems/career';
import { ensure as ensureRhythm, rhythmTick } from './systems/rhythm';
import { runFollowups } from './content/events7';
import { lifeDailyClose, lifeEpilogue, lifeHourly } from './systems/life';
import { gunduzHourly } from './systems/gunduz';
import { branchesDailyClose } from './systems/sube';
import { kompleksDailyClose } from './systems/kompleks';
import { queueIntro } from './content/tanitim';
import { chestWeekClose, weekClose } from './systems/sonsuz';
import { clubDailyClose, clubHourly } from './systems/kulup';
import { carsiWeekly } from './systems/carsi';
import * as teshis from './systems/teshis';
import { turnedToday } from './systems/pitch';
import { kontratMorning, kontratSlots } from './systems/kontrat';
import { sponsorDailyClose, sponsorMorning } from './systems/sponsor';
import { otoMorning } from './systems/otobakim';
import { kararHourly, kararMorning } from './systems/gunkarar';
import { randevuHourly, randevuNight } from './systems/yarin';
import * as ajanda from './systems/ajanda';

function onBoundary(s: GameState, ff: boolean) {
  const m = s.minute;
  if (m % 60 === 0) {
    const H = m / 60;
    pitchHourly(s, H);
    galleryHourly(s, H);
    bizHourly(s, H);
    runFollowups(s, H);
    lifeHourly(s, H);
    gunduzHourly(s, H);
    clubHourly(s, H);
    kararHourly(s, H);
    randevuHourly(s, H);
  }
  if (m < DAY_END) {
    pitchHalfHourly(s);
    rollRandomEvents(s);
    rhythmTick(s, ff);
  } else {
    beginClose(s);
  }
}

/** Saati ilerletir; karar bekleyen bir olay çıkarsa durur. */
export function advance(s: GameState, minutes: number, ff = false) {
  if (ff || s.rhythm) ensureRhythm(s).ff = ff;
  pullQueue(s);
  const target = Math.min(DAY_END, s.minute + minutes);
  while (s.minute < target && !s.activeEvent && !s.negotiation && s.phase === 'playing') {
    const next = Math.floor(s.minute / 30) * 30 + 30;
    if (next > target) {
      s.minute = target;
      break;
    }
    s.minute = next;
    if (ff) ensureRhythm(s).ff = true;
    onBoundary(s, ff);
    pullQueue(s);
  }
  if (s.rhythm) { s.rhythm.ff = undefined; s.rhythm.lastFf = ff || undefined; }
}

/** Gün kapanışı: tüm kararlar verildiyse raporu üret. */
export function maybeFinalize(s: GameState) {
  if (!s.closing || s.phase !== 'playing' || s.activeEvent || s.negotiation || s.eventQueue.length) return;
  const snap = teshis.snap(s);
  const turned = turnedToday(s);
  const hl = financeDailyClose(s);
  staffDailyClose(s, s.pitch.slots.filter((x) => x.status === 'oynandi').length);
  galleryDailyClose(s);
  kompleksDailyClose(s);
  pitchDailyClose(s);
  teamsDailyClose(s);
  bizDailyClose(s);
  branchesDailyClose(s);
  clubDailyClose(s);
  sponsorDailyClose(s);
  careerDayClose(s);
  weekClose(s);
  chestWeekClose(s);
  carsiWeekly(s);
  lifeDailyClose(s);
  finishReport(s, hl);
  randevuNight(s);
  if (s.report) {
    if (turned > 0) s.report.turned = turned;
    const w = teshis.why(s, s.report, snap);
    if (w.length) s.report.why = w;
  }
  if (!checkEnd(s)) s.phase = 'dayEnd';
  else if (s.outcome) s.outcome.text += lifeEpilogue(s);
}

/** Bugünün özel günü ve yarının duyurusu */
function ajandaMorning(s: GameState) {
  const k = ajanda.today(s);
  if (k) {
    if (k === 'yagmur') s.pitch.rainTonight = true;
    log(s, `Bugün ${ajanda.AJANDA[k].title.toLocaleLowerCase('tr')}: ${ajanda.AJANDA[k].effect}`, 'info');
  }
  const t = ajanda.kindOn(s, s.day + 1);
  if (t) log(s, `Yarın ${ajanda.AJANDA[t].title.toLocaleLowerCase('tr')}. ${ajanda.AJANDA[t].tip}`, 'info');
}

export function startNextDay(s: GameState) {
  s.day += 1;
  s.minute = DAY_START;
  s.closing = false;
  s.report = null;
  s.phase = 'playing';
  settleOverdraft(s);
  s.dayStartCash = s.cash;
  s.dayStartNet = Math.round(netWorth(s));
  ensureTeams(s);
  generateSlots(s);
  kontratMorning(s);
  kontratSlots(s);
  ajandaMorning(s);
  sponsorMorning(s);
  closeMarket(s);
  galleryMorning(s);
  pertMorning(s);
  staffMorning(s);
  otoMorning(s);
  rollJobs(s);
  kararMorning(s);
  queueIntro(s);
  const due = openNotes(s, 'borc').filter((n) => n.dueDay === s.day);
  for (const n of due) log(s, `Bugün senet var: ${n.counterparty} ${money(n.amount)}. Gece 24:00'te ödenir.`, 'warn');
  const tomorrow = openNotes(s, 'borc').filter((n) => n.dueDay === s.day + 1);
  for (const n of tomorrow) log(s, `Yarın: ${n.counterparty} ${money(n.amount)}.`, 'info');
}
