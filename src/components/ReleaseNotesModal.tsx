import React, { useEffect } from 'react';
import { Sparkles, X } from 'lucide-react';
import { resolveStudioTheme } from '../data/presets';
import { AppGlobalConfig, CustomStudioColors, StudioThemeId } from '../types/letter';

interface ReleaseNotesModalProps {
  isOpen: boolean;
  onClose: () => void;
  appConfig: AppGlobalConfig;
  studioThemeId: StudioThemeId;
  customColors: CustomStudioColors;
}

export const ReleaseNotesModal: React.FC<ReleaseNotesModalProps> = ({
  isOpen,
  onClose,
  appConfig,
  studioThemeId,
  customColors,
}) => {
  const uiTheme = resolveStudioTheme(studioThemeId, customColors);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const lines = appConfig.releaseNotes
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);

  const formattedDate = appConfig.updatedAt
    ? appConfig.updatedAt.toLocaleString('es-ES', {
        day: '2-digit',
        month: 'long',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : null;

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="release-notes-title"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          backgroundColor: uiTheme.panelBg,
          borderColor: uiTheme.border,
          color: uiTheme.textPrimary,
        }}
        className="w-full max-w-lg rounded-2xl border p-6 sm:p-7 shadow-xl space-y-5 max-h-[88vh] overflow-y-auto studio-scroll"
      >
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2 text-xs font-semibold" style={{ color: uiTheme.accent }}>
              <Sparkles className="w-3.5 h-3.5" />
              <span>Novedades de Studios Star</span>
              {appConfig.releaseVersion && (
                <span className="font-mono-tabular">· {appConfig.releaseVersion}</span>
              )}
            </div>
            <h2 id="release-notes-title" className="font-editorial text-2xl font-semibold leading-snug">
              {appConfig.bannerTitle || 'Actualización del estudio'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar novedades"
            style={{ color: uiTheme.textMuted }}
            className="rounded-lg p-1.5 hover:opacity-75 cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {appConfig.bannerMessage && (
          <p className="text-sm leading-relaxed" style={{ color: uiTheme.textMuted }}>
            {appConfig.bannerMessage}
          </p>
        )}

        <div
          style={{ backgroundColor: uiTheme.cardBg, borderColor: uiTheme.border }}
          className="rounded-xl border p-4 space-y-2.5"
        >
          <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: uiTheme.textMuted }}>
            Cambios incluidos
          </p>
          {lines.length > 0 ? (
            <ul className="space-y-2 text-xs leading-relaxed">
              {lines.map((line, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <span
                    aria-hidden="true"
                    style={{ backgroundColor: uiTheme.accent }}
                    className="mt-1.5 h-1.5 w-1.5 rounded-full shrink-0"
                  />
                  <span>{line.replace(/^[•\-*]\s*/, '')}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-xs" style={{ color: uiTheme.textMuted }}>
              Mejoras generales de rendimiento, diseño y estabilidad en Studios Star.
            </p>
          )}
        </div>

        <div
          style={{ borderColor: uiTheme.border }}
          className="pt-3 border-t flex items-center justify-between gap-3"
        >
          <span className="text-[11px] font-mono-tabular" style={{ color: uiTheme.textMuted }}>
            {formattedDate ? `Publicado: ${formattedDate}` : 'Studios Star en vivo'}
          </span>
          <button
            type="button"
            onClick={onClose}
            style={{ backgroundColor: uiTheme.accent }}
            className="px-4 py-2 rounded-xl text-xs font-semibold text-white hover:opacity-90 cursor-pointer"
          >
            Entendido
          </button>
        </div>
      </div>
    </div>
  );
};
