export type PaperThemeId =
  | 'algodon'
  | 'marfil'
  | 'prusia'
  | 'obsidiana'
  | 'rosa_pergamino'
  | 'papel_salvia'
  | 'terracota_siena'
  | 'lavanda_alba'
  | 'pergamino_oro'
  | 'esmeralda_noche';

export type SealColorId =
  | 'carmesi'
  | 'bronce'
  | 'azul'
  | 'bosque'
  | 'ciruela'
  | 'oro'
  | 'lavanda'
  | 'terracota'
  | 'esmeralda'
  | 'perla';

export type SealEmblemId =
  | 'heart'
  | 'star'
  | 'leaf'
  | 'feather'
  | 'moon'
  | 'monogram'
  | 'crown'
  | 'sun'
  | 'rose'
  | 'infinity'
  | 'compass'
  | 'butterfly';

export type MelodyId =
  | 'none'
  | 'nocturne'
  | 'waltz'
  | 'dawn'
  | 'piano_lluvia'
  | 'guitarra'
  | 'lofi_sereno'
  | 'campanas_navidad'
  | 'synth_gamer'
  | 'custom_audio'
  | 'spotify'
  | 'youtube';

export type KeepsakePresetId =
  | 'none'
  | 'botanical'
  | 'coastal'
  | 'nocturne'
  | 'cafe_paris'
  | 'kyoto_sakura'
  | 'vinyl_golden'
  | 'autumn_library'
  | 'custom';

export type FontRegion = 'europeo' | 'americano' | 'asiatico';

export type FontFamilyId =
  | 'cormorant'
  | 'playfair'
  | 'ebgaramond'
  | 'lora'
  | 'fraunces'
  | 'greatvibes'
  | 'cinzel'
  | 'sacramento'
  | 'pacifico'
  | 'librebaskerville'
  | 'dancing'
  | 'caveat'
  | 'typewriter'
  | 'jakarta'
  | 'shippori'
  | 'zenmaru'
  | 'notoserifjp'
  | 'nanum'
  | 'kaushan';

export type FontSizeId = 'compact' | 'standard' | 'large';
export type LetterTextAlign = 'left' | 'center' | 'justify';
export type LetterLineSpacing = 'normal' | 'relaxed' | 'airy';

export type BorderDecorationId =
  | 'clasico'
  | 'botanico'
  | 'celeste'
  | 'filigrana'
  | 'postal'
  | 'doble_oro'
  | 'corazones'
  | 'art_deco'
  | 'japon_zen'
  | 'paspartu'
  | 'medallon_real'
  | 'minimal';

export type DividerDecorationId =
  | 'linea'
  | 'flores'
  | 'corazon'
  | 'estrellas'
  | 'pluma'
  | 'infinito'
  | 'lacre'
  | 'laurel'
  | 'ondas'
  | 'sol_luna';

export type PaperTextureId =
  | 'algodon'
  | 'rayado'
  | 'cuadricula'
  | 'lino'
  | 'pergamino'
  | 'liso';

export type InteractiveButtonKind =
  | 'celebration'
  | 'voucher'
  | 'question'
  | 'hug_counter'
  | 'link'
  | 'countdown'
  | 'playlist'
  | 'scratch_reveal'
  | 'rating'
  | 'promise_seal'
  | 'mood_picker';

export type VoucherThemeId = 'clasico' | 'dorado' | 'floral' | 'nocturno' | 'ticket';
export type VoucherIconId = 'gift' | 'coffee' | 'sparkles' | 'heart' | 'ticket' | 'music';

export interface InteractiveButtonItem {
  id: string;
  kind: InteractiveButtonKind;
  label: string;
  secondaryLabel?: string;
  revealText?: string;
  url?: string;
  voucherTheme?: VoucherThemeId;
  code?: string;
  validity?: string;
  icon?: VoucherIconId;
}

