import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './ui/App';
import { ErrorShield } from './ui/ErrorShield';
import '@fontsource/barlow/500.css';
import '@fontsource/barlow/600.css';
import '@fontsource/barlow/700.css';
import '@fontsource/barlow-condensed/700.css';
import '@fontsource/barlow-condensed/800.css';
import './ui/styles.css';
import './ui/tycoon.css';
import './ui/hub.css';
import './ui/oyun.css';
import { initPWA } from './ui/pwa';
import { applyTheme } from './ui/theme';
import { applyLite, watchFps } from './ui/perf';
import { initMusic } from './ui/music';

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
