import React, { useEffect, useRef, useState } from 'react';
import { RefreshCw, Sparkles, X } from 'lucide-react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { resolveStudioTheme } from '../data/presets';
import { CustomStudioColors, StudioThemeId } from '../types/letter';

interface PWAUpdateToastProps {
  studioThemeId: StudioThemeId;
  customColors: CustomStudioColors;
  releaseVersion?: string;
}

const PWA_DISMISSED_KEY = 'epistolario_pwa_dismissed_v2';
const PWA_JUST_UPDATED_KEY = 'epistolario_pwa_just_updated_v2';
const PWA_APPLIED_VERSION_KEY = 'epistolario_pwa_applied_version_v2';
const PWA_RELOAD_GUARD_KEY = 'ss_pwa_reload_guard_v2';
const JUST_UPDATED_GRACE_MS = 10 * 60 * 1000;

function readDismissedVersion(): string | null {
  try {
    return localStorage.getItem(PWA_DISMISSED_KEY);
  } catch {
    return null;
  }
}

function readAppliedVersion(): string | null {
  try {
    return localStorage.getItem(PWA_APPLIED_VERSION_KEY);
  } catch {
    return null;
  }
}

function wasRecentlyUpdated(): boolean {
  try {
    const raw = localStorage.getItem(PWA_JUST_UPDATED_KEY);
    if (raw) {
      const ts = Number(raw);
      if (Number.isFinite(ts) && Date.now() - ts < JUST_UPDATED_GRACE_MS) {
        return true;
      }
    }
    const sessionRaw = sessionStorage.getItem(PWA_RELOAD_GUARD_KEY);
    if (sessionRaw) {
      const ts = Number(sessionRaw);
      if (Number.isFinite(ts) && Date.now() - ts < JUST_UPDATED_GRACE_MS) {
        return true;
      }
    }
    return false;
  } catch {
    return false;
  }
}

function isLocalBundledApkOrDev(): boolean {
  if (typeof window === 'undefined') return false;
  if (import.meta.env.DEV) return true;
  if (window.location.hostname === 'appassets.androidplatform.net') return true;
  if (typeof navigator !== 'undefined' && navigator.userAgent.includes('StudiosStarApp/')) {
    return true;
  }
  return false;
}

export const PWAUpdateToast: React.FC<PWAUpdateToastProps> = ({
  studioThemeId,
  customColors,
  releaseVersion,
}) => {
  const uiTheme = resolveStudioTheme(studioThemeId, customColors);
  const [updating, setUpdating] = useState(false);
  const regRef = useRef<ServiceWorkerRegistration | null>(null);
  const versionKey = releaseVersion?.trim() || 'v5.5';
  const disableSwPrompt = isLocalBundledApkOrDev();

  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    immediate: !disableSwPrompt,
    onRegisteredSW(_swUrl, registration) {
      if (registration) {
        regRef.current = registration;
      }
    },
  });

  // Clean up any leftover dev-sw.js or stale SW in dev mode or inside standalone bundled APK
  useEffect(() => {
    if (!disableSwPrompt || typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
      return;
    }
    void navigator.serviceWorker
      .getRegistrations()
      .then((regs) =>
        Promise.all(
          regs
            .filter((r) => {
              const scriptUrl = r.active?.scriptURL || r.waiting?.scriptURL || r.installing?.scriptURL || '';
              return import.meta.env.DEV || scriptUrl.includes('dev-sw') || window.location.hostname === 'appassets.androidplatform.net';
            })
            .map((r) => r.unregister())
        )
      )
      .catch(() => {});
  }, [disableSwPrompt]);

  useEffect(() => {
    if (disableSwPrompt) return;
    const intervalId = window.setInterval(() => {
      if (navigator.onLine && regRef.current) {
        void regRef.current.update().catch(() => {});
      }
    }, 30 * 60 * 1000);
    return () => window.clearInterval(intervalId);
  }, [disableSwPrompt]);

  useEffect(() => {
    if (!needRefresh) return;
    if (disableSwPrompt || wasRecentlyUpdated()) {
      setNeedRefresh(false);
      return;
    }
    if (readAppliedVersion() === versionKey || readDismissedVersion() === versionKey) {
      setNeedRefresh(false);
    }
  }, [needRefresh, disableSwPrompt, versionKey, setNeedRefresh]);

  if (disableSwPrompt || !needRefresh) return null;

  const handleDismiss = () => {
    try {
      localStorage.setItem(PWA_DISMISSED_KEY, versionKey);
    } catch {
      // Ignore storage failures
    }
    setNeedRefresh(false);
  };

  const handleApplyUpdate = async () => {
    if (updating) return;
    setUpdating(true);
    try {
      localStorage.setItem(PWA_JUST_UPDATED_KEY, String(Date.now()));
      localStorage.setItem(PWA_APPLIED_VERSION_KEY, versionKey);
      localStorage.removeItem(PWA_DISMISSED_KEY);
      sessionStorage.setItem(PWA_RELOAD_GUARD_KEY, String(Date.now()));
    } catch {
      // Ignore storage failures
    }

    let reloaded = false;
    const performCleanReload = () => {
      if (reloaded) return;
      reloaded = true;
      setNeedRefresh(false);
      window.location.reload();
    };

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.addEventListener('controllerchange', performCleanReload, {
        once: true,
      });
    }

    try {
      if (typeof caches !== 'undefined') {
        const keys = await caches.keys();
        await Promise.all(
          keys
            .filter((k) => !k.includes('google-fonts') && !k.includes('gstatic-fonts'))
            .map((k) => caches.delete(k))
        );
      }
      if (regRef.current?.waiting) {
        regRef.current.waiting.postMessage({ type: 'SKIP_WAITING' });
      }
      await updateServiceWorker(true);
      window.setTimeout(performCleanReload, 700);
    } catch {
      performCleanReload();
    } finally {
      setUpdating(false);
    }
  };

  return (
    <div
      role="status"
      aria-live="polite"
      style={{
        backgroundColor: uiTheme.panelBg,
        borderColor: uiTheme.accent,
        color: uiTheme.textPrimary,
      }}
      className="no-print fixed bottom-4 right-4 z-50 max-w-sm rounded-2xl border p-4 shadow-2xl space-y-3"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <Sparkles className="w-4 h-4 mt-0.5 shrink-0" style={{ color: uiTheme.accent }} />
          <div>
            <p className="text-xs font-semibold leading-snug">
              Nueva actualización de Studios Star lista
              {releaseVersion ? ` · ${releaseVersion}` : ''}
            </p>
            <p className="mt-0.5 text-[11px] leading-relaxed" style={{ color: uiTheme.textMuted }}>
              Pulsa «Actualizar ahora» para cargar las mejoras más recientes sin perder tus cartas.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleDismiss}
          aria-label="Cerrar aviso de actualización"
          style={{ color: uiTheme.textMuted }}
          className="p-1 rounded-lg hover:opacity-75 cursor-pointer shrink-0"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="flex items-center justify-end gap-2">
        <button
          type="button"
          onClick={handleDismiss}
          style={{ color: uiTheme.textMuted }}
          className="px-3 py-1.5 text-xs font-medium hover:underline cursor-pointer"
        >
          Más tarde
        </button>
        <button
          type="button"
          disabled={updating}
          onClick={handleApplyUpdate}
          style={{ backgroundColor: uiTheme.accent }}
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold text-white hover:opacity-90 cursor-pointer disabled:opacity-60"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${updating ? 'animate-spin' : ''}`} />
          <span>{updating ? 'Actualizando...' : 'Actualizar ahora'}</span>
        </button>
      </div>
    </div>
  );
};
