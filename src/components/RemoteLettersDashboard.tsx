import React, { useState } from 'react';
import { User } from 'firebase/auth';
import {
  Check,
  Clock,
  CloudUpload,
  Copy,
  Edit3,
  Eye,
  EyeOff,
  HeartHandshake,
  LogIn,
  Trash2,
} from 'lucide-react';
import { resolveStudioTheme } from '../data/presets';
import { CustomStudioColors, RemoteLetterRecord, StudioThemeId } from '../types/letter';
import { buildRemoteLetterShareUrl } from '../utils/cloudLetters';
import { copyToClipboardSafely } from '../utils/share';

interface RemoteLettersDashboardProps {
  user: User | null;
  remoteLetters: RemoteLetterRecord[];
  activeRemoteId: string | null;
  loadingLetters: boolean;
  studioThemeId: StudioThemeId;
  customColors: CustomStudioColors;
  onOpenAuth: () => void;
  onPublishCurrentLetter: () => Promise<void>;
  onEditRemoteLetter: (record: RemoteLetterRecord) => void;
  onDeleteRemoteLetter: (letterId: string) => Promise<void>;
  onPreviewRemoteLetter: (record: RemoteLetterRecord) => void;
  cloudPublishEnabled?: boolean;
}

function formatDateTime(d: Date | null): string {
  if (!d) return '—';
  return d.toLocaleString('es-ES', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export const RemoteLettersDashboard: React.FC<RemoteLettersDashboardProps> = ({
  user,
  remoteLetters,
  activeRemoteId,
  loadingLetters,
  studioThemeId,
  customColors,
  onOpenAuth,
  onPublishCurrentLetter,
  onEditRemoteLetter,
  onDeleteRemoteLetter,
  onPreviewRemoteLetter,
  cloudPublishEnabled = true,
}) => {
  const uiTheme = resolveStudioTheme(studioThemeId, customColors);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [publishing, setPublishing] = useState(false);

  const handleCopyLink = async (letterId: string) => {
    const url = buildRemoteLetterShareUrl(letterId);
    const copied = await copyToClipboardSafely(url);
    if (copied) {
      setCopiedId(letterId);
      window.setTimeout(() => setCopiedId(null), 2200);
    } else {
      setCopiedId(null);
    }
  };

  const handlePublish = async () => {
    setPublishing(true);
    try {
      await onPublishCurrentLetter();
    } finally {
      setPublishing(false);
    }
  };

  const openedCount = remoteLetters.filter((l) => l.status === 'opened').length;
  const pendingCount = remoteLetters.length - openedCount;

  return (
    <div
      style={{ backgroundColor: uiTheme.appBg, color: uiTheme.textPrimary }}
      className="min-h-[calc(100vh-65px)] w-full px-6 py-8 lg:py-10"
    >
      <div className="mx-auto max-w-[1180px] space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-medium tracking-widest uppercase" style={{ color: uiTheme.textMuted }}>
              Seguimiento en tiempo real · Edición a distancia
            </p>
            <h1 className="font-editorial text-3xl sm:text-4xl font-semibold tracking-tight mt-1">
              Mis cartas enviadas
            </h1>
            <p className="text-sm mt-1" style={{ color: uiTheme.textMuted }}>
              Comprueba al instante si ya rompieron el sello de lacre y modifica cualquier carta aunque ya hayas enviado el enlace.
            </p>
          </div>

          {user && user.emailVerified ? (
            <button
              type="button"
              disabled={publishing || !cloudPublishEnabled}
              onClick={handlePublish}
              style={{ backgroundColor: uiTheme.accent }}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold text-white shadow-sm hover:opacity-90 disabled:opacity-50 cursor-pointer"
            >
              <CloudUpload className="w-4 h-4" />
              <span>
                {!cloudPublishEnabled
                  ? 'Publicación pausada por Admin'
                  : publishing
                  ? 'Publicando...'
                  : 'Publicar carta actual'}
              </span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenAuth}
              style={{ backgroundColor: uiTheme.accent }}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold text-white shadow-sm hover:opacity-90 cursor-pointer"
            >
              <LogIn className="w-4 h-4" />
              <span>{user ? 'Verificar correo' : 'Iniciar sesión con Google o correo'}</span>
            </button>
          )}
        </div>

        {!user || !user.emailVerified ? (
          <div
            style={{ backgroundColor: uiTheme.panelBg, borderColor: uiTheme.border }}
            className="rounded-2xl border p-8 text-center space-y-4"
          >
            <h2 className="font-editorial text-2xl font-semibold">
              {user
                ? 'Confirma tu correo electrónico para activar el seguimiento'
                : 'Conecta tu cuenta para seguir tus cartas'}
            </h2>
            <p className="text-sm max-w-lg mx-auto leading-relaxed" style={{ color: uiTheme.textMuted }}>
              {user
                ? 'Tu sesión está abierta, pero necesitas verificar tu dirección de correo para guardar cartas en la nube y editarlas a distancia.'
                : 'Inicia sesión con Google o con tu correo electrónico. Cada carta publicada generará un enlace con aviso de lectura en vivo y control total para editarla después de enviarla.'}
            </p>
            <button
              type="button"
              onClick={onOpenAuth}
              style={{ backgroundColor: uiTheme.accent }}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-white cursor-pointer hover:opacity-90"
            >
              <LogIn className="w-4 h-4" />
              <span>{user ? 'Abrir verificación de cuenta' : 'Entrar ahora'}</span>
            </button>
          </div>
        ) : (
          <>
            {/* Summary Strip */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div
                style={{ backgroundColor: uiTheme.panelBg, borderColor: uiTheme.border }}
                className="rounded-2xl border p-4"
              >
                <span className="text-xs font-medium" style={{ color: uiTheme.textMuted }}>
                  Total enviadas
                </span>
                <p className="font-mono-tabular text-2xl font-semibold mt-1">
                  {remoteLetters.length}
                </p>
              </div>
              <div
                style={{ backgroundColor: uiTheme.panelBg, borderColor: uiTheme.border }}
                className="rounded-2xl border p-4"
              >
                <span className="text-xs font-medium" style={{ color: uiTheme.textMuted }}>
                  Ya abiertas
                </span>
                <p className="font-mono-tabular text-2xl font-semibold mt-1 text-emerald-600">
                  {openedCount}
                </p>
              </div>
              <div
                style={{ backgroundColor: uiTheme.panelBg, borderColor: uiTheme.border }}
                className="rounded-2xl border p-4"
              >
                <span className="text-xs font-medium" style={{ color: uiTheme.textMuted }}>
                  Aún sin abrir
                </span>
                <p className="font-mono-tabular text-2xl font-semibold mt-1" style={{ color: uiTheme.accent }}>
                  {pendingCount}
                </p>
              </div>
            </div>

            {loadingLetters ? (
              <div
                style={{ backgroundColor: uiTheme.panelBg, borderColor: uiTheme.border }}
                className="rounded-2xl border p-8 text-center text-sm"
              >
                Sincronizando tus cartas...
              </div>
            ) : remoteLetters.length === 0 ? (
              <div
                style={{ backgroundColor: uiTheme.panelBg, borderColor: uiTheme.border }}
                className="rounded-2xl border p-8 text-center space-y-3"
              >
                <p className="font-editorial text-2xl font-semibold">
                  Todavía no has publicado cartas en la nube
                </p>
                <p className="text-xs max-w-md mx-auto leading-relaxed" style={{ color: uiTheme.textMuted }}>
                  Pulsa «Publicar carta actual» para crear un enlace con seguimiento de lectura y edición a distancia.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {remoteLetters.map((item) => {
                  const isOpened = item.status === 'opened';
                  const isEditingThis = activeRemoteId === item.letterId;
                  return (
                    <article
                      key={item.letterId}
                      style={{
                        backgroundColor: uiTheme.panelBg,
                        borderColor: isEditingThis ? uiTheme.accent : uiTheme.border,
                      }}
                      className="rounded-2xl border p-5 flex flex-col justify-between gap-4 shadow-xs"
                    >
                      <div className="space-y-3">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <h2 className="font-editorial text-xl font-semibold truncate">
                              {item.title}
                            </h2>
                            <p className="text-xs mt-0.5" style={{ color: uiTheme.textMuted }}>
                              Para {item.recipient} · De {item.sender}
                            </p>
                          </div>

                          <span
                            className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-xs font-medium shrink-0 ${
                              isOpened
                                ? 'bg-emerald-500/10 text-emerald-700'
                                : 'bg-amber-500/10 text-amber-700'
                            }`}
                          >
                            {isOpened ? (
                              <>
                                <Eye className="w-3.5 h-3.5" />
                                <span>Abierta</span>
                              </>
                            ) : (
                              <>
                                <EyeOff className="w-3.5 h-3.5" />
                                <span>Sin abrir</span>
                              </>
                            )}
                          </span>
                        </div>

                        <div
                          style={{ backgroundColor: uiTheme.cardBg, borderColor: uiTheme.border }}
                          className="rounded-xl border p-3 space-y-1.5 text-xs"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span style={{ color: uiTheme.textMuted }}>Aperturas registradas</span>
                            <span className="font-mono-tabular font-semibold">
                              {item.openCount} {item.openCount === 1 ? 'vez' : 'veces'}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-2">
                            <span style={{ color: uiTheme.textMuted }}>Primera apertura</span>
                            <span className="font-mono-tabular">
                              {formatDateTime(item.firstOpenedAt)}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-2">
                            <span style={{ color: uiTheme.textMuted }}>Última modificación</span>
                            <span className="font-mono-tabular inline-flex items-center gap-1">
                              <Clock className="w-3 h-3" />
                              {formatDateTime(item.updatedAt)}
                            </span>
                          </div>
                          {item.lastReaction && (
                            <div
                              style={{ borderColor: uiTheme.border }}
                              className="pt-1.5 mt-1 border-t flex items-center justify-between gap-2"
                            >
                              <span className="inline-flex items-center gap-1" style={{ color: uiTheme.accent }}>
                                <HeartHandshake className="w-3.5 h-3.5" />
                                <span>Respuesta del destinatario:</span>
                              </span>
                              <span className="font-semibold">{item.lastReaction}</span>
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => onEditRemoteLetter(item)}
                          style={{ backgroundColor: uiTheme.accent }}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer hover:opacity-90"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>{isEditingThis ? 'Editando ahora' : 'Modificar a distancia'}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => void handleCopyLink(item.letterId)}
                          style={{ backgroundColor: uiTheme.softControlBg, color: uiTheme.textPrimary }}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium cursor-pointer"
                        >
                          {copiedId === item.letterId ? (
                            <>
                              <Check className="w-3.5 h-3.5 text-emerald-600" />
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
                          onClick={() => onPreviewRemoteLetter(item)}
                          style={{ borderColor: uiTheme.border, color: uiTheme.textMuted }}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-medium cursor-pointer hover:opacity-80"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Ver sobre</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => void onDeleteRemoteLetter(item.letterId)}
                          aria-label="Eliminar carta remota"
                          style={{ color: uiTheme.textMuted }}
                          className="ml-auto p-2 rounded-lg hover:text-red-600 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};
