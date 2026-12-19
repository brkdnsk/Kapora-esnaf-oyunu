import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { finance, kulup, newGame, pitch, relocate, step, tasinma, upgradeSave } from './index';
import { DIFFICULTY } from './difficulty';
import { newTracker, playFrom } from './sim/bot';
import type { GameState } from './types';
import { adjTrust } from './helpers';

/** İki bölümü bitirmiş, kulübü olan, sadık takımları ayrışmış bir oyun */
function veteran(seed = 7): GameState {
  const s = newGame(seed, 'normal');
  s.chapter = 3;
  s.day = 70;
  s.trust = 82;
  s.cash = 900000;
  s.sahaAdi = 'Yıldız Halı Saha';
  const sats: Record<string, number> = { t1: 92, t2: 40, t3: 77, t4: 60, t5: 85 };
  for (const t of s.pitch.teams) if (sats[t.id]) t.satisfaction = sats[t.id];
  kulup.foundClub(s, 'Yıldızspor', '#e8473c');
  s.club!.kit = { c2: '#f4f4f4', pattern: 'dikey', crest: 'yuvarlak', symbol: 'yildiz' };
  s.club!.tier = 2;
  return s;
}

describe('semtler', () => {
  it('yeni oyuncu Eski Çarşı\'da başlar, çarpanlar değişmez', () => {
    const s = newGame(1, 'normal');
    expect(s.district).toBeUndefined();
    expect(tasinma.districtId(s)).toBe('carsi');
    expect(s.pitch.basePrice).toBe(2500);
    expect(tasinma.refPrice(s)).toBe(2500);
    expect(tasinma.priceMax(s)).toBe(pitch.PRICE_MAX);
    expect(tasinma.canRelocate(s)).toBe(false);
    expect(tasinma.relocateLocked(s)).toMatch(/bölüm/);
  });

  it('en az 3 semt var, her biri daha pahalı ve daha kazançlı, her birinin kuralı var', () => {
    const ids = tasinma.DISTRICT_ORDER;
    expect(ids.length).toBeGreaterThanOrEqual(4);
    for (let i = 1; i < ids.length; i++) {
      const a = tasinma.DISTRICTS[ids[i - 1]], b = tasinma.DISTRICTS[ids[i]];
      expect(b.rent).toBeGreaterThan(a.rent);
      expect(b.price).toBeGreaterThan(a.price);
      expect(b.demand).toBeGreaterThan(a.demand);
      expect(b.debt).toBeGreaterThan(a.debt);
      expect(b.rival).toBeGreaterThan(a.rival);
      expect(b.rule.length).toBeGreaterThan(10);
      expect(b.regulars).toHaveLength(5);
    }
  });

  it('taşınma: semt, geçmiş, sermaye ve bir sadık takım', () => {
    const s = veteran();
    expect(tasinma.canRelocate(s)).toBe(true);
    const n = relocate(s, true);
    const D = DIFFICULTY.normal;
    expect(n.district).toBe('istasyon');
    expect(n.day).toBe(1);
    expect(n.chapter).toBe(1);
    expect(n.club).toBeUndefined();
    expect(n.biz).toBeUndefined();
    expect(n.districtLog).toHaveLength(1);
    expect(n.districtLog![0]).toMatchObject({ district: 'carsi', days: 70, chapters: 2, club: 'Yıldızspor', tier: 2 });
    expect(n.cash).toBe(D.startCash + tasinma.MAX_CAPITAL);
    expect(n.trust).toBe(D.trust + tasinma.MAX_TRUST_CARRY);
    const loyal = n.pitch.teams.filter((t) => t.loyal);
    expect(loyal.map((t) => t.name)).toEqual(['Tornacılar Spor']);
    expect(loyal[0]).toMatchObject({ id: 'l1', regular: true, loyal: 'carsi' });
    expect(n.pitch.teams.find((t) => t.id === 't1')!.name).toBe('Makasçılar SK');
    expect(n.pitch.basePrice).toBe(3000);
    expect(n.clubPreset).toMatchObject({ name: 'Yıldızspor', color: '#e8473c', kit: { symbol: 'yildiz' } });
    expect(n.sahaAdi).toBe('Yıldız Halı Saha');
    expect(n.legacy).toMatchObject({ from: 'carsi', capital: tasinma.MAX_CAPITAL, teams: ['Tornacılar Spor'], club: 'Yıldızspor' });
  });

  it('sermayesiz taşınma iki sadık takım getirir', () => {
    const n = relocate(veteran(), false);
    expect(n.cash).toBe(DIFFICULTY.normal.startCash);
    expect(n.pitch.teams.filter((t) => t.loyal).map((t) => t.name)).toEqual(['Tornacılar Spor', 'Çarşı Veteranlar']);
  });

  it('miras oyunu bozacak kadar güçlü değil', () => {
    const s = veteran();
    s.cash = 50_000_000;
    s.trust = 100;
    const n = relocate(s, true);
    expect(n.cash - DIFFICULTY.normal.startCash).toBeLessThanOrEqual(tasinma.MAX_CAPITAL);
    expect(n.trust - DIFFICULTY.normal.trust).toBeLessThanOrEqual(tasinma.MAX_TRUST_CARRY);
    // senetler semtin çarpanıyla büyür: sermaye ilk büyük senedi tek başına kapatmaz
    const c = newGame(n.seed, 'normal');
    const big = (g: GameState) => Math.max(...g.ledger.notes.filter((x) => x.direction === 'borc').map((x) => x.amount));
    expect(big(n)).toBeGreaterThan(big(c));
    expect(big(n) - big(c)).toBeGreaterThan(tasinma.MAX_CAPITAL);
    // kira da pahalı
    expect(finance.rentToday(n)).toBeGreaterThan(finance.rentToday(c));
    // kötü oyuncunun küçük mirası
    const poor = veteran();
    poor.cash = -500000;
    poor.trust = 30;
    const p = relocate(poor, true);
    expect(p.cash).toBe(DIFFICULTY.normal.startCash);
    expect(p.trust).toBe(DIFFICULTY.normal.trust);
  });

  it('taşınma tekrarlanabilir: aynı durumdan aynı yeni oyun', () => {
    const s = veteran();
    expect(relocate(s, true).seed).toBe(relocate(s, true).seed);
    expect(relocate(s, true).seed).not.toBe(s.seed);
  });

  it('semt zinciri: İstasyon → Bağevleri → Yeni Bulvar, sonra son', () => {
    let s = veteran();
    const seen: string[] = [];
    for (let k = 0; k < 3; k++) {
      s = relocate(s, true);
      seen.push(s.district!);
      s.chapter = 3;
      s.day = 40;
    }
    expect(seen).toEqual(['istasyon', 'bag', 'bulvar']);
    expect(s.districtLog!.map((h) => h.district)).toEqual(['carsi', 'istasyon', 'bag']);
    expect(tasinma.nextDistrict(s)).toBeNull();
    expect(tasinma.relocateLocked(s)).toMatch(/Son semt/);
  });

  it('semt kuralları: Bağevleri\'nde 23:00 yok, İstasyon\'da hafta içi kalabalık, Bulvar\'da güven 1,5 kat', () => {
    let s = relocate(veteran(), true);
    expect(tasinma.demandMul(s, 1)).toBeGreaterThan(tasinma.demandMul(s, 6));
    s.chapter = 3;
    s = relocate(s, true);
    expect(s.district).toBe('bag');
    expect(pitch.openHours(s)).not.toContain(23);
    expect(s.pitch.slots.map((x) => x.hour)).not.toContain(23);
    s.chapter = 3;
    s = relocate(s, true);
    expect(s.district).toBe('bulvar');
    s.trust = 50;
    adjTrust(s, 2);
    expect(s.trust).toBe(53);
    adjTrust(s, -4);
    expect(s.trust).toBe(47);
  });

  it('yeni semtte kulüp aynı adla kurulursa arma gelir, rakipler daha güçlü', () => {
    const n = relocate(veteran(), true);
    n.day = 30;
    n.cash = 500000;
    n.trust = 60;
    kulup.foundClub(n, 'Yıldızspor', '#e8473c');
    expect(n.club!.kit).toMatchObject({ symbol: 'yildiz', crest: 'yuvarlak' });
    const avg = (g: GameState) => { const r = g.club!.table.filter((t) => !t.me); return r.reduce((a, t) => a + t.power, 0) / r.length; };
    const c = newGame(5, 'normal');
    c.day = 30; c.cash = 500000; c.trust = 60;
    kulup.foundClub(c, 'Başkaspor', '#e8473c');
    expect(c.club!.kit).toBeUndefined();
    expect(avg(n) - avg(c)).toBeGreaterThan(0);
  });

  it('yeni semtte oyun akar (bot 20 gün oynar)', () => {
    const n = relocate(veteran(), true);
    const end = playFrom(n, 'usta', newTracker(), 400, 1);
    expect(end.day).toBeGreaterThan(5);
    expect(Number.isFinite(end.cash)).toBe(true);
    expect(end.district).toBe('istasyon');
  });

  it('eski kayıtlar: semt alanı yok, Eski Çarşı sayılır', () => {
    const FIX: Record<string, GameState> = JSON.parse(gunzipSync(readFileSync(new URL('./fixtures/eski-kayitlar.json.gz', import.meta.url))).toString());
    for (const raw of Object.values(FIX)) {
      const s = upgradeSave(structuredClone(raw));
      expect(tasinma.districtId(s)).toBe('carsi');
      expect(tasinma.refPrice(s)).toBe(2500);
      expect(() => tasinma.relocateLocked(s)).not.toThrow();
    }
  });
});