export type StickerKind =
  | 'sakura'
  | 'corazon_lacre'
  | 'carta_voladora'
  | 'rosa_prensada'
  | 'olivo'
  | 'mariposa'
  | 'media_luna'
  | 'estrella_polar'
  | 'taza_cafe'
  | 'sello_postal'
  | 'camara_polaroid'
  | 'hoja_otono'
  | 'nube_serena'
  | 'lazo_cinta'
  | 'destello_dorado'
  | 'hecho_con_amor'
  | 'disco_vinilo'
  | 'boleto_viaje'
  | 'carta_botanica'
  | 'copa_brindis'
  | 'reloj_arena'
  | 'llave_antigua'
  | 'brujula'
  | 'ramo_rosas'
  | 'girasol'
  | 'cereza_dulce'
  | 'pergamino_real'
  | 'origami_grulla'
  | 'pluma_tintero'
  | 'constelacion'
  | 'vela_romantica'
  | 'te_matcha';

export type StickerPositionId =
  | 'top-right'
  | 'top-left'
  | 'mid-right'
  | 'mid-left'
  | 'bottom-right'
  | 'bottom-left';

export type StickerSizeId = 'sm' | 'md' | 'lg';

export interface PlacedSticker {
  id: string;
  kind: StickerKind;
  position: StickerPositionId;
  size: StickerSizeId;
  rotation: number;
  note?: string;
}

export type StudioThemeId =
  | 'clasico'
  | 'rosa'
  | 'salvia'
  | 'bruma'
  | 'terracota'
  | 'nocturno'
  | 'medianoche'
  | 'navidad'
  | 'navidad_blanco'
  | 'ano_nuevo'
  | 'gamer_oled'
  | 'personalizado';

export type QuickStyleId =
  | 'europeo'
  | 'americano'
  | 'asiatico'
  | 'art_deco'
  | 'mediterraneo'
  | 'nocturno'
  | 'navidad_festiva'
  | 'gamer_clip';

export type AppUiFontId =
  | 'plus_jakarta'
  | 'zen_maru'
  | 'lora'
  | 'eb_garamond'
  | 'fraunces'
  | 'jetbrains';

export type UserExperienceMode = 'facil' | 'editorial' | 'gamer' | 'navidad';

export type SoundAmbientLayerId = 'none' | 'rain' | 'fireplace' | 'snow_bells' | 'arcade_hum';

export interface SoundMixSettings {
  bassGain: number; // -10..10 dB
  midGain: number; // -10..10 dB
  trebleGain: number; // -10..10 dB
  fadeInSeconds: number; // 0..6
  playbackSpeed: number; // 0.75..1.35
  ambientLayer: SoundAmbientLayerId;
  ambientVolume: number; // 0..100
  sfxEnabled: boolean;
  sfxVolume: number; // 0..100
}

export interface CustomStudioColors {
  appBg: string;
  panelBg: string;
  cardBg: string;
  textPrimary: string;
  accent: string;
}

export interface StudioThemeConfig {
  id: StudioThemeId;
  name: string;
  subtitle: string;
  appBg: string;
  panelBg: string;
  cardBg: string;
  border: string;
  textPrimary: string;
  textMuted: string;
  accent: string;
  accentHover: string;
  softControlBg: string;
  isDark: boolean;
}

export type MediaFilterPresetId =
  | 'original'
  | 'calido'
  | 'blanco_negro'
  | 'sepia'
  | 'nocturno'
  | 'vivido'
  | 'vintage'
  | 'contraste_alto';

export type MediaAspectId = '4:3' | '1:1' | '16:9' | '3:4';

export type MediaFrameId = 'museo' | 'polaroid' | 'limpio' | 'redondeado';

export type OverlayTextPositionId = 'bottom' | 'center' | 'top';

export interface PhotoEditSettings {
  filterPreset: MediaFilterPresetId;
  brightness: number; // 60..140
  contrast: number; // 60..140
  saturation: number; // 0..180
  warmth: number; // 0..60
  hueRotate?: number; // -180..180
  vignette: number; // 0..80
  blur: number; // 0..4
  zoom: number; // 100..150
  rotation: number; // 0, 90, 180, 270
  flipHorizontal: boolean;
  flipVertical: boolean;
  aspect: MediaAspectId;
  frame: MediaFrameId;
  overlayText: string;
  overlayPosition?: OverlayTextPositionId;
  overlayColor?: string;
}

