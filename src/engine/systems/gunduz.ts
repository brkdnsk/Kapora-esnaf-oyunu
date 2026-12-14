/**
 * Gündüz boş saatler: saha 09:00–18:00 arası boş durmasın.
 * Futbol okulu (tesis), şirketlerin öğle arası maçı ve hafta sonu turnuvası.
 */
import { money } from '../format';
import { addCash, adjSat, adjTrust, clamp, log, queueEvent, weekday } from '../helpers';
import { chance } from '../rng';
import type { GameState } from '../types';
import { quality } from './pitch';
import { eff, lv } from './tesis';
import { okulBonus } from './mini';

export const OKUL_FEE = 95;
export const TOURNAMENT_COST = 9000;

export const okulKids = (s: GameState) => Math.round((8 + eff(s, 'okul') * 7) * (0.55 + quality(s) / 160)) + okulBonus(s);
export const canHostTournament = (s: GameState) => lv(s, 'tribun') >= 1 && s.pitch.facilities.isik.level >= 2;
export const tournamentToday = (s: GameState) => {
  const t = s.pitch.daytime?.tournament;
  return !!t && t.day === s.day && !t.done;
};

export function gunduzHourly(s: GameState, H: number) {
  const wd = weekday(s.day);
  s.pitch.daytime ??= {};
  const d = s.pitch.daytime;
  // aylık anlaşmalı şirket maçı: parası peşin alındı, saha ve zemin yine kullanılır
  if (H === 12 && (d.corpLeft ?? 0) > 0 && d.corpWd === wd && d.corpDay !== s.day) {
    d.corpDay = s.day;
    d.corpLeft! -= 1;
    const z = s.pitch.facilities.zemin;
    z.condition = clamp(z.condition - 1.5, 0, 100);
    if (lv(s, 'dus') === 0 && chance(s, 0.3)) { adjSat(s, -1); log(s, 'Şirket maçı oynandı; "duş yok mu?" diye söylendiler.', 'warn'); }
    else log(s, `Anlaşmalı şirket maçı oynandı (peşin ödenmişti). Kalan: ${d.corpLeft} maç.`, 'info');
  }
  // şirket maçı teklifi: hafta içi öğlen
  if (H === 11 && wd <= 4 && !(d.corpLeft ?? 0) && d.corpDay !== s.day && (d.corpDay ?? -9) < s.day - 3 && chance(s, 0.07 + quality(s) / 900)) {
    d.corpDay = s.day;
    queueEvent(s, 'kurumsal_mac', { price: Math.round((s.pitch.basePrice * 1.25) / 100) * 100 });
  }
  // futbol okulu: hafta içi 17:00'de antrenman biter, aidat gelir
  if (H === 17 && wd <= 4 && lv(s, 'okul') > 0 && d.okulDay !== s.day && !tournamentToday(s)) {
    d.okulDay = s.day;
    const kids = okulKids(s);
    d.okulKids = kids;
    addCash(s, kids * OKUL_FEE, 'saha', `Futbol okulu aidatı (${kids} öğrenci)`);
    const z = s.pitch.facilities.zemin;
    z.condition = clamp(z.condition - 0.8, 0, 100);
    log(s, `Futbol okulu: ${kids} çocuk antrenmana çıktı, aidat ${money(kids * OKUL_FEE)}.`, 'good');
    if (kids >= 18 && chance(s, 0.08)) queueEvent(s, 'okul_veli', { kids });
  }
  // cuma sabahı: hafta sonu turnuvası teklifi
  if (H === 10 && wd === 4 && canHostTournament(s) && !(d.tournament && d.tournament.day > s.day)) {
    queueEvent(s, 'turnuva_duzenle', {});
  }
  // cumartesi 18:00: turnuva biter
  if (H === 18 && tournamentToday(s)) finishTournament(s);
}

export function planTournament(s: GameState, fee: number) {
  s.pitch.daytime ??= {};
  addCash(s, -TOURNAMENT_COST, 'yatirim_tesis', 'Turnuva organizasyonu (kupa, hakem, afiş)');
  const teams = Math.max(4, Math.min(16, Math.round((6 + lv(s, 'tribun') * 3) * (0.6 + quality(s) / 140) * (2000 / Math.max(800, fee)))));
  s.pitch.daytime.tournament = { day: s.day + 1, teams, fee };
  log(s, `Yarın turnuva var: ${teams} takım kayıt yaptırdı.`, 'good');
}

function finishTournament(s: GameState) {
  const t = s.pitch.daytime!.tournament!;
  t.done = true;
  const entry = t.teams * t.fee;
  const kantin = Math.round(t.teams * 420 * (1 + lv(s, 'tribun') * 0.4) * (0.6 + s.pitch.facilities.kantin.level * 0.25));
  addCash(s, entry, 'saha', `Turnuva katılım ücretleri (${t.teams} takım)`);
  addCash(s, kantin, 'kantin', 'Turnuva günü kantin');
  const z = s.pitch.facilities.zemin;
  z.condition = clamp(z.condition - 6, 0, 100);
  adjTrust(s, 3);
  adjSat(s, 4);
  log(s, `Turnuva bitti! Kupa ${['Sanayi', 'Çarşı', 'Kuyumcular', 'Berberler'][s.day % 4]} takımının. Kasaya ${money(entry + kantin)} girdi.`, 'good');
}
