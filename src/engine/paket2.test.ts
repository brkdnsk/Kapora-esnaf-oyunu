import { describe, expect, it } from 'vitest';
import { kontrat, step, sube, weekday } from './index';
import { quiet, withGallery } from './testkit';
import type { Contract, GameState, Vehicle } from './types';

function withBranch(seed: number): GameState {
  const s = quiet(withGallery(seed));
  s.season = 2;
  s.cash = 500000;
  s.activeEvent = null;
  s.eventQueue = [];
  sube.openBranch(s, 'sahil', 'usta');
  return s;
}

describe('şube sözleşmeleri', () => {
  it('kiraya verilen şube her gün sabit kira öder (gecikirse ertesi gün toplu), saha daha hızlı yıpranır', () => {
    const s = withBranch(5);
    const b = s.branches![0];
    let t = step(s, { type: 'BRANCH_DEAL', id: b.id, deal: 'kira' });
    expect(t.branches![0].deal).toBe('kira');
    const lease = sube.leaseOf('sahil', 1);
    let got = 0;
    const kira: GameState = structuredClone(t);
    const maas: GameState = structuredClone(s);
    for (let d = 0; d < 10; d++) {
      sube.branchesDailyClose(kira);
      sube.branchesDailyClose(maas);
      got += kira.branches![0].lastNet;
    }
    expect(got + (kira.branches![0].leaseOwed ?? 0)).toBe(lease * 10);
    expect(kira.branches![0].condition).toBeLessThan(maas.branches![0].condition);
  });

  it('sözleşme haftada bir değişir', () => {
    const s = withBranch(6);
    const id = s.branches![0].id;
    const a = step(s, { type: 'BRANCH_DEAL', id, deal: 'yuzde' });
    expect(a.branches![0].deal).toBe('yuzde');
    const b = step(a, { type: 'BRANCH_DEAL', id, deal: 'kira' });
    expect(b).toBe(a);
    a.day += 7;
    expect(sube.canSetDeal(a, a.branches![0], 'kira')).toBeNull();
  });
});

describe('kurumsal anlaşmalar', () => {
  it('panoya ara sıra teklif düşer; en çok iki canlı anlaşma olur', () => {
    const s = quiet(withGallery(7));
    let seen = 0;
    for (let d = 0; d < 40; d++) {
      s.day = 5 + d;
      kontrat.kontratMorning(s);
      if (kontrat.offers(s).length) seen++;
      expect(kontrat.contracts(s).length).toBeLessThanOrEqual(2);
    }
    expect(seen).toBeGreaterThan(3);
  });

  it('akşam kontratı her hafta o saate yazılır, 4 haftada biter', () => {
    const s = quiet(withGallery(8));
    s.pitch.teams.forEach((t) => (t.regular = false));
    const wd = (weekday(s.day) + 1) % 7 > 4 ? 0 : (weekday(s.day) + 1) % 7;
    const c: Contract = { id: 'k1', kind: 'saat', firm: 'Test AŞ', status: 'teklif', offerUntil: s.day + 1, wd, hour: 21, price: 2400, weeksLeft: 4 };
    s.contracts = [c];
    kontrat.accept(s, c);
    let played = 0;
    for (let d = 1; d <= 35; d++) {
      s.day += 1;
      s.pitch.slots = s.pitch.slots.map((x) => ({ ...x, status: 'bos', teamName: '' }));
      kontrat.kontratSlots(s);
      if (s.pitch.slots.some((x) => x.teamName === 'Test AŞ')) played++;
    }
    expect(played).toBe(4);
    expect(kontrat.contracts(s).length).toBe(0);
  });

  it('filo siparişi: uygun araç teslim edilince ödenir, tamamlanınca prim gelir; bozarsan ceza', () => {
    const s = quiet(withGallery(9));
    const v: Vehicle = s.gallery.vehicles[0];
    v.status = 'stokta'; v.consign = null; v.revealed = []; v.hidden = [];
    const c: Contract = { id: 'k2', kind: 'filo', firm: 'Kargo', status: 'aktif', offerUntil: s.day, segment: v.segment, need: 1, got: 0, untilDay: s.day + 7, bonus: 15000 };
    s.contracts = [c];
    const cash = s.cash;
    expect(kontrat.canDeliver(s, c, v)).toBeNull();
    const price = kontrat.deliverPrice(v);
    kontrat.deliver(s, c, v);
    expect(s.cash - cash).toBe(price + 15000);
    expect(v.status).toBe('satildi');
    const c2: Contract = { id: 'k3', kind: 'saat', firm: 'X', status: 'aktif', offerUntil: s.day, wd: 1, hour: 20, price: 2500, weeksLeft: 3 };
    s.contracts = [c2];
    const t0 = s.trust, m0 = s.cash;
    kontrat.cancel(s, c2);
    expect(m0 - s.cash).toBe(5000);
    expect(s.trust).toBeLessThan(t0);
  });
});

describe('ajanda', () => {
  it('özel günler seyrek ve önceden bilinir; derbi akşamı talep düşer, arifede alıcı artar', async () => {
    const { ajanda, pitch } = await import('./index');
    const s = quiet(withGallery(10));
    let n = 0;
    const kinds = new Set<string>();
    for (let d = 1; d <= 300; d++) { const k = ajanda.kindOn(s, d); if (k) { n++; kinds.add(k); } }
    expect(n).toBeGreaterThan(40);
    expect(n).toBeLessThan(110);
    expect(kinds.size).toBe(5);
    const derbi = Array.from({ length: 300 }, (_, i) => i + 4).find((d) => ajanda.kindOn(s, d) === 'derbi')!;
    const normal = Array.from({ length: 300 }, (_, i) => i + 4).find((d) => !ajanda.kindOn(s, d) && (d - derbi) % 7 === 0)!;
    s.day = normal; const a = pitch.demand(s, 21);
    s.day = derbi; const b = pitch.demand(s, 21);
    expect(b / a).toBeCloseTo(0.72, 2);
    expect(ajanda.upcoming(s, 1)[0].kind).toBe('derbi');
  });
});