export type VideoAspectId = 'original' | MediaAspectId | '9:16';

export type VideoOverlayStyleId = 'editorial' | 'cinematic' | 'gamer' | 'minimal';

export interface VideoTimedCaption {
  id: string;
  startSec: number;
  endSec: number;
  text: string;
}

export interface VideoTimelineMarker {
  id: string;
  timeSec: number;
  label: string;
}

export interface VideoEditSettings {
  hasVideo: boolean;
  fileName: string;
  caption: string;
  duration: number;
  trimStart: number;
  trimEnd: number;
  muted: boolean;
  volume: number; // 0..100
  loop: boolean;
  playbackRate: 0.25 | 0.5 | 0.75 | 1 | 1.25 | 1.5 | 2;
  filterPreset: MediaFilterPresetId;
  brightness: number;
  contrast: number;
  saturation: number;
  warmth?: number; // 0..60
  hueRotate?: number; // -180..180
  blur?: number; // 0..4
  vignette?: number; // 0..80
  sharpen?: number; // 0..100
  letterboxBars?: boolean;
  fadeInVideo?: number; // 0..2.5 seconds
  fadeOutVideo?: number; // 0..2.5 seconds
  zoom?: number; // 100..160
  panX?: number; // -40..40
  panY?: number; // -40..40
  rotation?: number; // 0, 90, 180, 270
  flipHorizontal: boolean;
  flipVertical?: boolean;
  aspect?: VideoAspectId;
  frame: MediaFrameId;
  overlayText?: string;
  overlayPosition?: OverlayTextPositionId;
  overlayColor?: string;
  overlayStyle?: VideoOverlayStyleId;
  overlaySize?: 'sm' | 'md' | 'lg';
  clipBadge?: string;
  timedCaptions?: VideoTimedCaption[];
  markers?: VideoTimelineMarker[];
  audioGain?: number; // 0..200
  fadeAudio?: boolean;
  audioEqPreset?: 'normal' | 'voz_clara' | 'gamer_bass' | 'navidad_calida';
}

export type EntryAnimationId =
  | 'suave'
  | 'cascada'
  | 'brisa'
  | 'maquina'
  | 'zoom_elegante'
  | 'despliegue'
  | 'flotante'
  | 'cinematografica'
  | 'latido_calido'
  | 'ninguna';

export type AmbientEffectId =
  | 'ninguno'
  | 'petalos'
  | 'destellos'
  | 'nieve'
  | 'luciernagas'
  | 'corazones'
  | 'hojas'
  | 'confeti'
  | 'burbujas'
  | 'estrellas_fugaces';

export type AnimationSpeedId = 'lenta' | 'normal' | 'agil';
export type StickerMotionId = 'estatico' | 'flotar' | 'latido' | 'balanceo' | 'rebote' | 'brillo';
export type AmbientIntensityId = 'suave' | 'media' | 'intensa';
export type PageTransitionId = 'deslizar' | 'desvanecer' | 'volteo' | 'escala';

export interface AnimationSettings {
  entry: EntryAnimationId;
  ambient: AmbientEffectId;
  speed: AnimationSpeedId;
  sealPulse: boolean;
  stickerMotion: StickerMotionId;
  intensity: AmbientIntensityId;
  pageTransition?: PageTransitionId;
  titleShimmer?: boolean;
}

export interface SecretNote {
  id: string;
  label: string;
  content: string;
}

export interface LetterPage {
  id: string;
  title: string;
  heading?: string;
  body: string;
  pullQuote?: string;
  includeMedia?: boolean;
  includeExtras?: boolean;
}

export type ExclusiveAtmosphereId =
  | 'estandar'
  | 'foil_oro'
  | 'gala_nocturna'
  | 'aurora_editorial';

export interface ExclusiveTimelineEvent {
  id: string;
  date: string;
  title: string;
  detail: string;
}

