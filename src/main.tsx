import '@fontsource/barlow/500.css';
import '@fontsource/barlow/600.css';
import '@fontsource/barlow/700.css';
import '@fontsource/barlow-condensed/700.css';
import '@fontsource/barlow-condensed/800.css';
import './ui/styles.css';
import './ui/tycoon.css';
import './ui/hub.css';
import './ui/oyun.css';
import { isNative, restoreBackup } from './ui/native';

async function start() {
  if (isNative) document.documentElement.classList.add('native');
  await restoreBackup();
  await import('./boot');
}
void start();
