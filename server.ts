import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import crypto from 'crypto';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import {
  GoogleGenAI,
  ThinkingLevel,
  Type,
  type GenerateContentParameters,
  type GenerateContentResponse,
} from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const firebaseConfigPath = path.resolve(__dirname, 'firebase-applet-config.json');
const firebaseAppletConfig = JSON.parse(fs.readFileSync(firebaseConfigPath, 'utf8')) as {
  projectId?: string;
};
const adminApp =
  getApps().length > 0
    ? getApps()[0]
    : initializeApp({ projectId: firebaseAppletConfig.projectId });

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

type AiDepth = 'standard' | 'deep' | 'light';
type AiLength = 'short' | 'medium' | 'long';

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY_MISSING');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function extractUpstreamErrorInfo(err: unknown): { statusCode: number | null; rawMessage: string } {
  const rawMessage = err instanceof Error ? err.message : String(err ?? '');
  let statusCode: number | null = null;

  if (typeof err === 'object' && err !== null && 'status' in err) {
    const maybeStatus = (err as { status?: unknown }).status;
    if (typeof maybeStatus === 'number') statusCode = maybeStatus;
  }

  if (statusCode === null) {
    const match = rawMessage.match(/"code"\s*:\s*(\d{3})/);
    if (match) statusCode = Number(match[1]);
  }

  return { statusCode, rawMessage };
}

function isTransientAiError(err: unknown): boolean {
  const { statusCode, rawMessage } = extractUpstreamErrorInfo(err);
  const lower = rawMessage.toLowerCase();
  return (
    statusCode === 503 ||
    statusCode === 500 ||
    statusCode === 502 ||
    statusCode === 504 ||
    lower.includes('unavailable') ||
    lower.includes('high demand') ||
    lower.includes('overloaded') ||
    lower.includes('timeout') ||
    lower.includes('econnreset')
  );
}

function waitMs(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function generateWithRetryAndFallback(
  ai: GoogleGenAI,
  params: Omit<GenerateContentParameters, 'model'>,
  depth: AiDepth = 'standard'
): Promise<GenerateContentResponse> {
  const modelsToTry = ['gemini-4-hydrogen', 'gemini-3.1-flash-lite'] as const;
  let lastError: unknown;

  for (let mIdx = 0; mIdx < modelsToTry.length; mIdx++) {
    const model = modelsToTry[mIdx];
    const maxAttempts = mIdx === 0 ? 2 : 1;

    const resolvedThinkingLevel =
      depth === 'deep'
        ? ThinkingLevel.XHIGH
        : depth === 'light'
        ? ThinkingLevel.LOW
        : ThinkingLevel.HIGH;

    // ThinkingLevel only applies to gemini-4-hydrogen; omit on lite fallback
    const configWithThinking =
      mIdx === 0
        ? {
            ...(params.config ?? {}),
            thinkingConfig: {
              thinkingLevel: resolvedThinkingLevel,
            },
          }
        : params.config;

    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      try {
        return await ai.models.generateContent({
          ...params,
          config: configWithThinking,
          model,
        });
      } catch (err) {
        lastError = err;
        if (!isTransientAiError(err)) {
          throw err;
        }
        const backoffMs = 550 * Math.pow(2, attempt);
        await waitMs(backoffMs);
      }
    }
  }

  throw lastError;
}

function parseJsonResponseSafely<T>(rawText: string | undefined): T {
  const cleaned = (rawText ?? '{}')
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/, '');
  return JSON.parse(cleaned || '{}') as T;
}

function getLengthInstruction(length: AiLength): string {
  if (length === 'short') return 'Breve y concisa (1 o 2 párrafos cortos, directa al corazón).';
  if (length === 'long') return 'Amplia y literaria (3 o 4 párrafos ricos en imágenes y detalle).';
  return 'Equilibrada (2 o 3 párrafos bien hilados).';
}

type SpecializedPlanModuleServerId =
  | 'video_clips'
  | 'animacion_ia'
  | 'audio_piano'
  | 'cartas_gala';

type PlanTierId =
  | 'basico'
  | 'pro'
  | 'elite'
  | 'empresas'
  | SpecializedPlanModuleServerId;

type PaidPlanTierId = Exclude<PlanTierId, 'basico'>;

const PLAN_LIMITS_SERVER: Record<
  PlanTierId,
  {
    monthlyLimit: number | null;
    maxDurationSeconds: number;
    resolutionLabel: string;
    priceAmount: number;
    label: string;
    imageCooldownMs: number;
  }
> = {
  basico: {
    monthlyLimit: 10,
    maxDurationSeconds: 60,
    resolutionLabel: '720p',
    priceAmount: 0,
    label: 'Básico',
    imageCooldownMs: 60_000,
  },
  pro: {
    monthlyLimit: 100,
    maxDurationSeconds: 180,
    resolutionLabel: '1080p',
    priceAmount: 10000,
    label: 'Star Pro',
    imageCooldownMs: 15_000,
  },
  elite: {
    monthlyLimit: null,
    maxDurationSeconds: 600,
    resolutionLabel: '4K',
    priceAmount: 25000,
    label: 'Star Elite',
    imageCooldownMs: 0,
  },
  audio_piano: {
    monthlyLimit: 25,
    maxDurationSeconds: 180,
    resolutionLabel: '1080p',
    priceAmount: 15000,
    label: 'Módulo Sonido & Piano',
    imageCooldownMs: 15_000,
  },
  cartas_gala: {
    monthlyLimit: 25,
    maxDurationSeconds: 180,
    resolutionLabel: '1080p',
    priceAmount: 15000,
    label: 'Módulo Cartas & Imagen',
    imageCooldownMs: 15_000,
  },
  video_clips: {
    monthlyLimit: 150,
    maxDurationSeconds: 300,
    resolutionLabel: '1080p',
    priceAmount: 29990,
    label: 'Módulo Video & Clips',
    imageCooldownMs: 15_000,
  },
  animacion_ia: {
    monthlyLimit: null,
    maxDurationSeconds: 600,
    resolutionLabel: '4K',
    priceAmount: 40000,
    label: 'Módulo Animación & IA',
    imageCooldownMs: 0,
  },
  empresas: {
    monthlyLimit: null,
    maxDurationSeconds: 600,
    resolutionLabel: '4K',
    priceAmount: 50000,
    label: 'Plan Empresas',
    imageCooldownMs: 0,
  },
};

const lastImageGenByUid = new Map<string, number>();
const activeImageGenUids = new Set<string>();

const aiVideoCountByUidMonth = new Map<string, number>();
const activeVideoGenUids = new Set<string>();

interface VerifiedPseSubscription {
  uid: string;
  planId: 'pro' | 'elite';
  transactionId: string;
  reference: string;
  approvedAt: string;
  expiresAt: string;
  bankName: string;
  amount: number;
}

interface PendingPseTxRecord {
  uid: string;
  planId: 'pro' | 'elite';
  transactionId: string;
  reference: string;
  bankName: string;
  createdAtMs: number;
}

const PSE_SUBSCRIPTION_DURATION_MS = 31 * 24 * 60 * 60 * 1000;
const verifiedPseSubscriptionsByUid = new Map<string, VerifiedPseSubscription>();
const latestPseTxByUid = new Map<string, PendingPseTxRecord>();
const pseTxOwnerByRef = new Map<string, PendingPseTxRecord>();

const FALLBACK_PSE_BANKS: Array<{ financial_institution_code: string; financial_institution_name: string }> = [
  { financial_institution_code: '1007', financial_institution_name: 'BANCOLOMBIA' },
  { financial_institution_code: '1507', financial_institution_name: 'NEQUI' },
  { financial_institution_code: '1551', financial_institution_name: 'DAVIPLATA' },
  { financial_institution_code: '1001', financial_institution_name: 'BANCO DE BOGOTÁ' },
  { financial_institution_code: '1051', financial_institution_name: 'DAVIVIENDA' },
  { financial_institution_code: '1013', financial_institution_name: 'BBVA COLOMBIA' },
  { financial_institution_code: '1002', financial_institution_name: 'BANCO POPULAR' },
  { financial_institution_code: '1019', financial_institution_name: 'SCOTIABANK COLPATRIA' },
  { financial_institution_code: '1052', financial_institution_name: 'BANCO AV VILLAS' },
  { financial_institution_code: '1023', financial_institution_name: 'BANCO DE OCCIDENTE' },
  { financial_institution_code: '1809', financial_institution_name: 'NU. COLOMBIA' },
  { financial_institution_code: '1801', financial_institution_name: 'LULO BANK' },
  { financial_institution_code: '1032', financial_institution_name: 'BANCO CAJA SOCIAL' },
  { financial_institution_code: '1040', financial_institution_name: 'BANCO AGRARIO' },
  { financial_institution_code: '1006', financial_institution_name: 'ITAÚ' },
];

function normalizeServerPlanId(val: unknown): PlanTierId {
  if (
    val === 'pro' ||
    val === 'elite' ||
    val === 'basico' ||
    val === 'empresas' ||
    val === 'video_clips' ||
    val === 'animacion_ia' ||
    val === 'audio_piano' ||
    val === 'cartas_gala'
  ) {
    return val;
  }
  return 'basico';
}

function isPaidServerPlanId(val: unknown): val is PaidPlanTierId {
  const norm = normalizeServerPlanId(val);
  return norm !== 'basico';
}

function getPlanRank(planId: PlanTierId): number {
  if (planId === 'empresas') return 5;
  if (planId === 'elite') return 4;
  if (planId === 'animacion_ia') return 3;
  if (planId === 'video_clips') return 2;
  if (planId === 'pro' || planId === 'audio_piano' || planId === 'cartas_gala') return 1;
  return 0;
}

function getValidPseSubscription(uid: string): VerifiedPseSubscription | null {
  const cached = verifiedPseSubscriptionsByUid.get(uid);
  if (!cached) return null;
  const expMs = Date.parse(cached.expiresAt);
  if (!Number.isFinite(expMs) || expMs <= Date.now()) {
    verifiedPseSubscriptionsByUid.delete(uid);
    return null;
  }
  return cached;
}

const PRIMARY_ADMIN_EMAIL = 'cardenasnunezluisenrique@gmail.com';
const OFFICIAL_NEQUI_NUMBER_SERVER = '3016217435';
const OFFICIAL_NEQUI_DISPLAY_SERVER = '301 621 7435';
const OFFICIAL_DISCORD_INVITE_URL_SERVER = 'https://discord.gg/asHVTPmXH';
const BOT_DATA_DIR = path.resolve(__dirname, '.data');
const BOT_STATE_FILE = path.join(BOT_DATA_DIR, 'bot-state.json');

type DiscordAnnouncementKind = 'novedades' | 'mantenimiento' | 'anuncio';
type DiscordAnnouncementStatus = 'scheduled' | 'sent' | 'error' | 'cancelled';

interface ServerBotConfig {
  autopilotEnabled: boolean;
  autoApproveNequi: boolean;
  autoApprovePlanRequests: boolean;
  autoModerateLetters: boolean;
  discordBotEnabled: boolean;
  maxAutoApproveCop: number;
  awayMessage: string;
  updatedAt: string;
  updatedBy: string;
}

interface BotApprovedSubscription {
  uid: string;
  planId: PaidPlanTierId;
  paymentId: string;
  referenceCode: string;
  senderPhone: string;
  userName: string;
  userEmail: string;
  amountCop: number;
  approvedAt: string;
  expiresAt: string;
  reconciledInFirestore: boolean;
  actor: 'bot_autopilot';
}

interface ServerBotLogEntry {
  logId: string;
  category:
    | 'nequi_payment'
    | 'letter_moderation'
    | 'plan_request'
    | 'discord_command'
    | 'discord_webhook'
    | 'discord_scheduled'
    | 'app_notification';
  decision: 'approved' | 'flagged' | 'replied' | 'reconciled';
  actor: 'bot_autopilot' | 'bot_discord' | 'admin';
  targetId: string;
  summary: string;
  createdAt: string;
}

interface ServerDiscordInteractionRecord {
  id: string;
  source: 'discord_interaction' | 'discord_webhook' | 'discord_scheduled' | 'admin_sim';
  userLabel: string;
  command: string;
  reply: string;
  status: 'replied' | 'sent' | 'error';
  createdAt: string;
}

interface ScheduledDiscordAnnouncement {
  id: string;
  kind: DiscordAnnouncementKind;
  title: string;
  message: string;
  scheduledFor: string;
  includeInviteLink: boolean;
  mentionEveryone: boolean;
  status: DiscordAnnouncementStatus;
  createdAt: string;
  createdBy: string;
  sentAt: string | null;
  errorMessage: string | null;
  deliveryTarget: 'webhook' | 'bot_channel' | null;
}

interface EnterpriseSubscriptionInquiry {
  id: string;
  uid: string;
  companyName: string;
  contactEmail: string;
  phone: string;
  sector: string;
  teamSize: string;
  monthlyGoal: string;
  notes: string;
  planName: 'Plan Empresas';
  priceStatus: string;
  status: 'requested' | 'contacted' | 'activated';
  createdAt: string;
}

interface ServerAppNotification {
  id: string;
  title: string;
  message: string;
  category: 'novedades' | 'anuncio' | 'mantenimiento' | 'promocion' | 'recordatorio';
  targetSection:
    | 'inicio'
    | 'redactar'
    | 'imagen'
    | 'video'
    | 'animacion'
    | 'camara'
    | 'plantillas'
    | 'empresas';
  senderLabel: string;
  createdBy: string;
  createdAt: string;
  alsoSentDiscord?: boolean;
}

interface PersistedBotState {
  config: ServerBotConfig;
  delegatedAdminUids: string[];
  botApprovedSubscriptions: Record<string, BotApprovedSubscription>;
  usedNequiReferences: string[];
  logs: ServerBotLogEntry[];
  discordActivity: ServerDiscordInteractionRecord[];
  scheduledDiscordAnnouncements: ScheduledDiscordAnnouncement[];
  enterpriseInquiries: EnterpriseSubscriptionInquiry[];
  appNotifications: ServerAppNotification[];
}

const DEFAULT_APP_NOTIFICATION_SEED: ServerAppNotification = {
  id: 'notif_v55_release',
  title: 'Studios Star v5.5 · Tarifas Oficiales, Permisos y Notificaciones',
  message:
    'Nuevos precios COP: Empresas $50.000, Animación $40.000, Video & Clips $29.990, Sonido $15.000 y Cartas $15.000. Ya puedes activar permisos de Notificaciones, Cámara y Almacenamiento.',
  category: 'novedades',
  targetSection: 'inicio',
  senderLabel: 'Studios Star v5.5',
  createdBy: PRIMARY_ADMIN_EMAIL,
  createdAt: '2026-12-09T18:45:00.000Z',
  alsoSentDiscord: true,
};

const DEFAULT_SERVER_BOT_CONFIG: ServerBotConfig = {
  autopilotEnabled: true,
  autoApproveNequi: true,
  autoApprovePlanRequests: true,
  autoModerateLetters: true,
  discordBotEnabled: true,
  maxAutoApproveCop: 50000,
  awayMessage:
    'Estoy ausente en este momento, pero el Bot Autopilot y el Bot de Discord de Studios Star v5.5 responden tus consultas y validan tus comprobantes Nequi automáticamente.',
  updatedAt: new Date().toISOString(),
  updatedBy: PRIMARY_ADMIN_EMAIL,
};

function loadBotState(): PersistedBotState {
  try {
    if (fs.existsSync(BOT_STATE_FILE)) {
      const raw = JSON.parse(fs.readFileSync(BOT_STATE_FILE, 'utf8')) as Partial<PersistedBotState> & {
        config?: Record<string, unknown>;
      };
      const rawCfg: Record<string, unknown> =
        raw.config && typeof raw.config === 'object' ? raw.config : {};
      const validLogs = Array.isArray(raw.logs)
        ? raw.logs
            .filter(
              (l): l is ServerBotLogEntry =>
                Boolean(l) &&
                typeof l.summary === 'string' &&
                (l.category as string) !== 'whatsapp_inquiry' &&
                (l.actor as string) !== 'bot_whatsapp'
            )
            .slice(0, 150)
        : [];
      const loadedNotifications = Array.isArray((raw as Partial<PersistedBotState>).appNotifications)
        ? (raw as Partial<PersistedBotState>).appNotifications!.slice(0, 60)
        : [];
      return {
        config: {
          autopilotEnabled:
            typeof rawCfg.autopilotEnabled === 'boolean'
              ? rawCfg.autopilotEnabled
              : DEFAULT_SERVER_BOT_CONFIG.autopilotEnabled,
          autoApproveNequi:
            typeof rawCfg.autoApproveNequi === 'boolean'
              ? rawCfg.autoApproveNequi
              : DEFAULT_SERVER_BOT_CONFIG.autoApproveNequi,
          autoApprovePlanRequests:
            typeof rawCfg.autoApprovePlanRequests === 'boolean'
              ? rawCfg.autoApprovePlanRequests
              : DEFAULT_SERVER_BOT_CONFIG.autoApprovePlanRequests,
          autoModerateLetters:
            typeof rawCfg.autoModerateLetters === 'boolean'
              ? rawCfg.autoModerateLetters
              : DEFAULT_SERVER_BOT_CONFIG.autoModerateLetters,
          discordBotEnabled:
            typeof rawCfg.discordBotEnabled === 'boolean'
              ? rawCfg.discordBotEnabled
              : DEFAULT_SERVER_BOT_CONFIG.discordBotEnabled,
          maxAutoApproveCop:
            typeof rawCfg.maxAutoApproveCop === 'number' && Number.isFinite(rawCfg.maxAutoApproveCop)
              ? Math.max(0, Math.min(50000, Math.floor(rawCfg.maxAutoApproveCop)))
              : DEFAULT_SERVER_BOT_CONFIG.maxAutoApproveCop,
          awayMessage:
            typeof rawCfg.awayMessage === 'string' && rawCfg.awayMessage.trim()
              ? rawCfg.awayMessage.trim().slice(0, 400)
              : DEFAULT_SERVER_BOT_CONFIG.awayMessage,
          updatedAt:
            typeof rawCfg.updatedAt === 'string'
              ? rawCfg.updatedAt
              : DEFAULT_SERVER_BOT_CONFIG.updatedAt,
          updatedBy:
            typeof rawCfg.updatedBy === 'string'
              ? rawCfg.updatedBy
              : DEFAULT_SERVER_BOT_CONFIG.updatedBy,
        },
        delegatedAdminUids: Array.isArray(raw.delegatedAdminUids)
          ? raw.delegatedAdminUids.filter((u): u is string => typeof u === 'string')
          : [],
        botApprovedSubscriptions:
          raw.botApprovedSubscriptions && typeof raw.botApprovedSubscriptions === 'object'
            ? raw.botApprovedSubscriptions
            : {},
        usedNequiReferences: Array.isArray(raw.usedNequiReferences)
          ? raw.usedNequiReferences.filter((r): r is string => typeof r === 'string')
          : [],
        logs: validLogs,
        discordActivity: Array.isArray(raw.discordActivity)
          ? raw.discordActivity.slice(0, 80)
          : [],
        scheduledDiscordAnnouncements: Array.isArray(raw.scheduledDiscordAnnouncements)
          ? raw.scheduledDiscordAnnouncements.slice(0, 60).map((item) => ({
              ...item,
              mentionEveryone: Boolean((item as Partial<ScheduledDiscordAnnouncement>).mentionEveryone),
            }))
          : [],
        enterpriseInquiries: Array.isArray((raw as Partial<PersistedBotState>).enterpriseInquiries)
          ? (raw as Partial<PersistedBotState>).enterpriseInquiries!.slice(0, 100)
          : [],
        appNotifications:
          loadedNotifications.length > 0 ? loadedNotifications : [DEFAULT_APP_NOTIFICATION_SEED],
      };
    }
  } catch {
    // Fall back to fresh default bot state
  }
  return {
    config: { ...DEFAULT_SERVER_BOT_CONFIG },
    delegatedAdminUids: [],
    botApprovedSubscriptions: {},
    usedNequiReferences: [],
    logs: [],
    discordActivity: [],
    scheduledDiscordAnnouncements: [],
    enterpriseInquiries: [],
    appNotifications: [DEFAULT_APP_NOTIFICATION_SEED],
  };
}

const botState: PersistedBotState = loadBotState();
const botAskRateLimitByIp = new Map<string, number[]>();
let processingScheduledDiscord = false;

function persistBotState(): void {
  try {
    if (!fs.existsSync(BOT_DATA_DIR)) {
      fs.mkdirSync(BOT_DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(BOT_STATE_FILE, JSON.stringify(botState, null, 2), 'utf8');
  } catch (err) {
    console.warn('Could not persist bot state:', err instanceof Error ? err.message : err);
  }
}

function appendBotLog(entry: Omit<ServerBotLogEntry, 'logId' | 'createdAt'>): ServerBotLogEntry {
  const created: ServerBotLogEntry = {
    ...entry,
    logId: `bl_${crypto.randomBytes(5).toString('hex')}`,
    createdAt: new Date().toISOString(),
  };
  botState.logs = [created, ...botState.logs].slice(0, 150);
  persistBotState();
  return created;
}

function appendDiscordActivity(
  entry: Omit<ServerDiscordInteractionRecord, 'id' | 'createdAt'>
): ServerDiscordInteractionRecord {
  const created: ServerDiscordInteractionRecord = {
    ...entry,
    id: `dc_${crypto.randomBytes(5).toString('hex')}`,
    createdAt: new Date().toISOString(),
  };
  botState.discordActivity = [created, ...botState.discordActivity].slice(0, 80);
  persistBotState();
  return created;
}

const DISCORD_ED25519_SPKI_PREFIX = Buffer.from('302a300506032b6570032100', 'hex');

function verifyDiscordEd25519Signature(params: {
  publicKeyHex: string;
  signatureHex: string;
  timestamp: string;
  rawBody: Buffer;
}): boolean {
  const cleanPub = params.publicKeyHex.trim();
  const cleanSig = params.signatureHex.trim();
  if (!/^[0-9a-fA-F]{64}$/.test(cleanPub) || !/^[0-9a-fA-F]{128}$/.test(cleanSig)) {
    return false;
  }
  if (!params.timestamp || params.timestamp.length > 32) {
    return false;
  }
  try {
    const spkiDer = Buffer.concat([DISCORD_ED25519_SPKI_PREFIX, Buffer.from(cleanPub, 'hex')]);
    const publicKey = crypto.createPublicKey({ key: spkiDer, format: 'der', type: 'spki' });
    const message = Buffer.concat([Buffer.from(params.timestamp, 'utf8'), params.rawBody]);
    return crypto.verify(null, message, publicKey, Buffer.from(cleanSig, 'hex'));
  } catch {
    return false;
  }
}

function parseValidatedDiscordWebhookUrl(rawUrl: string): URL | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    const allowedHosts = new Set([
      'discord.com',
      'discordapp.com',
      'ptb.discord.com',
      'canary.discord.com',
    ]);
    if (parsed.protocol !== 'https:') return null;
    if (parsed.username || parsed.password) return null;
    if (!allowedHosts.has(parsed.hostname.toLowerCase())) return null;
    if (!/^\/api\/webhooks\/\d{5,30}\/[A-Za-z0-9._-]{10,200}$/.test(parsed.pathname)) return null;
    return parsed;
  } catch {
    return null;
  }
}

