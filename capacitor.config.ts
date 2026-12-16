import type { CapacitorConfig } from '@capacitor/cli';

/** iPhone (sonra Android) paketi. Oyunun kendisi dist/ içinden, tamamen çevrimdışı çalışır. */
const config: CapacitorConfig = {
  appId: 'com.brkdnsk.esnaf',
  appName: 'Esnaf',
  webDir: 'dist',
  backgroundColor: '#0d130f',
  ios: { contentInset: 'never', scrollEnabled: false },
  plugins: {
    // ilk kare çizilince native.ts erken kapatır; süre yalnızca emniyet
    SplashScreen: { launchAutoHide: true, launchShowDuration: 4000, launchFadeOutDuration: 250, backgroundColor: '#0d130f', showSpinner: false },
    Keyboard: { resize: 'native' },
  },
};

export default config;
