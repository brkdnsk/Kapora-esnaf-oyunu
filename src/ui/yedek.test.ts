import { describe, expect, it } from 'vitest';
import { packSaves, unpackSaves } from './yedek';

function depo(init: Record<string, string> = {}) {
  const m = new Map(Object.entries(init));
  return { get length() { return m.size; }, key: (i: number) => [...m.keys()][i] ?? null, getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
}

describe('kayıt yedeği', () => {
  it('web deposu silinince kaydı geri koyar', () => {
    const a = depo({ 'esnaf-save-v1': '{"day":9}', 'esnaf-theme': 'light', baska: 'x' });
    const b = depo();
    expect(unpackSaves(b, packSaves(a))).toBe(true);
    expect(b.getItem('esnaf-save-v1')).toBe('{"day":9}');
    expect(b.getItem('baska')).toBeNull();
  });
  it('oyuncunun sildiği kaydı geri getirmez', () => {
    const a = depo({ 'esnaf-save-v1': 'eski' });
    const b = depo();
    unpackSaves(b, null);
    expect(unpackSaves(b, packSaves(a))).toBe(false);
    expect(b.getItem('esnaf-save-v1')).toBeNull();
  });
  it('yeni kaydın üstüne eskisini yazmaz', () => {
    const b = depo({ 'esnaf-save-v1': 'yeni' });
    unpackSaves(b, JSON.stringify({ 'esnaf-save-v1': 'eski' }));
    expect(b.getItem('esnaf-save-v1')).toBe('yeni');
  });
  it('bozuk yedek işaret bırakmadan hata verir', () => {
    const b = depo();
    expect(() => unpackSaves(b, '{bozuk')).toThrow();
    expect(b.getItem('esnaf-yerinde')).toBeNull();
  });
});
