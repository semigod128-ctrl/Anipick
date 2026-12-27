import { registerSW } from 'virtual:pwa-register';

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

if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  let activeRegistration: ServiceWorkerRegistration | undefined;

  const updateSW = registerSW({
    immediate: true,
    onNeedRefresh() {
      window.dispatchEvent(new CustomEvent('anipick:pwa-update'));
      window.dispatchEvent(
        new CustomEvent('anipick:diagnostic', {
          detail: {
            level: 'info',
            source: 'pwa',
            message: 'A new version of AniPick is ready to load',
          },
        })
      );
    },
    onOfflineReady() {
      window.dispatchEvent(
        new CustomEvent('anipick:diagnostic', {
          detail: {
            level: 'info',
            source: 'pwa',
            message: 'App shell cached for offline use',
          },
        })
      );
    },
    onRegisteredSW(_swUrl, registration) {
      activeRegistration = registration;
      if (registration) {
        window.dispatchEvent(
          new CustomEvent('anipick:diagnostic', {
            detail: {
              level: 'info',
              source: 'pwa',
              message: 'Service worker active for install and offline caching',
            },
          })
        );
      }
    },
    onRegisterError(error) {
      window.dispatchEvent(
        new CustomEvent('anipick:diagnostic', {
          detail: {
            level: 'warn',
            source: 'pwa',
            message:
              'Service worker registration skipped: ' +
              (error instanceof Error ? error.message : String(error)),
          },
        })
      );
    },
  });

  window.AniPickPWA = {
    async applyUpdate() {
      await updateSW(true);
    },
    async checkForUpdate() {
      if (!activeRegistration) {
        const reg = await navigator.serviceWorker.getRegistration();
        if (reg) activeRegistration = reg;
      }
      if (!activeRegistration) return false;
      await activeRegistration.update();
      return Boolean(activeRegistration.waiting);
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
