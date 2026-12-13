import type { GameState } from '../engine';

/** Kayıt kodu: oyunu başka cihaza taşımak ya da yedeklemek için. gzip + base64url, başında ESNAF1. */
const PREFIX = 'ESNAF1.';
const PLAIN = 'ESNAF0.';

const toB64 = (bytes: Uint8Array) => {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
const fromB64 = (str: string) => {
  const b = atob(str.replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(b, (c) => c.charCodeAt(0));
};

async function pipe(data: Uint8Array, stream: CompressionStream | DecompressionStream) {
  const out = new Blob([data]).stream().pipeThrough(stream);
  return new Uint8Array(await new Response(out).arrayBuffer());
}

export async function exportCode(s: GameState): Promise<string> {
  const json = new TextEncoder().encode(JSON.stringify(s));
  if (typeof CompressionStream === 'undefined') return PLAIN + toB64(json);
  return PREFIX + toB64(await pipe(json, new CompressionStream('gzip')));
}

export async function importCode(code: string): Promise<GameState> {
  const c = code.trim().replace(/\s+/g, '');
  let bytes: Uint8Array;
  if (c.startsWith(PREFIX)) {
    if (typeof DecompressionStream === 'undefined') throw new Error('Bu tarayıcı sıkıştırılmış kodu açamıyor');
    bytes = await pipe(fromB64(c.slice(PREFIX.length)), new DecompressionStream('gzip'));
  } else if (c.startsWith(PLAIN)) bytes = fromB64(c.slice(PLAIN.length));
  else throw new Error('Bu bir Esnaf kayıt kodu değil');
  const s = JSON.parse(new TextDecoder().decode(bytes)) as GameState;
  if (s?.version !== 3 || typeof s.day !== 'number' || !s.pitch) throw new Error('Kayıt bozuk ya da eski sürüm');
  return s;
}
