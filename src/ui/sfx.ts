/** Dosyasız, çevrimdışı ses efektleri (WebAudio ile sentez) */
import { isNative, nativeBuzz } from './native';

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
    if (ctx.state !== 'running') void ctx.resume();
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

/** 2 saniyelik beyaz gürültü: file, top, tribün sesi bundan süzülür */
let noiseBuf: AudioBuffer | null = null;
function noise(a: AudioContext) {
  if (!noiseBuf) {
    noiseBuf = a.createBuffer(1, a.sampleRate * 2, a.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  return noiseBuf;
}

/** Süzülmüş gürültü patlaması: zarf [yükselme, toplam süre] */
function burst(type: BiquadFilterType, freq: number, start: number, rise: number, dur: number, vol: number, q = 1, sweepTo?: number) {
  const a = ac();
  if (!a || fxVol <= 0) return;
  const t = a.currentTime + start;
  const src = a.createBufferSource();
  src.buffer = noise(a);
  src.loop = true;
  const f = a.createBiquadFilter();
  f.type = type;
  f.frequency.setValueAtTime(freq, t);
  if (sweepTo) f.frequency.exponentialRampToValueAtTime(sweepTo, t + dur);
  f.Q.value = q;
  const g = a.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol * fxVol, t + rise);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(g).connect(a.destination);
  src.start(t, Math.random());
  src.stop(t + dur + 0.05);
}

/** Hakem düdüğü: titreşimli tiz ıslık */
function blow(start: number, dur: number) {
  const a = ac();
  if (!a || fxVol <= 0) return;
  const t = a.currentTime + start;
  const o = a.createOscillator();
  const lfo = a.createOscillator();
  const depth = a.createGain();
  const g = a.createGain();
  o.type = 'sine';
  o.frequency.value = 2750;
  lfo.frequency.value = 34;
  depth.gain.value = 140;
  lfo.connect(depth).connect(o.frequency);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.07 * fxVol, t + 0.02);
  g.gain.setValueAtTime(0.07 * fxVol, t + dur - 0.05);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(a.destination);
  o.start(t); lfo.start(t);
  o.stop(t + dur + 0.02); lfo.stop(t + dur + 0.02);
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
  /** Sayaç tıkı: gün sonu rakamı dolarken (i arttıkça incelir) */
  tick: (i = 0) => tone(700 + Math.min(i, 20) * 35, 0, 0.03, 'square', 0.025),
  /** Yazar kasa: çekmece + zil */
  kasa: () => { burst('bandpass', 900, 0, 0.005, 0.07, 0.06); tone(2093, 0.07, 0.35, 'triangle', 0.07); tone(2637, 0.1, 0.4, 'sine', 0.05); },
  /** Telefon dını: rezervasyon geldi */
  ding: () => { tone(988, 0, 0.18, 'sine', 0.05); tone(1319, 0.09, 0.22, 'sine', 0.04); },
  /** büyük başarı (araç satışı, gün kârı) */
  win: () => { [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.09, 0.28, 'triangle', 0.09)); },
  /** kriz / protesto */
  bad: () => { tone(220, 0, 0.35, 'sawtooth', 0.07, 110); tone(207, 0.18, 0.4, 'sawtooth', 0.06, 98); },
  /** düdük: 1 başlama, 2 devre arası, 3 maç sonu */
  whistle: (n: 1 | 2 | 3 = 1) => {
    if (n === 1) blow(0, 0.45);
    else if (n === 2) { blow(0, 0.22); blow(0.3, 0.5); }
    else { blow(0, 0.22); blow(0.3, 0.22); blow(0.6, 0.75); }
  },
  /** topa vuruş: boğuk tok ses */
  kick: () => { tone(160, 0, 0.13, 'sine', 0.22, 48); burst('highpass', 2500, 0, 0.004, 0.05, 0.05); },
  /** top fileyi buldu */
  net: () => burst('bandpass', 1100, 0, 0.01, 0.38, 0.11, 0.8, 500),
  /** tribün: gol sevinci (good) ya da "ıııh" (kaçan pozisyon) */
  crowd: (good = true) => {
    if (good) { burst('lowpass', 1500, 0.05, 0.25, 1.7, 0.16, 0.7); burst('bandpass', 620, 0.08, 0.3, 1.5, 0.1, 1.2); }
    else burst('bandpass', 480, 0, 0.12, 0.8, 0.08, 2.5, 300);
  },
};

/** Tribün uğultusu: canlı maç boyunca alttan gelen kalabalık sesi. Durdurucu döndürür. */
export function crowdLoop(): () => void {
  const a = ac();
  if (!a || fxVol <= 0) return () => {};
  const src = a.createBufferSource();
  src.buffer = noise(a);
  src.loop = true;
  const f = a.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.value = 520;
  f.Q.value = 0.6;
  const g = a.createGain();
  const lfo = a.createOscillator();
  const lfoG = a.createGain();
  lfo.frequency.value = 0.23;
  lfoG.gain.value = 0.008 * fxVol;
  lfo.connect(lfoG).connect(g.gain);
  g.gain.setValueAtTime(0.0001, a.currentTime);
  g.gain.linearRampToValueAtTime(0.022 * fxVol, a.currentTime + 1.2);
  src.connect(f).connect(g).connect(a.destination);
  src.start(); lfo.start();
  return () => {
    const t = a.currentTime;
    g.gain.cancelScheduledValues(t);
    g.gain.setValueAtTime(g.gain.value, t);
    g.gain.linearRampToValueAtTime(0, t + 0.6);
    src.stop(t + 0.7); lfo.stop(t + 0.7);
  };
}



export const buzz = (ms: number | number[]) => {
  try {
    if (muted) return;
    if (isNative) nativeBuzz(ms); else navigator.vibrate?.(ms);
  } catch {
    /* desteklenmiyor */
  }
};
