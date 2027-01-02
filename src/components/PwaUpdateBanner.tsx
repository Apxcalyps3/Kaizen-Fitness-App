import React, { useEffect, useRef, useState } from 'react';
import { RefreshCw, X } from 'lucide-react';
import { registerSW } from 'virtual:pwa-register';
import { applyPendingSwUpdate, isNativeApp } from '../utils/pwa';

export const PwaUpdateBanner: React.FC = () => {
  const [needRefresh, setNeedRefresh] = useState(false);
  const [updating, setUpdating] = useState(false);
  const updateSwRef = useRef<((reloadPage?: boolean) => Promise<void>) | null>(
    null
  );
  const registrationRef = useRef<ServiceWorkerRegistration | null>(null);
  const cleanupRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    // Never register a service worker inside the native Capacitor WebView.
    if (isNativeApp()) return;
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
      return;
    }

    const updateSW = registerSW({
      immediate: true,
      onNeedRefresh() {
        setNeedRefresh(true);
      },
      onRegisteredSW(_swUrl: string, registration?: ServiceWorkerRegistration) {
        if (registration) {
          registrationRef.current = registration;
        }
      },
      onRegisterError(error: unknown) {
        console.warn('[PWA] Service worker registration failed:', error);
      },
    });
    updateSwRef.current = updateSW;

    return () => {
      cleanupRef.current?.();
      cleanupRef.current = null;
    };
  }, []);

  if (!needRefresh || isNativeApp()) return null;

  const handleRefresh = () => {
    if (updating) return;
    setUpdating(true);
    void applyPendingSwUpdate({
      updateSW: updateSwRef.current,
      registration: registrationRef.current,
    }).then((cleanup) => {
      cleanupRef.current = cleanup;
    });
  };

  return (
    <aside
      role="status"
      aria-live="polite"
      aria-label="App update available"
      className="fixed left-1/2 -translate-x-1/2 top-[max(0.75rem,env(safe-area-inset-top))] z-50 w-[calc(100%-1.5rem)] max-w-md rounded-2xl bg-emerald-950/95 dark:bg-kaizen-surface/95 backdrop-blur-xl border border-emerald-400/40 shadow-xl px-3.5 py-2.5 flex items-center justify-between gap-2.5 text-white"
    >
      <div className="min-w-0 flex-1">
        <div className="text-xs font-bold leading-tight">Update available</div>
        <div className="text-[11px] text-emerald-200/85 dark:text-slate-300 leading-tight mt-0.5">
          Refresh when ready to get the latest version.
        </div>
      </div>
      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={handleRefresh}
          disabled={updating}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-500 hover:bg-emerald-400 disabled:opacity-60 text-emerald-950 text-[11px] font-extrabold min-h-[34px] transition-colors"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${updating ? 'animate-spin' : ''}`} />
          {updating ? 'Updating…' : 'Refresh'}
        </button>
        <button
          type="button"
          aria-label="Dismiss update notification"
          onClick={() => setNeedRefresh(false)}
          className="h-8 w-8 rounded-full flex items-center justify-center text-emerald-200 hover:bg-white/10"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </aside>
  );
};
