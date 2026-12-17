/* Esnaf çevrimdışı servis işçisi — build sırasında dosya listesiyle üretilir */
const CACHE = 'esnaf-4b0c3b0551';
const PRECACHE = [
  "./",
  "./index.html",
  "./apple-touch-icon.png",
  "./icon-192.png",
  "./icon-512.png",
  "./icon-maskable-512.png",
  "./icon.svg",
  "./manifest.webmanifest",
  "./assets/barlow-condensed-vietnamese-700-normal-DYeBwlKR.woff2",
  "./assets/barlow-condensed-vietnamese-800-normal-CpjukuLw.woff2",
  "./assets/barlow-condensed-latin-ext-700-normal-CwuXbfVR.woff2",
  "./assets/barlow-condensed-latin-700-normal-v1xN8_Wq.woff2",
  "./assets/barlow-latin-ext-600-normal-B8NK_A3D.woff2",
  "./assets/barlow-condensed-latin-800-normal-BKzMuPgK.woff2",
  "./assets/barlow-vietnamese-600-normal-DcjprdFV.woff2",
  "./assets/barlow-latin-600-normal-DILqtrty.woff2",
  "./assets/barlow-condensed-latin-ext-800-normal-DGNyg4u8.woff2",
  "./assets/barlow-latin-ext-500-normal-DOaysfXq.woff2",
  "./assets/barlow-vietnamese-500-normal-zTViEIzf.woff2",
  "./assets/barlow-latin-500-normal-BPAOfeC8.woff2",
  "./assets/barlow-latin-ext-700-normal-BLuWmldJ.woff2",
  "./assets/barlow-latin-700-normal-A9pxMQ4z.woff2",
  "./assets/barlow-vietnamese-700-normal-D6euyNzi.woff2",
  "./assets/barlow-condensed-vietnamese-800-normal-BZxKbt5V.woff",
  "./assets/barlow-condensed-vietnamese-700-normal-DhIzd8Tb.woff",
  "./assets/barlow-condensed-latin-ext-700-normal-BIHFfxf0.woff",
  "./assets/barlow-condensed-latin-700-normal-Dmwat-ge.woff",
  "./assets/barlow-vietnamese-600-normal-CA_GiK2e.woff",
  "./assets/barlow-latin-ext-600-normal-DMVRjfRT.woff",
  "./assets/barlow-condensed-latin-800-normal-e9GbPXiK.woff",
  "./assets/barlow-latin-600-normal-CNwfPWQD.woff",
  "./assets/barlow-condensed-latin-ext-800-normal-gY_0Gifi.woff",
  "./assets/barlow-vietnamese-500-normal-GNfB7rCE.woff",
  "./assets/barlow-latin-ext-500-normal-CJPcKP2Q.woff",
  "./assets/barlow-latin-500-normal-C1h8hMer.woff",
  "./assets/barlow-vietnamese-700-normal-4Jt4k04K.woff",
  "./assets/barlow-latin-700-normal-__SGTsZ1.woff",
  "./assets/barlow-latin-ext-700-normal-CctuGmmz.woff",
  "./assets/logo-DzRR8AF-.svg",
  "./assets/index-BdOBItSG.css",
  "./assets/index-BcB9xrk9.js",
  "./assets/boot-DCZgIzXp.js",
  "./assets/web-SivU1l4f.js",
  "./assets/web-k96k_3ma.js",
  "./assets/web-C1u9vyyd.js",
  "./assets/web-BFKBqEpl.js",
  "./assets/web-BqD83x1u.js",
  "./assets/web-CSF_UpKT.js"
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