export interface ExclusiveTemplateSuite {
  requiredTier?: 'pro' | 'elite';
  editionLabel?: string;
  atmosphere?: ExclusiveAtmosphereId;
  epigraph?: string;
  passcode?: {
    enabled: boolean;
    code: string;
    hint?: string;
  };
  voiceNarration?: {
    enabled: boolean;
    voiceLabel?: string;
    rate?: number;
  };
  timeline?: {
    title: string;
    events: ExclusiveTimelineEvent[];
  };
  rsvpCard?: {
    enabled: boolean;
    prompt: string;
    acceptLabel: string;
    notePlaceholder?: string;
  };
}

export interface LetterData {
  bookletTitle?: string;
  stampText?: string;
  recipient: string;
  sender: string;
  signatureNote?: string;
  city: string;
  dateLabel: string;
  salutation: string;
  body: string;
  pages?: LetterPage[];
  farewell: string;
  postscript: string;
  paperTheme: PaperThemeId;
  paperTexture: PaperTextureId;
  borderDecoration: BorderDecorationId;
  dividerDecoration: DividerDecorationId;
  fontFamily: FontFamilyId;
  fontSize: FontSizeId;
  textAlign: LetterTextAlign;
  lineSpacing: LetterLineSpacing;
  sealColor: SealColorId;
  sealEmblem: SealEmblemId;
  melody: MelodyId;
  musicVolume: number; // 0..100
  musicLoop: boolean;
  customMusicUrl?: string;
  customMusicName?: string;
  useDropCap: boolean;
  keepsakePreset: KeepsakePresetId;
  keepsakeCaption: string;
  customImageDataUrl?: string;
  photoEdits: PhotoEditSettings;
  videoEdits: VideoEditSettings;
  animation: AnimationSettings;
  secretNotes: SecretNote[];
  interactiveButtons: InteractiveButtonItem[];
  stickers: PlacedSticker[];
  exclusiveSuite?: ExclusiveTemplateSuite;
  soundSettings?: SoundMixSettings;
}

export type FriendCategoryId = 'amigo' | 'familia' | 'gamer' | 'pareja' | 'trabajo';

export interface FriendContactRecord {
  friendId: string;
  ownerUid: string;
  name: string;
  nickname: string;
  emailOrHandle: string;
  category: FriendCategoryId;
  note: string;
  accentColor: string;
  favorite: boolean;
  createdAt: Date | null;
  updatedAt: Date | null;
}

export interface RemoteLetterRecord {
  letterId: string;
  ownerUid: string;
  title: string;
  recipient: string;
  sender: string;
  status: 'sent' | 'opened';
  openCount: number;
  firstOpenedAt: Date | null;
  lastOpenedAt: Date | null;
  lastReaction: string;
  letterData: LetterData;
  createdAt: Date | null;
  updatedAt: Date | null;
}

export interface PaperThemeConfig {
  id: PaperThemeId;
  name: string;
  subtitle: string;
  deskBg: string;
  paperBg: string;
  envelopeBg: string;
  envelopeFlapBg: string;
  envelopeInnerBg: string;
  inkPrimary: string;
  inkMuted: string;
  borderHairline: string;
  accentColor: string;
  isDark: boolean;
}

export interface SealColorConfig {
  id: SealColorId;
  name: string;
  base: string;
  highlight: string;
  shadow: string;
}

export interface FontOptionConfig {
  id: FontFamilyId;
  name: string;
  region: FontRegion;
  styleLabel: string;
  cssClass: string;
  sampleText: string;
}

export interface LetterTemplate {
  id: string;
  index: number;
  title: string;
  category: string;
  tone: string;
  summary: string;
  requiredPlan?: 'basico' | 'pro' | 'elite';
  isExclusive?: boolean;
  exclusiveHighlights?: string[];
  data: LetterData;
}

export type AppConfigBannerType = 'info' | 'release' | 'warning';

export interface AppGlobalConfig {
  configId: string;
  bannerEnabled: boolean;
  bannerType: AppConfigBannerType;
  bannerTitle: string;
  bannerMessage: string;
  releaseVersion: string;
  releaseNotes: string;
  maintenanceMode: boolean;
  maintenanceMessage: string;
  aiGlobalEnabled: boolean;
  cloudPublishEnabled: boolean;
  imageStudioEnabled: boolean;
  updatedBy: string;
  updatedAt: Date | null;
}