function getValidatedDiscordChannelId(): string | null {
  const raw = (process.env.DISCORD_CHANNEL_ID || '').trim();
  return /^\d{5,30}$/.test(raw) ? raw : null;
}

function resolveDiscordKindEmbedColor(kind?: DiscordAnnouncementKind, explicitColor?: number): number {
  if (typeof explicitColor === 'number') return explicitColor;
  if (kind === 'mantenimiento') return 0xd97706;
  if (kind === 'novedades') return 0x4f46e5;
  return 0x9b2235;
}

function hasDiscordDeliveryCredentials(): boolean {
  const webhookUrl = parseValidatedDiscordWebhookUrl(process.env.DISCORD_WEBHOOK_URL || '');
  const botToken = (process.env.DISCORD_BOT_TOKEN || '').trim();
  const channelId = getValidatedDiscordChannelId();
  return Boolean(webhookUrl || (botToken && channelId));
}

async function sendDiscordWebhookNotification(input: {
  title: string;
  description: string;
  kind?: DiscordAnnouncementKind;
  color?: number;
  includeInviteLink?: boolean;
  mentionEveryone?: boolean;
  force?: boolean;
}): Promise<{ ok: boolean; error?: string; deliveryTarget?: 'webhook' | 'bot_channel' }> {
  if (!input.force && !botState.config.discordBotEnabled) {
    return { ok: false, error: 'Bot de Discord en pausa.' };
  }

  const webhookUrl = parseValidatedDiscordWebhookUrl(process.env.DISCORD_WEBHOOK_URL || '');
  const botToken = (process.env.DISCORD_BOT_TOKEN || '').trim();
  const channelId = getValidatedDiscordChannelId();

  if (!webhookUrl && (!botToken || !channelId)) {
    return {
      ok: false,
      error:
        'Configura DISCORD_WEBHOOK_URL o bien DISCORD_BOT_TOKEN + DISCORD_CHANNEL_ID en Settings > Secrets.',
    };
  }

  const badgePrefix =
    input.kind === 'mantenimiento'
      ? 'MANTENIMIENTO · '
      : input.kind === 'novedades'
      ? 'NOVEDADES · '
      : '';
  const bodyText = input.includeInviteLink
    ? `${input.description.trim()}\n\nCanal oficial Studios Star: ${OFFICIAL_DISCORD_INVITE_URL_SERVER}`
    : input.description.trim();

  const embedPayload = {
    title: `${badgePrefix}${input.title}`.slice(0, 200),
    description: bodyText.slice(0, 1900),
    color: resolveDiscordKindEmbedColor(input.kind, input.color),
    timestamp: new Date().toISOString(),
    footer: { text: 'Studios Star v5.5 · Centro de Control, Empresas y Notificaciones' },
  };

  const mentionFields = input.mentionEveryone
    ? {
        content: '@everyone',
        allowed_mentions: { parse: ['everyone'] },
      }
    : {};

  if (webhookUrl) {
    try {
      const resp = await fetch(webhookUrl.toString(), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(8000),
        body: JSON.stringify({
          username: 'Studios Star v5.5 Bot',
          ...mentionFields,
          embeds: [embedPayload],
        }),
      });
      if (!resp.ok) {
        return { ok: false, error: `Discord Webhook respondió con estado ${resp.status}.` };
      }
      return { ok: true, deliveryTarget: 'webhook' };
    } catch {
      return { ok: false, error: 'No se pudo conectar con el webhook de Discord.' };
    }
  }

  try {
    const resp = await fetch(
      `https://discord.com/api/v10/channels/${encodeURIComponent(channelId!)}/messages`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bot ${botToken}`,
          'Content-Type': 'application/json',
        },
        signal: AbortSignal.timeout(8000),
        body: JSON.stringify({
          ...mentionFields,
          embeds: [embedPayload],
        }),
      }
    );
    if (!resp.ok) {
      return { ok: false, error: `Bot de Discord respondió con estado ${resp.status}.` };
    }
    return { ok: true, deliveryTarget: 'bot_channel' };
  } catch {
    return { ok: false, error: 'No se pudo enviar el aviso por Bot API de Discord.' };
  }
}

async function processDueDiscordAnnouncements(): Promise<void> {
  if (processingScheduledDiscord || !hasDiscordDeliveryCredentials()) return;
  const nowMs = Date.now();
  const due = botState.scheduledDiscordAnnouncements.filter((item) => {
    if (item.status !== 'scheduled') return false;
    const targetMs = Date.parse(item.scheduledFor);
    return Number.isFinite(targetMs) && targetMs <= nowMs;
  });
  if (due.length === 0) return;

  processingScheduledDiscord = true;
  try {
    for (const item of due) {
      const result = await sendDiscordWebhookNotification({
        title: item.title,
        description: item.message,
        kind: item.kind,
        includeInviteLink: item.includeInviteLink,
        mentionEveryone: Boolean(item.mentionEveryone),
        force: true,
      });

      item.status = result.ok ? 'sent' : 'error';
      item.sentAt = result.ok ? new Date().toISOString() : null;
      item.errorMessage = result.ok ? null : result.error || 'No se pudo entregar al canal.';
      item.deliveryTarget = result.deliveryTarget ?? null;

      appendDiscordActivity({
        source: 'discord_scheduled',
        userLabel: `Programado (${item.kind}${item.mentionEveryone ? ' · @everyone' : ''})`,
        command: `Programado · ${item.title.slice(0, 50)}`,
        reply: result.ok
          ? item.message.slice(0, 400)
          : item.errorMessage || 'Error al enviar anuncio programado.',
        status: result.ok ? 'sent' : 'error',
      });

      appendBotLog({
        category: 'discord_scheduled',
        decision: result.ok ? 'replied' : 'flagged',
        actor: 'bot_discord',
        targetId: item.id,
        summary: result.ok
          ? `Anuncio programado (${item.kind}${item.mentionEveryone ? ' @everyone' : ''}) enviado a Discord: "${item.title.slice(0, 60)}".`
          : `Error en anuncio programado (${item.kind}): ${item.errorMessage || 'sin credenciales'}`,
      });
    }
    persistBotState();
  } finally {
    processingScheduledDiscord = false;
  }
}

const DISCORD_SLASH_COMMANDS = [
  {
    name: 'consulta',
    description: 'Pregunta al Bot IA de Studios Star v5.5 sobre cartas, empresas, planes o pagos',
    type: 1,
    options: [
      {
        name: 'pregunta',
        description: 'Tu pregunta para Studios Star',
        type: 3,
        required: true,
      },
    ],
  },
  {
    name: 'planes',
    description: 'Muestra tarifas v5.5: Empresas $50.000, Animación $40.000, Video $29.990, Sonido/Cartas $15.000',
    type: 1,
  },
  {
    name: 'musica',
    description: 'Lista las 10 piezas de Piano Clásico disponibles en Studios Star v5.5',
    type: 1,
  },
  {
    name: 'novedades',
    description: 'Muestra los últimos avisos, versión v5.5, permisos o mantenimiento en Studios Star',
    type: 1,
  },
  {
    name: 'estado',
    description: 'Consulta el estado del Bot Autopilot y Bot de Discord de Studios Star',
    type: 1,
  },
];

async function buildDiscordCommandReply(
  commandName: string,
  questionArg?: string
): Promise<string> {
  const cmd = commandName.toLowerCase().trim();

  if (cmd === 'planes') {
    return [
      '**Planes Oficiales Studios Star v5.5 (COP)**',
      '• **Básico (Gratis):** 10 videos/mes (720p), Modo Fácil, Modo Navidad base e IA estándar.',
      '• **Star Pro ($10.000/mes):** 100 videos/mes 1080p sin marca, IA rápida (15s), Captura Gamer 60 FPS y Estudio EQ.',
      '• **Star Elite ($25.000/mes):** Videos ilimitados 4K 60fps sin marca, IA instantánea y entrenamiento INCOGNIT.',
      '• **Plan Empresas ($50.000/mes):** Campañas publicitarias IA, imágenes comerciales, spots WebM 4K y todos los módulos.',
      '• **Planes Especializados:** Animación & IA **$40.000/mes** · Modelo Video & Clips **$29.990/mes** · Sonido & Piano **$15.000/mes** · Cartas & Imagen **$15.000/mes**.',
      `• **Nequi directo:** \`${OFFICIAL_NEQUI_DISPLAY_SERVER}\` · **Comunidad Discord:** ${OFFICIAL_DISCORD_INVITE_URL_SERVER}`,
    ].join('\n');
  }

  if (cmd === 'musica') {
    return [
      '**Salón de Piano Clásico · Studios Star v5.5 (10 piezas completas)**',
      '01. Para Elisa (Beethoven) · 02. Marcha Turca (Mozart) · 03. Claro de Luna (Debussy)',
      '04. La Primavera (Vivaldi) · 05. Nocturno Op. 9 N.º 2 (Chopin) · 06. Canon en Re (Pachelbel)',
      '07. Pequeña Serenata Nocturna (Mozart) · 08. Minueto en Sol (Bach) · 09. Vals de las Flores (Chaikovski) · 10. El Lago de los Cisnes (Chaikovski)',
      'Reproducción automática con piano acústico de cola en la Página Principal.',
    ].join('\n');
  }

  if (cmd === 'novedades') {
    const latestSent = botState.scheduledDiscordAnnouncements.find((a) => a.status === 'sent');
    const nextScheduled = botState.scheduledDiscordAnnouncements
      .filter((a) => a.status === 'scheduled')
      .sort((a, b) => Date.parse(a.scheduledFor) - Date.parse(b.scheduledFor))[0];

    const lines = [
      '**Novedades · Studios Star v5.5**',
      '• **Tarifas oficiales COP:** Plan Empresas **$50.000**, Animación IA **$40.000**, Modelo Video & Clips **$29.990**, Sonido & Piano **$15.000** y Cartas VIP **$15.000**.',
      '• **Permisos inteligentes:** solicitud guiada para **Notificaciones**, **Cámara** y **Espacio de almacenamiento**.',
      '• **Notificaciones enviables y Admin mejorado:** centro de notificaciones en vivo, envíos push y gestión de solicitudes de Empresas.',
    ];
    if (latestSent) {
      lines.push(`• **Último aviso enviado (${latestSent.kind}):** ${latestSent.title} — ${latestSent.message.slice(0, 180)}`);
    }
    if (nextScheduled) {
      lines.push(`• **Próximo envío programado (${nextScheduled.kind}):** ${nextScheduled.title} (${new Date(nextScheduled.scheduledFor).toLocaleString('es-CO')})`);
    }
    lines.push(`• **Canal oficial:** ${OFFICIAL_DISCORD_INVITE_URL_SERVER}`);
    return lines.join('\n');
  }

  if (cmd === 'estado') {
    const scheduledCount = botState.scheduledDiscordAnnouncements.filter(
      (a) => a.status === 'scheduled'
    ).length;
    return [
      '**Estado del Sistema Studios Star v5.5**',
      `• Bot Autopilot: ${botState.config.autopilotEnabled ? 'Activo' : 'Pausado'}`,
      `• Aprobación automática Nequi: ${botState.config.autoApproveNequi ? 'Activa' : 'Manual'} (tope $${botState.config.maxAutoApproveCop.toLocaleString('es-CO')})`,
      `• Bot Discord: ${botState.config.discordBotEnabled ? 'Activo' : 'Pausado'}`,
      `• Notificaciones activas en app: ${botState.appNotifications.length}`,
      `• Envíos programados en cola: ${scheduledCount}`,
      `• Canal oficial: ${OFFICIAL_DISCORD_INVITE_URL_SERVER}`,
    ].join('\n');
  }

  if (cmd === 'consulta') {
    const cleanQ = (questionArg || '').trim().slice(0, 700);
    if (!cleanQ) {
      return `Escribe tu pregunta usando \`/consulta pregunta: ...\` o únete al servidor oficial: ${OFFICIAL_DISCORD_INVITE_URL_SERVER}`;
    }
    return await generateDiscordSupportReply(cleanQ);
  }

  return 'Comandos disponibles en Studios Star Bot: `/consulta`, `/planes`, `/musica`, `/novedades` y `/estado`.';
}

function getValidBotSubscription(uid: string): BotApprovedSubscription | null {
  const cached = botState.botApprovedSubscriptions[uid];
  if (!cached) return null;
  const expMs = Date.parse(cached.expiresAt);
  if (!Number.isFinite(expMs) || expMs <= Date.now()) {
    delete botState.botApprovedSubscriptions[uid];
    persistBotState();
    return null;
  }
  return cached;
}

function resolveEffectiveServerPlanId(uid: string, requestedPlanId: unknown): PlanTierId {
  const normalizedRequested = normalizeServerPlanId(requestedPlanId);
  const pseSub = getValidPseSubscription(uid);
  const botSub = getValidBotSubscription(uid);
  let best = normalizedRequested;
  if (pseSub && getPlanRank(pseSub.planId) > getPlanRank(best)) {
    best = pseSub.planId;
  }
  if (botSub && getPlanRank(botSub.planId) > getPlanRank(best)) {
    best = botSub.planId;
  }
  return best;
}

function timingSafeCompareStrings(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

async function verifyAdminBearer(req: Request): Promise<{ uid: string; email: string } | null> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const idToken = authHeader.slice('Bearer '.length).trim();
  if (!idToken) return null;
  try {
    const decoded = await getAuth(adminApp).verifyIdToken(idToken);
    if (!decoded.email_verified) return null;
    const email = String(decoded.email || '');
    const isPrimary = email.toLowerCase() === PRIMARY_ADMIN_EMAIL.toLowerCase();
    const isDelegated = botState.delegatedAdminUids.includes(decoded.uid);
    if (!isPrimary && !isDelegated) return null;
    return { uid: decoded.uid, email };
  } catch {
    return null;
  }
}

async function generateDiscordSupportReply(
  question: string,
  history: Array<{ role: 'user' | 'assistant'; text: string }> = []
): Promise<string> {
  const awayContext = botState.config.autopilotEnabled
    ? `Estado del administrador: actualmente ausente (${botState.config.awayMessage}). El Bot Autopilot y Bot de Discord atienden automáticamente.`
    : 'El administrador está disponible para atención directa en Discord.';

  try {
    const ai = getGeminiClient();
    const historyBlock =
      history.length > 0
        ? `Historial reciente:\n${history
            .slice(-4)
            .map((h) => `${h.role === 'user' ? 'Usuario' : 'Bot'}: ${h.text.slice(0, 400)}`)
            .join('\n')}\n\n`
        : '';

    const resp = await generateWithRetryAndFallback(
      ai,
      {
        contents: `${historyBlock}Consulta del usuario: "${question.slice(0, 700)}"`,
        config: {
          systemInstruction: `Eres el Bot Oficial de Discord y Consultas de Studios Star v5.5 en español.
Responde de forma clara, amable, directa y breve (máximo 550 caracteres, ideal para leer en Discord o dentro de la app).

Información oficial verificada de Studios Star v5.5:
- Qué es: Taller digital para crear cartas interactivas multipágina con sobre 3D, sello de lacre, Página Principal con Salón de 10 obras de Música Clásica, Modo Navidad con nieve, lista de amigos, estudio de sonido EQ, estudio de animación IA, editor de video multipista, captura de clips gamer, ventana Empresas para campañas publicitarias, gestor de permisos (Notificaciones, Cámara y Almacenamiento) y notificaciones enviables.
- Planes vigentes en COP:
  * Básico (Gratis): 10 videos/mes (720p, máx 1 min, con marca de agua), IA lenta (espera 60s en imagen), captura básica 30fps, Modo Fácil y Modo Navidad base.
  * Star Pro ($10.000 / mes): 100 videos/mes (1080p, hasta 3 min, sin marca de agua), IA rápida, Captura Gamer 60 FPS, Estudio EQ y Exclusivas Pro.
  * Star Elite ($25.000 / mes): Videos ilimitados 4K 60fps hasta 10 min sin marca de agua, IA instantánea y estilo IA propio.
  * Plan Empresas ($50.000 / mes): Suite comercial completa para campañas publicitarias con IA, piezas gráficas y spots WebM 4K + todos los módulos.
  * Planes especializados por módulo: Modelo Video & Clips ($29.990/mes), Módulo Animación & IA ($40.000/mes), Módulo Sonido & Piano ($15.000/mes) y Módulo Cartas & Imagen ($15.000/mes).
- Pagos Nequi: Transferencia directa sin pasarelas al número Nequi ${OFFICIAL_NEQUI_DISPLAY_SERVER} (${OFFICIAL_NEQUI_NUMBER_SERVER}). Luego el usuario registra su comprobante en "Planes" y el Bot Autopilot o el administrador activan el plan.
- Servidor oficial de Discord para comunidad, novedades, mantenimiento y soporte: ${OFFICIAL_DISCORD_INVITE_URL_SERVER}.
- ${awayContext}

Reglas:
- Si preguntan algo fuera de Studios Star, responde brevemente y reconduce con amabilidad hacia cómo usar la app o unirse al servidor oficial de Discord (${OFFICIAL_DISCORD_INVITE_URL_SERVER}).
- No inventes funciones ni enlaces externos distintos a Studios Star o ${OFFICIAL_DISCORD_INVITE_URL_SERVER}.`,
        },
      },
      'light'
    );
    const reply = (resp.text ?? '').trim();
    if (reply) return reply.slice(0, 900);
  } catch {
    // Deterministic helpful fallback when Gemini key isn't present or busy
  }

  const lower = question.toLowerCase();
  if (lower.includes('empresa') || lower.includes('publicidad') || lower.includes('campaña') || lower.includes('anuncio')) {
    return `En Studios Star v5.5 la ventana "Empresas" permite diseñar campañas IA, imágenes y videos publicitarios WebM 4K. La Suscripción Empresas cuesta $50.000 COP/mes y puedes activarla por Nequi (${OFFICIAL_NEQUI_DISPLAY_SERVER}) o desde Empresas. Discord: ${OFFICIAL_DISCORD_INVITE_URL_SERVER}`;
  }
  if (lower.includes('nequi') || lower.includes('pagar') || lower.includes('pago') || lower.includes('precio') || lower.includes('plan')) {
    return `Tarifas Studios Star v5.5 (COP/mes): Básico Gratis · Star Pro $10.000 · Sonido/Cartas $15.000 · Star Elite $25.000 · Video & Clips $29.990 · Animación $40.000 · Plan Empresas $50.000. Transfiere por Nequi al ${OFFICIAL_NEQUI_DISPLAY_SERVER} y valida tu referencia en "Planes". Discord: ${OFFICIAL_DISCORD_INVITE_URL_SERVER}`;
  }
  if (lower.includes('permiso') || lower.includes('notificacion') || lower.includes('camara') || lower.includes('almacenamiento')) {
    return `En Studios Star v5.5 puedes activar permisos de Notificaciones, Cámara y Almacenamiento desde el botón de Notificaciones/Permisos arriba o en Cámara, y recibir o enviar avisos al instante. Discord: ${OFFICIAL_DISCORD_INVITE_URL_SERVER}`;
  }
  if (lower.includes('apk') || lower.includes('android') || lower.includes('descargar')) {
    return `Puedes instalar Studios Star v5.5 como app independiente o descargar el APK autónomo de Android desde la pantalla de inicio. Si necesitas ayuda adicional únete al canal oficial de Discord: ${OFFICIAL_DISCORD_INVITE_URL_SERVER}`;
  }
  if (lower.includes('discord') || lower.includes('canal') || lower.includes('comunidad') || lower.includes('mantenimiento') || lower.includes('novedad')) {
    return `Únete al servidor oficial de Discord de Studios Star (${OFFICIAL_DISCORD_INVITE_URL_SERVER}) para recibir avisos de novedades v5.5, mantenimiento y usar los comandos /consulta, /planes, /musica, /novedades y /estado.`;
  }
  return `¡Hola! Soy el Bot de Discord y Soporte de Studios Star v5.5. ${botState.config.awayMessage} Únete a nuestro servidor oficial en ${OFFICIAL_DISCORD_INVITE_URL_SERVER} o pregúntame sobre planes, permisos, notificaciones y pagos Nequi (${OFFICIAL_NEQUI_DISPLAY_SERVER}).`;
}

