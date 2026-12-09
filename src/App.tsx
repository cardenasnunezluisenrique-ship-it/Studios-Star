import { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, signOut, User } from 'firebase/auth';
import { Bell, Bot, ExternalLink, Megaphone, Shield, Sparkles, Users, Wrench, X } from 'lucide-react';
import { AdminDashboard } from './components/AdminDashboard';
import { AiApplyAction, AiAssistantPanel, AiMode } from './components/AiAssistantPanel';
import { AnimationStudioSection } from './components/AnimationStudioSection';
import { AuthGate } from './components/AuthGate';
import { AuthModal } from './components/AuthModal';
import { BotConsultasDrawer } from './components/BotConsultasDrawer';
import { CameraCaptureSection } from './components/CameraCaptureSection';
import { EnterpriseStudioSection } from './components/EnterpriseStudioSection';
import { EnvelopeStage } from './components/EnvelopeStage';
import { FriendsSection } from './components/FriendsSection';
import { HomeWelcome } from './components/HomeWelcome';
import { ImageStudioSection } from './components/ImageStudioSection';
import { NotificationsAndPermissionsModal } from './components/NotificationsAndPermissionsModal';
import { OfflineIndicator } from './components/OfflineIndicator';
import {
  PlansModal,
  PsePaymentReturnInfo,
  PseSubscriptionSummary,
} from './components/PlansModal';
import { PWAUpdateToast } from './components/PWAUpdateToast';
import { ReleaseNotesModal } from './components/ReleaseNotesModal';
import { RemoteLettersDashboard } from './components/RemoteLettersDashboard';
import { ShareModal } from './components/ShareModal';
import { EditorTab, StudioEditor } from './components/StudioEditor';
import { TermsModal } from './components/TermsModal';
import { StudioSection, TopBar } from './components/TopBar';
import { VideoStudioSection } from './components/VideoStudioSection';
import {
  getCurrentMonthKey,
  getPlanTierRank,
  hasPlanAccess,
  normalizePlanId,
  OFFICIAL_DISCORD_INVITE_URL,
  PlanId,
} from './data/plans';
import {
  CURATED_QUICK_STYLES,
  DEFAULT_SOUND_SETTINGS,
  DEFAULT_VIDEO_EDITS,
  KEEPSAKE_PRINTS,
  resolveStudioTheme,
} from './data/presets';
import { auth } from './firebase';
import {
  AppGlobalConfig,
  AppNotificationRecord,
  AppUiFontId,
  CustomStudioColors,
  FriendContactRecord,
  LetterData,
  LetterPage,
  MelodyId,
  QuickStyleId,
  RemoteLetterRecord,
  SoundMixSettings,
  StudioThemeId,
  UserExperienceMode,
} from './types/letter';
import { AmbientMelodyPlayer } from './utils/audio';
import {
  ClassicalPlayerSnapshot,
  ClassicalSalonPlayer,
} from './utils/classicalPlayer';
import {
  acceptOfficialTerms,
  DEFAULT_APP_CONFIG,
  deleteRemoteLetter,
  getLocalAiVideoCount,
  getLocalTermsAcceptance,
  getUserProfile,
  isPrimaryAdminUser,
  OFFICIAL_TERMS_VERSION,
  publishLetterToCloud,
  recordLetterOpened,
  recordRemoteReaction,
  saveUserAiStyleProfile,
  subscribeAppConfig,
  subscribeIsDelegatedAdmin,
  subscribeRemoteLetterById,
  subscribeUserFriends,
  subscribeUserLetters,
  updateRemoteLetter,
  upsertUserProfile,
  UserProfileRecord,
} from './utils/cloudLetters';
import {
  clearAudioBlob,
  clearVideoBlob,
  loadAudioBlob,
  loadVideoBlob,
  saveAudioBlob,
  saveVideoBlob,
} from './utils/mediaDb';
import {
  DevicePermissionsSnapshot,
  dismissPermissionsPrompt,
  dispatchDeviceNotification,
  getDevicePermissionsSnapshot,
  isPermissionsPromptDismissed,
  loadReadNotificationIds,
  requestAllDevicePermissions,
  saveReadNotificationIds,
} from './utils/permissionsAndNotifications';
import {
  decodeLetterFromHash,
  loadAiEnabled,
  loadAppUiFont,
  loadCustomStudioColors,
  loadDraftFromStorage,
  loadNavidadSnow,
  loadStudioTheme,
  loadUserMode,
  resolveLetterPages,
  saveAiEnabled,
  saveAppUiFont,
  saveCustomStudioColors,
  saveDraftToStorage,
  saveNavidadSnow,
  saveStudioTheme,
  saveUserMode,
} from './utils/share';

function getCloudIdFromLocation(): string | null {
  if (typeof window === 'undefined') return null;
  const params = new URLSearchParams(window.location.search);
  const queryId = params.get('c')?.trim();
  if (queryId) return queryId;
  const pathMatch = window.location.pathname.match(/^\/c\/([a-zA-Z0-9_-]{4,128})\/?$/);
  return pathMatch ? decodeURIComponent(pathMatch[1]) : null;
}

function wantsAdminRouteFromLocation(): boolean {
  if (typeof window === 'undefined') return false;
  const params = new URLSearchParams(window.location.search);
  return params.get('admin') === '1' || params.get('modo') === 'admin';
}

function getPseReturnFromLocation(): PsePaymentReturnInfo | null {
  if (typeof window === 'undefined') return null;
  const params = new URLSearchParams(window.location.search);
  const status = params.get('pse_status') || params.get('status');
  const transactionId = params.get('id') || params.get('transaction_id');
  const planId = params.get('plan');
  if (!status && !transactionId) return null;
  return { status, transactionId, planId };
}

