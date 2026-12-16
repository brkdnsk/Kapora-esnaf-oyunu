/** Oyunun kendisi. Kayıt yedeği kontrol edildikten sonra main.tsx yükler. */
import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './ui/App';
import { ErrorShield } from './ui/ErrorShield';
import { initPWA } from './ui/pwa';
import { applyTheme } from './ui/theme';
import { applyLite, watchFps } from './ui/perf';
import { initMusic } from './ui/music';
import { initNative } from './ui/native';

applyTheme();
applyLite();
watchFps();
initMusic();
initPWA();

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ErrorShield>
      <App />
    </ErrorShield>
  </React.StrictMode>,
);

initNative();
