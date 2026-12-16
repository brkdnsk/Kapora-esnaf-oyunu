/** Oyunun web deposundaki bütün anahtarlarını tek metne toplar ve geri açar */
const PREFIX = 'esnaf-';
/** Depo yerinde mi: yoksa sistem silmiş ya da uygulama yeni kurulmuş demektir */
export const MARK = 'esnaf-yerinde';

type Depo = Pick<Storage, 'length' | 'key' | 'getItem' | 'setItem'>;

export function packSaves(d: Depo): string {
  const out: Record<string, string> = {};
  for (let i = 0; i < d.length; i++) {
    const k = d.key(i);
    if (k?.startsWith(PREFIX) && k !== MARK) out[k] = d.getItem(k) ?? '';
  }
  return JSON.stringify(Object.fromEntries(Object.entries(out).sort(([a], [b]) => (a < b ? -1 : 1))));
}

/** Depo duruyorsa dokunmaz: oyuncunun bilerek sildiği kayıt geri gelmesin */
export function unpackSaves(d: Depo, blob: string | null): boolean {
  if (d.getItem(MARK)) return false;
  let done = false;
  if (blob) {
    for (const [k, v] of Object.entries(JSON.parse(blob) as Record<string, string>)) {
      if (k.startsWith(PREFIX) && d.getItem(k) === null) { d.setItem(k, v); done = true; }
    }
  }
  d.setItem(MARK, '1');
  return done;
}
