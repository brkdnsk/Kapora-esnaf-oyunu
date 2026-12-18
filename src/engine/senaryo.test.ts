import { describe, expect, it } from 'vitest';
import { newGame } from './state';
import { DEFS } from './events';
import { SAHA_SENARYO } from './content/senaryo/saha';
import { MAHALLE_SENARYO } from './content/senaryo/mahalle';
import { GALERI_SENARYO } from './content/senaryo/galeri';
import { EKIP_SENARYO } from './content/senaryo/ekip';
import { AKSAM_SENARYO } from './content/senaryo/aksam';
import { build, canBuildSenet, kompleksLocked } from './systems/kompleks';
import { openNotes } from './systems/finance';

const ALL = [...SAHA_SENARYO, ...MAHALLE_SENARYO, ...GALERI_SENARYO, ...EKIP_SENARYO, ...AKSAM_SENARYO];

describe('yeni senaryolar', () => {
  it('en az 150 yeni kart, hepsi havuzda ve kimlikleri tekil', () => {
    expect(ALL.length).toBeGreaterThanOrEqual(150);
    expect(new Set(ALL.map((d) => d.id)).size).toBe(ALL.length);
    for (const d of ALL) expect(DEFS[d.id]).toBe(d);
  });

  it('her kartın her seçeneği çalışır, metinde yer tutucu kalmaz', () => {
    for (const d of ALL) {
      for (let i = 0; ; i++) {
        const s = newGame(7 + i);
        s.day = 12; s.cash = 100000;
        const ctx = d.random!.prepare!(s);
        expect(ctx, d.id).not.toBeNull();
        const text = d.title(ctx, s) + d.text(ctx, s);
        expect(text, d.id).not.toMatch(/\{[TKAS]\}/);
        const ch = d.choices(ctx, s);
        if (i >= ch.length) break;
        expect(ch[i].label, d.id).not.toMatch(/\{[TKAS]\}/);
        expect(ch[i].disabled, d.id).toBeFalsy();
        const cash = s.cash;
        ch[i].apply(s);
        expect(Number.isFinite(s.cash), d.id).toBe(true);
        expect(Math.abs(s.cash - cash), d.id).toBeLessThanOrEqual(15000);
      }
    }
  });

  it('seçenekte yazan tutar gerçekte düşen parayla aynı', () => {
    const bad: string[] = [];
    for (const d of ALL) {
      const s0 = newGame(3); s0.day = 12; s0.cash = 100000;
      const c = d.random!.prepare!(s0);
      d.choices(c, s0).forEach((ch, i) => {
        if (ch.hint?.includes('şansa bağlı')) return;
        const m = `${ch.label} ${ch.hint ?? ''}`.match(/\d{1,3}(?:\.\d{3})*[\s\u00a0]₺/g);
        if (!m) return;
        const s = newGame(3); s.day = 12; s.cash = 100000;
        d.choices(c, s)[i].apply(s);
        const lost = 100000 - s.cash;
        if (lost > 0 && !m.some((x) => x.replace(/\D/g, '') === String(lost))) bad.push(`${d.id}#${i} ${ch.label} → ${lost}`);
      });
    }
    expect(bad).toEqual([]);
  });

  it('para yetmeyen seçenek kilitli', () => {
    const d = DEFS.y_ev_tadilat;
    const s = newGame(3); s.cash = 1000;
    const ch = d.choices(d.random!.prepare!(s), s);
    expect(ch[0].disabled).toBeTruthy();
  });
});

describe('ikinci saha senetle', () => {
  it('%30 peşin, üç senet', () => {
    const s = newGame(4);
    s.day = 13; s.trust = 60; s.cash = 50000;
    expect(kompleksLocked(s)).toBeNull();
    expect(canBuildSenet(s)).toBeNull();
    build(s, true);
    expect(s.cash).toBe(5000);
    const n = openNotes(s, 'borc').filter((x) => x.counterparty === 'Müteahhit Kadir');
    expect(n.length).toBe(3);
    expect(s.pitch.kompleks?.building).toBeTruthy();
    expect(canBuildSenet(s)).not.toBeNull();
  });
});
