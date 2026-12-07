import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './ui/App';
import { ErrorShield } from './ui/ErrorShield';
import '@fontsource-variable/inter';
import './ui/styles.css';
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
