/** Dosyasız, çevrimdışı ses efektleri (WebAudio ile sentez) */
let ctx: AudioContext | null = null;
let muted = (() => {
  try {
    return localStorage.getItem('esnaf-mute') === '1';
  } catch {
    return false;
  }
})();

let fxVol = (() => {
  try {
    const v = localStorage.getItem('esnaf-fxvol');
    return v === null ? 1 : Math.max(0, Math.min(1, Number(v)));
  } catch {
    return 1;
  }
})();
export const getFxVol = () => fxVol;
export function setFxVol(v: number) {
  fxVol = Math.max(0, Math.min(1, v));
  try {
    localStorage.setItem('esnaf-fxvol', String(fxVol));
  } catch {
    /* önemsiz */
  }
}

export const isMuted = () => muted;
export function setMuted(v: boolean) {
  muted = v;
  try {
    localStorage.setItem('esnaf-mute', v ? '1' : '0');
  } catch {
    /* önemsiz */
  }
}

function ac() {
  if (muted) return null;
  try {
    ctx ??= new AudioContext();
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

function tone(freq: number, start: number, dur: number, type: OscillatorType = 'sine', vol = 0.12, slide?: number) {
  const a = ac();
  if (!a || fxVol <= 0) return;
  vol *= fxVol;
  const t = a.currentTime + start;
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(a.destination);
  o.start(t);
  o.stop(t + dur + 0.02);
}

export const sfx = {
  /** kasaya para girdi */
  coin: () => { tone(1320, 0, 0.08, 'square', 0.05); tone(1760, 0.06, 0.14, 'square', 0.05); },
  /** para çıktı */
  spend: () => tone(300, 0, 0.12, 'triangle', 0.08, 180),
  /** yeni kart */
  card: () => { tone(660, 0, 0.09, 'sine', 0.09); tone(880, 0.08, 0.12, 'sine', 0.08); },
  /** tıklama */
  tap: () => tone(520, 0, 0.04, 'sine', 0.05),
  /** büyük başarı (araç satışı, gün kârı) */
  win: () => { [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.09, 0.28, 'triangle', 0.09)); },
  /** kriz / protesto */
  bad: () => { tone(220, 0, 0.35, 'sawtooth', 0.07, 110); tone(207, 0.18, 0.4, 'sawtooth', 0.06, 98); },
};

export const buzz = (ms: number | number[]) => {
  try {
    if (!muted) navigator.vibrate?.(ms);
  } catch {
    /* desteklenmiyor */
  }
};
