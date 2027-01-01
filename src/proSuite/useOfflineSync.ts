import { useCallback, useEffect, useState } from 'react';

export type SwStatus = 'idle' | 'registering' | 'active' | 'unsupported' | 'error';

export function useOfflineSync() {
  const [browserOnline, setBrowserOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );
  const [simulatedOffline, setSimulatedOffline] = useState(false);
  const [swStatus, setSwStatus] = useState<SwStatus>('idle');
  const [cacheCount, setCacheCount] = useState<number>(0);

  const isOnline = browserOnline && !simulatedOffline;

  const inspectCaches = useCallback(async () => {
    if (!('caches' in window)) return;
    try {
      const keys = await caches.keys();
      let total = 0;
      for (const k of keys) {
        if (k.startsWith('hanout-pro-')) {
          const cache = await caches.open(k);
          const entries = await cache.keys();
          total += entries.length;
        }
      }
      setCacheCount(total);
    } catch {
      // Ignore cache inspection errors in restricted iframes
    }
  }, []);

  const refreshCache = useCallback(async () => {
    try {
      if ('serviceWorker' in navigator && navigator.serviceWorker.controller) {
        navigator.serviceWorker.controller.postMessage({ type: 'REFRESH_CACHE' });
      }
      await new Promise((r) => setTimeout(r, 400));
      await inspectCaches();
    } catch {
      // Ignore errors
    }
  }, [inspectCaches]);

  useEffect(() => {
    const onOnline = () => setBrowserOnline(true);
    const onOffline = () => setBrowserOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);

    if ('serviceWorker' in navigator) {
      setSwStatus('registering');
      navigator.serviceWorker
        .register('/sw.js', { scope: '/' })
        .then(() => {
          setSwStatus('active');
          setTimeout(() => void inspectCaches(), 800);
        })
        .catch(() => {
          setSwStatus('error');
        });
    } else {
      setSwStatus('unsupported');
    }

    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [inspectCaches]);

  return {
    isOnline,
    browserOnline,
    simulatedOffline,
    setSimulatedOffline,
    swStatus,
    cacheCount,
    refreshCache,
    inspectCaches,
  };
}