async function evaluateNequiProofWithAutopilot(params: {
  planId: PaidPlanTierId;
  senderPhone: string;
  referenceCode: string;
}): Promise<{ plausible: boolean; reason: string }> {
  const cleanRef = params.referenceCode.trim();
  const lowerRef = cleanRef.toLowerCase();
  const digitsCount = (cleanRef.match(/\d/g) || []).length;

  const obviousFakeWords = ['test', 'prueba', 'demo', 'fake', 'falso', 'ejemplo', 'ninguno', 'null', 'asdf', 'qwerty'];
  if (
    cleanRef.length < 4 ||
    digitsCount < 2 ||
    obviousFakeWords.some((w) => lowerRef.includes(w)) ||
    /^(.)\1+$/.test(cleanRef.replace(/\s+/g, ''))
  ) {
    return {
      plausible: false,
      reason: 'La referencia ingresada parece de prueba o incompleta; queda en cola para revisión manual del administrador.',
    };
  }

  try {
    const ai = getGeminiClient();
    const resp = await generateWithRetryAndFallback(
      ai,
      {
        contents: `Evalúa si esta referencia de comprobante Nequi Colombia parece legítima (no es spam ni texto aleatorio obvio):
Plan: ${params.planId} (COP ${PLAN_LIMITS_SERVER[params.planId].priceAmount})
Celular origen: ${params.senderPhone}
Referencia reportada: "${cleanRef}"`,
        config: {
          systemInstruction:
            'Eres el validador antifraude del Bot Autopilot de Studios Star. Acepta códigos numéricos o alfanuméricos típicos de Nequi (como M123456, S98210, 00481920, etc.) y rechaza solo textos falsos obvios o incoherentes.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              plausible: { type: Type.BOOLEAN },
              reason: { type: Type.STRING },
            },
            required: ['plausible', 'reason'],
          },
        },
      },
      'light'
    );
    const parsed = parseJsonResponseSafely<{ plausible?: boolean; reason?: string }>(resp.text);
    if (typeof parsed.plausible === 'boolean') {
      return {
        plausible: parsed.plausible,
        reason: String(parsed.reason || '').slice(0, 180) || 'Validado por Bot Autopilot.',
      };
    }
  } catch {
    // Fall back to deterministic validation already passed above
  }

  return {
    plausible: cleanRef.length >= 4 && digitsCount >= 2,
    reason: 'Formato de comprobante Nequi válido verificado por Bot Autopilot.',
  };
}

function getWompiPublicKey(): string {
  return (process.env.WOMPI_PUBLIC_KEY || '').trim();
}

function getWompiPrivateKey(): string {
  return (process.env.WOMPI_PRIVATE_KEY || '').trim();
}

function getWompiIntegritySecret(): string {
  return (process.env.WOMPI_INTEGRITY_SECRET || '').trim();
}

function getWompiEventsSecret(): string {
  return (process.env.WOMPI_EVENTS_SECRET || '').trim();
}

function getWompiApiBase(): string {
  const pub = getWompiPublicKey();
  const prv = getWompiPrivateKey();
  if (pub.startsWith('pub_test_') || prv.startsWith('prv_test_')) {
    return 'https://sandbox.wompi.co/v1';
  }
  return 'https://production.wompi.co/v1';
}

function isTrustedAppOrigin(originCandidate: string): string | null {
  try {
    const parsed = new URL(originCandidate);
    const host = parsed.hostname.toLowerCase();
    const protoOk =
      parsed.protocol === 'https:' ||
      (parsed.protocol === 'http:' && (host === 'localhost' || host === '127.0.0.1'));
    if (!protoOk) return null;

    let envAppHost = '';
    if (process.env.APP_URL) {
      try {
        envAppHost = new URL(process.env.APP_URL).hostname.toLowerCase();
      } catch {
        envAppHost = '';
      }
    }

    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host.endsWith('.run.app') ||
      (envAppHost && host === envAppHost)
    ) {
      return parsed.origin;
    }
    return null;
  } catch {
    return null;
  }
}

function resolveAppBaseUrl(req: Request): string {
  const originHeader = typeof req.headers.origin === 'string' ? req.headers.origin.trim() : '';
  if (originHeader) {
    const valid = isTrustedAppOrigin(originHeader);
    if (valid) return valid;
  }

  const forwardedHost =
    typeof req.headers['x-forwarded-host'] === 'string'
      ? req.headers['x-forwarded-host'].split(',')[0].trim()
      : '';
  const rawHost = forwardedHost || (typeof req.headers.host === 'string' ? req.headers.host.trim() : '');
  const forwardedProto =
    typeof req.headers['x-forwarded-proto'] === 'string'
      ? req.headers['x-forwarded-proto'].split(',')[0].trim()
      : '';
  if (rawHost) {
    const proto = forwardedProto === 'http' || forwardedProto === 'https' ? forwardedProto : 'https';
    const valid = isTrustedAppOrigin(`${proto}://${rawHost}`);
    if (valid) return valid;
  }

  if (process.env.APP_URL) {
    const valid = isTrustedAppOrigin(process.env.APP_URL);
    if (valid) return valid;
  }

  return `http://localhost:${PORT}`;
}

function isSafeExternalHttpsUrl(rawUrl: unknown): boolean {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) return false;
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    if (!host || host === 'localhost' || host === '127.0.0.1' || host.endsWith('.local')) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

interface WompiTransactionApiData {
  id?: string;
  status?: string;
  currency?: string;
  amount_in_cents?: number;
  reference?: string;
  finalized_at?: string | null;
  created_at?: string | null;
  payment_method?: {
    type?: string;
    extra?: {
      async_payment_url?: string;
      financial_institution_code?: string;
      external_identifier?: string;
    };
  };
}

function parsePseReference(
  reference: unknown
): { uid: string; planId: 'pro' | 'elite'; bankName?: string } | null {
  if (typeof reference !== 'string') return null;
  const cleanRef = reference.trim();
  const mapped = pseTxOwnerByRef.get(cleanRef);
  if (mapped) {
    return { uid: mapped.uid, planId: mapped.planId, bankName: mapped.bankName };
  }
  const parts = cleanRef.split('|');
  if (parts.length >= 3 && (parts[0] === 'PSE' || parts[0] === 'NEQUI')) {
    const uid = parts[1]?.trim() || '';
    const plan = parts[2]?.trim() || '';
    if (/^[a-zA-Z0-9_-]{4,128}$/.test(uid) && (plan === 'pro' || plan === 'elite')) {
      return {
        uid,
        planId: plan,
        ...(parts[0] === 'NEQUI' ? { bankName: 'Nequi' } : {}),
      };
    }
  }
  return null;
}

function evaluateWompiPseTransaction(
  tx: WompiTransactionApiData | null | undefined,
  expectedUid?: string
): VerifiedPseSubscription | null {
  if (!tx || tx.status !== 'APPROVED') return null;
  if (String(tx.currency || '').toUpperCase() !== 'COP') return null;

  const refInfo = parsePseReference(tx.reference);
  if (!refInfo) return null;
  if (expectedUid && refInfo.uid !== expectedUid) return null;

  const requiredAmountCents = PLAN_LIMITS_SERVER[refInfo.planId].priceAmount * 100;
  const paidCents = Number(tx.amount_in_cents ?? 0);
  if (!Number.isFinite(paidCents) || paidCents < requiredAmountCents) return null;

  const approvedDateRaw = tx.finalized_at || tx.created_at || new Date().toISOString();
  const approvedMs = Date.parse(approvedDateRaw);
  if (!Number.isFinite(approvedMs)) return null;
  const expiresMs = approvedMs + PSE_SUBSCRIPTION_DURATION_MS;
  if (expiresMs <= Date.now()) return null;

  const sub: VerifiedPseSubscription = {
    uid: refInfo.uid,
    planId: refInfo.planId,
    transactionId: String(tx.id ?? ''),
    reference: String(tx.reference ?? ''),
    approvedAt: new Date(approvedMs).toISOString(),
    expiresAt: new Date(expiresMs).toISOString(),
    bankName: refInfo.bankName || 'PSE Colombia',
    amount: Math.round(paidCents / 100),
  };

  const existing = getValidPseSubscription(refInfo.uid);
  if (
    !existing ||
    getPlanRank(sub.planId) > getPlanRank(existing.planId) ||
    Date.parse(sub.expiresAt) > Date.parse(existing.expiresAt)
  ) {
    verifiedPseSubscriptionsByUid.set(refInfo.uid, sub);
  }

  return sub;
}

async function fetchWompiTransactionById(
  txId: string,
  privateKey: string
): Promise<WompiTransactionApiData | null> {
  const cleanId = txId.trim();
  if (!/^[a-zA-Z0-9_-]{6,80}$/.test(cleanId)) return null;
  const resp = await fetch(`${getWompiApiBase()}/transactions/${encodeURIComponent(cleanId)}`, {
    headers: {
      Authorization: `Bearer ${privateKey}`,
      'Content-Type': 'application/json',
    },
  });
  if (!resp.ok) return null;
  const payload = (await resp.json()) as { data?: WompiTransactionApiData };
  return payload.data ?? null;
}

async function fetchWompiTransactionByReference(
  reference: string,
  privateKey: string
): Promise<WompiTransactionApiData | null> {
  const resp = await fetch(
    `${getWompiApiBase()}/transactions?reference=${encodeURIComponent(reference)}`,
    {
      headers: {
        Authorization: `Bearer ${privateKey}`,
        'Content-Type': 'application/json',
      },
    }
  );
  if (!resp.ok) return null;
  const payload = (await resp.json()) as { data?: WompiTransactionApiData[] };
  const list = Array.isArray(payload.data) ? payload.data : [];
  return list.find((t) => t.status === 'APPROVED') ?? list[0] ?? null;
}

function getNestedProperty(obj: unknown, dotPath: string): string {
  let curr: unknown = obj;
  for (const key of dotPath.split('.')) {
    if (curr && typeof curr === 'object' && key in (curr as Record<string, unknown>)) {
      curr = (curr as Record<string, unknown>)[key];
    } else {
      return '';
    }
  }
  return curr === null || curr === undefined ? '' : String(curr);
}

function verifyWompiWebhookChecksum(body: unknown, secret: string, headerChecksum: string): boolean {
  if (!body || typeof body !== 'object') return false;
  const event = body as {
    data?: unknown;
    timestamp?: number | string;
    signature?: { properties?: unknown; checksum?: unknown };
  };
  const props = Array.isArray(event.signature?.properties)
    ? event.signature!.properties.filter((p): p is string => typeof p === 'string')
    : [];
  const providedChecksum = (
    headerChecksum ||
    (typeof event.signature?.checksum === 'string' ? event.signature.checksum : '')
  )
    .trim()
    .toLowerCase();

  if (!props.length || !/^[a-f0-9]{64}$/.test(providedChecksum)) {
    return false;
  }

  let concatenated = '';
  for (const propPath of props) {
    concatenated += getNestedProperty(event.data, propPath);
  }
  concatenated += String(event.timestamp ?? '') + secret;

  const computedHex = crypto.createHash('sha256').update(concatenated).digest('hex');
  try {
    return crypto.timingSafeEqual(
      Buffer.from(computedHex, 'hex'),
      Buffer.from(providedChecksum, 'hex')
    );
  } catch {
    return false;
  }
}

