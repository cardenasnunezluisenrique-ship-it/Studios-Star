import React, { useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import {
  ArrowRight,
  Bell,
  BellRing,
  Camera,
  Check,
  CheckCheck,
  HardDrive,
  Loader2,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { resolveStudioTheme } from '../data/presets';
import {
  AppNotificationCategory,
  AppNotificationRecord,
  AppNotificationTarget,
  CustomStudioColors,
  StudioThemeId,
} from '../types/letter';
import {
  DevicePermissionsSnapshot,
  dispatchDeviceNotification,
  formatStorageBytes,
  PermissionStateValue,
  requestAllDevicePermissions,
  requestCameraPermission,
  requestNotificationPermission,
  requestStoragePermission,
} from '../utils/permissionsAndNotifications';
import { StudioSection } from './TopBar';

interface NotificationsAndPermissionsModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: User | null;
  isAdmin: boolean;
  studioThemeId: StudioThemeId;
  customColors: CustomStudioColors;
  notifications: AppNotificationRecord[];
  readIds: Set<string>;
  permissions: DevicePermissionsSnapshot;
  onRefreshPermissions: () => Promise<DevicePermissionsSnapshot>;
  onMarkAllRead: () => void;
  onMarkRead: (id: string) => void;
  onNavigateSection: (section: StudioSection) => void;
  onNotificationsUpdated: () => Promise<void>;
  onPersonalNotificationSent?: (item: AppNotificationRecord) => void;
  initialTab?: 'notificaciones' | 'permisos';
}

const TARGET_SECTION_LABELS: Record<AppNotificationTarget, string> = {
  inicio: 'Inicio',
  redactar: 'Taller de cartas',
  imagen: 'Estudio de Imagen',
  video: 'Video y Clips',
  animacion: 'Animación IA',
  camara: 'Cámara en vivo',
  plantillas: 'Plantillas',
  empresas: 'Ventana Empresas',
};

const CATEGORY_LABELS: Record<AppNotificationCategory, string> = {
  novedades: 'Novedades',
  anuncio: 'Anuncio',
  mantenimiento: 'Mantenimiento',
  promocion: 'Planes y promo',
  recordatorio: 'Recordatorio',
};

function renderPermStatusBadge(status: PermissionStateValue) {
  if (status === 'granted') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-700 text-[10px] font-semibold">
        <Check className="w-3 h-3" />
        <span>Concedido</span>
      </span>
    );
  }
  if (status === 'denied') {
    return (
      <span className="px-2 py-0.5 rounded-md bg-red-500/15 text-red-600 text-[10px] font-semibold">
        Bloqueado
      </span>
    );
  }
  if (status === 'prompt') {
    return (
      <span className="px-2 py-0.5 rounded-md bg-amber-500/15 text-amber-700 text-[10px] font-semibold">
        Pendiente
      </span>
    );
  }
  return (
    <span className="px-2 py-0.5 rounded-md bg-black/10 text-[10px] font-semibold opacity-70">
      No compatible
    </span>
  );
}

export const NotificationsAndPermissionsModal: React.FC<
  NotificationsAndPermissionsModalProps
