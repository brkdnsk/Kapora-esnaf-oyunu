/**
 * Test özeti: oynama süresi, oturum ve "Günü bitir" sayısı yalnız bu cihazda tutulur.
 * Kendiliğinden hiçbir yere gitmez; oyuncu metni görür ve isterse kendisi paylaşır.
 */
import { career, clock, DIFFICULTY, finance, moneyShort, type GameState } from '../engine';

const KEY = 'esnaf-test-v1';
export interface TestSay { sec: number; oturum: number; ff: number; last: number }
const EMPTY: TestSay = { sec: 0, oturum: 0, ff: 0, last: 0 };
/** Bu kadar ara verilince yeni oturum sayılır */
const ARA = 20 * 60 * 1000;
const STEP = 15;

export function readSay(): TestSay {
  try { return { ...EMPTY, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }; } catch { return { ...EMPTY }; }
}
const write = (t: TestSay) => { try { localStorage.setItem(KEY, JSON.stringify(t)); } catch { /* önemsiz */ } };

/** Oyun ekranı açıkken çalışır; durdurucu döner */
export function startSay(): () => void {
  const tick = (sec: number) => {
    if (document.hidden) return;
    const t = readSay(), now = Date.now();
    if (now - t.last > ARA) t.oturum += 1;
    write({ ...t, sec: t.sec + sec, last: now });
  };
  tick(0);
  const id = setInterval(() => tick(STEP), STEP * 1000);
  return () => clearInterval(id);
}
export const countFF = () => { const t = readSay(); write({ ...t, ff: t.ff + 1 }); };

export const NEDENLER = ['Anlamadım', 'Zor geldi', 'Sıkıldım', 'Çok kart çıktı', 'Yavaş ya da takıldı', 'Hata gördüm', 'Beğendim, süreceğim'];

export function ozetMetni(s: GameState, say: TestSay, neden: string[], not: string): string {
  const jobs = s.career?.jobs ?? [];
  return [
    'Esnaf test özeti',
    `${s.day}. gün ${clock(s.minute)} · bölüm ${career.chapterNo(s)} · ${career.rankOf(s).name} · ${DIFFICULTY[s.difficulty ?? 'normal'].label}${s.phase === 'over' ? (s.outcome?.won ? ' · kazandı' : ' · battı') : ''}`,
    `Kasa ${moneyShort(s.cash)} · net ${moneyShort(Math.round(finance.netWorth(s)))} · protesto ${s.protests}`,
    `Güven ${Math.round(s.trust)} · memnuniyet ${Math.round(s.satisfaction)} · günün hedefi ${jobs.filter((j) => j.done).length}/${jobs.length}`,
    `Süre ${Math.max(1, Math.round(say.sec / 60))} dk · ${Math.max(1, say.oturum)} oturum · Günü bitir ${say.ff} kez · otomatik bakım ${s.autoMaint ? 'açık' : 'kapalı'}`,
    ...(neden.length ? [`Görüş: ${neden.join(', ')}`] : []),
    ...(not.trim() ? [`Not: ${not.trim()}`] : []),
  ].join('\n');
}
