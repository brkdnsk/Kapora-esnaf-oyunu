import { describe, expect, it } from 'vitest';
import { newGame } from '../engine';
import { ozetMetni } from './testOzeti';

describe('test özeti', () => {
  it('oyunun durumunu ve oyuncunun görüşünü yazar, isim içermez', () => {
    const s = newGame(1, 'normal', 'Elif', [], false);
    s.sahaAdi = 'Gizli İsim';
    const t = ozetMetni(s, { sec: 600, oturum: 2, ff: 5, last: 0 }, ['Zor geldi'], ' kartlar uzun ');
    expect(t).toContain('1. gün');
    expect(t).toContain('Süre 10 dk · 2 oturum · Günü bitir 5 kez');
    expect(t).toContain('Görüş: Zor geldi');
    expect(t).toContain('Not: kartlar uzun');
    expect(t).not.toContain('Gizli İsim');
  });
});
