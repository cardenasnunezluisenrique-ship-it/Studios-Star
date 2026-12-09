import React from 'react';
import {
  ArrowRight,
  Bell,
  BookOpen,
  Bot,
  BriefcaseBusiness,
  Camera,
  Crown,
  Download,
  ExternalLink,
  Eye,
  FileStack,
  Film,
  Gamepad2,
  Lock,
  Music,
  Palette,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Shield,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
  Snowflake,
  Sparkles,
  Type,
  Users,
  Volume2,
  Wand2,
} from 'lucide-react';
import { CLASSICAL_PLAYLIST } from '../data/classicalPlaylist';
import {
  hasPlanAccess,
  OFFICIAL_DISCORD_INVITE_URL,
  OFFICIAL_DISCORD_LABEL,
  OFFICIAL_NEQUI_DISPLAY,
  PlanId,
  STUDIO_PLANS,
} from '../data/plans';
import {
  APP_UI_FONTS,
  CURATED_QUICK_STYLES,
  resolveStudioTheme,
  STUDIO_THEMES,
  USER_EXPERIENCE_MODES,
} from '../data/presets';
import { TOTAL_TEMPLATES_COUNT } from '../data/templateCatalog';
import {
  AppUiFontId,
  CustomStudioColors,
  LetterData,
  QuickStyleId,
  StudioThemeId,
  UserExperienceMode,
} from '../types/letter';
import { ClassicalPlayerSnapshot } from '../utils/classicalPlayer';
import { resolveLetterPages } from '../utils/share';
import { EnvelopeStage } from './EnvelopeStage';
import { PWAInstallButton } from './PWAInstallButton';

interface HomeWelcomeProps {
  letter: LetterData;
  studioThemeId: StudioThemeId;
  customColors: CustomStudioColors;
  onSelectStudioTheme: (id: StudioThemeId) => void;
  onUpdateCustomColors: (colors: CustomStudioColors) => void;
  onStartWriting: () => void;
  onOpenTemplates: () => void;
  onOpenDesign: () => void;
  onOpenImageStudio?: () => void;
  onOpenVideoStudio?: () => void;
  onOpenAnimationStudio?: () => void;
  onOpenFriends?: () => void;
  friendsCount?: number;
  onOpenAiAlliance?: () => void;
  onOpenConsultBot?: () => void;
  onOpenCamera: () => void;
  onOpenTracking: () => void;
  onOpenEmpresas?: () => void;
  onOpenAdmin?: () => void;
  onOpenTerms: () => void;
  onOpenPlans?: () => void;
  onOpenNotifications?: () => void;
  unreadNotificationsCount?: number;
  pendingPermissionsCount?: number;
  onApplyQuickStyle: (preset: QuickStyleId) => void;
  userMode?: UserExperienceMode;
  onSelectUserMode?: (mode: UserExperienceMode) => void;
  appUiFontId?: AppUiFontId;
  onSelectAppUiFont?: (fontId: AppUiFontId) => void;
  navidadSnow?: boolean;
  onToggleNavidadSnow?: (enabled: boolean) => void;
  imageStudioEnabled?: boolean;
  isAdmin?: boolean;
  planId?: PlanId;
  isPreviewOpen: boolean;
  onPreviewOpenChange: (open: boolean) => void;
  isPlayingMelody: boolean;
  onToggleMelody: () => void;
  onStartMelodyIfConfigured: () => void;
  videoObjectUrl: string | null;
  activePageIndex: number;
  onPageChange: (idx: number) => void;
  classicalSnapshot: ClassicalPlayerSnapshot;
  onClassicalTogglePlay: () => void;
  onClassicalPlayTrack: (index: number) => void;
  onClassicalNext: () => void;
  onClassicalPrev: () => void;
  onClassicalVolumeChange: (volume: number) => void;
  onClassicalToggleLoop: () => void;
}

