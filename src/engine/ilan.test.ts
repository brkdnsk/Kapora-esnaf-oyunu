import { describe, expect, it } from 'vitest';
import { withGallery } from './testkit';
import * as ilan from './systems/ilan';
import { carVisibleValue } from './systems/gallery';

describe('ilan sahnesi ipuçları', () => {
  it('ipuçları ilanın gerçek verisinden gelir, zar atmaz', () => {
    const s = withGallery(51);
    const o = s.gallery.offers[0];
    const rng = s.rng;
    expect(ilan.tips(s, o)).toEqual(ilan.tips(s, o));
    expect(s.rng).toBe(rng);
    expect(ilan.tips(s, o).length).toBeGreaterThan(0);
  });

  it('piyasa altı ilan kelepir, çok pahalı ilan pahalı sayılır', () => {
    const s = withGallery(52);
    const o = structuredClone(s.gallery.offers[0]);
    o.sellerType = 'sahibinden';
    o.ask = Math.round(carVisibleValue(o.vehicle) * 0.85);
    expect(ilan.firsat(o).stars).toBe(3);
    expect(ilan.tips(s, o).some((t) => t.tone === 'good' && t.text.includes('altında'))).toBe(true);
    o.ask = Math.round(carVisibleValue(o.vehicle) * 1.2);
    expect(ilan.firsat(o).stars).toBe(1);
  });

  it('acil satıcının pazarlık payı fırsat derecesine yansır', () => {
    const s = withGallery(53);
    const o = structuredClone(s.gallery.offers[0]);
    o.ask = Math.round(carVisibleValue(o.vehicle) * 1.0);
    o.sellerType = 'acil';
    expect(ilan.firsat(o).stars).toBe(3);
    o.sellerType = 'galerici';
    expect(ilan.firsat(o).stars).toBe(2);
  });
});
