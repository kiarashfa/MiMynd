/// <reference lib="webworker" />
// The service worker: every file of the build is precached, so the app works offline. A new
// version waits until the page asks it to take over (see src/lib/pwa.ts), so it never replaces
// the running app in the middle of an exercise.

import { setCacheNameDetails } from '@vite-pwa/workbox-swkit/core';
import { cleanupOutdatedCaches, precacheAndRoute } from '@vite-pwa/workbox-swkit/precaching';

declare const self: ServiceWorkerGlobalScope & {
  __WB_MANIFEST: Array<string | { url: string; revision: string | null }>;
};

setCacheNameDetails({ prefix: 'mimynd', suffix: 'v1' });
cleanupOutdatedCaches();
precacheAndRoute(self.__WB_MANIFEST);

self.addEventListener('message', (event) => {
  if (event.data?.type === 'SKIP_WAITING') void self.skipWaiting();
});
