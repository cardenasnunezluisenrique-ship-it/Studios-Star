import { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { DEFAULT_LETTER, DEFAULT_SOUND_SETTINGS, DEFAULT_VIDEO_EDITS } from '../data/presets';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  AdminUserProfileRow,
  AdminUserRecord,
  AppGlobalConfig,
  BotApprovalLogRecord,
  BotConfigRecord,
  BotLogActor,
  BotLogCategory,
  BotLogDecision,
  FriendCategoryId,
  FriendContactRecord,
  LetterData,
  NequiPaymentRecord,
  RemoteLetterRecord,
  SoundAmbientLayerId,
} from '../types/letter';
import { normalizeLetterData } from './share';

import {
  getCurrentMonthKey,
  isPaidPlanId,
  normalizePlanId,
  OFFICIAL_NEQUI_NUMBER,
  PaidPlanId,
  PlanId,
  STUDIO_PLANS,
} from '../data/plans';

export const PRIMARY_ADMIN_EMAIL = 'cardenasnunezluisenrique@gmail.com';

export const DEFAULT_APP_CONFIG: AppGlobalConfig = {
  configId: 'studio',
  bannerEnabled: true,
  bannerType: 'release',
  bannerTitle: 'Studios Star v5.5 · Tarifas Oficiales, Permisos Inteligentes y Notificaciones',
  bannerMessage:
    'Actualización 5.5: Plan Empresas $50.000, Animación $40.000, Video & Clips $29.990, Sonido $15.000 y Cartas $15.000, más permisos de Notificaciones/Cámara/Almacenamiento y notificaciones enviables.',
  releaseVersion: 'v5.5',
  releaseNotes:
    '• Tarifas oficiales COP v5.5: Plan Empresas ($50.000/mes), Animación IA ($40.000/mes), Video & Clips ($29.990/mes), Sonido & Piano ($15.000/mes) y Cartas VIP ($15.000/mes).\n• Permisos de dispositivo: solicitud guiada para Notificaciones, Cámara y Almacenamiento persistente (incluyendo APK Android).\n• Sistema de Notificaciones enviables: centro de avisos en vivo, notificaciones push locales y envíos globales desde Administración con opción Discord @everyone.\n• Consola Admin ampliada: gestión de solicitudes de Empresas, difusión de notificaciones, exportación CSV y diagnósticos en tiempo real.',
  maintenanceMode: false,
  maintenanceMessage:
    'Estamos realizando mejoras rápidas en Studios Star. Volvemos en unos minutos.',
  aiGlobalEnabled: true,
  cloudPublishEnabled: true,
  imageStudioEnabled: true,
  updatedBy: PRIMARY_ADMIN_EMAIL,
  updatedAt: null,
};

export function isPrimaryAdminUser(user: User | null): boolean {
  return Boolean(
    user &&
      user.emailVerified &&
      user.email &&
      user.email.toLowerCase() === PRIMARY_ADMIN_EMAIL.toLowerCase()
  );
}

export const OFFICIAL_TERMS_VERSION = '2026-11-24-v1';
export const MAX_AI_VIDEOS_PER_USER = 10;
const TERMS_ACCEPT_STORAGE_KEY = 'epistolario_terms_accepted_v1';
const AI_VIDEO_COUNT_STORAGE_KEY = 'epistolario_ai_video_monthly_v2';

export interface UserProfileRecord {
  uid: string;
  displayName: string;
  email: string;
  photoURL?: string;
  acceptedTermsVersion?: string;
  acceptedTermsAt?: Date | null;
  planId: PlanId;
  aiVideosUsed: number;
  aiVideosMonthKey: string;
  requestedPlanId?: PaidPlanId;
  requestedPlanAt?: Date | null;
  planUpdatedAt?: Date | null;
  aiStyleProfile?: string;
}

export function getLocalAiVideoCount(uid: string, monthKey = getCurrentMonthKey()): number {
  try {
    const raw = localStorage.getItem(AI_VIDEO_COUNT_STORAGE_KEY);
    if (!raw) return 0;
    const map: Record<string, number> = JSON.parse(raw);
    const val = Number(map[`${uid}|${monthKey}`]);
    if (!Number.isFinite(val)) return 0;
    return Math.max(0, Math.min(10000, Math.floor(val)));
  } catch {
    return 0;
  }
}

export function saveLocalAiVideoCount(
  uid: string,
  count: number,
  monthKey = getCurrentMonthKey()
): void {
  try {
    const raw = localStorage.getItem(AI_VIDEO_COUNT_STORAGE_KEY);
    const map: Record<string, number> = raw ? JSON.parse(raw) : {};
    const key = `${uid}|${monthKey}`;
    const clamped = Math.max(0, Math.min(10000, Math.floor(count)));
    map[key] = Math.max(Number(map[key]) || 0, clamped);
    localStorage.setItem(AI_VIDEO_COUNT_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage issues
  }
}

export function saveLocalTermsAcceptance(uid: string, version = OFFICIAL_TERMS_VERSION): void {
  try {
    const raw = localStorage.getItem(TERMS_ACCEPT_STORAGE_KEY);
    const map: Record<string, { version: string; at: string }> = raw ? JSON.parse(raw) : {};
    map[uid] = { version, at: new Date().toISOString() };
    localStorage.setItem(TERMS_ACCEPT_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage issues
  }
}

export function getLocalTermsAcceptance(
  uid: string,
  version = OFFICIAL_TERMS_VERSION
): Date | null {
  try {
    const raw = localStorage.getItem(TERMS_ACCEPT_STORAGE_KEY);
    if (!raw) return null;
    const map: Record<string, { version: string; at: string }> = JSON.parse(raw);
    const entry = map[uid];
    if (entry && entry.version === version) {
      const parsed = new Date(entry.at);
      return Number.isNaN(parsed.getTime()) ? new Date() : parsed;
    }
    return null;
  } catch {
    return null;
  }
}

function toDateOrNull(val: unknown): Date | null {
  if (!val) return null;
  if (val instanceof Timestamp) return val.toDate();
  if (val instanceof Date) return val;
  return null;
}

function stripUndefinedDeep<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefinedDeep(item)) as unknown as T;
  }
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = stripUndefinedDeep(v);
      }
    }
    return out as T;
  }
  return value;
}

