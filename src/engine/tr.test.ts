import { describe, expect, it } from 'vitest';
import { ek } from './tr';

describe('Türkçe ekler', () => {
  it('adlar', () => {
    expect(ek('Onur', 'e')).toBe("Onur'a");
    expect(ek('Recep Usta', 'e')).toBe("Recep Usta'ya");
    expect(ek('2014 Dizel Sedan', 'in')).toBe("2014 Dizel Sedan'ın");
    expect(ek('Elif', 'den')).toBe("Elif'ten");
    expect(ek('Esnafspor', 'e')).toBe("Esnafspor'a");
    expect(ek('Kemal', 'i')).toBe("Kemal'i");
    expect(ek('Gölcük', 'i')).toBe("Gölcük'ü");
  });
  it('sayı, saat ve para', () => {
    expect(ek(86, 'e')).toBe("86'ya");
    expect(ek(40, 'e')).toBe("40'a");
    expect(ek(3, 'e')).toBe("3'e");
    expect(ek('19:00', 'e')).toBe("19:00'a");
    expect(ek('20:00', 'i')).toBe("20:00'yi");
    expect(ek('4.200 ₺', 'e')).toBe("4.200 ₺'ya");
    expect(ek('12.000 ₺', 'den')).toBe("12.000 ₺'dan");
    expect(ek('8.000 ₺', 'lik')).toBe("8.000 ₺'lık");
  });
});