function formatClockSeconds(sec: number): string {
  const safe = Math.max(0, Math.floor(sec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export const HomeWelcome: React.FC<HomeWelcomeProps> = ({
  letter,
  studioThemeId,
  customColors,
  onSelectStudioTheme,
  onUpdateCustomColors,
  onStartWriting,
  onOpenTemplates,
  onOpenDesign,
  onOpenImageStudio,
  onOpenVideoStudio,
  onOpenAnimationStudio,
  onOpenFriends,
  friendsCount = 0,
  onOpenAiAlliance,
  onOpenConsultBot,
  onOpenCamera,
  onOpenTracking,
  onOpenEmpresas,
  onOpenAdmin,
  onOpenTerms,
  onOpenPlans,
  onOpenNotifications,
  unreadNotificationsCount = 0,
  pendingPermissionsCount = 0,
  onApplyQuickStyle,
  userMode = 'editorial',
  onSelectUserMode,
  appUiFontId = 'plus_jakarta',
  onSelectAppUiFont,
  navidadSnow = false,
  onToggleNavidadSnow,
  imageStudioEnabled = true,
  isAdmin = false,
  planId = 'basico',
  isPreviewOpen,
  onPreviewOpenChange,
  isPlayingMelody,
  onToggleMelody,
  onStartMelodyIfConfigured,
  videoObjectUrl,
  activePageIndex,
  onPageChange,
  classicalSnapshot,
  onClassicalTogglePlay,
  onClassicalPlayTrack,
  onClassicalNext,
  onClassicalPrev,
  onClassicalVolumeChange,
  onClassicalToggleLoop,
}) => {
  const uiTheme = resolveStudioTheme(studioThemeId, customColors);
  const hasProAccess = hasPlanAccess(planId, 'pro', isAdmin);
  const hasEliteAccess = hasPlanAccess(planId, 'elite', isAdmin);
  const pageCount = resolveLetterPages(
    letter,
    Boolean(videoObjectUrl && letter.videoEdits.hasVideo)
  ).length;
  const isAndroidApp =
    typeof navigator !== 'undefined' && navigator.userAgent.includes('StudiosStarApp');
  const activePlanLabel = isAdmin
    ? 'Admin'
    : STUDIO_PLANS[planId]?.name ?? 'Básico';

  const currentTrack = classicalSnapshot.currentTrack;

  return (
    <div
      style={{ backgroundColor: uiTheme.appBg, color: uiTheme.textPrimary }}
      className="min-h-[calc(100vh-61px)] w-full transition-colors duration-300 flex flex-col justify-between"
    >
      <div className="mx-auto w-full max-w-[1380px] px-5 sm:px-8 py-8 lg:py-10 space-y-10">
        {/* Main Editorial Split Showcase (5.5) */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
          {/* Left Column: Brand, Headline, Modes, Primary CTAs, Quick Tools */}
          <div className="lg:col-span-5 flex flex-col justify-between space-y-6 py-1">
            <div className="space-y-5">
              {/* Preserved Logo & Studios Star Identity */}
              <div className="flex items-center gap-3.5">
                <img
                  src="/assets/aistudio/teamhuman-profile__2__3306441f.jpg"
                  alt="Studios Star"
                  referrerPolicy="no-referrer"
                  className="h-12 w-12 rounded-full object-cover shadow-xs ring-1 ring-black/10 shrink-0"
                />
                <div className="text-xs leading-snug" style={{ color: uiTheme.textMuted }}>
                  <span className="block font-semibold" style={{ color: uiTheme.textPrimary }}>
                    Studios Star · Edición 5.5 Empresas &amp; Clásica
                  </span>
                  <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                    <a
                      href={OFFICIAL_DISCORD_INVITE_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-medium text-indigo-600 hover:underline"
                    >
                      <span>Unirse a Discord ({OFFICIAL_DISCORD_LABEL})</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                    <span>· Nequi {OFFICIAL_NEQUI_DISPLAY}</span>
                  </span>
                </div>
              </div>

              <h1 className="font-editorial text-4xl sm:text-[2.85rem] font-semibold tracking-tight leading-[1.06] text-balance">
                Cartas interactivas acompañadas de un salón de música clásica en vivo
              </h1>

              <p
                className="text-sm sm:text-base leading-relaxed max-w-lg"
                style={{ color: uiTheme.textMuted }}
              >
                Escucha 10 obras completas en piano de cola clásico de forma automática mientras
                diseñas cuadernillos, animas escenas con IA o editas clips gamer en 60 FPS.
              </p>

              {/* Modos de uso rápidos */}
              {onSelectUserMode && (
                <div className="space-y-2">
                  <span
                    className="block text-[11px] font-semibold tracking-wide"
                    style={{ color: uiTheme.textMuted }}
                  >
                    Modo de experiencia
                  </span>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                    {USER_EXPERIENCE_MODES.map((m) => {
                      const locked = m.id === 'gamer' && !hasProAccess;
                      const active = !locked && userMode === m.id;
                      return (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => {
                            if (locked) {
                              onOpenPlans?.();
                              return;
                            }
                            onSelectUserMode(m.id);
                          }}
                          style={{
                            backgroundColor: active ? uiTheme.accent : uiTheme.panelBg,
                            borderColor: active ? uiTheme.accent : uiTheme.border,
                            color: active ? '#FFFFFF' : uiTheme.textPrimary,
                          }}
                          className="rounded-xl border px-2.5 py-2 text-left text-[11px] font-semibold cursor-pointer transition-colors"
                        >
                          <span className="flex items-center justify-between gap-1 truncate">
                            <span className="truncate">{m.label.replace('Modo ', '')}</span>
                            {locked && (
                              <Lock
                                className="w-2.5 h-2.5 shrink-0"
                                style={{ color: uiTheme.accent }}
                              />
                            )}
                          </span>
                          <span
                            className="block text-[10px] font-normal truncate"
                            style={{ opacity: active ? 0.9 : 0.7 }}
                          >
                            {locked ? 'Star Pro' : m.badge}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Primary + Secondary CTAs */}
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={onStartWriting}
                  style={{ backgroundColor: uiTheme.accent }}
                  className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-white rounded-xl transition-opacity hover:opacity-90 whitespace-nowrap shrink-0 cursor-pointer shadow-sm"
                >
                  <span>{userMode === 'facil' ? 'Crear carta fácil' : 'Abrir taller de carta'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={onOpenTemplates}
                  style={{
                    backgroundColor: uiTheme.cardBg,
                    borderColor: uiTheme.border,
                    color: uiTheme.textPrimary,
                  }}
                  className="inline-flex items-center gap-2 px-4 py-3 text-sm font-medium rounded-xl border transition-opacity hover:opacity-85 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <BookOpen className="w-4 h-4" />
                  <span>{TOTAL_TEMPLATES_COUNT.toLocaleString('es-ES')} plantillas</span>
                </button>
              </div>
            </div>

            {/* Clean Hairline Studio Tools Dock */}
            <div style={{ borderColor: uiTheme.border }} className="pt-4 border-t space-y-3">
              <div
                className="flex items-center justify-between text-xs font-semibold"
                style={{ color: uiTheme.textMuted }}
              >
                <span>Herramientas del estudio</span>
                <span style={{ color: uiTheme.accent }}>Plan {activePlanLabel}</span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
                {(imageStudioEnabled || isAdmin) && onOpenImageStudio && (
                  <button
                    type="button"
                    onClick={onOpenImageStudio}
                    style={{
                      backgroundColor: uiTheme.panelBg,
                      borderColor: uiTheme.border,
                      color: uiTheme.textPrimary,
                    }}
                    className="flex items-center gap-2 px-3 py-2 rounded-xl border font-medium hover:opacity-85 cursor-pointer text-left"
                  >
                    <SlidersHorizontal
                      className="w-3.5 h-3.5 shrink-0"
                      style={{ color: uiTheme.accent }}
                    />
                    <span className="truncate">Estudio Imagen</span>
                  </button>
                )}

                {onOpenVideoStudio && (
                  <button
                    type="button"
                    onClick={onOpenVideoStudio}
                    style={{
                      backgroundColor: uiTheme.panelBg,
                      borderColor: uiTheme.border,
                      color: uiTheme.textPrimary,
                    }}
                    className="flex items-center gap-2 px-3 py-2 rounded-xl border font-medium hover:opacity-85 cursor-pointer text-left"
                  >
                    <Gamepad2 className="w-3.5 h-3.5 shrink-0" style={{ color: uiTheme.accent }} />
                    <span className="truncate">Clips y Video</span>
                  </button>
                )}

                {onOpenAnimationStudio && (
                  <button
                    type="button"
                    onClick={onOpenAnimationStudio}
                    style={{
                      backgroundColor: uiTheme.panelBg,
                      borderColor: uiTheme.border,
                      color: uiTheme.textPrimary,
                    }}
                    className="flex items-center gap-2 px-3 py-2 rounded-xl border font-medium hover:opacity-85 cursor-pointer text-left"
                  >
                    <Wand2 className="w-3.5 h-3.5 shrink-0" style={{ color: uiTheme.accent }} />
                    <span className="truncate">Animación IA</span>
                  </button>
                )}

                {onOpenFriends && (
                  <button
                    type="button"
                    onClick={onOpenFriends}
                    style={{
                      backgroundColor: uiTheme.panelBg,
                      borderColor: uiTheme.border,
                      color: uiTheme.textPrimary,
                    }}
                    className="flex items-center gap-2 px-3 py-2 rounded-xl border font-medium hover:opacity-85 cursor-pointer text-left"
                  >
                    <Users className="w-3.5 h-3.5 shrink-0" style={{ color: uiTheme.accent }} />
                    <span className="truncate">
                      Amigos{friendsCount > 0 ? ` (${friendsCount})` : ''}
                    </span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={onOpenCamera}
                  style={{
                    backgroundColor: uiTheme.panelBg,
                    borderColor: uiTheme.border,
                    color: uiTheme.textPrimary,
                  }}
                  className="flex items-center gap-2 px-3 py-2 rounded-xl border font-medium hover:opacity-85 cursor-pointer text-left"
                >
                  <Camera className="w-3.5 h-3.5 shrink-0" style={{ color: uiTheme.accent }} />
                  <span className="truncate">Cámara</span>
                </button>

                {onOpenConsultBot && (
                  <button
                    type="button"
                    onClick={onOpenConsultBot}
                    style={{
                      backgroundColor: uiTheme.panelBg,
                      borderColor: uiTheme.border,
                      color: uiTheme.textPrimary,
                    }}
                    className="flex items-center gap-2 px-3 py-2 rounded-xl border font-medium hover:opacity-85 cursor-pointer text-left"
                  >
                    <Bot className="w-3.5 h-3.5 shrink-0 text-indigo-600" />
                    <span className="truncate">Bot y Discord</span>
                  </button>
                )}

                <a
                  href={OFFICIAL_DISCORD_INVITE_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{
                    backgroundColor: uiTheme.panelBg,
                    borderColor: uiTheme.border,
                    color: uiTheme.textPrimary,
                  }}
                  className="flex items-center gap-2 px-3 py-2 rounded-xl border font-medium hover:opacity-85 text-left"
                >
                  <ExternalLink className="w-3.5 h-3.5 shrink-0 text-indigo-600" />
                  <span className="truncate">Unirse al canal</span>
                </a>

                {onOpenAiAlliance && (
                  <button
                    type="button"
                    onClick={onOpenAiAlliance}
                    style={{
                      backgroundColor: uiTheme.panelBg,
                      borderColor: uiTheme.border,
                      color: uiTheme.textPrimary,
                    }}
                    className="flex items-center gap-2 px-3 py-2 rounded-xl border font-medium hover:opacity-85 cursor-pointer text-left"
                  >
                    <Sparkles className="w-3.5 h-3.5 shrink-0" style={{ color: uiTheme.accent }} />
                    <span className="truncate">INCOGNIT IA</span>
                  </button>
                )}

                {onOpenEmpresas && (
                  <button
                    type="button"
                    onClick={onOpenEmpresas}
                    style={{
                      backgroundColor: uiTheme.panelBg,
                      borderColor: uiTheme.accent,
                      color: uiTheme.textPrimary,
                    }}
                    className="flex items-center gap-2 px-3 py-2 rounded-xl border font-semibold hover:opacity-85 cursor-pointer text-left"
                  >
                    <BriefcaseBusiness
                      className="w-3.5 h-3.5 shrink-0"
                      style={{ color: uiTheme.accent }}
                    />
                    <span className="truncate">Empresas</span>
                  </button>
                )}

                {onOpenPlans && (
                  <button
                    type="button"
                    onClick={onOpenPlans}
                    style={{
                      backgroundColor: uiTheme.panelBg,
                      borderColor: uiTheme.accent,
                      color: uiTheme.textPrimary,
                    }}
                    className="flex items-center gap-2 px-3 py-2 rounded-xl border font-semibold hover:opacity-85 cursor-pointer text-left"
                  >
                    <Crown className="w-3.5 h-3.5 shrink-0" style={{ color: uiTheme.accent }} />
                    <span className="truncate">Planes 5.5</span>
                  </button>
                )}

                {onOpenNotifications && (
                  <button
                    type="button"
                    onClick={onOpenNotifications}
                    style={{
                      backgroundColor: uiTheme.panelBg,
                      borderColor: unreadNotificationsCount > 0 ? uiTheme.accent : uiTheme.border,
                      color: uiTheme.textPrimary,
                    }}
                    className="flex items-center gap-2 px-3 py-2 rounded-xl border font-medium hover:opacity-85 cursor-pointer text-left"
                  >
                    <Bell className="w-3.5 h-3.5 shrink-0" style={{ color: uiTheme.accent }} />
                    <span className="truncate">
                      Avisos y Permisos
                      {unreadNotificationsCount > 0
                        ? ` (${unreadNotificationsCount})`
                        : pendingPermissionsCount > 0
                        ? ' (!)'
                        : ''}
                    </span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={onOpenTracking}
                  style={{
                    backgroundColor: uiTheme.panelBg,
                    borderColor: uiTheme.border,
                    color: uiTheme.textPrimary,
                  }}
                  className="flex items-center gap-2 px-3 py-2 rounded-xl border font-medium hover:opacity-85 cursor-pointer text-left"
                >
                  <Eye className="w-3.5 h-3.5 shrink-0" style={{ color: uiTheme.accent }} />
                  <span className="truncate">Mis cartas</span>
                </button>

                {isAdmin && onOpenAdmin && (
                  <button
                    type="button"
                    onClick={onOpenAdmin}
                    style={{
                      backgroundColor: uiTheme.panelBg,
                      borderColor: uiTheme.accent,
                      color: uiTheme.accent,
                    }}
                    className="flex items-center gap-2 px-3 py-2 rounded-xl border font-semibold hover:opacity-85 cursor-pointer text-left"
                  >
                    <Shield className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">Panel Admin</span>
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 pt-1 text-xs">
                <PWAInstallButton
                  studioThemeId={studioThemeId}
                  customColors={customColors}
                  variant="inline"
                />
                {!isAndroidApp && (
                  <a
                    href="/downloads/StudiosStar.apk"
                    download="StudiosStar.apk"
                    style={{ color: uiTheme.textMuted }}
                    className="inline-flex items-center gap-1.5 hover:underline cursor-pointer whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5" style={{ color: uiTheme.accent }} />
                    <span>Descargar APK Android</span>
                  </a>
                )}
              </div>
            </div>
          </div>

          {/* Right Column: Quick Classical Bar + Tactile Live Dossier Preview */}
          <div className="lg:col-span-7 flex flex-col gap-4">
            {/* Compact Classical Quick-Listen Strip above Dossier */}
            <div
              style={{
                backgroundColor: uiTheme.panelBg,
                borderColor: uiTheme.border,
              }}
              className="rounded-2xl border px-4 py-3 flex flex-wrap items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3 min-w-0 flex-1">
                <button
                  type="button"
                  onClick={onClassicalTogglePlay}
                  aria-label={
                    classicalSnapshot.isPlaying
                      ? 'Pausar música clásica'
                      : 'Reproducir música clásica'
                  }
                  style={{ backgroundColor: uiTheme.accent }}
                  className="h-10 w-10 rounded-xl text-white flex items-center justify-center shrink-0 cursor-pointer hover:opacity-90 transition-opacity"
                >
                  {classicalSnapshot.isPlaying ? (
                    <Pause className="w-4 h-4" />
                  ) : (
                    <Play className="w-4 h-4 ml-0.5" />
                  )}
                </button>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-xs font-semibold truncate">
                    <Music className="w-3.5 h-3.5 shrink-0" style={{ color: uiTheme.accent }} />
                    <span className="truncate">{currentTrack.title}</span>
                  </div>
                  <div
                    className="text-[11px] truncate font-mono-tabular"
                    style={{ color: uiTheme.textMuted }}
                  >
                    {currentTrack.composer} ·{' '}
                    {classicalSnapshot.isPlaying
                      ? 'Piano clásico en vivo'
                      : classicalSnapshot.autoPlayPending
                      ? 'Inicio automático listo'
                      : currentTrack.opus}{' '}
                    · {formatClockSeconds(classicalSnapshot.elapsedSec)} /{' '}
                    {formatClockSeconds(classicalSnapshot.durationSec)}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => onClassicalPlayTrack(0)}
                  style={{
                    backgroundColor:
                      classicalSnapshot.trackIndex === 0 && classicalSnapshot.isPlaying
                        ? uiTheme.accent
                        : uiTheme.softControlBg,
                    color:
                      classicalSnapshot.trackIndex === 0 && classicalSnapshot.isPlaying
                        ? '#FFFFFF'
                        : uiTheme.textPrimary,
                  }}
                  className="px-2.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer hover:opacity-85 whitespace-nowrap shrink-0"
                >
                  Für Elise
                </button>
                <button
                  type="button"
                  onClick={() => onClassicalPlayTrack(1)}
                  style={{
                    backgroundColor:
                      classicalSnapshot.trackIndex === 1 && classicalSnapshot.isPlaying
                        ? uiTheme.accent
                        : uiTheme.softControlBg,
                    color:
                      classicalSnapshot.trackIndex === 1 && classicalSnapshot.isPlaying
                        ? '#FFFFFF'
                        : uiTheme.textPrimary,
                  }}
                  className="px-2.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer hover:opacity-85 whitespace-nowrap shrink-0"
                >
                  Marcha Turca
                </button>
                <button
                  type="button"
                  onClick={onClassicalNext}
                  aria-label="Siguiente obra clásica"
                  style={{
                    backgroundColor: uiTheme.softControlBg,
                    color: uiTheme.textPrimary,
                  }}
                  className="p-2 rounded-lg cursor-pointer hover:opacity-85 shrink-0"
                >
                  <SkipForward className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Live Dossier Preview */}
            <div
              style={{
                backgroundColor: uiTheme.panelBg,
                borderColor: uiTheme.border,
              }}
              className="flex-1 rounded-2xl border overflow-hidden flex flex-col shadow-sm"
            >
              <div
                style={{ borderColor: uiTheme.border }}
                className="px-5 py-3.5 border-b flex flex-wrap items-center justify-between gap-3"
              >
                <div className="text-xs" style={{ color: uiTheme.textMuted }}>
                  <span className="font-semibold" style={{ color: uiTheme.textPrimary }}>
                    Vista previa en vivo
                  </span>
                  <span aria-hidden="true"> · </span>
                  <span className="font-mono-tabular">{pageCount} páginas interactivas</span>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {CURATED_QUICK_STYLES.map((st) => {
                    const locked = st.id === 'gamer_clip' && !hasProAccess;
                    const active =
                      !locked &&
                      letter.paperTheme === st.paperTheme &&
                      letter.fontFamily === st.fontFamily &&
                      letter.borderDecoration === st.borderDecoration;
                    return (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => {
                          if (locked) {
                            onOpenPlans?.();
                            return;
                          }
                          onApplyQuickStyle(st.id);
                        }}
                        style={{
                          backgroundColor: active ? uiTheme.accent : uiTheme.softControlBg,
                          color: active ? '#FFFFFF' : uiTheme.textPrimary,
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-lg hover:opacity-85 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                        title={locked ? 'Estilo exclusivo de Star Pro' : undefined}
                      >
                        {locked && (
                          <Lock className="w-3 h-3 shrink-0" style={{ color: uiTheme.accent }} />
                        )}
                        <span>{st.label}</span>
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    onClick={onOpenDesign}
                    style={{ color: uiTheme.accent }}
                    className="px-2.5 py-1 text-xs font-semibold hover:underline whitespace-nowrap shrink-0 cursor-pointer inline-flex items-center gap-1"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Personalizar</span>
                  </button>
                </div>
              </div>

              <div className="flex-1 flex items-center justify-center">
                <EnvelopeStage
                  letter={letter}
                  isOpen={isPreviewOpen}
                  onOpenChange={onPreviewOpenChange}
                  isPlayingMelody={isPlayingMelody}
                  onToggleMelody={onToggleMelody}
                  onStartMelodyIfConfigured={onStartMelodyIfConfigured}
                  videoObjectUrl={videoObjectUrl}
                  compactContainer
                  activePageIndex={activePageIndex}
                  onPageChange={onPageChange}
                />
              </div>
            </div>
          </div>
        </section>

        {/* Full-Width Section: Salón de Música Clásica (10 Obras Maestras) */}
        <section
          aria-label="Salón de música clásica"
          style={{
            backgroundColor: uiTheme.panelBg,
            borderColor: uiTheme.border,
          }}
          className="rounded-2xl border p-6 sm:p-8 space-y-6"
        >
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5 pb-5 border-b" style={{ borderColor: uiTheme.border }}>
            <div className="space-y-1.5">
              <div className="text-xs font-medium" style={{ color: uiTheme.textMuted }}>
                <span>Salón de concierto 5.5</span>
                <span aria-hidden="true"> · </span>
                <span>Piano de cola clásico</span>
                <span aria-hidden="true"> · </span>
                <span>Reproducción automática continua</span>
              </div>
              <h2 className="font-editorial text-2xl sm:text-3xl font-semibold tracking-tight">
                Música Clásica de Salón
              </h2>
              <p className="text-xs sm:text-sm" style={{ color: uiTheme.textMuted }}>
                Las 10 obras completas suenan en piano clásico una tras otra sin necesidad de
                presionar botones.
              </p>
            </div>

            {/* Active Concert Transport Bar */}
            <div className="flex flex-col sm:flex-row sm:items-center gap-4 lg:min-w-[440px]">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onClassicalPrev}
                  aria-label="Obra anterior"
                  style={{
                    backgroundColor: uiTheme.softControlBg,
                    color: uiTheme.textPrimary,
                  }}
                  className="p-2.5 rounded-xl cursor-pointer hover:opacity-85 shrink-0"
                >
                  <SkipBack className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={onClassicalTogglePlay}
                  style={{ backgroundColor: uiTheme.accent }}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold text-white cursor-pointer hover:opacity-90 whitespace-nowrap shrink-0"
                >
                  {classicalSnapshot.isPlaying ? (
                    <>
                      <Pause className="w-4 h-4" />
                      <span>Pausar</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-4 h-4" />
                      <span>Reproducir</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={onClassicalNext}
                  aria-label="Obra siguiente"
                  style={{
                    backgroundColor: uiTheme.softControlBg,
                    color: uiTheme.textPrimary,
                  }}
                  className="p-2.5 rounded-xl cursor-pointer hover:opacity-85 shrink-0"
                >
                  <SkipForward className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={onClassicalToggleLoop}
                  title={
                    classicalSnapshot.loopMode === 'single'
                      ? 'Repitiendo obra actual'
                      : 'Reproducción continua del repertorio'
                  }
                  style={{
                    backgroundColor:
                      classicalSnapshot.loopMode === 'single'
                        ? uiTheme.accent
                        : uiTheme.softControlBg,
                    color:
                      classicalSnapshot.loopMode === 'single'
                        ? '#FFFFFF'
                        : uiTheme.textPrimary,
                  }}
                  className="p-2.5 rounded-xl cursor-pointer hover:opacity-85 shrink-0"
                >
                  {classicalSnapshot.loopMode === 'single' ? (
                    <Repeat1 className="w-4 h-4" />
                  ) : (
                    <Repeat className="w-4 h-4" />
                  )}
                </button>
              </div>

              <div className="flex items-center gap-2.5 flex-1 min-w-[140px]">
                <Volume2 className="w-4 h-4 shrink-0" style={{ color: uiTheme.textMuted }} />
                <input
                  type="range"
                  aria-label="Volumen del salón clásico"
                  min={0}
                  max={100}
                  value={classicalSnapshot.volume}
                  onChange={(e) => onClassicalVolumeChange(Number(e.target.value))}
                  style={{ accentColor: uiTheme.accent }}
                  className="w-full cursor-pointer"
                />
                <span
                  className="font-mono-tabular text-xs w-9 text-right shrink-0"
                  style={{ color: uiTheme.textMuted }}
                >
                  {classicalSnapshot.volume}%
                </span>
              </div>
            </div>
          </div>

          {/* Real-time progress line for current classical piece */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs gap-2">
              <span className="font-medium truncate">
                {currentTrack.number}. {currentTrack.title} ·{' '}
                <span style={{ color: uiTheme.textMuted }}>
                  {currentTrack.composer} ({currentTrack.year}) · {currentTrack.instrumentLabel}
                </span>
              </span>
              <span
                className="font-mono-tabular shrink-0"
                style={{ color: uiTheme.textMuted }}
              >
                {formatClockSeconds(classicalSnapshot.elapsedSec)} /{' '}
                {formatClockSeconds(classicalSnapshot.durationSec)}
              </span>
            </div>
            <div
              style={{ backgroundColor: uiTheme.softControlBg }}
              className="h-1.5 w-full rounded-sm overflow-hidden"
            >
              <div
                style={{
                  width: `${Math.max(2, classicalSnapshot.progressPct)}%`,
                  backgroundColor: uiTheme.accent,
                }}
                className="h-full transition-all duration-300"
              />
            </div>
          </div>

          {/* 10 Classical Pieces Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8">
            {CLASSICAL_PLAYLIST.map((piece, idx) => {
              const isSelected = classicalSnapshot.trackIndex === idx;
              const isTrackPlaying = isSelected && classicalSnapshot.isPlaying;
              return (
                <button
                  key={piece.id}
                  type="button"
                  onClick={() => {
                    if (isSelected) {
                      onClassicalTogglePlay();
                    } else {
                      onClassicalPlayTrack(idx);
                    }
                  }}
                  style={{
                    borderColor: uiTheme.border,
                    backgroundColor: isSelected ? uiTheme.softControlBg : 'transparent',
                  }}
                  className="flex items-center justify-between gap-3 py-3.5 px-3 border-b text-left cursor-pointer hover:opacity-85 transition-colors rounded-lg"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <span
                      style={{
                        color: isSelected ? uiTheme.accent : uiTheme.textMuted,
                      }}
                      className="w-7 text-center font-mono-tabular text-xs font-semibold shrink-0 flex items-center justify-center"
                    >
                      {isTrackPlaying ? (
                        <Pause className="w-3.5 h-3.5" />
                      ) : isSelected ? (
                        <Play className="w-3.5 h-3.5" />
                      ) : (
                        piece.number
                      )}
                    </span>
                    <div className="min-w-0">
                      <span
                        className="block text-sm font-semibold truncate"
                        style={{ color: isSelected ? uiTheme.accent : uiTheme.textPrimary }}
                      >
                        {piece.title}
                      </span>
                      <span
                        className="block text-xs truncate"
                        style={{ color: uiTheme.textMuted }}
                      >
                        {piece.composer} · {piece.opus} · {piece.period}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <span
                      className="font-mono-tabular text-xs"
                      style={{ color: uiTheme.textMuted }}
                    >
                      {formatClockSeconds(piece.durationSec)}
                    </span>
                    <span
                      style={{
                        color: isSelected ? uiTheme.accent : uiTheme.textPrimary,
                      }}
                      className="text-xs font-semibold whitespace-nowrap hidden sm:inline"
                    >
                      {isTrackPlaying ? 'Pausar' : 'Escuchar'}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Studio Theme, Navidad & App Typography Bar */}
        <section
          style={{
            backgroundColor: uiTheme.panelBg,
            borderColor: uiTheme.border,
          }}
          className="rounded-2xl border p-5 sm:p-6 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="inline-flex items-center gap-2 text-xs font-semibold">
              <Palette className="w-4 h-4" style={{ color: uiTheme.accent }} />
              <span>Ambiente, Modo Navidad y Tipografía de la app</span>
            </span>
            <div className="flex flex-wrap items-center gap-4">
              {onToggleNavidadSnow && (
                <button
                  type="button"
                  onClick={() => onToggleNavidadSnow(!navidadSnow)}
                  style={{
                    color: navidadSnow ? uiTheme.accent : uiTheme.textMuted,
                  }}
                  className="inline-flex items-center gap-1.5 text-xs font-medium hover:underline cursor-pointer whitespace-nowrap"
                >
                  <Snowflake className="w-3.5 h-3.5" />
                  <span>{navidadSnow ? 'Nieve navideña activa' : 'Activar nieve'}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => onSelectStudioTheme('personalizado')}
                style={{ color: uiTheme.accent }}
                className="text-xs font-medium hover:underline cursor-pointer whitespace-nowrap"
              >
                {studioThemeId === 'personalizado' ? 'Ocultar tonos' : 'Personalizar colores'}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2">
            {(Object.keys(STUDIO_THEMES) as Exclude<StudioThemeId, 'personalizado'>[]).map(
              (id) => {
                const t = STUDIO_THEMES[id];
                const requiredTier =
                  id === 'ano_nuevo' || id === 'medianoche'
                    ? 'elite'
                    : id === 'gamer_oled'
                    ? 'pro'
                    : null;
                const locked =
                  requiredTier === 'elite'
                    ? !hasEliteAccess
                    : requiredTier === 'pro'
                    ? !hasProAccess
                    : false;
                const active = !locked && studioThemeId === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      if (locked) {
                        onOpenPlans?.();
                        return;
                      }
                      onSelectStudioTheme(id);
                    }}
                    style={{
                      backgroundColor: t.panelBg,
                      borderColor: active ? uiTheme.accent : t.border,
                      color: t.textPrimary,
                    }}
                    className="flex items-center gap-2 px-2.5 py-2 rounded-xl border text-xs font-medium transition-transform active:scale-95 cursor-pointer"
                    title={
                      locked
                        ? `Tema exclusivo de ${requiredTier === 'elite' ? 'Star Elite' : 'Star Pro'}`
                        : undefined
                    }
                  >
                    <span
                      aria-hidden="true"
                      style={{ backgroundColor: t.accent }}
                      className="h-3 w-3 rounded-full shrink-0 ring-1 ring-black/10"
                    />
                    <span className="truncate flex-1 text-left">{t.name.split(' ')[0]}</span>
                    {locked && <Lock className="w-3 h-3 shrink-0" style={{ color: t.accent }} />}
                  </button>
                );
              }
            )}
          </div>

          {onSelectAppUiFont && (
            <div
              className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t"
              style={{ borderColor: uiTheme.border }}
            >
              <span
                className="inline-flex items-center gap-1.5 text-xs font-semibold"
                style={{ color: uiTheme.textMuted }}
              >
                <Type className="w-3.5 h-3.5" style={{ color: uiTheme.accent }} />
                <span>Fuente de letra de la aplicación</span>
              </span>
              <select
                aria-label="Fuente de letra de la aplicación"
                value={appUiFontId}
                onChange={(e) => {
                  const nextFont = e.target.value as AppUiFontId;
                  if (
                    nextFont !== 'plus_jakarta' &&
                    nextFont !== 'zen_maru' &&
                    !hasProAccess
                  ) {
                    onOpenPlans?.();
                    return;
                  }
                  onSelectAppUiFont(nextFont);
                }}
                style={{
                  backgroundColor: uiTheme.cardBg,
                  borderColor: uiTheme.border,
                  color: uiTheme.textPrimary,
                }}
                className="rounded-lg border px-3 py-1.5 text-xs font-medium focus:outline-none cursor-pointer"
              >
                {APP_UI_FONTS.map((f) => {
                  const fontLocked =
                    f.id !== 'plus_jakarta' && f.id !== 'zen_maru' && !hasProAccess;
                  return (
                    <option key={f.id} value={f.id}>
                      {fontLocked ? `${f.name} · Star Pro` : f.name}
                    </option>
                  );
                })}
              </select>
            </div>
          )}

          {studioThemeId === 'personalizado' && (
            <div
              className="grid grid-cols-2 sm:grid-cols-5 gap-2 pt-3 border-t"
              style={{ borderColor: uiTheme.border }}
            >
              {(
                [
                  { key: 'accent', label: 'Acento' },
                  { key: 'appBg', label: 'Fondo' },
                  { key: 'panelBg', label: 'Paneles' },
                  { key: 'cardBg', label: 'Tarjetas' },
                  { key: 'textPrimary', label: 'Texto' },
                ] as const
              ).map((item) => (
                <label
                  key={item.key}
                  style={{ backgroundColor: uiTheme.cardBg, borderColor: uiTheme.border }}
                  className="flex items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-[11px] cursor-pointer"
                >
                  <span className="truncate font-medium">{item.label}</span>
                  <input
                    type="color"
                    value={customColors[item.key]}
                    onChange={(e) =>
                      onUpdateCustomColors({ ...customColors, [item.key]: e.target.value })
                    }
                    className="h-5 w-6 cursor-pointer rounded border-0 bg-transparent p-0"
                  />
                </label>
              ))}
            </div>
          )}
        </section>

        {/* Full-Width 4-Column Feature Row with Crisp Hairlines */}
        <section
          style={{ borderColor: uiTheme.border, backgroundColor: uiTheme.panelBg }}
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x rounded-2xl border overflow-hidden"
        >
          {[
            {
              icon: FileStack,
              num: '01',
              title: 'Archivo interactivo',
              desc: 'Organiza capítulos, citas destacadas, sobres secretos, fotografías y botones canjeables.',
            },
            {
              icon: Music,
              num: '02',
              title: 'Salón clásico y video',
              desc: 'Reproduce 10 obras clásicas en inicio, edita retratos o captura clips gamer con sonido EQ.',
            },
            {
              icon: Users,
              num: '03',
              title: 'Comunidad y Bot Discord',
              desc: `Únete a ${OFFICIAL_DISCORD_LABEL} para recibir novedades, avisos de mantenimiento y soporte del bot al instante.`,
              href: OFFICIAL_DISCORD_INVITE_URL,
            },
            {
              icon: Bot,
              num: '04',
              title: 'Autopilot Nequi',
              desc: 'Validación inteligente de comprobantes Nequi y moderación automática mientras el admin no está.',
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.num}
                style={{ borderColor: uiTheme.border }}
                className="p-5 sm:p-6 space-y-2.5"
              >
                <div className="flex items-center justify-between">
                  <span
                    className="font-mono-tabular text-xs font-semibold tracking-widest"
                    style={{ color: uiTheme.accent }}
                  >
                    {item.num}
                  </span>
                  <Icon className="w-4 h-4" style={{ color: uiTheme.textMuted }} />
                </div>
                <h2 className="font-editorial text-xl font-semibold leading-snug">{item.title}</h2>
                <p className="text-xs leading-relaxed" style={{ color: uiTheme.textMuted }}>
                  {item.desc}
                </p>
                {item.href && (
                  <a
                    href={item.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:underline pt-0.5"
                  >
                    <span>Unirse al canal</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>
            );
          })}
        </section>
      </div>

      {/* Editorial Footer */}
      <footer
        style={{ borderColor: uiTheme.border, color: uiTheme.textMuted }}
        className="border-t px-6 py-5 text-xs"
      >
        <div className="mx-auto max-w-[1380px] flex flex-wrap items-center justify-between gap-4">
          <span>
            Studios Star · Edición 5.5 Empresas &amp; Clásica · Taller digital de cartas y campañas
          </span>
          <div className="flex items-center gap-5">
            <a
              href={OFFICIAL_DISCORD_INVITE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-medium text-indigo-600 hover:underline"
            >
              <span>Canal Discord</span>
              <ExternalLink className="w-3 h-3" />
            </a>
            {onOpenConsultBot && (
              <button
                type="button"
                onClick={onOpenConsultBot}
                className="hover:underline cursor-pointer"
                style={{ color: uiTheme.textPrimary }}
              >
                Bot de Consultas
              </button>
            )}
            <button
              type="button"
              onClick={onOpenTerms}
              className="hover:underline cursor-pointer"
              style={{ color: uiTheme.textPrimary }}
            >
              Términos y Condiciones
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
};