export function sanitizeLetterDataForFirestore(letter: LetterData): Record<string, unknown> {
  const safe: LetterData = {
    ...DEFAULT_LETTER,
    ...letter,
    recipient: (letter.recipient || 'Destinatario').slice(0, 100),
    sender: (letter.sender || 'Remitente').slice(0, 100),
    body: (letter.body || '').slice(0, 25000),
    videoEdits: letter.videoEdits.hasVideo ? { ...DEFAULT_VIDEO_EDITS } : letter.videoEdits,
  };

  if (safe.melody === 'custom_audio' && !safe.customMusicUrl) {
    safe.melody = 'nocturne';
    delete safe.customMusicName;
  }

  if (safe.customMusicUrl) {
    safe.customMusicUrl = safe.customMusicUrl.trim().slice(0, 500);
  }
  if (safe.customMusicName) {
    safe.customMusicName = safe.customMusicName.trim().slice(0, 100);
  }
  if (safe.bookletTitle) {
    safe.bookletTitle = safe.bookletTitle.trim().slice(0, 80);
  }
  if (safe.stampText) {
    safe.stampText = safe.stampText.trim().slice(0, 12);
  }
  if (safe.signatureNote) {
    safe.signatureNote = safe.signatureNote.trim().slice(0, 100);
  }
  if (Array.isArray(safe.interactiveButtons)) {
    safe.interactiveButtons = safe.interactiveButtons.slice(0, 10).map((b) => ({
      ...b,
      label: (b.label || '').slice(0, 120),
      ...(b.secondaryLabel ? { secondaryLabel: b.secondaryLabel.slice(0, 160) } : {}),
      ...(b.revealText ? { revealText: b.revealText.slice(0, 600) } : {}),
      ...(b.code ? { code: b.code.slice(0, 24) } : {}),
      ...(b.validity ? { validity: b.validity.slice(0, 80) } : {}),
    }));
  }
  if (Array.isArray(safe.pages)) {
    safe.pages = safe.pages.slice(0, 8).map((p, idx) => ({
      id: (p.id || `page-${idx + 1}`).slice(0, 40),
      title: (p.title || `Página ${idx + 1}`).slice(0, 60),
      ...(p.heading ? { heading: p.heading.slice(0, 100) } : {}),
      body: (p.body || '').slice(0, 8000),
      ...(p.pullQuote ? { pullQuote: p.pullQuote.slice(0, 260) } : {}),
      includeMedia: Boolean(p.includeMedia),
      includeExtras: Boolean(p.includeExtras),
    }));
  }

  if (safe.exclusiveSuite) {
    const suite = safe.exclusiveSuite;
    safe.exclusiveSuite = {
      ...(suite.requiredTier ? { requiredTier: suite.requiredTier } : {}),
      ...(suite.editionLabel ? { editionLabel: suite.editionLabel.trim().slice(0, 80) } : {}),
      ...(suite.atmosphere ? { atmosphere: suite.atmosphere } : {}),
      ...(suite.epigraph ? { epigraph: suite.epigraph.trim().slice(0, 260) } : {}),
      ...(suite.passcode
        ? {
            passcode: {
              enabled: Boolean(suite.passcode.enabled),
              code: (suite.passcode.code || '').trim().slice(0, 32),
              ...(suite.passcode.hint ? { hint: suite.passcode.hint.trim().slice(0, 120) } : {}),
            },
          }
        : {}),
      ...(suite.voiceNarration
        ? {
            voiceNarration: {
              enabled: Boolean(suite.voiceNarration.enabled),
              ...(suite.voiceNarration.voiceLabel
                ? { voiceLabel: suite.voiceNarration.voiceLabel.trim().slice(0, 60) }
                : {}),
              ...(typeof suite.voiceNarration.rate === 'number'
                ? { rate: Math.max(0.7, Math.min(1.4, suite.voiceNarration.rate)) }
                : {}),
            },
          }
        : {}),
      ...(suite.timeline
        ? {
            timeline: {
              title: (suite.timeline.title || 'Línea de tiempo').trim().slice(0, 80),
              events: (Array.isArray(suite.timeline.events) ? suite.timeline.events : [])
                .slice(0, 6)
                .map((ev, idx) => ({
                  id: (ev.id || `ev-${idx + 1}`).slice(0, 32),
                  date: (ev.date || '').trim().slice(0, 40),
                  title: (ev.title || '').trim().slice(0, 80),
                  detail: (ev.detail || '').trim().slice(0, 280),
                })),
            },
          }
        : {}),
      ...(suite.rsvpCard
        ? {
            rsvpCard: {
              enabled: Boolean(suite.rsvpCard.enabled),
              prompt: (suite.rsvpCard.prompt || '¿Confirmas tu asistencia?').trim().slice(0, 180),
              acceptLabel: (suite.rsvpCard.acceptLabel || 'Confirmar').trim().slice(0, 60),
              ...(suite.rsvpCard.notePlaceholder
                ? { notePlaceholder: suite.rsvpCard.notePlaceholder.trim().slice(0, 120) }
                : {}),
            },
          }
        : {}),
    };
  }

  if (safe.customImageDataUrl && safe.customImageDataUrl.length > 320000) {
    delete safe.customImageDataUrl;
    if (safe.keepsakePreset === 'custom') {
      safe.keepsakePreset = 'none';
    }
  }

  if (safe.soundSettings) {
    const allowedAmb: SoundAmbientLayerId[] = ['none', 'rain', 'fireplace', 'snow_bells', 'arcade_hum'];
    const s = safe.soundSettings;
    safe.soundSettings = {
      bassGain: Math.max(-10, Math.min(10, Number(s.bassGain ?? DEFAULT_SOUND_SETTINGS.bassGain) || 0)),
      midGain: Math.max(-10, Math.min(10, Number(s.midGain ?? DEFAULT_SOUND_SETTINGS.midGain) || 0)),
      trebleGain: Math.max(-10, Math.min(10, Number(s.trebleGain ?? DEFAULT_SOUND_SETTINGS.trebleGain) || 0)),
      fadeInSeconds: Math.max(0, Math.min(6, Number(s.fadeInSeconds ?? DEFAULT_SOUND_SETTINGS.fadeInSeconds) || 0)),
      playbackSpeed: Math.max(0.75, Math.min(1.35, Number(s.playbackSpeed ?? DEFAULT_SOUND_SETTINGS.playbackSpeed) || 1)),
      ambientLayer: allowedAmb.includes(s.ambientLayer) ? s.ambientLayer : 'none',
      ambientVolume: Math.max(0, Math.min(100, Math.round(Number(s.ambientVolume ?? DEFAULT_SOUND_SETTINGS.ambientVolume) || 0))),
      sfxEnabled: typeof s.sfxEnabled === 'boolean' ? s.sfxEnabled : DEFAULT_SOUND_SETTINGS.sfxEnabled,
      sfxVolume: Math.max(0, Math.min(100, Math.round(Number(s.sfxVolume ?? DEFAULT_SOUND_SETTINGS.sfxVolume) || 0))),
    };
  }

  return stripUndefinedDeep(safe) as unknown as Record<string, unknown>;
}

