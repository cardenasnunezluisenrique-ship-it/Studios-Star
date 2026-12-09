import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import {
  Activity,
  AlertTriangle,
  Bell,
  Bot,
  Building2,
  CalendarClock,
  Check,
  CheckCircle2,
  Copy,
  Crown,
  Download,
  Edit3,
  ExternalLink,
  Eye,
  EyeOff,
  FileSpreadsheet,
  Filter,
  Lock,
  Megaphone,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  Send,
  Shield,
  Sliders,
  Smartphone,
  Trash2,
  UserPlus,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import {
  ALL_ASSIGNABLE_PLANS,
  OFFICIAL_DISCORD_INVITE_URL,
  OFFICIAL_DISCORD_LABEL,
  OFFICIAL_NEQUI_DISPLAY,
  PaidPlanId,
  PlanId,
  STUDIO_PLANS,
} from '../data/plans';
import { resolveStudioTheme } from '../data/presets';
import {
  AdminUserProfileRow,
  AdminUserRecord,
  AppConfigBannerType,
  AppGlobalConfig,
  AppNotificationCategory,
  AppNotificationRecord,
  AppNotificationTarget,
  BotApprovalLogRecord,
  BotConfigRecord,
  CustomStudioColors,
  DiscordAnnouncementKind,
  NequiPaymentRecord,
  RemoteLetterRecord,
  StudioThemeId,
} from '../types/letter';
import {
  addAdminDelegate,
  adminApproveNequiPayment,
  adminRejectNequiPayment,
  adminResetLetterTracking,
  adminUpdateUserPlan,
  buildRemoteLetterShareUrl,
  DEFAULT_BOT_CONFIG,
  isPrimaryAdminUser,
  PRIMARY_ADMIN_EMAIL,
  reconcileBotApprovedNequiAdmin,
  removeAdminDelegate,
  saveAppConfig,
  saveBotConfigToFirestore,
  subscribeAdminsList,
  subscribeAllNequiPaymentsAdmin,
  subscribeAllRemoteLettersAdmin,
  subscribeAllUsersAdmin,
  subscribeBotConfig,
  subscribeBotLogsAdmin,
} from '../utils/cloudLetters';

type AdminTab =
  | 'resumen'
  | 'pagos'
  | 'empresas'
  | 'notificaciones'
  | 'bots'
  | 'avisos'
  | 'cartas'
  | 'usuarios';
type LetterFilter = 'all' | 'opened' | 'sent';
type BotLogFilterCategory =
  | 'all'
  | 'nequi_payment'
  | 'letter_moderation'
  | 'plan_request'
  | 'discord_webhook'
  | 'discord_scheduled'
  | 'app_notification';

interface PendingBotReconciliation {
  uid: string;
  planId: PaidPlanId;
  paymentId: string;
  referenceCode: string;
  senderPhone: string;
  userName: string;
  userEmail: string;
  amountCop: number;
  approvedAt: string;
  expiresAt: string;
  reconciledInFirestore: boolean;
  actor: string;
}

interface EnterpriseInquiryRow {
  id: string;
  uid: string;
  companyName: string;
  contactEmail: string;
  phone: string;
  sector: string;
  teamSize: string;
  monthlyGoal: string;
  notes: string;
  planName: string;
  priceStatus: string;
  status: 'requested' | 'contacted' | 'activated';
  createdAt: string;
}

interface ServerDiscordActivityRecord {
  id: string;
  source: 'discord_interaction' | 'discord_webhook' | 'discord_scheduled' | 'admin_sim';
  userLabel: string;
  command: string;
  reply: string;
  status: 'replied' | 'sent' | 'error';
  createdAt: string;
}

interface ServerScheduledDiscordAnnouncement {
  id: string;
  kind: DiscordAnnouncementKind;
  title: string;
  message: string;
  scheduledFor: string;
  includeInviteLink: boolean;
  mentionEveryone?: boolean;
  status: 'scheduled' | 'sent' | 'error';
  createdAt: string;
  createdBy: string;
  sentAt: string | null;
  errorMessage: string | null;
  deliveryTarget: 'webhook' | 'bot_channel' | 'bot_api' | null;
}

interface ServerBotStateResponse {
  config: {
    autopilotEnabled: boolean;
    autoApproveNequi: boolean;
    autoApprovePlanRequests: boolean;
    autoModerateLetters: boolean;
    discordBotEnabled: boolean;
    maxAutoApproveCop: number;
    awayMessage: string;
    updatedAt: string;
    updatedBy: string;
  };
  logs: Array<{
    logId?: string;
    id?: string;
    category: string;
    decision: string;
    actor: string;
    targetId: string;
    summary: string;
    createdAt: string;
  }>;
  discordActivity?: ServerDiscordActivityRecord[];
  scheduledDiscordAnnouncements?: ServerScheduledDiscordAnnouncement[];
  enterpriseInquiries?: EnterpriseInquiryRow[];
  appNotifications?: AppNotificationRecord[];
  pendingReconciliation: PendingBotReconciliation[];
  discordInviteUrl?: string;
  discordPublicKeyConfigured?: boolean;
  discordAppIdConfigured?: boolean;
  discordBotTokenConfigured?: boolean;
  discordWebhookConfigured?: boolean;
  discordChannelIdConfigured?: boolean;
}

interface AdminDashboardProps {
  user: User | null;
  isAdmin: boolean;
  studioThemeId: StudioThemeId;
  customColors: CustomStudioColors;
  appConfig: AppGlobalConfig;
  onEditRemoteLetter: (record: RemoteLetterRecord) => void;
  onPreviewRemoteLetter: (record: RemoteLetterRecord) => void;
  onDeleteRemoteLetter: (letterId: string) => Promise<void>;
}

function defaultScheduleInputValue(offsetMinutes = 30): string {
  const dt = new Date(Date.now() + offsetMinutes * 60_000);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}T${pad(
    dt.getHours()
  )}:${pad(dt.getMinutes())}`;
}

function formatDateTime(d: Date | null): string {
  if (!d) return '—';
  return d.toLocaleString('es-ES', {
    day: '2-digit',
    month: 'short',
    year: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function escapeCsvCell(value: string | number): string {
  const str = String(value ?? '');
  if (/[",\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  user,
  isAdmin,
  studioThemeId,
  customColors,
  appConfig,
  onEditRemoteLetter,
  onPreviewRemoteLetter,
  onDeleteRemoteLetter,
}) => {
  const uiTheme = resolveStudioTheme(studioThemeId, customColors);
  const [activeTab, setActiveTab] = useState<AdminTab>('resumen');

  const [allLetters, setAllLetters] = useState<RemoteLetterRecord[]>([]);
  const [allUsers, setAllUsers] = useState<AdminUserProfileRow[]>([]);
  const [adminsList, setAdminsList] = useState<AdminUserRecord[]>([]);
  const [nequiPayments, setNequiPayments] = useState<NequiPaymentRecord[]>([]);
  const [busyPaymentId, setBusyPaymentId] = useState<string | null>(null);
  const [paymentFeedback, setPaymentFeedback] = useState<string | null>(null);
  const [loadingData, setLoadingData] = useState<boolean>(true);
  const [dataError, setDataError] = useState<string | null>(null);

  // Live Announcements & Global Config Draft
  const [draftConfig, setDraftConfig] = useState({
    bannerEnabled: appConfig.bannerEnabled,
    bannerType: appConfig.bannerType,
    bannerTitle: appConfig.bannerTitle,
    bannerMessage: appConfig.bannerMessage,
    releaseVersion: appConfig.releaseVersion,
    releaseNotes: appConfig.releaseNotes,
    maintenanceMode: appConfig.maintenanceMode,
    maintenanceMessage: appConfig.maintenanceMessage,
    aiGlobalEnabled: appConfig.aiGlobalEnabled,
    cloudPublishEnabled: appConfig.cloudPublishEnabled,
    imageStudioEnabled: appConfig.imageStudioEnabled,
  });
  const [savingConfig, setSavingConfig] = useState(false);
  const [configFeedback, setConfigFeedback] = useState<string | null>(null);
  const [notifyDiscordOnSave, setNotifyDiscordOnSave] = useState(false);
  const [notifyDiscordEveryone, setNotifyDiscordEveryone] = useState(true);

  // Filters & search
  const [letterSearch, setLetterSearch] = useState('');
  const [letterFilter, setLetterFilter] = useState<LetterFilter>('all');
  const [userSearch, setUserSearch] = useState('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [busyLetterId, setBusyLetterId] = useState<string | null>(null);

  // Delegated admin form
  const [newAdminUid, setNewAdminUid] = useState('');
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [newAdminLabel, setNewAdminLabel] = useState('Moderador');
  const [adminActionMsg, setAdminActionMsg] = useState<string | null>(null);
  const [adminBusy, setAdminBusy] = useState(false);
  const [busyPlanUid, setBusyPlanUid] = useState<string | null>(null);

  // Bot Autopilot & Discord Console State
  const [botConfigDraft, setBotConfigDraft] = useState<BotConfigRecord>(DEFAULT_BOT_CONFIG);
  const [firestoreBotLogs, setFirestoreBotLogs] = useState<BotApprovalLogRecord[]>([]);
  const [serverBotState, setServerBotState] = useState<ServerBotStateResponse | null>(null);
  const [loadingBotState, setLoadingBotState] = useState(false);
  const [savingBotConfig, setSavingBotConfig] = useState(false);
  const [botFeedback, setBotFeedback] = useState<string | null>(null);
  const [reconcilingBots, setReconcilingBots] = useState(false);
  const [discordSimCmd, setDiscordSimCmd] = useState<
    'consulta' | 'planes' | 'musica' | 'novedades' | 'estado'
  >('consulta');
  const [discordSimQuestion, setDiscordSimQuestion] = useState('');
  const [discordSimBusy, setDiscordSimBusy] = useState(false);
  const [discordRegBusy, setDiscordRegBusy] = useState(false);

  // Discord Scheduled Announcements & Maintenance Broadcaster
  const [schedKind, setSchedKind] = useState<DiscordAnnouncementKind>('novedades');
  const [schedTitle, setSchedTitle] = useState(
    'Actualización Studios Star v5.5 · Planes oficiales, Permisos y Push'
  );
  const [schedMessage, setSchedMessage] = useState('');
  const [schedMode, setSchedMode] = useState<'now' | 'later'>('now');
  const [schedDateTime, setSchedDateTime] = useState(() => defaultScheduleInputValue(30));
  const [schedIncludeInvite, setSchedIncludeInvite] = useState(true);
  const [schedMentionEveryone, setSchedMentionEveryone] = useState(true);
  const [schedBusy, setSchedBusy] = useState(false);
  const [schedActionId, setSchedActionId] = useState<string | null>(null);

  // Admin Push Notifications & Enterprise Inquiries & Bot Logs (v5.5)
  const [notifTitle, setNotifTitle] = useState('');
  const [notifMessage, setNotifMessage] = useState('');
  const [notifCategory, setNotifCategory] = useState<AppNotificationCategory>('novedades');
  const [notifTarget, setNotifTarget] = useState<AppNotificationTarget>('inicio');
  const [notifSendDiscord, setNotifSendDiscord] = useState(false);
  const [notifMentionEveryone, setNotifMentionEveryone] = useState(true);
  const [notifBusy, setNotifBusy] = useState(false);
  const [notifFeedback, setNotifFeedback] = useState<string | null>(null);
  const [busyEnterpriseId, setBusyEnterpriseId] = useState<string | null>(null);
  const [enterpriseFeedback, setEnterpriseFeedback] = useState<string | null>(null);
  const [botLogCategoryFilter, setBotLogCategoryFilter] =
    useState<BotLogFilterCategory>('all');
  const [clearingLogs, setClearingLogs] = useState(false);

  useEffect(() => {
    setDraftConfig({
      bannerEnabled: appConfig.bannerEnabled,
      bannerType: appConfig.bannerType,
      bannerTitle: appConfig.bannerTitle,
      bannerMessage: appConfig.bannerMessage,
      releaseVersion: appConfig.releaseVersion,
      releaseNotes: appConfig.releaseNotes,
      maintenanceMode: appConfig.maintenanceMode,
      maintenanceMessage: appConfig.maintenanceMessage,
      aiGlobalEnabled: appConfig.aiGlobalEnabled,
      cloudPublishEnabled: appConfig.cloudPublishEnabled,
      imageStudioEnabled: appConfig.imageStudioEnabled,
    });
  }, [appConfig]);

  useEffect(() => {
    if (!isAdmin || !user || !user.emailVerified) {
      setAllLetters([]);
      setAllUsers([]);
      setAdminsList([]);
      setNequiPayments([]);
      setLoadingData(false);
      return;
    }

    setLoadingData(true);
    setDataError(null);

    const unsubLetters = subscribeAllRemoteLettersAdmin(
      (rows) => {
        setAllLetters(rows);
        setLoadingData(false);
      },
      (err) => {
        setDataError(`Error al cargar cartas globales: ${err.message}`);
        setLoadingData(false);
      }
    );

    const unsubUsers = subscribeAllUsersAdmin(
      (rows) => {
        setAllUsers(rows);
      },
      (err) => {
        setDataError(`Error al cargar usuarios: ${err.message}`);
      }
    );

    const unsubAdmins = subscribeAdminsList(
      (rows) => {
        setAdminsList(rows);
      },
      (err) => {
        setDataError(`Error al cargar administradores: ${err.message}`);
      }
    );

    const unsubNequi = subscribeAllNequiPaymentsAdmin(
      (rows) => {
        setNequiPayments(rows);
      },
      (err) => {
        setDataError(`Error al cargar pagos Nequi: ${err.message}`);
      }
    );

    const unsubBotCfg = subscribeBotConfig(
      (cfg) => {
        setBotConfigDraft(cfg);
      },
      () => {}
    );

    const unsubBotLogs = subscribeBotLogsAdmin(
      (rows) => {
        setFirestoreBotLogs(rows);
      },
      () => {}
    );

    return () => {
      unsubLetters();
      unsubUsers();
      unsubAdmins();
      unsubNequi();
      unsubBotCfg();
      unsubBotLogs();
    };
  }, [isAdmin, user, user?.uid, user?.emailVerified]);

  const fetchServerBotState = useCallback(async () => {
    if (!isAdmin || !user || !user.emailVerified) return;
    setLoadingBotState(true);
    try {
      const token = await user.getIdToken();
      const resp = await fetch('/api/bot/admin/state', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (resp.ok) {
        const data = (await resp.json()) as ServerBotStateResponse;
        setServerBotState(data);
        setBotConfigDraft((prev) => ({
          ...prev,
          autopilotEnabled: data.config.autopilotEnabled,
          autoApproveNequi: data.config.autoApproveNequi,
          autoApprovePlanRequests: data.config.autoApprovePlanRequests,
          autoModerateLetters: data.config.autoModerateLetters,
          discordBotEnabled:
            typeof data.config.discordBotEnabled === 'boolean'
              ? data.config.discordBotEnabled
              : prev.discordBotEnabled,
          maxAutoApproveCop: data.config.maxAutoApproveCop,
          awayMessage: data.config.awayMessage,
        }));
      }
    } catch {
      // Keep cached Firestore bot config
    } finally {
      setLoadingBotState(false);
    }
  }, [isAdmin, user]);

  useEffect(() => {
    void fetchServerBotState();
  }, [fetchServerBotState]);

  useEffect(() => {
    if (!isAdmin || !user || !user.emailVerified || !isPrimaryAdminUser(user)) return;
    const uids = adminsList.map((a) => a.uid);
    void user
      .getIdToken()
      .then((token) =>
        fetch('/api/bot/admin/sync-delegates', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ uids }),
        })
      )
      .catch(() => {});
  }, [adminsList, isAdmin, user]);

  const openedCount = useMemo(
    () => allLetters.filter((l) => l.status === 'opened').length,
    [allLetters]
  );
  const totalOpens = useMemo(
    () => allLetters.reduce((acc, l) => acc + (l.openCount || 0), 0),
    [allLetters]
  );
  const pendingNequiCount = useMemo(
    () => nequiPayments.filter((p) => p.status === 'pending').length,
    [nequiPayments]
  );
  const pendingReconciliation = useMemo(
    () => serverBotState?.pendingReconciliation ?? [],
    [serverBotState]
  );

  const filteredLetters = useMemo(() => {
    const q = letterSearch.trim().toLowerCase();
    return allLetters.filter((item) => {
      if (letterFilter === 'opened' && item.status !== 'opened') return false;
      if (letterFilter === 'sent' && item.status !== 'sent') return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.recipient.toLowerCase().includes(q) ||
        item.sender.toLowerCase().includes(q) ||
        item.letterId.toLowerCase().includes(q) ||
        item.ownerUid.toLowerCase().includes(q)
      );
    });
  }, [allLetters, letterSearch, letterFilter]);

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return allUsers;
    return allUsers.filter(
      (u) =>
        u.displayName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.uid.toLowerCase().includes(q)
    );
  }, [allUsers, userSearch]);

  const copyToClipboard = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => {
        setCopiedKey((curr) => (curr === key ? null : curr));
      }, 2200);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleSaveConfig = async (overridePatch?: Partial<typeof draftConfig>) => {
    if (!user?.email) return;
    const next = overridePatch ? { ...draftConfig, ...overridePatch } : draftConfig;
    if (overridePatch) {
      setDraftConfig(next);
    }
    setSavingConfig(true);
    setConfigFeedback(null);
    try {
      await saveAppConfig(next, user.email || PRIMARY_ADMIN_EMAIL);
      let discordNotice = '';
      if (notifyDiscordOnSave && user.emailVerified) {
        try {
          const token = await user.getIdToken();
          const kind: DiscordAnnouncementKind = next.maintenanceMode ? 'mantenimiento' : 'novedades';
          const title = next.maintenanceMode
            ? `App en mantenimiento · ${next.releaseVersion || 'Studios Star'}`
            : `${next.bannerTitle || 'Novedades'} · ${next.releaseVersion || 'v5.5'}`;
          const message = next.maintenanceMode
            ? next.maintenanceMessage || 'Estamos realizando mejoras en Studios Star. Volvemos pronto.'
            : [next.bannerMessage, next.releaseNotes].filter(Boolean).join('\n\n').slice(0, 1400);
          const resp = await fetch('/api/bot/discord/schedule', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({
              kind,
              title,
              message,
              sendNow: true,
              includeInviteLink: true,
              mentionEveryone: notifyDiscordEveryone,
            }),
          });
          if (resp.ok) {
            discordNotice = ' También se publicó el aviso en el canal de Discord.';
            await fetchServerBotState();
          } else {
            const errBody = (await resp.json().catch(() => ({}))) as { error?: string };
            discordNotice = ` (Aviso Discord no enviado: ${errBody.error || 'configura Webhook o Bot Token en Secrets'})`;
          }
        } catch {
          discordNotice = ' (No se pudo enviar el aviso a Discord)';
        }
      }
      setConfigFeedback(`Configuración publicada en vivo para todos los usuarios.${discordNotice}`);
    } catch (err) {
      setConfigFeedback(
        err instanceof Error ? err.message : 'No se pudieron guardar los cambios.'
      );
    } finally {
      setSavingConfig(false);
    }
  };

  const handleResetTracking = async (letterId: string) => {
    setBusyLetterId(letterId);
    try {
      await adminResetLetterTracking(letterId);
    } finally {
      setBusyLetterId(null);
    }
  };

  const handleDeleteLetterConfirmed = async (letterId: string) => {
    setBusyLetterId(letterId);
    try {
      await onDeleteRemoteLetter(letterId);
      setConfirmDeleteId(null);
    } finally {
      setBusyLetterId(null);
    }
  };

  const handleAddDelegate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.email) return;
    setAdminBusy(true);
    setAdminActionMsg(null);
    try {
      await addAdminDelegate(
        newAdminUid,
        newAdminEmail,
        newAdminLabel,
        user.email || PRIMARY_ADMIN_EMAIL
      );
      setNewAdminUid('');
      setNewAdminEmail('');
      setNewAdminLabel('Moderador');
      setAdminActionMsg('Administrador delegado añadido correctamente.');
    } catch (err) {
      setAdminActionMsg(
        err instanceof Error ? err.message : 'No se pudo añadir el administrador.'
      );
    } finally {
      setAdminBusy(false);
    }
  };

  const handleRemoveDelegate = async (uid: string) => {
    setAdminBusy(true);
    setAdminActionMsg(null);
    try {
      await removeAdminDelegate(uid);
      setAdminActionMsg('Permiso de administrador revocado.');
    } catch (err) {
      setAdminActionMsg(
        err instanceof Error ? err.message : 'No se pudo eliminar el administrador.'
      );
    } finally {
      setAdminBusy(false);
    }
  };

  const handleExportCsv = () => {
    const headers = [
      'letterId',
      'title',
      'recipient',
      'sender',
      'ownerUid',
      'status',
      'openCount',
      'firstOpenedAt',
      'lastOpenedAt',
      'lastReaction',
      'updatedAt',
    ];
    const rows = allLetters.map((item) =>
      [
        item.letterId,
        item.title,
        item.recipient,
        item.sender,
        item.ownerUid,
        item.status,
        item.openCount,
        item.firstOpenedAt ? item.firstOpenedAt.toISOString() : '',
        item.lastOpenedAt ? item.lastOpenedAt.toISOString() : '',
        item.lastReaction,
        item.updatedAt ? item.updatedAt.toISOString() : '',
      ]
        .map(escapeCsvCell)
        .join(',')
    );
    const csvContent = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `studios-star-cartas-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleExportJson = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      totalLetters: allLetters.length,
      totalUsers: allUsers.length,
      appConfig,
      letters: allLetters.map((item) => ({
        ...item,
        firstOpenedAt: item.firstOpenedAt?.toISOString() ?? null,
        lastOpenedAt: item.lastOpenedAt?.toISOString() ?? null,
        createdAt: item.createdAt?.toISOString() ?? null,
        updatedAt: item.updatedAt?.toISOString() ?? null,
      })),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `studios-star-respaldo-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleExportUsersCsv = () => {
    const headers = ['uid', 'displayName', 'email', 'planId', 'requestedPlanId', 'aiVideosUsed', 'updatedAt'];
    const rows = allUsers.map((u) =>
      [
        u.uid,
        u.displayName,
        u.email,
        u.planId || 'basico',
        u.requestedPlanId || '',
        u.aiVideosUsed ?? 0,
        u.updatedAt ? u.updatedAt.toISOString() : '',
      ]
        .map(escapeCsvCell)
        .join(',')
    );
    const csvContent = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `studios-star-usuarios-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleExportNequiCsv = () => {
    const headers = ['paymentId', 'uid', 'userName', 'userEmail', 'planId', 'amountCop', 'senderPhone', 'referenceCode', 'status', 'createdAt'];
    const rows = nequiPayments.map((p) =>
      [
        p.paymentId,
        p.uid,
        p.userName,
        p.userEmail,
        p.planId,
        p.amountCop,
        p.senderPhone,
        p.referenceCode,
        p.status,
        p.createdAt ? p.createdAt.toISOString() : '',
      ]
        .map(escapeCsvCell)
        .join(',')
    );
    const csvContent = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `studios-star-nequi-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleExportEmpresasCsv = () => {
    const list = serverBotState?.enterpriseInquiries ?? [];
    const headers = ['id', 'uid', 'companyName', 'contactEmail', 'phone', 'sector', 'teamSize', 'monthlyGoal', 'priceStatus', 'status', 'createdAt'];
    const rows = list.map((item) =>
      [
        item.id,
        item.uid,
        item.companyName,
        item.contactEmail,
        item.phone,
        item.sector,
        item.teamSize,
        item.monthlyGoal,
        item.priceStatus,
        item.status,
        item.createdAt,
      ]
        .map(escapeCsvCell)
        .join(',')
    );
    const csvContent = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `studios-star-empresas-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  if (!isAdmin) {
    return (
      <div
        style={{ backgroundColor: uiTheme.appBg, color: uiTheme.textPrimary }}
        className="min-h-[calc(100vh-65px)] flex items-center justify-center p-6"
      >
        <div
          style={{ backgroundColor: uiTheme.panelBg, borderColor: uiTheme.border }}
          className="max-w-md w-full rounded-2xl border p-8 text-center space-y-3"
        >
          <Lock className="w-8 h-8 mx-auto" style={{ color: uiTheme.accent }} />
          <h1 className="font-editorial text-2xl font-semibold">Acceso restringido</h1>
          <p className="text-xs leading-relaxed" style={{ color: uiTheme.textMuted }}>
            Esta consola está reservada exclusivamente para la cuenta propietaria y administradores autorizados de Studios Star.
          </p>
        </div>
      </div>
    );
  }

  const appRootUrl =
    typeof window !== 'undefined' ? `${window.location.origin}${window.location.pathname}` : '';
  const adminDeepUrl = appRootUrl ? `${appRootUrl}?admin=1` : '';
  const isOwner = isPrimaryAdminUser(user);

  const handleSaveBotConfig = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!user || !user.emailVerified) return;
    setSavingBotConfig(true);
    setBotFeedback(null);
    const adminEmail = user.email || PRIMARY_ADMIN_EMAIL;
    try {
      await saveBotConfigToFirestore(
        {
          autopilotEnabled: botConfigDraft.autopilotEnabled,
          autoApproveNequi: botConfigDraft.autoApproveNequi,
          autoApprovePlanRequests: botConfigDraft.autoApprovePlanRequests,
          autoModerateLetters: botConfigDraft.autoModerateLetters,
          discordBotEnabled: botConfigDraft.discordBotEnabled,
          maxAutoApproveCop: botConfigDraft.maxAutoApproveCop,
          awayMessage: botConfigDraft.awayMessage,
        },
        adminEmail
      );

      const token = await user.getIdToken();
      const resp = await fetch('/api/bot/admin/config', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          autopilotEnabled: botConfigDraft.autopilotEnabled,
          autoApproveNequi: botConfigDraft.autoApproveNequi,
          autoApprovePlanRequests: botConfigDraft.autoApprovePlanRequests,
          autoModerateLetters: botConfigDraft.autoModerateLetters,
          discordBotEnabled: botConfigDraft.discordBotEnabled,
          maxAutoApproveCop: botConfigDraft.maxAutoApproveCop,
          awayMessage: botConfigDraft.awayMessage,
        }),
      });
      if (!resp.ok) {
        throw new Error('Se guardó en Firestore pero el servidor del Bot no respondió.');
      }
      setBotFeedback('Políticas del Bot Autopilot y Discord guardadas en vivo.');
      await fetchServerBotState();
    } catch (err) {
      setBotFeedback(
        err instanceof Error ? err.message : 'No se pudo guardar la configuración del Bot.'
      );
    } finally {
      setSavingBotConfig(false);
    }
  };

  const handleReconcilePendingBots = async (items: PendingBotReconciliation[]) => {
    if (!user || !user.emailVerified || items.length === 0) return;
    setReconcilingBots(true);
    setBotFeedback(null);
    try {
      const adminEmail = user.email || PRIMARY_ADMIN_EMAIL;
      const doneUids: string[] = [];
      for (const item of items) {
        await reconcileBotApprovedNequiAdmin(
          {
            uid: item.uid,
            planId: item.planId,
            paymentId: item.paymentId,
            userName: item.userName,
            referenceCode: item.referenceCode,
          },
          adminEmail
        );
        doneUids.push(item.uid);
      }

      const token = await user.getIdToken();
      await fetch('/api/bot/admin/mark-reconciled', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ uids: doneUids }),
      });

      setBotFeedback(
        `Se sincronizaron ${doneUids.length} activación(es) automática(s) del Bot en Firestore.`
      );
      await fetchServerBotState();
    } catch (err) {
      setBotFeedback(
        err instanceof Error ? err.message : 'Error al sincronizar aprobaciones del Bot.'
      );
    } finally {
      setReconcilingBots(false);
    }
  };

  const handleRegisterDiscordCommands = async () => {
    if (!user || !user.emailVerified) return;
    setDiscordRegBusy(true);
    setBotFeedback(null);
    try {
      const token = await user.getIdToken();
      const resp = await fetch('/api/bot/discord/register-commands', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
      });
      const data = (await resp.json().catch(() => ({}))) as {
        registeredCount?: number;
        error?: string;
      };
      if (!resp.ok) {
        throw new Error(data.error || 'No se pudieron registrar los comandos slash en Discord.');
      }
      setBotFeedback(
        `Se registraron ${data.registeredCount ?? 5} comandos slash en Discord (/consulta, /planes, /musica, /novedades, /estado).`
      );
      await fetchServerBotState();
    } catch (err) {
      setBotFeedback(
        err instanceof Error ? err.message : 'Error al registrar comandos en Discord.'
      );
    } finally {
      setDiscordRegBusy(false);
    }
  };

  const handleScheduleDiscordAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !user.emailVerified || !schedMessage.trim()) return;
    setSchedBusy(true);
    setBotFeedback(null);
    try {
      const token = await user.getIdToken();
      const scheduledIso =
        schedMode === 'later' && schedDateTime
          ? new Date(schedDateTime).toISOString()
          : undefined;

      const resp = await fetch('/api/bot/discord/schedule', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          kind: schedKind,
          title: schedTitle.trim(),
          message: schedMessage.trim(),
          sendNow: schedMode === 'now',
          scheduledFor: scheduledIso,
          includeInviteLink: schedIncludeInvite,
          mentionEveryone: schedMentionEveryone,
        }),
      });
      const data = (await resp.json().catch(() => ({}))) as {
        sentImmediately?: boolean;
        error?: string;
      };
      if (!resp.ok) {
        throw new Error(data.error || 'No se pudo enviar o programar el aviso para Discord.');
      }
      setSchedMessage('');
      setBotFeedback(
        data.sentImmediately
          ? 'Aviso publicado inmediatamente en el servidor de Discord.'
          : 'Aviso programado correctamente. El bot lo enviará automáticamente en la fecha y hora elegidas.'
      );
      await fetchServerBotState();
    } catch (err) {
      setBotFeedback(
        err instanceof Error ? err.message : 'Error al programar el envío para Discord.'
      );
    } finally {
      setSchedBusy(false);
    }
  };

  const handleSendScheduledNow = async (id: string) => {
    if (!user || !user.emailVerified) return;
    setSchedActionId(id);
    setBotFeedback(null);
    try {
      const token = await user.getIdToken();
      const resp = await fetch(`/api/bot/discord/schedule/${encodeURIComponent(id)}/send-now`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = (await resp.json().catch(() => ({}))) as { error?: string };
      if (!resp.ok) {
        throw new Error(data.error || 'No se pudo enviar el aviso ahora.');
      }
      setBotFeedback('Aviso enviado a Discord correctamente.');
      await fetchServerBotState();
    } catch (err) {
      setBotFeedback(err instanceof Error ? err.message : 'Error al enviar el aviso.');
    } finally {
      setSchedActionId(null);
    }
  };

  const handleDeleteScheduled = async (id: string) => {
    if (!user || !user.emailVerified) return;
    setSchedActionId(id);
    setBotFeedback(null);
    try {
      const token = await user.getIdToken();
      const resp = await fetch(`/api/bot/discord/schedule/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!resp.ok) {
        throw new Error('No se pudo eliminar el aviso de la cola.');
      }
      setBotFeedback('Elemento eliminado de la cola de Discord.');
      await fetchServerBotState();
    } catch (err) {
      setBotFeedback(err instanceof Error ? err.message : 'Error al eliminar el aviso.');
    } finally {
      setSchedActionId(null);
    }
  };

  const handleSimulateDiscord = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !user.emailVerified) return;
    if (discordSimCmd === 'consulta' && !discordSimQuestion.trim()) return;
    setDiscordSimBusy(true);
    setBotFeedback(null);
    try {
      const token = await user.getIdToken();
      const resp = await fetch('/api/bot/admin/simulate-discord', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          command: discordSimCmd,
          question: discordSimQuestion.trim(),
        }),
      });
      if (!resp.ok) {
        throw new Error('No se pudo simular el comando de Discord.');
      }
      if (discordSimCmd === 'consulta') setDiscordSimQuestion('');
      setBotFeedback(`Comando /${discordSimCmd} simulado y registrado en el historial de Discord.`);
      await fetchServerBotState();
    } catch (err) {
      setBotFeedback(
        err instanceof Error ? err.message : 'Error al probar el Bot de Discord.'
      );
    } finally {
      setDiscordSimBusy(false);
    }
  };

  const handleSendGlobalNotification = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !user.emailVerified || !notifTitle.trim() || !notifMessage.trim()) return;
    setNotifBusy(true);
    setNotifFeedback(null);
    try {
      const token = await user.getIdToken();
      const resp = await fetch('/api/notifications/send', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          title: notifTitle.trim(),
          message: notifMessage.trim(),
          category: notifCategory,
          targetSection: notifTarget,
          scope: 'global',
          alsoSendDiscord: notifSendDiscord,
          mentionEveryone: notifMentionEveryone,
        }),
      });
      const data = (await resp.json().catch(() => ({}))) as {
        sent?: boolean;
        discordSent?: boolean;
        discordError?: string | null;
        error?: string;
      };
      if (!resp.ok || !data.sent) {
        throw new Error(data.error || 'No se pudo enviar la notificación global.');
      }
      setNotifTitle('');
      setNotifMessage('');
      const discordSuffix = notifSendDiscord
        ? data.discordSent
          ? ' También se publicó en Discord.'
          : ` (Discord pendiente: ${data.discordError || 'revisa Secrets'})`
        : '';
      setNotifFeedback(
        `Notificación global enviada a todos los dispositivos conectados.${discordSuffix}`
      );
      await fetchServerBotState();
    } catch (err) {
      setNotifFeedback(
        err instanceof Error ? err.message : 'Error enviando notificación global.'
      );
    } finally {
      setNotifBusy(false);
    }
  };

  const handleDeleteGlobalNotification = async (id: string) => {
    if (!user || !user.emailVerified) return;
    setNotifBusy(true);
    setNotifFeedback(null);
    try {
      const token = await user.getIdToken();
      const resp = await fetch(`/api/notifications/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!resp.ok) {
        throw new Error('No se pudo eliminar la notificación.');
      }
      setNotifFeedback('Notificación eliminada del historial.');
      await fetchServerBotState();
    } catch (err) {
      setNotifFeedback(err instanceof Error ? err.message : 'Error eliminando notificación.');
    } finally {
      setNotifBusy(false);
    }
  };

  const handleUpdateEnterpriseInquiryStatus = async (
    inq: EnterpriseInquiryRow,
    nextStatus: 'requested' | 'contacted' | 'activated',
    activateAccountPlan = false
  ) => {
    if (!user || !user.emailVerified) return;
    setBusyEnterpriseId(inq.id);
    setEnterpriseFeedback(null);
    try {
      if (activateAccountPlan && inq.uid) {
        await adminUpdateUserPlan(inq.uid, 'empresas', false);
      }
      const token = await user.getIdToken();
      const resp = await fetch(
        `/api/bot/admin/enterprise-inquiry/${encodeURIComponent(inq.id)}`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ status: nextStatus }),
        }
      );
      if (!resp.ok) {
        const body = (await resp.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error || 'No se pudo actualizar el estado de la solicitud.');
      }
      setEnterpriseFeedback(
        activateAccountPlan
          ? `Plan Empresas ($50.000/mes) activado en la cuenta de ${inq.companyName}.`
          : `Solicitud de ${inq.companyName} marcada como "${nextStatus}".`
      );
      await fetchServerBotState();
    } catch (err) {
      setEnterpriseFeedback(
        err instanceof Error ? err.message : 'Error actualizando solicitud empresarial.'
      );
    } finally {
      setBusyEnterpriseId(null);
    }
  };

  const handleClearBotLogs = async (target?: 'discord_activity') => {
    if (!user || !user.emailVerified) return;
    setClearingLogs(true);
    setBotFeedback(null);
    try {
      const token = await user.getIdToken();
      const resp = await fetch('/api/bot/admin/clear-logs', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(target ? { target } : {}),
      });
      if (!resp.ok) {
        throw new Error('No se pudieron limpiar los registros.');
      }
      setBotFeedback(
        target === 'discord_activity'
          ? 'Actividad reciente de Discord limpiada.'
          : 'Bitácora del Bot limpiada.'
      );
      await fetchServerBotState();
    } catch (err) {
      setBotFeedback(err instanceof Error ? err.message : 'Error al limpiar registros.');
    } finally {
      setClearingLogs(false);
    }
  };

  const enterpriseInquiries = serverBotState?.enterpriseInquiries ?? [];
  const appNotifications = serverBotState?.appNotifications ?? [];

  const tabs: { id: AdminTab; label: string; icon: React.ComponentType<{ className?: string }> }[] =
    [
      { id: 'resumen', label: 'Resumen', icon: Sliders },
      {
        id: 'notificaciones',
        label: `Notificaciones Push (${appNotifications.length})`,
        icon: Bell,
      },
      {
        id: 'empresas',
        label: `Solicitudes Empresas (${enterpriseInquiries.length})`,
        icon: Building2,
      },
      {
        id: 'bots',
        label:
          pendingReconciliation.length > 0
            ? `Bot & Autopilot (${pendingReconciliation.length})`
            : 'Bot & Autopilot',
        icon: Bot,
      },
      {
        id: 'pagos',
        label: pendingNequiCount > 0 ? `Pagos Nequi (${pendingNequiCount})` : 'Pagos Nequi',
        icon: Smartphone,
      },
      { id: 'avisos', label: 'Avisos y Control', icon: Megaphone },
      { id: 'cartas', label: `Cartas (${allLetters.length})`, icon: FileSpreadsheet },
      { id: 'usuarios', label: `Usuarios (${allUsers.length})`, icon: Users },
    ];

  return (
    <div
      style={{ backgroundColor: uiTheme.appBg, color: uiTheme.textPrimary }}
      className="min-h-[calc(100vh-65px)] w-full px-5 sm:px-8 py-8"
    >
      <div className="mx-auto max-w-[1320px] space-y-6">
        {/* Header */}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-widest" style={{ color: uiTheme.accent }}>
              <Shield className="w-3.5 h-3.5" />
              <span>Consola de Administración · {isOwner ? 'Propietario' : 'Delegado'}</span>
            </div>
            <h1 className="font-editorial text-3xl sm:text-4xl font-semibold tracking-tight mt-1">
              Centro de Control de Studios Star
            </h1>
            <p className="text-xs sm:text-sm mt-1" style={{ color: uiTheme.textMuted }}>
              Publica avisos de actualización en vivo, controla funciones globales y administra cartas y cuentas registradas.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void copyToClipboard(appRootUrl, 'root')}
              style={{
                backgroundColor: uiTheme.panelBg,
                borderColor: uiTheme.border,
                color: uiTheme.textPrimary,
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-medium hover:opacity-85 cursor-pointer whitespace-nowrap"
            >
              {copiedKey === 'root' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedKey === 'root' ? 'Enlace copiado' : 'Enlace de la app'}</span>
            </button>

            <button
              type="button"
              onClick={() => void copyToClipboard(adminDeepUrl, 'adminUrl')}
              style={{
                backgroundColor: uiTheme.panelBg,
                borderColor: uiTheme.border,
                color: uiTheme.textPrimary,
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-medium hover:opacity-85 cursor-pointer whitespace-nowrap"
            >
              {copiedKey === 'adminUrl' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedKey === 'adminUrl' ? 'Enlace Admin copiado' : 'Enlace Admin (?admin=1)'}</span>
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div
          style={{ borderColor: uiTheme.border }}
          className="flex items-center gap-2 border-b pb-3 overflow-x-auto"
        >
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                style={{
                  backgroundColor: active ? uiTheme.accent : uiTheme.panelBg,
                  borderColor: active ? uiTheme.accent : uiTheme.border,
                  color: active ? '#FFFFFF' : uiTheme.textPrimary,
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {dataError && (
          <div
            style={{ backgroundColor: uiTheme.panelBg, borderColor: '#DC2626' }}
            className="rounded-xl border px-4 py-3 text-xs text-red-600 flex items-center gap-2"
          >
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{dataError}</span>
          </div>
        )}

        {/* TAB 1: RESUMEN */}
        {activeTab === 'resumen' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                { label: 'Cartas en la nube', value: allLetters.length },
                { label: 'Cartas abiertas', value: openedCount },
                { label: 'Total de aperturas', value: totalOpens },
                { label: 'Usuarios registrados', value: allUsers.length },
              ].map((stat) => (
                <div
                  key={stat.label}
                  style={{ backgroundColor: uiTheme.panelBg, borderColor: uiTheme.border }}
                  className="rounded-2xl border p-5"
                >
                  <span className="text-xs font-medium" style={{ color: uiTheme.textMuted }}>
                    {stat.label}
                  </span>
                  <p className="font-mono-tabular text-3xl font-semibold mt-1.5">
                    {loadingData ? '—' : stat.value}
                  </p>
                </div>
              ))}
            </div>

            {pendingNequiCount > 0 && (
              <div
                style={{ backgroundColor: uiTheme.panelBg, borderColor: '#DA0081' }}
                className="rounded-2xl border-2 p-4 flex flex-wrap items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3">
                  <Smartphone className="w-5 h-5 text-[#DA0081] shrink-0" />
                  <div className="text-xs">
                    <p className="font-semibold">
                      Tienes {pendingNequiCount}{' '}
                      {pendingNequiCount === 1
                        ? 'pago Nequi pendiente de revisión'
                        : 'pagos Nequi pendientes de revisión'}
                    </p>
                    <p style={{ color: uiTheme.textMuted }}>
                      Verifica la transferencia en tu Nequi ({OFFICIAL_NEQUI_DISPLAY}) y activa el plan con un clic.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('pagos')}
                  className="px-3.5 py-2 rounded-xl bg-[#DA0081] text-white text-xs font-semibold hover:opacity-90 cursor-pointer"
                >
                  Revisar pagos Nequi
                </button>
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {/* Instant Switches */}
              <div
                style={{ backgroundColor: uiTheme.panelBg, borderColor: uiTheme.border }}
                className="rounded-2xl border p-5 space-y-4"
              >
                <div>
                  <h2 className="font-editorial text-xl font-semibold">Acciones rápidas en vivo</h2>
                  <p className="text-xs mt-0.5" style={{ color: uiTheme.textMuted }}>
                    Activa o pausa el aviso global y el modo mantenimiento al instante.
                  </p>
                </div>

                <div className="space-y-3">
                  <div
                    style={{ backgroundColor: uiTheme.cardBg, borderColor: uiTheme.border }}
                    className="rounded-xl border p-3.5 flex items-center justify-between gap-3"
                  >
                    <div>
                      <p className="text-xs font-semibold">Banner de novedades en vivo</p>
                      <p className="text-[11px]" style={{ color: uiTheme.textMuted }}>
                        {draftConfig.bannerEnabled
                          ? `Visible para usuarios (${draftConfig.releaseVersion})`
                          : 'Oculto actualmente'}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={savingConfig}
                      onClick={() =>
                        void handleSaveConfig({ bannerEnabled: !draftConfig.bannerEnabled })
                      }
                      style={{
                        backgroundColor: draftConfig.bannerEnabled
                          ? uiTheme.accent
                          : uiTheme.softControlBg,
                        color: draftConfig.bannerEnabled ? '#FFFFFF' : uiTheme.textPrimary,
                      }}
                      className="px-3.5 py-1.5 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap"
                    >
                      {draftConfig.bannerEnabled ? 'Activo · Desactivar' : 'Activar banner'}
                    </button>
                  </div>

                  <div
                    style={{ backgroundColor: uiTheme.cardBg, borderColor: uiTheme.border }}
                    className="rounded-xl border p-3.5 flex items-center justify-between gap-3"
                  >
                    <div>
                      <p className="text-xs font-semibold">Modo mantenimiento</p>
                      <p className="text-[11px]" style={{ color: uiTheme.textMuted }}>
                        {draftConfig.maintenanceMode
                          ? 'El estudio está pausado para visitantes (los destinatarios con enlace siguen viendo sus cartas).'
                          : 'Estudio operando normalmente.'}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={savingConfig}
                      onClick={() =>
                        void handleSaveConfig({ maintenanceMode: !draftConfig.maintenanceMode })
                      }
                      style={{
                        backgroundColor: draftConfig.maintenanceMode
                          ? '#D97706'
                          : uiTheme.softControlBg,
                        color: draftConfig.maintenanceMode ? '#FFFFFF' : uiTheme.textPrimary,
                      }}
                      className="px-3.5 py-1.5 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap"
                    >
                      {draftConfig.maintenanceMode ? 'En pausa · Reanudar' : 'Pausar estudio'}
                    </button>
                  </div>
                </div>
              </div>

              {/* Export & Backup */}
              <div
                style={{ backgroundColor: uiTheme.panelBg, borderColor: uiTheme.border }}
                className="rounded-2xl border p-5 space-y-4 flex flex-col justify-between"
              >
                <div>
                  <h2 className="font-editorial text-xl font-semibold">Respaldos y exportación</h2>
                  <p className="text-xs mt-0.5" style={{ color: uiTheme.textMuted }}>
                    Descarga un registro completo de cartas publicadas, métricas de lectura y configuración actual.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={handleExportCsv}
                    style={{ backgroundColor: uiTheme.accent }}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold text-white hover:opacity-90 cursor-pointer"
                  >
                    <Download className="w-4 h-4" />
                    <span>Exportar CSV de cartas</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleExportUsersCsv}
                    style={{
                      backgroundColor: uiTheme.cardBg,
                      borderColor: uiTheme.border,
                      color: uiTheme.textPrimary,
                    }}
                    className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl border text-xs font-semibold hover:opacity-85 cursor-pointer"
                  >
                    <Download className="w-4 h-4" />
                    <span>CSV de Usuarios</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleExportNequiCsv}
                    style={{
                      backgroundColor: uiTheme.cardBg,
                      borderColor: uiTheme.border,
                      color: uiTheme.textPrimary,
                    }}
                    className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl border text-xs font-semibold hover:opacity-85 cursor-pointer"
                  >
                    <Download className="w-4 h-4 text-[#DA0081]" />
                    <span>CSV Pagos Nequi</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleExportEmpresasCsv}
                    style={{
                      backgroundColor: uiTheme.cardBg,
                      borderColor: uiTheme.border,
                      color: uiTheme.textPrimary,
                    }}
                    className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl border text-xs font-semibold hover:opacity-85 cursor-pointer"
                  >
                    <Download className="w-4 h-4 text-amber-600" />
                    <span>CSV Empresas</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleExportJson}
                    style={{
                      backgroundColor: uiTheme.cardBg,
                      borderColor: uiTheme.border,
                      color: uiTheme.textPrimary,
                    }}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border text-xs font-semibold hover:opacity-85 cursor-pointer"
                  >
                    <Download className="w-4 h-4" />
                    <span>Respaldo completo JSON</span>
                  </button>

                  <a
                    href="/downloads/StudiosStar.apk"
                    download="StudiosStar.apk"
                    style={{
                      backgroundColor: uiTheme.cardBg,
                      borderColor: uiTheme.border,
                      color: uiTheme.textPrimary,
                    }}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border text-xs font-semibold hover:opacity-85 cursor-pointer"
                  >
                    <Download className="w-4 h-4" style={{ color: uiTheme.accent }} />
                    <span>Descargar APK Android</span>
                  </a>

                  <button
                    type="button"
                    onClick={() =>
                      void copyToClipboard(
                        `${appRootUrl.replace(/\/$/, '')}/downloads/StudiosStar.apk`,
                        'apkUrl'
                      )
                    }
                    style={{
                      backgroundColor: uiTheme.cardBg,
                      borderColor: uiTheme.border,
                      color: uiTheme.textPrimary,
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border text-xs font-medium hover:opacity-85 cursor-pointer"
                  >
                    {copiedKey === 'apkUrl' ? (
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    <span>{copiedKey === 'apkUrl' ? 'Enlace APK copiado' : 'Copiar enlace APK'}</span>
                  </button>
                </div>

                <p className="text-[11px] font-mono-tabular" style={{ color: uiTheme.textMuted }}>
                  Último cambio de configuración: {formatDateTime(appConfig.updatedAt)} · Por{' '}
                  {appConfig.updatedBy || PRIMARY_ADMIN_EMAIL}
                </p>
              </div>
            </div>

            {/* System Diagnostics Strip v5.5 */}
            <div
              style={{ backgroundColor: uiTheme.panelBg, borderColor: uiTheme.border }}
              className="rounded-2xl border p-5 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-editorial text-lg font-semibold inline-flex items-center gap-2">
                  <Activity className="w-4 h-4" style={{ color: uiTheme.accent }} />
                  <span>Diagnóstico en vivo del sistema (v5.5)</span>
                </h2>
                <span className="text-[11px] font-mono-tabular" style={{ color: uiTheme.textMuted }}>
                  Versión publicada: {appConfig.releaseVersion || 'v5.5'}
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 text-xs">
                {[
                  {
                    label: 'Discord Bot / Webhook',
                    value:
                      serverBotState?.discordWebhookConfigured ||
                      serverBotState?.discordBotTokenConfigured
                        ? 'Conectado'
                        : 'Sin credenciales',
                  },
                  {
                    label: 'Autopilot Nequi',
                    value: botConfigDraft.autopilotEnabled
                      ? `Hasta $${(botConfigDraft.maxAutoApproveCop || 0).toLocaleString('es-CO')}`
                      : 'Pausado',
                  },
                  {
                    label: 'Por sincronizar Bot',
                    value: `${pendingReconciliation.length} perfil(es)`,
                  },
                  {
                    label: 'Pagos pendientes',
                    value: `${pendingNequiCount} comprobante(s)`,
                  },
                  {
                    label: 'Solicitudes Empresas',
                    value: `${enterpriseInquiries.length} registro(s)`,
                  },
                  {
                    label: 'Avisos Push activos',
                    value: `${appNotifications.length} publicado(s)`,
                  },
                ].map((diag) => (
                  <div
                    key={diag.label}
                    style={{ backgroundColor: uiTheme.cardBg, borderColor: uiTheme.border }}
                    className="rounded-xl border p-3"
                  >
                    <p className="text-[11px]" style={{ color: uiTheme.textMuted }}>
                      {diag.label}
                    </p>
                    <p className="font-semibold mt-0.5 truncate">{diag.value}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* TAB: NOTIFICACIONES PUSH GLOBALES (v5.5) */}
        {activeTab === 'notificaciones' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <form
              onSubmit={(e) => void handleSendGlobalNotification(e)}
              style={{ backgroundColor: uiTheme.panelBg, borderColor: uiTheme.border }}
              className="lg:col-span-5 rounded-2xl border p-5 space-y-4"
            >
              <div>
                <h2 className="font-editorial text-xl font-semibold inline-flex items-center gap-2">
                  <Bell className="w-5 h-5" style={{ color: uiTheme.accent }} />
                  <span>Enviar Notificación Push Global</span>
                </h2>
                <p className="text-xs mt-0.5" style={{ color: uiTheme.textMuted }}>
                  Llega al Centro de Notificaciones de todos los usuarios conectados y dispara aviso nativo en dispositivos con permiso concedido.
                </p>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="block text-[11px] font-medium mb-1" style={{ color: uiTheme.textMuted }}>
                    Título de la notificación
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={120}
                    value={notifTitle}
                    onChange={(e) => setNotifTitle(e.target.value)}
                    placeholder="Ej. Nuevos planes v5.5 activos en Studios Star"
                    style={{
                      backgroundColor: uiTheme.cardBg,
                      borderColor: uiTheme.border,
                      color: uiTheme.textPrimary,
                    }}
                    className="w-full rounded-xl border px-3 py-2 text-xs focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-medium mb-1" style={{ color: uiTheme.textMuted }}>
                    Mensaje para los usuarios
                  </label>
                  <textarea
                    rows={4}
                    required
                    maxLength={500}
                    value={notifMessage}
                    onChange={(e) => setNotifMessage(e.target.value)}
                    placeholder="Describe novedades, promociones o avisos de mantenimiento..."
                    style={{
                      backgroundColor: uiTheme.cardBg,
                      borderColor: uiTheme.border,
                      color: uiTheme.textPrimary,
                    }}
                    className="w-full rounded-xl border px-3 py-2 text-xs leading-relaxed focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-medium mb-1" style={{ color: uiTheme.textMuted }}>
                      Categoría
                    </label>
                    <select
                      value={notifCategory}
                      onChange={(e) => setNotifCategory(e.target.value as AppNotificationCategory)}
                      style={{
                        backgroundColor: uiTheme.cardBg,
                        borderColor: uiTheme.border,
                        color: uiTheme.textPrimary,
                      }}
                      className="w-full rounded-xl border px-2.5 py-2 text-xs focus:outline-none"
                    >
                      <option value="novedades">Novedades</option>
                      <option value="anuncio">Anuncio</option>
                      <option value="promocion">Promoción / Planes</option>
                      <option value="mantenimiento">Mantenimiento</option>
                      <option value="recordatorio">Recordatorio</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium mb-1" style={{ color: uiTheme.textMuted }}>
                      Abrir módulo al tocar
                    </label>
                    <select
                      value={notifTarget}
                      onChange={(e) => setNotifTarget(e.target.value as AppNotificationTarget)}
                      style={{
                        backgroundColor: uiTheme.cardBg,
                        borderColor: uiTheme.border,
                        color: uiTheme.textPrimary,
                      }}
                      className="w-full rounded-xl border px-2.5 py-2 text-xs focus:outline-none"
                    >
                      <option value="inicio">Inicio</option>
                      <option value="empresas">Ventana Empresas</option>
                      <option value="video">Estudio de Video</option>
                      <option value="animacion">Animación IA</option>
                      <option value="imagen">Estudio de Imagen</option>
                      <option value="redactar">Redacción / Cartas</option>
                      <option value="camara">Cámara</option>
                      <option value="plantillas">Plantillas</option>
                    </select>
                  </div>
                </div>

                <div
                  style={{ backgroundColor: uiTheme.cardBg, borderColor: uiTheme.border }}
                  className="rounded-xl border px-3 py-2.5 space-y-2"
                >
                  <label className="flex items-center justify-between gap-2 text-xs cursor-pointer">
                    <span className="font-semibold">Reenviar también a Discord</span>
                    <input
                      type="checkbox"
                      checked={notifSendDiscord}
                      onChange={(e) => setNotifSendDiscord(e.target.checked)}
                      className="h-4 w-4 cursor-pointer"
                    />
                  </label>
                  {notifSendDiscord && (
                    <label className="flex items-center gap-2 text-[11px] cursor-pointer pt-1 border-t" style={{ borderColor: uiTheme.border }}>
                      <input
                        type="checkbox"
                        checked={notifMentionEveryone}
                        onChange={(e) => setNotifMentionEveryone(e.target.checked)}
                        className="h-3.5 w-3.5 cursor-pointer"
                      />
                      <span className="font-semibold text-indigo-600">Etiquetar @everyone en Discord</span>
                    </label>
                  )}
                </div>

                {notifFeedback && (
                  <p className="text-xs font-medium" style={{ color: uiTheme.accent }}>
                    {notifFeedback}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={notifBusy || !notifTitle.trim() || !notifMessage.trim()}
                  style={{ backgroundColor: uiTheme.accent }}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold text-white hover:opacity-90 cursor-pointer disabled:opacity-50"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{notifBusy ? 'Enviando...' : 'Enviar notificación global'}</span>
                </button>
              </div>
            </form>

            <div
              style={{ backgroundColor: uiTheme.panelBg, borderColor: uiTheme.border }}
              className="lg:col-span-7 rounded-2xl border p-5 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-editorial text-xl font-semibold">
                    Historial de Notificaciones Enviadas ({appNotifications.length})
                  </h3>
                  <p className="text-xs mt-0.5" style={{ color: uiTheme.textMuted }}>
                    Visibles en la campana superior de la app. Puedes eliminar avisos antiguos cuando quieras.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={loadingBotState}
                  onClick={() => void fetchServerBotState()}
                  style={{
                    backgroundColor: uiTheme.cardBg,
                    borderColor: uiTheme.border,
                    color: uiTheme.textPrimary,
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loadingBotState ? 'animate-spin' : ''}`} />
                  <span>Actualizar</span>
                </button>
              </div>

              {appNotifications.length === 0 ? (
                <p className="text-xs" style={{ color: uiTheme.textMuted }}>
                  Aún no hay notificaciones globales publicadas. Usa el formulario para enviar la primera.
                </p>
              ) : (
                <div className="space-y-2.5 max-h-[540px] overflow-y-auto studio-scroll pr-1">
                  {appNotifications.map((item) => (
                    <div
                      key={item.id}
                      style={{ backgroundColor: uiTheme.cardBg, borderColor: uiTheme.border }}
                      className="rounded-xl border p-3.5 space-y-1.5"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="space-y-0.5 min-w-0">
                          <p className="text-xs font-semibold">{item.title}</p>
                          <p className="text-[11px]" style={{ color: uiTheme.textMuted }}>
                            Categoría: {item.category} · Destino: {item.targetSection}
                            {item.alsoSentDiscord ? ' · Enviada a Discord' : ''}
                          </p>
                        </div>
                        <button
                          type="button"
                          disabled={notifBusy}
                          onClick={() => void handleDeleteGlobalNotification(item.id)}
                          aria-label="Eliminar notificación"
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-red-600/10 text-red-600 text-[11px] font-semibold hover:bg-red-600/20 cursor-pointer disabled:opacity-50"
                        >
                          <Trash2 className="w-3 h-3" />
                          <span>Eliminar</span>
                        </button>
                      </div>
                      <p className="text-xs whitespace-pre-line leading-relaxed" style={{ color: uiTheme.textMuted }}>
                        {item.message}
                      </p>
                      <p className="text-[10px] font-mono-tabular" style={{ color: uiTheme.textMuted }}>
                        {new Date(item.createdAt).toLocaleString('es-CO')} · Por {item.createdBy}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB: SOLICITUDES PLAN EMPRESAS ($50.000/mes) */}
        {activeTab === 'empresas' && (
          <div className="space-y-4">
            <div
              style={{ backgroundColor: uiTheme.panelBg, borderColor: uiTheme.border }}
              className="rounded-2xl border p-5 flex flex-wrap items-center justify-between gap-3"
            >
              <div>
                <h2 className="font-editorial text-xl font-semibold inline-flex items-center gap-2">
                  <Building2 className="w-5 h-5" style={{ color: uiTheme.accent }} />
                  <span>Solicitudes Plan Empresas ($50.000 COP / mes)</span>
                </h2>
                <p className="text-xs mt-0.5" style={{ color: uiTheme.textMuted }}>
                  Gestiona las empresas registradas desde Planes o la ventana Empresas y activa su suscripción comercial con un clic.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleExportEmpresasCsv}
                  style={{
                    backgroundColor: uiTheme.cardBg,
                    borderColor: uiTheme.border,
                    color: uiTheme.textPrimary,
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-semibold cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Exportar CSV</span>
                </button>
                <button
                  type="button"
                  disabled={loadingBotState}
                  onClick={() => void fetchServerBotState()}
                  style={{
                    backgroundColor: uiTheme.cardBg,
                    borderColor: uiTheme.border,
                    color: uiTheme.textPrimary,
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-semibold cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loadingBotState ? 'animate-spin' : ''}`} />
                  <span>Actualizar</span>
                </button>
              </div>
            </div>

            {enterpriseFeedback && (
              <div
                style={{ backgroundColor: uiTheme.panelBg, borderColor: uiTheme.accent }}
                className="rounded-xl border px-4 py-2.5 text-xs font-medium"
              >
                {enterpriseFeedback}
              </div>
            )}

            {enterpriseInquiries.length === 0 ? (
              <div
                style={{ backgroundColor: uiTheme.panelBg, borderColor: uiTheme.border }}
                className="rounded-2xl border p-8 text-center text-xs"
              >
                Aún no hay solicitudes del Plan Empresas registradas.
              </div>
            ) : (
              <div className="space-y-3">
                {enterpriseInquiries.map((inq) => {
                  const isBusy = busyEnterpriseId === inq.id;
                  return (
                    <div
                      key={inq.id}
                      style={{
                        backgroundColor: uiTheme.panelBg,
                        borderColor: inq.status === 'activated' ? '#16a34a' : uiTheme.border,
                      }}
                      className="rounded-2xl border p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                    >
                      <div className="space-y-1 text-xs min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-sm">{inq.companyName}</span>
                          <span className="font-semibold" style={{ color: uiTheme.accent }}>
                            · {inq.priceStatus}
                          </span>
                          <span
                            className={`text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-md ${
                              inq.status === 'activated'
                                ? 'bg-emerald-500/15 text-emerald-700'
                                : inq.status === 'contacted'
                                ? 'bg-indigo-500/15 text-indigo-600'
                                : 'bg-amber-500/15 text-amber-700'
                            }`}
                          >
                            {inq.status === 'activated'
                              ? 'Activada'
                              : inq.status === 'contacted'
                              ? 'Contactada'
                              : 'Solicitada'}
                          </span>
                        </div>
                        <p style={{ color: uiTheme.textMuted }}>
                          Correo: <span className="font-medium">{inq.contactEmail}</span>
                          {inq.phone ? ` · Tel: ${inq.phone}` : ''} · Sector: {inq.sector} · Equipo: {inq.teamSize}
                        </p>
                        <p style={{ color: uiTheme.textMuted }}>
                          Meta: {inq.monthlyGoal}
                          {inq.notes ? ` · Nota: ${inq.notes}` : ''}
                        </p>
                        <p className="text-[11px] font-mono-tabular" style={{ color: uiTheme.textMuted }}>
                          UID: {inq.uid} · {new Date(inq.createdAt).toLocaleString('es-CO')}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {inq.status !== 'activated' && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              void handleUpdateEnterpriseInquiryStatus(inq, 'activated', true)
                            }
                            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:opacity-90 cursor-pointer disabled:opacity-50"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>Activar Plan Empresas ($50k)</span>
                          </button>
                        )}
                        {inq.status === 'requested' && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              void handleUpdateEnterpriseInquiryStatus(inq, 'contacted', false)
                            }
                            style={{
                              backgroundColor: uiTheme.cardBg,
                              borderColor: uiTheme.border,
                              color: uiTheme.textPrimary,
                            }}
                            className="px-3 py-2 rounded-xl border text-xs font-semibold cursor-pointer disabled:opacity-50"
                          >
                            Marcar contactada
                          </button>
                        )}
                        {inq.status !== 'requested' && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              void handleUpdateEnterpriseInquiryStatus(inq, 'requested', false)
                            }
                            style={{ color: uiTheme.textMuted }}
                            className="px-2.5 py-1.5 text-[11px] font-medium hover:underline cursor-pointer disabled:opacity-50"
                          >
                            Reabrir
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB 2: AVISOS Y CONTROL */}
        {activeTab === 'avisos' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div
              style={{ backgroundColor: uiTheme.panelBg, borderColor: uiTheme.border }}
              className="lg:col-span-7 rounded-2xl border p-5 sm:p-6 space-y-5"
            >
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h2 className="font-editorial text-xl font-semibold">
                    Anuncio global y notas de versión
                  </h2>
                  <p className="text-xs mt-0.5" style={{ color: uiTheme.textMuted }}>
                    Aparece como franja superior en tiempo real para anunciar novedades o cambios importantes.
                  </p>
                </div>
                <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draftConfig.bannerEnabled}
                    onChange={(e) =>
                      setDraftConfig((prev) => ({ ...prev, bannerEnabled: e.target.checked }))
                    }
                    className="h-4 w-4 accent-current cursor-pointer"
                  />
                  <span>Mostrar aviso</span>
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-medium mb-1" style={{ color: uiTheme.textMuted }}>
                    Tipo de aviso
                  </label>
                  <select
                    value={draftConfig.bannerType}
                    onChange={(e) =>
                      setDraftConfig((prev) => ({
                        ...prev,
                        bannerType: e.target.value as AppConfigBannerType,
                      }))
                    }
                    style={{
                      backgroundColor: uiTheme.cardBg,
                      borderColor: uiTheme.border,
                      color: uiTheme.textPrimary,
                    }}
                    className="w-full rounded-xl border px-3 py-2 text-xs focus:outline-none"
                  >
                    <option value="release">Novedades / Lanzamiento</option>
                    <option value="info">Información general</option>
                    <option value="warning">Aviso importante</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-medium mb-1" style={{ color: uiTheme.textMuted }}>
                    Versión (ej. v5.5)
                  </label>
                  <input
                    type="text"
                    maxLength={40}
                    value={draftConfig.releaseVersion}
                    onChange={(e) =>
                      setDraftConfig((prev) => ({ ...prev, releaseVersion: e.target.value }))
                    }
                    style={{
                      backgroundColor: uiTheme.cardBg,
                      borderColor: uiTheme.border,
                      color: uiTheme.textPrimary,
                    }}
                    className="w-full rounded-xl border px-3 py-2 text-xs font-mono-tabular focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-medium mb-1" style={{ color: uiTheme.textMuted }}>
                    Título del banner
                  </label>
                  <input
                    type="text"
                    maxLength={120}
                    value={draftConfig.bannerTitle}
                    onChange={(e) =>
                      setDraftConfig((prev) => ({ ...prev, bannerTitle: e.target.value }))
                    }
                    style={{
                      backgroundColor: uiTheme.cardBg,
                      borderColor: uiTheme.border,
                      color: uiTheme.textPrimary,
                    }}
                    className="w-full rounded-xl border px-3 py-2 text-xs focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-medium mb-1" style={{ color: uiTheme.textMuted }}>
                  Mensaje breve en el banner superior
                </label>
                <input
                  type="text"
                  maxLength={500}
                  value={draftConfig.bannerMessage}
                  onChange={(e) =>
                    setDraftConfig((prev) => ({ ...prev, bannerMessage: e.target.value }))
                  }
                  style={{
                    backgroundColor: uiTheme.cardBg,
                    borderColor: uiTheme.border,
                    color: uiTheme.textPrimary,
                  }}
                  className="w-full rounded-xl border px-3 py-2 text-xs focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium mb-1" style={{ color: uiTheme.textMuted }}>
                  Lista detallada de novedades (se abre al pulsar «Ver novedades», una mejora por línea)
                </label>
                <textarea
                  rows={5}
                  maxLength={2000}
                  value={draftConfig.releaseNotes}
                  onChange={(e) =>
                    setDraftConfig((prev) => ({ ...prev, releaseNotes: e.target.value }))
                  }
                  style={{
                    backgroundColor: uiTheme.cardBg,
                    borderColor: uiTheme.border,
                    color: uiTheme.textPrimary,
                  }}
                  className="w-full rounded-xl border px-3 py-2.5 text-xs leading-relaxed focus:outline-none"
                />
              </div>
            </div>

            <div
              style={{ backgroundColor: uiTheme.panelBg, borderColor: uiTheme.border }}
              className="lg:col-span-5 rounded-2xl border p-5 sm:p-6 space-y-5 flex flex-col justify-between"
            >
              <div className="space-y-5">
                <div>
                  <h2 className="font-editorial text-xl font-semibold">
                    Mantenimiento y módulos del estudio
                  </h2>
                  <p className="text-xs mt-0.5" style={{ color: uiTheme.textMuted }}>
                    Activa o desactiva herramientas globales en tiempo real sin necesidad de recompilar.
                  </p>
                </div>

                <div className="space-y-2.5">
                  {[
                    {
                      key: 'aiGlobalEnabled' as const,
                      label: 'IA INCOGNIT global',
                      desc: 'Habilita o pausa INCOGNIT y la Alianza IA para todos los usuarios.',
                    },
                    {
                      key: 'imageStudioEnabled' as const,
                      label: 'Estudio de edición de imágenes',
                      desc: 'Muestra la pestaña «Imagen» en la barra de navegación.',
                    },
                    {
                      key: 'cloudPublishEnabled' as const,
                      label: 'Publicación de cartas en la nube',
                      desc: 'Permite crear nuevos enlaces con seguimiento y lectura.',
                    },
                  ].map((toggle) => (
                    <label
                      key={toggle.key}
                      style={{ backgroundColor: uiTheme.cardBg, borderColor: uiTheme.border }}
                      className="flex items-start justify-between gap-3 rounded-xl border p-3.5 cursor-pointer"
                    >
                      <div>
                        <p className="text-xs font-semibold">{toggle.label}</p>
                        <p className="text-[11px] mt-0.5" style={{ color: uiTheme.textMuted }}>
                          {toggle.desc}
                        </p>
                      </div>
                      <input
                        type="checkbox"
                        checked={draftConfig[toggle.key]}
                        onChange={(e) =>
                          setDraftConfig((prev) => ({ ...prev, [toggle.key]: e.target.checked }))
                        }
                        className="mt-0.5 h-4 w-4 cursor-pointer shrink-0"
                      />
                    </label>
                  ))}
                </div>

                <div
                  style={{ backgroundColor: uiTheme.cardBg, borderColor: uiTheme.border }}
                  className="rounded-xl border p-3.5 space-y-2.5"
                >
                  <label className="flex items-center justify-between gap-3 cursor-pointer">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold">
                      <Wrench className="w-3.5 h-3.5 text-amber-600" />
                      <span>Modo mantenimiento del taller</span>
                    </span>
                    <input
                      type="checkbox"
                      checked={draftConfig.maintenanceMode}
                      onChange={(e) =>
                        setDraftConfig((prev) => ({
                          ...prev,
                          maintenanceMode: e.target.checked,
                        }))
                      }
                      className="h-4 w-4 cursor-pointer"
                    />
                  </label>
                  <textarea
                    rows={2}
                    maxLength={400}
                    value={draftConfig.maintenanceMessage}
                    onChange={(e) =>
                      setDraftConfig((prev) => ({
                        ...prev,
                        maintenanceMessage: e.target.value,
                      }))
                    }
                    placeholder="Mensaje para los visitantes durante el mantenimiento..."
                    style={{
                      backgroundColor: uiTheme.panelBg,
                      borderColor: uiTheme.border,
                      color: uiTheme.textPrimary,
                    }}
                    className="w-full rounded-xl border px-3 py-2 text-xs focus:outline-none"
                  />
                </div>
              </div>

              <div className="space-y-3 pt-2">
                <div
                  style={{ backgroundColor: uiTheme.cardBg, borderColor: uiTheme.border }}
                  className="rounded-xl border px-3.5 py-2.5 space-y-2"
                >
                  <label className="flex items-center justify-between gap-3 cursor-pointer">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold">Notificar también en el servidor de Discord</p>
                      <p className="text-[11px]" style={{ color: uiTheme.textMuted }}>
                        Envía automáticamente este aviso de {draftConfig.maintenanceMode ? 'mantenimiento' : 'novedades'} al canal al guardar.
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      checked={notifyDiscordOnSave}
                      onChange={(e) => setNotifyDiscordOnSave(e.target.checked)}
                      className="h-4 w-4 cursor-pointer shrink-0"
                    />
                  </label>
                  {notifyDiscordOnSave && (
                    <label className="flex items-center gap-2 text-[11px] cursor-pointer pt-1 border-t" style={{ borderColor: uiTheme.border }}>
                      <input
                        type="checkbox"
                        checked={notifyDiscordEveryone}
                        onChange={(e) => setNotifyDiscordEveryone(e.target.checked)}
                        className="h-3.5 w-3.5 cursor-pointer"
                      />
                      <span className="font-medium text-indigo-600">
                        Etiquetar a todos (@everyone) en el servidor
                      </span>
                    </label>
                  )}
                </div>

                {configFeedback && (
                  <p className="text-xs font-medium" style={{ color: uiTheme.accent }}>
                    {configFeedback}
                  </p>
                )}
                <button
                  type="button"
                  disabled={savingConfig}
                  onClick={() => void handleSaveConfig()}
                  style={{ backgroundColor: uiTheme.accent }}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold text-white hover:opacity-90 disabled:opacity-50 cursor-pointer"
                >
                  <Save className="w-4 h-4" />
                  <span>{savingConfig ? 'Guardando cambios...' : 'Guardar cambios en vivo'}</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: CARTAS EN LA NUBE */}
        {activeTab === 'cartas' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="relative flex-1 min-w-[240px] max-w-md">
                <Search
                  className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2"
                  style={{ color: uiTheme.textMuted }}
                />
                <input
                  type="text"
                  value={letterSearch}
                  onChange={(e) => setLetterSearch(e.target.value)}
                  placeholder="Buscar por título, destinatario, remitente o ID..."
                  style={{
                    backgroundColor: uiTheme.panelBg,
                    borderColor: uiTheme.border,
                    color: uiTheme.textPrimary,
                  }}
                  className="w-full rounded-xl border pl-9 pr-3 py-2 text-xs focus:outline-none"
                />
              </div>

              <div className="flex items-center gap-1.5">
                {(
                  [
                    { id: 'all', label: 'Todas' },
                    { id: 'opened', label: 'Abiertas' },
                    { id: 'sent', label: 'Sin abrir' },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setLetterFilter(f.id)}
                    style={{
                      backgroundColor:
                        letterFilter === f.id ? uiTheme.accent : uiTheme.panelBg,
                      borderColor:
                        letterFilter === f.id ? uiTheme.accent : uiTheme.border,
                      color: letterFilter === f.id ? '#FFFFFF' : uiTheme.textPrimary,
                    }}
                    className="px-3 py-1.5 rounded-xl border text-xs font-medium cursor-pointer"
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            {filteredLetters.length === 0 ? (
              <div
                style={{ backgroundColor: uiTheme.panelBg, borderColor: uiTheme.border }}
                className="rounded-2xl border p-8 text-center text-xs"
              >
                No hay cartas que coincidan con el filtro actual.
              </div>
            ) : (
              <div className="space-y-3">
                {filteredLetters.map((item) => {
                  const isOpened = item.status === 'opened';
                  const shareUrl = buildRemoteLetterShareUrl(item.letterId);
                  const isConfirmingDelete = confirmDeleteId === item.letterId;
                  const isBusy = busyLetterId === item.letterId;

                  return (
                    <div
                      key={item.letterId}
                      style={{ backgroundColor: uiTheme.panelBg, borderColor: uiTheme.border }}
                      className="rounded-2xl border p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-editorial text-lg font-semibold truncate">
                            {item.title}
                          </h3>
                          <span
                            className={`inline-flex items-center gap-1 text-[11px] font-semibold ${
                              isOpened ? 'text-emerald-600' : 'text-amber-600'
                            }`}
                          >
                            {isOpened ? (
                              <Eye className="w-3.5 h-3.5" />
                            ) : (
                              <EyeOff className="w-3.5 h-3.5" />
                            )}
                            <span>{isOpened ? `Abierta (${item.openCount})` : 'Sin abrir'}</span>
                          </span>
                        </div>
                        <p className="text-xs" style={{ color: uiTheme.textMuted }}>
                          Para {item.recipient} · De {item.sender} · ID:{' '}
                          <span className="font-mono-tabular">{item.letterId}</span> · Actualizada:{' '}
                          <span className="font-mono-tabular">{formatDateTime(item.updatedAt)}</span>
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => onPreviewRemoteLetter(item)}
                          style={{
                            backgroundColor: uiTheme.softControlBg,
                            color: uiTheme.textPrimary,
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer hover:opacity-85"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Vista previa</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => onEditRemoteLetter(item)}
                          style={{ backgroundColor: uiTheme.accent }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-white cursor-pointer hover:opacity-90"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>Editar en taller</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => void copyToClipboard(shareUrl, `l_${item.letterId}`)}
                          style={{
                            borderColor: uiTheme.border,
                            color: uiTheme.textPrimary,
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-medium cursor-pointer"
                        >
                          {copiedKey === `l_${item.letterId}` ? (
                            <Check className="w-3.5 h-3.5 text-emerald-600" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                          <span>{copiedKey === `l_${item.letterId}` ? 'Copiado' : 'Enlace'}</span>
                        </button>

                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleResetTracking(item.letterId)}
                          title="Reiniciar contador de aperturas a 0"
                          style={{
                            borderColor: uiTheme.border,
                            color: uiTheme.textMuted,
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-medium cursor-pointer hover:opacity-80 disabled:opacity-50"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>Reiniciar</span>
                        </button>

                        {isConfirmingDelete ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleDeleteLetterConfirmed(item.letterId)}
                              className="px-2.5 py-1.5 rounded-lg bg-red-600 text-white text-xs font-semibold cursor-pointer"
                            >
                              Confirmar
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              style={{ color: uiTheme.textMuted }}
                              className="px-2 py-1.5 text-xs cursor-pointer"
                            >
                              Cancelar
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(item.letterId)}
                            aria-label="Eliminar carta"
                            style={{ color: uiTheme.textMuted }}
                            className="p-1.5 rounded-lg hover:text-red-600 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB 4: USUARIOS Y ADMINS */}
        {activeTab === 'usuarios' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Registered Users */}
            <div className="lg:col-span-7 space-y-4">
              <div className="relative">
                <Search
                  className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2"
                  style={{ color: uiTheme.textMuted }}
                />
                <input
                  type="text"
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  placeholder="Buscar cuenta por nombre, correo o UID..."
                  style={{
                    backgroundColor: uiTheme.panelBg,
                    borderColor: uiTheme.border,
                    color: uiTheme.textPrimary,
                  }}
                  className="w-full rounded-xl border pl-9 pr-3 py-2 text-xs focus:outline-none"
                />
              </div>

              <div className="space-y-2.5">
                {filteredUsers.map((u) => {
                  const userPlanId: PlanId = u.planId ?? 'basico';
                  const userPlanMeta = STUDIO_PLANS[userPlanId];
                  const isPlanBusy = busyPlanUid === u.uid;
                  return (
                    <div
                      key={u.uid}
                      style={{ backgroundColor: uiTheme.panelBg, borderColor: uiTheme.border }}
                      className="rounded-xl border p-3.5 space-y-2.5"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <p className="text-xs font-semibold truncate">{u.displayName}</p>
                            <span
                              style={{
                                backgroundColor: uiTheme.softControlBg,
                                color: uiTheme.accent,
                              }}
                              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-semibold"
                            >
                              <Crown className="w-2.5 h-2.5" />
                              <span>{userPlanMeta.name}</span>
                            </span>
                            {u.requestedPlanId && u.requestedPlanId !== userPlanId && (
                              <span className="px-1.5 py-0.5 rounded-md bg-amber-500/15 text-amber-600 text-[10px] font-semibold">
                                Solicitó {STUDIO_PLANS[u.requestedPlanId].name}
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] truncate" style={{ color: uiTheme.textMuted }}>
                            {u.email || 'Sin correo'} · Última actividad:{' '}
                            <span className="font-mono-tabular">{formatDateTime(u.updatedAt)}</span>
                          </p>
                          <p className="text-[11px]" style={{ color: uiTheme.textMuted }}>
                            Videos IA mes ({u.aiVideosMonthKey || 'actual'}):{' '}
                            <span className="font-mono-tabular font-semibold">
                              {u.aiVideosUsed ?? 0}
                              {userPlanMeta.monthlyVideoLimit !== null
                                ? ` / ${userPlanMeta.monthlyVideoLimit}`
                                : ' / ∞'}
                            </span>{' '}
                            · Términos:{' '}
                            {u.acceptedTermsVersion
                              ? `Aceptados (${u.acceptedTermsVersion})`
                              : 'Pendiente'}
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            setNewAdminUid(u.uid);
                            setNewAdminEmail(u.email);
                            void copyToClipboard(u.uid, `uid_${u.uid}`);
                          }}
                          style={{
                            backgroundColor: uiTheme.softControlBg,
                            color: uiTheme.textPrimary,
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-medium cursor-pointer shrink-0"
                        >
                          {copiedKey === `uid_${u.uid}` ? (
                            <Check className="w-3 h-3 text-emerald-600" />
                          ) : (
                            <Copy className="w-3 h-3" />
                          )}
                          <span>{copiedKey === `uid_${u.uid}` ? 'UID copiado' : 'Copiar UID'}</span>
                        </button>
                      </div>

                      {/* Admin Plan Activation Controls */}
                      <div
                        style={{ borderColor: uiTheme.border }}
                        className="pt-2 border-t flex flex-wrap items-center justify-between gap-2"
                      >
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-[10px] font-medium" style={{ color: uiTheme.textMuted }}>
                            Plan:
                          </span>
                          {ALL_ASSIGNABLE_PLANS.map((pl) => {
                            const active = pl.id === userPlanId;
                            return (
                              <button
                                key={pl.id}
                                type="button"
                                disabled={isPlanBusy || active}
                                onClick={async () => {
                                  setBusyPlanUid(u.uid);
                                  setAdminActionMsg(null);
                                  try {
                                    await adminUpdateUserPlan(u.uid, pl.id, false);
                                    setAdminActionMsg(
                                      `Plan de ${u.displayName} actualizado a ${pl.name} (${pl.priceLabel}).`
                                    );
                                  } catch (err) {
                                    setAdminActionMsg(
                                      err instanceof Error
                                        ? err.message
                                        : 'No se pudo actualizar el plan.'
                                    );
                                  } finally {
                                    setBusyPlanUid(null);
                                  }
                                }}
                                style={{
                                  backgroundColor: active ? uiTheme.accent : uiTheme.softControlBg,
                                  color: active ? '#FFFFFF' : uiTheme.textPrimary,
                                }}
                                className="px-2 py-1 rounded-md text-[10px] font-semibold cursor-pointer disabled:opacity-60"
                              >
                                {pl.name}
                              </button>
                            );
                          })}
                        </div>

                        <button
                          type="button"
                          disabled={isPlanBusy}
                          onClick={async () => {
                            setBusyPlanUid(u.uid);
                            setAdminActionMsg(null);
                            try {
                              await adminUpdateUserPlan(u.uid, userPlanId, true);
                              setAdminActionMsg(
                                `Contador mensual de ${u.displayName} reiniciado a 0.`
                              );
                            } catch (err) {
                              setAdminActionMsg(
                                err instanceof Error
                                  ? err.message
                                  : 'No se pudo reiniciar el contador.'
                              );
                            } finally {
                              setBusyPlanUid(null);
                            }
                          }}
                          style={{ color: uiTheme.textMuted }}
                          className="text-[10px] font-medium hover:underline cursor-pointer disabled:opacity-50"
                        >
                          Reiniciar mes
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Delegated Admins */}
            <div className="lg:col-span-5 space-y-4">
              <div
                style={{ backgroundColor: uiTheme.panelBg, borderColor: uiTheme.border }}
                className="rounded-2xl border p-5 space-y-4"
              >
                <div>
                  <h2 className="font-editorial text-xl font-semibold">Administradores</h2>
                  <p className="text-xs mt-0.5" style={{ color: uiTheme.textMuted }}>
                    La cuenta propietaria tiene acceso permanente. Puedes delegar acceso usando el UID de cualquier usuario verificado.
                  </p>
                </div>

                <div
                  style={{ backgroundColor: uiTheme.cardBg, borderColor: uiTheme.accent }}
                  className="rounded-xl border p-3 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold truncate">{PRIMARY_ADMIN_EMAIL}</p>
                    <p className="text-[11px]" style={{ color: uiTheme.accent }}>
                      Propietario principal
                    </p>
                  </div>
                  <Shield className="w-4 h-4 shrink-0" style={{ color: uiTheme.accent }} />
                </div>

                {adminsList.length > 0 && (
                  <div className="space-y-2">
                    {adminsList.map((adm) => (
                      <div
                        key={adm.uid}
                        style={{ backgroundColor: uiTheme.cardBg, borderColor: uiTheme.border }}
                        className="rounded-xl border p-3 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-semibold truncate">
                            {adm.email || adm.uid}
                          </p>
                          <p className="text-[11px]" style={{ color: uiTheme.textMuted }}>
                            {adm.label} · UID: <span className="font-mono-tabular">{adm.uid}</span>
                          </p>
                        </div>
                        <button
                          type="button"
                          disabled={adminBusy}
                          onClick={() => void handleRemoveDelegate(adm.uid)}
                          aria-label="Quitar administrador"
                          style={{ color: uiTheme.textMuted }}
                          className="p-1.5 rounded-lg hover:text-red-600 cursor-pointer shrink-0"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                <form
                  onSubmit={handleAddDelegate}
                  style={{ borderColor: uiTheme.border }}
                  className="pt-3 border-t space-y-2.5"
                >
                  <p className="text-xs font-semibold">Agregar administrador delegado</p>
                  <input
                    type="text"
                    required
                    value={newAdminUid}
                    onChange={(e) => setNewAdminUid(e.target.value)}
                    placeholder="UID de Firebase Auth del usuario"
                    style={{
                      backgroundColor: uiTheme.cardBg,
                      borderColor: uiTheme.border,
                      color: uiTheme.textPrimary,
                    }}
                    className="w-full rounded-xl border px-3 py-2 text-xs font-mono-tabular focus:outline-none"
                  />
                  <input
                    type="email"
                    required
                    value={newAdminEmail}
                    onChange={(e) => setNewAdminEmail(e.target.value)}
                    placeholder="Correo electrónico del usuario"
                    style={{
                      backgroundColor: uiTheme.cardBg,
                      borderColor: uiTheme.border,
                      color: uiTheme.textPrimary,
                    }}
                    className="w-full rounded-xl border px-3 py-2 text-xs focus:outline-none"
                  />
                  <input
                    type="text"
                    required
                    value={newAdminLabel}
                    onChange={(e) => setNewAdminLabel(e.target.value)}
                    placeholder="Rol (ej. Moderador)"
                    style={{
                      backgroundColor: uiTheme.cardBg,
                      borderColor: uiTheme.border,
                      color: uiTheme.textPrimary,
                    }}
                    className="w-full rounded-xl border px-3 py-2 text-xs focus:outline-none"
                  />

                  {adminActionMsg && (
                    <p className="text-xs font-medium" style={{ color: uiTheme.accent }}>
                      {adminActionMsg}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={adminBusy}
                    style={{ backgroundColor: uiTheme.accent }}
                    className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-white hover:opacity-90 disabled:opacity-50 cursor-pointer"
                  >
                    <UserPlus className="w-4 h-4" />
                    <span>{adminBusy ? 'Guardando...' : 'Autorizar administrador'}</span>
                  </button>
                </form>
              </div>
            </div>
          </div>
        )}
        {/* TAB 6: BOT AUTOPILOT & DISCORD */}
        {activeTab === 'bots' && (
          <div className="space-y-6">
            {/* Bot Summary Header */}
            <div
              style={{ backgroundColor: uiTheme.panelBg, borderColor: uiTheme.border }}
              className="rounded-2xl border p-5 flex flex-wrap items-center justify-between gap-4"
            >
              <div className="space-y-1">
                <h2 className="font-editorial text-xl font-semibold inline-flex items-center gap-2">
                  <Bot className="w-5 h-5" style={{ color: uiTheme.accent }} />
                  <span>Bot Autopilot + Servidor Discord (v5.5)</span>
                </h2>
                <p className="text-xs" style={{ color: uiTheme.textMuted }}>
                  El Bot responde consultas en la app y Discord, programa envíos de novedades o mantenimiento al servidor ({OFFICIAL_DISCORD_LABEL}), valida comprobantes Nequi y modera cartas automáticamente.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <a
                  href={serverBotState?.discordInviteUrl || OFFICIAL_DISCORD_INVITE_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 text-white text-xs font-semibold hover:opacity-90 whitespace-nowrap"
                >
                  <Users className="w-3.5 h-3.5" />
                  <span>Abrir canal Discord</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
                <button
                  type="button"
                  disabled={loadingBotState}
                  onClick={() => void fetchServerBotState()}
                  style={{
                    backgroundColor: uiTheme.cardBg,
                    borderColor: uiTheme.border,
                    color: uiTheme.textPrimary,
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-semibold hover:opacity-85 cursor-pointer disabled:opacity-50 whitespace-nowrap"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loadingBotState ? 'animate-spin' : ''}`} />
                  <span>Actualizar estado</span>
                </button>
              </div>
            </div>

            {botFeedback && (
              <div
                style={{ backgroundColor: uiTheme.panelBg, borderColor: uiTheme.accent }}
                className="rounded-xl border px-4 py-3 text-xs font-medium flex items-center gap-2"
              >
                <CheckCircle2 className="w-4 h-4 shrink-0" style={{ color: uiTheme.accent }} />
                <span>{botFeedback}</span>
              </div>
            )}

            {/* Pending Firestore Reconciliations */}
            {pendingReconciliation.length > 0 && (
              <div
                style={{ backgroundColor: uiTheme.panelBg, borderColor: uiTheme.accent }}
                className="rounded-2xl border-2 p-5 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold">
                      {pendingReconciliation.length} activación(es) Nequi aprobada(s) por Bot sin sincronizar en Firestore
                    </p>
                    <p className="text-xs" style={{ color: uiTheme.textMuted }}>
                      Los usuarios ya disfrutan del plan en vivo; pulsa sincronizar para reflejarlo también en sus perfiles de Firestore.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={reconcilingBots}
                    onClick={() => void handleReconcilePendingBots(pendingReconciliation)}
                    style={{ backgroundColor: uiTheme.accent }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-white text-xs font-semibold hover:opacity-90 cursor-pointer disabled:opacity-50"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>
                      {reconcilingBots ? 'Sincronizando...' : 'Sincronizar todo en Firestore'}
                    </span>
                  </button>
                </div>

                <div className="space-y-2 pt-1">
                  {pendingReconciliation.map((item) => (
                    <div
                      key={item.paymentId}
                      style={{ backgroundColor: uiTheme.cardBg, borderColor: uiTheme.border }}
                      className="rounded-xl border px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
                    >
                      <div>
                        <span className="font-semibold">{item.userName}</span>{' '}
                        <span style={{ color: uiTheme.textMuted }}>
                          · {STUDIO_PLANS[item.planId].name} (COP ${item.amountCop.toLocaleString('es-CO')}) · Ref{' '}
                          <span className="font-mono-tabular">{item.referenceCode}</span> · Tel{' '}
                          <span className="font-mono-tabular">{item.senderPhone}</span>
                        </span>
                      </div>
                      <button
                        type="button"
                        disabled={reconcilingBots}
                        onClick={() => void handleReconcilePendingBots([item])}
                        style={{ color: uiTheme.accent }}
                        className="font-semibold hover:underline cursor-pointer disabled:opacity-50"
                      >
                        Sincronizar ahora
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Autopilot Rules Form */}
              <form
                onSubmit={(e) => void handleSaveBotConfig(e)}
                style={{ backgroundColor: uiTheme.panelBg, borderColor: uiTheme.border }}
                className="lg:col-span-5 rounded-2xl border p-5 space-y-4"
              >
                <div>
                  <h3 className="font-editorial text-xl font-semibold">
                    Reglas del Bot Autopilot
                  </h3>
                  <p className="text-xs mt-0.5" style={{ color: uiTheme.textMuted }}>
                    Controla qué tareas aprueba automáticamente mientras estás desconectado.
                  </p>
                </div>

                <div className="space-y-2.5">
                  {[
                    {
                      key: 'autopilotEnabled' as const,
                      label: 'Modo Ausente / Autopilot general',
                      desc: 'Activa la autonomía del Bot para aprobar solicitudes y mostrar aviso de atención.',
                    },
                    {
                      key: 'autoApproveNequi' as const,
                      label: 'Auto-aprobar comprobantes Nequi válidos',
                      desc: 'Valida formato, antirrepetición y filtro IA antes de activar Star Pro / Elite.',
                    },
                    {
                      key: 'autoModerateLetters' as const,
                      label: 'Auto-moderar cartas publicadas',
                      desc: 'Revisa títulos y destinatarios para aprobar cartas seguras al instante.',
                    },
                    {
                      key: 'discordBotEnabled' as const,
                      label: 'Bot de Discord y consultas en app',
                      desc: 'Responde /consulta, /planes, /musica, /novedades y /estado en Discord y en el cajón Consultas.',
                    },
                  ].map((item) => (
                    <label
                      key={item.key}
                      style={{ backgroundColor: uiTheme.cardBg, borderColor: uiTheme.border }}
                      className="flex items-start justify-between gap-3 rounded-xl border p-3 cursor-pointer"
                    >
                      <div>
                        <p className="text-xs font-semibold">{item.label}</p>
                        <p className="text-[11px] mt-0.5" style={{ color: uiTheme.textMuted }}>
                          {item.desc}
                        </p>
                      </div>
                      <input
                        type="checkbox"
                        checked={botConfigDraft[item.key]}
                        onChange={(e) =>
                          setBotConfigDraft((prev) => ({
                            ...prev,
                            [item.key]: e.target.checked,
                          }))
                        }
                        className="mt-0.5 h-4 w-4 cursor-pointer shrink-0"
                      />
                    </label>
                  ))}
                </div>

                <div>
                  <label className="block text-[11px] font-medium mb-1" style={{ color: uiTheme.textMuted }}>
                    Tope máximo COP por aprobación automática Nequi
                  </label>
                  <select
                    value={botConfigDraft.maxAutoApproveCop}
                    onChange={(e) =>
                      setBotConfigDraft((prev) => ({
                        ...prev,
                        maxAutoApproveCop: Number(e.target.value),
                      }))
                    }
                    style={{
                      backgroundColor: uiTheme.cardBg,
                      borderColor: uiTheme.border,
                      color: uiTheme.textPrimary,
                    }}
                    className="w-full rounded-xl border px-3 py-2 text-xs focus:outline-none"
                  >
                    <option value={0}>Solo registrar (COP $0 · Revisión manual)</option>
                    <option value={10000}>Hasta Star Pro (COP $10.000)</option>
                    <option value={15000}>Hasta Sonido / Cartas VIP (COP $15.000)</option>
                    <option value={25000}>Hasta Star Elite (COP $25.000)</option>
                    <option value={29990}>Hasta Video &amp; Clips (COP $29.990)</option>
                    <option value={40000}>Hasta Animación IA (COP $40.000)</option>
                    <option value={50000}>Hasta Plan Empresas (COP $50.000)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-medium mb-1" style={{ color: uiTheme.textMuted }}>
                    Mensaje de ausencia mostrado en Discord y Consultas
                  </label>
                  <textarea
                    rows={3}
                    maxLength={400}
                    value={botConfigDraft.awayMessage}
                    onChange={(e) =>
                      setBotConfigDraft((prev) => ({
                        ...prev,
                        awayMessage: e.target.value,
                      }))
                    }
                    style={{
                      backgroundColor: uiTheme.cardBg,
                      borderColor: uiTheme.border,
                      color: uiTheme.textPrimary,
                    }}
                    className="w-full rounded-xl border px-3 py-2 text-xs leading-relaxed focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={savingBotConfig}
                  style={{ backgroundColor: uiTheme.accent }}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold text-white hover:opacity-90 cursor-pointer disabled:opacity-50"
                >
                  <Save className="w-4 h-4" />
                  <span>{savingBotConfig ? 'Guardando políticas...' : 'Guardar configuración del Bot'}</span>
                </button>
              </form>

              {/* Discord Channel Invite & Scheduler for Novedades / Mantenimiento / Anuncios */}
              <div className="lg:col-span-7 space-y-5">
                <div
                  style={{ backgroundColor: uiTheme.panelBg, borderColor: uiTheme.border }}
                  className="rounded-2xl border p-5 space-y-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <h3 className="font-editorial text-xl font-semibold inline-flex items-center gap-2">
                        <CalendarClock className="w-4 h-4 text-indigo-600" />
                        <span>Programar Novedades y Mantenimiento en Discord</span>
                      </h3>
                      <p className="text-xs mt-0.5" style={{ color: uiTheme.textMuted }}>
                        Envía al instante o programa fecha y hora para publicar en tu servidor vía Webhook o Bot API.
                      </p>
                    </div>
                  </div>

                  {/* Official Discord Server Invite Card */}
                  <div
                    style={{ backgroundColor: uiTheme.cardBg, borderColor: uiTheme.border }}
                    className="rounded-xl border p-3 flex flex-wrap items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="text-[11px] font-medium" style={{ color: uiTheme.textMuted }}>
                        Invitación oficial al canal de Discord
                      </p>
                      <p className="font-mono-tabular text-xs truncate font-semibold text-indigo-600">
                        {serverBotState?.discordInviteUrl || OFFICIAL_DISCORD_INVITE_URL}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          void copyToClipboard(
                            serverBotState?.discordInviteUrl || OFFICIAL_DISCORD_INVITE_URL,
                            'discordInvite'
                          )
                        }
                        style={{
                          backgroundColor: uiTheme.softControlBg,
                          color: uiTheme.textPrimary,
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-semibold cursor-pointer"
                      >
                        {copiedKey === 'discordInvite' ? (
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                        <span>{copiedKey === 'discordInvite' ? 'Copiado' : 'Copiar'}</span>
                      </button>
                      <a
                        href={serverBotState?.discordInviteUrl || OFFICIAL_DISCORD_INVITE_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-indigo-600 text-white text-[11px] font-semibold hover:opacity-90"
                      >
                        <span>Unirse</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  </div>

                  {/* Quick Prefill Templates */}
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[11px] font-medium" style={{ color: uiTheme.textMuted }}>
                      Plantillas rápidas:
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setSchedKind('novedades');
                        setSchedMentionEveryone(true);
                        setSchedTitle(`Actualización ${draftConfig.releaseVersion || 'Studios Star v5.5'} · Precios oficiales, Permisos y Push`);
                        setSchedMessage(
                          draftConfig.releaseNotes?.trim() ||
                            '• Precios oficiales COP: Plan Empresas $50.000/mes, Animación IA $40.000/mes, Video & Clips $29.990/mes, Sonido $15.000/mes y Cartas $15.000/mes.\n• Nuevos permisos de Notificaciones, Cámara y Almacenamiento para la app y Android APK.\n• Centro de Notificaciones enviables y Consola Admin v5.5 ampliada.'
                        );
                      }}
                      style={{
                        backgroundColor: uiTheme.cardBg,
                        borderColor: uiTheme.border,
                        color: uiTheme.textPrimary,
                      }}
                      className="px-2.5 py-1 rounded-lg border text-[11px] font-semibold hover:opacity-85 cursor-pointer"
                    >
                      Update v5.5 (@everyone)
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSchedKind('mantenimiento');
                        setSchedTitle('App en mantenimiento · Studios Star');
                        setSchedMessage(
                          draftConfig.maintenanceMessage?.trim() ||
                            'La app entrará en mantenimiento breve para mejorar el estudio de video y servidores. Volvemos en pocos minutos.'
                        );
                      }}
                      style={{
                        backgroundColor: uiTheme.cardBg,
                        borderColor: uiTheme.border,
                        color: uiTheme.textPrimary,
                      }}
                      className="px-2.5 py-1 rounded-lg border text-[11px] font-semibold hover:opacity-85 cursor-pointer"
                    >
                      App en mantenimiento
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSchedKind('anuncio');
                        setSchedTitle('Studios Star v5.5 ya está en línea');
                        setSchedMessage(
                          'El mantenimiento finalizó correctamente. Ya puedes entrar al taller, activar notificaciones, revisar los planes v5.5 y crear campañas o cartas.'
                        );
                      }}
                      style={{
                        backgroundColor: uiTheme.cardBg,
                        borderColor: uiTheme.border,
                        color: uiTheme.textPrimary,
                      }}
                      className="px-2.5 py-1 rounded-lg border text-[11px] font-semibold hover:opacity-85 cursor-pointer"
                    >
                      App en línea
                    </button>
                  </div>

                  {/* Schedule Form */}
                  <form onSubmit={(e) => void handleScheduleDiscordAnnouncement(e)} className="space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <div>
                        <label
                          className="block text-[11px] font-medium mb-1"
                          style={{ color: uiTheme.textMuted }}
                        >
                          Tipo de aviso
                        </label>
                        <select
                          value={schedKind}
                          onChange={(e) =>
                            setSchedKind(e.target.value as DiscordAnnouncementKind)
                          }
                          style={{
                            backgroundColor: uiTheme.cardBg,
                            borderColor: uiTheme.border,
                            color: uiTheme.textPrimary,
                          }}
                          className="w-full rounded-lg border px-2.5 py-2 text-xs focus:outline-none"
                        >
                          <option value="novedades">Novedades</option>
                          <option value="mantenimiento">App en mantenimiento</option>
                          <option value="anuncio">Anuncio general</option>
                        </select>
                      </div>

                      <div className="sm:col-span-2">
                        <label
                          className="block text-[11px] font-medium mb-1"
                          style={{ color: uiTheme.textMuted }}
                        >
                          Título del mensaje en Discord
                        </label>
                        <input
                          type="text"
                          value={schedTitle}
                          onChange={(e) => setSchedTitle(e.target.value)}
                          maxLength={140}
                          placeholder="Ej. App en mantenimiento programado"
                          style={{
                            backgroundColor: uiTheme.cardBg,
                            borderColor: uiTheme.border,
                            color: uiTheme.textPrimary,
                          }}
                          className="w-full rounded-lg border px-3 py-2 text-xs focus:outline-none"
                        />
                      </div>
                    </div>

                    <div>
                      <label
                        className="block text-[11px] font-medium mb-1"
                        style={{ color: uiTheme.textMuted }}
                      >
                        Contenido del anuncio o novedades
                      </label>
                      <textarea
                        rows={3}
                        maxLength={1500}
                        value={schedMessage}
                        onChange={(e) => setSchedMessage(e.target.value)}
                        placeholder="Describe las novedades, hora del mantenimiento o el anuncio para la comunidad..."
                        style={{
                          backgroundColor: uiTheme.cardBg,
                          borderColor: uiTheme.border,
                          color: uiTheme.textPrimary,
                        }}
                        className="w-full rounded-xl border px-3 py-2 text-xs leading-relaxed focus:outline-none"
                      />
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setSchedMode('now')}
                          style={{
                            backgroundColor: schedMode === 'now' ? uiTheme.accent : uiTheme.cardBg,
                            borderColor: schedMode === 'now' ? uiTheme.accent : uiTheme.border,
                            color: schedMode === 'now' ? '#FFFFFF' : uiTheme.textPrimary,
                          }}
                          className="px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer whitespace-nowrap"
                        >
                          Enviar ahora
                        </button>
                        <button
                          type="button"
                          onClick={() => setSchedMode('later')}
                          style={{
                            backgroundColor: schedMode === 'later' ? uiTheme.accent : uiTheme.cardBg,
                            borderColor: schedMode === 'later' ? uiTheme.accent : uiTheme.border,
                            color: schedMode === 'later' ? '#FFFFFF' : uiTheme.textPrimary,
                          }}
                          className="px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer whitespace-nowrap"
                        >
                          Programar fecha y hora
                        </button>
                      </div>

                      <div className="flex flex-wrap items-center gap-3">
                        <label className="inline-flex items-center gap-1.5 text-[11px] cursor-pointer">
                          <input
                            type="checkbox"
                            checked={schedMentionEveryone}
                            onChange={(e) => setSchedMentionEveryone(e.target.checked)}
                            className="h-3.5 w-3.5 cursor-pointer"
                          />
                          <span className="font-semibold text-indigo-600">Etiquetar @everyone</span>
                        </label>
                        <label className="inline-flex items-center gap-1.5 text-[11px] cursor-pointer">
                          <input
                            type="checkbox"
                            checked={schedIncludeInvite}
                            onChange={(e) => setSchedIncludeInvite(e.target.checked)}
                            className="h-3.5 w-3.5 cursor-pointer"
                          />
                          <span style={{ color: uiTheme.textMuted }}>Incluir enlace del canal</span>
                        </label>
                      </div>
                    </div>

                    {schedMode === 'later' && (
                      <div>
                        <label
                          className="block text-[11px] font-medium mb-1"
                          style={{ color: uiTheme.textMuted }}
                        >
                          Fecha y hora de envío automático
                        </label>
                        <input
                          type="datetime-local"
                          value={schedDateTime}
                          onChange={(e) => setSchedDateTime(e.target.value)}
                          style={{
                            backgroundColor: uiTheme.cardBg,
                            borderColor: uiTheme.border,
                            color: uiTheme.textPrimary,
                          }}
                          className="w-full sm:w-auto rounded-lg border px-3 py-2 text-xs font-mono-tabular focus:outline-none"
                        />
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={schedBusy || !schedMessage.trim()}
                      className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 text-white text-xs font-semibold hover:opacity-90 cursor-pointer disabled:opacity-50"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>
                        {schedBusy
                          ? 'Procesando envío...'
                          : schedMode === 'now'
                          ? 'Publicar en Discord ahora'
                          : 'Programar envío en Discord'}
                      </span>
                    </button>
                  </form>
                </div>

                {/* Scheduled Queue & Sent Broadcasts */}
                <div
                  style={{ backgroundColor: uiTheme.panelBg, borderColor: uiTheme.border }}
                  className="rounded-2xl border p-5 space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-editorial text-lg font-semibold">
                      Envíos programados y avisos ({serverBotState?.scheduledDiscordAnnouncements?.length ?? 0})
                    </h3>
                    <span className="text-[11px]" style={{ color: uiTheme.textMuted }}>
                      Revisión automática cada 15 s
                    </span>
                  </div>

                  {!serverBotState?.scheduledDiscordAnnouncements?.length ? (
                    <p className="text-xs" style={{ color: uiTheme.textMuted }}>
                      Aún no hay avisos programados ni enviados. Crea uno arriba para novedades o mantenimiento.
                    </p>
                  ) : (
                    <div className="space-y-2 max-h-64 overflow-y-auto studio-scroll pr-1">
                      {serverBotState.scheduledDiscordAnnouncements.map((item) => {
                        const busyItem = schedActionId === item.id;
                        return (
                          <div
                            key={item.id}
                            style={{ backgroundColor: uiTheme.cardBg, borderColor: uiTheme.border }}
                            className="rounded-xl border p-3 text-xs space-y-2"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="min-w-0">
                                <span
                                  className={`text-[10px] font-semibold uppercase tracking-wider mr-2 ${
                                    item.status === 'sent'
                                      ? 'text-emerald-700'
                                      : item.status === 'error'
                                      ? 'text-red-600'
                                      : 'text-indigo-600'
                                  }`}
                                >
                                  {item.status === 'sent'
                                    ? 'Enviado'
                                    : item.status === 'error'
                                    ? 'Error'
                                    : 'Programado'}
                                </span>
                                <span className="font-semibold">{item.title}</span>
                              </div>
                              <span
                                className="font-mono-tabular text-[11px] shrink-0"
                                style={{ color: uiTheme.textMuted }}
                              >
                                {new Date(item.sentAt || item.scheduledFor).toLocaleString('es-CO', {
                                  day: '2-digit',
                                  month: 'short',
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })}
                              </span>
                            </div>

                            <p className="line-clamp-2 whitespace-pre-line" style={{ color: uiTheme.textMuted }}>
                              {item.message}
                            </p>

                            {item.errorMessage && (
                              <p className="text-[11px] text-red-600">{item.errorMessage}</p>
                            )}

                            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                              <span className="text-[11px] uppercase tracking-wider" style={{ color: uiTheme.textMuted }}>
                                Tipo: {item.kind}
                                {item.mentionEveryone ? ' · @everyone' : ''}
                                {item.deliveryTarget ? ` · Vía ${item.deliveryTarget}` : ''}
                              </span>
                              <div className="flex items-center gap-2">
                                {item.status !== 'sent' && (
                                  <button
                                    type="button"
                                    disabled={busyItem}
                                    onClick={() => void handleSendScheduledNow(item.id)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-600 text-white text-[11px] font-semibold hover:opacity-90 cursor-pointer disabled:opacity-50"
                                  >
                                    <Send className="w-3 h-3" />
                                    <span>Enviar ahora</span>
                                  </button>
                                )}
                                <button
                                  type="button"
                                  disabled={busyItem}
                                  onClick={() => void handleDeleteScheduled(item.id)}
                                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-red-600/10 text-red-600 text-[11px] font-semibold hover:bg-red-600/20 cursor-pointer disabled:opacity-50"
                                >
                                  <Trash2 className="w-3 h-3" />
                                  <span>Eliminar</span>
                                </button>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Bot de Discord (Interactions + Slash Commands + Simulator) */}
            <div
              style={{ backgroundColor: uiTheme.panelBg, borderColor: uiTheme.border }}
              className="rounded-2xl border p-5 space-y-5"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h3 className="font-editorial text-xl font-semibold inline-flex items-center gap-2">
                    <Bot className="w-5 h-5 text-indigo-600" />
                    <span>Bot de Discord · Slash Commands y Credenciales del Servidor</span>
                  </h3>
                  <p className="text-xs mt-0.5" style={{ color: uiTheme.textMuted }}>
                    Conecta tu bot desde Discord Developer Portal usando Secrets del servidor (Ed25519 verificado, sin exponer tokens en el navegador).
                  </p>
                </div>
                <button
                  type="button"
                  disabled={
                    discordRegBusy ||
                    !serverBotState?.discordAppIdConfigured ||
                    !serverBotState?.discordBotTokenConfigured
                  }
                  onClick={() => void handleRegisterDiscordCommands()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 text-white text-xs font-semibold hover:opacity-90 cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${discordRegBusy ? 'animate-spin' : ''}`} />
                  <span>{discordRegBusy ? 'Registrando...' : 'Registrar comandos slash'}</span>
                </button>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                <div className="lg:col-span-6 space-y-4">
                  <div
                    style={{ backgroundColor: uiTheme.cardBg, borderColor: uiTheme.border }}
                    className="rounded-xl border p-3 flex flex-wrap items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="text-[11px] font-medium" style={{ color: uiTheme.textMuted }}>
                        Interactions Endpoint URL (pegar en Discord Portal &gt; General Information)
                      </p>
                      <p className="font-mono-tabular text-xs truncate">
                        {`${appRootUrl.replace(/\/$/, '')}/api/discord/interactions`}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        void copyToClipboard(
                          `${appRootUrl.replace(/\/$/, '')}/api/discord/interactions`,
                          'discordInteractions'
                        )
                      }
                      style={{
                        backgroundColor: uiTheme.softControlBg,
                        color: uiTheme.textPrimary,
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-semibold cursor-pointer"
                    >
                      {copiedKey === 'discordInteractions' ? (
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      <span>{copiedKey === 'discordInteractions' ? 'Copiado' : 'Copiar URL'}</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-[11px]">
                    {[
                      {
                        label: 'Public Key Ed25519',
                        ok: Boolean(serverBotState?.discordPublicKeyConfigured),
                      },
                      {
                        label: 'Application ID',
                        ok: Boolean(serverBotState?.discordAppIdConfigured),
                      },
                      {
                        label: 'Bot Token',
                        ok: Boolean(serverBotState?.discordBotTokenConfigured),
                      },
                      {
                        label: 'Webhook Canal',
                        ok: Boolean(serverBotState?.discordWebhookConfigured),
                      },
                      {
                        label: 'Channel ID',
                        ok: Boolean(serverBotState?.discordChannelIdConfigured),
                      },
                    ].map((st) => (
                      <div
                        key={st.label}
                        style={{ backgroundColor: uiTheme.cardBg, borderColor: uiTheme.border }}
                        className="rounded-xl border p-2.5"
                      >
                        <p style={{ color: uiTheme.textMuted }}>{st.label}</p>
                        <p className={`font-semibold mt-0.5 ${st.ok ? 'text-emerald-700' : 'text-amber-700'}`}>
                          {st.ok ? 'Configurado' : 'En Secrets'}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Discord Slash Command Simulator & Activity */}
                <div className="lg:col-span-6 space-y-4">
                  <form
                    onSubmit={(e) => void handleSimulateDiscord(e)}
                    style={{ backgroundColor: uiTheme.cardBg, borderColor: uiTheme.border }}
                    className="rounded-xl border p-3.5 space-y-2.5"
                  >
                    <p className="text-xs font-semibold">Simulador de comandos slash de Discord</p>
                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        value={discordSimCmd}
                        onChange={(e) =>
                          setDiscordSimCmd(
                            e.target.value as
                              | 'consulta'
                              | 'planes'
                              | 'musica'
                              | 'novedades'
                              | 'estado'
                          )
                        }
                        style={{
                          backgroundColor: uiTheme.panelBg,
                          borderColor: uiTheme.border,
                          color: uiTheme.textPrimary,
                        }}
                        className="rounded-lg border px-2.5 py-2 text-xs font-mono-tabular focus:outline-none"
                      >
                        <option value="consulta">/consulta</option>
                        <option value="planes">/planes</option>
                        <option value="musica">/musica</option>
                        <option value="novedades">/novedades</option>
                        <option value="estado">/estado</option>
                      </select>

                      {discordSimCmd === 'consulta' && (
                        <input
                          type="text"
                          value={discordSimQuestion}
                          onChange={(e) => setDiscordSimQuestion(e.target.value)}
                          maxLength={300}
                          placeholder="Escribe tu pregunta para /consulta..."
                          style={{
                            backgroundColor: uiTheme.panelBg,
                            borderColor: uiTheme.border,
                            color: uiTheme.textPrimary,
                          }}
                          className="flex-1 min-w-[160px] rounded-lg border px-3 py-2 text-xs focus:outline-none"
                        />
                      )}

                      <button
                        type="submit"
                        disabled={
                          discordSimBusy ||
                          (discordSimCmd === 'consulta' && !discordSimQuestion.trim())
                        }
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-indigo-600 text-white text-xs font-semibold hover:opacity-90 cursor-pointer disabled:opacity-50 whitespace-nowrap"
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>{discordSimBusy ? 'Ejecutando...' : 'Probar comando'}</span>
                      </button>
                    </div>
                  </form>

                  <div
                    style={{ backgroundColor: uiTheme.cardBg, borderColor: uiTheme.border }}
                    className="rounded-xl border p-3.5 space-y-2"
                  >
                    <p className="text-xs font-semibold">
                      Actividad reciente de Discord ({serverBotState?.discordActivity?.length ?? 0})
                    </p>
                    {!serverBotState?.discordActivity?.length ? (
                      <p className="text-xs" style={{ color: uiTheme.textMuted }}>
                        Prueba un comando slash o envía un anuncio para ver la respuesta aquí.
                      </p>
                    ) : (
                      <div className="space-y-2 max-h-52 overflow-y-auto studio-scroll pr-1">
                        {serverBotState.discordActivity.slice(0, 10).map((item) => (
                          <div
                            key={item.id}
                            style={{ backgroundColor: uiTheme.panelBg, borderColor: uiTheme.border }}
                            className="rounded-lg border p-2.5 text-xs space-y-1"
                          >
                            <div
                              className="flex items-center justify-between gap-2 text-[11px]"
                              style={{ color: uiTheme.textMuted }}
                            >
                              <span className="font-semibold font-mono-tabular" style={{ color: uiTheme.textPrimary }}>
                                {item.command} · {item.userLabel}
                              </span>
                              <span className="font-mono-tabular">
                                {new Date(item.createdAt).toLocaleTimeString('es-CO', {
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })}
                              </span>
                            </div>
                            <p className="whitespace-pre-line leading-relaxed" style={{ color: uiTheme.textMuted }}>
                              {item.reply}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Unified Bot Decisions Log */}
            <div
              style={{ backgroundColor: uiTheme.panelBg, borderColor: uiTheme.border }}
              className="rounded-2xl border p-5 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-editorial text-xl font-semibold">
                  Bitácora de decisiones del Bot
                </h3>
                <div className="flex flex-wrap items-center gap-2">
                  <div className="inline-flex items-center gap-1.5">
                    <Filter className="w-3.5 h-3.5" style={{ color: uiTheme.textMuted }} />
                    <select
                      value={botLogCategoryFilter}
                      onChange={(e) =>
                        setBotLogCategoryFilter(e.target.value as BotLogFilterCategory)
                      }
                      style={{
                        backgroundColor: uiTheme.cardBg,
                        borderColor: uiTheme.border,
                        color: uiTheme.textPrimary,
                      }}
                      className="rounded-lg border px-2 py-1 text-[11px] focus:outline-none"
                    >
                      <option value="all">Todas las categorías</option>
                      <option value="nequi_payment">Pagos Nequi</option>
                      <option value="letter_moderation">Moderación cartas</option>
                      <option value="plan_request">Planes / Empresas</option>
                      <option value="discord_webhook">Discord Webhook</option>
                      <option value="discord_scheduled">Discord programados</option>
                      <option value="app_notification">Notificaciones Push</option>
                    </select>
                  </div>
                  <span className="text-xs font-mono-tabular" style={{ color: uiTheme.textMuted }}>
                    {(serverBotState?.logs.length ?? 0) + firestoreBotLogs.length} registros
                  </span>
                  {(serverBotState?.logs.length ?? 0) > 0 && (
                    <button
                      type="button"
                      disabled={clearingLogs}
                      onClick={() => void handleClearBotLogs()}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-red-600/10 text-red-600 text-[11px] font-semibold hover:bg-red-600/20 cursor-pointer disabled:opacity-50"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>Limpiar bitácora</span>
                    </button>
                  )}
                </div>
              </div>

              {(() => {
                const mergedLogs = [
                  ...(serverBotState?.logs ?? []).map((l) => ({
                    id: `srv_${l.logId || l.id}`,
                    summary: l.summary,
                    actor: l.actor,
                    decision: l.decision,
                    category: l.category,
                    time: new Date(l.createdAt).toLocaleString('es-CO'),
                  })),
                  ...firestoreBotLogs.map((l) => ({
                    id: `fs_${l.logId}`,
                    summary: l.summary,
                    actor: l.actor,
                    decision: l.decision,
                    category: l.category,
                    time: formatDateTime(l.createdAt),
                  })),
                ].filter(
                  (row) =>
                    botLogCategoryFilter === 'all' || row.category === botLogCategoryFilter
                );

                if (mergedLogs.length === 0) {
                  return (
                    <p className="text-xs" style={{ color: uiTheme.textMuted }}>
                      {botLogCategoryFilter === 'all'
                        ? 'Cuando el Bot apruebe comprobantes Nequi, modere cartas, procese empresas o envíe avisos verás aquí el historial auditable.'
                        : 'No hay registros en esta categoría.'}
                    </p>
                  );
                }

                return (
                  <div className="divide-y" style={{ borderColor: uiTheme.border }}>
                    {mergedLogs.slice(0, 30).map((row) => (
                      <div
                        key={row.id}
                        style={{ borderColor: uiTheme.border }}
                        className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
                      >
                        <div className="space-y-0.5 min-w-0">
                          <p className="font-medium">{row.summary}</p>
                          <p className="text-[11px]" style={{ color: uiTheme.textMuted }}>
                            Actor: {row.actor} · Categoría: {row.category} · Estado: {row.decision}
                          </p>
                        </div>
                        <span
                          className="text-[11px] font-mono-tabular shrink-0"
                          style={{ color: uiTheme.textMuted }}
                        >
                          {row.time}
                        </span>
                      </div>
                    ))}
                  </div>
                );
              })()}
            </div>
          </div>
        )}

        {/* TAB 5: PAGOS NEQUI DIRECTO */}
        {activeTab === 'pagos' && (
          <div className="space-y-4">
            <div
              style={{ backgroundColor: uiTheme.panelBg, borderColor: uiTheme.border }}
              className="rounded-2xl border p-5 flex flex-wrap items-center justify-between gap-3"
            >
              <div>
                <h2 className="font-editorial text-xl font-semibold inline-flex items-center gap-2">
                  <Smartphone className="w-5 h-5 text-[#DA0081]" />
                  <span>Comprobantes Nequi directo ({OFFICIAL_NEQUI_DISPLAY})</span>
                </h2>
                <p className="text-xs mt-0.5" style={{ color: uiTheme.textMuted }}>
                  Revisa las transferencias recibidas en tu Nequi y aprueba o rechaza la activación del plan.
                </p>
              </div>
              <span className="text-xs font-semibold text-[#DA0081] font-mono-tabular">
                {pendingNequiCount} pendientes
              </span>
            </div>

            {paymentFeedback && (
              <div
                style={{ backgroundColor: uiTheme.panelBg, borderColor: uiTheme.accent }}
                className="rounded-xl border px-4 py-2.5 text-xs font-medium"
              >
                {paymentFeedback}
              </div>
            )}

            {nequiPayments.length === 0 ? (
              <div
                style={{ backgroundColor: uiTheme.panelBg, borderColor: uiTheme.border }}
                className="rounded-2xl border p-8 text-center text-xs"
              >
                Aún no hay comprobantes de Nequi reportados por usuarios.
              </div>
            ) : (
              <div className="space-y-3">
                {nequiPayments.map((p) => {
                  const isBusy = busyPaymentId === p.paymentId;
                  const planMeta = STUDIO_PLANS[p.planId];
                  return (
                    <div
                      key={p.paymentId}
                      style={{
                        backgroundColor: uiTheme.panelBg,
                        borderColor: p.status === 'pending' ? '#DA0081' : uiTheme.border,
                      }}
                      className="rounded-2xl border p-4 flex flex-col md:flex-row md:items-center justify-between gap-4"
                    >
                      <div className="space-y-1 text-xs min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-sm">{p.userName}</span>
                          <span
                            style={{ color: uiTheme.accent }}
                            className="text-[11px] font-semibold"
                          >
                            · {planMeta.name} (COP ${p.amountCop.toLocaleString('es-CO')})
                          </span>
                          <span
                            className={`text-[11px] font-semibold uppercase tracking-wider ${
                              p.status === 'approved'
                                ? 'text-emerald-700'
                                : p.status === 'rejected'
                                ? 'text-red-600'
                                : 'text-amber-700'
                            }`}
                          >
                            {p.status === 'approved'
                              ? '· Aprobado'
                              : p.status === 'rejected'
                              ? '· Rechazado'
                              : '· Pendiente'}
                          </span>
                        </div>
                        <p style={{ color: uiTheme.textMuted }}>
                          {p.userEmail || p.uid} · Celular Nequi:{' '}
                          <span className="font-mono-tabular font-semibold">{p.senderPhone}</span> · Ref:{' '}
                          <span className="font-mono-tabular font-semibold">{p.referenceCode}</span>
                        </p>
                        <p className="text-[11px]" style={{ color: uiTheme.textMuted }}>
                          Enviado: {formatDateTime(p.createdAt)}
                          {p.reviewedAt ? ` · Revisado: ${formatDateTime(p.reviewedAt)} (${p.reviewedBy})` : ''}
                        </p>
                      </div>

                      {p.status === 'pending' && (
                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={async () => {
                              setBusyPaymentId(p.paymentId);
                              setPaymentFeedback(null);
                              try {
                                await adminApproveNequiPayment(
                                  p,
                                  user?.email || PRIMARY_ADMIN_EMAIL
                                );
                                setPaymentFeedback(
                                  `Pago aprobado: plan ${planMeta.name} activado para ${p.userName}.`
                                );
                              } catch (err) {
                                setPaymentFeedback(
                                  err instanceof Error
                                    ? err.message
                                    : 'No se pudo aprobar el pago Nequi.'
                                );
                              } finally {
                                setBusyPaymentId(null);
                              }
                            }}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:opacity-90 cursor-pointer disabled:opacity-50"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>{isBusy ? 'Activando...' : 'Aprobar y activar plan'}</span>
                          </button>

                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={async () => {
                              setBusyPaymentId(p.paymentId);
                              setPaymentFeedback(null);
                              try {
                                await adminRejectNequiPayment(
                                  p.paymentId,
                                  user?.email || PRIMARY_ADMIN_EMAIL
                                );
                                setPaymentFeedback(`Comprobante ${p.referenceCode} rechazado.`);
                              } catch (err) {
                                setPaymentFeedback(
                                  err instanceof Error
                                    ? err.message
                                    : 'No se pudo rechazar el comprobante.'
                                );
                              } finally {
                                setBusyPaymentId(null);
                              }
                            }}
                            className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-red-600/10 text-red-600 text-xs font-semibold hover:bg-red-600/20 cursor-pointer disabled:opacity-50"
                          >
                            <X className="w-3.5 h-3.5" />
                            <span>Rechazar</span>
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
