import React, { useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import {
  Check,
  CloudUpload,
  Copy,
  ExternalLink,
  Instagram,
  LogIn,
  MessageCircle,
  Printer,
  RefreshCw,
  Share2,
  X,
} from 'lucide-react';
import { resolveStudioTheme } from '../data/presets';
import { CustomStudioColors, LetterData, StudioThemeId } from '../types/letter';
import { buildRemoteLetterShareUrl } from '../utils/cloudLetters';
import { copyToClipboardSafely, encodeLetterToShareUrl } from '../utils/share';

interface ShareModalProps {
  isOpen: boolean;
  onClose: () => void;
  letter: LetterData;
  onOpenRecipientView: () => void;
  studioThemeId: StudioThemeId;
  customColors: CustomStudioColors;
  user: User | null;
  activeRemoteId: string | null;
  onOpenAuth: () => void;
  onPublishToCloud: () => Promise<string | null>;
  onSyncRemoteChanges: () => Promise<void>;
  onGoToTracking: () => void;
  cloudPublishEnabled?: boolean;
}

export const ShareModal: React.FC<ShareModalProps> = ({
  isOpen,
  onClose,
  letter,
  onOpenRecipientView,
  studioThemeId,
  customColors,
  user,
  activeRemoteId,
  onOpenAuth,
  onPublishToCloud,
  onSyncRemoteChanges,
  onGoToTracking,
  cloudPublishEnabled = true,
}) => {
  const uiTheme = resolveStudioTheme(studioThemeId, customColors);
  const [copiedDirect, setCopiedDirect] = useState(false);
  const [copiedCloud, setCopiedCloud] = useState(false);
  const [copiedInstagram, setCopiedInstagram] = useState(false);
  const [cloudBusy, setCloudBusy] = useState(false);
  const [cloudStatusMsg, setCloudStatusMsg] = useState<string | null>(null);
  const [shareNote, setShareNote] = useState('');

  useEffect(() => {
    if (!isOpen) {
      setCopiedDirect(false);
      setCopiedCloud(false);
      setCopiedInstagram(false);
      setCloudStatusMsg(null);
      return;
    }
    const recipient = letter.recipient?.trim() || 'ti';
    const sender = letter.sender?.trim();
    setShareNote(
      sender
        ? `Hola ${recipient}, te preparé una carta interactiva con música y páginas para abrir: `
        : `Te envié una carta interactiva para abrir aquí: `
    );
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose, letter.recipient, letter.sender]);

  if (!isOpen) return null;

  const { url: directUrl, includesCustomImage, excludedLocalVideo } = encodeLetterToShareUrl(letter);
  const cloudUrl = activeRemoteId ? buildRemoteLetterShareUrl(activeRemoteId) : null;
  const preferredUrl = cloudUrl ?? directUrl;
  const fullSocialText = `${shareNote.trim()} ${preferredUrl}`.trim();
  const whatsappHref = `https://api.whatsapp.com/send?text=${encodeURIComponent(fullSocialText)}`;
  const supportsWebShare =
    typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  const copyText = async (text: string, which: 'direct' | 'cloud' | 'instagram') => {
    const ok = await copyToClipboardSafely(text);
    if (!ok) {
      setCloudStatusMsg('No se pudo copiar automáticamente; selecciona el enlace y cópialo manualmente.');
      return;
    }
    if (which === 'cloud') {
      setCopiedCloud(true);
      window.setTimeout(() => setCopiedCloud(false), 2400);
    } else if (which === 'instagram') {
      setCopiedInstagram(true);
      window.setTimeout(() => setCopiedInstagram(false), 4500);
    } else {
      setCopiedDirect(true);
      window.setTimeout(() => setCopiedDirect(false), 2400);
    }
  };

  const handleNativeShare = async () => {
    if (!supportsWebShare) return;
    try {
      await navigator.share({
        title: letter.bookletTitle?.trim() || `Carta para ${letter.recipient || 'ti'}`,
        text: shareNote.trim(),
        url: preferredUrl,
      });
    } catch {
      // User cancelled share sheet
    }
  };

  const handlePublishClick = async () => {
    setCloudBusy(true);
    setCloudStatusMsg(null);
    try {
      const id = await onPublishToCloud();
      if (id) {
        setCloudStatusMsg('¡Carta publicada en la nube! Ya puedes saber si la abrieron y editarla a distancia.');
      }
    } catch {
      setCloudStatusMsg('No se pudo publicar la carta. Intenta de nuevo.');
    } finally {
      setCloudBusy(false);
    }
  };

  const handleSyncClick = async () => {
    setCloudBusy(true);
    setCloudStatusMsg(null);
    try {
      await onSyncRemoteChanges();
      setCloudStatusMsg('Cambios actualizados a distancia en el enlace compartido.');
    } catch {
      setCloudStatusMsg('No se pudo actualizar la carta en la nube.');
    } finally {
      setCloudBusy(false);
    }
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-modal-title"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          backgroundColor: uiTheme.panelBg,
          borderColor: uiTheme.border,
          color: uiTheme.textPrimary,
        }}
        className="w-full max-w-lg rounded-2xl border p-6 sm:p-7 shadow-xl space-y-5 max-h-[90vh] overflow-y-auto studio-scroll"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="share-modal-title" className="font-editorial text-2xl font-semibold">
              Enviar y compartir carta
            </h2>
            <p className="mt-1 text-xs leading-relaxed" style={{ color: uiTheme.textMuted }}>
              Envía tu archivo por WhatsApp o Instagram, o guarda el enlace con seguimiento en la nube.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar ventana de compartir"
            style={{ color: uiTheme.textMuted }}
            className="rounded-lg p-1.5 hover:opacity-75 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Direct Social Sharing: WhatsApp & Instagram */}
        <div
          style={{ backgroundColor: uiTheme.cardBg, borderColor: uiTheme.border }}
          className="rounded-xl border p-4 space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold">Enviar por WhatsApp o Instagram</span>
            <span
              className="text-[11px] font-medium"
              style={{ color: cloudUrl ? '#15803D' : uiTheme.textMuted }}
            >
              {cloudUrl
                ? `Enlace corto activo (${cloudUrl.length} caracteres)`
                : `Enlace comprimido (${directUrl.length} caracteres)`}
            </span>
          </div>

          {!cloudUrl && user && user.emailVerified && cloudPublishEnabled && (
            <div
              style={{ backgroundColor: uiTheme.panelBg, borderColor: uiTheme.border }}
              className="rounded-xl border px-3 py-2.5 flex flex-wrap items-center justify-between gap-2"
            >
              <p className="text-[11px] leading-snug" style={{ color: uiTheme.textMuted }}>
                ¿Lo quieres mucho más corto para WhatsApp o Instagram?
              </p>
              <button
                type="button"
                disabled={cloudBusy}
                onClick={handlePublishClick}
                style={{ backgroundColor: uiTheme.accent }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-semibold text-white cursor-pointer hover:opacity-90 disabled:opacity-50 shrink-0"
              >
                <CloudUpload className="w-3.5 h-3.5" />
                <span>{cloudBusy ? 'Acortando...' : 'Crear enlace corto (/c/…)'}</span>
              </button>
            </div>
          )}

          <div>
            <label
              htmlFor="share-custom-message"
              className="block text-[11px] mb-1"
              style={{ color: uiTheme.textMuted }}
            >
              Mensaje de invitación (editable):
            </label>
            <input
              id="share-custom-message"
              type="text"
              value={shareNote}
              onChange={(e) => setShareNote(e.target.value)}
              style={{
                backgroundColor: uiTheme.panelBg,
                borderColor: uiTheme.border,
                color: uiTheme.textPrimary,
              }}
              className="w-full rounded-xl border px-3 py-2 text-xs focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <a
              href={whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold text-white transition-opacity hover:opacity-90"
              style={{ backgroundColor: '#168B44' }}
            >
              <MessageCircle className="w-4 h-4 shrink-0" />
              <span>Enviar por WhatsApp</span>
            </a>

            <button
              type="button"
              onClick={() => void copyText(fullSocialText, 'instagram')}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold text-white transition-opacity hover:opacity-90 cursor-pointer"
              style={{
                background: 'linear-gradient(135deg, #833AB4 0%, #C13584 55%, #E1306C 100%)',
              }}
            >
              {copiedInstagram ? (
                <Check className="w-4 h-4 shrink-0" />
              ) : (
                <Instagram className="w-4 h-4 shrink-0" />
              )}
              <span>{copiedInstagram ? 'Copiado para Instagram' : 'Enviar por Instagram'}</span>
            </button>
          </div>

          {copiedInstagram && (
            <div
              style={{ backgroundColor: uiTheme.softControlBg, borderColor: uiTheme.border }}
              className="rounded-xl border p-3 flex flex-wrap items-center justify-between gap-2 text-xs"
            >
              <span className="leading-relaxed" style={{ color: uiTheme.textPrimary }}>
                ¡Mensaje y enlace copiados! Pégalo en un chat o historia de Instagram.
              </span>
              <a
                href="https://www.instagram.com/direct/inbox/"
                target="_blank"
                rel="noopener noreferrer"
                style={{ color: uiTheme.accent }}
                className="inline-flex items-center gap-1 font-semibold hover:underline shrink-0"
              >
                <span>Abrir Instagram Direct</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          )}

          {!copiedInstagram && (
            <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5 text-[11px]" style={{ color: uiTheme.textMuted }}>
              <a
                href="https://www.instagram.com/direct/inbox/"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 hover:underline"
                style={{ color: uiTheme.textMuted }}
              >
                <span>Ir directo a mensajes de Instagram</span>
                <ExternalLink className="w-3 h-3" />
              </a>

              {supportsWebShare && (
                <button
                  type="button"
                  onClick={() => void handleNativeShare()}
                  className="inline-flex items-center gap-1 font-medium hover:underline cursor-pointer"
                  style={{ color: uiTheme.accent }}
                >
                  <Share2 className="w-3 h-3" />
                  <span>Compartir con otra app</span>
                </button>
              )}
            </div>
          )}
        </div>

        {/* Option 1: Cloud Synced Link with Open Tracking & Remote Editing */}
        <div
          style={{ backgroundColor: uiTheme.cardBg, borderColor: uiTheme.border }}
          className="rounded-xl border p-4 space-y-3"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold">
              Enlace con seguimiento («¿Ya la abrió?») y edición a distancia
            </span>
          </div>

          {!user || !user.emailVerified ? (
            <div className="space-y-2.5">
              <p className="text-xs leading-relaxed" style={{ color: uiTheme.textMuted }}>
                {user
                  ? 'Verifica tu correo electrónico para publicar cartas con seguimiento y edición remota.'
                  : 'Inicia sesión con Google o correo para saber si ya leyeron tu carta y editarla después de enviarla.'}
              </p>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenAuth();
                }}
                style={{ backgroundColor: uiTheme.accent }}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer hover:opacity-90"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>{user ? 'Verificar correo' : 'Entrar con Google o correo'}</span>
              </button>
            </div>
          ) : cloudUrl ? (
            <div className="space-y-2.5">
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  readOnly
                  value={cloudUrl}
                  onClick={(e) => (e.target as HTMLInputElement).select()}
                  style={{
                    backgroundColor: uiTheme.panelBg,
                    borderColor: uiTheme.border,
                    color: uiTheme.textPrimary,
                  }}
                  className="flex-1 rounded-xl border px-3 py-2 font-mono-tabular text-xs focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => void copyText(cloudUrl, 'cloud')}
                  style={{ backgroundColor: uiTheme.accent }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white rounded-xl cursor-pointer hover:opacity-90"
                >
                  {copiedCloud ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedCloud ? 'Copiado' : 'Copiar'}</span>
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={cloudBusy}
                  onClick={handleSyncClick}
                  style={{ backgroundColor: uiTheme.softControlBg, color: uiTheme.textPrimary }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>{cloudBusy ? 'Sincronizando...' : 'Guardar cambios a distancia'}</span>
                </button>
                <button
                  type="button"
                  disabled={cloudBusy || !cloudPublishEnabled}
                  onClick={handlePublishClick}
                  style={{ color: uiTheme.textMuted }}
                  className="text-xs hover:underline cursor-pointer disabled:opacity-50"
                >
                  Crear enlace nuevo aparte
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onGoToTracking();
                  }}
                  style={{ color: uiTheme.accent }}
                  className="ml-auto text-xs font-semibold hover:underline cursor-pointer"
                >
                  Ver si ya la abrió →
                </button>
              </div>
            </div>
          ) : !cloudPublishEnabled ? (
            <p className="text-xs leading-relaxed" style={{ color: uiTheme.textMuted }}>
              La publicación de nuevos enlaces en la nube está pausada temporalmente por administración. Aún puedes usar el «Enlace directo instantáneo» de abajo.
            </p>
          ) : (
            <button
              type="button"
              disabled={cloudBusy}
              onClick={handlePublishClick}
              style={{ backgroundColor: uiTheme.accent }}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold text-white cursor-pointer hover:opacity-90 disabled:opacity-50"
            >
              <CloudUpload className="w-4 h-4" />
              <span>{cloudBusy ? 'Publicando en la nube...' : 'Publicar y generar enlace con seguimiento'}</span>
            </button>
          )}

          {cloudStatusMsg && (
            <p className="text-xs font-medium" style={{ color: uiTheme.accent }}>
              {cloudStatusMsg}
            </p>
          )}
        </div>

        {/* Option 2: Direct Offline Compressed Hash URL */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="share-url-input" className="block text-xs font-medium" style={{ color: uiTheme.textMuted }}>
              Enlace directo comprimido (sin cuenta ni seguimiento)
            </label>
            <span className="font-mono-tabular text-[10px]" style={{ color: uiTheme.textMuted }}>
              {directUrl.length} chars
            </span>
          </div>
          <div className="flex items-center gap-2">
            <input
              id="share-url-input"
              type="text"
              readOnly
              value={directUrl}
              onClick={(e) => (e.target as HTMLInputElement).select()}
              style={{
                backgroundColor: uiTheme.cardBg,
                borderColor: uiTheme.border,
                color: uiTheme.textPrimary,
              }}
              className="flex-1 rounded-xl border px-3 py-2 font-mono-tabular text-xs focus:outline-none"
            />
            <button
              type="button"
              onClick={() => void copyText(directUrl, 'direct')}
              style={{ backgroundColor: uiTheme.softControlBg, color: uiTheme.textPrimary }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl transition-opacity hover:opacity-85 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {copiedDirect ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              <span>{copiedDirect ? 'Copiado' : 'Copiar'}</span>
            </button>
          </div>

          {!includesCustomImage && (
            <p className="text-xs leading-relaxed" style={{ color: uiTheme.accent }}>
              Nota: para enviar fotos personalizadas grandes sin recortarlas, usa el «Enlace con seguimiento» de arriba.
            </p>
          )}

          {excludedLocalVideo && (
            <p className="text-xs leading-relaxed" style={{ color: uiTheme.textMuted }}>
              Nota sobre el video: los clips MP4/WebM subidos desde tu dispositivo se conservan localmente en este navegador.
            </p>
          )}
        </div>

        <div
          style={{ borderColor: uiTheme.border }}
          className="pt-4 border-t flex flex-wrap items-center justify-between gap-3"
        >
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenRecipientView();
            }}
            style={{
              backgroundColor: uiTheme.softControlBg,
              color: uiTheme.textPrimary,
            }}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-xl hover:opacity-85 transition-opacity cursor-pointer"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>Probar vista de destinatario</span>
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            style={{
              borderColor: uiTheme.border,
              color: uiTheme.textMuted,
            }}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium border rounded-xl hover:opacity-85 transition-opacity cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Guardar PDF / Imprimir</span>
          </button>
        </div>
      </div>
    </div>
  );
};
