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

const previewParam =
  typeof window !== 'undefined'
    ? new URLSearchParams(window.location.search).get('preview')
    : null;
const previewHash = typeof window !== 'undefined' ? window.location.hash : '';

const isL1Preview = previewParam === 'l1' || previewHash === '#l1-preview';
const isL25Preview = previewParam === 'l25' || previewHash === '#l25-preview';
const isL5Preview =
  previewParam === 'l5' ||
  previewParam === 'p2' ||
  previewHash === '#l5-preview' ||
  previewHash === '#p2-preview';
const isL22Preview = previewParam === 'l22' || previewHash === '#l22-preview';
const isHomePreview = previewParam === 'home' || previewHash === '#home-preview';

const LazyLevel1Preview = isL1Preview
  ? React.lazy(() =>
      import('./components/Level1FirstSparkPreview').then((mod) => {
        dismissSplashScreen({ minVisibleMs: 0 });
        return { default: mod.Level1FirstSparkPreview };
      })
    )
  : null;

const LazyLevel25Preview = isL25Preview
  ? React.lazy(() =>
      import('./components/Level25PowerConnectPreview').then((mod) => {
        dismissSplashScreen({ minVisibleMs: 0 });
        return { default: mod.Level25PowerConnectPreview };
      })
    )
  : null;

const LazyPriority2Preview =
  isL5Preview || isL22Preview
    ? React.lazy(() =>
        import('./components/TabletUiUxPreview').then((mod) => {
          dismissSplashScreen({ minVisibleMs: 0 });
          return {
            default: () => <mod.TabletUiUxPreview initialView={isL22Preview ? 'l22' : 'l5'} />
          };
        })
      )
    : null;

const LazyHomeBasePreview = isHomePreview
  ? React.lazy(() =>
      import('./components/HomeBasePreview').then((mod) => {
        dismissSplashScreen({ minVisibleMs: 0 });
        return { default: mod.HomeBasePreview };
      })
    )
  : null;

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    {LazyLevel1Preview ? (
      <Suspense fallback={null}>
        <LazyLevel1Preview />
      </Suspense>
    ) : LazyLevel25Preview ? (
      <Suspense fallback={null}>
        <LazyLevel25Preview />
      </Suspense>
    ) : LazyPriority2Preview ? (
      <Suspense fallback={null}>
        <LazyPriority2Preview />
      </Suspense>
    ) : LazyHomeBasePreview ? (
      <Suspense fallback={null}>
        <LazyHomeBasePreview />
      </Suspense>
    ) : (
      <App />
    )}
  </ErrorBoundary>
);
