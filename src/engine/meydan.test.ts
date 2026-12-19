import { describe, expect, it } from 'vitest';
import { kulup, meydan, newGame, step } from './index';
import type { DuelTeam, GameState } from './types';

const LIVE = ['kulup_devre', 'kulup_penalti', 'kulup_olay', 'kulup_an', 'kulup_frikik'];
function withClub(seed = 9): GameState {
  const s = newGame(seed);
  s.day = 14; s.minute = 11 * 60; s.trust = 60; s.cash = 900_000; s.activeEvent = null; s.eventQueue = [];
  s.pitch.extras = { tribun: { level: 1, condition: 100 } };
  kulup.foundClub(s, 'Yıldız Gençlik', '#3f8fe8');
  // lig ve kupa günü olmayan bir gün
  while (kulup.isMatchDay(s) || kulup.isCupDay(s)) s.day++;
  return s;
}
const FRIEND: DuelTeam = { name: 'Çağlayan Güneşspor', color: '#e8473c', c2: '#f4f4f4', pattern: 'dikey', crest: 'yuvarlak', symbol: 'kartal', pow: 52, tier: 2, district: 1 };

/** Kodu çözüp verinin içine değer yazar ve sağlamayı yeniden hesaplar (elle oynanmış ama "geçerli" kod) */
function forge(code: string, edit: (f: string[]) => void) {
  const data = code.split('.')[1];
  const txt = new TextDecoder().decode(Uint8Array.from(atob(data.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)));
  const f = txt.split('~');
  edit(f);
  const nd = btoa(String.fromCharCode(...new TextEncoder().encode(f.join('~')))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return `${meydan.DUEL_PREFIX}.${nd}.${meydan.checksum(nd)}`;
}

describe('meydan okuma kodu', () => {
  it('üret ve çöz: ad (Türkçe harfler), renkler, arma, güç, lig, semt aynen döner', () => {
    const code = meydan.encodeDuel(FRIEND);
    expect(code).toMatch(/^ESN1\.[A-Za-z0-9_-]+\.[0-9A-Z]{7}$/);
    expect(code.length).toBeLessThan(110);
    const r = meydan.decodeDuel(code);
    expect(r).toEqual({ ok: true, team: FRIEND });
  });

  it('rövanş bilgisi taşır', () => {
    const t = { ...FRIEND, res: { gf: 3, ga: 2, opp: 'Ağaçlı İdman Yurdu' } };
    const r = meydan.decodeDuel(meydan.encodeDuel(t));
    expect(r.ok && r.team.res).toEqual({ gf: 3, ga: 2, opp: 'Ağaçlı İdman Yurdu' });
  });

  it('mesajın içinden, boşluk ve satır sonu karışmış haliyle de okunur', () => {
    const code = meydan.encodeDuel(FRIEND);
    const msg = `Hadi bakalım: ${code.slice(0, 20)}\n ${code.slice(20)} rövanşı bekliyorum`;
    expect(meydan.decodeDuel(msg).ok).toBe(true);
  });

  it('bozuk ya da elle değiştirilmiş kod reddedilir', () => {
    const code = meydan.encodeDuel(FRIEND);
    const [p, data, sum] = code.split('.');
    const flip = (str: string, i: number) => str.slice(0, i) + (str[i] === 'A' ? 'B' : 'A') + str.slice(i + 1);
    expect(meydan.decodeDuel(`${p}.${flip(data, 10)}.${sum}`)).toMatchObject({ ok: false, error: expect.stringMatching(/sağlama/) });
    expect(meydan.decodeDuel(`${p}.${data}.${flip(sum, 3)}`).ok).toBe(false);
    expect(meydan.decodeDuel(`${p}.${data.slice(0, -4)}.${sum}`).ok).toBe(false);
    expect(meydan.decodeDuel(code.slice(0, -1)).ok).toBe(false);
    expect(meydan.decodeDuel('merhaba').ok).toBe(false);
    expect(meydan.decodeDuel('').ok).toBe(false);
    // kayıt kodu meydan okuma kodu değildir
    expect(meydan.decodeDuel('ESNAF1.H4sIAAAAAAAA').ok).toBe(false);
  });

  it('sağlaması doğru ama değerleri uydurulmuş kod da reddedilir', () => {
    const code = meydan.encodeDuel(FRIEND);
    expect(meydan.decodeDuel(forge(code, (f) => { f[7] = '999'; }))).toMatchObject({ ok: false, error: expect.stringMatching(/Kadro gücü/) });
    expect(meydan.decodeDuel(forge(code, (f) => { f[7] = '5'; })).ok).toBe(false);
    expect(meydan.decodeDuel(forge(code, (f) => { f[8] = '9'; })).ok).toBe(false);
    expect(meydan.decodeDuel(forge(code, (f) => { f[2] = 'zzzzzz'; })).ok).toBe(false);
    expect(meydan.decodeDuel(forge(code, (f) => { f[4] = '42'; })).ok).toBe(false);
    expect(meydan.decodeDuel(forge(code, (f) => { f[1] = 'X'; })).ok).toBe(false);
    expect(meydan.decodeDuel(forge(code, (f) => { f[0] = '7'; })).ok).toBe(false);
    expect(meydan.decodeDuel(forge(code, (f) => { f.push('fazla'); })).ok).toBe(false);
    // forge'un kendisi doğru çalışıyor: değiştirmeden geçerli
    expect(meydan.decodeDuel(forge(code, () => {})).ok).toBe(true);
  });

  it('kulübün kodu kadro gücünü ve armasını taşır', () => {
    const s = withClub();
    s.club!.kit = { c2: '#f4f4f4', pattern: 'kusak', crest: 'eski', symbol: 'tac' };
    const code = meydan.myDuelCode(s)!;
    const r = meydan.decodeDuel(code);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.team).toMatchObject({ name: 'Yıldız Gençlik', color: '#3f8fe8', pattern: 'kusak', crest: 'eski', symbol: 'tac', tier: 1, district: 0 });
    expect(r.team.pow).toBe(Math.round(kulup.teamPower(s, s.club!)));
    expect(meydan.myDuelCode(newGame(1))).toBeNull();
  });
});