export interface AdminUserRecord {
  uid: string;
  email: string;
  label: string;
  addedBy: string;
  createdAt: Date | null;
  updatedAt: Date | null;
}

import { PaidPlanId, PlanId } from '../data/plans';

export interface AdminUserProfileRow {
  uid: string;
  displayName: string;
  email: string;
  photoURL?: string;
  acceptedTermsVersion?: string;
  acceptedTermsAt: Date | null;
  planId?: PlanId;
  aiVideosUsed?: number;
  aiVideosMonthKey?: string;
  requestedPlanId?: PaidPlanId;
  requestedPlanAt?: Date | null;
  planUpdatedAt?: Date | null;
  createdAt: Date | null;
  updatedAt: Date | null;
}

export type AiPartnerId = 'gemini' | 'nano_banana' | 'chatgpt' | 'meta_ai';

export interface AiPartnerLinkConfig {
  id: AiPartnerId;
  enabled: boolean;
  customUrl: string;
}

export type NequiPaymentStatus = 'pending' | 'approved' | 'rejected';

export interface NequiPaymentRecord {
  paymentId: string;
  uid: string;
  userEmail: string;
  userName: string;
  planId: PaidPlanId;
  amountCop: number;
  destinationNequi: string;
  senderPhone: string;
  referenceCode: string;
  status: NequiPaymentStatus;
  reviewedBy: string;
  reviewedAt: Date | null;
  createdAt: Date | null;
  updatedAt: Date | null;
}

export interface BotConfigRecord {
  configId: string;
  autopilotEnabled: boolean;
  autoApproveNequi: boolean;
  autoApprovePlanRequests: boolean;
  autoModerateLetters: boolean;
  discordBotEnabled: boolean;
  maxAutoApproveCop: number;
  awayMessage: string;
  updatedBy: string;
  updatedAt: Date | null;
}

export type BotLogCategory =
  | 'nequi_payment'
  | 'letter_moderation'
  | 'plan_request'
  | 'discord_command'
  | 'discord_webhook'
  | 'discord_scheduled'
  | 'app_notification';

export type BotLogDecision = 'approved' | 'flagged' | 'replied' | 'reconciled';
export type BotLogActor = 'bot_autopilot' | 'bot_discord' | 'admin';

export interface BotApprovalLogRecord {
  logId: string;
  category: BotLogCategory;
  decision: BotLogDecision;
  actor: BotLogActor;
  targetId: string;
  summary: string;
  createdAt: Date | null;
}

export type DiscordAnnouncementKind = 'novedades' | 'mantenimiento' | 'anuncio';
export type DiscordAnnouncementStatus = 'scheduled' | 'sent' | 'failed';

export interface ScheduledDiscordAnnouncementRecord {
  id: string;
  kind: DiscordAnnouncementKind;
  title: string;
  message: string;
  includeInvite: boolean;
  scheduledAt: string;
  status: DiscordAnnouncementStatus;
  createdBy: string;
  createdAt: string;
  sentAt?: string;
  deliveryChannel?: 'webhook' | 'bot_api' | 'simulated';
  lastError?: string;
}

export interface DiscordActivityRecord {
  id: string;
  source: 'discord_interaction' | 'discord_sim' | 'discord_webhook' | 'discord_scheduler';
  userLabel: string;
  commandOrEvent: string;
  replySummary: string;
  createdAt: string;
}

export type AppNotificationCategory = 'novedades' | 'anuncio' | 'mantenimiento' | 'promocion' | 'recordatorio';

export type AppNotificationTarget =
  | 'inicio'
  | 'redactar'
  | 'imagen'
  | 'video'
  | 'animacion'
  | 'camara'
  | 'plantillas'
  | 'empresas';

export interface AppNotificationRecord {
  id: string;
  title: string;
  message: string;
  category: AppNotificationCategory;
  targetSection: AppNotificationTarget;
  senderLabel: string;
  createdBy: string;
  createdAt: string;
  alsoSentDiscord?: boolean;
}