function getCurrentServerMonthKey(): string {
  const now = new Date();
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

function getRemainingCooldownSeconds(uid: string, planId: PlanTierId = 'basico'): number {
  const cooldownMs = PLAN_LIMITS_SERVER[planId].imageCooldownMs;
  if (cooldownMs <= 0) return 0;
  const lastMs = lastImageGenByUid.get(uid);
  if (!lastMs) return 0;
  const remainingMs = cooldownMs - (Date.now() - lastMs);
  return remainingMs > 0 ? Math.ceil(remainingMs / 1000) : 0;
}

function getEffectiveVideoCount(
  uid: string,
  planId: PlanTierId,
  clientKnownUsed?: unknown,
  monthKey = getCurrentServerMonthKey()
): number {
  const cap = PLAN_LIMITS_SERVER[planId].monthlyLimit ?? 10000;
  const mapKey = `${uid}|${monthKey}`;
  const serverVal = aiVideoCountByUidMonth.get(mapKey) ?? 0;
  let known = 0;
  if (typeof clientKnownUsed === 'number' && Number.isFinite(clientKnownUsed)) {
    known = Math.max(0, Math.min(cap, Math.floor(clientKnownUsed)));
  } else if (typeof clientKnownUsed === 'string' && clientKnownUsed.trim() !== '') {
    const parsed = Number(clientKnownUsed);
    if (Number.isFinite(parsed)) {
      known = Math.max(0, Math.min(cap, Math.floor(parsed)));
    }
  }
  const merged = Math.max(serverVal, known);
  if (merged > serverVal) {
    aiVideoCountByUidMonth.set(mapKey, merged);
  }
  return merged;
}

function getAspectViewBox(aspect: string): { width: number; height: number; label: string } {
  if (aspect === '4:3') return { width: 1024, height: 768, label: '4:3 horizontal' };
  if (aspect === '3:4') return { width: 768, height: 1024, label: '3:4 vertical' };
  if (aspect === '16:9') return { width: 1024, height: 576, label: '16:9 panorámica' };
  return { width: 1024, height: 1024, label: '1:1 cuadrada' };
}

function getVideoAspectDimensions(
  aspect: string,
  planId: PlanTierId
): { width: number; height: number; label: string } {
  if (planId === 'elite' || planId === 'empresas' || planId === 'animacion_ia') {
    if (aspect === '1:1') return { width: 2160, height: 2160, label: '1:1 cuadrada (4K)' };
    if (aspect === '3:4') return { width: 2160, height: 2880, label: '3:4 vertical (4K)' };
    return { width: 3840, height: 2160, label: '16:9 panorámica (4K)' };
  }
  if (
    planId === 'pro' ||
    planId === 'video_clips' ||
    planId === 'audio_piano' ||
    planId === 'cartas_gala'
  ) {
    if (aspect === '1:1') return { width: 1080, height: 1080, label: '1:1 cuadrada (1080p)' };
    if (aspect === '3:4') return { width: 1080, height: 1440, label: '3:4 vertical (1080p)' };
    return { width: 1920, height: 1080, label: '16:9 panorámica (1080p)' };
  }
  if (aspect === '1:1') return { width: 720, height: 720, label: '1:1 cuadrada (720p)' };
  if (aspect === '3:4') return { width: 720, height: 960, label: '3:4 vertical (720p)' };
  return { width: 1280, height: 720, label: '16:9 panorámica (720p)' };
}

function sanitizeGeneratedSvg(rawSvg: string, width: number, height: number): string | null {
  let normalized = rawSvg;
  if (!normalized.includes('<svg') && normalized.includes('\\n')) {
    normalized = normalized.replace(/\\n/g, '\n').replace(/\\"/g, '"');
  }
  const match = normalized.match(/<svg[\s\S]*<\/svg>/i);
  if (!match) return null;
  let svg = match[0];

  // Remove potentially dangerous elements, comments, and attributes
  svg = svg
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<foreignObject[\s\S]*?<\/foreignObject>/gi, '')
    .replace(/<(iframe|object|embed|link|meta)[^>]*>([\s\S]*?<\/\1>)?/gi, '')
    .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/(href|xlink:href)\s*=\s*("([^"]*)"|'([^']*)')/gi, (_m, attr, _q, d1, d2) => {
      const val = (d1 ?? d2 ?? '').trim();
      if (val.startsWith('#')) {
        return `${attr}="${val}"`;
      }
      return '';
    })
    .replace(/javascript\s*:/gi, '')
    // Escape bare '&' characters that break image/svg+xml XML parsing
    .replace(/&(?!amp;|lt;|gt;|quot;|apos;|#\d+;|#x[0-9a-fA-F]+;)/g, '&amp;');

  // Ensure root <svg> has xmlns and exact viewBox/width/height
  svg = svg.replace(/<svg([^>]*)>/i, (_full, attrs: string) => {
    const cleanedAttrs = attrs
      .replace(/\s(width|height|viewBox|xmlns)\s*=\s*("[^"]*"|'[^']*')/gi, '')
      .trim();
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" ${cleanedAttrs}>`;
  });

  return svg;
}

const app = express();
export async function startServer() {
  

  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    const origin = typeof req.headers.origin === 'string' ? req.headers.origin : '';
    const allowedApkOrigins = new Set([
      'https://appassets.androidplatform.net',
      'http://localhost:3000',
      'https://localhost:3000',
    ]);
    if (
      allowedApkOrigins.has(origin) &&
      (req.path.startsWith('/api/') || req.path.startsWith('/downloads/'))
    ) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
      if (req.method === 'OPTIONS') {
        res.status(204).end();
        return;
      }
    }
    next();
  });
  app.use(
    express.json({
      limit: '512kb',
      verify: (req, _res, buf) => {
        (req as Request & { rawBody?: Buffer }).rawBody = buf;
      },
    })
  );

  app.post('/api/ai/assist', async (req: Request, res: Response) => {
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader || !authHeader.startsWith('Bearer ')) {
        res.status(401).json({ error: 'Debes iniciar sesión para usar INCOGNIT.' });
        return;
      }
      const idToken = authHeader.slice('Bearer '.length).trim();
      if (!idToken) {
        res.status(401).json({ error: 'Token de sesión inválido.' });
        return;
      }

      let assistUid = '';
      try {
        const decoded = await getAuth(adminApp).verifyIdToken(idToken);
        if (!decoded.email_verified) {
          res.status(403).json({ error: 'Verifica tu correo electrónico para usar INCOGNIT.' });
          return;
        }
        assistUid = decoded.uid;
      } catch {
        res.status(401).json({ error: 'Tu sesión expiró o no es válida. Vuelve a iniciar sesión.' });
        return;
      }

      const body = (req.body ?? {}) as {
        mode?: string;
        prompt?: string;
        recipient?: string;
        sender?: string;
        currentBody?: string;
        currentSalutation?: string;
        tone?: string;
        depth?: string;
        length?: string;
        activePageIndex?: number;
        activePageTitle?: string;
        activePageBody?: string;
        pagesSummary?: Array<{ title?: string; heading?: string; body?: string }>;
        existingVouchersSummary?: string;
        history?: Array<{ role?: string; text?: string }>;
        planId?: string;
        aiStyleProfile?: string;
      };

      const rawMode = typeof body.mode === 'string' ? body.mode.trim() : 'chat';
      const mode =
        rawMode === 'draft' ||
        rawMode === 'rewrite' ||
        rawMode === 'page' ||
        rawMode === 'extras' ||
        rawMode === 'ideas' ||
        rawMode === 'chat'
          ? rawMode
          : 'chat';

      const prompt = typeof body.prompt === 'string' ? body.prompt.trim().slice(0, 2000) : '';
      const recipient =
        typeof body.recipient === 'string' && body.recipient.trim()
          ? body.recipient.trim().slice(0, 80)
          : 'alguien especial';
      const sender =
        typeof body.sender === 'string' && body.sender.trim()
          ? body.sender.trim().slice(0, 80)
          : 'tu remitente';
      const currentBody =
        typeof body.currentBody === 'string' ? body.currentBody.trim().slice(0, 4500) : '';
      const currentSalutation =
        typeof body.currentSalutation === 'string'
          ? body.currentSalutation.trim().slice(0, 120)
          : '';
      const tone = typeof body.tone === 'string' ? body.tone.trim().slice(0, 80) : 'cercano y emotivo';
      const depth: AiDepth = body.depth === 'deep' ? 'deep' : 'standard';
      const length: AiLength =
        body.length === 'short' || body.length === 'long' ? body.length : 'medium';

      const activePageIndex =
        typeof body.activePageIndex === 'number' && Number.isFinite(body.activePageIndex)
          ? Math.max(0, Math.min(5, Math.floor(body.activePageIndex)))
          : 0;
      const activePageTitle =
        typeof body.activePageTitle === 'string'
          ? body.activePageTitle.trim().slice(0, 80)
          : `Página ${activePageIndex + 1}`;
      const activePageBody =
        typeof body.activePageBody === 'string'
          ? body.activePageBody.trim().slice(0, 3500)
          : currentBody;

      const pagesList = Array.isArray(body.pagesSummary)
        ? body.pagesSummary
            .slice(0, 6)
            .map((p, idx) => {
              const t = typeof p?.title === 'string' ? p.title.trim().slice(0, 60) : `Página ${idx + 1}`;
              const h = typeof p?.heading === 'string' ? p.heading.trim().slice(0, 90) : '';
              const b = typeof p?.body === 'string' ? p.body.trim().slice(0, 800) : '';
              return `[Hoja ${idx + 1}: ${t}${h ? ` — ${h}` : ''}]\n${b}`;
            })
            .join('\n\n')
        : '';

      const existingVouchersSummary =
        typeof body.existingVouchersSummary === 'string'
          ? body.existingVouchersSummary.trim().slice(0, 600)
          : '';

      const chatHistory = Array.isArray(body.history)
        ? body.history
            .slice(-8)
            .filter(
              (item): item is { role: 'user' | 'assistant'; text: string } =>
                (item?.role === 'user' || item?.role === 'assistant') &&
                typeof item?.text === 'string' &&
                item.text.trim().length > 0
            )
            .map((item) => ({
              role: item.role,
              text: item.text.trim().slice(0, 1200),
            }))
        : [];

      if (!prompt && mode !== 'rewrite' && mode !== 'page' && mode !== 'extras') {
        res.status(400).json({ error: 'Escribe una indicación para el asistente.' });
        return;
      }

      const ai = getGeminiClient();
      const lengthGuide = getLengthInstruction(length);
      const chatPlanId = resolveEffectiveServerPlanId(assistUid, body.planId);
      const effectiveDepth: AiDepth =
        depth === 'deep' && chatPlanId === 'basico' ? 'standard' : depth;
      const rawStyleProfile =
        chatPlanId === 'elite' && typeof body.aiStyleProfile === 'string'
          ? body.aiStyleProfile.trim().slice(0, 400)
          : '';
      const styleAddon = rawStyleProfile
        ? `\nEstilo personal entrenado del autor (Star Elite): ${rawStyleProfile}`
        : '';

      if (mode === 'draft') {
        const response = await generateWithRetryAndFallback(
          ai,
          {
            contents: `Redacta una carta epistolar completa en español natural, cálida, humana y con voz auténtica.
Destinatario: ${recipient}
Remitente: ${sender}
Tono deseado: ${tone}
Extensión: ${lengthGuide}
Idea o contexto del usuario: ${prompt}
Contexto previo en el archivo (si ayuda a mantener coherencia):
${pagesList || currentBody.slice(0, 600)}

Reglas:
- Separa los párrafos de "body" con doble salto de línea.
- Incluye un "bookletTitle" poético y corto (máx 40 caracteres).
- Incluye una "pullQuote" memorable extraída o inspirada en la carta.
- Incluye también un vale especial ("voucher") personalizado al tema de la carta.`,
            config: {
              systemInstruction:
                'Eres INCOGNIT, la IA editorial integrada de Studios Star en español. Escribes cartas auténticas, literarias y memorables, sin clichés vacíos ni frases robóticas.' +
                styleAddon,
              responseMimeType: 'application/json',
              responseSchema: {
                type: Type.OBJECT,
                properties: {
                  bookletTitle: { type: Type.STRING },
                  salutation: { type: Type.STRING },
                  body: { type: Type.STRING },
                  farewell: { type: Type.STRING },
                  postscript: { type: Type.STRING },
                  pullQuote: { type: Type.STRING },
                  secretLabel: { type: Type.STRING },
                  secretContent: { type: Type.STRING },
                  voucher: {
                    type: Type.OBJECT,
                    properties: {
                      label: { type: Type.STRING },
                      title: { type: Type.STRING },
                      revealText: { type: Type.STRING },
                      code: { type: Type.STRING },
                      validity: { type: Type.STRING },
                    },
                    required: ['label', 'title', 'revealText', 'code', 'validity'],
                  },
                },
                required: [
                  'bookletTitle',
                  'salutation',
                  'body',
                  'farewell',
                  'postscript',
                  'pullQuote',
                  'secretLabel',
                  'secretContent',
                  'voucher',
                ],
              },
            },
          },
          effectiveDepth
        );
        const parsed = parseJsonResponseSafely<Record<string, unknown>>(response.text);
        res.json({ mode: 'draft', result: parsed });
        return;
      }

      if (mode === 'page' || mode === 'rewrite') {
        const targetText = activePageBody || currentBody;
        if (!targetText && !prompt) {
          res.status(400).json({ error: 'Escribe texto en la página o indica qué quieres redactar.' });
          return;
        }
        const response = await generateWithRetryAndFallback(
          ai,
          {
            contents: `Trabajas sobre la Hoja ${activePageIndex + 1} ("${activePageTitle}") de una carta de ${sender} para ${recipient}.
Saludo inicial del archivo: ${currentSalutation || `Para ${recipient},`}
Tono deseado: ${tone}
Extensión: ${lengthGuide}
Instrucción del usuario: "${prompt || `Mejora y pule el texto con tono ${tone}`}"

Texto actual de esta página:
${targetText || '(Página vacía: redáctala desde cero siguiendo la instrucción y el estilo de las demás hojas.)'}

Todas las páginas del archivo (úsalas para imitar el estilo de la hoja 1 si el usuario lo pide y evitar repeticiones):
${pagesList || '(Sin más hojas)'}

Separa los párrafos de "body" con doble salto de línea.`,
            config: {
              systemInstruction:
                'Eres un editor literario en español. Mejoras o redactas capítulos de cartas respetando la voz real del autor y manteniendo continuidad estilística entre páginas.' +
                styleAddon,
              responseMimeType: 'application/json',
              responseSchema: {
                type: Type.OBJECT,
                properties: {
                  pageTitle: { type: Type.STRING },
                  heading: { type: Type.STRING },
                  body: { type: Type.STRING },
                  pullQuote: { type: Type.STRING },
                  postscript: { type: Type.STRING },
                },
                required: ['pageTitle', 'heading', 'body', 'pullQuote', 'postscript'],
              },
            },
          },
          effectiveDepth
        );
        const parsed = parseJsonResponseSafely<Record<string, string>>(response.text);
        res.json({ mode: 'page', result: parsed });
        return;
      }

      if (mode === 'extras') {
        const response = await generateWithRetryAndFallback(
          ai,
          {
            contents: `Crea un paquete completo de elementos interactivos en español para esta carta de ${sender} a ${recipient}.
Tono: ${tone}
Indicación o tema del usuario: ${prompt || 'A tono con el contenido actual de la carta'}
Contenido de la carta:
${pagesList || currentBody.slice(0, 1200)}
Vales/botones ya existentes:
${existingVouchersSummary || 'Ninguno todavía'}

Genera opciones coherentes, originales y listas para insertar:
1) "voucher": vale canjeable con botón corto, título atractivo, mensaje al canjear, código corto en mayúsculas y validez.
2) "secretNote": nota secreta desplegable íntima.
3) "playlist": lista de 4 planes o recuerdos cortos (en "items").
4) "question": propuesta interactiva con pregunta y dos respuestas posibles.
5) "promise": pacto o promesa para sellar en papel.`,
            config: {
              systemInstruction:
                'Diseñas detalles interactivos creativos y emotivos para cartas digitales en español.' +
                styleAddon,
              responseMimeType: 'application/json',
              responseSchema: {
                type: Type.OBJECT,
                properties: {
                  voucher: {
                    type: Type.OBJECT,
                    properties: {
                      label: { type: Type.STRING },
                      title: { type: Type.STRING },
                      revealText: { type: Type.STRING },
                      code: { type: Type.STRING },
                      validity: { type: Type.STRING },
                    },
                    required: ['label', 'title', 'revealText', 'code', 'validity'],
                  },
                  secretNote: {
                    type: Type.OBJECT,
                    properties: {
                      label: { type: Type.STRING },
                      content: { type: Type.STRING },
                    },
                    required: ['label', 'content'],
                  },
                  playlist: {
                    type: Type.OBJECT,
                    properties: {
                      title: { type: Type.STRING },
                      subtitle: { type: Type.STRING },
                      items: {
                        type: Type.ARRAY,
                        items: { type: Type.STRING },
                      },
                    },
                    required: ['title', 'subtitle', 'items'],
                  },
                  question: {
                    type: Type.OBJECT,
                    properties: {
                      prompt: { type: Type.STRING },
                      yesLabel: { type: Type.STRING },
                      altLabel: { type: Type.STRING },
                    },
                    required: ['prompt', 'yesLabel', 'altLabel'],
                  },
                  promise: {
                    type: Type.OBJECT,
                    properties: {
                      title: { type: Type.STRING },
                      buttonLabel: { type: Type.STRING },
                      revealText: { type: Type.STRING },
                    },
                    required: ['title', 'buttonLabel', 'revealText'],
                  },
                },
                required: ['voucher', 'secretNote', 'playlist', 'question', 'promise'],
              },
            },
          },
          effectiveDepth
        );
        const parsed = parseJsonResponseSafely<Record<string, unknown>>(response.text);
        res.json({ mode: 'extras', result: parsed });
        return;
      }

      if (mode === 'ideas') {
        const response = await generateWithRetryAndFallback(
          ai,
          {
            contents: `Genera 5 ideas concretas y listas para usar en español para esta carta de ${sender} a ${recipient}.
Petición del usuario: ${prompt || 'Sugiere posdatas, citas destacadas, vales y párrafos de recuerdo'}
Contexto completo de la carta:
${pagesList || currentBody.slice(0, 1200)}`,
            config: {
              systemInstruction:
                'Respondes en español con propuestas variadas, humanas y listas para copiar o insertar en una carta.' +
                styleAddon,
              responseMimeType: 'application/json',
              responseSchema: {
                type: Type.OBJECT,
                properties: {
                  suggestions: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        kind: { type: Type.STRING },
                        title: { type: Type.STRING },
                        text: { type: Type.STRING },
                      },
                      required: ['kind', 'title', 'text'],
                    },
                  },
                },
                required: ['suggestions'],
              },
            },
          },
          effectiveDepth
        );
        const parsed = parseJsonResponseSafely<{
          suggestions?: Array<{ kind?: string; title?: string; text?: string }>;
        }>(response.text);
        res.json({ mode: 'ideas', result: parsed });
        return;
      }

      const historyBlock =
        chatHistory.length > 0
          ? `Conversación reciente:\n${chatHistory
              .map((h) => `${h.role === 'user' ? 'Usuario' : 'Asistente'}: ${h.text}`)
              .join('\n')}\n\n`
          : '';

      const response = await generateWithRetryAndFallback(
        ai,
        {
          contents: `Contexto de la carta actual:
- Remitente: ${sender} | Destinatario: ${recipient}
- Hoja activa (${activePageIndex + 1}): ${activePageTitle}
- Hojas de la carta:
${pagesList || currentBody.slice(0, 1500)}
- Vales y extras: ${existingVouchersSummary || 'Ninguno'}

${historyBlock}Nueva pregunta o petición del usuario:
${prompt}`,
          config: {
            systemInstruction:
              'Eres INCOGNIT, la IA editorial integrada de Studios Star en español. Das respuestas claras, personalizadas al texto real de la carta, con ejemplos listos para usar cuando el usuario los necesite.' +
              styleAddon,
          },
        },
        effectiveDepth
      );
      res.json({ mode: 'chat', result: { reply: (response.text ?? '').trim() } });
    } catch (err) {
      const { statusCode, rawMessage } = extractUpstreamErrorInfo(err);
      const lower = rawMessage.toLowerCase();

      if (
        rawMessage === 'GEMINI_API_KEY_MISSING' ||
        lower.includes('api_key_invalid') ||
        lower.includes('permission_denied') ||
        statusCode === 401 ||
        statusCode === 403
      ) {
        res.status(503).json({
          error:
            'Configura o revisa tu clave GEMINI_API_KEY en Settings > Secrets para activar INCOGNIT.',
        });
        return;
      }

      if (statusCode === 429 || lower.includes('resource_exhausted')) {
        res.status(429).json({
          error:
            'INCOGNIT alcanzó temporalmente el límite de consultas. Espera unos segundos o revisa tu cuota en Settings > Secrets.',
        });
        return;
      }

      if (isTransientAiError(err)) {
        res.status(503).json({
          error:
            'INCOGNIT está muy solicitado en este instante. Espera unos segundos y pulsa «Reintentar».',
        });
        return;
      }

      res.status(502).json({
        error: 'No se pudo completar la consulta con INCOGNIT en este momento. Inténtalo de nuevo.',
      });
    }
  });

  app.get('/api/ai/image-cooldown', async (req: Request, res: Response) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401).json({ error: 'Debes iniciar sesión.' });
      return;
    }
    const idToken = authHeader.slice('Bearer '.length).trim();
    try {
      const decoded = await getAuth(adminApp).verifyIdToken(idToken);
      if (!decoded.email_verified) {
        res.status(403).json({ error: 'Verifica tu correo electrónico.' });
        return;
      }
      const planId = resolveEffectiveServerPlanId(decoded.uid, req.query.planId);
      const cooldownTotalSeconds = Math.round(PLAN_LIMITS_SERVER[planId].imageCooldownMs / 1000);
      const remainingSeconds = getRemainingCooldownSeconds(decoded.uid, planId);
      res.json({ remainingSeconds, cooldownTotalSeconds, planId });
    } catch {
      res.status(401).json({ error: 'Sesión inválida.' });
    }
  });

  app.post('/api/ai/generate-image', async (req: Request, res: Response) => {
    let uid = '';
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader || !authHeader.startsWith('Bearer ')) {
        res.status(401).json({ error: 'Debes iniciar sesión para crear imágenes con IA.' });
        return;
      }
      const idToken = authHeader.slice('Bearer '.length).trim();
      if (!idToken) {
        res.status(401).json({ error: 'Token de sesión inválido.' });
        return;
      }

      try {
        const decoded = await getAuth(adminApp).verifyIdToken(idToken);
        if (!decoded.email_verified) {
          res.status(403).json({ error: 'Verifica tu correo electrónico para crear imágenes con IA.' });
          return;
        }
        uid = decoded.uid;
      } catch {
        res.status(401).json({ error: 'Tu sesión expiró o no es válida. Vuelve a iniciar sesión.' });
        return;
      }

      const body = (req.body ?? {}) as {
        prompt?: string;
        style?: string;
        aspect?: string;
        planId?: string;
      };
      const planId = resolveEffectiveServerPlanId(uid, body.planId);
      const cooldownSecondsForPlan = Math.round(PLAN_LIMITS_SERVER[planId].imageCooldownMs / 1000);

      const remainingSeconds = getRemainingCooldownSeconds(uid, planId);
      if (remainingSeconds > 0) {
        res.status(429).json({
          error: `Debes esperar ${remainingSeconds} s antes de producir otra imagen.`,
          retryAfterSeconds: remainingSeconds,
          cooldownSeconds: cooldownSecondsForPlan,
        });
        return;
      }

      if (activeImageGenUids.has(uid)) {
        res.status(429).json({
          error: 'Ya hay una imagen generándose para tu cuenta. Espera un momento.',
          retryAfterSeconds: 5,
        });
        return;
      }

      const prompt = typeof body.prompt === 'string' ? body.prompt.trim().slice(0, 800) : '';
      const style = typeof body.style === 'string' ? body.style.trim().slice(0, 80) : 'Editorial iluminado';
      const aspect = typeof body.aspect === 'string' ? body.aspect.trim() : '1:1';
      if (!prompt) {
        res.status(400).json({ error: 'Describe la escena o ilustración que quieres crear.' });
        return;
      }

      const { width, height, label } = getAspectViewBox(aspect);
      activeImageGenUids.add(uid);

      const ai = getGeminiClient();
      const response = await generateWithRetryAndFallback(
        ai,
        {
          contents: `Crea una ilustración artística SVG original, nítida y equilibrada para la escena: "${prompt}".
Estilo visual: ${style}.
Formato del lienzo: ${label} (viewBox="0 0 ${width} ${height}").

Requisitos estrictos de arte y técnica:
- Devuelve un JSON válido con "title" (título poético corto en español), "palette" (arreglo de 4 colores hex usados) y "svg" (código <svg> completo).
- El SVG debe cubrir TODO el rectángulo de ${width}x${height} con un fondo atmosférico con <linearGradient> o <radialGradient>.
- Usa 15 a 32 formas vectoriales limpias (<path>, <circle>, <ellipse>, <polygon>, <g opacity="...">) con buena composición y sin exceder tamaño.
- NO uses imágenes externas (<image>), NO uses <script>, NO uses <foreignObject>, NO uses el carácter '&' sin escapar y NO pongas texto dentro del dibujo salvo que se haya pedido.`,
          config: {
            systemInstruction:
              'Eres el motor artístico vectorial de INCOGNIT en Studios Star. Diseñas láminas editoriales en SVG limpias, válidas y visualmente armónicas.',
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                palette: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                svg: { type: Type.STRING },
              },
              required: ['title', 'palette', 'svg'],
            },
          },
        },
        'light'
      );

      let parsed: { title?: string; palette?: string[]; svg?: string } = {};
      try {
        parsed = parseJsonResponseSafely<{
          title?: string;
          palette?: string[];
          svg?: string;
        }>(response.text);
      } catch {
        const rawText = response.text ?? '';
        const rawSvgFallback = rawText.match(/<svg[\s\S]*<\/svg>/i)?.[0] || '';
        parsed = { title: 'Ilustración de estudio', svg: rawSvgFallback };
      }

      const cleanSvg = sanitizeGeneratedSvg(String(parsed.svg || ''), width, height);
      if (!cleanSvg) {
        res.status(502).json({
          error: 'No se pudo componer una ilustración válida con esa descripción. Prueba con otra idea.',
        });
        return;
      }

      lastImageGenByUid.set(uid, Date.now());

      res.json({
        title: (parsed.title || 'Ilustración de estudio').slice(0, 80),
        palette: Array.isArray(parsed.palette) ? parsed.palette.slice(0, 5) : [],
        svgMarkup: cleanSvg,
        width,
        height,
        cooldownSeconds: cooldownSecondsForPlan,
      });
    } catch (err) {
      const { statusCode, rawMessage } = extractUpstreamErrorInfo(err);
      const lower = rawMessage.toLowerCase();

      if (
        rawMessage === 'GEMINI_API_KEY_MISSING' ||
        lower.includes('api_key_invalid') ||
        lower.includes('permission_denied') ||
        statusCode === 401 ||
        statusCode === 403
      ) {
        res.status(503).json({
          error:
            'Configura o revisa tu clave GEMINI_API_KEY en Settings > Secrets para activar la creación de imágenes con INCOGNIT.',
        });
        return;
      }

      if (statusCode === 429 || lower.includes('resource_exhausted')) {
        res.status(429).json({
          error: 'INCOGNIT alcanzó temporalmente el límite de consultas. Espera un minuto e inténtalo de nuevo.',
          retryAfterSeconds: 60,
        });
        return;
      }

      res.status(502).json({
        error: 'No se pudo generar la imagen en este instante. Inténtalo de nuevo.',
      });
    } finally {
      if (uid) {
        activeImageGenUids.delete(uid);
      }
    }
  });

  app.get('/api/ai/video-quota', async (req: Request, res: Response) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401).json({ error: 'Debes iniciar sesión.' });
      return;
    }
    const idToken = authHeader.slice('Bearer '.length).trim();
    try {
      const decoded = await getAuth(adminApp).verifyIdToken(idToken);
      if (!decoded.email_verified) {
        res.status(403).json({ error: 'Verifica tu correo electrónico.' });
        return;
      }
      const planId = resolveEffectiveServerPlanId(decoded.uid, req.query.planId);
      const monthKey = getCurrentServerMonthKey();
      const monthlyLimit = PLAN_LIMITS_SERVER[planId].monthlyLimit;
      const used = getEffectiveVideoCount(decoded.uid, planId, req.query.knownUsed, monthKey);
      res.json({
        planId,
        monthKey,
        used,
        remaining: monthlyLimit === null ? null : Math.max(0, monthlyLimit - used),
        limit: monthlyLimit,
      });
    } catch {
      res.status(401).json({ error: 'Sesión inválida.' });
    }
  });

  app.post('/api/ai/generate-video', async (req: Request, res: Response) => {
    let uid = '';
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader || !authHeader.startsWith('Bearer ')) {
        res.status(401).json({ error: 'Debes iniciar sesión para crear videos con IA.' });
        return;
      }
      const idToken = authHeader.slice('Bearer '.length).trim();
      if (!idToken) {
        res.status(401).json({ error: 'Token de sesión inválido.' });
        return;
      }

      try {
        const decoded = await getAuth(adminApp).verifyIdToken(idToken);
        if (!decoded.email_verified) {
          res.status(403).json({ error: 'Verifica tu correo electrónico para crear videos con IA.' });
          return;
        }
        uid = decoded.uid;
      } catch {
        res.status(401).json({ error: 'Tu sesión expiró o no es válida. Vuelve a iniciar sesión.' });
        return;
      }

      const body = (req.body ?? {}) as {
        prompt?: string;
        style?: string;
        aspect?: string;
        durationSeconds?: number;
        knownUsed?: number;
        planId?: string;
        aiStyleProfile?: string;
      };

      const planId = resolveEffectiveServerPlanId(uid, body.planId);
      const planCfg = PLAN_LIMITS_SERVER[planId];
      const monthKey = getCurrentServerMonthKey();
      const usedBefore = getEffectiveVideoCount(uid, planId, body.knownUsed, monthKey);

      if (planCfg.monthlyLimit !== null && usedBefore >= planCfg.monthlyLimit) {
        res.status(403).json({
          error:
            planId === 'basico'
              ? 'Alcanzaste el límite de 10 videos al mes del plan Básico. Sube a Star Pro (100/mes) o Star Elite (Ilimitados).'
              : 'Alcanzaste el límite de 100 videos al mes de Star Pro. Sube a Star Elite para videos ilimitados.',
          used: planCfg.monthlyLimit,
          remaining: 0,
          limit: planCfg.monthlyLimit,
          limitReached: true,
        });
        return;
      }

      if (activeVideoGenUids.has(uid)) {
        res.status(429).json({
          error: 'Ya se está generando un video con IA para tu cuenta. Espera un momento.',
        });
        return;
      }

      const prompt = typeof body.prompt === 'string' ? body.prompt.trim().slice(0, 800) : '';
      const style =
        typeof body.style === 'string' && body.style.trim()
          ? body.style.trim().slice(0, 80)
          : 'Cinematográfico cálido';
      const eliteStyleTraining =
        planId === 'elite' && typeof body.aiStyleProfile === 'string'
          ? body.aiStyleProfile.trim().slice(0, 400)
          : '';
      const aspect = typeof body.aspect === 'string' ? body.aspect.trim() : '16:9';
      const requestedDuration =
        typeof body.durationSeconds === 'number' && Number.isFinite(body.durationSeconds)
          ? Math.floor(body.durationSeconds)
          : 6;
      const durationSeconds = Math.max(
        5,
        Math.min(planCfg.maxDurationSeconds, requestedDuration)
      );

      if (!prompt) {
        res.status(400).json({ error: 'Describe la escena del video que quieres crear.' });
        return;
      }

      const { width, height, label } = getVideoAspectDimensions(aspect, planId);
      activeVideoGenUids.add(uid);

      // Plan Básico uses "IA lenta" pacing; Pro is "IA rápida"; Elite is "IA instantánea / prioritaria"
      if (planId === 'basico') {
        await waitMs(1200);
      }

      const ai = getGeminiClient();
      const response = await generateWithRetryAndFallback(
        ai,
        {
          contents: `Diseña un guion visual animado y dos láminas SVG cinematográficas en secuencia para crear un video corto basado en: "${prompt}".
Estilo visual: ${style}.${eliteStyleTraining ? `\nEstilo personalizado entrenado del creador (Star Elite): ${eliteStyleTraining}` : ''}
Formato del cuadro: ${label} (viewBox="0 0 ${width} ${height}").
Duración objetivo del plan (${planId}): ${durationSeconds} segundos.

Requisitos estrictos:
- Devuelve un JSON válido con:
  - "title": título poético breve en español (máx 60 caracteres).
  - "particleType": uno de "sparkles", "petals", "fireflies", "snow", "bubbles", "stars".
  - "cameraMotion": uno de "zoom_in", "pan_right", "pan_left", "drift_up".
  - "scenes": arreglo exacto de 3 capítulos visuales con "caption" (subtítulo breve en español, máx 55 chars), "skyTop" (color hex), "skyBottom" (color hex), "accentHex" (color hex) y "glowHex" (color hex).
  - "openingSvg": código <svg> completo (${width}x${height}) representando el inicio de la escena con fondo degradado, horizonte, luces, siluetas y detalles ricos (<linearGradient>, <radialGradient>, <path>, <circle>, <ellipse>).
  - "closingSvg": código <svg> completo (${width}x${height}) representando la evolución o clímax final de la escena (por ejemplo cambio de luz, cielo más encendido, flores/faroles/estrellas flotando).
- NO uses <image>, <script>, <foreignObject>, ni texto dentro de los SVG.`,
          config: {
            systemInstruction:
              'Eres el director visual de video con IA de INCOGNIT en Studios Star. Creas secuencias visuales poéticas, coherentes y cinematográficas listas para animarse cuadro por cuadro.',
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                particleType: { type: Type.STRING },
                cameraMotion: { type: Type.STRING },
                scenes: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      caption: { type: Type.STRING },
                      skyTop: { type: Type.STRING },
                      skyBottom: { type: Type.STRING },
                      accentHex: { type: Type.STRING },
                      glowHex: { type: Type.STRING },
                    },
                    required: ['caption', 'skyTop', 'skyBottom', 'accentHex', 'glowHex'],
                  },
                },
                openingSvg: { type: Type.STRING },
                closingSvg: { type: Type.STRING },
              },
              required: [
                'title',
                'particleType',
                'cameraMotion',
                'scenes',
                'openingSvg',
                'closingSvg',
              ],
            },
          },
        },
        'standard'
      );

      const parsed = parseJsonResponseSafely<{
        title?: string;
        particleType?: string;
        cameraMotion?: string;
        scenes?: Array<{
          caption?: string;
          skyTop?: string;
          skyBottom?: string;
          accentHex?: string;
          glowHex?: string;
        }>;
        openingSvg?: string;
        closingSvg?: string;
      }>(response.text);

      const cleanOpeningSvg = sanitizeGeneratedSvg(String(parsed.openingSvg || ''), width, height);
      const cleanClosingSvg =
        sanitizeGeneratedSvg(String(parsed.closingSvg || ''), width, height) || cleanOpeningSvg;

      if (!cleanOpeningSvg) {
        res.status(502).json({
          error:
            'No se pudo componer una escena visual válida con esa descripción. Prueba con otra idea.',
        });
        return;
      }

      const validParticles = ['sparkles', 'petals', 'fireflies', 'snow', 'bubbles', 'stars'];
      const validMotions = ['zoom_in', 'pan_right', 'pan_left', 'drift_up'];

      const safeParticle = validParticles.includes(String(parsed.particleType))
        ? String(parsed.particleType)
        : 'sparkles';
      const safeMotion = validMotions.includes(String(parsed.cameraMotion))
        ? String(parsed.cameraMotion)
        : 'zoom_in';

      const rawScenes = Array.isArray(parsed.scenes) ? parsed.scenes.slice(0, 3) : [];
      const fallbackScene = {
        caption: 'Un instante guardado en movimiento',
        skyTop: '#1E1B4B',
        skyBottom: '#7C2D12',
        accentHex: '#F59E0B',
        glowHex: '#FDE68A',
      };
      const safeScenes = [0, 1, 2].map((i) => {
        const s = rawScenes[i] ?? rawScenes[0] ?? fallbackScene;
        return {
          caption: String(s.caption || fallbackScene.caption).slice(0, 70),
          skyTop: /^#[0-9a-fA-F]{6}$/.test(String(s.skyTop)) ? String(s.skyTop) : '#1E1B4B',
          skyBottom: /^#[0-9a-fA-F]{6}$/.test(String(s.skyBottom)) ? String(s.skyBottom) : '#7C2D12',
          accentHex: /^#[0-9a-fA-F]{6}$/.test(String(s.accentHex)) ? String(s.accentHex) : '#F59E0B',
          glowHex: /^#[0-9a-fA-F]{6}$/.test(String(s.glowHex)) ? String(s.glowHex) : '#FDE68A',
        };
      });

      const usedAfter = usedBefore + 1;
      aiVideoCountByUidMonth.set(`${uid}|${monthKey}`, usedAfter);

      res.json({
        planId,
        monthKey,
        storyboard: {
          title: String(parsed.title || 'Escena cinematográfica INCOGNIT').slice(0, 70),
          particleType: safeParticle,
          cameraMotion: safeMotion,
          durationSeconds,
          width,
          height,
          scenes: safeScenes,
          openingSvg: cleanOpeningSvg,
          closingSvg: cleanClosingSvg ?? cleanOpeningSvg,
        },
        used: usedAfter,
        remaining:
          planCfg.monthlyLimit === null ? null : Math.max(0, planCfg.monthlyLimit - usedAfter),
        limit: planCfg.monthlyLimit,
      });
    } catch (err) {
      const { statusCode, rawMessage } = extractUpstreamErrorInfo(err);
      const lower = rawMessage.toLowerCase();

      if (
        rawMessage === 'GEMINI_API_KEY_MISSING' ||
        lower.includes('api_key_invalid') ||
        lower.includes('permission_denied') ||
        statusCode === 401 ||
        statusCode === 403
      ) {
        res.status(503).json({
          error:
            'Configura o revisa tu clave GEMINI_API_KEY en Settings > Secrets para activar la creación de videos con INCOGNIT.',
        });
        return;
      }

      if (statusCode === 429 || lower.includes('resource_exhausted')) {
        res.status(429).json({
          error: 'INCOGNIT está saturado temporalmente. Espera unos segundos e inténtalo de nuevo.',
        });
        return;
      }

      res.status(502).json({
        error: 'No se pudo generar el video con IA en este momento. Inténtalo de nuevo.',
      });
    } finally {
      if (uid) {
        activeVideoGenUids.delete(uid);
      }
    }
  });

  app.post('/api/ai/animate', async (req: Request, res: Response) => {
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader || !authHeader.startsWith('Bearer ')) {
        res.status(401).json({ error: 'Debes iniciar sesión para animar con IA.' });
        return;
      }
      const idToken = authHeader.slice('Bearer '.length).trim();
      if (!idToken) {
        res.status(401).json({ error: 'Token de sesión inválido.' });
        return;
      }

      let uid = '';
      let isAdminCaller = false;
      try {
        const decoded = await getAuth(adminApp).verifyIdToken(idToken);
        if (!decoded.email_verified) {
          res.status(403).json({ error: 'Verifica tu correo electrónico para animar con IA.' });
          return;
        }
        uid = decoded.uid;
        isAdminCaller =
          typeof decoded.email === 'string' &&
          decoded.email.toLowerCase() === PRIMARY_ADMIN_EMAIL.toLowerCase();
      } catch {
        res.status(401).json({ error: 'Tu sesión expiró o no es válida. Vuelve a iniciar sesión.' });
        return;
      }

      const body = (req.body ?? {}) as {
        prompt?: string;
        durationSec?: number;
        aspectRatio?: string;
        hasCustomImage?: boolean;
        existingTitle?: string;
        planId?: string;
      };

      const prompt = typeof body.prompt === 'string' ? body.prompt.trim().slice(0, 1200) : '';
      if (prompt.length < 3) {
        res.status(400).json({ error: 'Describe la escena que deseas animar con la IA.' });
        return;
      }

      const planId = resolveEffectiveServerPlanId(uid, body.planId);
      const isProOrBetter = isAdminCaller || planId !== 'basico';
      const maxDuration = isProOrBetter ? 15 : 8;
      const requestedDuration =
        typeof body.durationSec === 'number' && Number.isFinite(body.durationSec)
          ? Math.round(body.durationSec)
          : 8;
      const durationSec = Math.max(4, Math.min(maxDuration, requestedDuration));
      const maxActors = isProOrBetter ? 10 : 6;
      const aspectRatio =
        body.aspectRatio === '9:16' || body.aspectRatio === '1:1' ? body.aspectRatio : '16:9';
      const hasCustomImage = Boolean(body.hasCustomImage);

      const ai = getGeminiClient();
      const depth: AiDepth =
        planId === 'elite' || planId === 'empresas' || planId === 'animacion_ia' || isAdminCaller
          ? 'deep'
          : 'standard';

      const response = await generateWithRetryAndFallback(
        ai,
        {
          contents: `Eres el director de animación 2D de Studios Star.
Diseña una coreografía animada completa en formato JSON para un lienzo ${aspectRatio} de ${durationSec} segundos.

Petición del usuario: "${prompt}"
${hasCustomImage ? 'IMPORTANTE: El usuario cargó una imagen propia al lienzo; incluye exactamente 1 actor principal con shape="image" para animar su fotografía en armonía con el resto de la escena.' : ''}

Reglas estrictas para valores numéricos y estilos:
- Coordenadas startX, startY, endX, endY: porcentajes de 8 a 92 dentro del lienzo (0,0 arriba-izquierda; 100,100 abajo-derecha).
- startTime: entre 0 y ${Math.max(0, durationSec - 2)}. endTime: entre startTime+1.5 y ${durationSec}.
- Crea entre 4 y ${maxActors} actores visuales coherentes (incluyendo al menos 1 texto titular corto en español con shape="text" y elementos gráficos como star, heart, tree, gift, moon, music, spark, crown, sun o butterfly).
- Colores en formato hex #RRGGBB con alto contraste respecto al fondo elegido.
- backgroundStyle debe ser exactamente uno de: "cielo_estrellado", "navidad_nevada", "salon_clasico", "aurora_boreal", "atardecer_calido", "oled_gamer".
- particleType debe ser exactamente uno de: "none", "estrellas", "nieve", "chispas", "corazones", "notas".
- cameraMotion debe ser exactamente uno de: "none", "slow_zoom", "pan_drift", "gentle_breathe".
- motionType de cada actor debe ser exactamente uno de: "float", "orbit", "bounce", "slide", "pulse", "sway", "spiral".`,
          config: {
            systemInstruction:
              'Eres un director profesional de motion graphics y animación 2D en español. Siempre respondes únicamente con el JSON estructurado.',
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                directorNotes: { type: Type.STRING },
                backgroundStyle: { type: Type.STRING },
                particleType: { type: Type.STRING },
                particleDensity: { type: Type.INTEGER },
                cameraMotion: { type: Type.STRING },
                actors: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      name: { type: Type.STRING },
                      shape: { type: Type.STRING },
                      text: { type: Type.STRING },
                      color: { type: Type.STRING },
                      startX: { type: Type.NUMBER },
                      startY: { type: Type.NUMBER },
                      endX: { type: Type.NUMBER },
                      endY: { type: Type.NUMBER },
                      startTime: { type: Type.NUMBER },
                      endTime: { type: Type.NUMBER },
                      motionType: { type: Type.STRING },
                      scaleFrom: { type: Type.NUMBER },
                      scaleTo: { type: Type.NUMBER },
                      rotationDelta: { type: Type.NUMBER },
                      opacity: { type: Type.NUMBER },
                      speed: { type: Type.NUMBER },
                      size: { type: Type.NUMBER },
                    },
                    required: [
                      'name',
                      'shape',
                      'color',
                      'startX',
                      'startY',
                      'endX',
                      'endY',
                      'startTime',
                      'endTime',
                      'motionType',
                    ],
                  },
                },
              },
              required: [
                'title',
                'directorNotes',
                'backgroundStyle',
                'particleType',
                'particleDensity',
                'cameraMotion',
                'actors',
              ],
            },
          },
        },
        depth
      );

      const parsed = parseJsonResponseSafely<{
        title?: string;
        directorNotes?: string;
        backgroundStyle?: string;
        particleType?: string;
        particleDensity?: number;
        cameraMotion?: string;
        actors?: Array<Record<string, unknown>>;
      }>(response.text);

      res.json({
        choreography: {
          title: typeof parsed.title === 'string' && parsed.title.trim() ? parsed.title.trim().slice(0, 80) : 'Escena animada con IA',
          directorNotes:
            typeof parsed.directorNotes === 'string' && parsed.directorNotes.trim()
              ? parsed.directorNotes.trim().slice(0, 260)
              : 'Coreografía generada por INCOGNIT IA lista para reproducir y exportar.',
          backgroundStyle: parsed.backgroundStyle || 'salon_clasico',
          particleType: parsed.particleType || 'estrellas',
          particleDensity:
            typeof parsed.particleDensity === 'number'
              ? Math.max(8, Math.min(60, Math.round(parsed.particleDensity)))
              : 26,
          cameraMotion: parsed.cameraMotion || 'gentle_breathe',
          durationSec,
          actors: Array.isArray(parsed.actors) ? parsed.actors.slice(0, maxActors) : [],
        },
      });
    } catch (err) {
      const { statusCode, rawMessage } = extractUpstreamErrorInfo(err);
      const lower = rawMessage.toLowerCase();

      if (
        rawMessage === 'GEMINI_API_KEY_MISSING' ||
        lower.includes('api_key_invalid') ||
        lower.includes('permission_denied') ||
        statusCode === 401 ||
        statusCode === 403
      ) {
        res.status(503).json({
          error:
            'Configura o revisa tu clave GEMINI_API_KEY en Settings > Secrets para activar el Estudio de Animación IA.',
        });
        return;
      }

      if (statusCode === 429 || lower.includes('resource_exhausted')) {
        res.status(429).json({
          error: 'La IA está saturada temporalmente. Espera unos segundos e inténtalo de nuevo.',
        });
        return;
      }

      res.status(502).json({
        error: 'No se pudo generar la animación con IA en este momento. Inténtalo de nuevo.',
      });
    }
  });

  app.post('/api/ai/enterprise-campaign', async (req: Request, res: Response) => {
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader || !authHeader.startsWith('Bearer ')) {
        res.status(401).json({ error: 'Debes iniciar sesión para diseñar campañas publicitarias con IA.' });
        return;
      }
      const idToken = authHeader.slice('Bearer '.length).trim();
      if (!idToken) {
        res.status(401).json({ error: 'Token de sesión inválido.' });
        return;
      }

      let uid = '';
      let isAdminCaller = false;
      try {
        const decoded = await getAuth(adminApp).verifyIdToken(idToken);
        if (!decoded.email_verified) {
          res.status(403).json({ error: 'Verifica tu correo electrónico para usar el Estudio de Empresas.' });
          return;
        }
        uid = decoded.uid;
        isAdminCaller =
          typeof decoded.email === 'string' &&
          decoded.email.toLowerCase() === PRIMARY_ADMIN_EMAIL.toLowerCase();
      } catch {
        res.status(401).json({ error: 'Tu sesión expiró o no es válida. Vuelve a iniciar sesión.' });
        return;
      }

      const body = (req.body ?? {}) as {
        brandName?: string;
        sector?: string;
        productOrOffer?: string;
        audience?: string;
        objective?: string;
        tone?: string;
        format?: string;
        planId?: string;
      };

      const brandName = typeof body.brandName === 'string' ? body.brandName.trim().slice(0, 80) : '';
      const productOrOffer =
        typeof body.productOrOffer === 'string' ? body.productOrOffer.trim().slice(0, 500) : '';
      if (brandName.length < 2 || productOrOffer.length < 4) {
        res.status(400).json({
          error: 'Escribe el nombre de tu empresa y el producto, servicio u oferta a promocionar.',
        });
        return;
      }

      const sector = typeof body.sector === 'string' ? body.sector.trim().slice(0, 80) : 'Comercio y servicios';
      const audience = typeof body.audience === 'string' ? body.audience.trim().slice(0, 140) : 'Clientes locales y digitales';
      const objective = typeof body.objective === 'string' ? body.objective.trim().slice(0, 80) : 'Ventas y conversiones';
      const tone = typeof body.tone === 'string' ? body.tone.trim().slice(0, 60) : 'Directo y confiable';
      const format = typeof body.format === 'string' ? body.format.trim().slice(0, 40) : '1:1 Feed';

      const planId = resolveEffectiveServerPlanId(uid, body.planId);
      const depth: AiDepth = planId === 'elite' || isAdminCaller ? 'deep' : 'standard';

      const ai = getGeminiClient();
      const response = await generateWithRetryAndFallback(
        ai,
        {
          contents: `Diseña una campaña publicitaria completa en español para esta empresa:
- Marca / Empresa: "${brandName}"
- Sector: "${sector}"
- Producto u oferta principal: "${productOrOffer}"
- Público objetivo: "${audience}"
- Objetivo comercial: "${objective}"
- Tono de comunicación: "${tone}"
- Formato prioritario: "${format}"

Entrega un paquete accionable para publicar anuncios gráficos y videos comerciales cortos (4 escenas: Gancho, Oferta, Beneficio, Cierre CTA):
- Todo en español claro, comercial, persuasivo y concreto (sin palabrería genérica).
- "palette": 3 colores hex #RRGGBB [fondoOscuro, acentoMarca, textoClaro].
- "adImagePrompt": descripción visual en español lista para generar la ilustración de fondo del anuncio (sin texto incrustado).
- "videoScenes": exactamente 4 escenas cortas de 3 a 5 segundos con "label", "headline" (máx 48 caracteres), "subline" (máx 85 caracteres), "bgHex" (#RRGGBB), "accentHex" (#RRGGBB) y "durationSec" (entero 3..5).`,
          config: {
            systemInstruction:
              'Eres el director creativo comercial de Studios Star Empresas. Generas estrategias de campaña publicitaria, piezas gráficas y guiones de video comercial listos para producir.',
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                campaignName: { type: Type.STRING },
                tagline: { type: Type.STRING },
                hook: { type: Type.STRING },
                headline: { type: Type.STRING },
                bodyCopy: { type: Type.STRING },
                ctaText: { type: Type.STRING },
                adImageOfferBadge: { type: Type.STRING },
                adImagePrompt: { type: Type.STRING },
                hashtags: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                palette: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                videoScenes: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      label: { type: Type.STRING },
                      headline: { type: Type.STRING },
                      subline: { type: Type.STRING },
                      bgHex: { type: Type.STRING },
                      accentHex: { type: Type.STRING },
                      durationSec: { type: Type.INTEGER },
                    },
                    required: ['label', 'headline', 'subline', 'bgHex', 'accentHex', 'durationSec'],
                  },
                },
              },
              required: [
                'campaignName',
                'tagline',
                'hook',
                'headline',
                'bodyCopy',
                'ctaText',
                'adImageOfferBadge',
                'adImagePrompt',
                'hashtags',
                'palette',
                'videoScenes',
              ],
            },
          },
        },
        depth
      );

      const parsed = parseJsonResponseSafely<{
        campaignName?: string;
        tagline?: string;
        hook?: string;
        headline?: string;
        bodyCopy?: string;
        ctaText?: string;
        adImageOfferBadge?: string;
        adImagePrompt?: string;
        hashtags?: string[];
        palette?: string[];
        videoScenes?: Array<{
          label?: string;
          headline?: string;
          subline?: string;
          bgHex?: string;
          accentHex?: string;
          durationSec?: number;
        }>;
      }>(response.text);

      const safeHex = (val: unknown, fallback: string): string =>
        typeof val === 'string' && /^#[0-9a-fA-F]{6}$/.test(val.trim()) ? val.trim() : fallback;

      const rawPalette = Array.isArray(parsed.palette) ? parsed.palette : [];
      const palette = [
        safeHex(rawPalette[0], '#0F172A'),
        safeHex(rawPalette[1], '#1E40AF'),
        safeHex(rawPalette[2], '#F8FAFC'),
      ];

      const rawScenes = Array.isArray(parsed.videoScenes) ? parsed.videoScenes.slice(0, 4) : [];
      const videoScenes =
        rawScenes.length > 0
          ? rawScenes.map((s, idx) => ({
              label: typeof s.label === 'string' && s.label.trim() ? s.label.trim().slice(0, 32) : `Escena ${idx + 1}`,
              headline: typeof s.headline === 'string' && s.headline.trim() ? s.headline.trim().slice(0, 65) : brandName,
              subline: typeof s.subline === 'string' && s.subline.trim() ? s.subline.trim().slice(0, 120) : productOrOffer.slice(0, 100),
              bgHex: safeHex(s.bgHex, palette[0]),
              accentHex: safeHex(s.accentHex, palette[1]),
              durationSec:
                typeof s.durationSec === 'number' && Number.isFinite(s.durationSec)
                  ? Math.max(2, Math.min(6, Math.round(s.durationSec)))
                  : 4,
            }))
          : [
              {
                label: 'Gancho',
                headline: (parsed.hook || brandName).slice(0, 65),
                subline: productOrOffer.slice(0, 110),
                bgHex: palette[0],
                accentHex: palette[1],
                durationSec: 4,
              },
              {
                label: 'Oferta',
                headline: (parsed.headline || productOrOffer).slice(0, 65),
                subline: (parsed.tagline || objective).slice(0, 110),
                bgHex: palette[0],
                accentHex: palette[1],
                durationSec: 4,
              },
              {
                label: 'Cierre CTA',
                headline: (parsed.ctaText || 'Contáctanos hoy').slice(0, 65),
                subline: `${brandName} · ${sector}`.slice(0, 110),
                bgHex: palette[0],
                accentHex: palette[1],
                durationSec: 4,
              },
            ];

      res.json({
        campaign: {
          campaignName: (parsed.campaignName || `Campaña ${brandName}`).slice(0, 90),
          tagline: (parsed.tagline || `${brandName} · ${objective}`).slice(0, 120),
          hook: (parsed.hook || `Descubre lo nuevo de ${brandName}`).slice(0, 140),
          headline: (parsed.headline || productOrOffer).slice(0, 110),
          bodyCopy: (parsed.bodyCopy || `${brandName} presenta ${productOrOffer}.`).slice(0, 700),
          ctaText: (parsed.ctaText || 'Solicitar información').slice(0, 50),
          adImageOfferBadge: (parsed.adImageOfferBadge || 'EDICIÓN COMERCIAL').slice(0, 32),
          adImagePrompt: (
            parsed.adImagePrompt ||
            `Escena publicitaria moderna y elegante para ${brandName}, sector ${sector}, iluminación de estudio comercial`
          ).slice(0, 500),
          hashtags: Array.isArray(parsed.hashtags)
            ? parsed.hashtags
                .filter((h): h is string => typeof h === 'string' && h.trim().length > 1)
                .slice(0, 6)
            : ['#CampañaComercial', `#${brandName.replace(/\s+/g, '')}`],
          palette,
          videoScenes,
        },
      });
    } catch (err) {
      const { statusCode, rawMessage } = extractUpstreamErrorInfo(err);
      const lower = rawMessage.toLowerCase();

      if (
        rawMessage === 'GEMINI_API_KEY_MISSING' ||
        lower.includes('api_key_invalid') ||
        lower.includes('permission_denied') ||
        statusCode === 401 ||
        statusCode === 403
      ) {
        res.status(503).json({
          error:
            'Configura o revisa tu clave GEMINI_API_KEY en Settings > Secrets para activar el Diseñador de Campañas IA.',
        });
        return;
      }

      if (statusCode === 429 || lower.includes('resource_exhausted')) {
        res.status(429).json({
          error: 'La IA está saturada temporalmente. Espera unos segundos e inténtalo de nuevo.',
        });
        return;
      }

      res.status(502).json({
        error: 'No se pudo diseñar la campaña publicitaria en este momento. Inténtalo de nuevo.',
      });
    }
  });

  app.post('/api/enterprise/request-subscription', async (req: Request, res: Response) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401).json({ error: 'Debes iniciar sesión para registrar una solicitud empresarial.' });
      return;
    }
    const idToken = authHeader.slice('Bearer '.length).trim();
    if (!idToken) {
      res.status(401).json({ error: 'Token de sesión inválido.' });
      return;
    }

    let uid = '';
    let fallbackEmail = '';
    try {
      const decoded = await getAuth(adminApp).verifyIdToken(idToken);
      if (!decoded.email_verified) {
        res.status(403).json({ error: 'Verifica tu correo electrónico para enviar la solicitud.' });
        return;
      }
      uid = decoded.uid;
      fallbackEmail = String(decoded.email || '');
    } catch {
      res.status(401).json({ error: 'Tu sesión expiró o no es válida.' });
      return;
    }

    const body = (req.body ?? {}) as {
      companyName?: unknown;
      contactEmail?: unknown;
      phone?: unknown;
      sector?: unknown;
      teamSize?: unknown;
      monthlyGoal?: unknown;
      notes?: unknown;
    };

    const companyName = typeof body.companyName === 'string' ? body.companyName.trim().slice(0, 100) : '';
    const contactEmail =
      typeof body.contactEmail === 'string' && body.contactEmail.trim()
        ? body.contactEmail.trim().slice(0, 150)
        : fallbackEmail;
    const phone = typeof body.phone === 'string' ? body.phone.trim().slice(0, 30) : '';
    const sector = typeof body.sector === 'string' ? body.sector.trim().slice(0, 80) : 'Comercio';
    const teamSize = typeof body.teamSize === 'string' ? body.teamSize.trim().slice(0, 40) : '2-10 personas';
    const monthlyGoal = typeof body.monthlyGoal === 'string' ? body.monthlyGoal.trim().slice(0, 100) : 'Campañas e imágenes/videos';
    const notes = typeof body.notes === 'string' ? body.notes.trim().slice(0, 500) : '';

    if (companyName.length < 2) {
      res.status(400).json({ error: 'Ingresa el nombre de tu empresa o marca.' });
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail)) {
      res.status(400).json({ error: 'Ingresa un correo de contacto empresarial válido.' });
      return;
    }

    const inquiry: EnterpriseSubscriptionInquiry = {
      id: `ent_${crypto.randomBytes(5).toString('hex')}`,
      uid,
      companyName,
      contactEmail,
      phone,
      sector,
      teamSize,
      monthlyGoal,
      notes,
      planName: 'Plan Empresas',
      priceStatus: '$50.000 COP / mes',
      status: 'requested',
      createdAt: new Date().toISOString(),
    };

    botState.enterpriseInquiries = [inquiry, ...botState.enterpriseInquiries].slice(0, 100);
    persistBotState();

    appendBotLog({
      category: 'plan_request',
      decision: 'reconciled',
      actor: 'bot_autopilot',
      targetId: inquiry.id,
      summary: `Solicitud Plan Empresas ($50.000/mes): ${companyName} · ${contactEmail}`,
    });

    if (hasDiscordDeliveryCredentials()) {
      void sendDiscordWebhookNotification({
        title: `Nueva solicitud Plan Empresas ($50.000/mes) · ${companyName}`,
        description: `Una empresa solicitó activación comercial del Plan Empresas ($50.000 COP / mes).\n• **Sector:** ${sector}\n• **Equipo:** ${teamSize}\n• **Objetivo:** ${monthlyGoal}\n• **Contacto:** ${contactEmail}${phone ? ` · ${phone}` : ''}`,
        kind: 'anuncio',
        includeInviteLink: false,
        mentionEveryone: false,
        force: true,
      }).catch(() => {});
    }

    res.json({
      inquiry,
      message:
        'Solicitud registrada para Suscripción Empresas ($50.000 COP / mes). También puedes pagar directo por Nequi 301 621 7435 en Planes.',
    });
  });

  // ============================================================================
  // Notificaciones Enviables (v5.5) + Centro de Avisos Global & Personal
  // ============================================================================

  app.get('/api/notifications', (_req: Request, res: Response) => {
    res.json({
      version: '5.5.0',
      notifications: botState.appNotifications.slice(0, 40),
    });
  });

  app.post('/api/notifications/send', async (req: Request, res: Response) => {
    const body = (req.body ?? {}) as {
      title?: unknown;
      message?: unknown;
      category?: unknown;
      targetSection?: unknown;
      scope?: unknown;
      alsoSendDiscord?: unknown;
      mentionEveryone?: unknown;
    };

    const title = typeof body.title === 'string' ? body.title.trim().slice(0, 120) : '';
    const message = typeof body.message === 'string' ? body.message.trim().slice(0, 500) : '';
    if (title.length < 2 || message.length < 3) {
      res.status(400).json({ error: 'Escribe un título y un mensaje para enviar la notificación.' });
      return;
    }

    const category: ServerAppNotification['category'] =
      body.category === 'anuncio' ||
      body.category === 'mantenimiento' ||
      body.category === 'promocion' ||
      body.category === 'recordatorio'
        ? body.category
        : 'novedades';

    const allowedTargets = new Set<ServerAppNotification['targetSection']>([
      'inicio',
      'redactar',
      'imagen',
      'video',
      'animacion',
      'camara',
      'plantillas',
      'empresas',
    ]);
    const rawTarget = typeof body.targetSection === 'string' ? body.targetSection : 'inicio';
    const targetSection: ServerAppNotification['targetSection'] = allowedTargets.has(
      rawTarget as ServerAppNotification['targetSection']
    )
      ? (rawTarget as ServerAppNotification['targetSection'])
      : 'inicio';

    const requestedScope = body.scope === 'global' ? 'global' : 'personal';

    if (requestedScope === 'global') {
      const admin = await verifyAdminBearer(req);
      if (!admin) {
        res.status(403).json({ error: 'Solo los administradores pueden enviar notificaciones globales a todos los usuarios.' });
        return;
      }

      const item: ServerAppNotification = {
        id: `notif_${crypto.randomBytes(5).toString('hex')}`,
        title,
        message,
        category,
        targetSection,
        senderLabel: 'Administración Studios Star',
        createdBy: admin.email || PRIMARY_ADMIN_EMAIL,
        createdAt: new Date().toISOString(),
        alsoSentDiscord: Boolean(body.alsoSendDiscord),
      };

      botState.appNotifications = [item, ...botState.appNotifications].slice(0, 60);
      persistBotState();

      let discordResult: { ok: boolean; error?: string } | null = null;
      if (body.alsoSendDiscord) {
        const discordKind: DiscordAnnouncementKind =
          category === 'mantenimiento' ? 'mantenimiento' : category === 'novedades' ? 'novedades' : 'anuncio';
        discordResult = await sendDiscordWebhookNotification({
          title,
          description: message,
          kind: discordKind,
          includeInviteLink: true,
          mentionEveryone: Boolean(body.mentionEveryone),
          force: true,
        });
      }

      appendBotLog({
        category: 'app_notification',
        decision: 'replied',
        actor: 'admin',
        targetId: item.id,
        summary: `Notificación global enviada: "${title.slice(0, 60)}"${body.alsoSendDiscord ? ' (+ Discord)' : ''}.`,
      });

      res.json({
        sent: true,
        scope: 'global',
        notification: item,
        discordSent: Boolean(discordResult?.ok),
        discordError: discordResult && !discordResult.ok ? discordResult.error || null : null,
      });
      return;
    }

    // Personal/user notification dispatch (verified user or guest reminder preview)
    const authHeader = req.headers.authorization;
    let senderName = 'Tu Estudio';
    let createdBy = 'usuario_local';
    if (authHeader && authHeader.startsWith('Bearer ')) {
      try {
        const decoded = await getAuth(adminApp).verifyIdToken(authHeader.slice('Bearer '.length).trim());
        senderName = String(decoded.name || decoded.email?.split('@')[0] || 'Tu Estudio').slice(0, 60);
        createdBy = String(decoded.email || decoded.uid).slice(0, 140);
      } catch {
        // Allow local preview dispatch when token is absent/expired
      }
    }

    const personalNotification: ServerAppNotification = {
      id: `pnotif_${crypto.randomBytes(5).toString('hex')}`,
      title,
      message,
      category,
      targetSection,
      senderLabel: senderName,
      createdBy,
      createdAt: new Date().toISOString(),
      alsoSentDiscord: false,
    };

    res.json({
      sent: true,
      scope: 'personal',
      notification: personalNotification,
      discordSent: false,
    });
  });

  app.delete('/api/notifications/:id', async (req: Request, res: Response) => {
    const admin = await verifyAdminBearer(req);
    if (!admin) {
      res.status(403).json({ error: 'Acceso solo para administradores.' });
      return;
    }
    const targetId = String(req.params.id || '').trim();
    if (!/^[a-zA-Z0-9_-]{4,50}$/.test(targetId)) {
      res.status(400).json({ error: 'Identificador de notificación inválido.' });
      return;
    }
    const before = botState.appNotifications.length;
    botState.appNotifications = botState.appNotifications.filter((n) => n.id !== targetId);
    if (botState.appNotifications.length === before) {
      res.status(404).json({ error: 'Notificación no encontrada.' });
      return;
    }
    persistBotState();
    res.json({ deleted: true });
  });

  const resolveStaticAssetPath = (relativeParts: string[]): string | null => {
    const candidates = [
      path.resolve(__dirname, 'public', ...relativeParts),
      path.resolve(__dirname, 'dist', ...relativeParts),
    ];
    for (const candidate of candidates) {
      if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
        return candidate;
      }
    }
    return null;
  };

  app.get('/.well-known/assetlinks.json', (_req: Request, res: Response) => {
    const assetLinksFile = resolveStaticAssetPath(['.well-known', 'assetlinks.json']);
    if (!assetLinksFile) {
      res.status(404).json({ error: 'Digital Asset Links file not configured yet.' });
      return;
    }
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=300');
    res.sendFile(assetLinksFile);
  });

  app.get('/api/payments/pse/status', (_req: Request, res: Response) => {
    const configured = Boolean(getWompiPublicKey() && getWompiPrivateKey());
    res.json({
      configured,
      eventsConfigured: Boolean(getWompiEventsSecret()),
      currency: 'COP',
      gateway: 'PSE Colombia',
      plans: {
        pro: { priceAmount: PLAN_LIMITS_SERVER.pro.priceAmount, currency: 'COP' },
        elite: { priceAmount: PLAN_LIMITS_SERVER.elite.priceAmount, currency: 'COP' },
      },
    });
  });

  app.get('/api/payments/pse/banks', async (_req: Request, res: Response) => {
    const publicKey = getWompiPublicKey();
    const privateKey = getWompiPrivateKey();
    if (!publicKey || !privateKey) {
      res.json({
        configured: false,
        banks: FALLBACK_PSE_BANKS,
        acceptancePermalink: null,
      });
      return;
    }

    try {
      const base = getWompiApiBase();
      const [banksResp, merchantResp] = await Promise.all([
        fetch(`${base}/pse/financial_institutions`, {
          headers: { Authorization: `Bearer ${publicKey}` },
        }),
        fetch(`${base}/merchants/${encodeURIComponent(publicKey)}`),
      ]);

      let banks = FALLBACK_PSE_BANKS;
      if (banksResp.ok) {
        const bJson = (await banksResp.json()) as {
          data?: Array<{ financial_institution_code?: string; financial_institution_name?: string }>;
        };
        if (Array.isArray(bJson.data) && bJson.data.length > 0) {
          banks = bJson.data
            .filter(
              (b): b is { financial_institution_code: string; financial_institution_name: string } =>
                Boolean(b.financial_institution_code && b.financial_institution_name)
            )
            .map((b) => ({
              financial_institution_code: String(b.financial_institution_code),
              financial_institution_name: String(b.financial_institution_name),
            }));
        }
      }

      let acceptancePermalink: string | null = null;
      if (merchantResp.ok) {
        const mJson = (await merchantResp.json()) as {
          data?: { presigned_acceptance?: { permalink?: string } };
        };
        const rawLink = mJson.data?.presigned_acceptance?.permalink;
        if (rawLink && isSafeExternalHttpsUrl(rawLink)) {
          acceptancePermalink = rawLink;
        }
      }

      res.json({
        configured: true,
        banks,
        acceptancePermalink,
      });
    } catch {
      res.json({
        configured: true,
        banks: FALLBACK_PSE_BANKS,
        acceptancePermalink: null,
      });
    }
  });

  app.get('/api/payments/pse/entitlement', async (req: Request, res: Response) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401).json({ error: 'Debes iniciar sesión.' });
      return;
    }
    const idToken = authHeader.slice('Bearer '.length).trim();
    try {
      const decoded = await getAuth(adminApp).verifyIdToken(idToken);
      if (!decoded.email_verified) {
        res.status(403).json({ error: 'Verifica tu correo electrónico.' });
        return;
      }

      let sub = getValidPseSubscription(decoded.uid);
      const privateKey = getWompiPrivateKey();
      const pending = latestPseTxByUid.get(decoded.uid);
      if (!sub && privateKey && pending) {
        const tx = pending.transactionId
          ? await fetchWompiTransactionById(pending.transactionId, privateKey)
          : await fetchWompiTransactionByReference(pending.reference, privateKey);
        sub = evaluateWompiPseTransaction(tx, decoded.uid);
      }

      const botSub = getValidBotSubscription(decoded.uid);
      const effectivePlanId = resolveEffectiveServerPlanId(decoded.uid, 'basico');

      res.json({
        activePlanId: effectivePlanId,
        subscription:
          sub && (!botSub || getPlanRank(sub.planId) >= getPlanRank(botSub.planId))
            ? sub
            : botSub
            ? {
                planId: botSub.planId,
                transactionId: botSub.paymentId,
                reference: botSub.referenceCode,
                approvedAt: botSub.approvedAt,
                expiresAt: botSub.expiresAt,
                bankName: 'Nequi · Bot Autopilot',
                amount: botSub.amountCop,
              }
            : null,
      });
    } catch {
      res.status(401).json({ error: 'Sesión inválida.' });
    }
  });

  app.post('/api/payments/pse/create-transaction', async (req: Request, res: Response) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401).json({ error: 'Debes iniciar sesión para pagar con PSE.' });
      return;
    }
    const idToken = authHeader.slice('Bearer '.length).trim();
    let decoded;
    try {
      decoded = await getAuth(adminApp).verifyIdToken(idToken);
      if (!decoded.email_verified) {
        res.status(403).json({ error: 'Verifica tu correo electrónico antes de adquirir un plan.' });
        return;
      }
    } catch {
      res.status(401).json({ error: 'Tu sesión expiró o no es válida. Vuelve a iniciar sesión.' });
      return;
    }

    const publicKey = getWompiPublicKey();
    const privateKey = getWompiPrivateKey();
    if (!publicKey || !privateKey) {
      res.status(503).json({
        error:
          'PSE aún no está configurado en el servidor. Configura WOMPI_PUBLIC_KEY y WOMPI_PRIVATE_KEY en Settings > Secrets.',
      });
      return;
    }

    const body = (req.body ?? {}) as {
      planId?: unknown;
      userType?: unknown;
      legalIdType?: unknown;
      legalId?: unknown;
      financialInstitutionCode?: unknown;
      bankName?: unknown;
      fullName?: unknown;
    };

    if (body.planId !== 'pro' && body.planId !== 'elite') {
      res.status(400).json({ error: 'Selecciona Star Pro o Star Elite para pagar por PSE.' });
      return;
    }

    const planId: 'pro' | 'elite' = body.planId;
    const planCfg = PLAN_LIMITS_SERVER[planId];
    const userType = body.userType === 1 || body.userType === '1' ? 1 : 0;
    const rawIdType = String(body.legalIdType || 'CC').toUpperCase();
    const legalIdType = ['CC', 'CE', 'NIT', 'TI', 'PP'].includes(rawIdType) ? rawIdType : 'CC';
    const legalId = String(body.legalId || '').replace(/[^0-9A-Za-z]/g, '').slice(0, 20);
    const bankCode = String(body.financialInstitutionCode || '').replace(/[^0-9A-Za-z_-]/g, '').slice(0, 24);
    const bankName = String(body.bankName || 'Banco PSE').trim().slice(0, 80);
    const fullName = String(body.fullName || decoded.name || 'Usuario Studios Star').trim().slice(0, 90);

    if (!legalId || legalId.length < 4) {
      res.status(400).json({ error: 'Ingresa un número de documento válido para el pago PSE.' });
      return;
    }
    if (!bankCode) {
      res.status(400).json({ error: 'Selecciona tu banco o billetera para continuar con PSE.' });
      return;
    }

    const apiBase = getWompiApiBase();
    const appBaseUrl = resolveAppBaseUrl(req);
    const reference = `PSE|${decoded.uid}|${planId}|${Date.now()}`;
    const amountInCents = planCfg.priceAmount * 100;

    try {
      const merchantResp = await fetch(`${apiBase}/merchants/${encodeURIComponent(publicKey)}`);
      if (!merchantResp.ok) {
        res.status(502).json({ error: 'No se pudo obtener el token de aceptación PSE.' });
        return;
      }
      const merchantData = (await merchantResp.json()) as {
        data?: { presigned_acceptance?: { acceptance_token?: string } };
      };
      const acceptanceToken = merchantData.data?.presigned_acceptance?.acceptance_token;
      if (!acceptanceToken) {
        res.status(502).json({ error: 'La pasarela PSE no devolvió token de aceptación.' });
        return;
      }

      const integritySecret = getWompiIntegritySecret();
      const signature = integritySecret
        ? crypto
            .createHash('sha256')
            .update(`${reference}${amountInCents}COP${integritySecret}`)
            .digest('hex')
        : undefined;

      const txPayload: Record<string, unknown> = {
        acceptance_token: acceptanceToken,
        amount_in_cents: amountInCents,
        currency: 'COP',
        customer_email: decoded.email || 'cliente@studiosstar.app',
        customer_data: {
          full_name: fullName,
          legal_id: legalId,
          legal_id_type: legalIdType,
        },
        reference,
        redirect_url: `${appBaseUrl}/?pse_status=return&plan=${planId}`,
        payment_method: {
          type: 'PSE',
          user_type: userType,
          user_legal_id_type: legalIdType,
          user_legal_id: legalId,
          financial_institution_code: bankCode,
          payment_description: `Studios Star Plan ${planCfg.label} (1 mes)`,
        },
        ...(signature ? { signature } : {}),
      };

      const txResp = await fetch(`${apiBase}/transactions`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${publicKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(txPayload),
      });

      const txResult = (await txResp.json()) as {
        data?: WompiTransactionApiData;
        error?: { reason?: string; messages?: Record<string, string[]> };
      };

      if (!txResp.ok || !txResult.data?.id) {
        res.status(502).json({
          error:
            txResult.error?.reason ||
            'No se pudo iniciar la transacción PSE. Verifica los datos ingresados.',
        });
        return;
      }

      let txData = txResult.data;
      const pendingRecord: PendingPseTxRecord = {
        uid: decoded.uid,
        planId,
        transactionId: String(txData.id),
        reference,
        bankName,
        createdAtMs: Date.now(),
      };
      latestPseTxByUid.set(decoded.uid, pendingRecord);
      pseTxOwnerByRef.set(reference, pendingRecord);

      let bankUrl = txData.payment_method?.extra?.async_payment_url || '';
      for (let attempt = 0; attempt < 4 && !bankUrl; attempt++) {
        await waitMs(650);
        const refreshed = await fetchWompiTransactionById(String(txData.id), privateKey);
        if (refreshed) {
          txData = refreshed;
          bankUrl = refreshed.payment_method?.extra?.async_payment_url || '';
        }
      }

      if (bankUrl && !isSafeExternalHttpsUrl(bankUrl)) {
        res.status(502).json({ error: 'La URL bancaria devuelta por PSE no es segura.' });
        return;
      }

      res.json({
        transactionId: String(txData.id),
        reference,
        status: String(txData.status || 'PENDING'),
        bankUrl: bankUrl || null,
        bankName,
        planId,
        amount: planCfg.priceAmount,
        currency: 'COP',
      });
    } catch {
      res.status(502).json({
        error: 'No se pudo conectar con la pasarela PSE en este instante. Inténtalo nuevamente.',
      });
    }
  });

  app.post('/api/payments/nequi/create-transaction', async (req: Request, res: Response) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401).json({ error: 'Debes iniciar sesión para pagar con Nequi.' });
      return;
    }
    const idToken = authHeader.slice('Bearer '.length).trim();
    let decoded;
    try {
      decoded = await getAuth(adminApp).verifyIdToken(idToken);
      if (!decoded.email_verified) {
        res.status(403).json({ error: 'Verifica tu correo electrónico antes de adquirir un plan.' });
        return;
      }
    } catch {
      res.status(401).json({ error: 'Tu sesión expiró o no es válida. Vuelve a iniciar sesión.' });
      return;
    }

    const publicKey = getWompiPublicKey();
    const privateKey = getWompiPrivateKey();
    if (!publicKey || !privateKey) {
      res.status(503).json({
        error:
          'Los pagos con Nequi aún no están activados en el servidor (configura WOMPI_PUBLIC_KEY y WOMPI_PRIVATE_KEY).',
      });
      return;
    }

    const body = (req.body ?? {}) as { planId?: unknown; phoneNumber?: unknown };
    if (body.planId !== 'pro' && body.planId !== 'elite') {
      res.status(400).json({ error: 'Selecciona Star Pro o Star Elite para pagar por Nequi.' });
      return;
    }

    const cleanPhone = String(body.phoneNumber || '')
      .replace(/^\+?57/, '')
      .replace(/\D/g, '')
      .slice(0, 10);
    if (!/^3\d{9}$/.test(cleanPhone)) {
      res.status(400).json({ error: 'Ingresa un número Nequi válido de 10 dígitos (ej. 3001234567).' });
      return;
    }

    const planId: 'pro' | 'elite' = body.planId;
    const planCfg = PLAN_LIMITS_SERVER[planId];
    const apiBase = getWompiApiBase();
    const reference = `NEQUI|${decoded.uid}|${planId}|${Date.now()}`;
    const amountInCents = planCfg.priceAmount * 100;

    try {
      const merchantResp = await fetch(`${apiBase}/merchants/${encodeURIComponent(publicKey)}`);
      if (!merchantResp.ok) {
        res.status(502).json({ error: 'No se pudo obtener la autorización para el cobro Nequi.' });
        return;
      }
      const merchantData = (await merchantResp.json()) as {
        data?: { presigned_acceptance?: { acceptance_token?: string } };
      };
      const acceptanceToken = merchantData.data?.presigned_acceptance?.acceptance_token;
      if (!acceptanceToken) {
        res.status(502).json({ error: 'No se recibió token de autorización para Nequi.' });
        return;
      }

      const integritySecret = getWompiIntegritySecret();
      const signature = integritySecret
        ? crypto
            .createHash('sha256')
            .update(`${reference}${amountInCents}COP${integritySecret}`)
            .digest('hex')
        : undefined;

      const txPayload: Record<string, unknown> = {
        acceptance_token: acceptanceToken,
        amount_in_cents: amountInCents,
        currency: 'COP',
        customer_email: decoded.email || 'cliente@studiosstar.app',
        reference,
        payment_method: {
          type: 'NEQUI',
          phone_number: cleanPhone,
        },
        ...(signature ? { signature } : {}),
      };

      const txResp = await fetch(`${apiBase}/transactions`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${publicKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(txPayload),
      });

      const txResult = (await txResp.json()) as {
        data?: WompiTransactionApiData;
        error?: { reason?: string };
      };

      if (!txResp.ok || !txResult.data?.id) {
        res.status(502).json({
          error:
            txResult.error?.reason ||
            'No se pudo enviar la solicitud a tu app Nequi. Verifica tu número.',
        });
        return;
      }

      const txData = txResult.data;
      const pendingRecord: PendingPseTxRecord = {
        uid: decoded.uid,
        planId,
        transactionId: String(txData.id),
        reference,
        bankName: 'Nequi',
        createdAtMs: Date.now(),
      };
      latestPseTxByUid.set(decoded.uid, pendingRecord);
      pseTxOwnerByRef.set(reference, pendingRecord);

      res.json({
        transactionId: String(txData.id),
        reference,
        status: String(txData.status || 'PENDING'),
        bankName: 'Nequi',
        planId,
        amount: planCfg.priceAmount,
        currency: 'COP',
        phoneNumber: cleanPhone,
      });
    } catch {
      res.status(502).json({
        error: 'No se pudo conectar con Nequi en este momento. Inténtalo de nuevo.',
      });
    }
  });

  app.post('/api/payments/pse/verify', async (req: Request, res: Response) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401).json({ error: 'Debes iniciar sesión.' });
      return;
    }
    const idToken = authHeader.slice('Bearer '.length).trim();
    let decoded;
    try {
      decoded = await getAuth(adminApp).verifyIdToken(idToken);
      if (!decoded.email_verified) {
        res.status(403).json({ error: 'Verifica tu correo electrónico.' });
        return;
      }
    } catch {
      res.status(401).json({ error: 'Sesión inválida.' });
      return;
    }

    const privateKey = getWompiPrivateKey();
    if (!privateKey) {
      res.status(503).json({
        error: 'PSE aún no está configurado en el servidor.',
      });
      return;
    }

    const rawTxId = (req.body as { transactionId?: unknown } | undefined)?.transactionId;
    const cleanTxId = typeof rawTxId === 'string' ? rawTxId.trim() : '';
    const pending = latestPseTxByUid.get(decoded.uid);
    const targetTxId = cleanTxId || pending?.transactionId || '';

    try {
      let tx: WompiTransactionApiData | null = null;
      if (targetTxId) {
        tx = await fetchWompiTransactionById(targetTxId, privateKey);
      } else if (pending?.reference) {
        tx = await fetchWompiTransactionByReference(pending.reference, privateKey);
      }

      const verifiedSub = evaluateWompiPseTransaction(tx, decoded.uid);
      if (verifiedSub) {
        res.json({
          verified: true,
          status: 'APPROVED',
          activePlanId: verifiedSub.planId,
          subscription: verifiedSub,
          message: `¡Pago PSE aprobado! Tu plan ${PLAN_LIMITS_SERVER[verifiedSub.planId].label} ya está activo.`,
        });
        return;
      }

      const status = String(tx?.status || 'NOT_FOUND').toUpperCase();
      res.json({
        verified: false,
        status,
        activePlanId: 'basico',
        subscription: null,
        message:
          status === 'PENDING'
            ? 'Tu pago PSE sigue pendiente de confirmación bancaria. Pulsa «Ya pagué · Verificar PSE» en unos segundos.'
            : status === 'DECLINED' || status === 'VOIDED' || status === 'ERROR'
            ? 'El pago PSE fue rechazado o cancelado por el banco.'
            : 'Aún no detectamos un pago PSE aprobado para tu cuenta.',
      });
    } catch {
      res.status(502).json({
        error: 'No se pudo consultar el estado de tu pago PSE.',
      });
    }
  });

  app.post('/api/payments/pse/webhook', async (req: Request, res: Response) => {
    const privateKey = getWompiPrivateKey();
    if (!privateKey) {
      res.status(200).json({ received: true, configured: false });
      return;
    }

    const eventsSecret = getWompiEventsSecret();
    const headerChecksum =
      typeof req.headers['x-event-checksum'] === 'string' ? req.headers['x-event-checksum'] : '';
    if (eventsSecret && !verifyWompiWebhookChecksum(req.body, eventsSecret, headerChecksum)) {
      res.status(401).json({ error: 'Firma de webhook PSE inválida.' });
      return;
    }

    const txId = String(
      (req.body as { data?: { transaction?: { id?: unknown } } } | undefined)?.data?.transaction
        ?.id ?? ''
    ).trim();
    if (!/^[a-zA-Z0-9_-]{6,80}$/.test(txId)) {
      res.status(200).json({ received: true, ignored: true });
      return;
    }

    try {
      const tx = await fetchWompiTransactionById(txId, privateKey);
      const sub = evaluateWompiPseTransaction(tx);
      res.status(200).json({
        received: true,
        verified: Boolean(sub),
      });
    } catch {
      res.status(200).json({ received: true, verified: false });
    }
  });

  // ============================================================================
  // WhatsApp Cloud API Webhook + In-App Consultation Bot + Autopilot Engine v3.7
  // ============================================================================

  app.get('/api/bot/discord-status', (_req: Request, res: Response) => {
    const discordPublicKeyConfigured = Boolean(
      /^[0-9a-fA-F]{64}$/.test((process.env.DISCORD_PUBLIC_KEY || '').trim())
    );
    const discordAppIdConfigured = Boolean(
      /^\d{5,30}$/.test((process.env.DISCORD_APPLICATION_ID || '').trim())
    );
    const discordBotTokenConfigured = Boolean((process.env.DISCORD_BOT_TOKEN || '').trim());
    const discordWebhookConfigured = Boolean(
      parseValidatedDiscordWebhookUrl(process.env.DISCORD_WEBHOOK_URL || '')
    );
    const discordChannelIdConfigured = Boolean(getValidatedDiscordChannelId());
    const upcomingAnnouncementsCount = botState.scheduledDiscordAnnouncements.filter(
      (a) => a.status === 'scheduled'
    ).length;

    res.json({
      version: '5.5.0',
      discordInviteUrl: OFFICIAL_DISCORD_INVITE_URL_SERVER,
      discordPublicKeyConfigured,
      discordAppIdConfigured,
      discordBotTokenConfigured,
      discordWebhookConfigured,
      discordChannelIdConfigured,
      autopilotEnabled: botState.config.autopilotEnabled,
      autoApproveNequi: botState.config.autoApproveNequi,
      autoModerateLetters: botState.config.autoModerateLetters,
      discordBotEnabled: botState.config.discordBotEnabled,
      awayMessage: botState.config.awayMessage,
      upcomingAnnouncementsCount,
    });
  });

  app.post('/api/bot/ask', async (req: Request, res: Response) => {
    const clientIp =
      (typeof req.headers['x-forwarded-for'] === 'string'
        ? req.headers['x-forwarded-for'].split(',')[0].trim()
        : req.ip) || 'local';
    const now = Date.now();
    const recent = (botAskRateLimitByIp.get(clientIp) ?? []).filter((t) => now - t < 60_000);
    if (recent.length >= 16) {
      res.status(429).json({
        error: 'Demasiadas consultas seguidas. Espera un momento o únete al canal oficial de Discord.',
      });
      return;
    }
    recent.push(now);
    botAskRateLimitByIp.set(clientIp, recent);

    const body = (req.body ?? {}) as {
      question?: unknown;
      userName?: unknown;
      history?: Array<{ role?: string; text?: string }>;
    };
    const question = typeof body.question === 'string' ? body.question.trim().slice(0, 700) : '';
    if (!question) {
      res.status(400).json({ error: 'Escribe tu consulta para el Bot de Discord y Soporte.' });
      return;
    }

    const fromLabel =
      typeof body.userName === 'string' && body.userName.trim()
        ? body.userName.trim().slice(0, 50)
        : 'Usuario en app';

    const history = Array.isArray(body.history)
      ? body.history
          .slice(-4)
          .filter(
            (item): item is { role: 'user' | 'assistant'; text: string } =>
              (item?.role === 'user' || item?.role === 'assistant') &&
              typeof item?.text === 'string' &&
              item.text.trim().length > 0
          )
      : [];

    const answer = await generateDiscordSupportReply(question, history);

    const record = appendDiscordActivity({
      source: 'discord_interaction',
      userLabel: fromLabel,
      command: `App · ${question.slice(0, 75)}`,
      reply: answer.slice(0, 900),
      status: 'replied',
    });

    appendBotLog({
      category: 'discord_command',
      decision: 'replied',
      actor: 'bot_discord',
      targetId: record.id,
      summary: `Consulta en app de ${fromLabel}: "${question.slice(0, 70)}"`,
    });

    res.json({
      answer,
      discordInviteUrl: OFFICIAL_DISCORD_INVITE_URL_SERVER,
      autopilotActive: botState.config.autopilotEnabled,
      awayNotice: botState.config.autopilotEnabled ? botState.config.awayMessage : null,
      timestamp: record.createdAt,
    });
  });

  app.get('/api/bot/entitlement', async (req: Request, res: Response) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401).json({ error: 'Debes iniciar sesión.' });
      return;
    }
    const idToken = authHeader.slice('Bearer '.length).trim();
    try {
      const decoded = await getAuth(adminApp).verifyIdToken(idToken);
      if (!decoded.email_verified) {
        res.status(403).json({ error: 'Verifica tu correo electrónico.' });
        return;
      }
      const pseSub = getValidPseSubscription(decoded.uid);
      const botSub = getValidBotSubscription(decoded.uid);
      const activePlanId = resolveEffectiveServerPlanId(decoded.uid, 'basico');

      res.json({
        activePlanId,
        source:
          botSub && (!pseSub || getPlanRank(botSub.planId) >= getPlanRank(pseSub.planId))
            ? 'bot_autopilot'
            : pseSub
            ? 'pse'
            : 'none',
        subscription:
          botSub && (!pseSub || getPlanRank(botSub.planId) >= getPlanRank(pseSub.planId))
            ? {
                planId: botSub.planId,
                transactionId: botSub.paymentId,
                reference: botSub.referenceCode,
                approvedAt: botSub.approvedAt,
                expiresAt: botSub.expiresAt,
                bankName: 'Nequi · Bot Autopilot',
                amount: botSub.amountCop,
              }
            : pseSub,
      });
    } catch {
      res.status(401).json({ error: 'Sesión inválida.' });
    }
  });

  app.post('/api/bot/evaluate-nequi', async (req: Request, res: Response) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401).json({ error: 'Debes iniciar sesión.' });
      return;
    }
    const idToken = authHeader.slice('Bearer '.length).trim();
    let decoded;
    try {
      decoded = await getAuth(adminApp).verifyIdToken(idToken);
      if (!decoded.email_verified) {
        res.status(403).json({ error: 'Verifica tu correo electrónico.' });
        return;
      }
    } catch {
      res.status(401).json({ error: 'Sesión inválida.' });
      return;
    }

    const body = (req.body ?? {}) as {
      paymentId?: unknown;
      planId?: unknown;
      senderPhone?: unknown;
      referenceCode?: unknown;
    };

    const paymentId = typeof body.paymentId === 'string' ? body.paymentId.trim().slice(0, 64) : '';
    const planId: PaidPlanTierId | null = isPaidServerPlanId(body.planId) ? body.planId : null;
    const senderPhone = String(body.senderPhone || '')
      .replace(/^\+?57/, '')
      .replace(/\D/g, '')
      .slice(0, 10);
    const referenceCode = typeof body.referenceCode === 'string' ? body.referenceCode.trim().slice(0, 60) : '';

    if (!paymentId || !planId || !/^3\d{9}$/.test(senderPhone) || referenceCode.length < 3) {
      res.status(400).json({ error: 'Datos de comprobante Nequi incompletos o inválidos.' });
      return;
    }

    const amountCop = PLAN_LIMITS_SERVER[planId].priceAmount;
    const normalizedRefKey = referenceCode.toLowerCase().replace(/\s+/g, '');
    const userName = String(decoded.name || decoded.email?.split('@')[0] || 'Usuario').slice(0, 100);
    const userEmail = String(decoded.email || '').slice(0, 160);

    if (!botState.config.autopilotEnabled || !botState.config.autoApproveNequi) {
      appendBotLog({
        category: 'nequi_payment',
        decision: 'flagged',
        actor: 'bot_autopilot',
        targetId: paymentId,
        summary: `Comprobante Nequi ${referenceCode} (${PLAN_LIMITS_SERVER[planId].label}) en espera manual (Autopilot apagado).`,
      });
      res.json({
        autoApproved: false,
        queuedForAdmin: true,
        activePlanId: resolveEffectiveServerPlanId(decoded.uid, 'basico'),
        message: 'Comprobante enviado al administrador para revisión manual.',
      });
      return;
    }

    if (amountCop > botState.config.maxAutoApproveCop) {
      appendBotLog({
        category: 'nequi_payment',
        decision: 'flagged',
        actor: 'bot_autopilot',
        targetId: paymentId,
        summary: `Comprobante ${referenceCode} supera tope Autopilot ($${botState.config.maxAutoApproveCop.toLocaleString('es-CO')}). En revisión manual.`,
      });
      res.json({
        autoApproved: false,
        queuedForAdmin: true,
        activePlanId: resolveEffectiveServerPlanId(decoded.uid, 'basico'),
        message: 'El comprobante supera el límite automático y quedó en cola para el administrador.',
      });
      return;
    }

    if (botState.usedNequiReferences.includes(normalizedRefKey)) {
      appendBotLog({
        category: 'nequi_payment',
        decision: 'flagged',
        actor: 'bot_autopilot',
        targetId: paymentId,
        summary: `Referencia duplicada bloqueada (${referenceCode}) para ${userEmail || decoded.uid}.`,
      });
      res.json({
        autoApproved: false,
        queuedForAdmin: true,
        activePlanId: resolveEffectiveServerPlanId(decoded.uid, 'basico'),
        message: 'Esta referencia ya fue registrada antes; quedó en revisión del administrador.',
      });
      return;
    }

    const aiCheck = await evaluateNequiProofWithAutopilot({
      planId,
      senderPhone,
      referenceCode,
    });

    if (!aiCheck.plausible) {
      appendBotLog({
        category: 'nequi_payment',
        decision: 'flagged',
        actor: 'bot_autopilot',
        targetId: paymentId,
        summary: `Comprobante ${referenceCode} retenido por filtro Autopilot: ${aiCheck.reason}`,
      });
      res.json({
        autoApproved: false,
        queuedForAdmin: true,
        activePlanId: resolveEffectiveServerPlanId(decoded.uid, 'basico'),
        message: aiCheck.reason,
      });
      return;
    }

    const nowMs = Date.now();
    const expiresMs = nowMs + PSE_SUBSCRIPTION_DURATION_MS;
    const subscription: BotApprovedSubscription = {
      uid: decoded.uid,
      planId,
      paymentId,
      referenceCode,
      senderPhone,
      userName,
      userEmail,
      amountCop,
      approvedAt: new Date(nowMs).toISOString(),
      expiresAt: new Date(expiresMs).toISOString(),
      reconciledInFirestore: false,
      actor: 'bot_autopilot',
    };

    botState.botApprovedSubscriptions[decoded.uid] = subscription;
    botState.usedNequiReferences = [normalizedRefKey, ...botState.usedNequiReferences].slice(0, 1000);
    persistBotState();

    appendBotLog({
      category: 'nequi_payment',
      decision: 'approved',
      actor: 'bot_autopilot',
      targetId: paymentId,
      summary: `Bot Autopilot aprobó Nequi ${referenceCode} (${senderPhone}) y activó ${PLAN_LIMITS_SERVER[planId].label} para ${userName}.`,
    });

    void sendDiscordWebhookNotification({
      title: 'Plan activado por Bot Autopilot (Nequi)',
      description: `${userName} activó **${PLAN_LIMITS_SERVER[planId].label}** (COP $${amountCop.toLocaleString('es-CO')}) · Ref: \`${referenceCode}\``,
      color: 0x16a34a,
    });

    res.json({
      autoApproved: true,
      queuedForAdmin: false,
      activePlanId: planId,
      subscription: {
        planId,
        transactionId: paymentId,
        reference: referenceCode,
        approvedAt: subscription.approvedAt,
        expiresAt: subscription.expiresAt,
        bankName: 'Nequi · Bot Autopilot',
        amount: amountCop,
      },
      message: `¡Bot Autopilot verificó tu comprobante (${referenceCode}) y activó ${PLAN_LIMITS_SERVER[planId].label} al instante!`,
    });
  });

  app.post('/api/bot/moderate-letter', async (req: Request, res: Response) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401).json({ error: 'Debes iniciar sesión.' });
      return;
    }
    const idToken = authHeader.slice('Bearer '.length).trim();
    let decoded;
    try {
      decoded = await getAuth(adminApp).verifyIdToken(idToken);
      if (!decoded.email_verified) {
        res.status(403).json({ error: 'Verifica tu correo electrónico.' });
        return;
      }
    } catch {
      res.status(401).json({ error: 'Sesión inválida.' });
      return;
    }

    if (!botState.config.autopilotEnabled || !botState.config.autoModerateLetters) {
      res.json({ approved: true, decision: 'skipped', note: 'Moderación automática en pausa.' });
      return;
    }

    const body = (req.body ?? {}) as { letterId?: unknown; title?: unknown; recipient?: unknown };
    const letterId = typeof body.letterId === 'string' ? body.letterId.trim().slice(0, 64) : 'carta';
    const title = typeof body.title === 'string' ? body.title.trim().slice(0, 120) : 'Carta interactiva';
    const recipient = typeof body.recipient === 'string' ? body.recipient.trim().slice(0, 80) : '';

    const combined = `${title} ${recipient}`.toLowerCase();
    const suspicious = /(<script|javascript:|phishing|casino\s+gratis|crypto\s+airdrop)/i.test(combined);
    const decision = suspicious ? 'flagged' : 'approved';

    appendBotLog({
      category: 'letter_moderation',
      decision,
      actor: 'bot_autopilot',
      targetId: letterId,
      summary: suspicious
        ? `Carta "${title}" marcada para revisión (${decoded.email || decoded.uid}).`
        : `Carta "${title}" aprobada automáticamente por Bot Autopilot.`,
    });

    res.json({
      approved: !suspicious,
      decision,
      note: suspicious
        ? 'Marcada para revisión del administrador.'
        : 'Aprobada automáticamente por el Bot Autopilot.',
    });
  });

  app.get('/api/bot/admin/state', async (req: Request, res: Response) => {
    const admin = await verifyAdminBearer(req);
    if (!admin) {
      res.status(403).json({ error: 'Solo administradores verificados pueden consultar el Bot.' });
      return;
    }

    const pendingReconciliation = Object.values(botState.botApprovedSubscriptions).filter(
      (s) => !s.reconciledInFirestore
    );

    res.json({
      config: botState.config,
      logs: botState.logs,
      discordActivity: botState.discordActivity,
      scheduledDiscordAnnouncements: botState.scheduledDiscordAnnouncements,
      enterpriseInquiries: botState.enterpriseInquiries,
      appNotifications: botState.appNotifications,
      pendingReconciliation,
      discordInviteUrl: OFFICIAL_DISCORD_INVITE_URL_SERVER,
      discordPublicKeyConfigured: Boolean(
        /^[0-9a-fA-F]{64}$/.test((process.env.DISCORD_PUBLIC_KEY || '').trim())
      ),
      discordAppIdConfigured: Boolean(
        /^\d{5,30}$/.test((process.env.DISCORD_APPLICATION_ID || '').trim())
      ),
      discordBotTokenConfigured: Boolean((process.env.DISCORD_BOT_TOKEN || '').trim()),
      discordWebhookConfigured: Boolean(
        parseValidatedDiscordWebhookUrl(process.env.DISCORD_WEBHOOK_URL || '')
      ),
      discordChannelIdConfigured: Boolean(getValidatedDiscordChannelId()),
    });
  });

  app.post('/api/bot/admin/config', async (req: Request, res: Response) => {
    const admin = await verifyAdminBearer(req);
    if (!admin) {
      res.status(403).json({ error: 'Acceso solo para administradores.' });
      return;
    }

    const body = (req.body ?? {}) as Partial<ServerBotConfig>;
    const nextConfig: ServerBotConfig = {
      autopilotEnabled:
        typeof body.autopilotEnabled === 'boolean'
          ? body.autopilotEnabled
          : botState.config.autopilotEnabled,
      autoApproveNequi:
        typeof body.autoApproveNequi === 'boolean'
          ? body.autoApproveNequi
          : botState.config.autoApproveNequi,
      autoApprovePlanRequests:
        typeof body.autoApprovePlanRequests === 'boolean'
          ? body.autoApprovePlanRequests
          : botState.config.autoApprovePlanRequests,
      autoModerateLetters:
        typeof body.autoModerateLetters === 'boolean'
          ? body.autoModerateLetters
          : botState.config.autoModerateLetters,
      discordBotEnabled:
        typeof body.discordBotEnabled === 'boolean'
          ? body.discordBotEnabled
          : botState.config.discordBotEnabled,
      maxAutoApproveCop:
        typeof body.maxAutoApproveCop === 'number' && Number.isFinite(body.maxAutoApproveCop)
          ? Math.max(0, Math.min(50000, Math.floor(body.maxAutoApproveCop)))
          : botState.config.maxAutoApproveCop,
      awayMessage:
        typeof body.awayMessage === 'string'
          ? body.awayMessage.trim().slice(0, 400) || DEFAULT_SERVER_BOT_CONFIG.awayMessage
          : botState.config.awayMessage,
      updatedAt: new Date().toISOString(),
      updatedBy: admin.email || PRIMARY_ADMIN_EMAIL,
    };

    botState.config = nextConfig;
    persistBotState();

    appendBotLog({
      category: 'plan_request',
      decision: 'reconciled',
      actor: 'admin',
      targetId: 'bot_config',
      summary: `Política del Bot actualizada (Autopilot ${nextConfig.autopilotEnabled ? 'ON' : 'OFF'}, Discord ${nextConfig.discordBotEnabled ? 'ON' : 'OFF'}, Nequi auto ${nextConfig.autoApproveNequi ? 'ON' : 'OFF'}).`,
    });

    res.json({ config: nextConfig });
  });

  app.post('/api/bot/admin/sync-delegates', async (req: Request, res: Response) => {
    const admin = await verifyAdminBearer(req);
    if (!admin) {
      res.status(403).json({ error: 'Acceso solo para administradores.' });
      return;
    }
    const uids = Array.isArray((req.body as { uids?: unknown })?.uids)
      ? ((req.body as { uids: unknown[] }).uids).filter(
          (u): u is string => typeof u === 'string' && /^[a-zA-Z0-9_-]{4,128}$/.test(u)
        )
      : [];
    botState.delegatedAdminUids = uids.slice(0, 50);
    persistBotState();
    res.json({ synced: botState.delegatedAdminUids.length });
  });

  app.post('/api/bot/admin/mark-reconciled', async (req: Request, res: Response) => {
    const admin = await verifyAdminBearer(req);
    if (!admin) {
      res.status(403).json({ error: 'Acceso solo para administradores.' });
      return;
    }
    const uids = Array.isArray((req.body as { uids?: unknown })?.uids)
      ? ((req.body as { uids: unknown[] }).uids).filter((u): u is string => typeof u === 'string')
      : [];
    let count = 0;
    for (const uid of uids) {
      if (botState.botApprovedSubscriptions[uid]) {
        botState.botApprovedSubscriptions[uid].reconciledInFirestore = true;
        count += 1;
      }
    }
    if (count > 0) persistBotState();
    res.json({ reconciled: count });
  });

  app.patch('/api/bot/admin/enterprise-inquiry/:id', async (req: Request, res: Response) => {
    const admin = await verifyAdminBearer(req);
    if (!admin) {
      res.status(403).json({ error: 'Acceso solo para administradores.' });
      return;
    }
    const targetId = String(req.params.id || '').trim();
    if (!/^[a-zA-Z0-9_-]{4,50}$/.test(targetId)) {
      res.status(400).json({ error: 'Identificador inválido.' });
      return;
    }
    const inquiry = botState.enterpriseInquiries.find((e) => e.id === targetId);
    if (!inquiry) {
      res.status(404).json({ error: 'Solicitud empresarial no encontrada.' });
      return;
    }
    const rawStatus = (req.body as { status?: unknown })?.status;
    inquiry.status =
      rawStatus === 'contacted' || rawStatus === 'activated' ? rawStatus : 'requested';
    persistBotState();

    appendBotLog({
      category: 'plan_request',
      decision: 'reconciled',
      actor: 'admin',
      targetId: inquiry.id,
      summary: `Solicitud Empresas (${inquiry.companyName}) marcada como ${inquiry.status}.`,
    });

    res.json({ inquiry });
  });

  app.post('/api/bot/admin/clear-logs', async (req: Request, res: Response) => {
    const admin = await verifyAdminBearer(req);
    if (!admin) {
      res.status(403).json({ error: 'Acceso solo para administradores.' });
      return;
    }
    const body = (req.body ?? {}) as { target?: unknown };
    if (body.target === 'discord_activity') {
      botState.discordActivity = [];
    } else {
      botState.logs = [];
    }
    persistBotState();
    res.json({ cleared: true });
  });

  app.post('/api/discord/interactions', async (req: Request, res: Response) => {
    const publicKeyHex = (process.env.DISCORD_PUBLIC_KEY || '').trim();
    if (!/^[0-9a-fA-F]{64}$/.test(publicKeyHex)) {
      res.status(503).json({
        error: 'DISCORD_PUBLIC_KEY no está configurada o no tiene formato Ed25519 válido.',
      });
      return;
    }

    const signatureHex = String(req.headers['x-signature-ed25519'] || '');
    const timestamp = String(req.headers['x-signature-timestamp'] || '');
    const rawBody = (req as Request & { rawBody?: Buffer }).rawBody;

    if (
      !rawBody ||
      !verifyDiscordEd25519Signature({
        publicKeyHex,
        signatureHex,
        timestamp,
        rawBody,
      })
    ) {
      res.status(401).send('Invalid request signature');
      return;
    }

    const interaction = (req.body ?? {}) as {
      type?: number;
      data?: {
        name?: string;
        options?: Array<{ name?: string; value?: unknown }>;
      };
      member?: { user?: { username?: string } };
      user?: { username?: string };
    };

    if (interaction.type === 1) {
      res.json({ type: 1 });
      return;
    }

    if (interaction.type === 2) {
      const cmdName = String(interaction.data?.name || 'estado').trim().slice(0, 32);
      const rawUser =
        interaction.member?.user?.username || interaction.user?.username || 'Usuario Discord';
      const userLabel = `Discord @${String(rawUser).replace(/[^\w.-]/g, '').slice(0, 32) || 'usuario'}`;
      const questionOpt = interaction.data?.options?.find((o) => o?.name === 'pregunta');
      const questionText =
        typeof questionOpt?.value === 'string' ? questionOpt.value.trim().slice(0, 700) : '';

      if (!botState.config.discordBotEnabled) {
        res.json({
          type: 4,
          data: {
            content:
              'El Bot de Discord está temporalmente en pausa desde el panel de administración de Studios Star.',
            flags: 64,
          },
        });
        return;
      }

      const reply = await buildDiscordCommandReply(cmdName, questionText);
      const record = appendDiscordActivity({
        source: 'discord_interaction',
        userLabel,
        command: questionText ? `/${cmdName} ${questionText.slice(0, 80)}` : `/${cmdName}`,
        reply: reply.slice(0, 900),
        status: 'replied',
      });
      appendBotLog({
        category: 'discord_command',
        decision: 'replied',
        actor: 'bot_discord',
        targetId: record.id,
        summary: `Comando /${cmdName} respondido en Discord para ${userLabel}.`,
      });

      res.json({
        type: 4,
        data: {
          content: reply.slice(0, 1900),
        },
      });
      return;
    }

    res.json({
      type: 4,
      data: {
        content: 'Interacción recibida por Studios Star v5.5 Bot.',
        flags: 64,
      },
    });
  });

  app.post('/api/bot/discord/register-commands', async (req: Request, res: Response) => {
    const admin = await verifyAdminBearer(req);
    if (!admin) {
      res.status(403).json({ error: 'Acceso solo para administradores.' });
      return;
    }

    const appId = (process.env.DISCORD_APPLICATION_ID || '').trim();
    const botToken = (process.env.DISCORD_BOT_TOKEN || '').trim();
    if (!/^\d{5,30}$/.test(appId) || !botToken) {
      res.status(400).json({
        error:
          'Configura DISCORD_APPLICATION_ID y DISCORD_BOT_TOKEN en Settings > Secrets antes de registrar comandos.',
      });
      return;
    }

    try {
      const resp = await fetch(
        `https://discord.com/api/v10/applications/${encodeURIComponent(appId)}/commands`,
        {
          method: 'PUT',
          headers: {
            Authorization: `Bot ${botToken}`,
            'Content-Type': 'application/json',
          },
          signal: AbortSignal.timeout(10000),
          body: JSON.stringify(DISCORD_SLASH_COMMANDS),
        }
      );

      if (!resp.ok) {
        const errBody = await resp.text().catch(() => '');
        res.status(502).json({
          error: `Discord rechazó el registro (${resp.status}). Verifica Application ID y Bot Token.${errBody ? ` ${errBody.slice(0, 120)}` : ''}`,
        });
        return;
      }

      const registered = (await resp.json()) as Array<{ name?: string }>;
      appendBotLog({
        category: 'discord_command',
        decision: 'reconciled',
        actor: 'admin',
        targetId: `app_${appId}`,
        summary: `Comandos slash (/consulta, /planes, /musica, /novedades, /estado) registrados en Discord (${registered.length}).`,
      });
      res.json({
        registeredCount: registered.length,
        commands: registered.map((c) => c.name || '').filter(Boolean),
      });
    } catch {
      res.status(502).json({ error: 'No se pudo conectar con la API de Discord.' });
    }
  });

  app.post('/api/bot/discord/send-webhook', async (req: Request, res: Response) => {
    const admin = await verifyAdminBearer(req);
    if (!admin) {
      res.status(403).json({ error: 'Acceso solo para administradores.' });
      return;
    }

    const body = (req.body ?? {}) as {
      title?: unknown;
      message?: unknown;
      kind?: unknown;
      includeInviteLink?: unknown;
      mentionEveryone?: unknown;
    };
    const kind: DiscordAnnouncementKind =
      body.kind === 'mantenimiento' || body.kind === 'novedades' ? body.kind : 'anuncio';
    const title =
      typeof body.title === 'string' && body.title.trim()
        ? body.title.trim().slice(0, 140)
        : kind === 'mantenimiento'
        ? 'App en mantenimiento · Studios Star'
        : kind === 'novedades'
        ? 'Actualización Studios Star v5.5'
        : 'Aviso oficial · Studios Star v5.5';
    const message = typeof body.message === 'string' ? body.message.trim().slice(0, 1500) : '';
    if (!message) {
      res.status(400).json({ error: 'Escribe un mensaje para enviar al canal de Discord.' });
      return;
    }

    const result = await sendDiscordWebhookNotification({
      title,
      description: message,
      kind,
      includeInviteLink: Boolean(body.includeInviteLink),
      mentionEveryone: Boolean(body.mentionEveryone),
      force: true,
    });

    const record = appendDiscordActivity({
      source: 'discord_webhook',
      userLabel: `Admin (${admin.email.split('@')[0]})`,
      command: `${kind.toUpperCase()}${body.mentionEveryone ? ' · @everyone' : ''} · ${title.slice(0, 48)}`,
      reply: result.ok ? message.slice(0, 400) : result.error || 'Error enviando aviso',
      status: result.ok ? 'sent' : 'error',
    });

    if (!result.ok) {
      res.status(400).json({ error: result.error || 'No se pudo enviar al canal de Discord.' });
      return;
    }

    appendBotLog({
      category: 'discord_webhook',
      decision: 'replied',
      actor: 'bot_discord',
      targetId: record.id,
      summary: `Aviso (${kind}) enviado a Discord: "${title.slice(0, 60)}".`,
    });

    res.json({ sent: true, entry: record });
  });

  app.post('/api/bot/discord/schedule', async (req: Request, res: Response) => {
    const admin = await verifyAdminBearer(req);
    if (!admin) {
      res.status(403).json({ error: 'Acceso solo para administradores.' });
      return;
    }

    const body = (req.body ?? {}) as {
      kind?: unknown;
      title?: unknown;
      message?: unknown;
      scheduledFor?: unknown;
      sendNow?: unknown;
      includeInviteLink?: unknown;
      mentionEveryone?: unknown;
    };

    const kind: DiscordAnnouncementKind =
      body.kind === 'mantenimiento' || body.kind === 'novedades' ? body.kind : 'anuncio';
    const title =
      typeof body.title === 'string' && body.title.trim()
        ? body.title.trim().slice(0, 140)
        : kind === 'mantenimiento'
        ? 'App en mantenimiento · Studios Star'
        : kind === 'novedades'
        ? 'Actualización Studios Star v5.5'
        : 'Anuncio oficial · Studios Star v5.5';
    const message = typeof body.message === 'string' ? body.message.trim().slice(0, 1500) : '';
    if (!message) {
      res.status(400).json({ error: 'Escribe el contenido del aviso o novedad para Discord.' });
      return;
    }

    const sendNow = Boolean(body.sendNow);
    let scheduledMs = Date.now();
    if (!sendNow) {
      const parsedMs =
        typeof body.scheduledFor === 'string' ? Date.parse(body.scheduledFor) : Number.NaN;
      if (!Number.isFinite(parsedMs)) {
        res.status(400).json({ error: 'Selecciona una fecha y hora válida para programar el envío.' });
        return;
      }
      scheduledMs = parsedMs;
    }

    const includeInviteLink = body.includeInviteLink !== false;
    const mentionEveryone = Boolean(body.mentionEveryone);
    const item: ScheduledDiscordAnnouncement = {
      id: `dca_${crypto.randomBytes(5).toString('hex')}`,
      kind,
      title,
      message,
      scheduledFor: new Date(scheduledMs).toISOString(),
      includeInviteLink,
      mentionEveryone,
      status: 'scheduled',
      createdAt: new Date().toISOString(),
      createdBy: admin.email || PRIMARY_ADMIN_EMAIL,
      sentAt: null,
      errorMessage: null,
      deliveryTarget: null,
    };

    if (sendNow || scheduledMs <= Date.now() + 5000) {
      const result = await sendDiscordWebhookNotification({
        title: item.title,
        description: item.message,
        kind: item.kind,
        includeInviteLink: item.includeInviteLink,
        mentionEveryone: item.mentionEveryone,
        force: true,
      });
      item.status = result.ok ? 'sent' : 'error';
      item.sentAt = result.ok ? new Date().toISOString() : null;
      item.errorMessage = result.ok ? null : result.error || 'No se pudo enviar al canal.';
      item.deliveryTarget = result.deliveryTarget ?? null;

      botState.scheduledDiscordAnnouncements = [
        item,
        ...botState.scheduledDiscordAnnouncements,
      ].slice(0, 60);
      persistBotState();

      appendDiscordActivity({
        source: 'discord_webhook',
        userLabel: `Admin (${admin.email.split('@')[0]})`,
        command: `${kind.toUpperCase()}${item.mentionEveryone ? ' · @everyone' : ''} · ${title.slice(0, 48)}`,
        reply: result.ok ? message.slice(0, 400) : item.errorMessage || 'Error en envío',
        status: result.ok ? 'sent' : 'error',
      });
      appendBotLog({
        category: 'discord_webhook',
        decision: result.ok ? 'replied' : 'flagged',
        actor: 'bot_discord',
        targetId: item.id,
        summary: result.ok
          ? `Aviso (${kind}${item.mentionEveryone ? ' @everyone' : ''}) enviado a Discord: "${title.slice(0, 60)}".`
          : `Error enviando aviso (${kind}): ${item.errorMessage}`,
      });

      if (!result.ok) {
        res.status(400).json({ error: item.errorMessage || 'No se pudo enviar a Discord.', item });
        return;
      }
      res.json({ item, sentImmediately: true });
      return;
    }

    botState.scheduledDiscordAnnouncements = [
      item,
      ...botState.scheduledDiscordAnnouncements,
    ].slice(0, 60);
    persistBotState();

    appendBotLog({
      category: 'discord_scheduled',
      decision: 'reconciled',
      actor: 'admin',
      targetId: item.id,
      summary: `Envío programado (${kind}${item.mentionEveryone ? ' @everyone' : ''}) para ${new Date(scheduledMs).toLocaleString('es-CO')}: "${title.slice(0, 50)}".`,
    });

    res.json({ item, sentImmediately: false });
  });

  app.post('/api/bot/discord/schedule/:id/send-now', async (req: Request, res: Response) => {
    const admin = await verifyAdminBearer(req);
    if (!admin) {
      res.status(403).json({ error: 'Acceso solo para administradores.' });
      return;
    }
    const targetId = String(req.params.id || '').trim();
    if (!/^[a-zA-Z0-9_-]{4,40}$/.test(targetId)) {
      res.status(400).json({ error: 'Identificador inválido.' });
      return;
    }
    const item = botState.scheduledDiscordAnnouncements.find((a) => a.id === targetId);
    if (!item) {
      res.status(404).json({ error: 'Anuncio programado no encontrado.' });
      return;
    }

    const result = await sendDiscordWebhookNotification({
      title: item.title,
      description: item.message,
      kind: item.kind,
      includeInviteLink: item.includeInviteLink,
      mentionEveryone: Boolean(item.mentionEveryone),
      force: true,
    });
    item.status = result.ok ? 'sent' : 'error';
    item.sentAt = result.ok ? new Date().toISOString() : null;
    item.errorMessage = result.ok ? null : result.error || 'No se pudo enviar.';
    item.deliveryTarget = result.deliveryTarget ?? null;
    persistBotState();

    appendDiscordActivity({
      source: 'discord_scheduled',
      userLabel: `Admin (${admin.email.split('@')[0]})`,
      command: `Envío manual${item.mentionEveryone ? ' · @everyone' : ''} · ${item.title.slice(0, 48)}`,
      reply: result.ok ? item.message.slice(0, 400) : item.errorMessage || 'Error en envío',
      status: result.ok ? 'sent' : 'error',
    });

    if (!result.ok) {
      res.status(400).json({ error: item.errorMessage || 'No se pudo enviar a Discord.', item });
      return;
    }
    res.json({ item });
  });

  app.delete('/api/bot/discord/schedule/:id', async (req: Request, res: Response) => {
    const admin = await verifyAdminBearer(req);
    if (!admin) {
      res.status(403).json({ error: 'Acceso solo para administradores.' });
      return;
    }
    const targetId = String(req.params.id || '').trim();
    if (!/^[a-zA-Z0-9_-]{4,40}$/.test(targetId)) {
      res.status(400).json({ error: 'Identificador inválido.' });
      return;
    }
    const before = botState.scheduledDiscordAnnouncements.length;
    botState.scheduledDiscordAnnouncements = botState.scheduledDiscordAnnouncements.filter(
      (a) => a.id !== targetId
    );
    if (botState.scheduledDiscordAnnouncements.length === before) {
      res.status(404).json({ error: 'Anuncio programado no encontrado.' });
      return;
    }
    persistBotState();
    res.json({ deleted: true });
  });

  app.post('/api/bot/admin/simulate-discord', async (req: Request, res: Response) => {
    const admin = await verifyAdminBearer(req);
    if (!admin) {
      res.status(403).json({ error: 'Acceso solo para administradores.' });
      return;
    }

    const body = (req.body ?? {}) as { command?: unknown; question?: unknown };
    const command =
      body.command === 'planes' ||
      body.command === 'musica' ||
      body.command === 'novedades' ||
      body.command === 'estado' ||
      body.command === 'consulta'
        ? body.command
        : 'consulta';
    const question =
      typeof body.question === 'string' ? body.question.trim().slice(0, 700) : '';

    const reply = await buildDiscordCommandReply(command, question);
    const entry = appendDiscordActivity({
      source: 'admin_sim',
      userLabel: `Prueba Admin (${admin.email.split('@')[0]})`,
      command: question ? `/${command} ${question.slice(0, 80)}` : `/${command}`,
      reply: reply.slice(0, 900),
      status: 'replied',
    });

    appendBotLog({
      category: 'discord_command',
      decision: 'replied',
      actor: 'bot_discord',
      targetId: entry.id,
      summary: `Simulación Discord /${command} ejecutada por administrador.`,
    });

    res.json({ entry });
  });

  app.get('/api/apk-info', (_req: Request, res: Response) => {
    const apkFile = resolveStaticAssetPath(['downloads', 'StudiosStar.apk']);
    if (!apkFile) {
      res.json({
        available: false,
        fileName: 'StudiosStar.apk',
        packageId: 'com.studiosstar.app',
        version: '5.5.0',
        compiledBinaryVersion: null,
        sourceProjectVersion: '5.5.0',
        standaloneArchitecture: 'appassets-local',
        requiresAndroidSdkBuild: true,
        sizeBytes: null,
        downloadUrl: '/downloads/StudiosStar.apk',
      });
      return;
    }
    const stat = fs.statSync(apkFile);
    res.json({
      available: true,
      fileName: 'StudiosStar.apk',
      packageId: 'com.studiosstar.app',
      version: '5.5.0',
      compiledBinaryVersion: '3.0.15',
      sourceProjectVersion: '5.5.0',
      standaloneArchitecture: 'appassets-local',
      requiresAndroidSdkBuild: true,
      sizeBytes: stat.size,
      downloadUrl: '/downloads/StudiosStar.apk',
    });
  });

  app.get('/downloads/StudiosStar.apk', (_req: Request, res: Response) => {
    const apkFile = resolveStaticAssetPath(['downloads', 'StudiosStar.apk']);
    if (!apkFile) {
      res.status(404).json({ error: 'Archivo APK aún no compilado en el servidor.' });
      return;
    }
    res.setHeader('Content-Type', 'application/vnd.android.package-archive');
    res.setHeader('Content-Disposition', 'attachment; filename="StudiosStar.apk"');
    res.setHeader('Cache-Control', 'no-cache');
    res.sendFile(apkFile);
  });

  const httpServer = http.createServer(app);

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        allowedHosts: true,
        ws: { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.use((_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

    if (!process.env.VERCEL) {
    httpServer.listen(PORT, '0.0.0.0', () => {
      console.log(`Studios Star server running on http://0.0.0:${PORT}`);
      if (
        parseValidatedDiscordWebhookUrl(process.env.DISCORD_WEBHOOK_URL || '') ||
        (Boolean((process.env.DISCORD_BOT_TOKEN || '').trim()) && Boolean(getValidatedDiscordChannelId()))
      ) {
        void processDueDiscordAnnouncements();
      }
      setInterval(() => {
        void processDueDiscordAnnouncements();
      }, 15_000);
    });
  }
}

void startServer();

export default app;
