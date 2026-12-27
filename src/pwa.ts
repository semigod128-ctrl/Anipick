declare global {
  interface Window {
    AniPickPWA?: {
      applyUpdate: () => Promise<void>;
      checkForUpdate: () => Promise<boolean>;
      clearRuntimeCaches: () => Promise<number>;
      getCacheSummary: () => Promise<{ cacheCount: number; itemCount: number }>;
    };
  }
}

function emitDiagnostic(level: 'info' | 'warn', message: string): void {
  window.dispatchEvent(
    new CustomEvent('anipick:diagnostic', {
      detail: { level, source: 'pwa', message },
    })
  );
}

if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  let activeRegistration: ServiceWorkerRegistration | undefined;

  const registerServiceWorker = async () => {
    try {
      const registration = await navigator.serviceWorker.register('/sw.js', {
        scope: '/',
      });
      activeRegistration = registration;
      emitDiagnostic('info', 'Service worker registered at /sw.js');

      if (registration.waiting) {
        window.dispatchEvent(new CustomEvent('anipick:pwa-update'));
      }

      registration.addEventListener('updatefound', () => {
        const installing = registration.installing;
        if (!installing) return;
        installing.addEventListener('statechange', () => {
          if (installing.state === 'installed') {
            if (navigator.serviceWorker.controller) {
              window.dispatchEvent(new CustomEvent('anipick:pwa-update'));
              emitDiagnostic('info', 'A new version of AniPick is ready to load');
            } else {
              emitDiagnostic('info', 'App shell cached for offline use');
            }
          }
        });
      });
    } catch (error) {
      emitDiagnostic(
        'warn',
        'Service worker registration skipped: ' +
          (error instanceof Error ? error.message : String(error))
      );
    }
  };

  if (document.readyState === 'complete') {
    void registerServiceWorker();
  } else {
    window.addEventListener('load', () => void registerServiceWorker(), { once: true });
  }

  let refreshing = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (refreshing) return;
    refreshing = true;
    emitDiagnostic('info', 'Updated service worker activated');
  });

  window.AniPickPWA = {
    async applyUpdate() {
      const reg = activeRegistration || (await navigator.serviceWorker.getRegistration('/'));
      if (reg?.waiting) {
        reg.waiting.postMessage({ type: 'SKIP_WAITING' });
      }
      window.location.reload();
    },
    async checkForUpdate() {
      const reg = activeRegistration || (await navigator.serviceWorker.getRegistration('/'));
      if (!reg) return false;
      activeRegistration = reg;
      await reg.update();
      return Boolean(reg.waiting);
    },
    async clearRuntimeCaches() {
      if (!('caches' in window)) return 0;
      const names = await caches.keys();
      const target = names.filter(
        (n) =>
          n === 'anime-artwork-cache' ||
          n === 'jikan-api-cache' ||
          n === 'google-fonts-cache' ||
          n === 'gstatic-fonts-cache'
      );
      await Promise.all(target.map((n) => caches.delete(n)));
      return target.length;
    },
    async getCacheSummary() {
      if (!('caches' in window)) return { cacheCount: 0, itemCount: 0 };
      const names = await caches.keys();
      let itemCount = 0;
      for (const name of names) {
        const cache = await caches.open(name);
        const keys = await cache.keys();
        itemCount += keys.length;
      }
      return { cacheCount: names.length, itemCount };
    },
  };
}

export {};
