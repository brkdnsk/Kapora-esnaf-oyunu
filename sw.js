/* Esnaf çevrimdışı servis işçisi — build sırasında dosya listesiyle üretilir */
const CACHE = 'esnaf-9dccfbdd2a';
const PRECACHE = [
  "./",
  "./index.html",
  "./apple-touch-icon.png",
  "./gizlilik.html",
  "./icon-192.png",
  "./icon-512.png",
  "./icon-maskable-512.png",
  "./icon.svg",
  "./manifest.webmanifest",
  "./assets/barlow-condensed-latin-ext-700-normal-CwuXbfVR.woff2",
  "./assets/barlow-condensed-latin-700-normal-v1xN8_Wq.woff2",
  "./assets/barlow-latin-ext-500-normal-DOaysfXq.woff2",
  "./assets/barlow-latin-500-normal-BPAOfeC8.woff2",
  "./assets/barlow-latin-ext-600-normal-B8NK_A3D.woff2",
  "./assets/barlow-latin-600-normal-DILqtrty.woff2",
  "./assets/barlow-condensed-latin-ext-800-normal-DGNyg4u8.woff2",
  "./assets/barlow-latin-ext-700-normal-BLuWmldJ.woff2",
  "./assets/barlow-latin-700-normal-A9pxMQ4z.woff2",
  "./assets/barlow-condensed-latin-800-normal-BKzMuPgK.woff2",
  "./assets/logo-DzRR8AF-.svg",
  "./assets/index-DvAZ80pp.css",
  "./assets/index-Bp5zMEsP.js",
  "./assets/boot-BkEORQU5.js",
  "./assets/web-CwsSe8gK.js",
  "./assets/web-CffGSfYL.js",
  "./assets/web-BrhZ6WTZ.js",
  "./assets/web-Cq-2crKS.js",
  "./assets/web-DcTF_BZ0.js",
  "./assets/web-BV_42OYL.js"
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(PRECACHE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('esnaf-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  // sayfa: önce ağ (güncelleme gelsin), yoksa önbellekteki kabuk
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).catch(() => caches.match('./index.html').then((r) => r || caches.match('./'))));
    return;
  }
  // varlıklar: önce önbellek, yoksa ağdan alıp sakla
  e.respondWith(
    caches.match(req).then(
      (hit) =>
        hit ||
        fetch(req).then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(req, copy));
          }
          return res;
        }),
    ),
  );
});
