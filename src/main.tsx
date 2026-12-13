import React, { Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import { ErrorBoundary } from './components/ErrorBoundary';
import { dismissSplashScreen, updateSplashProgress } from './game/splashScreen';
import './index.css';

updateSplashProgress(48);

if (typeof window !== 'undefined') {
  registerSW({ immediate: true });
}

const isL25Preview =
  typeof window !== 'undefined' &&
  (new URLSearchParams(window.location.search).get('preview') === 'l25' ||
    window.location.hash === '#l25-preview');

const LazyLevel25Preview = isL25Preview
  ? React.lazy(() =>
      import('./components/Level25PowerConnectPreview').then((mod) => {
        dismissSplashScreen({ minVisibleMs: 0 });
        return { default: mod.Level25PowerConnectPreview };
      })
    )
  : null;

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    {LazyLevel25Preview ? (
      <Suspense fallback={null}>
        <LazyLevel25Preview />
      </Suspense>
    ) : (
      <App />
    )}
  </ErrorBoundary>
);