function mapDocToRemoteLetter(raw: Record<string, unknown>, docId: string): RemoteLetterRecord {
  return {
    letterId: typeof raw.letterId === 'string' ? raw.letterId : docId,
    ownerUid: typeof raw.ownerUid === 'string' ? raw.ownerUid : '',
    title: typeof raw.title === 'string' ? raw.title : 'Carta sin título',
    recipient: typeof raw.recipient === 'string' ? raw.recipient : 'Destinatario',
    sender: typeof raw.sender === 'string' ? raw.sender : 'Remitente',
    status: raw.status === 'opened' ? 'opened' : 'sent',
    openCount: typeof raw.openCount === 'number' ? raw.openCount : 0,
    firstOpenedAt: toDateOrNull(raw.firstOpenedAt),
    lastOpenedAt: toDateOrNull(raw.lastOpenedAt),
    lastReaction: typeof raw.lastReaction === 'string' ? raw.lastReaction : '',
    letterData: normalizeLetterData((raw.letterData as Partial<LetterData>) ?? {}),
    createdAt: toDateOrNull(raw.createdAt),
    updatedAt: toDateOrNull(raw.updatedAt),
  };
}

export function generateRemoteLetterId(): string {
  const alphabet = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
  const length = 6;
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    const bytes = new Uint8Array(length);
    crypto.getRandomValues(bytes);
    let out = '';
    for (let i = 0; i < length; i++) {
      out += alphabet[bytes[i] % alphabet.length];
    }
    return out;
  }
  let fallback = '';
  for (let i = 0; i < length; i++) {
    fallback += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return fallback;
}

