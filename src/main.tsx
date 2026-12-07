import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './ui/App';
import '@fontsource-variable/inter';
import './ui/styles.css';
import { initPWA } from './ui/pwa';

initPWA();

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
