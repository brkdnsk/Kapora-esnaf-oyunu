/**
 * Günü bitir (tek dokunuş): akşam oynanacak maç kalmadıysa ve bekleyen kart yoksa
 * gün sonuna hemen geçilir. Hızlı geçişteki gibi dükkânın başında olmadığın sayılır.
 */
import { money } from '../format';
import type { GameState } from '../types';
import { openNotes } from './finance';
import { jobProgress } from './career';

/** Bu saatten önce tek dokunuşla kapanmaz: akşam rezervasyonları hâlâ gelebilir */
export const CLOSE_FROM = 18 * 60;

export interface CloseCheck {
  /** Kapatılamıyorsa nedeni (düğme görünmez, hızlı geçiş kalır) */
  block: string | null;
  /** Kapatılabilir ama oyuncu bilmeli: onay sorulur */
  warn: string[];
}

export function closeCheck(s: GameState): CloseCheck {
  const warn: string[] = [];
  if (s.phase !== 'playing' || s.closing) return { block: 'Gün zaten kapanıyor', warn };
  if (s.activeEvent || s.negotiation || s.eventQueue.length) return { block: 'Bekleyen bir karar var', warn };
  if (s.minute < CLOSE_FROM) return { block: 'Akşam daha başlamadı', warn };
  const left = s.pitch.slots.filter((x) => x.status === 'rezerve' || x.status === 'oynaniyor').length;
  if (left) return { block: `Akşam ${left} maç daha var`, warn };
  if (s.club?.live && s.club.live.phase !== 'bitti') return { block: 'Kulübün maçı sürüyor', warn };
  // gece ödenecek senet kasayı aşıyor
  const due = openNotes(s, 'borc').filter((n) => n.dueDay <= s.day);
  const sum = due.reduce((a, n) => a + n.amount, 0);
  if (due.length && s.cash < sum) warn.push(`Bu gece ${money(sum)} senet ödenecek, kasada ${money(Math.max(0, s.cash))} var. Karşılıksız çıkmasın.`);
  // yapılabilecek günün işi kaldıysa hatırlat (gün sonunda bakılanlar hariç)
  const jobs = s.career?.jobsDay === s.day ? s.career.jobs.filter((j) => !j.done && j.kind !== 'plusDay' && j.kind !== 'cashAbove' && j.kind !== 'matches') : [];
  const open = jobs.filter((j) => { const [v, t] = jobProgress(s, j); return v < t; });
  if (open.length) warn.push(`Günün ${open.length} işi bitmedi.`);
  return { block: null, warn };
}

export const canCloseDay = (s: GameState) => closeCheck(s).block === null;