export default function App() {
  const initialShared =
    typeof window !== 'undefined' ? decodeLetterFromHash(window.location.hash) : null;
  const initialCloudId = getCloudIdFromLocation();

  const [letter, setLetter] = useState<LetterData>(
    () => initialShared ?? loadDraftFromStorage()
  );
  const [studioThemeId, setStudioThemeId] = useState<StudioThemeId>(() => loadStudioTheme());
  const [customColors, setCustomColors] = useState<CustomStudioColors>(() =>
    loadCustomStudioColors()
  );
  const [appUiFont, setAppUiFont] = useState<AppUiFontId>(() => loadAppUiFont());
  const [userMode, setUserMode] = useState<UserExperienceMode>(() => loadUserMode());
  const [navidadSnow, setNavidadSnow] = useState<boolean>(() => loadNavidadSnow());

  const [cloudLetterId, setCloudLetterId] = useState<string | null>(initialCloudId);
  const [cloudRecord, setCloudRecord] = useState<RemoteLetterRecord | null>(null);
  const [cloudNotFound, setCloudNotFound] = useState<boolean>(false);

  const [isRecipientMode, setIsRecipientMode] = useState<boolean>(
    Boolean(initialShared || initialCloudId)
  );
  const [activeSection, setActiveSection] = useState<StudioSection>(
    initialShared || initialCloudId ? 'redactar' : 'inicio'
  );
  const [isEnvelopeOpen, setIsEnvelopeOpen] = useState<boolean>(false);
  const [activePageIndex, setActivePageIndex] = useState<number>(0);
  const [shareModalOpen, setShareModalOpen] = useState<boolean>(false);
  const [plansModalOpen, setPlansModalOpen] = useState<boolean>(
    () => Boolean(getPseReturnFromLocation())
  );
  const [pseSubscription, setPseSubscription] = useState<PseSubscriptionSummary | null>(null);
  const [psePaymentReturn, setPsePaymentReturn] = useState<PsePaymentReturnInfo | null>(() =>
    getPseReturnFromLocation()
  );
  const [termsModalOpen, setTermsModalOpen] = useState<boolean>(false);
  const [termsRequireAcceptance, setTermsRequireAcceptance] = useState<boolean>(false);
  const [postRegisterProvider, setPostRegisterProvider] = useState<
    'google' | 'email' | null
  >(null);
  const [pendingTermsUser, setPendingTermsUser] = useState<User | null>(null);
  const [, setAuthRefreshTick] = useState<number>(0);
  const [isPlayingMelody, setIsPlayingMelody] = useState<boolean>(false);
  const [videoObjectUrl, setVideoObjectUrl] = useState<string | null>(null);
  const [audioObjectUrl, setAudioObjectUrl] = useState<string | null>(null);
  const [animationReplayKey, setAnimationReplayKey] = useState<number>(0);

  // Auth & Remote tracking
  const [authReady, setAuthReady] = useState<boolean>(false);
  const [user, setUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfileRecord | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState<boolean>(false);
  const [remoteLetters, setRemoteLetters] = useState<RemoteLetterRecord[]>([]);
  const [loadingLetters, setLoadingLetters] = useState<boolean>(false);
  const [activeRemoteId, setActiveRemoteId] = useState<string | null>(null);
  const [friends, setFriends] = useState<FriendContactRecord[]>([]);
  const [loadingFriends, setLoadingFriends] = useState<boolean>(false);

  // Optional AI Assistant & Consultation Bot
  const [aiEnabled, setAiEnabled] = useState<boolean>(() => loadAiEnabled());
  const [aiPanelOpen, setAiPanelOpen] = useState<boolean>(false);
  const [aiPreferredMode, setAiPreferredMode] = useState<AiMode | null>(null);
  const [consultBotOpen, setConsultBotOpen] = useState<boolean>(false);
  const [undoStack, setUndoStack] = useState<LetterData[]>([]);
  const lastUndoPushTimeRef = useRef<number>(0);

  // Global app configuration, live announcements, and Admin permissions
  const [appConfig, setAppConfig] = useState<AppGlobalConfig>(DEFAULT_APP_CONFIG);
  const [isDelegatedAdmin, setIsDelegatedAdmin] = useState<boolean>(false);
  const [releaseNotesOpen, setReleaseNotesOpen] = useState<boolean>(false);
  const [dismissedBannerKey, setDismissedBannerKey] = useState<string | null>(() => {
    try {
      return localStorage.getItem('epistolario_dismissed_banner_v1');
    } catch {
      return null;
    }
  });
  const handleDismissBanner = (key: string) => {
    setDismissedBannerKey(key);
    try {
      localStorage.setItem('epistolario_dismissed_banner_v1', key);
    } catch {
      // Ignore
    }
  };
  const [showAdminAuthOverride, setShowAdminAuthOverride] = useState<boolean>(false);
  const handledAdminQueryRef = useRef<boolean>(false);

  // Notifications & Device Permissions (v5.5)
  const [appNotifications, setAppNotifications] = useState<AppNotificationRecord[]>([]);
  const [personalNotifications, setPersonalNotifications] = useState<AppNotificationRecord[]>([]);
  const [readNotificationIds, setReadNotificationIds] = useState<Set<string>>(() =>
    loadReadNotificationIds()
  );
  const [notificationsModalOpen, setNotificationsModalOpen] = useState<boolean>(false);
  const [notificationsInitialTab, setNotificationsInitialTab] = useState<'notificaciones' | 'permisos'>('notificaciones');
  const [permissionsSnapshot, setPermissionsSnapshot] = useState<DevicePermissionsSnapshot>({
    notifications: 'prompt',
    camera: 'prompt',
    storage: { status: 'prompt', persisted: false, usageBytes: null, quotaBytes: null },
  });
  const [showPermissionBanner, setShowPermissionBanner] = useState<boolean>(false);
  const [requestingAllPerms, setRequestingAllPerms] = useState<boolean>(false);
  const knownServerNotifIdsRef = useRef<Set<string> | null>(null);

  const videoObjectUrlRef = useRef<string | null>(null);
  const audioObjectUrlRef = useRef<string | null>(null);
  const hasTrackedOpenRef = useRef<boolean>(false);
  const melodyPlayerRef = useRef<AmbientMelodyPlayer | null>(null);
  if (!melodyPlayerRef.current) {
    melodyPlayerRef.current = new AmbientMelodyPlayer();
  }
  const classicalPlayerRef = useRef<ClassicalSalonPlayer | null>(null);
  if (!classicalPlayerRef.current) {
    classicalPlayerRef.current = new ClassicalSalonPlayer();
  }
  const [classicalSnapshot, setClassicalSnapshot] = useState<ClassicalPlayerSnapshot>(() =>
    classicalPlayerRef.current!.getSnapshot()
  );

  useEffect(() => {
    const player = melodyPlayerRef.current;
    const classical = classicalPlayerRef.current;
    const unsubClassical = classical ? classical.subscribe(setClassicalSnapshot) : undefined;
    return () => {
      player?.stop();
      classical?.stop();
      unsubClassical?.();
      if (videoObjectUrlRef.current) {
        URL.revokeObjectURL(videoObjectUrlRef.current);
      }
      if (audioObjectUrlRef.current) {
        URL.revokeObjectURL(audioObjectUrlRef.current);
      }
    };
  }, []);

  // Automatically start continuous Classical Grand Piano playlist when studio is active
  useEffect(() => {
    if (!authReady || !user || !user.emailVerified || isRecipientMode) return;
    if (!isPlayingMelody) {
      classicalPlayerRef.current?.armAutoPlay();
    }
  }, [authReady, user, isRecipientMode, isPlayingMelody]);

  // Global live announcements & feature config
  useEffect(() => {
    const unsub = subscribeAppConfig(
      (cfg) => setAppConfig(cfg),
      () => {}
    );
    return () => unsub();
  }, []);

  const refreshPermissionsSnapshot = useCallback(async () => {
    const snap = await getDevicePermissionsSnapshot();
    setPermissionsSnapshot(snap);
    return snap;
  }, []);

  const fetchAppNotifications = useCallback(async () => {
    try {
      const resp = await fetch('/api/notifications');
      if (!resp.ok) return;
      const data = (await resp.json()) as { notifications?: AppNotificationRecord[] };
      const list = Array.isArray(data.notifications) ? data.notifications : [];
      if (knownServerNotifIdsRef.current !== null) {
        const newlyArrived = list.filter((n) => !knownServerNotifIdsRef.current!.has(n.id));
        if (newlyArrived.length > 0 && typeof Notification !== 'undefined' && Notification.permission === 'granted') {
          const newest = newlyArrived[0];
          void dispatchDeviceNotification(newest.title, newest.message, newest.targetSection);
        }
      }
      knownServerNotifIdsRef.current = new Set(list.map((n) => n.id));
      setAppNotifications(list);
    } catch {
      // Keep cached notifications on offline states
    }
  }, []);

  useEffect(() => {
    void refreshPermissionsSnapshot();
    void fetchAppNotifications();
    const timer = window.setInterval(() => {
      void fetchAppNotifications();
    }, 20_000);
    return () => window.clearInterval(timer);
  }, [refreshPermissionsSnapshot, fetchAppNotifications]);

  useEffect(() => {
    if (!authReady || !user || !user.emailVerified || isRecipientMode) return;
    if (isPermissionsPromptDismissed()) return;
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      const snap = await refreshPermissionsSnapshot();
      if (cancelled) return;
      const needsPrompt =
        snap.notifications === 'prompt' ||
        snap.camera === 'prompt' ||
        snap.storage.status === 'prompt';
      if (needsPrompt) {
        setShowPermissionBanner(true);
      }
    }, 1200);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [authReady, user, isRecipientMode, refreshPermissionsSnapshot]);

  // Auth listener & profile hydration
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (!nextUser) {
        setUserProfile(null);
        setPseSubscription(null);
        setIsDelegatedAdmin(false);
        setActiveRemoteId(null);
        setAuthModalOpen(false);
        setAiPanelOpen(false);
        setConsultBotOpen(false);
        setShareModalOpen(false);
        setPlansModalOpen(false);
        return;
      }
      if (nextUser.emailVerified) {
        void upsertUserProfile(nextUser)
          .then(() => getUserProfile(nextUser.uid))
          .then((prof) => {
            if (prof) setUserProfile(prof);
          })
          .catch(() => {});

        void nextUser
          .getIdToken()
          .then((token) =>
            fetch('/api/payments/pse/entitlement', {
              headers: { Authorization: `Bearer ${token}` },
            })
          )
          .then((r) => (r.ok ? r.json() : null))
          .then((data: { subscription?: PseSubscriptionSummary | null } | null) => {
            if (data && data.subscription) {
              setPseSubscription(data.subscription);
            } else {
              setPseSubscription(null);
            }
          })
          .catch(() => {});
      }
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined' || !psePaymentReturn) return;
    const url = new URL(window.location.href);
    let mutated = false;
    for (const key of [
      'pse_status',
      'status',
      'id',
      'transaction_id',
      'env',
      'plan',
    ]) {
      if (url.searchParams.has(key)) {
        url.searchParams.delete(key);
        mutated = true;
      }
    }
    if (mutated) {
      window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`);
    }
  }, [psePaymentReturn]);

  // Delegated admin check when verified user is active
  useEffect(() => {
    if (!user || !user.emailVerified) {
      setIsDelegatedAdmin(false);
      return;
    }
    const unsub = subscribeIsDelegatedAdmin(user.uid, (flag) => {
      setIsDelegatedAdmin(flag);
    });
    return () => unsub();
  }, [user, user?.uid, user?.emailVerified]);

  // User remote letters subscription (only when verified, matching firestore.rules)
  useEffect(() => {
    if (!user || !user.emailVerified) {
      setRemoteLetters([]);
      setLoadingLetters(false);
      return;
    }

    setLoadingLetters(true);
    const unsub = subscribeUserLetters(
      user.uid,
      (records) => {
        setRemoteLetters(records);
        setLoadingLetters(false);
      },
      () => {
        setLoadingLetters(false);
      }
    );
    return () => unsub();
  }, [user, user?.uid, user?.emailVerified]);

  // Private friends directory subscription (only when verified)
  useEffect(() => {
    if (!user || !user.emailVerified) {
      setFriends([]);
      setLoadingFriends(false);
      return;
    }

    setLoadingFriends(true);
    const unsub = subscribeUserFriends(
      user.uid,
      (items) => {
        setFriends(items);
        setLoadingFriends(false);
      },
      () => {
        setLoadingFriends(false);
      }
    );
    return () => unsub();
  }, [user, user?.uid, user?.emailVerified]);

  // Recipient live subscription for cloud letters (?c={letterId}) so remote edits appear live
  useEffect(() => {
    if (!cloudLetterId) {
      setCloudRecord(null);
      setCloudNotFound(false);
      return;
    }

    hasTrackedOpenRef.current = false;
    const unsub = subscribeRemoteLetterById(
      cloudLetterId,
      (record) => {
        if (!record) {
          setCloudNotFound(true);
          setCloudRecord(null);
          return;
        }
        setCloudNotFound(false);
        setCloudRecord(record);
        setLetter(record.letterData);
      },
      () => {
        setCloudNotFound(true);
      }
    );
    return () => unsub();
  }, [cloudLetterId]);

  // Load persisted video & audio blobs from IndexedDB on startup when editing locally
  useEffect(() => {
    if (initialShared || initialCloudId) return;
    let cancelled = false;

    loadVideoBlob().then((blob) => {
      if (cancelled || !blob) return;
      const objUrl = URL.createObjectURL(blob);
      videoObjectUrlRef.current = objUrl;
      setVideoObjectUrl(objUrl);
    });

    loadAudioBlob().then((blob) => {
      if (cancelled || !blob) return;
      const objUrl = URL.createObjectURL(blob);
      audioObjectUrlRef.current = objUrl;
      setAudioObjectUrl(objUrl);
    });

    return () => {
      cancelled = true;
    };
  }, [initialShared, initialCloudId]);

  useEffect(() => {
    const handleHashChange = () => {
      const shared = decodeLetterFromHash(window.location.hash);
      if (shared) {
        melodyPlayerRef.current?.stop();
        setIsPlayingMelody(false);
        setCloudLetterId(null);
        setLetter(shared);
        setIsRecipientMode(true);
        setIsEnvelopeOpen(false);
      }
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  // Sync audio volume/loop/EQ & ambient mix live while playing
  useEffect(() => {
    melodyPlayerRef.current?.setVolume(letter.musicVolume);
    melodyPlayerRef.current?.setLoop(letter.musicLoop);
    melodyPlayerRef.current?.setSoundMix(letter.soundSettings);
  }, [letter.musicVolume, letter.musicLoop, letter.soundSettings]);

  const handleUpdateLetter = (updated: LetterData) => {
    if (!isRecipientMode) {
      const now = Date.now();
      if (now - lastUndoPushTimeRef.current > 850) {
        setUndoStack((prev) => [...prev.slice(-19), letter]);
        lastUndoPushTimeRef.current = now;
      }
    }
    setLetter(updated);
    if (!isRecipientMode) {
      saveDraftToStorage(updated);
    }
    if (
      (updated.melody === 'none' || updated.melody === 'spotify' || updated.melody === 'youtube') &&
      isPlayingMelody
    ) {
      melodyPlayerRef.current?.stop();
      if (updated.melody === 'none') {
        setIsPlayingMelody(false);
      }
    }
  };

  const handleUndo = () => {
    if (undoStack.length === 0) return;
    const previous = undoStack[undoStack.length - 1];
    setUndoStack((prev) => prev.slice(0, -1));
    lastUndoPushTimeRef.current = 0;
    setLetter(previous);
    if (!isRecipientMode) {
      saveDraftToStorage(previous);
    }
  };

  useEffect(() => {
    if (isRecipientMode) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.shiftKey || e.key.toLowerCase() !== 'z') return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (undoStack.length > 0) {
        e.preventDefault();
        handleUndo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isRecipientMode, undoStack]);

  const handleUploadVideo = async (file: File) => {
    if (videoObjectUrlRef.current) {
      URL.revokeObjectURL(videoObjectUrlRef.current);
    }
    const objUrl = URL.createObjectURL(file);
    videoObjectUrlRef.current = objUrl;
    setVideoObjectUrl(objUrl);

    await saveVideoBlob(file);
    let nextPages = letter.pages;
    let targetMediaPage = activePageIndex;
    if (nextPages && nextPages.length > 0) {
      const existingMediaIdx = nextPages.findIndex((p) => p.includeMedia);
      if (existingMediaIdx >= 0) {
        targetMediaPage = existingMediaIdx;
      } else {
        targetMediaPage = nextPages.length - 1;
        nextPages = nextPages.map((p, idx) =>
          idx === targetMediaPage ? { ...p, includeMedia: true } : p
        );
      }
    }
    const updatedLetter: LetterData = {
      ...letter,
      pages: nextPages,
      videoEdits: {
        ...DEFAULT_VIDEO_EDITS,
        hasVideo: true,
        fileName: file.name,
        caption: letter.videoEdits.caption || 'Un momento en movimiento guardado en esta carta.',
      },
    };
    handleUpdateLetter(updatedLetter);
    const resolvedAfter = resolveLetterPages(updatedLetter, true);
    const resolvedMediaIdx = resolvedAfter.findIndex((p) => p.includeMedia);
    setActivePageIndex(resolvedMediaIdx >= 0 ? resolvedMediaIdx : targetMediaPage);
    setIsEnvelopeOpen(true);
  };

  const handleRemoveVideo = async () => {
    if (videoObjectUrlRef.current) {
      URL.revokeObjectURL(videoObjectUrlRef.current);
      videoObjectUrlRef.current = null;
    }
    setVideoObjectUrl(null);
    await clearVideoBlob();
    handleUpdateLetter({
      ...letter,
      videoEdits: { ...DEFAULT_VIDEO_EDITS },
    });
  };

  const handleUploadAudio = async (file: File) => {
    if (audioObjectUrlRef.current) {
      URL.revokeObjectURL(audioObjectUrlRef.current);
    }
    const objUrl = URL.createObjectURL(file);
    audioObjectUrlRef.current = objUrl;
    setAudioObjectUrl(objUrl);

    await saveAudioBlob(file);
    const updated: LetterData = {
      ...letter,
      melody: 'custom_audio',
      customMusicName: file.name,
      customMusicUrl: undefined,
    };
    handleUpdateLetter(updated);

    melodyPlayerRef.current?.start('custom_audio', {
      volume: updated.musicVolume,
      loop: updated.musicLoop,
      customAudioSrc: objUrl,
      soundMix: updated.soundSettings,
      onEnded: () => setIsPlayingMelody(false),
    });
    setIsPlayingMelody(true);
  };

  const handleRemoveAudio = async () => {
    melodyPlayerRef.current?.stop();
    setIsPlayingMelody(false);
    if (audioObjectUrlRef.current) {
      URL.revokeObjectURL(audioObjectUrlRef.current);
      audioObjectUrlRef.current = null;
    }
    setAudioObjectUrl(null);
    await clearAudioBlob();
    handleUpdateLetter({
      ...letter,
      melody: letter.melody === 'custom_audio' ? 'nocturne' : letter.melody,
      customMusicName: undefined,
      customMusicUrl: undefined,
    });
  };

  const handleSelectStudioTheme = (themeId: StudioThemeId) => {
    if (themeId === 'gamer_oled' && !hasPlanAccess(activePlanId, 'pro', isAdmin)) {
      setPlansModalOpen(true);
      return;
    }
    if (
      (themeId === 'ano_nuevo' || themeId === 'medianoche') &&
      !hasPlanAccess(activePlanId, 'elite', isAdmin)
    ) {
      setPlansModalOpen(true);
      return;
    }
    setStudioThemeId(themeId);
    saveStudioTheme(themeId);
  };

  const handleUpdateCustomColors = (colors: CustomStudioColors) => {
    setCustomColors(colors);
    saveCustomStudioColors(colors);
  };

  const handleSelectAppUiFont = (fontId: AppUiFontId) => {
    if (
      fontId !== 'plus_jakarta' &&
      fontId !== 'zen_maru' &&
      !hasPlanAccess(activePlanId, 'pro', isAdmin)
    ) {
      setPlansModalOpen(true);
      return;
    }
    setAppUiFont(fontId);
    saveAppUiFont(fontId);
  };

  const handleToggleNavidadSnow = (enabled: boolean) => {
    setNavidadSnow(enabled);
    saveNavidadSnow(enabled);
  };

  const handleSelectUserMode = (mode: UserExperienceMode) => {
    if (mode === 'gamer' && !hasPlanAccess(activePlanId, 'pro', isAdmin)) {
      setPlansModalOpen(true);
      return;
    }
    setUserMode(mode);
    saveUserMode(mode);
    if (mode === 'navidad') {
      if (studioThemeId !== 'navidad' && studioThemeId !== 'navidad_blanco') {
        handleSelectStudioTheme('navidad');
      }
      handleToggleNavidadSnow(true);
    } else if (mode === 'gamer') {
      handleSelectStudioTheme('gamer_oled');
    }
  };

  const handleUpdateSoundSettings = (patch: Partial<SoundMixSettings>) => {
    const merged: SoundMixSettings = {
      ...DEFAULT_SOUND_SETTINGS,
      ...(letter.soundSettings ?? {}),
      ...patch,
    };
    handleUpdateLetter({
      ...letter,
      soundSettings: merged,
    });
  };

  const handleComposeForFriend = (friend: FriendContactRecord, holidayGreeting = false) => {
    const preset = holidayGreeting
      ? CURATED_QUICK_STYLES.find((s) => s.id === 'navidad_festiva')
      : undefined;
    const keepsakeMeta = preset
      ? KEEPSAKE_PRINTS.find((k) => k.id === preset.keepsakePreset)
      : undefined;

    handleUpdateLetter({
      ...letter,
      recipient: friend.name,
      salutation: holidayGreeting ? `¡Feliz Navidad, ${friend.name}!` : `Para ${friend.name},`,
      ...(preset
        ? {
            paperTheme: preset.paperTheme,
            paperTexture: preset.paperTexture,
            borderDecoration: preset.borderDecoration,
            dividerDecoration: preset.dividerDecoration,
            fontFamily: preset.fontFamily,
            sealColor: preset.sealColor,
            sealEmblem: preset.sealEmblem,
            keepsakePreset: preset.keepsakePreset,
            keepsakeCaption: keepsakeMeta?.defaultCaption ?? letter.keepsakeCaption,
            stickers: preset.stickers.map((stk) => ({ ...stk })),
            melody: 'campanas_navidad',
            animation: {
              ...letter.animation,
              ambient: 'nieve',
            },
          }
        : {}),
    });

    if (holidayGreeting) {
      handleSelectUserMode('navidad');
    }

    setActivePageIndex(0);
    setIsEnvelopeOpen(true);
    setActiveSection('redactar');
  };

  const handleSelectSection = (section: StudioSection) => {
    setActiveSection(section);
  };

  const handleApplyQuickStyle = (presetId: QuickStyleId) => {
    if (presetId === 'gamer_clip' && !hasPlanAccess(activePlanId, 'pro', isAdmin)) {
      setPlansModalOpen(true);
      return;
    }
    const preset =
      CURATED_QUICK_STYLES.find((s) => s.id === presetId) ?? CURATED_QUICK_STYLES[0];
    const keepsakeMeta = KEEPSAKE_PRINTS.find((k) => k.id === preset.keepsakePreset);

    handleUpdateLetter({
      ...letter,
      paperTheme: preset.paperTheme,
      paperTexture: preset.paperTexture,
      borderDecoration: preset.borderDecoration,
      dividerDecoration: preset.dividerDecoration,
      fontFamily: preset.fontFamily,
      sealColor: preset.sealColor,
      sealEmblem: preset.sealEmblem,
      keepsakePreset: preset.keepsakePreset,
      keepsakeCaption: keepsakeMeta?.defaultCaption ?? letter.keepsakeCaption,
      stickers: preset.stickers.map((stk) => ({ ...stk })),
    });
    setIsEnvelopeOpen(true);
  };

  const customAudioSource = audioObjectUrl || letter.customMusicUrl || null;

  const handleToggleMelody = () => {
    const player = melodyPlayerRef.current;
    if (!player) return;

    if (letter.melody === 'spotify' || letter.melody === 'youtube') {
      classicalPlayerRef.current?.pause();
      player.stop();
      setIsPlayingMelody((prev) => !prev);
      return;
    }

    if (isPlayingMelody) {
      player.stop();
      setIsPlayingMelody(false);
    } else if (letter.melody !== 'none') {
      if (letter.melody === 'custom_audio' && !customAudioSource) return;
      classicalPlayerRef.current?.pause();
      player.start(letter.melody, {
        volume: letter.musicVolume,
        loop: letter.musicLoop,
        customAudioSrc: customAudioSource,
        soundMix: letter.soundSettings,
        onEnded: () => setIsPlayingMelody(false),
      });
      setIsPlayingMelody(true);
    }
  };

  const handlePreviewMelody = (melodyId: MelodyId) => {
    const player = melodyPlayerRef.current;
    if (!player) return;

    if (melodyId === 'none') {
      player.stop();
      setIsPlayingMelody(false);
      return;
    }

    if (melodyId === 'spotify' || melodyId === 'youtube') {
      classicalPlayerRef.current?.pause();
      player.stop();
      setIsPlayingMelody(true);
      return;
    }

    if (isPlayingMelody && player.getCurrentMelody() === melodyId) {
      player.stop();
      setIsPlayingMelody(false);
    } else {
      if (melodyId === 'custom_audio' && !customAudioSource) return;
      classicalPlayerRef.current?.pause();
      player.start(melodyId, {
        volume: letter.musicVolume,
        loop: letter.musicLoop,
        customAudioSrc: customAudioSource,
        soundMix: letter.soundSettings,
        onEnded: () => setIsPlayingMelody(false),
      });
      setIsPlayingMelody(true);
    }
  };

  const handleStartMelodyIfConfigured = () => {
    const player = melodyPlayerRef.current;
    if (!player || letter.melody === 'none') return;
    if (letter.melody === 'spotify' || letter.melody === 'youtube') {
      classicalPlayerRef.current?.pause();
      player.stop();
      setIsPlayingMelody(true);
      return;
    }
    if (letter.melody === 'custom_audio' && !customAudioSource) return;
    classicalPlayerRef.current?.pause();
    player.start(letter.melody, {
      volume: letter.musicVolume,
      loop: letter.musicLoop,
      customAudioSrc: customAudioSource,
      soundMix: letter.soundSettings,
      onEnded: () => setIsPlayingMelody(false),
    });
    setIsPlayingMelody(true);
  };

  const stopLetterMelodyForClassical = () => {
    melodyPlayerRef.current?.stop();
    setIsPlayingMelody(false);
  };

  const handleClassicalTogglePlay = () => {
    const classical = classicalPlayerRef.current;
    if (!classical) return;
    if (!classical.getSnapshot().isPlaying) {
      stopLetterMelodyForClassical();
    }
    classical.togglePlayPause();
  };

  const handleClassicalPlayTrack = (index: number) => {
    stopLetterMelodyForClassical();
    classicalPlayerRef.current?.playTrack(index);
  };

  const handleClassicalNext = () => {
    stopLetterMelodyForClassical();
    classicalPlayerRef.current?.next();
  };

  const handleClassicalPrev = () => {
    stopLetterMelodyForClassical();
    classicalPlayerRef.current?.prev();
  };

  const handleEnvelopeOpenChange = (open: boolean) => {
    setIsEnvelopeOpen(open);
    if (!open && isPlayingMelody) {
      melodyPlayerRef.current?.stop();
      setIsPlayingMelody(false);
    }
  };

  const handleExitRecipientMode = () => {
    melodyPlayerRef.current?.stop();
    setIsPlayingMelody(false);
    if (
      window.location.hash.startsWith('#carta=') ||
      window.location.hash.startsWith('#s=') ||
      window.location.search.includes('c=') ||
      window.location.pathname.startsWith('/c/')
    ) {
      window.history.replaceState(null, '', '/');
    }
    setCloudLetterId(null);
    setCloudRecord(null);
    setCloudNotFound(false);
    setIsRecipientMode(false);
    setActiveSection('redactar');
    setIsEnvelopeOpen(false);
  };

  const handleEnterRecipientTest = () => {
    melodyPlayerRef.current?.stop();
    setIsPlayingMelody(false);
    setIsEnvelopeOpen(false);
    setActivePageIndex(0);
    setIsRecipientMode(true);
  };

  const handleSealBrokenForTracking = () => {
    if (!cloudLetterId || !cloudRecord || hasTrackedOpenRef.current) return;
    hasTrackedOpenRef.current = true;
    void recordLetterOpened(cloudLetterId, cloudRecord).catch(() => {});
  };

  const handleRemoteReactionSelected = (reactionLabel: string) => {
    if (!cloudLetterId || !cloudRecord) return;
    void recordRemoteReaction(cloudLetterId, cloudRecord, reactionLabel).catch(() => {});
  };

  const isAdmin = isPrimaryAdminUser(user) || isDelegatedAdmin;

  // Cloud actions
  const handlePublishToCloud = async (): Promise<string | null> => {
    if (!appConfig.cloudPublishEnabled && !isAdmin) {
      throw new Error('La publicación en la nube está pausada temporalmente.');
    }
    if (!user || !user.emailVerified) {
      setAuthModalOpen(true);
      return null;
    }
    const newId = await publishLetterToCloud(user, letter);
    setActiveRemoteId(newId);
    if (newId) {
      void user
        .getIdToken()
        .then((token) =>
          fetch('/api/bot/moderate-letter', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({
              letterId: newId,
              title: letter.bookletTitle || letter.salutation || 'Carta interactiva',
              recipient: letter.recipient,
            }),
          })
        )
        .catch(() => {});
    }
    return newId;
  };

  const handleSyncRemoteChanges = async (): Promise<void> => {
    if (!user || !user.emailVerified) {
      setAuthModalOpen(true);
      return;
    }
    if (!activeRemoteId) return;
    const existing = remoteLetters.find((r) => r.letterId === activeRemoteId);
    await updateRemoteLetter(activeRemoteId, letter, existing?.title);
  };

  const handleEditRemoteLetter = (record: RemoteLetterRecord) => {
    handleUpdateLetter(record.letterData);
    setActiveRemoteId(record.letterId);
    setActivePageIndex(0);
    setIsEnvelopeOpen(true);
    setActiveSection('redactar');
  };

  const handleDeleteRemoteLetter = async (letterId: string): Promise<void> => {
    await deleteRemoteLetter(letterId);
    if (activeRemoteId === letterId) {
      setActiveRemoteId(null);
    }
  };

  const handlePreviewRemoteLetter = (record: RemoteLetterRecord) => {
    melodyPlayerRef.current?.stop();
    setIsPlayingMelody(false);
    setLetter(record.letterData);
    setActivePageIndex(0);
    setIsEnvelopeOpen(false);
    setIsRecipientMode(true);
  };

  const handleUsePhotoInLetter = (dataUrl: string, goToPhotoEditor = false) => {
    let nextPages = letter.pages;
    if (nextPages && nextPages.length > 0 && !nextPages.some((p) => p.includeMedia)) {
      const targetIdx = nextPages.length - 1;
      nextPages = nextPages.map((p, idx) =>
        idx === targetIdx ? { ...p, includeMedia: true } : p
      );
    }
    const updatedLetter: LetterData = {
      ...letter,
      pages: nextPages,
      keepsakePreset: 'custom',
      customImageDataUrl: dataUrl,
      keepsakeCaption:
        letter.keepsakeCaption || 'Fotografía capturada desde la cámara del estudio.',
    };
    handleUpdateLetter(updatedLetter);
    const resolvedAfter = resolveLetterPages(
      updatedLetter,
      Boolean(updatedLetter.videoEdits.hasVideo && videoObjectUrl)
    );
    const mediaIdx = resolvedAfter.findIndex((p) => p.includeMedia);
    if (mediaIdx >= 0) setActivePageIndex(mediaIdx);
    setIsEnvelopeOpen(true);
    setActiveSection(goToPhotoEditor ? 'diseno' : 'redactar');
  };

  const handleOpenAiAssistant = (preferredMode?: AiMode) => {
    if (!aiEnabled) {
      setAiEnabled(true);
      saveAiEnabled(true);
    }
    if (preferredMode) {
      setAiPreferredMode(preferredMode);
    }
    setAiPanelOpen(true);
  };

  const handleApplyAiAction = (action: AiApplyAction) => {
    const currentHasVideo = Boolean(letter.videoEdits.hasVideo && videoObjectUrl);
    const materialized: LetterPage[] = resolveLetterPages(letter, currentHasVideo).map((p, i) => ({
      id: p.id.startsWith('auto-') ? `page-${i + 1}` : p.id,
      title: p.title,
      heading: p.heading,
      body: p.body,
      pullQuote: p.pullQuote,
      includeMedia: p.includeMedia,
      includeExtras: p.includeExtras,
    }));

    if (action.type === 'patch' && action.patch) {
      const patch = action.patch;
      let nextPages = materialized;
      if (typeof patch.body === 'string' && nextPages.length > 0) {
        nextPages = nextPages.map((p, idx) =>
          idx === 0
            ? {
                ...p,
                body: patch.body!,
                pullQuote: action.pageData?.pullQuote ?? p.pullQuote,
              }
            : p
        );
      }
      handleUpdateLetter({
        ...letter,
        ...patch,
        pages: nextPages,
      });
      if (typeof patch.body === 'string') {
        setActivePageIndex(0);
      }
      setIsEnvelopeOpen(true);
      return;
    }

    if (action.type === 'update_page' && action.pageData) {
      const targetIdx = Math.max(0, Math.min(materialized.length - 1, action.pageIndex ?? 0));
      const nextPages = materialized.map((p, idx) =>
        idx === targetIdx
          ? {
              ...p,
              title: action.pageData?.title?.trim() || p.title,
              heading:
                typeof action.pageData?.heading === 'string'
                  ? action.pageData.heading
                  : p.heading,
              body:
                typeof action.pageData?.body === 'string' && action.pageData.body.trim()
                  ? action.pageData.body
                  : p.body,
              pullQuote:
                typeof action.pageData?.pullQuote === 'string'
                  ? action.pageData.pullQuote
                  : p.pullQuote,
            }
          : p
      );
      handleUpdateLetter({
        ...letter,
        body: nextPages[0]?.body ?? letter.body,
        postscript: action.pageData.postscript?.trim()
          ? action.pageData.postscript
          : letter.postscript,
        pages: nextPages,
      });
      setActivePageIndex(targetIdx);
      setIsEnvelopeOpen(true);
      return;
    }

    if (action.type === 'add_page' && action.pageData) {
      if (materialized.length >= 6) return;
      const newPage: LetterPage = {
        id: `page-ai-${Date.now()}`,
        title: action.pageData.title?.trim() || `Capítulo ${materialized.length + 1}`,
        heading: action.pageData.heading?.trim() || '',
        body: action.pageData.body?.trim() || '',
        pullQuote: action.pageData.pullQuote?.trim() || undefined,
        includeMedia: false,
        includeExtras: false,
      };
      const nextPages = [...materialized, newPage];
      handleUpdateLetter({
        ...letter,
        pages: nextPages,
      });
      setActivePageIndex(nextPages.length - 1);
      setIsEnvelopeOpen(true);
      return;
    }

    if (action.type === 'add_button' && action.button) {
      if (letter.interactiveButtons.length >= 6) return;
      handleUpdateLetter({
        ...letter,
        interactiveButtons: [...letter.interactiveButtons, action.button],
      });
      setIsEnvelopeOpen(true);
      return;
    }

    if (action.type === 'replace_voucher' && action.button) {
      const firstVoucherIdx = letter.interactiveButtons.findIndex((b) => b.kind === 'voucher');
      const nextButtons =
        firstVoucherIdx >= 0
          ? letter.interactiveButtons.map((b, i) => (i === firstVoucherIdx ? action.button! : b))
          : [...letter.interactiveButtons.slice(0, 5), action.button];
      handleUpdateLetter({
        ...letter,
        interactiveButtons: nextButtons,
      });
      setIsEnvelopeOpen(true);
      return;
    }

    if (action.type === 'add_secret_note' && action.secretNote) {
      if (letter.secretNotes.length >= 3) return;
      handleUpdateLetter({
        ...letter,
        secretNotes: [
          ...letter.secretNotes,
          {
            id: `note-ai-${Date.now()}`,
            label: action.secretNote.label,
            content: action.secretNote.content,
          },
        ],
      });
      setIsEnvelopeOpen(true);
    }
  };

  const resolvedPagesCount = resolveLetterPages(
    letter,
    Boolean(letter.videoEdits.hasVideo && videoObjectUrl)
  ).length;
  const clampedPageIndex = Math.max(0, Math.min(resolvedPagesCount - 1, activePageIndex));

  const localTermsDate = user
    ? getLocalTermsAcceptance(user.uid, OFFICIAL_TERMS_VERSION)
    : null;
  const hasAcceptedTerms = Boolean(
    user &&
      (userProfile?.acceptedTermsVersion === OFFICIAL_TERMS_VERSION || localTermsDate)
  );
  const acceptedTermsAt = userProfile?.acceptedTermsAt ?? localTermsDate;

  const handleAfterRegister = (
    registeredUser: User,
    provider: 'google' | 'email'
  ) => {
    setPendingTermsUser(registeredUser);
    setPostRegisterProvider(provider);
    setTermsRequireAcceptance(true);
    setTermsModalOpen(true);
  };

  const handleAcceptOfficialTerms = async () => {
    const targetUser = pendingTermsUser ?? user;
    if (targetUser) {
      await acceptOfficialTerms(targetUser, OFFICIAL_TERMS_VERSION);
      if (targetUser.emailVerified) {
        try {
          const refreshed = await getUserProfile(targetUser.uid);
          if (refreshed) setUserProfile(refreshed);
        } catch {
          // Local acceptance is already stored
        }
      } else {
        setUserProfile({
          uid: targetUser.uid,
          displayName: targetUser.displayName || 'Usuario',
          email: targetUser.email || '',
          acceptedTermsVersion: OFFICIAL_TERMS_VERSION,
          acceptedTermsAt: new Date(),
          planId: 'basico',
          aiVideosUsed: 0,
          aiVideosMonthKey: getCurrentMonthKey(),
        });
      }
    }
    setTermsRequireAcceptance(false);
    setPostRegisterProvider(null);
    setPendingTermsUser(null);
    setTermsModalOpen(false);
  };

  const handleOpenTermsDialog = () => {
    setPostRegisterProvider(null);
    setPendingTermsUser(null);
    setTermsRequireAcceptance(Boolean(user && !hasAcceptedTerms));
    setTermsModalOpen(true);
  };

  const uiTheme = resolveStudioTheme(studioThemeId, customColors);
  const editorTab: EditorTab =
    activeSection === 'diseno' || activeSection === 'plantillas' ? activeSection : 'redactar';
  const openedNoticeCount = remoteLetters.filter((l) => l.status === 'opened').length;
  const isStudioUnlocked = Boolean(user && user.emailVerified);
  const effectiveAiEnabled = aiEnabled && (appConfig.aiGlobalEnabled || isAdmin);
  const effectiveCloudPublishEnabled = appConfig.cloudPublishEnabled || isAdmin;
  const currentBannerKey = `${appConfig.releaseVersion}|${appConfig.bannerTitle}|${appConfig.bannerMessage}`;
  const showAnnouncementBanner =
    !isRecipientMode &&
    appConfig.bannerEnabled &&
    dismissedBannerKey !== currentBannerKey;

  const currentMonthKey = getCurrentMonthKey();
  const firestorePlanId: PlanId = normalizePlanId(userProfile?.planId);
  const paidPlanId: PlanId = pseSubscription ? pseSubscription.planId : 'basico';
  const activePlanId: PlanId =
    getPlanTierRank(paidPlanId) > getPlanTierRank(firestorePlanId)
      ? paidPlanId
      : firestorePlanId;
  const remoteMonthVideosUsed =
    userProfile?.aiVideosMonthKey === currentMonthKey ? userProfile?.aiVideosUsed ?? 0 : 0;
  const localMonthVideosUsed = user ? getLocalAiVideoCount(user.uid, currentMonthKey) : 0;
  const monthlyAiVideosUsed = Math.max(remoteMonthVideosUsed, localMonthVideosUsed);
  const aiStyleProfile = userProfile?.aiStyleProfile ?? '';

  const handleSaveAiStyleProfile = async (nextStyle: string) => {
    if (!user || !user.emailVerified) return;
    await saveUserAiStyleProfile(user, nextStyle);
    const clean = nextStyle.trim().slice(0, 400);
    setUserProfile((prev) => (prev ? { ...prev, aiStyleProfile: clean } : prev));
  };

  useEffect(() => {
    if (!isStudioUnlocked || isRecipientMode) return;
    if (isAdmin && wantsAdminRouteFromLocation() && !handledAdminQueryRef.current) {
      handledAdminQueryRef.current = true;
      setActiveSection('admin');
      return;
    }
    if (activeSection === 'admin' && !isAdmin) {
      setActiveSection('inicio');
    } else if (activeSection === 'imagen' && !appConfig.imageStudioEnabled && !isAdmin) {
      setActiveSection('inicio');
    }
  }, [isStudioUnlocked, isRecipientMode, isAdmin, activeSection, appConfig.imageStudioEnabled]);

  const renderMaintenanceScreen = (signedInUser: User | null) => (
    <div
      data-ui-font={appUiFont}
      style={{ backgroundColor: uiTheme.appBg, color: uiTheme.textPrimary }}
      className="min-h-screen flex items-center justify-center p-6"
    >
      <div
        style={{ backgroundColor: uiTheme.panelBg, borderColor: uiTheme.border }}
        className="max-w-md w-full rounded-2xl border p-8 text-center space-y-5 shadow-lg"
      >
        <div className="flex flex-col items-center gap-3">
          <img
            src="/assets/aistudio/teamhuman-profile__2__3306441f.jpg"
            alt="Studios Star"
            className="h-16 w-16 rounded-full object-cover shadow-sm ring-1 ring-black/10"
          />
          <span
            style={{ color: uiTheme.accent }}
            className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-widest"
          >
            <Wrench className="w-3.5 h-3.5" />
            <span>Mantenimiento en curso</span>
          </span>
        </div>

        <h1 className="font-editorial text-3xl font-semibold leading-tight">
          Volvemos en unos minutos
        </h1>
        <p className="text-sm leading-relaxed" style={{ color: uiTheme.textMuted }}>
          {appConfig.maintenanceMessage}
        </p>

        <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
          <a
            href={OFFICIAL_DISCORD_INVITE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-semibold hover:opacity-90"
          >
            <Users className="w-3.5 h-3.5" />
            <span>Unirse al Discord (avisos en vivo)</span>
            <ExternalLink className="w-3 h-3" />
          </a>

          {signedInUser ? (
            <button
              type="button"
              onClick={() => void signOut(auth)}
              style={{
                backgroundColor: uiTheme.softControlBg,
                color: uiTheme.textPrimary,
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer hover:opacity-85"
            >
              <Shield className="w-3.5 h-3.5" />
              <span>Entrar con otra cuenta (Admin)</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setShowAdminAuthOverride(true)}
              style={{ backgroundColor: uiTheme.accent }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer hover:opacity-90"
            >
              <Shield className="w-3.5 h-3.5" />
              <span>Acceso administrador</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );

  const showCheckingAuth = !isRecipientMode && !authReady;
  const showMaintenanceGate =
    !showCheckingAuth &&
    !isRecipientMode &&
    appConfig.maintenanceMode &&
    !isAdmin &&
    (isStudioUnlocked || !showAdminAuthOverride);
  const showAuthGateScreen =
    !showCheckingAuth && !showMaintenanceGate && !isRecipientMode && !isStudioUnlocked;

  const renderGlobalSystemOverlays = () => (
    <>
      <PWAUpdateToast
        studioThemeId={studioThemeId}
        customColors={customColors}
        releaseVersion={appConfig.releaseVersion}
      />
      <OfflineIndicator />
    </>
  );

  const showNavidadSnowOverlay =
    !isRecipientMode &&
    (navidadSnow ||
      userMode === 'navidad' ||
      studioThemeId === 'navidad' ||
      studioThemeId === 'navidad_blanco');

  if (showCheckingAuth || showMaintenanceGate || showAuthGateScreen) {
    return (
      <>
        {showCheckingAuth ? (
          <div
            data-ui-font={appUiFont}
            style={{ backgroundColor: uiTheme.appBg, color: uiTheme.textPrimary }}
            className="min-h-screen flex flex-col items-center justify-center p-6 gap-4"
          >
            <img
              src="/assets/aistudio/teamhuman-profile__2__3306441f.jpg"
              alt="Studios Star"
              className="h-16 w-16 rounded-full object-cover shadow-md ring-1 ring-black/10"
            />
            <p className="text-xs font-medium" style={{ color: uiTheme.textMuted }}>
              Verificando sesión en Studios Star...
            </p>
          </div>
        ) : showMaintenanceGate ? (
          renderMaintenanceScreen(user)
        ) : (
          <div data-ui-font={appUiFont}>
            <AuthGate
              user={user}
              studioThemeId={studioThemeId}
              customColors={customColors}
              onAfterRegister={handleAfterRegister}
              onOpenTerms={handleOpenTermsDialog}
            />

            <TermsModal
              isOpen={termsModalOpen}
              onClose={() => {
                setTermsModalOpen(false);
                setTermsRequireAcceptance(false);
                setPostRegisterProvider(null);
                setPendingTermsUser(null);
              }}
              studioThemeId={studioThemeId}
              customColors={customColors}
              requireAcceptance={termsRequireAcceptance}
              onAccept={handleAcceptOfficialTerms}
              acceptedAt={acceptedTermsAt}
              userEmail={(pendingTermsUser ?? user)?.email ?? null}
              postRegisterProvider={postRegisterProvider}
            />
          </div>
        )}
        {renderGlobalSystemOverlays()}
      </>
    );
  }

  return (
    <>
    <div
      data-ui-font={appUiFont}
      style={{ backgroundColor: uiTheme.appBg, color: uiTheme.textPrimary }}
      className="min-h-screen flex flex-col transition-colors duration-300 relative"
    >
      {showNavidadSnowOverlay && (
        <div
          aria-hidden="true"
          className="no-print pointer-events-none fixed inset-0 z-10 overflow-hidden"
        >
          {Array.from({ length: 18 }, (_, i) => (
            <span
              key={i}
              className="navidad-flake"
              style={{
                left: `${(i * 5.7 + 2) % 98}%`,
                width: `${i % 3 === 0 ? 7 : 5}px`,
                height: `${i % 3 === 0 ? 7 : 5}px`,
                animationDuration: `${7 + (i % 6) * 1.6}s`,
                animationDelay: `${-(i * 0.9)}s`,
                opacity: studioThemeId === 'navidad_blanco' ? 0.55 : 0.72,
                background:
                  studioThemeId === 'navidad_blanco'
                    ? 'rgba(180, 35, 52, 0.25)'
                    : 'rgba(255, 255, 255, 0.78)',
              }}
            />
          ))}
        </div>
      )}
      {!isRecipientMode && appConfig.maintenanceMode && isAdmin && (
        <div className="no-print bg-amber-600 text-white px-4 py-1.5 text-[11px] font-medium flex items-center justify-center gap-2 text-center">
          <Wrench className="w-3.5 h-3.5 shrink-0" />
          <span>
            Modo mantenimiento activo para visitantes (visible solo para tu cuenta de administrador).
          </span>
        </div>
      )}

      {showAnnouncementBanner && (
        <div
          style={{
            backgroundColor:
              appConfig.bannerType === 'warning' ? '#B45309' : uiTheme.accent,
            color: '#FFFFFF',
          }}
          className="no-print px-4 py-2 text-xs flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5"
        >
          <div className="inline-flex items-center gap-2 min-w-0">
            <Megaphone className="w-3.5 h-3.5 shrink-0" />
            <span className="font-semibold">
              {appConfig.bannerTitle}
              {appConfig.releaseVersion ? ` · ${appConfig.releaseVersion}` : ''}
            </span>
            {appConfig.bannerMessage && (
              <span className="hidden md:inline opacity-90 truncate max-w-xl">
                — {appConfig.bannerMessage}
              </span>
            )}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                setReleaseNotesOpen(true);
                handleDismissBanner(currentBannerKey);
              }}
              className="px-2.5 py-0.5 rounded-lg bg-white/15 hover:bg-white/25 text-[11px] font-semibold cursor-pointer"
            >
              Ver novedades
            </button>
            <button
              type="button"
              onClick={() => handleDismissBanner(currentBannerKey)}
              aria-label="Cerrar anuncio"
              className="p-1 rounded hover:bg-white/15 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {showPermissionBanner && !isRecipientMode && (
        <div
          style={{
            backgroundColor: uiTheme.panelBg,
            borderColor: uiTheme.border,
            color: uiTheme.textPrimary,
          }}
          className="no-print border-b px-4 py-2 text-xs flex flex-wrap items-center justify-between gap-2.5"
        >
          <div className="flex items-center gap-2 min-w-0">
            <Bell className="w-3.5 h-3.5 shrink-0" style={{ color: uiTheme.accent }} />
            <span className="font-medium">
              Activa permisos de <strong>notificaciones</strong>, <strong>cámara</strong> y{' '}
              <strong>almacenamiento</strong> para usar avisos push, captura en vivo y descargas en Studios Star.
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={requestingAllPerms}
              onClick={async () => {
                setRequestingAllPerms(true);
                try {
                  await requestAllDevicePermissions();
                  await refreshPermissionsSnapshot();
                  dismissPermissionsPrompt();
                  setShowPermissionBanner(false);
                } finally {
                  setRequestingAllPerms(false);
                }
              }}
              style={{ backgroundColor: uiTheme.accent }}
              className="px-3 py-1 rounded-lg text-[11px] font-semibold text-white hover:opacity-90 cursor-pointer disabled:opacity-50"
            >
              {requestingAllPerms ? 'Solicitando...' : 'Permitir todo'}
            </button>
            <button
              type="button"
              onClick={() => {
                setNotificationsInitialTab('permisos');
                setNotificationsModalOpen(true);
              }}
              style={{ borderColor: uiTheme.border }}
              className="px-2.5 py-1 rounded-lg border text-[11px] font-medium hover:opacity-80 cursor-pointer"
            >
              Configurar
            </button>
            <button
              type="button"
              onClick={() => {
                dismissPermissionsPrompt();
                setShowPermissionBanner(false);
              }}
              aria-label="Cerrar recordatorio de permisos"
              style={{ color: uiTheme.textMuted }}
              className="p-1 rounded hover:opacity-75 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      <TopBar
        activeSection={activeSection}
        onSelectSection={handleSelectSection}
        onOpenShare={() => setShareModalOpen(true)}
        isRecipientMode={isRecipientMode}
        onExitRecipientMode={handleExitRecipientMode}
        studioThemeId={studioThemeId}
        customColors={customColors}
        user={user}
        onOpenAuth={() => setAuthModalOpen(true)}
        onOpenConsultBot={() => setConsultBotOpen(true)}
        openedNoticeCount={openedNoticeCount}
        friendsCount={friends.length}
        isAdmin={isAdmin}
        imageStudioEnabled={appConfig.imageStudioEnabled}
        planId={activePlanId}
        onOpenPlans={() => setPlansModalOpen(true)}
        unreadNotificationsCount={[...personalNotifications, ...appNotifications].filter((n) => !readNotificationIds.has(n.id)).length}
        pendingPermissionsCount={
          (permissionsSnapshot.notifications === 'prompt' ? 1 : 0) +
          (permissionsSnapshot.camera === 'prompt' ? 1 : 0) +
          (permissionsSnapshot.storage.status === 'prompt' ? 1 : 0)
        }
        onOpenNotifications={() => {
          setNotificationsInitialTab('notificaciones');
          setNotificationsModalOpen(true);
        }}
      />

      {!isRecipientMode &&
        (activeSection === 'imagen' ||
          activeSection === 'video' ||
          activeSection === 'animacion' ||
          activeSection === 'camara') && (
          <div
            style={{
              backgroundColor: uiTheme.panelBg,
              borderColor: uiTheme.border,
              color: uiTheme.textPrimary,
            }}
            className="no-print border-b px-4 sm:px-7 py-2"
          >
            <div className="mx-auto max-w-[1440px] flex items-center gap-2 overflow-x-auto no-scrollbar text-xs">
              <span
                className="text-[11px] font-semibold uppercase tracking-widest mr-2 shrink-0"
                style={{ color: uiTheme.textMuted }}
              >
                Multimedia
              </span>
              {(appConfig.imageStudioEnabled || isAdmin) && (
                <button
                  type="button"
                  onClick={() => setActiveSection('imagen')}
                  style={{
                    backgroundColor:
                      activeSection === 'imagen' ? uiTheme.accent : uiTheme.softControlBg,
                    color: activeSection === 'imagen' ? '#FFFFFF' : uiTheme.textPrimary,
                  }}
                  className="px-3 py-1.5 rounded-lg font-medium whitespace-nowrap cursor-pointer"
                >
                  Estudio de Imagen
                </button>
              )}
              <button
                type="button"
                onClick={() => setActiveSection('video')}
                style={{
                  backgroundColor:
                    activeSection === 'video' ? uiTheme.accent : uiTheme.softControlBg,
                  color: activeSection === 'video' ? '#FFFFFF' : uiTheme.textPrimary,
                }}
                className="px-3 py-1.5 rounded-lg font-medium whitespace-nowrap cursor-pointer"
              >
                Mini Estudio de Video
              </button>
              <button
                type="button"
                onClick={() => setActiveSection('animacion')}
                style={{
                  backgroundColor:
                    activeSection === 'animacion' ? uiTheme.accent : uiTheme.softControlBg,
                  color: activeSection === 'animacion' ? '#FFFFFF' : uiTheme.textPrimary,
                }}
                className="px-3 py-1.5 rounded-lg font-medium whitespace-nowrap cursor-pointer"
              >
                Estudio de Animación
              </button>
              <button
                type="button"
                onClick={() => setActiveSection('camara')}
                style={{
                  backgroundColor:
                    activeSection === 'camara' ? uiTheme.accent : uiTheme.softControlBg,
                  color: activeSection === 'camara' ? '#FFFFFF' : uiTheme.textPrimary,
                }}
                className="px-3 py-1.5 rounded-lg font-medium whitespace-nowrap cursor-pointer"
              >
                Cámara en vivo
              </button>
            </div>
          </div>
        )}

      {isRecipientMode ? (
        <main className="flex-1">
          {cloudNotFound ? (
            <div className="min-h-[calc(100vh-65px)] flex items-center justify-center p-6">
              <div
                style={{
                  backgroundColor: uiTheme.panelBg,
                  borderColor: uiTheme.border,
                }}
                className="max-w-md w-full rounded-2xl border p-8 text-center space-y-4"
              >
                <h1 className="font-editorial text-2xl font-semibold">
                  Carta no disponible
                </h1>
                <p className="text-sm" style={{ color: uiTheme.textMuted }}>
                  Esta carta en la nube fue eliminada o el enlace no corresponde a ninguna carta publicada.
                </p>
                <button
                  type="button"
                  onClick={handleExitRecipientMode}
                  style={{ backgroundColor: uiTheme.accent }}
                  className="px-5 py-2.5 rounded-xl text-sm font-medium text-white cursor-pointer"
                >
                  Ir al estudio de cartas
                </button>
              </div>
            </div>
          ) : (
            <EnvelopeStage
              letter={letter}
              isOpen={isEnvelopeOpen}
              onOpenChange={handleEnvelopeOpenChange}
              isPlayingMelody={isPlayingMelody}
              onToggleMelody={handleToggleMelody}
              onStartMelodyIfConfigured={handleStartMelodyIfConfigured}
              videoObjectUrl={videoObjectUrl}
              animationReplayKey={animationReplayKey}
              onSealBrokenForTracking={cloudLetterId ? handleSealBrokenForTracking : undefined}
              onRemoteReactionSelected={cloudLetterId ? handleRemoteReactionSelected : undefined}
              initialReaction={cloudRecord?.lastReaction || null}
              activePageIndex={clampedPageIndex}
              onPageChange={setActivePageIndex}
            />
          )}
        </main>
      ) : activeSection === 'inicio' ? (
        <main className="flex-1">
          <HomeWelcome
            letter={letter}
            studioThemeId={studioThemeId}
            customColors={customColors}
            onSelectStudioTheme={handleSelectStudioTheme}
            onUpdateCustomColors={handleUpdateCustomColors}
            onStartWriting={() => setActiveSection('redactar')}
            onOpenTemplates={() => setActiveSection('plantillas')}
            onOpenDesign={() => setActiveSection('diseno')}
            onOpenImageStudio={() => setActiveSection('imagen')}
            onOpenVideoStudio={() => setActiveSection('video')}
            onOpenAnimationStudio={() => setActiveSection('animacion')}
            onOpenFriends={() => setActiveSection('amigos')}
            friendsCount={friends.length}
            onOpenAiAlliance={() => handleOpenAiAssistant('alliance')}
            onOpenConsultBot={() => setConsultBotOpen(true)}
            onOpenCamera={() => setActiveSection('camara')}
            onOpenTracking={() => setActiveSection('seguimiento')}
            onOpenEmpresas={() => setActiveSection('empresas')}
            onOpenAdmin={() => setActiveSection('admin')}
            onOpenTerms={handleOpenTermsDialog}
            onOpenPlans={() => setPlansModalOpen(true)}
            onOpenNotifications={() => {
              setNotificationsInitialTab('notificaciones');
              setNotificationsModalOpen(true);
            }}
            unreadNotificationsCount={[...personalNotifications, ...appNotifications].filter((n) => !readNotificationIds.has(n.id)).length}
            pendingPermissionsCount={
              (permissionsSnapshot.notifications === 'prompt' ? 1 : 0) +
              (permissionsSnapshot.camera === 'prompt' ? 1 : 0) +
              (permissionsSnapshot.storage.status === 'prompt' ? 1 : 0)
            }
            onApplyQuickStyle={handleApplyQuickStyle}
            userMode={userMode}
            onSelectUserMode={handleSelectUserMode}
            appUiFontId={appUiFont}
            onSelectAppUiFont={handleSelectAppUiFont}
            navidadSnow={navidadSnow}
            onToggleNavidadSnow={handleToggleNavidadSnow}
            imageStudioEnabled={appConfig.imageStudioEnabled}
            isAdmin={isAdmin}
            planId={activePlanId}
            isPreviewOpen={isEnvelopeOpen}
            onPreviewOpenChange={handleEnvelopeOpenChange}
            isPlayingMelody={isPlayingMelody}
            onToggleMelody={handleToggleMelody}
            onStartMelodyIfConfigured={handleStartMelodyIfConfigured}
            videoObjectUrl={videoObjectUrl}
            activePageIndex={clampedPageIndex}
            onPageChange={setActivePageIndex}
            classicalSnapshot={classicalSnapshot}
            onClassicalTogglePlay={handleClassicalTogglePlay}
            onClassicalPlayTrack={handleClassicalPlayTrack}
            onClassicalNext={handleClassicalNext}
            onClassicalPrev={handleClassicalPrev}
            onClassicalVolumeChange={(vol) => classicalPlayerRef.current?.setVolume(vol)}
            onClassicalToggleLoop={() => classicalPlayerRef.current?.toggleLoopMode()}
          />
        </main>
      ) : activeSection === 'imagen' && (appConfig.imageStudioEnabled || isAdmin) ? (
        <main className="flex-1">
          <ImageStudioSection
            studioThemeId={studioThemeId}
            customColors={customColors}
            currentLetterImage={letter.customImageDataUrl}
            planId={activePlanId}
            isAdmin={isAdmin}
            onOpenPlans={() => setPlansModalOpen(true)}
            onUsePhotoInLetter={handleUsePhotoInLetter}
            onOpenCamera={() => setActiveSection('camara')}
          />
        </main>
      ) : activeSection === 'video' ? (
        <main className="flex-1">
          <VideoStudioSection
            studioThemeId={studioThemeId}
            customColors={customColors}
            letter={letter}
            onUpdateVideoEdits={(patch) =>
              handleUpdateLetter({
                ...letter,
                videoEdits: {
                  ...letter.videoEdits,
                  ...patch,
                },
              })
            }
            videoObjectUrl={videoObjectUrl}
            onUploadVideo={handleUploadVideo}
            onRemoveVideo={handleRemoveVideo}
            onUseFrameAsPhoto={handleUsePhotoInLetter}
            onApplyToLetter={() => {
              setIsEnvelopeOpen(true);
              setActiveSection('redactar');
            }}
            user={user}
            planId={activePlanId}
            isAdmin={isAdmin}
            aiVideosUsed={monthlyAiVideosUsed}
            aiStyleProfile={aiStyleProfile}
            onSaveAiStyleProfile={handleSaveAiStyleProfile}
            onOpenPlans={() => setPlansModalOpen(true)}
            onAiVideoCreated={(nextCount) => {
              setUserProfile((prev) =>
                prev
                  ? {
                      ...prev,
                      aiVideosMonthKey: currentMonthKey,
                      aiVideosUsed:
                        prev.aiVideosMonthKey === currentMonthKey
                          ? Math.max(prev.aiVideosUsed ?? 0, nextCount)
                          : nextCount,
                    }
                  : prev
              );
            }}
          />
        </main>
      ) : activeSection === 'animacion' ? (
        <main className="flex-1">
          <AnimationStudioSection
            studioThemeId={studioThemeId}
            customColors={customColors}
            user={user}
            planId={activePlanId}
            isAdmin={isAdmin}
            currentLetterImage={letter.customImageDataUrl}
            onOpenAuth={() => setAuthModalOpen(true)}
            onOpenPlans={() => setPlansModalOpen(true)}
            onUseAnimationInLetter={async (file) => {
              await handleUploadVideo(file);
              setIsEnvelopeOpen(true);
              setActiveSection('redactar');
            }}
          />
        </main>
      ) : activeSection === 'camara' ? (
        <main className="flex-1">
          <CameraCaptureSection
            studioThemeId={studioThemeId}
            customColors={customColors}
            onUsePhotoInLetter={handleUsePhotoInLetter}
            onOpenPermissions={() => {
              setNotificationsInitialTab('permisos');
              setNotificationsModalOpen(true);
            }}
          />
        </main>
      ) : activeSection === 'empresas' ? (
        <main className="flex-1">
          <EnterpriseStudioSection
            studioThemeId={studioThemeId}
            customColors={customColors}
            user={user}
            planId={activePlanId}
            isAdmin={isAdmin}
            onOpenAuth={() => setAuthModalOpen(true)}
            onOpenPlans={() => setPlansModalOpen(true)}
            onUseAdImageInLetter={(dataUrl) => handleUsePhotoInLetter(dataUrl, false)}
            onUseAdVideoInLetter={async (file) => {
              await handleUploadVideo(file);
              setIsEnvelopeOpen(true);
              setActiveSection('redactar');
            }}
          />
        </main>
      ) : activeSection === 'amigos' ? (
        <main className="flex-1">
          <FriendsSection
            user={user}
            friends={friends}
            loadingFriends={loadingFriends}
            studioThemeId={studioThemeId}
            customColors={customColors}
            onOpenAuth={() => setAuthModalOpen(true)}
            onComposeForFriend={handleComposeForFriend}
          />
        </main>
      ) : activeSection === 'seguimiento' ? (
        <main className="flex-1">
          <RemoteLettersDashboard
            user={user}
            remoteLetters={remoteLetters}
            activeRemoteId={activeRemoteId}
            loadingLetters={loadingLetters}
            studioThemeId={studioThemeId}
            customColors={customColors}
            onOpenAuth={() => setAuthModalOpen(true)}
            onPublishCurrentLetter={async () => {
              await handlePublishToCloud();
            }}
            onEditRemoteLetter={handleEditRemoteLetter}
            onDeleteRemoteLetter={handleDeleteRemoteLetter}
            onPreviewRemoteLetter={handlePreviewRemoteLetter}
            cloudPublishEnabled={effectiveCloudPublishEnabled}
          />
        </main>
      ) : activeSection === 'admin' && isAdmin ? (
        <main className="flex-1">
          <AdminDashboard
            user={user}
            isAdmin={isAdmin}
            studioThemeId={studioThemeId}
            customColors={customColors}
            appConfig={appConfig}
            onEditRemoteLetter={handleEditRemoteLetter}
            onPreviewRemoteLetter={handlePreviewRemoteLetter}
            onDeleteRemoteLetter={handleDeleteRemoteLetter}
          />
        </main>
      ) : (
        <main className="flex-1 flex flex-col lg:flex-row">
          <StudioEditor
            letter={letter}
            onChange={handleUpdateLetter}
            activeTab={editorTab}
            onTabChange={(tab) => setActiveSection(tab)}
            isPreviewOpen={isEnvelopeOpen}
            onPreviewOpenChange={handleEnvelopeOpenChange}
            isPlayingMelody={isPlayingMelody}
            onPreviewMelody={handlePreviewMelody}
            studioThemeId={studioThemeId}
            customColors={customColors}
            onSelectStudioTheme={handleSelectStudioTheme}
            onUpdateCustomColors={handleUpdateCustomColors}
            videoObjectUrl={videoObjectUrl}
            onUploadVideo={handleUploadVideo}
            onRemoveVideo={handleRemoveVideo}
            audioObjectUrl={audioObjectUrl}
            onUploadAudio={handleUploadAudio}
            onRemoveAudio={handleRemoveAudio}
            onReplayAnimation={() => setAnimationReplayKey((k) => k + 1)}
            onOpenCamera={() => setActiveSection('camara')}
            activeRemoteId={activeRemoteId}
            onSyncRemoteLetter={handleSyncRemoteChanges}
            onDetachRemoteLetter={() => setActiveRemoteId(null)}
            activePageIndex={clampedPageIndex}
            onPageChange={setActivePageIndex}
            canUndo={undoStack.length > 0}
            onUndo={handleUndo}
            onOpenAiAssistant={handleOpenAiAssistant}
            onOpenVideoStudio={() => setActiveSection('video')}
            onApplyQuickStyle={handleApplyQuickStyle}
            planId={activePlanId}
            isAdmin={isAdmin}
            onOpenPlans={() => setPlansModalOpen(true)}
            userMode={userMode}
            onSelectUserMode={handleSelectUserMode}
            appUiFontId={appUiFont}
            onSelectAppUiFont={handleSelectAppUiFont}
            navidadSnow={navidadSnow}
            onToggleNavidadSnow={handleToggleNavidadSnow}
            onUpdateSoundSettings={handleUpdateSoundSettings}
          />

          <section className="flex-1 min-w-0">
            <EnvelopeStage
              letter={letter}
              isOpen={isEnvelopeOpen}
              onOpenChange={handleEnvelopeOpenChange}
              isPlayingMelody={isPlayingMelody}
              onToggleMelody={handleToggleMelody}
              onStartMelodyIfConfigured={handleStartMelodyIfConfigured}
              videoObjectUrl={videoObjectUrl}
              animationReplayKey={animationReplayKey}
              activePageIndex={clampedPageIndex}
              onPageChange={setActivePageIndex}
            />
          </section>
        </main>
      )}

      {!isRecipientMode && !aiPanelOpen && !consultBotOpen && (
        <div className="no-print fixed bottom-5 right-5 z-30 flex items-center gap-2">
          <button
            type="button"
            onClick={() => setConsultBotOpen(true)}
            style={{
              backgroundColor: uiTheme.panelBg,
              borderColor: uiTheme.border,
              color: uiTheme.textPrimary,
            }}
            className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl border text-xs font-semibold shadow-lg cursor-pointer hover:opacity-90"
          >
            <Bot className="w-4 h-4 text-indigo-600" />
            <span>Bot Discord</span>
          </button>

          {effectiveAiEnabled && (
            <button
              type="button"
              onClick={() => setAiPanelOpen(true)}
              style={{ backgroundColor: uiTheme.accent }}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold text-white shadow-lg cursor-pointer hover:opacity-95"
            >
              <Sparkles className="w-4 h-4" />
              <span>INCOGNIT</span>
            </button>
          )}
        </div>
      )}

      <BotConsultasDrawer
        isOpen={!isRecipientMode && consultBotOpen}
        onClose={() => setConsultBotOpen(false)}
        user={user}
        studioThemeId={studioThemeId}
        customColors={customColors}
        onOpenPlans={() => {
          setConsultBotOpen(false);
          setPlansModalOpen(true);
        }}
      />

      <AiAssistantPanel
        isOpen={!isRecipientMode && effectiveAiEnabled && aiPanelOpen}
        onClose={() => setAiPanelOpen(false)}
        letter={letter}
        activePageIndex={clampedPageIndex}
        hasVideoActive={Boolean(letter.videoEdits.hasVideo && videoObjectUrl)}
        preferredMode={aiPreferredMode}
        onApplyAiAction={handleApplyAiAction}
        onImportImageToLetter={(dataUrl) => handleUsePhotoInLetter(dataUrl, false)}
        studioThemeId={studioThemeId}
        customColors={customColors}
        planId={activePlanId}
        isAdmin={isAdmin}
        aiStyleProfile={aiStyleProfile}
        onSaveAiStyleProfile={handleSaveAiStyleProfile}
        onOpenPlans={() => setPlansModalOpen(true)}
      />

      <PlansModal
        isOpen={plansModalOpen}
        onClose={() => setPlansModalOpen(false)}
        user={user}
        currentPlanId={activePlanId}
        requestedPlanId={userProfile?.requestedPlanId}
        aiVideosUsed={monthlyAiVideosUsed}
        isAdmin={isAdmin}
        studioThemeId={studioThemeId}
        customColors={customColors}
        pseSubscription={pseSubscription}
        psePaymentReturn={psePaymentReturn}
        onClearPsePaymentReturn={() => setPsePaymentReturn(null)}
        onOpenAuth={() => {
          setPlansModalOpen(false);
          setAuthModalOpen(true);
        }}
        onOpenConsultBot={() => setConsultBotOpen(true)}
        onOpenEmpresas={() => setActiveSection('empresas')}
        onPlanChanged={(nextPlan, nextPseSub) => {
          if (nextPseSub !== undefined) {
            setPseSubscription(nextPseSub);
          }
          if (!nextPseSub) {
            setUserProfile((prev) =>
              prev ? { ...prev, planId: nextPlan, planUpdatedAt: new Date() } : prev
            );
          }
        }}
        onPlanRequested={(targetPlan) => {
          setUserProfile((prev) =>
            prev ? { ...prev, requestedPlanId: targetPlan, requestedPlanAt: new Date() } : prev
          );
        }}
      />

      <ShareModal
        isOpen={shareModalOpen}
        onClose={() => setShareModalOpen(false)}
        letter={letter}
        onOpenRecipientView={handleEnterRecipientTest}
        studioThemeId={studioThemeId}
        customColors={customColors}
        user={user}
        activeRemoteId={activeRemoteId}
        onOpenAuth={() => {
          setShareModalOpen(false);
          setAuthModalOpen(true);
        }}
        onPublishToCloud={handlePublishToCloud}
        onSyncRemoteChanges={handleSyncRemoteChanges}
        onGoToTracking={() => setActiveSection('seguimiento')}
        cloudPublishEnabled={effectiveCloudPublishEnabled}
      />

      <AuthModal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        user={user}
        studioThemeId={studioThemeId}
        customColors={customColors}
        hasAcceptedTerms={hasAcceptedTerms}
        onAfterRegister={handleAfterRegister}
        onOpenTerms={handleOpenTermsDialog}
        onAccountUpdated={() => {
          setAuthRefreshTick((t) => t + 1);
          if (auth.currentUser?.emailVerified) {
            void getUserProfile(auth.currentUser.uid)
              .then((prof) => {
                if (prof) setUserProfile(prof);
              })
              .catch(() => {});
          }
        }}
      />

      <TermsModal
        isOpen={termsModalOpen}
        onClose={() => {
          setTermsModalOpen(false);
          setTermsRequireAcceptance(false);
          setPostRegisterProvider(null);
          setPendingTermsUser(null);
        }}
        studioThemeId={studioThemeId}
        customColors={customColors}
        requireAcceptance={termsRequireAcceptance}
        onAccept={handleAcceptOfficialTerms}
        acceptedAt={acceptedTermsAt}
        userEmail={(pendingTermsUser ?? user)?.email ?? null}
        postRegisterProvider={postRegisterProvider}
      />

      <ReleaseNotesModal
        isOpen={releaseNotesOpen}
        onClose={() => setReleaseNotesOpen(false)}
        appConfig={appConfig}
        studioThemeId={studioThemeId}
        customColors={customColors}
      />

      <NotificationsAndPermissionsModal
        isOpen={!isRecipientMode && notificationsModalOpen}
        onClose={() => setNotificationsModalOpen(false)}
        user={user}
        isAdmin={isAdmin}
        studioThemeId={studioThemeId}
        customColors={customColors}
        notifications={[...personalNotifications, ...appNotifications]}
        readIds={readNotificationIds}
        permissions={permissionsSnapshot}
        onRefreshPermissions={refreshPermissionsSnapshot}
        onMarkAllRead={() => {
          const merged = [...personalNotifications, ...appNotifications].map((n) => n.id);
          const next = new Set([...readNotificationIds, ...merged]);
          setReadNotificationIds(next);
          saveReadNotificationIds(next);
        }}
        onMarkRead={(id) => {
          const next = new Set(readNotificationIds);
          next.add(id);
          setReadNotificationIds(next);
          saveReadNotificationIds(next);
        }}
        onNavigateSection={(sec) => setActiveSection(sec)}
        onNotificationsUpdated={fetchAppNotifications}
        onPersonalNotificationSent={(item) => {
          setPersonalNotifications((prev) => [item, ...prev].slice(0, 20));
        }}
        initialTab={notificationsInitialTab}
      />
    </div>
    {renderGlobalSystemOverlays()}
    </>
  );
}