> = ({
  isOpen,
  onClose,
  user,
  isAdmin,
  studioThemeId,
  customColors,
  notifications,
  readIds,
  permissions,
  onRefreshPermissions,
  onMarkAllRead,
  onMarkRead,
  onNavigateSection,
  onNotificationsUpdated,
  onPersonalNotificationSent,
  initialTab = 'notificaciones',
}) => {
  const uiTheme = resolveStudioTheme(studioThemeId, customColors);
  const [activeTab, setActiveTab] = useState<'notificaciones' | 'permisos'>(initialTab);
  const [busyPerm, setBusyPerm] = useState<'all' | 'notif' | 'cam' | 'storage' | null>(null);
  const [permMessage, setPermMessage] = useState<string | null>(null);

  // Composer state
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [category, setCategory] = useState<AppNotificationCategory>(
    isAdmin ? 'novedades' : 'recordatorio'
  );
  const [targetSection, setTargetSection] = useState<AppNotificationTarget>('inicio');
  const [scope, setScope] = useState<'global' | 'personal'>(isAdmin ? 'global' : 'personal');
  const [alsoSendDiscord, setAlsoSendDiscord] = useState(false);
  const [mentionEveryone, setMentionEveryone] = useState(true);
  const [sending, setSending] = useState(false);
  const [sendFeedback, setSendFeedback] = useState<string | null>(null);
  const [sendError, setSendError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setActiveTab(initialTab);
    void onRefreshPermissions();
  }, [isOpen, initialTab, onRefreshPermissions]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const unreadCount = notifications.filter((n) => !readIds.has(n.id)).length;

  const handleRequestAll = async () => {
    setBusyPerm('all');
    setPermMessage(null);
    try {
      const snap = await requestAllDevicePermissions();
      await onRefreshPermissions();
      const grantedList = [
        snap.notifications === 'granted' ? 'Notificaciones' : null,
        snap.camera === 'granted' ? 'Cámara' : null,
        snap.storage.status === 'granted' ? 'Almacenamiento' : null,
      ].filter(Boolean);
      setPermMessage(
        grantedList.length > 0
          ? `Permisos activos: ${grantedList.join(', ')}.`
          : 'Revisa los ajustes del navegador o Android si bloqueaste algún permiso.'
      );
    } finally {
      setBusyPerm(null);
    }
  };

  const handleRequestSingle = async (kind: 'notif' | 'cam' | 'storage') => {
    setBusyPerm(kind);
    setPermMessage(null);
    try {
      if (kind === 'notif') {
        const res = await requestNotificationPermission();
        setPermMessage(
          res === 'granted'
            ? 'Notificaciones activadas en este dispositivo.'
            : res === 'denied'
            ? 'El navegador o sistema tiene bloqueadas las notificaciones; habilítalas en Configuración.'
            : 'Estado de notificaciones actualizado.'
        );
      } else if (kind === 'cam') {
        const res = await requestCameraPermission();
        setPermMessage(
          res === 'granted'
            ? 'Acceso a cámara concedido para fotos y captura en vivo.'
            : res === 'denied'
            ? 'Permiso de cámara denegado; puedes autorizarlo desde la barra del navegador o Ajustes.'
            : 'Cámara verificada.'
        );
      } else {
        const res = await requestStoragePermission();
        setPermMessage(
          res.persisted
            ? 'Espacio de almacenamiento persistente concedido.'
            : res.status === 'granted'
            ? 'Almacenamiento local listo para proyectos, borradores y videos.'
            : 'No se pudo ampliar la persistencia en este navegador.'
        );
      }
      await onRefreshPermissions();
    } finally {
      setBusyPerm(null);
    }
  };

  const handleSendTestDeviceNotif = async () => {
    setPermMessage(null);
    if (permissions.notifications === 'prompt') {
      await requestNotificationPermission();
      await onRefreshPermissions();
    }
    const ok = await dispatchDeviceNotification(
      'Studios Star v5.5 · Notificación activa',
      'Las alertas del estudio, novedades y avisos ya llegan correctamente a tu dispositivo.',
      'inicio'
    );
    setPermMessage(
      ok
        ? 'Notificación de prueba enviada al dispositivo.'
        : 'Concede primero el permiso de Notificaciones para ver la alerta nativa del sistema.'
    );
  };

  const handleSendNotification = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !message.trim()) return;
    setSending(true);
    setSendFeedback(null);
    setSendError(null);
    try {
      if (permissions.notifications === 'prompt') {
        await requestNotificationPermission();
        await onRefreshPermissions();
      }
      const token = user && user.emailVerified ? await user.getIdToken() : null;
      const effectiveScope = isAdmin ? scope : 'personal';
      const resp = await fetch('/api/notifications/send', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          title: title.trim(),
          message: message.trim(),
          category,
          targetSection,
          scope: effectiveScope,
          alsoSendDiscord: isAdmin && effectiveScope === 'global' && alsoSendDiscord,
          mentionEveryone: isAdmin && effectiveScope === 'global' && alsoSendDiscord && mentionEveryone,
        }),
      });
      const data = (await resp.json().catch(() => ({}))) as {
        sent?: boolean;
        scope?: 'global' | 'personal';
        notification?: AppNotificationRecord;
        discordSent?: boolean;
        discordError?: string | null;
        error?: string;
      };
      if (!resp.ok || !data.notification) {
        setSendError(data.error || 'No se pudo enviar la notificación.');
        return;
      }

      if (data.scope === 'personal') {
        onPersonalNotificationSent?.(data.notification);
      } else {
        await onNotificationsUpdated();
      }

      const pushed = await dispatchDeviceNotification(
        data.notification.title,
        data.notification.message,
        data.notification.targetSection
      );

      setTitle('');
      setMessage('');
      const parts: string[] = [
        data.scope === 'global'
          ? 'Notificación global enviada a todos los usuarios.'
          : 'Notificación enviada a tu centro de avisos.',
      ];
      if (pushed) parts.push('Mostrada en el dispositivo.');
      if (data.discordSent) parts.push('También publicada en Discord.');
      if (data.discordError) parts.push(`Discord: ${data.discordError}`);
      setSendFeedback(parts.join(' '));
    } catch {
      setSendError('Error de conexión al enviar la notificación.');
    } finally {
      setSending(false);
    }
  };

  const handleDeleteNotification = async (id: string) => {
    if (!isAdmin || !user || !user.emailVerified) return;
    setDeletingId(id);
    try {
      const token = await user.getIdToken();
      const resp = await fetch(`/api/notifications/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (resp.ok) {
        await onNotificationsUpdated();
      }
    } finally {
      setDeletingId(null);
    }
  };

  const inputStyle = {
    backgroundColor: uiTheme.panelBg,
    borderColor: uiTheme.border,
    color: uiTheme.textPrimary,
  };

  return (
    <div
      onClick={onClose}
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Centro de Notificaciones y Permisos Studios Star"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          backgroundColor: uiTheme.panelBg,
          borderColor: uiTheme.border,
          color: uiTheme.textPrimary,
        }}
        className="w-full max-w-3xl rounded-2xl border p-5 sm:p-6 shadow-2xl space-y-5 max-h-[90vh] overflow-y-auto studio-scroll"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1">
            <div
              className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest"
              style={{ color: uiTheme.accent }}
            >
              <BellRing className="w-3.5 h-3.5" />
              <span>Studios Star v5.5 · Centro de Avisos</span>
            </div>
            <h2 className="font-editorial text-2xl font-semibold leading-tight">
              Notificaciones y permisos del dispositivo
            </h2>
            <p className="text-xs" style={{ color: uiTheme.textMuted }}>
              Crea o recibe notificaciones en vivo y autoriza notificaciones, cámara y espacio de almacenamiento.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar centro de notificaciones"
            style={{ color: uiTheme.textMuted }}
            className="p-1.5 rounded-lg hover:opacity-75 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tabs */}
        <div
          style={{ borderColor: uiTheme.border }}
          className="flex flex-wrap items-center justify-between gap-2 border-b pb-3"
        >
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('notificaciones')}
              style={{
                backgroundColor:
                  activeTab === 'notificaciones' ? uiTheme.accent : uiTheme.cardBg,
                borderColor:
                  activeTab === 'notificaciones' ? uiTheme.accent : uiTheme.border,
                color: activeTab === 'notificaciones' ? '#FFFFFF' : uiTheme.textPrimary,
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-semibold cursor-pointer"
            >
              <Bell className="w-3.5 h-3.5" />
              <span>
                Notificaciones y envío{unreadCount > 0 ? ` (${unreadCount})` : ''}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('permisos')}
              style={{
                backgroundColor: activeTab === 'permisos' ? uiTheme.accent : uiTheme.cardBg,
                borderColor: activeTab === 'permisos' ? uiTheme.accent : uiTheme.border,
                color: activeTab === 'permisos' ? '#FFFFFF' : uiTheme.textPrimary,
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-semibold cursor-pointer"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Permisos del dispositivo</span>
            </button>
          </div>

          {activeTab === 'notificaciones' && unreadCount > 0 && (
            <button
              type="button"
              onClick={onMarkAllRead}
              style={{ color: uiTheme.accent }}
              className="inline-flex items-center gap-1 text-xs font-semibold hover:underline cursor-pointer"
            >
              <CheckCheck className="w-3.5 h-3.5" />
              <span>Marcar todas leídas</span>
            </button>
          )}
        </div>

        {/* TAB 1: NOTIFICACIONES Y ENVIO */}
        {activeTab === 'notificaciones' && (
          <div className="space-y-5">
            {/* Composer Form */}
            <form
              onSubmit={(e) => void handleSendNotification(e)}
              style={{ backgroundColor: uiTheme.cardBg, borderColor: uiTheme.border }}
              className="rounded-2xl border p-4 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-semibold inline-flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" style={{ color: uiTheme.accent }} />
                  <span>Crear y enviar notificación</span>
                </p>
                {isAdmin && (
                  <div className="flex items-center gap-1.5 text-[11px]">
                    <button
                      type="button"
                      onClick={() => setScope('global')}
                      style={{
                        backgroundColor: scope === 'global' ? uiTheme.accent : uiTheme.panelBg,
                        color: scope === 'global' ? '#FFFFFF' : uiTheme.textPrimary,
                        borderColor: scope === 'global' ? uiTheme.accent : uiTheme.border,
                      }}
                      className="px-2.5 py-1 rounded-lg border font-semibold cursor-pointer"
                    >
                      Global (todos)
                    </button>
                    <button
                      type="button"
                      onClick={() => setScope('personal')}
                      style={{
                        backgroundColor: scope === 'personal' ? uiTheme.accent : uiTheme.panelBg,
                        color: scope === 'personal' ? '#FFFFFF' : uiTheme.textPrimary,
                        borderColor: scope === 'personal' ? uiTheme.accent : uiTheme.border,
                      }}
                      className="px-2.5 py-1 rounded-lg border font-semibold cursor-pointer"
                    >
                      Solo mi dispositivo
                    </button>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={120}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Título de la notificación (ej. Nueva campaña lista)"
                  style={inputStyle}
                  className="rounded-xl border px-3 py-2 text-xs focus:outline-none"
                />

                <div className="grid grid-cols-2 gap-2">
                  <select
                    aria-label="Categoría de notificación"
                    value={category}
                    onChange={(e) => setCategory(e.target.value as AppNotificationCategory)}
                    style={inputStyle}
                    className="rounded-xl border px-2.5 py-2 text-xs focus:outline-none"
                  >
                    {(Object.keys(CATEGORY_LABELS) as AppNotificationCategory[]).map((cat) => (
                      <option key={cat} value={cat}>
                        {CATEGORY_LABELS[cat]}
                      </option>
                    ))}
                  </select>

                  <select
                    aria-label="Sección de destino"
                    value={targetSection}
                    onChange={(e) => setTargetSection(e.target.value as AppNotificationTarget)}
                    style={inputStyle}
                    className="rounded-xl border px-2.5 py-2 text-xs focus:outline-none"
                  >
                    {(Object.keys(TARGET_SECTION_LABELS) as AppNotificationTarget[]).map((sec) => (
                      <option key={sec} value={sec}>
                        Ir a: {TARGET_SECTION_LABELS[sec]}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <textarea
                rows={2}
                required
                minLength={3}
                maxLength={500}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Escribe el mensaje que se mostrará como aviso en la app y en el dispositivo..."
                style={inputStyle}
                className="w-full rounded-xl border px-3 py-2 text-xs focus:outline-none resize-none"
              />

              {isAdmin && scope === 'global' && (
                <div className="flex flex-wrap items-center gap-4 text-[11px]">
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={alsoSendDiscord}
                      onChange={(e) => setAlsoSendDiscord(e.target.checked)}
                      className="h-3.5 w-3.5 cursor-pointer"
                    />
                    <span>Publicar también en el servidor Discord</span>
                  </label>
                  {alsoSendDiscord && (
                    <label className="inline-flex items-center gap-1.5 cursor-pointer text-indigo-600 font-semibold">
                      <input
                        type="checkbox"
                        checked={mentionEveryone}
                        onChange={(e) => setMentionEveryone(e.target.checked)}
                        className="h-3.5 w-3.5 cursor-pointer"
                      />
                      <span>Etiquetar @everyone</span>
                    </label>
                  )}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => void handleSendTestDeviceNotif()}
                  style={{ borderColor: uiTheme.border, color: uiTheme.textMuted }}
                  className="px-3 py-1.5 rounded-xl border text-[11px] font-semibold hover:opacity-85 cursor-pointer"
                >
                  Probar alerta en dispositivo
                </button>

                <button
                  type="submit"
                  disabled={sending || !title.trim() || !message.trim()}
                  style={{ backgroundColor: uiTheme.accent }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-white hover:opacity-90 cursor-pointer disabled:opacity-50"
                >
                  {sending ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Send className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {sending
                      ? 'Enviando...'
                      : isAdmin && scope === 'global'
                      ? 'Enviar a todos'
                      : 'Enviar notificación'}
                  </span>
                </button>
              </div>

              {sendFeedback && (
                <p className="text-[11px] font-medium text-emerald-700">{sendFeedback}</p>
              )}
              {sendError && <p className="text-[11px] font-medium text-red-600">{sendError}</p>}
            </form>

            {/* Notifications Feed */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold uppercase tracking-wider" style={{ color: uiTheme.textMuted }}>
                  Bandeja de notificaciones ({notifications.length})
                </h3>
              </div>

              {notifications.length === 0 ? (
                <div
                  style={{ backgroundColor: uiTheme.cardBg, borderColor: uiTheme.border }}
                  className="rounded-2xl border p-6 text-center text-xs"
                >
                  No hay notificaciones recientes en este momento.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {notifications.map((item) => {
                    const isUnread = !readIds.has(item.id);
                    const isPersonalLocal = item.id.startsWith('pnotif_');
                    return (
                      <div
                        key={item.id}
                        style={{
                          backgroundColor: uiTheme.cardBg,
                          borderColor: isUnread ? uiTheme.accent : uiTheme.border,
                        }}
                        className="rounded-2xl border p-4 space-y-2"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="space-y-0.5 min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              {isUnread && (
                                <span
                                  className="h-2 w-2 rounded-full shrink-0"
                                  style={{ backgroundColor: uiTheme.accent }}
                                  aria-label="Sin leer"
                                />
                              )}
                              <span
                                style={{
                                  backgroundColor: uiTheme.softControlBg,
                                  color: uiTheme.accent,
                                }}
                                className="px-2 py-0.5 rounded-md text-[10px] font-semibold uppercase tracking-wider"
                              >
                                {CATEGORY_LABELS[item.category] || item.category}
                              </span>
                              <h4 className="text-sm font-semibold leading-snug">{item.title}</h4>
                            </div>
                            <p className="text-[11px]" style={{ color: uiTheme.textMuted }}>
                              {item.senderLabel} ·{' '}
                              {new Date(item.createdAt).toLocaleString('es-CO', {
                                day: '2-digit',
                                month: 'short',
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                              {item.alsoSentDiscord ? ' · Enviado a Discord' : ''}
                            </p>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                onMarkRead(item.id);
                                onNavigateSection(item.targetSection);
                                onClose();
                              }}
                              style={{
                                backgroundColor: uiTheme.softControlBg,
                                color: uiTheme.textPrimary,
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold hover:opacity-85 cursor-pointer"
                            >
                              <span>{TARGET_SECTION_LABELS[item.targetSection]}</span>
                              <ArrowRight className="w-3 h-3" />
                            </button>

                            {isAdmin && !isPersonalLocal && (
                              <button
                                type="button"
                                disabled={deletingId === item.id}
                                onClick={() => void handleDeleteNotification(item.id)}
                                aria-label="Eliminar notificación"
                                style={{ color: uiTheme.textMuted }}
                                className="p-1.5 rounded-lg hover:text-red-600 cursor-pointer disabled:opacity-40"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>

                        <p className="text-xs leading-relaxed whitespace-pre-line" style={{ color: uiTheme.textMuted }}>
                          {item.message}
                        </p>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 2: PERMISOS DEL DISPOSITIVO */}
        {activeTab === 'permisos' && (
          <div className="space-y-4">
            <div
              style={{ backgroundColor: uiTheme.cardBg, borderColor: uiTheme.accent }}
              className="rounded-2xl border p-4 flex flex-wrap items-center justify-between gap-3"
            >
              <div className="space-y-0.5 max-w-md">
                <p className="text-sm font-semibold">
                  Solicitar los 3 permisos del estudio
                </p>
                <p className="text-xs" style={{ color: uiTheme.textMuted }}>
                  Autoriza notificaciones push, acceso a la cámara para capturas y espacio persistente para guardar cartas y videos sin pérdida.
                </p>
              </div>
              <button
                type="button"
                disabled={busyPerm !== null}
                onClick={() => void handleRequestAll()}
                style={{ backgroundColor: uiTheme.accent }}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold text-white hover:opacity-90 cursor-pointer disabled:opacity-50"
              >
                {busyPerm === 'all' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <ShieldCheck className="w-3.5 h-3.5" />
                )}
                <span>Solicitar todos los permisos</span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {/* 1. Notificaciones */}
              <div
                style={{ backgroundColor: uiTheme.cardBg, borderColor: uiTheme.border }}
                className="rounded-2xl border p-4 flex flex-col justify-between gap-3"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <Bell className="w-4 h-4" style={{ color: uiTheme.accent }} />
                    {renderPermStatusBadge(permissions.notifications)}
                  </div>
                  <h3 className="text-sm font-semibold">Notificaciones</h3>
                  <p className="text-xs leading-relaxed" style={{ color: uiTheme.textMuted }}>
                    Recibe alertas en vivo de cartas abiertas, novedades v5.5, mantenimiento y recordatorios.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={busyPerm !== null}
                  onClick={() => void handleRequestSingle('notif')}
                  style={{
                    backgroundColor: uiTheme.panelBg,
                    borderColor: uiTheme.border,
                    color: uiTheme.textPrimary,
                  }}
                  className="w-full py-2 px-3 rounded-xl border text-xs font-semibold hover:opacity-85 cursor-pointer disabled:opacity-50"
                >
                  {busyPerm === 'notif' ? 'Solicitando...' : 'Permitir notificaciones'}
                </button>
              </div>

              {/* 2. Camara */}
              <div
                style={{ backgroundColor: uiTheme.cardBg, borderColor: uiTheme.border }}
                className="rounded-2xl border p-4 flex flex-col justify-between gap-3"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <Camera className="w-4 h-4" style={{ color: uiTheme.accent }} />
                    {renderPermStatusBadge(permissions.camera)}
                  </div>
                  <h3 className="text-sm font-semibold">Cámara en vivo</h3>
                  <p className="text-xs leading-relaxed" style={{ color: uiTheme.textMuted }}>
                    Necesario para tomar fotografías, activar cámara web en clips o usar filtros en vivo.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={busyPerm !== null}
                  onClick={() => void handleRequestSingle('cam')}
                  style={{
                    backgroundColor: uiTheme.panelBg,
                    borderColor: uiTheme.border,
                    color: uiTheme.textPrimary,
                  }}
                  className="w-full py-2 px-3 rounded-xl border text-xs font-semibold hover:opacity-85 cursor-pointer disabled:opacity-50"
                >
                  {busyPerm === 'cam' ? 'Solicitando...' : 'Permitir cámara'}
                </button>
              </div>

              {/* 3. Almacenamiento */}
              <div
                style={{ backgroundColor: uiTheme.cardBg, borderColor: uiTheme.border }}
                className="rounded-2xl border p-4 flex flex-col justify-between gap-3"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <HardDrive className="w-4 h-4" style={{ color: uiTheme.accent }} />
                    {renderPermStatusBadge(permissions.storage.status)}
                  </div>
                  <h3 className="text-sm font-semibold">Espacio de almacenamiento</h3>
                  <p className="text-xs leading-relaxed" style={{ color: uiTheme.textMuted }}>
                    Protege tus borradores, audios, animaciones y descargas en memoria local y en el APK Android.
                  </p>
                  <p className="text-[11px] font-mono-tabular" style={{ color: uiTheme.textPrimary }}>
                    Uso: {formatStorageBytes(permissions.storage.usageBytes)} /{' '}
                    {formatStorageBytes(permissions.storage.quotaBytes)}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={busyPerm !== null}
                  onClick={() => void handleRequestSingle('storage')}
                  style={{
                    backgroundColor: uiTheme.panelBg,
                    borderColor: uiTheme.border,
                    color: uiTheme.textPrimary,
                  }}
                  className="w-full py-2 px-3 rounded-xl border text-xs font-semibold hover:opacity-85 cursor-pointer disabled:opacity-50"
                >
                  {busyPerm === 'storage' ? 'Verificando...' : 'Permitir almacenamiento'}
                </button>
              </div>
            </div>

            {permMessage && (
              <div
                style={{ backgroundColor: uiTheme.cardBg, borderColor: uiTheme.accent }}
                className="rounded-xl border px-4 py-2.5 text-xs font-medium flex items-center justify-between gap-3"
              >
                <span>{permMessage}</span>
                <button
                  type="button"
                  onClick={() => void handleSendTestDeviceNotif()}
                  style={{ color: uiTheme.accent }}
                  className="font-semibold hover:underline cursor-pointer whitespace-nowrap"
                >
                  Enviar prueba
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