describe('dostluk maçı', () => {
  function play(s: GameState, code: string) {
    s = step(s, { type: 'CLUB_DUEL', code });
    for (let i = 0; i < 80 && LIVE.includes(s.activeEvent?.defId ?? ''); i++) s = step(s, { type: 'RESOLVE', choice: s.activeEvent!.defId === 'kulup_an' ? 1 : 0 });
    return s;
  }

  it('canlı maç motoruyla oynanır; puan, para, sakatlık ve ceza yok; rövanş kodu çıkar', () => {
    for (const seed of [3, 9, 21, 40]) {
      const s0 = withClub(seed);
      const c0 = structuredClone(s0.club!);
      const s = play(s0, meydan.encodeDuel(FRIEND));
      const c = s.club!, L = c.live!;
      expect(L.duel?.team.name).toBe(FRIEND.name);
      expect(L.phase).toBe('bitti');
      expect(L.events.some((e) => e.kind === 'bitis')).toBe(true);
      // kasa, lig ve sezon aynı
      expect(s.cash).toBe(s0.cash);
      expect(c.table).toEqual(c0.table);
      expect(c.week).toBe(c0.week);
      expect(c.fixtures).toEqual(c0.fixtures);
      // kalıcı sakatlık ve ceza yok
      for (const p of c.players) {
        const p0 = c0.players.find((x) => x.id === p.id)!;
        expect(p.ban).toBe(p0.ban);
        expect(p.injured).toBe(p0.injured);
        expect(p.yellow).toBe(p0.yellow);
        expect(Math.abs(p.mood - p0.mood)).toBeLessThanOrEqual(3);
      }
      // en fazla küçük güven etkisi
      expect(s.trust - s0.trust).toBeGreaterThanOrEqual(0);
      expect(s.trust - s0.trust).toBeLessThanOrEqual(1);
      // rövanş kodu: bizim takım, bu maçın skoru
      const r = meydan.decodeDuel(L.duel!.rematch!);
      expect(r.ok && r.team.name).toBe('Yıldız Gençlik');
      expect(r.ok && r.team.res).toEqual({ gf: L.gf, ga: L.ga, opp: FRIEND.name });
      expect(meydan.duelText(c, L)).toContain(L.duel!.rematch!);
    }
  });

  it('günde bir maç; lig günü, gece ve kendi koduna karşı olmaz', () => {
    let s = withClub();
    expect(meydan.canDuel(s, FRIEND)).toBeNull();
    expect(meydan.canDuel(s, (meydan.decodeDuel(meydan.myDuelCode(s)!) as { team: DuelTeam }).team)).toMatch(/kendi/);
    s = play(s, meydan.encodeDuel(FRIEND));
    s = step(s, { type: 'CLUB_LIVE_SEEN' });
    expect(meydan.canDuel(s, FRIEND)).toMatch(/maç oynandı/);
    const before = s;
    expect(step(s, { type: 'CLUB_DUEL', code: meydan.encodeDuel(FRIEND) })).toBe(before);
    const n = withClub();
    n.minute = 20 * 60;
    expect(meydan.canDuel(n, FRIEND)).toMatch(/09:00/);
    // bozuk kodla maç başlamaz
    const b = withClub();
    expect(step(b, { type: 'CLUB_DUEL', code: 'ESN1.bozuk.0000000' })).toBe(b);
    expect(meydan.canDuel(newGame(2), FRIEND)).toMatch(/kulüp/);
  });

  it('rakibin gücü sonucu etkiler: güçsüz takımı daha sık yeneriz', () => {
    const score = (pow: number) => {
      let w = 0;
      for (let seed = 1; seed <= 24; seed++) {
        const s = play(withClub(seed), meydan.encodeDuel({ ...FRIEND, pow }));
        if (s.club!.live!.gf > s.club!.live!.ga) w++;
      }
      return w;
    };
    expect(score(20)).toBeGreaterThan(score(100));
  });
});
