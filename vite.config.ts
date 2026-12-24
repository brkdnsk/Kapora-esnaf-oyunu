import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';

/** Türkçede kullanılmayan yazı tipleri (eski .woff, Vietnamca) hariç build çıktısındaki tüm dosyaları önbelleğe alan servis işçisini üretir (tam çevrimdışı) */
function offlineSW(): Plugin {
  return {
    name: 'esnaf-offline-sw',
    apply: 'build',
    generateBundle(_opts, bundle) {
      const publicFiles = readdirSync('public').filter((f) => !f.startsWith('.'));
      const files = ['./', './index.html', ...publicFiles.map((f) => `./${f}`), ...Object.keys(bundle).filter((f) => !/\.woff$|vietnamese/.test(f)).map((f) => `./${f}`)];
      const version = createHash('sha1').update(files.join('|')).digest('hex').slice(0, 10);
      const src = readFileSync('sw-template.js', 'utf8').replace('__VERSION__', version).replace('__FILES__', JSON.stringify([...new Set(files)], null, 2));
      this.emitFile({ type: 'asset', fileName: 'sw.js', source: src });
    },
  };
}

export default defineConfig({
  // göreli yollar: GitHub Pages gibi alt klasörlerde de çalışsın
  base: './',
  plugins: [react(), offlineSW()],
  server: { port: 5173, host: true },
});
