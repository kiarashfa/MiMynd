// Registers the service worker and reports when a new version is ready. The page decides when to
// switch (applyUpdate), so an update never interrupts a running exercise.

export const UPDATE_READY = 'mimynd:update-ready';

let registration: ServiceWorkerRegistration | undefined;

function announce(worker: ServiceWorker | null) {
  if (worker && navigator.serviceWorker.controller) window.dispatchEvent(new Event(UPDATE_READY));
}

export async function registerServiceWorker(): Promise<void> {
  if (!('serviceWorker' in navigator) || import.meta.env.DEV) return;
  const base = import.meta.env.BASE_URL.replace(/\/?$/, '/');
  registration = await navigator.serviceWorker.register(`${base}sw.js`, { scope: base });
  announce(registration.waiting);
  registration.addEventListener('updatefound', () => {
    const next = registration?.installing;
    next?.addEventListener('statechange', () => {
      if (next.state === 'installed') announce(next);
    });
  });
}

export function updateWaiting(): boolean {
  return Boolean(registration?.waiting);
}

/** Switches to the waiting version and reloads once it has taken over. */
export function applyUpdate(): void {
  const waiting = registration?.waiting;
  if (!waiting) return;
  navigator.serviceWorker.addEventListener('controllerchange', () => window.location.reload(), {
    once: true,
  });
  waiting.postMessage({ type: 'SKIP_WAITING' });
}