export async function getUserProfile(uid: string): Promise<UserProfileRecord | null> {
  const path = `users/${uid}`;
  const currentMonth = getCurrentMonthKey();
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return null;
    const raw = snap.data() as Record<string, unknown>;
    const planId = normalizePlanId(raw.planId);
    const storedMonth =
      typeof raw.aiVideosMonthKey === 'string' && /^\d{4}-\d{2}$/.test(raw.aiVideosMonthKey)
        ? raw.aiVideosMonthKey
        : currentMonth;
    const isSameMonth = storedMonth === currentMonth;
    const rawCount =
      typeof raw.aiVideosUsed === 'number' && Number.isFinite(raw.aiVideosUsed)
        ? Math.max(0, Math.min(10000, Math.floor(raw.aiVideosUsed)))
        : 0;
    return {
      uid: typeof raw.uid === 'string' ? raw.uid : uid,
      displayName: typeof raw.displayName === 'string' ? raw.displayName : 'Usuario',
      email: typeof raw.email === 'string' ? raw.email : '',
      photoURL: typeof raw.photoURL === 'string' ? raw.photoURL : undefined,
      acceptedTermsVersion:
        typeof raw.acceptedTermsVersion === 'string' ? raw.acceptedTermsVersion : undefined,
      acceptedTermsAt: toDateOrNull(raw.acceptedTermsAt),
      planId,
      aiVideosMonthKey: currentMonth,
      aiVideosUsed: isSameMonth ? rawCount : 0,
      requestedPlanId: isPaidPlanId(raw.requestedPlanId)
        ? raw.requestedPlanId
        : undefined,
      requestedPlanAt: toDateOrNull(raw.requestedPlanAt),
      planUpdatedAt: toDateOrNull(raw.planUpdatedAt),
      aiStyleProfile: typeof raw.aiStyleProfile === 'string' ? raw.aiStyleProfile : '',
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function recordAiVideoGenerated(
  user: User,
  planId: PlanId = 'basico'
): Promise<number> {
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  const currentMonth = getCurrentMonthKey();
  const planLimit = STUDIO_PLANS[planId].monthlyVideoLimit ?? 10000;
  const localCurrent = getLocalAiVideoCount(user.uid, currentMonth);
  let nextCount = Math.min(planLimit, localCurrent + 1);

  if (!user.emailVerified) {
    saveLocalAiVideoCount(user.uid, nextCount, currentMonth);
    return nextCount;
  }

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      const displayName = (user.displayName || user.email?.split('@')[0] || 'Usuario').slice(0, 100);
      const email = (user.email || '').slice(0, 160);
      const photoURL = user.photoURL ? user.photoURL.slice(0, 500) : '';
      nextCount = 1;
      await setDoc(ref, {
        uid: user.uid,
        displayName,
        email,
        ...(photoURL ? { photoURL } : {}),
        planId: 'basico',
        aiVideosUsed: nextCount,
        aiVideosMonthKey: currentMonth,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      const raw = snap.data() as Record<string, unknown>;
      const activePlan = normalizePlanId(raw.planId);
      const activeLimit = STUDIO_PLANS[activePlan].monthlyVideoLimit ?? 10000;
      const storedMonth =
        typeof raw.aiVideosMonthKey === 'string' ? raw.aiVideosMonthKey : undefined;
      const isNewMonth = Boolean(storedMonth && storedMonth !== currentMonth);
      const remoteCurrent =
        !isNewMonth && typeof raw.aiVideosUsed === 'number' && Number.isFinite(raw.aiVideosUsed)
          ? Math.max(0, Math.min(activeLimit, Math.floor(raw.aiVideosUsed)))
          : 0;
      if (!isNewMonth && remoteCurrent >= activeLimit) {
        saveLocalAiVideoCount(user.uid, activeLimit, currentMonth);
        return activeLimit;
      }
      nextCount = isNewMonth ? 1 : Math.min(activeLimit, remoteCurrent + 1);
      await updateDoc(ref, {
        aiVideosUsed: nextCount,
        aiVideosMonthKey: currentMonth,
        updatedAt: serverTimestamp(),
      });
    }
    saveLocalAiVideoCount(user.uid, nextCount, currentMonth);
    return nextCount;
  } catch (err) {
    saveLocalAiVideoCount(user.uid, nextCount, currentMonth);
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function requestUserPlanUpgrade(
  user: User,
  targetPlanId: PaidPlanId
): Promise<void> {
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      const displayName = (user.displayName || user.email?.split('@')[0] || 'Usuario').slice(0, 100);
      const email = (user.email || '').slice(0, 160);
      const photoURL = user.photoURL ? user.photoURL.slice(0, 500) : '';
      await setDoc(ref, {
        uid: user.uid,
        displayName,
        email,
        ...(photoURL ? { photoURL } : {}),
        planId: 'basico',
        requestedPlanId: targetPlanId,
        requestedPlanAt: serverTimestamp(),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        requestedPlanId: targetPlanId,
        requestedPlanAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function saveUserAiStyleProfile(user: User, styleProfile: string): Promise<void> {
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  const clean = styleProfile.trim().slice(0, 400);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      const displayName = (user.displayName || user.email?.split('@')[0] || 'Usuario').slice(0, 100);
      const email = (user.email || '').slice(0, 160);
      const photoURL = user.photoURL ? user.photoURL.slice(0, 500) : '';
      await setDoc(ref, {
        uid: user.uid,
        displayName,
        email,
        ...(photoURL ? { photoURL } : {}),
        planId: 'basico',
        aiStyleProfile: clean,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        aiStyleProfile: clean,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function adminUpdateUserPlan(
  targetUid: string,
  newPlanId: PlanId,
  resetMonthlyUsage = false
): Promise<void> {
  const path = `users/${targetUid}`;
  const currentMonth = getCurrentMonthKey();
  try {
    await updateDoc(doc(db, 'users', targetUid), {
      planId: newPlanId,
      planUpdatedAt: serverTimestamp(),
      ...(resetMonthlyUsage ? { aiVideosUsed: 0, aiVideosMonthKey: currentMonth } : {}),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function upsertUserProfile(user: User): Promise<void> {
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  const displayName = (user.displayName || user.email?.split('@')[0] || 'Usuario').slice(0, 100);
  const email = (user.email || '').slice(0, 160);
  const photoURL = user.photoURL ? user.photoURL.slice(0, 500) : '';
  const hasLocalAccept = Boolean(getLocalTermsAcceptance(user.uid, OFFICIAL_TERMS_VERSION));

  try {
    await setDoc(
      ref,
      {
        uid: user.uid,
        displayName,
        email,
        ...(photoURL ? { photoURL } : {}),
        ...(hasLocalAccept
          ? {
              acceptedTermsVersion: OFFICIAL_TERMS_VERSION,
              acceptedTermsAt: serverTimestamp(),
            }
          : {}),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  } catch {
    // Profile upsert may hit immutable createdAt on subsequent logins; fall back to updateDoc
    try {
      await updateDoc(ref, {
        displayName,
        email,
        ...(photoURL ? { photoURL } : {}),
        ...(hasLocalAccept
          ? {
              acceptedTermsVersion: OFFICIAL_TERMS_VERSION,
              acceptedTermsAt: serverTimestamp(),
            }
          : {}),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  }
}

export async function acceptOfficialTerms(
  user: User,
  version = OFFICIAL_TERMS_VERSION
): Promise<void> {
  saveLocalTermsAcceptance(user.uid, version);
  if (!user.emailVerified) {
    return;
  }

  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  const displayName = (user.displayName || user.email?.split('@')[0] || 'Usuario').slice(0, 100);
  const email = (user.email || '').slice(0, 160);
  const photoURL = user.photoURL ? user.photoURL.slice(0, 500) : '';

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        uid: user.uid,
        displayName,
        email,
        ...(photoURL ? { photoURL } : {}),
        acceptedTermsVersion: version,
        acceptedTermsAt: serverTimestamp(),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        acceptedTermsVersion: version,
        acceptedTermsAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function publishLetterToCloud(
  user: User,
  letter: LetterData,
  customTitle?: string
): Promise<string> {
  const letterId = generateRemoteLetterId();
  const path = `letters/${letterId}`;
  const recipient = (letter.recipient || 'Destinatario').trim().slice(0, 100) || 'Destinatario';
  const sender = (letter.sender || user.displayName || 'Remitente').trim().slice(0, 100) || 'Remitente';
  const title = (customTitle?.trim() || `Carta para ${recipient}`).slice(0, 120);

  try {
    await setDoc(doc(db, 'letters', letterId), {
      letterId,
      ownerUid: user.uid,
      title,
      recipient,
      sender,
      status: 'sent',
      openCount: 0,
      firstOpenedAt: null,
      lastOpenedAt: null,
      lastReaction: '',
      letterData: sanitizeLetterDataForFirestore(letter),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return letterId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateRemoteLetter(
  letterId: string,
  letter: LetterData,
  customTitle?: string
): Promise<void> {
  const path = `letters/${letterId}`;
  const recipient = (letter.recipient || 'Destinatario').trim().slice(0, 100) || 'Destinatario';
  const sender = (letter.sender || 'Remitente').trim().slice(0, 100) || 'Remitente';
  const title = (customTitle?.trim() || `Carta para ${recipient}`).slice(0, 120);

  try {
    await updateDoc(doc(db, 'letters', letterId), {
      title,
      recipient,
      sender,
      letterData: sanitizeLetterDataForFirestore(letter),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteRemoteLetter(letterId: string): Promise<void> {
  const path = `letters/${letterId}`;
  try {
    await deleteDoc(doc(db, 'letters', letterId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function recordLetterOpened(
  letterId: string,
  current: RemoteLetterRecord
): Promise<void> {
  const path = `letters/${letterId}`;
  try {
    const nextCount = current.openCount + 1;
    await updateDoc(doc(db, 'letters', letterId), {
      status: 'opened',
      openCount: nextCount,
      firstOpenedAt: current.firstOpenedAt ? current.firstOpenedAt : serverTimestamp(),
      lastOpenedAt: serverTimestamp(),
      lastReaction: current.lastReaction || '',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function recordRemoteReaction(
  letterId: string,
  current: RemoteLetterRecord,
  reactionLabel: string
): Promise<void> {
  const path = `letters/${letterId}`;
  try {
    await updateDoc(doc(db, 'letters', letterId), {
      status: 'opened',
      openCount: current.openCount > 0 ? current.openCount : 1,
      firstOpenedAt: current.firstOpenedAt ? current.firstOpenedAt : serverTimestamp(),
      lastOpenedAt: serverTimestamp(),
      lastReaction: reactionLabel.slice(0, 100),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export function subscribeUserLetters(
  uid: string,
  onData: (letters: RemoteLetterRecord[]) => void,
  onError?: (err: Error) => void
): () => void {
  const path = 'letters';
  const q = query(collection(db, path), where('ownerUid', '==', uid));
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) =>
        mapDocToRemoteLetter(d.data() as Record<string, unknown>, d.id)
      );
      items.sort((a, b) => {
        const ta = a.updatedAt?.getTime() ?? 0;
        const tb = b.updatedAt?.getTime() ?? 0;
        return tb - ta;
      });
      onData(items);
    },
    (error) => {
      if (onError) {
        onError(error);
      } else {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    }
  );
}

export function subscribeRemoteLetterById(
  letterId: string,
  onData: (record: RemoteLetterRecord | null) => void,
  onError?: (err: Error) => void
): () => void {
  const path = `letters/${letterId}`;
  return onSnapshot(
    doc(db, 'letters', letterId),
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      onData(mapDocToRemoteLetter(snap.data() as Record<string, unknown>, snap.id));
    },
    (error) => {
      if (onError) {
        onError(error);
      } else {
        handleFirestoreError(error, OperationType.GET, path);
      }
    }
  );
}

export function buildRemoteLetterShareUrl(letterId: string): string {
  return `${window.location.origin}/c/${encodeURIComponent(letterId)}`;
}

function parseVersionTuple(ver: string): [number, number, number] {
  const m = ver.match(/(\d+)\.(\d+)(?:\.(\d+))?/);
  if (!m) return [0, 0, 0];
  return [Number(m[1]) || 0, Number(m[2]) || 0, Number(m[3]) || 0];
}

function isVersionAtLeast(candidate: string, target: string): boolean {
  const [cMaj, cMin, cPatch] = parseVersionTuple(candidate);
  const [tMaj, tMin, tPatch] = parseVersionTuple(target);
  if (cMaj !== tMaj) return cMaj > tMaj;
  if (cMin !== tMin) return cMin > tMin;
  return cPatch >= tPatch;
}

function mapDocToAppConfig(raw: Record<string, unknown> | undefined): AppGlobalConfig {
  if (!raw) return DEFAULT_APP_CONFIG;
  const rawVersion = typeof raw.releaseVersion === 'string' ? raw.releaseVersion : '';
  const hasCurrentReleaseInDoc = isVersionAtLeast(rawVersion, DEFAULT_APP_CONFIG.releaseVersion);

  const bannerType =
    raw.bannerType === 'info' || raw.bannerType === 'release' || raw.bannerType === 'warning'
      ? raw.bannerType
      : DEFAULT_APP_CONFIG.bannerType;
  return {
    configId: typeof raw.configId === 'string' ? raw.configId : 'studio',
    bannerEnabled: hasCurrentReleaseInDoc
      ? typeof raw.bannerEnabled === 'boolean'
        ? raw.bannerEnabled
        : DEFAULT_APP_CONFIG.bannerEnabled
      : DEFAULT_APP_CONFIG.bannerEnabled,
    bannerType: hasCurrentReleaseInDoc ? bannerType : DEFAULT_APP_CONFIG.bannerType,
    bannerTitle:
      hasCurrentReleaseInDoc && typeof raw.bannerTitle === 'string'
        ? raw.bannerTitle
        : DEFAULT_APP_CONFIG.bannerTitle,
    bannerMessage:
      hasCurrentReleaseInDoc && typeof raw.bannerMessage === 'string'
        ? raw.bannerMessage
        : DEFAULT_APP_CONFIG.bannerMessage,
    releaseVersion: hasCurrentReleaseInDoc ? rawVersion : DEFAULT_APP_CONFIG.releaseVersion,
    releaseNotes:
      hasCurrentReleaseInDoc && typeof raw.releaseNotes === 'string'
        ? raw.releaseNotes
        : DEFAULT_APP_CONFIG.releaseNotes,
    maintenanceMode:
      typeof raw.maintenanceMode === 'boolean'
        ? raw.maintenanceMode
        : DEFAULT_APP_CONFIG.maintenanceMode,
    maintenanceMessage:
      typeof raw.maintenanceMessage === 'string'
        ? raw.maintenanceMessage
        : DEFAULT_APP_CONFIG.maintenanceMessage,
    aiGlobalEnabled:
      typeof raw.aiGlobalEnabled === 'boolean'
        ? raw.aiGlobalEnabled
        : DEFAULT_APP_CONFIG.aiGlobalEnabled,
    cloudPublishEnabled:
      typeof raw.cloudPublishEnabled === 'boolean'
        ? raw.cloudPublishEnabled
        : DEFAULT_APP_CONFIG.cloudPublishEnabled,
    imageStudioEnabled:
      typeof raw.imageStudioEnabled === 'boolean'
        ? raw.imageStudioEnabled
        : DEFAULT_APP_CONFIG.imageStudioEnabled,
    updatedBy:
      typeof raw.updatedBy === 'string' ? raw.updatedBy : DEFAULT_APP_CONFIG.updatedBy,
    updatedAt: toDateOrNull(raw.updatedAt),
  };
}

export function subscribeAppConfig(
  onData: (config: AppGlobalConfig) => void,
  onError?: (err: Error) => void
): () => void {
  const path = 'app_config/studio';
  return onSnapshot(
    doc(db, 'app_config', 'studio'),
    (snap) => {
      if (!snap.exists()) {
        onData(DEFAULT_APP_CONFIG);
        return;
      }
      onData(mapDocToAppConfig(snap.data() as Record<string, unknown>));
    },
    (error) => {
      if (onError) {
        onError(error);
      } else {
        handleFirestoreError(error, OperationType.GET, path);
      }
    }
  );
}

export async function saveAppConfig(
  config: Omit<AppGlobalConfig, 'configId' | 'updatedAt' | 'updatedBy'>,
  adminEmail: string
): Promise<void> {
  const path = 'app_config/studio';
  const ref = doc(db, 'app_config', 'studio');
  const payload = {
    configId: 'studio',
    bannerEnabled: Boolean(config.bannerEnabled),
    bannerType:
      config.bannerType === 'info' || config.bannerType === 'warning'
        ? config.bannerType
        : 'release',
    bannerTitle: config.bannerTitle.trim().slice(0, 120),
    bannerMessage: config.bannerMessage.trim().slice(0, 500),
    releaseVersion: config.releaseVersion.trim().slice(0, 40),
    releaseNotes: config.releaseNotes.trim().slice(0, 2000),
    maintenanceMode: Boolean(config.maintenanceMode),
    maintenanceMessage: config.maintenanceMessage.trim().slice(0, 400),
    aiGlobalEnabled: Boolean(config.aiGlobalEnabled),
    cloudPublishEnabled: Boolean(config.cloudPublishEnabled),
    imageStudioEnabled: Boolean(config.imageStudioEnabled),
    updatedBy: adminEmail.trim().slice(0, 160),
    updatedAt: serverTimestamp(),
  };

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, payload);
    } else {
      const { configId: _ignore, ...updateFields } = payload;
      await updateDoc(ref, updateFields);
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export function subscribeIsDelegatedAdmin(
  uid: string,
  onData: (isDelegated: boolean) => void
): () => void {
  const path = `admins/${uid}`;
  return onSnapshot(
    doc(db, 'admins', uid),
    (snap) => {
      onData(snap.exists());
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, path);
    }
  );
}

export function subscribeAllRemoteLettersAdmin(
  onData: (letters: RemoteLetterRecord[]) => void,
  onError?: (err: Error) => void
): () => void {
  const path = 'letters';
  const q = query(collection(db, path), limit(200));
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) =>
        mapDocToRemoteLetter(d.data() as Record<string, unknown>, d.id)
      );
      items.sort((a, b) => (b.updatedAt?.getTime() ?? 0) - (a.updatedAt?.getTime() ?? 0));
      onData(items);
    },
    (error) => {
      if (onError) {
        onError(error);
      } else {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    }
  );
}

export function subscribeAllUsersAdmin(
  onData: (users: AdminUserProfileRow[]) => void,
  onError?: (err: Error) => void
): () => void {
  const path = 'users';
  const q = query(collection(db, path), limit(200));
  return onSnapshot(
    q,
    (snapshot) => {
      const rows: AdminUserProfileRow[] = snapshot.docs.map((d) => {
        const raw = d.data() as Record<string, unknown>;
        const requestedPlanId: PaidPlanId | undefined = isPaidPlanId(raw.requestedPlanId)
          ? raw.requestedPlanId
          : undefined;
        return {
          uid: typeof raw.uid === 'string' ? raw.uid : d.id,
          displayName: typeof raw.displayName === 'string' ? raw.displayName : 'Usuario',
          email: typeof raw.email === 'string' ? raw.email : '',
          photoURL: typeof raw.photoURL === 'string' ? raw.photoURL : undefined,
          acceptedTermsVersion:
            typeof raw.acceptedTermsVersion === 'string' ? raw.acceptedTermsVersion : undefined,
          acceptedTermsAt: toDateOrNull(raw.acceptedTermsAt),
          planId: normalizePlanId(raw.planId),
          aiVideosUsed:
            typeof raw.aiVideosUsed === 'number' && Number.isFinite(raw.aiVideosUsed)
              ? Math.max(0, Math.floor(raw.aiVideosUsed))
              : 0,
          aiVideosMonthKey:
            typeof raw.aiVideosMonthKey === 'string' ? raw.aiVideosMonthKey : undefined,
          requestedPlanId,
          requestedPlanAt: toDateOrNull(raw.requestedPlanAt),
          planUpdatedAt: toDateOrNull(raw.planUpdatedAt),
          createdAt: toDateOrNull(raw.createdAt),
          updatedAt: toDateOrNull(raw.updatedAt),
        };
      });
      rows.sort((a, b) => (b.updatedAt?.getTime() ?? 0) - (a.updatedAt?.getTime() ?? 0));
      onData(rows);
    },
    (error) => {
      if (onError) {
        onError(error);
      } else {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    }
  );
}

export function subscribeAdminsList(
  onData: (admins: AdminUserRecord[]) => void,
  onError?: (err: Error) => void
): () => void {
  const path = 'admins';
  const q = query(collection(db, path), limit(50));
  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs.map((d) => {
        const raw = d.data() as Record<string, unknown>;
        return {
          uid: typeof raw.uid === 'string' ? raw.uid : d.id,
          email: typeof raw.email === 'string' ? raw.email : '',
          label: typeof raw.label === 'string' ? raw.label : 'Administrador',
          addedBy: typeof raw.addedBy === 'string' ? raw.addedBy : '',
          createdAt: toDateOrNull(raw.createdAt),
          updatedAt: toDateOrNull(raw.updatedAt),
        };
      });
      onData(list);
    },
    (error) => {
      if (onError) {
        onError(error);
      } else {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    }
  );
}

export async function addAdminDelegate(
  uid: string,
  email: string,
  label: string,
  addedByEmail: string
): Promise<void> {
  const cleanUid = uid.trim();
  if (!/^[a-zA-Z0-9_-]{4,128}$/.test(cleanUid)) {
    throw new Error('El UID debe tener entre 4 y 128 caracteres válidos (letras, números, _ o -).');
  }
  const path = `admins/${cleanUid}`;
  try {
    await setDoc(doc(db, 'admins', cleanUid), {
      uid: cleanUid,
      email: email.trim().slice(0, 160),
      label: (label.trim() || 'Administrador').slice(0, 80),
      addedBy: addedByEmail.trim().slice(0, 160),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function removeAdminDelegate(uid: string): Promise<void> {
  const path = `admins/${uid}`;
  try {
    await deleteDoc(doc(db, 'admins', uid));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function adminResetLetterTracking(letterId: string): Promise<void> {
  const path = `letters/${letterId}`;
  try {
    await updateDoc(doc(db, 'letters', letterId), {
      status: 'sent',
      openCount: 0,
      firstOpenedAt: null,
      lastOpenedAt: null,
      lastReaction: '',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

function generateNequiPaymentId(): string {
  const alphabet = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
  const length = 10;
  let suffix = '';
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    const bytes = new Uint8Array(length);
    crypto.getRandomValues(bytes);
    for (let i = 0; i < length; i++) {
      suffix += alphabet[bytes[i] % alphabet.length];
    }
  } else {
    for (let i = 0; i < length; i++) {
      suffix += alphabet[Math.floor(Math.random() * alphabet.length)];
    }
  }
  return `nq_${suffix}`;
}

function mapDocToNequiPayment(
  raw: Record<string, unknown>,
  docId: string
): NequiPaymentRecord {
  const safePlanId: PaidPlanId = isPaidPlanId(raw.planId) ? raw.planId : 'pro';
  return {
    paymentId: typeof raw.paymentId === 'string' ? raw.paymentId : docId,
    uid: typeof raw.uid === 'string' ? raw.uid : '',
    userEmail: typeof raw.userEmail === 'string' ? raw.userEmail : '',
    userName: typeof raw.userName === 'string' ? raw.userName : 'Usuario',
    planId: safePlanId,
    amountCop: typeof raw.amountCop === 'number' ? raw.amountCop : STUDIO_PLANS[safePlanId].priceAmount,
    destinationNequi:
      typeof raw.destinationNequi === 'string' ? raw.destinationNequi : OFFICIAL_NEQUI_NUMBER,
    senderPhone: typeof raw.senderPhone === 'string' ? raw.senderPhone : '',
    referenceCode: typeof raw.referenceCode === 'string' ? raw.referenceCode : '',
    status:
      raw.status === 'approved' || raw.status === 'rejected' ? raw.status : 'pending',
    reviewedBy: typeof raw.reviewedBy === 'string' ? raw.reviewedBy : '',
    reviewedAt: toDateOrNull(raw.reviewedAt),
    createdAt: toDateOrNull(raw.createdAt),
    updatedAt: toDateOrNull(raw.updatedAt),
  };
}

export async function submitNequiPaymentProof(
  user: User,
  targetPlanId: PaidPlanId,
  rawSenderPhone: string,
  rawReferenceCode: string
): Promise<string> {
  const cleanPhone = rawSenderPhone.replace(/^\+?57/, '').replace(/\D/g, '').slice(0, 10);
  if (!/^3\d{9}$/.test(cleanPhone)) {
    throw new Error('Escribe tu número Nequi válido de 10 dígitos (ej. 3001234567).');
  }
  const cleanRef = rawReferenceCode.trim().slice(0, 60);
  if (cleanRef.length < 3) {
    throw new Error('Ingresa el código o referencia del comprobante Nequi (mínimo 3 caracteres).');
  }

  const paymentId = generateNequiPaymentId();
  const amountCop = STUDIO_PLANS[targetPlanId].priceAmount;
  const userName = (user.displayName || user.email?.split('@')[0] || 'Usuario').trim().slice(0, 100) || 'Usuario';
  const userEmail = (user.email || '').trim().slice(0, 160);
  const path = `nequi_payments/${paymentId}`;

  try {
    await setDoc(doc(db, 'nequi_payments', paymentId), {
      paymentId,
      uid: user.uid,
      userEmail,
      userName,
      planId: targetPlanId,
      amountCop,
      destinationNequi: OFFICIAL_NEQUI_NUMBER,
      senderPhone: cleanPhone,
      referenceCode: cleanRef,
      status: 'pending',
      reviewedBy: '',
      reviewedAt: null,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }

  try {
    await requestUserPlanUpgrade(user, targetPlanId);
  } catch {
    // Non-fatal if user profile sync fails; nequi_payments record is primary
  }

  return paymentId;
}

export function subscribeUserNequiPayments(
  uid: string,
  onData: (items: NequiPaymentRecord[]) => void,
  onError?: (err: Error) => void
): () => void {
  const path = 'nequi_payments';
  const q = query(collection(db, path), where('uid', '==', uid), limit(15));
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) =>
        mapDocToNequiPayment(d.data() as Record<string, unknown>, d.id)
      );
      items.sort((a, b) => (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0));
      onData(items);
    },
    (error) => {
      if (onError) {
        onError(error);
      } else {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    }
  );
}

export function subscribeAllNequiPaymentsAdmin(
  onData: (items: NequiPaymentRecord[]) => void,
  onError?: (err: Error) => void
): () => void {
  const path = 'nequi_payments';
  const q = query(collection(db, path), limit(100));
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) =>
        mapDocToNequiPayment(d.data() as Record<string, unknown>, d.id)
      );
      items.sort((a, b) => {
        if (a.status === 'pending' && b.status !== 'pending') return -1;
        if (a.status !== 'pending' && b.status === 'pending') return 1;
        return (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0);
      });
      onData(items);
    },
    (error) => {
      if (onError) {
        onError(error);
      } else {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    }
  );
}

export async function adminApproveNequiPayment(
  payment: NequiPaymentRecord,
  adminEmail: string
): Promise<void> {
  const paymentPath = `nequi_payments/${payment.paymentId}`;
  try {
    await updateDoc(doc(db, 'nequi_payments', payment.paymentId), {
      status: 'approved',
      reviewedBy: (adminEmail || PRIMARY_ADMIN_EMAIL).trim().slice(0, 160),
      reviewedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, paymentPath);
  }

  await adminUpdateUserPlan(payment.uid, payment.planId, false);
}

export async function adminRejectNequiPayment(
  paymentId: string,
  adminEmail: string
): Promise<void> {
  const paymentPath = `nequi_payments/${paymentId}`;
  try {
    await updateDoc(doc(db, 'nequi_payments', paymentId), {
      status: 'rejected',
      reviewedBy: (adminEmail || PRIMARY_ADMIN_EMAIL).trim().slice(0, 160),
      reviewedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, paymentPath);
  }
}

export const DEFAULT_BOT_CONFIG: BotConfigRecord = {
  configId: 'studio',
  autopilotEnabled: true,
  autoApproveNequi: true,
  autoApprovePlanRequests: true,
  autoModerateLetters: true,
  discordBotEnabled: true,
  maxAutoApproveCop: 50000,
  awayMessage:
    'Estoy ausente en este momento, pero el Bot Autopilot de Studios Star v5.5 responde tus consultas en Discord y valida tus comprobantes Nequi automáticamente.',
  updatedBy: PRIMARY_ADMIN_EMAIL,
  updatedAt: null,
};

function mapDocToBotConfig(raw: Record<string, unknown> | undefined): BotConfigRecord {
  if (!raw) return DEFAULT_BOT_CONFIG;
  return {
    configId: typeof raw.configId === 'string' ? raw.configId : 'studio',
    autopilotEnabled:
      typeof raw.autopilotEnabled === 'boolean'
        ? raw.autopilotEnabled
        : DEFAULT_BOT_CONFIG.autopilotEnabled,
    autoApproveNequi:
      typeof raw.autoApproveNequi === 'boolean'
        ? raw.autoApproveNequi
        : DEFAULT_BOT_CONFIG.autoApproveNequi,
    autoApprovePlanRequests:
      typeof raw.autoApprovePlanRequests === 'boolean'
        ? raw.autoApprovePlanRequests
        : DEFAULT_BOT_CONFIG.autoApprovePlanRequests,
    autoModerateLetters:
      typeof raw.autoModerateLetters === 'boolean'
        ? raw.autoModerateLetters
        : DEFAULT_BOT_CONFIG.autoModerateLetters,
    discordBotEnabled:
      typeof raw.discordBotEnabled === 'boolean'
        ? raw.discordBotEnabled
        : DEFAULT_BOT_CONFIG.discordBotEnabled,
    maxAutoApproveCop:
      typeof raw.maxAutoApproveCop === 'number' && Number.isFinite(raw.maxAutoApproveCop)
        ? Math.max(0, Math.min(50000, Math.floor(raw.maxAutoApproveCop)))
        : DEFAULT_BOT_CONFIG.maxAutoApproveCop,
    awayMessage:
      typeof raw.awayMessage === 'string' && raw.awayMessage.trim()
        ? raw.awayMessage
        : DEFAULT_BOT_CONFIG.awayMessage,
    updatedBy:
      typeof raw.updatedBy === 'string' ? raw.updatedBy : DEFAULT_BOT_CONFIG.updatedBy,
    updatedAt: toDateOrNull(raw.updatedAt),
  };
}

export function subscribeBotConfig(
  onData: (config: BotConfigRecord) => void,
  onError?: (err: Error) => void
): () => void {
  const path = 'bot_config/studio';
  return onSnapshot(
    doc(db, 'bot_config', 'studio'),
    (snap) => {
      if (!snap.exists()) {
        onData(DEFAULT_BOT_CONFIG);
        return;
      }
      onData(mapDocToBotConfig(snap.data() as Record<string, unknown>));
    },
    (error) => {
      if (onError) {
        onError(error);
      } else {
        handleFirestoreError(error, OperationType.GET, path);
      }
    }
  );
}

export async function saveBotConfigToFirestore(
  config: Omit<BotConfigRecord, 'configId' | 'updatedAt' | 'updatedBy'>,
  adminEmail: string
): Promise<void> {
  const path = 'bot_config/studio';
  const ref = doc(db, 'bot_config', 'studio');
  const payload = {
    configId: 'studio',
    autopilotEnabled: Boolean(config.autopilotEnabled),
    autoApproveNequi: Boolean(config.autoApproveNequi),
    autoApprovePlanRequests: Boolean(config.autoApprovePlanRequests),
    autoModerateLetters: Boolean(config.autoModerateLetters),
    discordBotEnabled: Boolean(config.discordBotEnabled),
    maxAutoApproveCop: Math.max(0, Math.min(50000, Math.floor(config.maxAutoApproveCop || 0))),
    awayMessage: config.awayMessage.trim().slice(0, 400),
    updatedBy: (adminEmail || PRIMARY_ADMIN_EMAIL).trim().slice(0, 160),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(ref, payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export function subscribeBotLogsAdmin(
  onData: (logs: BotApprovalLogRecord[]) => void,
  onError?: (err: Error) => void
): () => void {
  const path = 'bot_logs';
  const q = query(collection(db, path), limit(80));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: BotApprovalLogRecord[] = snapshot.docs.map((d) => {
        const raw = d.data() as Record<string, unknown>;
        return {
          logId: typeof raw.logId === 'string' ? raw.logId : d.id,
          category: (typeof raw.category === 'string'
            ? raw.category
            : 'nequi_payment') as BotLogCategory,
          decision: (typeof raw.decision === 'string'
            ? raw.decision
            : 'approved') as BotLogDecision,
          actor: (typeof raw.actor === 'string' ? raw.actor : 'bot_autopilot') as BotLogActor,
          targetId: typeof raw.targetId === 'string' ? raw.targetId : '',
          summary: typeof raw.summary === 'string' ? raw.summary : '',
          createdAt: toDateOrNull(raw.createdAt),
        };
      });
      items.sort((a, b) => (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0));
      onData(items);
    },
    (error) => {
      if (onError) {
        onError(error);
      } else {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    }
  );
}

export async function createBotLogAdmin(input: {
  category: BotLogCategory;
  decision: BotLogDecision;
  actor: BotLogActor;
  targetId: string;
  summary: string;
}): Promise<void> {
  const logId = `bl_${generateRemoteLetterId()}`;
  const path = `bot_logs/${logId}`;
  try {
    await setDoc(doc(db, 'bot_logs', logId), {
      logId,
      category: input.category,
      decision: input.decision,
      actor: input.actor,
      targetId: input.targetId.slice(0, 128),
      summary: input.summary.slice(0, 300),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function reconcileBotApprovedNequiAdmin(
  sub: { uid: string; planId: PaidPlanId; paymentId: string; userName: string; referenceCode: string },
  adminEmail: string
): Promise<void> {
  try {
    const paySnap = await getDoc(doc(db, 'nequi_payments', sub.paymentId));
    if (paySnap.exists()) {
      const data = paySnap.data() as { status?: string };
      if (data.status === 'pending') {
        await updateDoc(doc(db, 'nequi_payments', sub.paymentId), {
          status: 'approved',
          reviewedBy: `Bot Autopilot (${adminEmail || PRIMARY_ADMIN_EMAIL})`.slice(0, 160),
          reviewedAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    }
  } catch {
    // Non-fatal if payment doc doesn't exist
  }

  await adminUpdateUserPlan(sub.uid, sub.planId, false);
  await createBotLogAdmin({
    category: 'nequi_payment',
    decision: 'reconciled',
    actor: 'bot_autopilot',
    targetId: sub.paymentId,
    summary: `Sincronizado en Firestore: ${sub.userName} · ${STUDIO_PLANS[sub.planId].name} (Ref ${sub.referenceCode}).`,
  });
}

// ---------- Lista de Amigos (Private Subcollection /users/{uid}/friends) ----------

function normalizeFriendCategory(raw: unknown): FriendCategoryId {
  if (
    raw === 'amigo' ||
    raw === 'familia' ||
    raw === 'gamer' ||
    raw === 'pareja' ||
    raw === 'trabajo'
  ) {
    return raw;
  }
  return 'amigo';
}

function mapDocToFriendContact(raw: Record<string, unknown>, docId: string): FriendContactRecord {
  return {
    friendId: typeof raw.friendId === 'string' ? raw.friendId : docId,
    ownerUid: typeof raw.ownerUid === 'string' ? raw.ownerUid : '',
    name: typeof raw.name === 'string' ? raw.name : 'Amigo',
    nickname: typeof raw.nickname === 'string' ? raw.nickname : '',
    emailOrHandle: typeof raw.emailOrHandle === 'string' ? raw.emailOrHandle : '',
    category: normalizeFriendCategory(raw.category),
    note: typeof raw.note === 'string' ? raw.note : '',
    favorite: Boolean(raw.favorite),
    accentColor: typeof raw.accentColor === 'string' ? raw.accentColor : '#9B2235',
    createdAt: toDateOrNull(raw.createdAt),
    updatedAt: toDateOrNull(raw.updatedAt),
  };
}

export function subscribeUserFriends(
  uid: string,
  onData: (friends: FriendContactRecord[]) => void,
  onError?: (err: Error) => void
): () => void {
  const path = `users/${uid}/friends`;
  const q = query(collection(db, 'users', uid, 'friends'), limit(120));
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) =>
        mapDocToFriendContact(d.data() as Record<string, unknown>, d.id)
      );
      items.sort((a, b) => {
        if (a.favorite && !b.favorite) return -1;
        if (!a.favorite && b.favorite) return 1;
        return (b.updatedAt?.getTime() ?? 0) - (a.updatedAt?.getTime() ?? 0);
      });
      onData(items);
    },
    (error) => {
      if (onError) {
        onError(error);
      } else {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    }
  );
}

export async function saveFriendContact(
  user: User,
  input: {
    friendId?: string;
    name: string;
    nickname?: string;
    emailOrHandle?: string;
    category: FriendCategoryId;
    note?: string;
    favorite?: boolean;
    accentColor?: string;
  }
): Promise<string> {
  const cleanName = input.name.trim().slice(0, 100);
  if (!cleanName) {
    throw new Error('Escribe el nombre de tu amigo para guardarlo.');
  }

  const friendId = input.friendId?.trim() || `fr_${generateRemoteLetterId()}`;
  const path = `users/${user.uid}/friends/${friendId}`;
  const ref = doc(db, 'users', user.uid, 'friends', friendId);

  const commonFields = {
    name: cleanName,
    nickname: (input.nickname || '').trim().slice(0, 60),
    emailOrHandle: (input.emailOrHandle || '').trim().slice(0, 160),
    category: normalizeFriendCategory(input.category),
    note: (input.note || '').trim().slice(0, 300),
    favorite: Boolean(input.favorite),
    accentColor: (input.accentColor || '#9B2235').trim().slice(0, 20),
    updatedAt: serverTimestamp(),
  };

  try {
    if (input.friendId?.trim()) {
      await updateDoc(ref, commonFields);
    } else {
      await setDoc(ref, {
        friendId,
        ownerUid: user.uid,
        ...commonFields,
        createdAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, input.friendId ? OperationType.UPDATE : OperationType.CREATE, path);
  }

  return friendId;
}

export async function deleteFriendContact(uid: string, friendId: string): Promise<void> {
  const path = `users/${uid}/friends/${friendId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'friends', friendId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}


