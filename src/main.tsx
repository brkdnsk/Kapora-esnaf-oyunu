import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './ui/App';
import { ErrorShield } from './ui/ErrorShield';
import '@fontsource/lilita-one/400.css';
import '@fontsource/baloo-2/600.css';
import '@fontsource/baloo-2/700.css';
import '@fontsource/baloo-2/800.css';
import '@fontsource/nunito/600.css';
import '@fontsource/nunito/700.css';
import '@fontsource/nunito/800.css';
import './ui/styles.css';
import './ui/tycoon.css';
import { initPWA } from './ui/pwa';
import { applyTheme } from './ui/theme';

applyTheme();
initPWA();

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ErrorShield>
      <App />
    </ErrorShield>
  </React.StrictMode>,
);
