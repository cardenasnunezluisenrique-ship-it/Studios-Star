import React, { useEffect, useState } from 'react';
import { Check, Copy, Download, Laptop, Smartphone, X } from 'lucide-react';
import { resolveStudioTheme } from '../data/presets';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { CustomStudioColors, StudioThemeId } from '../types/letter';

interface ApkInfo {
  available: boolean;
  fileName: string;
  packageId: string;
  version: string;
  compiledBinaryVersion?: string;
  sourceProjectVersion?: string;
  requiresAndroidSdkBuild?: boolean;
  sizeBytes: number | null;
  downloadUrl: string;
}

interface PWAInstallButtonProps {
  studioThemeId: StudioThemeId;
  customColors: CustomStudioColors;
  variant?: 'topbar' | 'inline';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  studioThemeId,
  customColors,
  variant = 'topbar',
}) => {
  const uiTheme = resolveStudioTheme(studioThemeId, customColors);
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [guideOpen, setGuideOpen] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [apkInfo, setApkInfo] = useState<ApkInfo | null>(null);

  useEffect(() => {
    if (!guideOpen || apkInfo) return;
    let cancelled = false;
    fetch('/api/apk-info')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: ApkInfo | null) => {
        if (!cancelled && data) setApkInfo(data);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [guideOpen, apkInfo]);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (!accepted) {
        return;
      }
      return;
    }
    setGuideOpen(true);
  };

  const handleCopyInstallUrl = async () => {
    try {
      const url = `${window.location.origin}${window.location.pathname}`;
      await navigator.clipboard.writeText(url);
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 2000);
    } catch {
      // Ignore clipboard failures
    }
  };

  const isInIframe = typeof window !== 'undefined' && window.self !== window.top;
  const formattedApkSize =
    apkInfo?.sizeBytes && apkInfo.sizeBytes > 0
      ? `${(apkInfo.sizeBytes / (1024 * 1024)).toFixed(1)} MB`
      : null;

  return (
    <>
      {variant === 'topbar' ? (
        <button
          type="button"
          onClick={handleClick}
          title={
            isInstallable
              ? 'Instalar Studios Star como app independiente'
              : 'Instalar app independiente o descargar APK de Studios Star'
          }
          style={{
            backgroundColor: isInstallable ? uiTheme.softControlBg : 'transparent',
            borderColor: isInstallable ? uiTheme.accent : uiTheme.border,
            color: isInstallable ? uiTheme.accent : uiTheme.textPrimary,
          }}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-xl border transition-opacity hover:opacity-85 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          <span className="hidden lg:inline">Instalar</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={handleClick}
          style={{ color: uiTheme.textMuted }}
          className="inline-flex items-center gap-1.5 hover:underline cursor-pointer whitespace-nowrap"
        >
          <Download className="w-3.5 h-3.5" style={{ color: uiTheme.accent }} />
          <span>Instalar app (PC / Android)</span>
        </button>
      )}

      {guideOpen && (
        <div
          onClick={() => setGuideOpen(false)}
          className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Instalar Studios Star"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              backgroundColor: uiTheme.panelBg,
              borderColor: uiTheme.border,
              color: uiTheme.textPrimary,
            }}
            className="w-full max-w-md rounded-2xl border p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto studio-scroll"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <img
                  src="/pwa-192x192.png"
                  alt="Studios Star"
                  className="h-10 w-10 rounded-full object-cover ring-1 ring-black/10 shrink-0"
                />
                <div>
                  <h2 className="font-editorial text-xl font-semibold leading-tight">
                    Instalar Studios Star
                  </h2>
                  <p className="text-xs mt-0.5" style={{ color: uiTheme.textMuted }}>
                    App independiente sin barra de navegador (PC, Android o iPhone)
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setGuideOpen(false)}
                aria-label="Cerrar guía de instalación"
                style={{ color: uiTheme.textMuted }}
                className="p-1.5 rounded-lg hover:opacity-75 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isInIframe && (
              <div
                style={{
                  backgroundColor: uiTheme.softControlBg,
                  borderColor: uiTheme.border,
                }}
                className="rounded-xl border px-3.5 py-2.5 text-xs leading-relaxed"
              >
                Para usarla como app independiente en Android sin barra de navegador ni redirecciones, instala desde Chrome («Instalar aplicación») o compila el proyecto APK v5.5 incluido.
              </div>
            )}

            <div className="space-y-3 text-xs leading-relaxed">
              {!isIOS && (
                <div
                  style={{ backgroundColor: uiTheme.cardBg, borderColor: uiTheme.accent }}
                  className="rounded-xl border p-3.5 space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-semibold flex items-center gap-1.5">
                      <Smartphone className="w-4 h-4" style={{ color: uiTheme.accent }} />
                      <span>Archivo APK para Android</span>
                    </p>
                    {formattedApkSize && (
                      <span className="font-mono-tabular text-[11px]" style={{ color: uiTheme.textMuted }}>
                        v{apkInfo?.compiledBinaryVersion || apkInfo?.version} · {formattedApkSize}
                      </span>
                    )}
                  </div>
                  <p style={{ color: uiTheme.textMuted }}>
                    {apkInfo?.requiresAndroidSdkBuild
                      ? `El código fuente del APK v${apkInfo.sourceProjectVersion || '5.5.0'} ya integra permisos de notificaciones, cámara y almacenamiento sin barra de navegador (appassets). El binario descargable actual es v${apkInfo.compiledBinaryVersion || '3.0.15'}; recompila con Android SDK (` +
                        '`node scripts/build-apk.mjs`' +
                        `) para generar el .apk v5.5 firmado.`
                      : 'Descarga e instala StudiosStar.apk en Android (7.0+) con arranque directo e independiente.'}
                  </p>
                  <a
                    href="/downloads/StudiosStar.apk"
                    download="StudiosStar.apk"
                    style={{ backgroundColor: uiTheme.accent }}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold text-white hover:opacity-90"
                  >
                    <Download className="w-4 h-4" />
                    <span>Descargar StudiosStar.apk</span>
                  </a>
                </div>
              )}

              {isIOS ? (
                <div
                  style={{ backgroundColor: uiTheme.cardBg, borderColor: uiTheme.border }}
                  className="rounded-xl border p-3.5 space-y-1.5"
                >
                  <p className="font-semibold flex items-center gap-1.5">
                    <Smartphone className="w-4 h-4" style={{ color: uiTheme.accent }} />
                    <span>En iPhone / iPad (Safari)</span>
                  </p>
                  <p style={{ color: uiTheme.textMuted }}>
                    1. Toca el botón <strong>Compartir</strong> en la barra inferior de Safari.
                    <br />
                    2. Baja y elige <strong>Agregar a pantalla de inicio</strong>.
                  </p>
                </div>
              ) : (
                <>
                  <div
                    style={{ backgroundColor: uiTheme.cardBg, borderColor: uiTheme.border }}
                    className="rounded-xl border p-3.5 space-y-1.5"
                  >
                    <p className="font-semibold flex items-center gap-1.5">
                      <Laptop className="w-4 h-4" style={{ color: uiTheme.accent }} />
                      <span>En PC (Windows / Mac con Chrome o Edge)</span>
                    </p>
                    <p style={{ color: uiTheme.textMuted }}>
                      Haz clic en el ícono de <strong>Instalar</strong> a la derecha de la barra de direcciones (o en el menú <strong>⋮ → Guardar y compartir → Instalar Studios Star</strong>).
                    </p>
                  </div>

                  <div
                    style={{ backgroundColor: uiTheme.cardBg, borderColor: uiTheme.border }}
                    className="rounded-xl border p-3.5 space-y-1.5"
                  >
                    <p className="font-semibold flex items-center gap-1.5">
                      <Smartphone className="w-4 h-4" style={{ color: uiTheme.accent }} />
                      <span>Opción rápida desde Chrome en Android</span>
                    </p>
                    <p style={{ color: uiTheme.textMuted }}>
                      Abre el enlace en Chrome, toca el menú <strong>⋮</strong> arriba a la derecha y selecciona <strong>Instalar aplicación</strong>.
                    </p>
                  </div>
                </>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <button
                type="button"
                onClick={handleCopyInstallUrl}
                style={{
                  backgroundColor: uiTheme.cardBg,
                  borderColor: uiTheme.border,
                  color: uiTheme.textPrimary,
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-medium hover:opacity-85 cursor-pointer"
              >
                {copiedUrl ? (
                  <>
                    <Check className="w-3.5 h-3.5" style={{ color: '#16a34a' }} />
                    <span>Enlace copiado</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copiar enlace</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => setGuideOpen(false)}
                style={{ backgroundColor: uiTheme.accent }}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer hover:opacity-90"
              >
                Entendido
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
