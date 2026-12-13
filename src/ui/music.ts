/**
 * Sakin arka plan müziği: dosyasız, WebAudio ile üretilen yumuşak akorlar (saz-pad hissi).
 * Ses efektlerinden ayrı düzeyi var; ilk dokunuşta başlar (tarayıcı kuralı).
 */
const KEY = 'esnaf-music';
let vol = (() => {
  try {
    const v = localStorage.getItem(KEY);
    return v === null ? 0 : Math.max(0, Math.min(1, Number(v)));
  } catch {
    return 0;
  }
})();
let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let timer: number | null = null;
let step = 0;

// Hicaz'a göz kırpan, ama dinlendirici bir döngü (Re merkezli)
const CHORDS = [
  [146.83, 220.0, 293.66],
  [130.81, 196.0, 261.63],
  [116.54, 174.61, 233.08],
  [130.81, 207.65, 261.63],
];
const MELODY = [587.33, 554.37, 466.16, 440.0, 466.16, 392.0, 440.0, 0];

export const getMusicVol = () => vol;

function pad(a: AudioContext, f: number, t: number, dur: number, v: number) {
  const o = a.createOscillator();
  const g = a.createGain();
  const lp = a.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 900;
  o.type = 'triangle';
  o.frequency.value = f;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(v, t + 1.2);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(lp).connect(g).connect(master!);
  o.start(t);
  o.stop(t + dur + 0.05);
}

function bar() {
  if (!ctx || !master) return;
  const t = ctx.currentTime + 0.05;
  const ch = CHORDS[Math.floor(step / 2) % CHORDS.length];
  if (step % 2 === 0) for (const f of ch) pad(ctx, f, t, 4.4, 0.05);
  const m = MELODY[step % MELODY.length];
  if (m) pad(ctx, m, t + 0.4, 1.8, 0.025);
  step++;
}

function start() {
  if (timer !== null || vol <= 0) return;
  try {
    ctx ??= new AudioContext();
    if (ctx.state === 'suspended') void ctx.resume();
    master ??= ctx.createGain();
    master.connect(ctx.destination);
    master.gain.value = vol;
    bar();
    timer = window.setInterval(bar, 2200);
  } catch {
    /* ses desteklenmiyor */
  }
}
function stop() {
  if (timer !== null) clearInterval(timer);
  timer = null;
}

export function setMusicVol(v: number) {
  vol = Math.max(0, Math.min(1, v));
  try {
    localStorage.setItem(KEY, String(vol));
  } catch {
    /* önemsiz */
  }
  if (master) master.gain.value = vol;
  if (vol > 0) start();
  else stop();
}

/** Uygulama açılışında çağrılır: ilk dokunuşta müzik başlar, sekme gizlenince durur */
export function initMusic() {
  const kick = () => { if (vol > 0) start(); };
  window.addEventListener('pointerdown', kick, { once: true });
  document.addEventListener('visibilitychange', () => (document.hidden ? stop() : vol > 0 && ctx && start()));
}
