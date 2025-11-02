/* eslint-disable import/first */
import React from 'react';
import { createRoot } from 'react-dom/client';
import { enableMapSet } from 'immer';
import '@fontsource/inter/variable.css';
import 'folds/dist/style.css';
import { configClass, varsClass } from 'folds';

enableMapSet();

import './index.css';

import { trimTrailingSlash } from './app/utils/common';
import App from './app/pages/App';

// import i18n (needs to be bundled ;))
import './app/i18n';

document.body.classList.add(configClass, varsClass);

// Register Service Worker
const registerServiceWorker = async () => {
  if (!('serviceWorker' in navigator)) {
    return;
  }

  const swUrl =
    import.meta.env.MODE === 'production'
      ? `${trimTrailingSlash(import.meta.env.BASE_URL)}/sw.js`
      : `/dev-sw.js?dev-sw`;

  try {
    const registration = await navigator.serviceWorker.register(swUrl);

    // Wait for the service worker to be ready
    await navigator.serviceWorker.ready;

    // If there's an active service worker, make sure it controls this page
    if (registration.active && !navigator.serviceWorker.controller) {
      // Reload to let the service worker take control
      window.location.reload();
      return;
    }

    navigator.serviceWorker.addEventListener('message', (event) => {
      if (event.data?.type === 'token' && event.data?.responseKey) {
        // Get the token for SW.
        const token = localStorage.getItem('cinny_access_token') ?? undefined;
        event.source!.postMessage({
          responseKey: event.data.responseKey,
          token,
        });
      }
    });
  } catch (error) {
    console.error('Service Worker registration failed:', error);
  }
};

const mountApp = () => {
  const rootContainer = document.getElementById('root');

  if (rootContainer === null) {
    console.error('Root container element not found!');
    return;
  }

  const root = createRoot(rootContainer);
  root.render(<App />);
};

// Register service worker first, then mount app
registerServiceWorker().then(() => {
  mountApp();
});
