import React, { useMemo, useRef, useState } from 'react';
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  ArrowDown,
  ArrowUp,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Clock,
  CloudUpload,
  Copy,
  Crown,
  FileText,
  Film,
  KeyRound,
  Layers,
  Lock,
  Mic,
  Music,
  Palette,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Search,
  Send,
  Shuffle,
  Sparkles,
  Stamp,
  Trash2,
  Undo2,
  Upload,
  Wand2,
} from 'lucide-react';
import {
  hasPlanAccess,
  isTemplateFreeInBasico,
  PlanId,
  STUDIO_PLANS,
} from '../data/plans';
import {
  APP_UI_FONTS,
  AMBIENT_EFFECTS,
  AMBIENT_INTENSITIES,
  ANIMATION_SPEEDS,
  BORDER_DECORATIONS,
  CURATED_QUICK_STYLES,
  DEFAULT_LETTER,
  DEFAULT_SOUND_SETTINGS,
  DIVIDER_DECORATIONS,
  ENTRY_ANIMATIONS,
  FONT_OPTIONS,
  FONT_SIZE_OPTIONS,
  INTERACTIVE_BUTTON_PRESETS,
  MELODIES,
  PAGE_TRANSITION_OPTIONS,
  PAPER_TEXTURES,
  PAPER_THEMES,
  resolveStudioTheme,
  SEAL_COLORS,
  SEAL_EMBLEMS,
  SOUND_AMBIENT_LAYERS,
  STICKER_MOTIONS,
  STUDIO_THEMES,
  USER_EXPERIENCE_MODES,
  VOUCHER_ICON_OPTIONS,
  VOUCHER_QUICK_PRESETS,
  VOUCHER_THEME_OPTIONS,
} from '../data/presets';
import {
  buildTemplateByGlobalIndex,
  EXCLUSIVE_ELITE_TEMPLATES,
  EXCLUSIVE_PRO_TEMPLATES,
  queryTemplates,
  TEMPLATE_CATEGORIES,
  TemplateTierFilter,
  TOTAL_TEMPLATES_COUNT,
} from '../data/templateCatalog';
import {
  AmbientEffectId,
  AmbientIntensityId,
  AnimationSettings,
  AnimationSpeedId,
  AppUiFontId,
  BorderDecorationId,
  CustomStudioColors,
  DividerDecorationId,
  EntryAnimationId,
  ExclusiveAtmosphereId,
  ExclusiveTemplateSuite,
  ExclusiveTimelineEvent,
  FontFamilyId,
  FontRegion,
  FontSizeId,
  InteractiveButtonItem,
  InteractiveButtonKind,
  LetterData,
  LetterLineSpacing,
  LetterPage,
  LetterTextAlign,
  MelodyId,
  PageTransitionId,
  PaperTextureId,
  PaperThemeId,
  PlacedSticker,
  QuickStyleId,
  SealColorId,
  SealEmblemId,
  SoundAmbientLayerId,
  SoundMixSettings,
  StickerKind,
  StickerMotionId,
  StickerPositionId,
  StickerSizeId,
  StudioThemeId,
  UserExperienceMode,
  VoucherIconId,
  VoucherThemeId,
} from '../types/letter';
import { parseSpotifyUrl, parseYouTubeUrl } from '../utils/musicEmbed';
import { resolveLetterPages } from '../utils/share';
import { type AiMode } from './AiAssistantPanel';
import { LetterBorderOverlay, OrnamentalDivider } from './LetterDecorations';
import { MediaStudioPanel } from './MediaStudioPanel';
import { STICKER_CATALOG, STICKER_POSITIONS, STICKER_SIZES, StickerGraphic } from './Stickers';
import { WaxSeal } from './WaxSeal';

export type EditorTab = 'redactar' | 'diseno' | 'plantillas';
type ContentSubTab = 'portada' | 'paginas' | 'multimedia' | 'extras';
type DesignSubTab = 'papel' | 'lacre' | 'musica' | 'app';

interface StudioEditorProps {
  letter: LetterData;
  onChange: (updated: LetterData) => void;
  activeTab: EditorTab;
  onTabChange: (tab: EditorTab) => void;
  isPreviewOpen: boolean;
  onPreviewOpenChange: (open: boolean) => void;
  isPlayingMelody: boolean;
  onPreviewMelody: (melodyId: MelodyId) => void;
  studioThemeId: StudioThemeId;
  customColors: CustomStudioColors;
  onSelectStudioTheme: (id: StudioThemeId) => void;
  onUpdateCustomColors: (colors: CustomStudioColors) => void;
  videoObjectUrl: string | null;
  onUploadVideo: (file: File) => void;
  onRemoveVideo: () => void;
  audioObjectUrl: string | null;
  onUploadAudio: (file: File) => void;
  onRemoveAudio: () => void;
  onReplayAnimation: () => void;
  onOpenCamera: () => void;
  activeRemoteId: string | null;
  onSyncRemoteLetter: () => Promise<void>;
  onDetachRemoteLetter: () => void;
  activePageIndex?: number;
  onPageChange?: (idx: number) => void;
  canUndo?: boolean;
  onUndo?: () => void;
  onOpenAiAssistant?: (preferredMode?: AiMode) => void;
  onApplyQuickStyle?: (preset: QuickStyleId) => void;
  onOpenVideoStudio?: () => void;
  planId?: PlanId;
  isAdmin?: boolean;
  onOpenPlans?: () => void;
  userMode?: UserExperienceMode;
  onSelectUserMode?: (mode: UserExperienceMode) => void;
  appUiFontId?: AppUiFontId;
  onSelectAppUiFont?: (fontId: AppUiFontId) => void;
  navidadSnow?: boolean;
  onToggleNavidadSnow?: (enabled: boolean) => void;
  onUpdateSoundSettings?: (patch: Partial<SoundMixSettings>) => void;
}

const TEMPLATES_PER_PAGE = 8;

export const StudioEditor: React.FC<StudioEditorProps> = ({
  letter,
  onChange,
  activeTab,
  onTabChange,
  isPreviewOpen,
  onPreviewOpenChange,
  isPlayingMelody,
  onPreviewMelody,
  studioThemeId,
  customColors,
  onSelectStudioTheme,
  onUpdateCustomColors,
  videoObjectUrl,
  onUploadVideo,
  onRemoveVideo,
  audioObjectUrl,
  onUploadAudio,
  onRemoveAudio,
  onReplayAnimation,
  onOpenCamera,
  activeRemoteId,
  onSyncRemoteLetter,
  onDetachRemoteLetter,
  activePageIndex = 0,
  onPageChange,
  canUndo = false,
  onUndo,
  onOpenAiAssistant,
  onApplyQuickStyle,
  onOpenVideoStudio,
  planId = 'basico',
  isAdmin = false,
  onOpenPlans,
  userMode = 'editorial',
  onSelectUserMode,
  appUiFontId = 'plus_jakarta',
  onSelectAppUiFont,
  navidadSnow = false,
  onToggleNavidadSnow,
  onUpdateSoundSettings,
}) => {
  const hasProAccess = hasPlanAccess(planId, 'pro', isAdmin);
  const hasEliteAccess = hasPlanAccess(planId, 'elite', isAdmin);
  const uiTheme = resolveStudioTheme(studioThemeId, customColors);
  const audioInputRef = useRef<HTMLInputElement | null>(null);

  const [contentSubTab, setContentSubTab] = useState<ContentSubTab>('paginas');
  const [designSubTab, setDesignSubTab] = useState<DesignSubTab>('papel');
  const [savingRemote, setSavingRemote] = useState(false);
  const [remoteSavedNotice, setRemoteSavedNotice] = useState(false);
  const [templateSearch, setTemplateSearch] = useState('');
  const [templateCategory, setTemplateCategory] = useState('Todas');
  const [templateTierFilter, setTemplateTierFilter] = useState<TemplateTierFilter>('all');
  const [templatePage, setTemplatePage] = useState(1);
  const [fontRegionFilter, setFontRegionFilter] = useState<'todas' | FontRegion>('todas');
  const [stickerCategoryFilter, setStickerCategoryFilter] = useState<string>('Todos');

  const hasVideoActive = Boolean(letter.videoEdits.hasVideo && videoObjectUrl);
  const resolvedPages = useMemo(
    () => resolveLetterPages(letter, hasVideoActive),
    [letter, hasVideoActive]
  );
  const safePageIdx = Math.max(0, Math.min(resolvedPages.length - 1, activePageIndex));
  const editingPage = resolvedPages[safePageIdx] ?? resolvedPages[0];

  const templateResults = useMemo(
    () =>
      queryTemplates({
        category: templateCategory,
        search: templateSearch,
        page: templatePage,
        pageSize: TEMPLATES_PER_PAGE,
        tierFilter: templateTierFilter,
      }),
    [templateCategory, templateSearch, templatePage, templateTierFilter]
  );

  const visibleFonts = useMemo(() => {
    if (fontRegionFilter === 'todas') return FONT_OPTIONS;
    return FONT_OPTIONS.filter((f) => f.region === fontRegionFilter);
  }, [fontRegionFilter]);

  const visibleStickers = useMemo(() => {
    if (stickerCategoryFilter === 'Todos') return STICKER_CATALOG;
    return STICKER_CATALOG.filter((s) => s.category === stickerCategoryFilter);
  }, [stickerCategoryFilter]);

  const updateField = <K extends keyof LetterData>(key: K, value: LetterData[K]) => {
    onChange({ ...letter, [key]: value });
  };

  const updateAnimation = (patch: Partial<AnimationSettings>) => {
    onChange({
      ...letter,
      animation: { ...letter.animation, ...patch },
    });
  };

  const currentSoundSettings: SoundMixSettings = {
    ...DEFAULT_SOUND_SETTINGS,
    ...(letter.soundSettings ?? {}),
  };

  const handlePatchSound = (patch: Partial<SoundMixSettings>) => {
    if (onUpdateSoundSettings) {
      onUpdateSoundSettings(patch);
      return;
    }
    onChange({
      ...letter,
      soundSettings: {
        ...currentSoundSettings,
        ...patch,
      },
    });
  };

  const updateExclusiveSuite = (patch: Partial<ExclusiveTemplateSuite>) => {
    onChange({
      ...letter,
      exclusiveSuite: {
        ...(letter.exclusiveSuite ?? {}),
        ...patch,
      },
    });
  };

  const handleAddTimelineEvent = () => {
    const currentTimeline = letter.exclusiveSuite?.timeline ?? {
      title: 'Hitos de nuestra historia',
      events: [],
    };
    if (currentTimeline.events.length >= 6) return;
    const nextNum = currentTimeline.events.length + 1;
    const newEvent: ExclusiveTimelineEvent = {
      id: `ev-${Date.now()}`,
      date: `Hito 0${nextNum}`,
      title: 'Nuevo recuerdo compartido',
      detail: 'Describe brevemente este momento especial.',
    };
    updateExclusiveSuite({
      timeline: {
        title: currentTimeline.title || 'Hitos de nuestra historia',
        events: [...currentTimeline.events, newEvent],
      },
    });
  };

  const handleUpdateTimelineEvent = (
    eventId: string,
    field: 'date' | 'title' | 'detail',
    value: string
  ) => {
    const currentTimeline = letter.exclusiveSuite?.timeline;
    if (!currentTimeline) return;
    updateExclusiveSuite({
      timeline: {
        ...currentTimeline,
        events: currentTimeline.events.map((ev) =>
          ev.id === eventId ? { ...ev, [field]: value } : ev
        ),
      },
    });
  };

  const handleRemoveTimelineEvent = (eventId: string) => {
    const currentTimeline = letter.exclusiveSuite?.timeline;
    if (!currentTimeline) return;
    const nextEvents = currentTimeline.events.filter((ev) => ev.id !== eventId);
    updateExclusiveSuite({
      timeline:
        nextEvents.length > 0
          ? { ...currentTimeline, events: nextEvents }
          : undefined,
    });
  };

  // Multi-page helpers (materialize resolvedPages cleanly if user starts from a single-body template)
  const getMaterializedPages = (): LetterPage[] =>
    resolvedPages.map((p, idx) => ({
      id: p.id.startsWith('auto-') ? `page-${idx + 1}` : p.id,
      title: p.title,
      heading: p.heading,
      body: p.body,
      pullQuote: p.pullQuote,
      includeMedia: p.includeMedia,
      includeExtras: p.includeExtras,
    }));

  const handleUpdatePage = (idx: number, patch: Partial<LetterPage>) => {
    const nextPages = getMaterializedPages().map((p, i) =>
      i === idx ? { ...p, ...patch } : p
    );
    const updated: LetterData = {
      ...letter,
      pages: nextPages,
    };
    if (idx === 0 && typeof patch.body === 'string') {
      updated.body = patch.body;
    }
    onChange(updated);
  };

  const handleAddPage = () => {
    const current = getMaterializedPages();
    if (current.length >= 6) return;
    const nextNum = current.length + 1;
    const newPage: LetterPage = {
      id: `page-${Date.now()}`,
      title: `Capítulo ${nextNum}`,
      heading: `Un detalle más (${nextNum})`,
      body: 'Escribe aquí un nuevo capítulo, anécdota o dedicatoria especial.',
      includeMedia: false,
      includeExtras: false,
    };
    const nextPages = [...current, newPage];
    onChange({ ...letter, pages: nextPages });
    onPageChange?.(nextPages.length - 1);
    onPreviewOpenChange(true);
  };

  const handleRemovePage = (idx: number) => {
    const current = getMaterializedPages();
    if (current.length <= 1) return;
    const nextPages = current.filter((_, i) => i !== idx);
    onChange({
      ...letter,
      body: nextPages[0]?.body ?? letter.body,
      pages: nextPages,
    });
    onPageChange?.(Math.max(0, Math.min(nextPages.length - 1, idx - (idx === safePageIdx ? 1 : 0))));
  };

  const handleMovePage = (idx: number, direction: -1 | 1) => {
    const current = getMaterializedPages();
    const target = idx + direction;
    if (target < 0 || target >= current.length) return;
    const nextPages = [...current];
    const [moved] = nextPages.splice(idx, 1);
    nextPages.splice(target, 0, moved);
    onChange({
      ...letter,
      body: nextPages[0]?.body ?? letter.body,
      pages: nextPages,
    });
    onPageChange?.(target);
  };

  const handleAddSecretNote = () => {
    if (letter.secretNotes.length >= 3) return;
    const nextIndex = letter.secretNotes.length + 1;
    updateField('secretNotes', [
      ...letter.secretNotes,
      {
        id: `note-${Date.now()}`,
        label: `Nota secreta 0${nextIndex}`,
        content: '',
      },
    ]);
  };

  const handleUpdateSecretNote = (id: string, field: 'label' | 'content', value: string) => {
    updateField(
      'secretNotes',
      letter.secretNotes.map((n) => (n.id === id ? { ...n, [field]: value } : n))
    );
  };

  const handleRemoveSecretNote = (id: string) => {
    updateField(
      'secretNotes',
      letter.secretNotes.filter((n) => n.id !== id)
    );
  };

  const handleMoveSecretNote = (idx: number, direction: -1 | 1) => {
    const target = idx + direction;
    if (target < 0 || target >= letter.secretNotes.length) return;
    const next = [...letter.secretNotes];
    const [moved] = next.splice(idx, 1);
    next.splice(target, 0, moved);
    updateField('secretNotes', next);
  };

  const handleAddInteractiveButton = (kind: InteractiveButtonKind) => {
    if (letter.interactiveButtons.length >= 6) return;
    const preset =
      INTERACTIVE_BUTTON_PRESETS.find((p) => p.kind === kind) ?? INTERACTIVE_BUTTON_PRESETS[0];
    updateField('interactiveButtons', [
      ...letter.interactiveButtons,
      {
        id: `btn-${Date.now()}`,
        kind,
        label: preset.defaultLabel,
        secondaryLabel: preset.defaultSecondary,
        revealText: preset.defaultReveal,
        url: kind === 'link' ? 'https://' : undefined,
        voucherTheme: kind === 'voucher' ? 'clasico' : undefined,
        icon: kind === 'voucher' ? 'gift' : undefined,
        code: kind === 'voucher' ? 'ESPECIAL' : undefined,
        validity: kind === 'voucher' ? 'Sin fecha de caducidad' : undefined,
      },
    ]);
  };

  const handleUpdateInteractiveButton = (
    id: string,
    field: 'label' | 'secondaryLabel' | 'revealText' | 'url' | 'code' | 'validity',
    value: string
  ) => {
    updateField(
      'interactiveButtons',
      letter.interactiveButtons.map((b) => (b.id === id ? { ...b, [field]: value } : b))
    );
  };

  const handlePatchInteractiveButton = (
    id: string,
    patch: Partial<InteractiveButtonItem>
  ) => {
    updateField(
      'interactiveButtons',
      letter.interactiveButtons.map((b) => (b.id === id ? { ...b, ...patch } : b))
    );
  };

  const handleMoveInteractiveButton = (idx: number, direction: -1 | 1) => {
    const target = idx + direction;
    if (target < 0 || target >= letter.interactiveButtons.length) return;
    const next = [...letter.interactiveButtons];
    const [moved] = next.splice(idx, 1);
    next.splice(target, 0, moved);
    updateField('interactiveButtons', next);
  };

  const handleDuplicateInteractiveButton = (btn: InteractiveButtonItem) => {
    if (letter.interactiveButtons.length >= 6) return;
    updateField('interactiveButtons', [
      ...letter.interactiveButtons,
      { ...btn, id: `btn-dup-${Date.now()}` },
    ]);
  };

  const handleRemoveInteractiveButton = (id: string) => {
    updateField(
      'interactiveButtons',
      letter.interactiveButtons.filter((b) => b.id !== id)
    );
  };

  const handleAddSticker = (kind: StickerKind) => {
    if (letter.stickers.length >= 6) return;
    const meta = STICKER_CATALOG.find((s) => s.kind === kind);
    const usedPositions = new Set(letter.stickers.map((s) => s.position));
    const availablePos =
      STICKER_POSITIONS.find((p) => !usedPositions.has(p.id))?.id ?? 'top-right';
    const nextSticker: PlacedSticker = {
      id: `stk-${Date.now()}`,
      kind,
      position: availablePos,
      size: 'md',
      rotation: letter.stickers.length % 2 === 0 ? 8 : -8,
      note: meta?.defaultNote ?? '',
    };
    updateField('stickers', [...letter.stickers, nextSticker]);
    onPreviewOpenChange(true);
  };

  const handleUpdateSticker = <K extends keyof PlacedSticker>(
    id: string,
    field: K,
    value: PlacedSticker[K]
  ) => {
    updateField(
      'stickers',
      letter.stickers.map((s) => (s.id === id ? { ...s, [field]: value } : s))
    );
  };

  const handleRemoveSticker = (id: string) => {
    updateField(
      'stickers',
      letter.stickers.filter((s) => s.id !== id)
    );
  };

  const handlePickRandomTemplate = () => {
    let randomIdx = Math.floor(Math.random() * TOTAL_TEMPLATES_COUNT);
    let picked = buildTemplateByGlobalIndex(randomIdx);
    const canUseTemplate = (tpl: typeof picked) => {
      const req = tpl.requiredPlan ?? (isTemplateFreeInBasico(tpl.index) ? 'basico' : 'pro');
      return hasPlanAccess(planId, req, isAdmin);
    };

    for (let i = 0; i < 30 && !canUseTemplate(picked); i++) {
      randomIdx = Math.floor(Math.random() * TOTAL_TEMPLATES_COUNT);
      picked = buildTemplateByGlobalIndex(randomIdx);
    }
    if (!canUseTemplate(picked)) {
      picked = buildTemplateByGlobalIndex(Math.floor(Math.random() * 12));
    }
    onChange({ ...picked.data });
    onPageChange?.(0);
    onPreviewOpenChange(true);
  };

  const editingPageWords = (editingPage?.body ?? '')
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;

  const inputStyle = {
    backgroundColor: uiTheme.cardBg,
    borderColor: uiTheme.border,
    color: uiTheme.textPrimary,
  };

  return (
    <aside
      style={{
        backgroundColor: uiTheme.panelBg,
        borderColor: uiTheme.border,
        color: uiTheme.textPrimary,
      }}
      className="no-print w-full lg:w-[495px] xl:w-[530px] shrink-0 border-b lg:border-b-0 lg:border-r flex flex-col lg:h-[calc(100vh-61px)] transition-colors duration-300"
    >
      {/* Clean Studio Header & Mode Tabs */}
      <div style={{ borderColor: uiTheme.border }} className="px-5 pt-4 pb-3.5 border-b space-y-3">
        {activeRemoteId && (
          <div
            style={{ backgroundColor: uiTheme.softControlBg, borderColor: uiTheme.accent }}
            className="rounded-xl border px-3 py-2 flex flex-wrap items-center justify-between gap-2"
          >
            <span className="text-xs font-semibold">Editando carta en la nube</span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={savingRemote}
                onClick={async () => {
                  setSavingRemote(true);
                  try {
                    await onSyncRemoteLetter();
                    setRemoteSavedNotice(true);
                    window.setTimeout(() => setRemoteSavedNotice(false), 2200);
                  } finally {
                    setSavingRemote(false);
                  }
                }}
                style={{ backgroundColor: uiTheme.accent }}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold text-white cursor-pointer"
              >
                <CloudUpload className="w-3 h-3" />
                <span>
                  {savingRemote
                    ? 'Guardando...'
                    : remoteSavedNotice
                    ? '¡Actualizada!'
                    : 'Guardar cambios'}
                </span>
              </button>
              <button
                type="button"
                onClick={onDetachRemoteLetter}
                style={{ color: uiTheme.textMuted }}
                className="text-[11px] hover:underline cursor-pointer"
              >
                Salir
              </button>
            </div>
          </div>
        )}

        <div className="flex items-center justify-between gap-3">
          <div>
            <h1 className="font-editorial text-2xl font-semibold tracking-tight leading-none">
              Taller de archivo
            </h1>
            <p className="text-[11px] mt-1" style={{ color: uiTheme.textMuted }}>
              {resolvedPages.length} {resolvedPages.length === 1 ? 'página' : 'páginas'} · Guardado automático
            </p>
          </div>

          <div className="flex items-center gap-1.5">
            {canUndo && onUndo && (
              <button
                type="button"
                onClick={onUndo}
                title="Deshacer último cambio (Ctrl+Z)"
                style={{
                  backgroundColor: uiTheme.softControlBg,
                  color: uiTheme.textPrimary,
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-xl hover:opacity-85 cursor-pointer"
              >
                <Undo2 className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Deshacer</span>
              </button>
            )}

            <div
              style={{ backgroundColor: uiTheme.softControlBg }}
              className="flex items-center p-1 rounded-xl"
            >
              <button
                type="button"
                onClick={() => onPreviewOpenChange(false)}
                style={{
                  backgroundColor: !isPreviewOpen ? uiTheme.cardBg : 'transparent',
                  color: !isPreviewOpen ? uiTheme.textPrimary : uiTheme.textMuted,
                }}
                className="px-2.5 py-1 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Sobre
              </button>
              <button
                type="button"
                onClick={() => onPreviewOpenChange(true)}
                style={{
                  backgroundColor: isPreviewOpen ? uiTheme.cardBg : 'transparent',
                  color: isPreviewOpen ? uiTheme.textPrimary : uiTheme.textMuted,
                }}
                className="px-2.5 py-1 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Páginas abiertas
              </button>
            </div>
          </div>
        </div>

        {/* Top-Level Mode Segmented Switcher */}
        <div
          style={{ backgroundColor: uiTheme.softControlBg }}
          className="flex items-center gap-1 p-1 rounded-xl"
        >
          <button
            type="button"
            onClick={() => onTabChange('redactar')}
            style={{
              backgroundColor: activeTab === 'redactar' ? uiTheme.cardBg : 'transparent',
              color: activeTab === 'redactar' ? uiTheme.textPrimary : uiTheme.textMuted,
            }}
            className="flex-1 py-1.5 px-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            1. Contenido
          </button>
          <button
            type="button"
            onClick={() => onTabChange('diseno')}
            style={{
              backgroundColor: activeTab === 'diseno' ? uiTheme.cardBg : 'transparent',
              color: activeTab === 'diseno' ? uiTheme.textPrimary : uiTheme.textMuted,
            }}
            className="flex-1 py-1.5 px-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            2. Estética y Música
          </button>
          <button
            type="button"
            onClick={() => onTabChange('plantillas')}
            style={{
              backgroundColor: activeTab === 'plantillas' ? uiTheme.cardBg : 'transparent',
              color: activeTab === 'plantillas' ? uiTheme.textPrimary : uiTheme.textMuted,
            }}
            className="flex-1 py-1.5 px-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            Plantillas ({TOTAL_TEMPLATES_COUNT.toLocaleString('es-ES')})
          </button>
        </div>

        {/* Clean Sub-Navigation Strip for Active Mode */}
        {activeTab === 'redactar' && (
          <div className="grid grid-cols-4 gap-1.5 pt-0.5">
            {(
              [
                { id: 'paginas', label: 'Páginas', icon: Layers },
                { id: 'portada', label: 'Portada', icon: FileText },
                { id: 'multimedia', label: 'Foto/MP4', icon: Film },
                { id: 'extras', label: 'Botones', icon: Sparkles },
              ] as const
            ).map((sub) => {
              const Icon = sub.icon;
              const active = contentSubTab === sub.id;
              return (
                <button
                  key={sub.id}
                  type="button"
                  onClick={() => setContentSubTab(sub.id)}
                  style={{
                    backgroundColor: active ? uiTheme.accent : uiTheme.cardBg,
                    borderColor: active ? uiTheme.accent : uiTheme.border,
                    color: active ? '#FFFFFF' : uiTheme.textPrimary,
                  }}
                  className="inline-flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg border text-[11px] font-medium transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{sub.label}</span>
                </button>
              );
            })}
          </div>
        )}

        {activeTab === 'diseno' && (
          <div className="grid grid-cols-4 gap-1.5 pt-0.5">
            {(
              [
                { id: 'papel', label: 'Papel/Letra', icon: BookOpen },
                { id: 'lacre', label: 'Lacre/Stickers', icon: Stamp },
                { id: 'musica', label: 'Sonido/Anim.', icon: Music },
                { id: 'app', label: 'App y Modos', icon: Palette },
              ] as const
            ).map((sub) => {
              const Icon = sub.icon;
              const active = designSubTab === sub.id;
              return (
                <button
                  key={sub.id}
                  type="button"
                  onClick={() => setDesignSubTab(sub.id)}
                  style={{
                    backgroundColor: active ? uiTheme.accent : uiTheme.cardBg,
                    borderColor: active ? uiTheme.accent : uiTheme.border,
                    color: active ? '#FFFFFF' : uiTheme.textPrimary,
                  }}
                  className="inline-flex items-center justify-center gap-1 py-1.5 px-1.5 rounded-lg border text-[11px] font-medium transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{sub.label}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Scrollable Editor Body */}
      <div className="studio-scroll flex-1 overflow-y-auto px-5 py-5 space-y-6">
        {userMode === 'facil' && (
          <div
            style={{ backgroundColor: uiTheme.softControlBg, borderColor: uiTheme.border }}
            className="rounded-xl border p-3.5 space-y-2.5"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold">Modo Fácil activado</span>
              {onSelectUserMode && (
                <button
                  type="button"
                  onClick={() => onSelectUserMode('editorial')}
                  style={{ color: uiTheme.accent }}
                  className="text-[11px] font-semibold hover:underline cursor-pointer"
                >
                  Cambiar a Estudio completo
                </button>
              )}
            </div>
            <p className="text-[11px]" style={{ color: uiTheme.textMuted }}>
              Atajos rápidos para terminar tu carta en menos de 1 minuto:
            </p>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => {
                  onTabChange('redactar');
                  setContentSubTab('portada');
                }}
                style={{ backgroundColor: uiTheme.cardBg, borderColor: uiTheme.border }}
                className="px-2.5 py-1 rounded-lg border text-[11px] font-medium cursor-pointer"
              >
                Nombres y firma
              </button>
              <button
                type="button"
                onClick={() => {
                  onTabChange('redactar');
                  setContentSubTab('paginas');
                }}
                style={{ backgroundColor: uiTheme.cardBg, borderColor: uiTheme.border }}
                className="px-2.5 py-1 rounded-lg border text-[11px] font-medium cursor-pointer"
              >
                Texto principal
              </button>
              <button
                type="button"
                onClick={() => onTabChange('plantillas')}
                style={{ backgroundColor: uiTheme.cardBg, borderColor: uiTheme.border }}
                className="px-2.5 py-1 rounded-lg border text-[11px] font-medium cursor-pointer"
              >
                Elegir plantilla
              </button>
              <button
                type="button"
                onClick={() => {
                  onTabChange('diseno');
                  setDesignSubTab('musica');
                }}
                style={{ backgroundColor: uiTheme.cardBg, borderColor: uiTheme.border }}
                className="px-2.5 py-1 rounded-lg border text-[11px] font-medium cursor-pointer"
              >
                Sonido
              </button>
            </div>
          </div>
        )}
        {/* TAB 1: CONTENIDO */}
        {activeTab === 'redactar' && contentSubTab === 'paginas' && (
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold">Páginas interactivas del archivo</h2>
                <p className="text-xs" style={{ color: uiTheme.textMuted }}>
                  Organiza la carta en capítulos que el destinatario puede pasar hoja por hoja.
                </p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {onOpenAiAssistant && (
                  <button
                    type="button"
                    onClick={() => onOpenAiAssistant('page')}
                    style={{ backgroundColor: uiTheme.softControlBg, color: uiTheme.textPrimary }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap cursor-pointer hover:opacity-85"
                  >
                    <Wand2 className="w-3.5 h-3.5" style={{ color: uiTheme.accent }} />
                    <span>Con INCOGNIT</span>
                  </button>
                )}
                {resolvedPages.length < 6 && (
                  <button
                    type="button"
                    onClick={handleAddPage}
                    style={{ backgroundColor: uiTheme.accent }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-white whitespace-nowrap shrink-0 cursor-pointer hover:opacity-90"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Nueva página</span>
                  </button>
                )}
              </div>
            </div>

            {/* Page Switcher List */}
            <div className="flex flex-wrap gap-1.5">
              {resolvedPages.map((p, idx) => {
                const active = idx === safePageIdx;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      onPageChange?.(idx);
                      onPreviewOpenChange(true);
                    }}
                    style={{
                      backgroundColor: active ? uiTheme.accent : uiTheme.cardBg,
                      borderColor: active ? uiTheme.accent : uiTheme.border,
                      color: active ? '#FFFFFF' : uiTheme.textPrimary,
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium cursor-pointer transition-colors"
                  >
                    <span className="font-mono-tabular opacity-75">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <span className="truncate max-w-[120px]">{p.title}</span>
                  </button>
                );
              })}
            </div>

            {/* Active Page Editor Card */}
            {editingPage && (
              <div
                style={{ backgroundColor: uiTheme.cardBg, borderColor: uiTheme.border }}
                className="rounded-2xl border p-4 space-y-4"
              >
                <div className="flex items-center justify-between gap-2 pb-2.5 border-b" style={{ borderColor: uiTheme.border }}>
                  <span className="text-xs font-semibold" style={{ color: uiTheme.accent }}>
                    Editando hoja {safePageIdx + 1} de {resolvedPages.length}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={safePageIdx <= 0}
                      onClick={() => handleMovePage(safePageIdx, -1)}
                      aria-label="Mover página arriba"
                      className="p-1.5 rounded-lg border disabled:opacity-30 cursor-pointer disabled:cursor-default"
                      style={{ borderColor: uiTheme.border }}
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={safePageIdx >= resolvedPages.length - 1}
                      onClick={() => handleMovePage(safePageIdx, 1)}
                      aria-label="Mover página abajo"
                      className="p-1.5 rounded-lg border disabled:opacity-30 cursor-pointer disabled:cursor-default"
                      style={{ borderColor: uiTheme.border }}
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    {resolvedPages.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleRemovePage(safePageIdx)}
                        aria-label="Eliminar página"
                        className="p-1.5 rounded-lg border hover:opacity-75 cursor-pointer"
                        style={{ borderColor: uiTheme.border, color: uiTheme.textMuted }}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="page-tab-title"
                      className="block text-xs font-medium mb-1"
                      style={{ color: uiTheme.textMuted }}
                    >
                      Título en la pestaña
                    </label>
                    <input
                      id="page-tab-title"
                      type="text"
                      value={editingPage.title}
                      onChange={(e) => handleUpdatePage(safePageIdx, { title: e.target.value })}
                      placeholder="Ej. Carta principal"
                      style={inputStyle}
                      className="w-full rounded-xl border px-3 py-2 text-xs focus:outline-none"
                    />
                  </div>

                  {safePageIdx === 0 ? (
                    <div>
                      <label
                        htmlFor="page-salutation"
                        className="block text-xs font-medium mb-1"
                        style={{ color: uiTheme.textMuted }}
                      >
                        Saludo inicial
                      </label>
                      <input
                        id="page-salutation"
                        type="text"
                        value={letter.salutation}
                        onChange={(e) => updateField('salutation', e.target.value)}
                        placeholder="Querida Valeria,"
                        style={inputStyle}
                        className="w-full rounded-xl border px-3 py-2 text-xs focus:outline-none"
                      />
                    </div>
                  ) : (
                    <div>
                      <label
                        htmlFor="page-heading"
                        className="block text-xs font-medium mb-1"
                        style={{ color: uiTheme.textMuted }}
                      >
                        Encabezado de la página
                      </label>
                      <input
                        id="page-heading"
                        type="text"
                        value={editingPage.heading ?? ''}
                        onChange={(e) => handleUpdatePage(safePageIdx, { heading: e.target.value })}
                        placeholder="Título grande dentro de la hoja"
                        style={inputStyle}
                        className="w-full rounded-xl border px-3 py-2 text-xs focus:outline-none"
                      />
                    </div>
                  )}
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label
                      htmlFor="page-body"
                      className="text-xs font-medium"
                      style={{ color: uiTheme.textMuted }}
                    >
                      Texto de esta página
                    </label>
                    <span className="font-mono-tabular text-[11px]" style={{ color: uiTheme.textMuted }}>
                      {editingPageWords} palabras
                    </span>
                  </div>
                  <textarea
                    id="page-body"
                    rows={7}
                    value={editingPage.body}
                    onChange={(e) => handleUpdatePage(safePageIdx, { body: e.target.value })}
                    placeholder="Escribe el contenido de esta página..."
                    style={inputStyle}
                    className="w-full rounded-xl border px-3 py-2.5 text-sm leading-relaxed focus:outline-none"
                  />
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px]" style={{ color: uiTheme.textMuted }}>
                      Añadir bloque rápido:
                    </span>
                    {[
                      {
                        label: '+ Párrafo cálido',
                        snippet:
                          '\n\nGuardo cada detalle de lo que compartimos como un tesoro que el tiempo no borra.',
                      },
                      {
                        label: '+ Fecha y lugar',
                        snippet: `\n\n${letter.city || 'Nuestra ciudad'}, ${letter.dateLabel || 'hoy'}.`,
                      },
                      {
                        label: '+ Recuerdo',
                        snippet:
                          '\n\nTodavía recuerdo con una sonrisa aquel momento en que el tiempo pareció detenerse.',
                      },
                      {
                        label: '+ Promesa',
                        snippet:
                          '\n\nPrometo volver a escribirte pronto y celebrar cada paso que demos juntos.',
                      },
                    ].map((blk) => (
                      <button
                        key={blk.label}
                        type="button"
                        onClick={() =>
                          handleUpdatePage(safePageIdx, {
                            body: `${editingPage.body.trimEnd()}${blk.snippet}`.trimStart(),
                          })
                        }
                        style={{ backgroundColor: uiTheme.softControlBg, color: uiTheme.textPrimary }}
                        className="px-2 py-1 rounded-md text-[11px] font-medium cursor-pointer hover:opacity-80"
                      >
                        {blk.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="page-quote"
                    className="block text-xs font-medium mb-1"
                    style={{ color: uiTheme.textMuted }}
                  >
                    Frase o cita destacada (opcional)
                  </label>
                  <input
                    id="page-quote"
                    type="text"
                    value={editingPage.pullQuote ?? ''}
                    onChange={(e) => handleUpdatePage(safePageIdx, { pullQuote: e.target.value })}
                    placeholder="Ej. Lo mejor de cada día empieza contigo."
                    style={inputStyle}
                    className="w-full rounded-xl border px-3 py-2 text-xs focus:outline-none"
                  />
                </div>

                <div className="pt-2 border-t space-y-2" style={{ borderColor: uiTheme.border }}>
                  <label className="flex items-center justify-between gap-3 text-xs cursor-pointer">
                    <span>Mostrar fotografía y video MP4 en esta página</span>
                    <input
                      type="checkbox"
                      checked={editingPage.includeMedia}
                      onChange={(e) =>
                        handleUpdatePage(safePageIdx, { includeMedia: e.target.checked })
                      }
                      style={{ accentColor: uiTheme.accent }}
                      className="h-4 w-4 cursor-pointer"
                    />
                  </label>

                  <label className="flex items-center justify-between gap-3 text-xs cursor-pointer">
                    <span>Mostrar botones interactivos y notas secretas aquí</span>
                    <input
                      type="checkbox"
                      checked={editingPage.includeExtras}
                      onChange={(e) =>
                        handleUpdatePage(safePageIdx, { includeExtras: e.target.checked })
                      }
                      style={{ accentColor: uiTheme.accent }}
                      className="h-4 w-4 cursor-pointer"
                    />
                  </label>
                </div>
              </div>
            )}
          </div>
        )}

        {activeTab === 'redactar' && contentSubTab === 'portada' && (
          <div className="space-y-4">
            <div>
              <label
                htmlFor="field-booklet-title"
                className="block text-xs font-medium mb-1.5"
                style={{ color: uiTheme.textMuted }}
              >
                Nombre del archivo o cuadernillo
              </label>
              <input
                id="field-booklet-title"
                type="text"
                value={letter.bookletTitle ?? ''}
                onChange={(e) => updateField('bookletTitle', e.target.value)}
                placeholder="Ej. Archivo de Otoño · Para ti"
                style={inputStyle}
                className="w-full rounded-xl border px-3 py-2 text-sm focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label
                  htmlFor="field-recipient"
                  className="block text-xs font-medium mb-1.5"
                  style={{ color: uiTheme.textMuted }}
                >
                  ¿Para quién es?
                </label>
                <input
                  id="field-recipient"
                  type="text"
                  value={letter.recipient}
                  onChange={(e) => updateField('recipient', e.target.value)}
                  placeholder="Ej. Valeria"
                  style={inputStyle}
                  className="w-full rounded-xl border px-3 py-2 text-sm focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="field-sender"
                  className="block text-xs font-medium mb-1.5"
                  style={{ color: uiTheme.textMuted }}
                >
                  ¿Quién la envía?
                </label>
                <input
                  id="field-sender"
                  type="text"
                  value={letter.sender}
                  onChange={(e) => updateField('sender', e.target.value)}
                  placeholder="Ej. Mateo"
                  style={inputStyle}
                  className="w-full rounded-xl border px-3 py-2 text-sm focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label
                  htmlFor="field-city"
                  className="block text-xs font-medium mb-1.5"
                  style={{ color: uiTheme.textMuted }}
                >
                  Ciudad o lugar
                </label>
                <input
                  id="field-city"
                  type="text"
                  value={letter.city}
                  onChange={(e) => updateField('city', e.target.value)}
                  placeholder="Ej. Madrid"
                  style={inputStyle}
                  className="w-full rounded-xl border px-3 py-2 text-sm focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="field-date"
                  className="block text-xs font-medium mb-1.5"
                  style={{ color: uiTheme.textMuted }}
                >
                  Fecha
                </label>
                <input
                  id="field-date"
                  type="text"
                  value={letter.dateLabel}
                  onChange={(e) => updateField('dateLabel', e.target.value)}
                  placeholder="24 de noviembre, 2026"
                  style={inputStyle}
                  className="w-full rounded-xl border px-3 py-2 text-sm focus:outline-none"
                />
              </div>
            </div>

            <div style={{ borderColor: uiTheme.border }} className="pt-4 border-t space-y-3.5">
              <div>
                <label
                  htmlFor="field-farewell"
                  className="block text-xs font-medium mb-1.5"
                  style={{ color: uiTheme.textMuted }}
                >
                  Despedida (última página)
                </label>
                <input
                  id="field-farewell"
                  type="text"
                  value={letter.farewell}
                  onChange={(e) => updateField('farewell', e.target.value)}
                  placeholder="Con todo mi cariño,"
                  style={inputStyle}
                  className="w-full rounded-xl border px-3 py-2 text-sm focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="field-signature-note"
                  className="block text-xs font-medium mb-1.5"
                  style={{ color: uiTheme.textMuted }}
                >
                  Nota breve bajo tu firma (opcional)
                </label>
                <input
                  id="field-signature-note"
                  type="text"
                  value={letter.signatureNote ?? ''}
                  onChange={(e) => updateField('signatureNote', e.target.value)}
                  placeholder="Ej. Escrito con un café caliente · Edición única"
                  style={inputStyle}
                  className="w-full rounded-xl border px-3 py-2 text-sm focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="field-stamp-text"
                  className="block text-xs font-medium mb-1.5"
                  style={{ color: uiTheme.textMuted }}
                >
                  Texto del sello postal en el sobre (opcional)
                </label>
                <input
                  id="field-stamp-text"
                  type="text"
                  maxLength={12}
                  value={letter.stampText ?? ''}
                  onChange={(e) => updateField('stampText', e.target.value)}
                  placeholder="POST · VIP · AMOR"
                  style={inputStyle}
                  className="w-full rounded-xl border px-3 py-2 text-sm font-mono-tabular uppercase focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="field-ps"
                  className="block text-xs font-medium mb-1.5"
                  style={{ color: uiTheme.textMuted }}
                >
                  Posdata (opcional)
                </label>
                <input
                  id="field-ps"
                  type="text"
                  value={letter.postscript}
                  onChange={(e) => updateField('postscript', e.target.value)}
                  placeholder="P.D. No olvides explorar cada hoja..."
                  style={inputStyle}
                  className="w-full rounded-xl border px-3 py-2 text-sm focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3 pt-1">
                <div>
                  <span className="block text-xs font-medium mb-1.5" style={{ color: uiTheme.textMuted }}>
                    Alineación
                  </span>
                  <div
                    style={{ backgroundColor: uiTheme.softControlBg }}
                    className="flex items-center gap-1 p-1 rounded-xl"
                  >
                    {(
                      [
                        { id: 'left', icon: AlignLeft, label: 'Izquierda' },
                        { id: 'center', icon: AlignCenter, label: 'Centro' },
                        { id: 'justify', icon: AlignJustify, label: 'Justificada' },
                      ] as const
                    ).map((al) => {
                      const Icon = al.icon;
                      const active = letter.textAlign === al.id;
                      return (
                        <button
                          key={al.id}
                          type="button"
                          onClick={() => updateField('textAlign', al.id as LetterTextAlign)}
                          aria-label={al.label}
                          style={{
                            backgroundColor: active ? uiTheme.cardBg : 'transparent',
                            color: active ? uiTheme.textPrimary : uiTheme.textMuted,
                          }}
                          className="flex-1 py-1.5 flex items-center justify-center rounded-lg cursor-pointer"
                        >
                          <Icon className="w-3.5 h-3.5" />
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <span className="block text-xs font-medium mb-1.5" style={{ color: uiTheme.textMuted }}>
                    Interlineado
                  </span>
                  <div
                    style={{ backgroundColor: uiTheme.softControlBg }}
                    className="flex items-center gap-1 p-1 rounded-xl"
                  >
                    {(
                      [
                        { id: 'normal', label: 'Fino' },
                        { id: 'relaxed', label: 'Suave' },
                        { id: 'airy', label: 'Amplio' },
                      ] as const
                    ).map((sp) => (
                      <button
                        key={sp.id}
                        type="button"
                        onClick={() => updateField('lineSpacing', sp.id as LetterLineSpacing)}
                        style={{
                          backgroundColor:
                            letter.lineSpacing === sp.id ? uiTheme.cardBg : 'transparent',
                          color:
                            letter.lineSpacing === sp.id ? uiTheme.textPrimary : uiTheme.textMuted,
                        }}
                        className="flex-1 py-1.5 px-1 text-[11px] font-medium rounded-lg cursor-pointer"
                      >
                        {sp.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'redactar' && contentSubTab === 'multimedia' && (
          <MediaStudioPanel
            letter={letter}
            onChange={onChange}
            uiTheme={uiTheme}
            videoObjectUrl={videoObjectUrl}
            onUploadVideo={onUploadVideo}
            onRemoveVideo={onRemoveVideo}
            onOpenCamera={onOpenCamera}
            onOpenVideoStudio={onOpenVideoStudio}
            planId={planId}
            isAdmin={isAdmin}
            onOpenPlans={onOpenPlans}
          />
        )}

        {activeTab === 'redactar' && contentSubTab === 'extras' && (
          <div className="space-y-6">
            {/* Interactive Buttons inside the Letter */}
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold">Botones, vales y sorpresas</h2>
                  <p className="text-xs" style={{ color: uiTheme.textMuted }}>
                    Añade, personaliza o cambia el vale, promesas y preguntas.
                  </p>
                </div>
                {onOpenAiAssistant && (
                  <button
                    type="button"
                    onClick={() => onOpenAiAssistant('extras')}
                    style={{ backgroundColor: uiTheme.softControlBg, color: uiTheme.textPrimary }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer hover:opacity-85"
                  >
                    <Wand2 className="w-3.5 h-3.5" style={{ color: uiTheme.accent }} />
                    <span>Crear con INCOGNIT</span>
                  </button>
                )}
              </div>

              {letter.interactiveButtons.length < 6 && (
                <div className="flex flex-wrap gap-1.5">
                  {INTERACTIVE_BUTTON_PRESETS.map((preset) => (
                    <button
                      key={preset.kind}
                      type="button"
                      onClick={() => handleAddInteractiveButton(preset.kind)}
                      style={{
                        backgroundColor: uiTheme.softControlBg,
                        color: uiTheme.textPrimary,
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg hover:opacity-80 transition-opacity cursor-pointer"
                    >
                      <Plus className="w-3 h-3" />
                      <span>{preset.title.replace('Botón de ', '').replace('Botón ', '')}</span>
                    </button>
                  ))}
                </div>
              )}

              {letter.interactiveButtons.length === 0 ? (
                <p className="text-xs" style={{ color: uiTheme.textMuted }}>
                  Sin botones interactivos todavía. Pulsa cualquiera de arriba para añadir uno.
                </p>
              ) : (
                <div className="space-y-3">
                  {letter.interactiveButtons.map((btn, btnIdx) => {
                    const presetMeta = INTERACTIVE_BUTTON_PRESETS.find((p) => p.kind === btn.kind);
                    const needsSecondary =
                      btn.kind === 'voucher' ||
                      btn.kind === 'question' ||
                      btn.kind === 'countdown' ||
                      btn.kind === 'playlist' ||
                      btn.kind === 'scratch_reveal' ||
                      btn.kind === 'rating' ||
                      btn.kind === 'promise_seal' ||
                      btn.kind === 'mood_picker';
                    return (
                      <div
                        key={btn.id}
                        style={{ backgroundColor: uiTheme.cardBg, borderColor: uiTheme.border }}
                        className="rounded-xl border p-3.5 space-y-2.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold" style={{ color: uiTheme.accent }}>
                            {presetMeta?.title ?? 'Botón interactivo'}
                          </span>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              disabled={btnIdx === 0}
                              onClick={() => handleMoveInteractiveButton(btnIdx, -1)}
                              aria-label="Subir botón"
                              className="p-1 rounded cursor-pointer hover:opacity-70 disabled:opacity-30"
                              style={{ color: uiTheme.textMuted }}
                            >
                              <ArrowUp className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={btnIdx === letter.interactiveButtons.length - 1}
                              onClick={() => handleMoveInteractiveButton(btnIdx, 1)}
                              aria-label="Bajar botón"
                              className="p-1 rounded cursor-pointer hover:opacity-70 disabled:opacity-30"
                              style={{ color: uiTheme.textMuted }}
                            >
                              <ArrowDown className="w-3.5 h-3.5" />
                            </button>
                            {letter.interactiveButtons.length < 6 && (
                              <button
                                type="button"
                                onClick={() => handleDuplicateInteractiveButton(btn)}
                                aria-label="Duplicar botón"
                                className="p-1 rounded cursor-pointer hover:opacity-70"
                                style={{ color: uiTheme.textMuted }}
                              >
                                <Copy className="w-3.5 h-3.5" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => handleRemoveInteractiveButton(btn.id)}
                              aria-label="Eliminar botón interactivo"
                              className="p-1 rounded cursor-pointer hover:opacity-70"
                              style={{ color: uiTheme.textMuted }}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        {btn.kind === 'voucher' && (
                          <div
                            style={{ backgroundColor: uiTheme.softControlBg }}
                            className="rounded-lg p-2 space-y-1.5"
                          >
                            <span className="block text-[10px] uppercase tracking-wider font-semibold" style={{ color: uiTheme.textMuted }}>
                              Cambiar vale rápido:
                            </span>
                            <div className="flex flex-wrap gap-1">
                              {VOUCHER_QUICK_PRESETS.map((vp) => (
                                <button
                                  key={vp.id}
                                  type="button"
                                  onClick={() =>
                                    handlePatchInteractiveButton(btn.id, {
                                      label: vp.label,
                                      secondaryLabel: vp.secondaryLabel,
                                      revealText: vp.revealText,
                                      code: vp.code,
                                      validity: vp.validity,
                                      voucherTheme: vp.voucherTheme,
                                      icon: vp.icon,
                                    })
                                  }
                                  style={{
                                    backgroundColor: uiTheme.cardBg,
                                    borderColor: uiTheme.border,
                                    color: uiTheme.textPrimary,
                                  }}
                                  className="px-2 py-1 rounded border text-[11px] font-medium cursor-pointer hover:opacity-85"
                                >
                                  {vp.presetName}
                                </button>
                              ))}
                            </div>
                          </div>
                        )}

                        <input
                          type="text"
                          value={btn.label}
                          onChange={(e) =>
                            handleUpdateInteractiveButton(btn.id, 'label', e.target.value)
                          }
                          placeholder={
                            btn.kind === 'mood_picker'
                              ? 'Pregunta (ej. ¿Cómo te hizo sentir esta carta?)'
                              : 'Texto del botón principal'
                          }
                          aria-label="Texto principal del botón"
                          style={inputStyle}
                          className="w-full text-xs rounded-lg border px-2.5 py-1.5 focus:outline-none"
                        />

                        {needsSecondary && (
                          <input
                            type="text"
                            value={btn.secondaryLabel ?? ''}
                            onChange={(e) =>
                              handleUpdateInteractiveButton(btn.id, 'secondaryLabel', e.target.value)
                            }
                            placeholder={
                              btn.kind === 'voucher'
                                ? 'Título del vale (ej. Vale por una cena)'
                                : btn.kind === 'countdown'
                                ? 'Nombre del evento o encuentro'
                                : btn.kind === 'playlist'
                                ? 'Subtítulo breve (opcional)'
                                : btn.kind === 'scratch_reveal'
                                ? 'Texto en la lámina dorada antes de descubrir'
                                : btn.kind === 'rating'
                                ? 'Indicación (ej. Elige de 1 a 5 corazones)'
                                : btn.kind === 'promise_seal'
                                ? 'Texto de la promesa o compromiso'
                                : btn.kind === 'mood_picker'
                                ? 'Opciones separadas por | (ej. Feliz | Emocionada | Agradecida)'
                                : 'Texto del segundo botón (ej. Claro que sí)'
                            }
                            aria-label="Texto secundario del botón"
                            style={inputStyle}
                            className="w-full text-xs rounded-lg border px-2.5 py-1.5 focus:outline-none"
                          />
                        )}

                        {btn.kind === 'voucher' && (
                          <div className="grid grid-cols-2 gap-2">
                            <select
                              value={btn.voucherTheme ?? 'clasico'}
                              onChange={(e) =>
                                handlePatchInteractiveButton(btn.id, {
                                  voucherTheme: e.target.value as VoucherThemeId,
                                })
                              }
                              aria-label="Estilo visual del vale"
                              style={inputStyle}
                              className="rounded-lg border px-2 py-1.5 text-xs focus:outline-none"
                            >
                              {VOUCHER_THEME_OPTIONS.map((opt) => (
                                <option key={opt.id} value={opt.id}>
                                  Estilo: {opt.label}
                                </option>
                              ))}
                            </select>

                            <select
                              value={btn.icon ?? 'gift'}
                              onChange={(e) =>
                                handlePatchInteractiveButton(btn.id, {
                                  icon: e.target.value as VoucherIconId,
                                })
                              }
                              aria-label="Icono del vale"
                              style={inputStyle}
                              className="rounded-lg border px-2 py-1.5 text-xs focus:outline-none"
                            >
                              {VOUCHER_ICON_OPTIONS.map((opt) => (
                                <option key={opt.id} value={opt.id}>
                                  Icono: {opt.label}
                                </option>
                              ))}
                            </select>

                            <input
                              type="text"
                              maxLength={24}
                              value={btn.code ?? ''}
                              onChange={(e) =>
                                handleUpdateInteractiveButton(btn.id, 'code', e.target.value)
                              }
                              placeholder="Código (ej. VALE-VIP)"
                              aria-label="Código del vale"
                              style={inputStyle}
                              className="rounded-lg border px-2.5 py-1.5 text-xs font-mono-tabular uppercase focus:outline-none"
                            />

                            <input
                              type="text"
                              maxLength={60}
                              value={btn.validity ?? ''}
                              onChange={(e) =>
                                handleUpdateInteractiveButton(btn.id, 'validity', e.target.value)
                              }
                              placeholder="Validez (ej. Sin caducidad)"
                              aria-label="Validez del vale"
                              style={inputStyle}
                              className="rounded-lg border px-2.5 py-1.5 text-xs focus:outline-none"
                            />
                          </div>
                        )}

                        {btn.kind === 'link' && (
                          <input
                            type="url"
                            value={btn.url ?? ''}
                            onChange={(e) =>
                              handleUpdateInteractiveButton(btn.id, 'url', e.target.value)
                            }
                            placeholder="https://open.spotify.com/..."
                            aria-label="URL del enlace"
                            style={inputStyle}
                            className="w-full text-xs font-mono-tabular rounded-lg border px-2.5 py-1.5 focus:outline-none"
                          />
                        )}

                        {btn.kind === 'countdown' ? (
                          <div>
                            <label className="block text-[11px] mb-1" style={{ color: uiTheme.textMuted }}>
                              Fecha objetivo:
                            </label>
                            <input
                              type="date"
                              value={btn.revealText ?? ''}
                              onChange={(e) =>
                                handleUpdateInteractiveButton(btn.id, 'revealText', e.target.value)
                              }
                              style={inputStyle}
                              className="w-full text-xs font-mono-tabular rounded-lg border px-2.5 py-1.5 focus:outline-none"
                            />
                          </div>
                        ) : btn.kind === 'playlist' ? (
                          <textarea
                            rows={3}
                            value={btn.revealText ?? ''}
                            onChange={(e) =>
                              handleUpdateInteractiveButton(btn.id, 'revealText', e.target.value)
                            }
                            placeholder="Un plan por línea (o separados por |)"
                            aria-label="Elementos de la lista"
                            style={inputStyle}
                            className="w-full text-xs rounded-lg border px-2.5 py-1.5 focus:outline-none"
                          />
                        ) : (
                          <input
                            type="text"
                            value={btn.revealText ?? ''}
                            onChange={(e) =>
                              handleUpdateInteractiveButton(btn.id, 'revealText', e.target.value)
                            }
                            placeholder={
                              btn.kind === 'question'
                                ? 'Pregunta para responder...'
                                : btn.kind === 'scratch_reveal'
                                ? 'Sorpresa que se revela al rascar...'
                                : btn.kind === 'promise_seal'
                                ? 'Confirmación al sellar la promesa...'
                                : 'Mensaje mostrado al interactuar...'
                            }
                            aria-label="Mensaje de respuesta"
                            style={inputStyle}
                            className="w-full text-xs rounded-lg border px-2.5 py-1.5 focus:outline-none"
                          />
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Secret Interactive Notes */}
            <div style={{ borderColor: uiTheme.border }} className="pt-5 border-t space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-semibold">Notas secretas desplegables</h2>
                  <p className="text-xs" style={{ color: uiTheme.textMuted }}>
                    Mensajes ocultos que se abren al hacer clic.
                  </p>
                </div>
                {letter.secretNotes.length < 3 && (
                  <button
                    type="button"
                    onClick={handleAddSecretNote}
                    style={{ backgroundColor: uiTheme.softControlBg, color: uiTheme.textPrimary }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg hover:opacity-80 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Agregar</span>
                  </button>
                )}
              </div>

              {letter.secretNotes.length === 0 ? (
                <p className="text-xs py-1" style={{ color: uiTheme.textMuted }}>
                  No hay notas secretas aún.
                </p>
              ) : (
                <div className="space-y-3">
                  {letter.secretNotes.map((note, idx) => (
                    <div
                      key={note.id}
                      style={{ backgroundColor: uiTheme.cardBg, borderColor: uiTheme.border }}
                      className="rounded-xl border p-3.5 space-y-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <input
                          type="text"
                          value={note.label}
                          onChange={(e) => handleUpdateSecretNote(note.id, 'label', e.target.value)}
                          placeholder={`Título de la nota ${idx + 1}`}
                          aria-label={`Título de la nota secreta ${idx + 1}`}
                          className="flex-1 text-xs font-semibold bg-transparent focus:outline-none py-0.5"
                        />
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => handleMoveSecretNote(idx, -1)}
                            aria-label="Subir nota secreta"
                            className="p-1 rounded cursor-pointer hover:opacity-70 disabled:opacity-30"
                            style={{ color: uiTheme.textMuted }}
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === letter.secretNotes.length - 1}
                            onClick={() => handleMoveSecretNote(idx, 1)}
                            aria-label="Bajar nota secreta"
                            className="p-1 rounded cursor-pointer hover:opacity-70 disabled:opacity-30"
                            style={{ color: uiTheme.textMuted }}
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRemoveSecretNote(note.id)}
                            aria-label="Eliminar nota secreta"
                            className="p-1 rounded cursor-pointer hover:opacity-70"
                            style={{ color: uiTheme.textMuted }}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                      <textarea
                        rows={2}
                        value={note.content}
                        onChange={(e) => handleUpdateSecretNote(note.id, 'content', e.target.value)}
                        placeholder="Escribe el mensaje oculto..."
                        aria-label={`Contenido de la nota secreta ${idx + 1}`}
                        style={inputStyle}
                        className="w-full text-xs rounded-lg border px-2.5 py-2 focus:outline-none"
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Exclusive Star Pro & Star Elite Enhanced Features */}
            <div style={{ borderColor: uiTheme.border }} className="pt-5 border-t space-y-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-1.5">
                    <Crown className="w-3.5 h-3.5" style={{ color: uiTheme.accent }} />
                    <h2 className="text-sm font-semibold">Funciones Exclusivas Pro & Elite</h2>
                  </div>
                  <p className="text-xs mt-0.5" style={{ color: uiTheme.textMuted }}>
                    Clave en sobre, atmósfera Foil Oro / Gala Nocturna, línea de tiempo, RSVP y narración por voz.
                  </p>
                </div>
              </div>

              {!hasProAccess ? (
                <div
                  style={{ backgroundColor: uiTheme.cardBg, borderColor: uiTheme.border }}
                  className="rounded-xl border p-4 space-y-2.5"
                >
                  <p className="text-xs leading-relaxed" style={{ color: uiTheme.textMuted }}>
                    Actualiza a <strong style={{ color: uiTheme.textPrimary }}>Star Pro</strong> para activar sobre protegido con clave, línea de tiempo de hitos, tarjeta RSVP y acabado Foil Oro, o a{' '}
                    <strong style={{ color: uiTheme.textPrimary }}>Star Elite</strong> para sumar Gala Nocturna y narración por voz automática.
                  </p>
                  {onOpenPlans && (
                    <button
                      type="button"
                      onClick={onOpenPlans}
                      style={{ backgroundColor: uiTheme.accent }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-white cursor-pointer hover:opacity-90"
                    >
                      <Crown className="w-3.5 h-3.5" />
                      <span>Activar funciones Pro / Elite</span>
                    </button>
                  )}
                </div>
              ) : (
                <div className="space-y-3.5">
                  {/* Atmosphere & Edition Label */}
                  <div
                    style={{ backgroundColor: uiTheme.cardBg, borderColor: uiTheme.border }}
                    className="rounded-xl border p-3.5 space-y-2.5"
                  >
                    <label className="block text-xs font-semibold">
                      Atmósfera visual y sello de edición
                    </label>
                    <div className="grid grid-cols-2 gap-1.5">
                      {(
                        [
                          { id: 'estandar', label: 'Estándar', eliteOnly: false },
                          { id: 'foil_oro', label: 'Foil Oro (Pro)', eliteOnly: false },
                          { id: 'aurora_editorial', label: 'Aurora Editorial (Pro)', eliteOnly: false },
                          { id: 'gala_nocturna', label: 'Gala Nocturna (Elite)', eliteOnly: true },
                        ] as Array<{ id: ExclusiveAtmosphereId; label: string; eliteOnly: boolean }>
                      ).map((opt) => {
                        const lockedOpt = opt.eliteOnly && !hasEliteAccess;
                        const active =
                          (letter.exclusiveSuite?.atmosphere ?? 'estandar') === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => {
                              if (lockedOpt) {
                                onOpenPlans?.();
                                return;
                              }
                              updateExclusiveSuite({ atmosphere: opt.id });
                            }}
                            style={{
                              backgroundColor: active ? uiTheme.accent : uiTheme.softControlBg,
                              color: active ? '#FFFFFF' : uiTheme.textPrimary,
                            }}
                            className="inline-flex items-center justify-between gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-medium cursor-pointer"
                          >
                            <span className="truncate">{opt.label}</span>
                            {lockedOpt && <Lock className="w-3 h-3 shrink-0 opacity-75" />}
                          </button>
                        );
                      })}
                    </div>

                    <input
                      type="text"
                      maxLength={80}
                      value={letter.exclusiveSuite?.editionLabel ?? ''}
                      onChange={(e) =>
                        updateExclusiveSuite({
                          editionLabel: e.target.value || undefined,
                        })
                      }
                      placeholder="Etiqueta de edición (ej. Colección Star Pro · Foil Oro)"
                      style={inputStyle}
                      className="w-full text-xs rounded-lg border px-2.5 py-1.5 focus:outline-none"
                    />

                    <input
                      type="text"
                      maxLength={220}
                      value={letter.exclusiveSuite?.epigraph ?? ''}
                      onChange={(e) =>
                        updateExclusiveSuite({
                          epigraph: e.target.value || undefined,
                        })
                      }
                      placeholder="Epígrafe literario en la parte superior de la carta..."
                      style={inputStyle}
                      className="w-full text-xs rounded-lg border px-2.5 py-1.5 focus:outline-none"
                    />
                  </div>

                  {/* Passcode Lock on Envelope */}
                  <div
                    style={{ backgroundColor: uiTheme.cardBg, borderColor: uiTheme.border }}
                    className="rounded-xl border p-3.5 space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold">
                        <KeyRound className="w-3.5 h-3.5" style={{ color: uiTheme.accent }} />
                        <span>Sobre con clave secreta (Pro)</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          const currentlyEnabled = Boolean(letter.exclusiveSuite?.passcode?.enabled);
                          updateExclusiveSuite({
                            passcode: {
                              enabled: !currentlyEnabled,
                              code: letter.exclusiveSuite?.passcode?.code || 'ESTRELLA',
                              hint: letter.exclusiveSuite?.passcode?.hint || '',
                            },
                          });
                        }}
                        style={{
                          backgroundColor: letter.exclusiveSuite?.passcode?.enabled
                            ? uiTheme.accent
                            : uiTheme.softControlBg,
                          color: letter.exclusiveSuite?.passcode?.enabled
                            ? '#FFFFFF'
                            : uiTheme.textPrimary,
                        }}
                        className="px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer"
                      >
                        {letter.exclusiveSuite?.passcode?.enabled ? 'Activada' : 'Activar'}
                      </button>
                    </div>

                    {letter.exclusiveSuite?.passcode?.enabled && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <input
                          type="text"
                          maxLength={32}
                          value={letter.exclusiveSuite.passcode.code}
                          onChange={(e) =>
                            updateExclusiveSuite({
                              passcode: {
                                enabled: true,
                                code: e.target.value,
                                hint: letter.exclusiveSuite?.passcode?.hint ?? '',
                              },
                            })
                          }
                          placeholder="Palabra o PIN clave"
                          style={inputStyle}
                          className="text-xs rounded-lg border px-2.5 py-1.5 focus:outline-none"
                        />
                        <input
                          type="text"
                          maxLength={120}
                          value={letter.exclusiveSuite.passcode.hint ?? ''}
                          onChange={(e) =>
                            updateExclusiveSuite({
                              passcode: {
                                enabled: true,
                                code: letter.exclusiveSuite?.passcode?.code ?? '',
                                hint: e.target.value,
                              },
                            })
                          }
                          placeholder="Pista opcional para el destinatario"
                          style={inputStyle}
                          className="text-xs rounded-lg border px-2.5 py-1.5 focus:outline-none"
                        />
                      </div>
                    )}
                  </div>

                  {/* Voice Narration (Star Elite) */}
                  <div
                    style={{ backgroundColor: uiTheme.cardBg, borderColor: uiTheme.border }}
                    className="rounded-xl border p-3.5 space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold">
                        <Mic className="w-3.5 h-3.5" style={{ color: uiTheme.accent }} />
                        <span>Narración por voz automática (Star Elite)</span>
                      </span>
                      {hasEliteAccess ? (
                        <button
                          type="button"
                          onClick={() => {
                            const enabled = Boolean(letter.exclusiveSuite?.voiceNarration?.enabled);
                            updateExclusiveSuite({
                              voiceNarration: {
                                enabled: !enabled,
                                voiceLabel:
                                  letter.exclusiveSuite?.voiceNarration?.voiceLabel ||
                                  'Escuchar narración',
                                rate: letter.exclusiveSuite?.voiceNarration?.rate ?? 0.94,
                              },
                            });
                          }}
                          style={{
                            backgroundColor: letter.exclusiveSuite?.voiceNarration?.enabled
                              ? uiTheme.accent
                              : uiTheme.softControlBg,
                            color: letter.exclusiveSuite?.voiceNarration?.enabled
                              ? '#FFFFFF'
                              : uiTheme.textPrimary,
                          }}
                          className="px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer"
                        >
                          {letter.exclusiveSuite?.voiceNarration?.enabled ? 'Activada' : 'Activar'}
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onOpenPlans?.()}
                          style={{ color: uiTheme.accent }}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold hover:underline cursor-pointer"
                        >
                          <Lock className="w-3 h-3" />
                          <span>Solo Elite</span>
                        </button>
                      )}
                    </div>

                    {hasEliteAccess && letter.exclusiveSuite?.voiceNarration?.enabled && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <input
                          type="text"
                          maxLength={50}
                          value={letter.exclusiveSuite.voiceNarration.voiceLabel ?? ''}
                          onChange={(e) =>
                            updateExclusiveSuite({
                              voiceNarration: {
                                enabled: true,
                                voiceLabel: e.target.value,
                                rate: letter.exclusiveSuite?.voiceNarration?.rate ?? 0.94,
                              },
                            })
                          }
                          placeholder="Texto botón (ej. Escuchar narración)"
                          style={inputStyle}
                          className="text-xs rounded-lg border px-2.5 py-1.5 focus:outline-none"
                        />
                        <select
                          value={String(letter.exclusiveSuite.voiceNarration.rate ?? 0.94)}
                          onChange={(e) =>
                            updateExclusiveSuite({
                              voiceNarration: {
                                enabled: true,
                                voiceLabel:
                                  letter.exclusiveSuite?.voiceNarration?.voiceLabel ||
                                  'Escuchar narración',
                                rate: Number(e.target.value),
                              },
                            })
                          }
                          style={inputStyle}
                          className="text-xs rounded-lg border px-2.5 py-1.5 focus:outline-none"
                        >
                          <option value="0.86">Cadencia lenta (0.86x)</option>
                          <option value="0.94">Cadencia cálida (0.94x)</option>
                          <option value="1.05">Cadencia ágil (1.05x)</option>
                        </select>
                      </div>
                    )}
                  </div>

                  {/* Interactive Timeline (Pro/Elite) */}
                  <div
                    style={{ backgroundColor: uiTheme.cardBg, borderColor: uiTheme.border }}
                    className="rounded-xl border p-3.5 space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold">
                        <Clock className="w-3.5 h-3.5" style={{ color: uiTheme.accent }} />
                        <span>Línea de tiempo de hitos</span>
                      </span>
                      {(letter.exclusiveSuite?.timeline?.events.length ?? 0) < 6 && (
                        <button
                          type="button"
                          onClick={handleAddTimelineEvent}
                          style={{ backgroundColor: uiTheme.softControlBg, color: uiTheme.textPrimary }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium cursor-pointer hover:opacity-85"
                        >
                          <Plus className="w-3 h-3" />
                          <span>Añadir hito</span>
                        </button>
                      )}
                    </div>

                    {letter.exclusiveSuite?.timeline && letter.exclusiveSuite.timeline.events.length > 0 && (
                      <div className="space-y-2">
                        <input
                          type="text"
                          maxLength={80}
                          value={letter.exclusiveSuite.timeline.title}
                          onChange={(e) =>
                            updateExclusiveSuite({
                              timeline: {
                                ...letter.exclusiveSuite!.timeline!,
                                title: e.target.value,
                              },
                            })
                          }
                          placeholder="Título de la línea de tiempo"
                          style={inputStyle}
                          className="w-full text-xs font-semibold rounded-lg border px-2.5 py-1.5 focus:outline-none"
                        />
                        {letter.exclusiveSuite.timeline.events.map((ev) => (
                          <div
                            key={ev.id}
                            style={{ borderColor: uiTheme.border }}
                            className="rounded-lg border p-2.5 space-y-1.5"
                          >
                            <div className="flex items-center gap-1.5">
                              <input
                                type="text"
                                maxLength={32}
                                value={ev.date}
                                onChange={(e) =>
                                  handleUpdateTimelineEvent(ev.id, 'date', e.target.value)
                                }
                                placeholder="Fecha / Capítulo"
                                style={inputStyle}
                                className="w-28 text-[11px] rounded border px-2 py-1 focus:outline-none"
                              />
                              <input
                                type="text"
                                maxLength={80}
                                value={ev.title}
                                onChange={(e) =>
                                  handleUpdateTimelineEvent(ev.id, 'title', e.target.value)
                                }
                                placeholder="Título del hito"
                                style={inputStyle}
                                className="flex-1 text-[11px] rounded border px-2 py-1 focus:outline-none"
                              />
                              <button
                                type="button"
                                onClick={() => handleRemoveTimelineEvent(ev.id)}
                                aria-label="Eliminar hito"
                                className="p-1 rounded cursor-pointer hover:opacity-70"
                                style={{ color: uiTheme.textMuted }}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                            <input
                              type="text"
                              maxLength={240}
                              value={ev.detail}
                              onChange={(e) =>
                                handleUpdateTimelineEvent(ev.id, 'detail', e.target.value)
                              }
                              placeholder="Detalle breve del recuerdo..."
                              style={inputStyle}
                              className="w-full text-[11px] rounded border px-2 py-1 focus:outline-none"
                            />
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Interactive RSVP Card (Pro/Elite) */}
                  <div
                    style={{ backgroundColor: uiTheme.cardBg, borderColor: uiTheme.border }}
                    className="rounded-xl border p-3.5 space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold">
                        <Send className="w-3.5 h-3.5" style={{ color: uiTheme.accent }} />
                        <span>Tarjeta de confirmación RSVP</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          const enabled = Boolean(letter.exclusiveSuite?.rsvpCard?.enabled);
                          updateExclusiveSuite({
                            rsvpCard: {
                              enabled: !enabled,
                              prompt:
                                letter.exclusiveSuite?.rsvpCard?.prompt ||
                                '¿Confirmas tu asistencia a nuestra celebración?',
                              acceptLabel:
                                letter.exclusiveSuite?.rsvpCard?.acceptLabel ||
                                'Confirmar asistencia',
                              notePlaceholder:
                                letter.exclusiveSuite?.rsvpCard?.notePlaceholder ||
                                'Déjame una nota breve...',
                            },
                          });
                        }}
                        style={{
                          backgroundColor: letter.exclusiveSuite?.rsvpCard?.enabled
                            ? uiTheme.accent
                            : uiTheme.softControlBg,
                          color: letter.exclusiveSuite?.rsvpCard?.enabled
                            ? '#FFFFFF'
                            : uiTheme.textPrimary,
                        }}
                        className="px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer"
                      >
                        {letter.exclusiveSuite?.rsvpCard?.enabled ? 'Activada' : 'Activar'}
                      </button>
                    </div>

                    {letter.exclusiveSuite?.rsvpCard?.enabled && (
                      <div className="space-y-2">
                        <input
                          type="text"
                          maxLength={180}
                          value={letter.exclusiveSuite.rsvpCard.prompt}
                          onChange={(e) =>
                            updateExclusiveSuite({
                              rsvpCard: {
                                ...letter.exclusiveSuite!.rsvpCard!,
                                prompt: e.target.value,
                              },
                            })
                          }
                          placeholder="Pregunta RSVP..."
                          style={inputStyle}
                          className="w-full text-xs rounded-lg border px-2.5 py-1.5 focus:outline-none"
                        />
                        <input
                          type="text"
                          maxLength={60}
                          value={letter.exclusiveSuite.rsvpCard.acceptLabel}
                          onChange={(e) =>
                            updateExclusiveSuite({
                              rsvpCard: {
                                ...letter.exclusiveSuite!.rsvpCard!,
                                acceptLabel: e.target.value,
                              },
                            })
                          }
                          placeholder="Texto del botón (ej. ¡Sí, allí estaré!)"
                          style={inputStyle}
                          className="w-full text-xs rounded-lg border px-2.5 py-1.5 focus:outline-none"
                        />
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 2: ESTÉTICA Y MÚSICA */}
        {activeTab === 'diseno' && designSubTab === 'papel' && (
          <div className="space-y-6">
            {/* 1-Click Curated Collections */}
            <div className="space-y-3">
              <div className="flex items-baseline justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold">Colecciones de estilo en 1 clic</h2>
                  <p className="text-xs" style={{ color: uiTheme.textMuted }}>
                    Combina papel, fuente, marco, lacre y lámina al instante.
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {CURATED_QUICK_STYLES.map((st) => {
                  const pt = PAPER_THEMES[st.paperTheme];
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
                        if (onApplyQuickStyle) {
                          onApplyQuickStyle(st.id);
                        } else {
                          onChange({
                            ...letter,
                            paperTheme: st.paperTheme,
                            paperTexture: st.paperTexture,
                            borderDecoration: st.borderDecoration,
                            dividerDecoration: st.dividerDecoration,
                            fontFamily: st.fontFamily,
                            sealColor: st.sealColor,
                            sealEmblem: st.sealEmblem,
                            keepsakePreset: st.keepsakePreset,
                            stickers: st.stickers.map((s) => ({ ...s })),
                          });
                        }
                      }}
                      style={{
                        backgroundColor: uiTheme.cardBg,
                        borderColor: active ? uiTheme.accent : uiTheme.border,
                      }}
                      className="flex items-center gap-3 rounded-xl border p-3 text-left transition-transform active:scale-[0.98] cursor-pointer"
                    >
                      <span
                        aria-hidden="true"
                        style={{ backgroundColor: pt.paperBg, borderColor: pt.borderHairline }}
                        className="relative h-9 w-9 shrink-0 rounded-lg border flex items-center justify-center shadow-xs"
                      >
                        <span
                          className="h-3.5 w-3.5 rounded-full border border-white/80 shadow-xs"
                          style={{ backgroundColor: pt.accentColor }}
                        />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center justify-between gap-1.5 text-xs font-semibold truncate">
                          <span className="truncate">{st.label}</span>
                          {locked && (
                            <span
                              className="inline-flex items-center gap-0.5 text-[10px] font-medium shrink-0"
                              style={{ color: uiTheme.accent }}
                            >
                              <Lock className="w-3 h-3" />
                              <span>Pro</span>
                            </span>
                          )}
                        </span>
                        <span className="block text-[11px] truncate" style={{ color: uiTheme.textMuted }}>
                          {st.subtitle}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Paper Theme Selector */}
            <div style={{ borderColor: uiTheme.border }} className="pt-5 border-t space-y-3">
              <h2 className="text-sm font-semibold">Color del papel y tinta</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {(Object.keys(PAPER_THEMES) as PaperThemeId[]).map((themeId) => {
                  const t = PAPER_THEMES[themeId];
                  const active = letter.paperTheme === themeId;
                  return (
                    <button
                      key={themeId}
                      type="button"
                      onClick={() => updateField('paperTheme', themeId)}
                      style={{
                        backgroundColor: uiTheme.cardBg,
                        borderColor: active ? uiTheme.accent : uiTheme.border,
                      }}
                      className="flex items-center gap-3 rounded-xl border p-3 text-left transition-colors cursor-pointer"
                    >
                      <span
                        aria-hidden="true"
                        style={{ backgroundColor: t.paperBg, borderColor: t.borderHairline }}
                        className="h-9 w-9 shrink-0 rounded-lg border flex items-center justify-center font-editorial text-base font-semibold"
                      >
                        <span style={{ color: t.inkPrimary }}>Aa</span>
                      </span>
                      <span className="min-w-0">
                        <span className="block text-xs font-semibold truncate">{t.name}</span>
                        <span className="block text-[11px] truncate" style={{ color: uiTheme.textMuted }}>
                          {t.subtitle}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Font Family Selector by Cultural Style */}
            <div style={{ borderColor: uiTheme.border }} className="pt-5 border-t space-y-3">
              <div>
                <h2 className="text-sm font-semibold">Fuentes por estilo cultural</h2>
                <p className="text-xs" style={{ color: uiTheme.textMuted }}>
                  Tipografía europea clásica, americana retro o asiática zen.
                </p>
              </div>

              <div
                style={{ backgroundColor: uiTheme.softControlBg }}
                className="flex items-center gap-1 p-1 rounded-xl"
              >
                {(
                  [
                    { id: 'todas', label: `Todas (${FONT_OPTIONS.length})` },
                    { id: 'europeo', label: 'Europeo' },
                    { id: 'americano', label: 'Americano' },
                    { id: 'asiatico', label: 'Asiático' },
                  ] as const
                ).map((reg) => (
                  <button
                    key={reg.id}
                    type="button"
                    onClick={() => setFontRegionFilter(reg.id)}
                    style={{
                      backgroundColor: fontRegionFilter === reg.id ? uiTheme.cardBg : 'transparent',
                      color: fontRegionFilter === reg.id ? uiTheme.textPrimary : uiTheme.textMuted,
                    }}
                    className="flex-1 py-1.5 px-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                  >
                    {reg.label}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {visibleFonts.map((font) => {
                  const active = letter.fontFamily === font.id;
                  const regionLabel =
                    font.region === 'europeo'
                      ? 'Europeo'
                      : font.region === 'americano'
                      ? 'Americano'
                      : 'Asiático';
                  return (
                    <button
                      key={font.id}
                      type="button"
                      onClick={() => updateField('fontFamily', font.id as FontFamilyId)}
                      style={{
                        backgroundColor: uiTheme.cardBg,
                        borderColor: active ? uiTheme.accent : uiTheme.border,
                      }}
                      className="rounded-xl border p-3 text-left transition-colors cursor-pointer"
                    >
                      <span className={`${font.cssClass} block text-lg leading-tight truncate`}>
                        {font.sampleText}
                      </span>
                      <span
                        className="mt-1.5 flex items-center gap-1.5 text-[11px]"
                        style={{ color: uiTheme.textMuted }}
                      >
                        <span className="font-semibold" style={{ color: uiTheme.textPrimary }}>
                          {font.name}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{regionLabel}</span>
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="pt-1 space-y-3">
                <div>
                  <span className="block text-xs font-medium mb-1.5" style={{ color: uiTheme.textMuted }}>
                    Tamaño del texto
                  </span>
                  <div
                    style={{ backgroundColor: uiTheme.softControlBg }}
                    className="flex items-center gap-1 p-1 rounded-xl"
                  >
                    {FONT_SIZE_OPTIONS.map((sz) => (
                      <button
                        key={sz.id}
                        type="button"
                        onClick={() => updateField('fontSize', sz.id as FontSizeId)}
                        style={{
                          backgroundColor: letter.fontSize === sz.id ? uiTheme.cardBg : 'transparent',
                          color: letter.fontSize === sz.id ? uiTheme.textPrimary : uiTheme.textMuted,
                        }}
                        className="flex-1 py-1.5 px-3 text-xs font-medium rounded-lg transition-colors cursor-pointer"
                      >
                        {sz.label}
                      </button>
                    ))}
                  </div>
                </div>

                <label className="flex items-center justify-between gap-4 cursor-pointer">
                  <div>
                    <span className="block text-xs font-semibold">Letra capitular inicial</span>
                    <span className="block text-[11px]" style={{ color: uiTheme.textMuted }}>
                      Destaca la primera letra de la portada.
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={letter.useDropCap}
                    onChange={(e) => updateField('useDropCap', e.target.checked)}
                    style={{ accentColor: uiTheme.accent }}
                    className="h-4 w-4 cursor-pointer"
                  />
                </label>
              </div>
            </div>

            {/* Ornamental Borders, Dividers & Paper Textures */}
            <div style={{ borderColor: uiTheme.border }} className="pt-5 border-t space-y-4">
              <div>
                <h2 className="text-sm font-semibold">Decoración de página</h2>
                <p className="text-xs" style={{ color: uiTheme.textMuted }}>
                  Marcos grabados, textura del pliego y separadores.
                </p>
              </div>

              <div>
                <span className="block text-xs font-medium mb-2" style={{ color: uiTheme.textMuted }}>
                  Marco decorativo
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {BORDER_DECORATIONS.map((b) => {
                    const active = letter.borderDecoration === b.id;
                    const activePaper = PAPER_THEMES[letter.paperTheme];
                    return (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => updateField('borderDecoration', b.id as BorderDecorationId)}
                        style={{
                          backgroundColor: uiTheme.cardBg,
                          borderColor: active ? uiTheme.accent : uiTheme.border,
                        }}
                        className="flex items-center gap-2.5 rounded-xl border p-2.5 text-left transition-colors cursor-pointer"
                      >
                        <div
                          aria-hidden="true"
                          style={{
                            backgroundColor: activePaper.paperBg,
                            borderColor: activePaper.borderHairline,
                          }}
                          className="relative h-10 w-8 shrink-0 rounded border overflow-hidden"
                        >
                          <div className="scale-[0.45] origin-top-left w-[222%] h-[222%]">
                            <LetterBorderOverlay
                              styleId={b.id}
                              borderColor={activePaper.borderHairline}
                              accentColor={activePaper.accentColor}
                            />
                          </div>
                        </div>
                        <div className="min-w-0">
                          <span className="block text-xs font-semibold truncate">{b.name}</span>
                          <span className="block text-[11px] truncate" style={{ color: uiTheme.textMuted }}>
                            {b.description}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <span className="block text-xs font-medium mb-2" style={{ color: uiTheme.textMuted }}>
                  Separador ornamental
                </span>
                <div className="grid grid-cols-2 gap-2">
                  {DIVIDER_DECORATIONS.map((div) => {
                    const active = letter.dividerDecoration === div.id;
                    return (
                      <button
                        key={div.id}
                        type="button"
                        onClick={() => updateField('dividerDecoration', div.id as DividerDecorationId)}
                        style={{
                          backgroundColor: active ? uiTheme.softControlBg : uiTheme.cardBg,
                          borderColor: active ? uiTheme.accent : uiTheme.border,
                          color: uiTheme.textPrimary,
                        }}
                        className="rounded-xl border px-3 py-2 text-left cursor-pointer transition-colors"
                      >
                        <span className="block text-xs font-semibold truncate">{div.name}</span>
                        <div className="-my-5 scale-75 origin-center pointer-events-none">
                          <OrnamentalDivider
                            styleId={div.id}
                            lineColor={uiTheme.border}
                            accentColor={active ? uiTheme.accent : uiTheme.textMuted}
                          />
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <span className="block text-xs font-medium mb-2" style={{ color: uiTheme.textMuted }}>
                  Textura del papel
                </span>
                <div className="grid grid-cols-2 gap-2">
                  {PAPER_TEXTURES.map((tex) => {
                    const active = letter.paperTexture === tex.id;
                    const activePaper = PAPER_THEMES[letter.paperTheme];
                    return (
                      <button
                        key={tex.id}
                        type="button"
                        onClick={() => updateField('paperTexture', tex.id as PaperTextureId)}
                        style={{
                          backgroundColor: active ? uiTheme.softControlBg : uiTheme.cardBg,
                          borderColor: active ? uiTheme.accent : uiTheme.border,
                          color: uiTheme.textPrimary,
                        }}
                        className="flex items-center gap-2.5 px-3 py-2 rounded-xl border text-xs font-medium text-left cursor-pointer transition-colors"
                      >
                        <span
                          aria-hidden="true"
                          style={{
                            backgroundColor: activePaper.paperBg,
                            borderColor: activePaper.borderHairline,
                          }}
                          className={`${tex.cssClass} h-7 w-7 shrink-0 rounded-md border`}
                        />
                        <span className="truncate font-semibold">{tex.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'diseno' && designSubTab === 'lacre' && (
          <div className="space-y-6">
            {/* Wax Seal Color & Emblem */}
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <h2 className="text-sm font-semibold">Sello de lacre</h2>
                  <p className="text-xs" style={{ color: uiTheme.textMuted }}>
                    Personaliza el color y el relieve del sobre.
                  </p>
                </div>
                <WaxSeal
                  colorId={letter.sealColor}
                  emblemId={letter.sealEmblem}
                  senderName={letter.sender}
                  size={54}
                />
              </div>

              <div>
                <span className="block text-xs font-medium mb-2" style={{ color: uiTheme.textMuted }}>
                  Color de cera
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  {(Object.keys(SEAL_COLORS) as SealColorId[]).map((colorId) => {
                    const c = SEAL_COLORS[colorId];
                    const active = letter.sealColor === colorId;
                    return (
                      <button
                        key={colorId}
                        type="button"
                        onClick={() => updateField('sealColor', colorId)}
                        style={{
                          backgroundColor: active ? uiTheme.accent : uiTheme.cardBg,
                          borderColor: active ? uiTheme.accent : uiTheme.border,
                          color: active ? '#FFFFFF' : uiTheme.textPrimary,
                        }}
                        className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs font-medium cursor-pointer transition-colors"
                      >
                        <span
                          aria-hidden="true"
                          style={{ backgroundColor: c.base }}
                          className="h-3 w-3 rounded-full shrink-0 border border-black/15"
                        />
                        <span>{c.name.replace('Lacre ', '').replace('Cera ', '')}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <span className="block text-xs font-medium mb-2" style={{ color: uiTheme.textMuted }}>
                  Emblema grabado
                </span>
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                  {SEAL_EMBLEMS.map((emb) => {
                    const active = letter.sealEmblem === emb.id;
                    return (
                      <button
                        key={emb.id}
                        type="button"
                        onClick={() => updateField('sealEmblem', emb.id as SealEmblemId)}
                        style={{
                          backgroundColor: active ? uiTheme.accent : uiTheme.cardBg,
                          borderColor: active ? uiTheme.accent : uiTheme.border,
                          color: active ? '#FFFFFF' : uiTheme.textPrimary,
                        }}
                        className="py-2 px-2.5 rounded-lg border text-xs font-medium cursor-pointer transition-colors truncate"
                      >
                        {emb.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Interactive Stickers Studio */}
            <div style={{ borderColor: uiTheme.border }} className="pt-5 border-t space-y-4">
              <div className="flex items-baseline justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold">Stickers decorativos</h2>
                  <p className="text-xs" style={{ color: uiTheme.textMuted }}>
                    Toca un sticker para pegarlo en la hoja (máximo 6).
                  </p>
                </div>
                <span className="font-mono-tabular text-xs" style={{ color: uiTheme.textMuted }}>
                  {letter.stickers.length}/6
                </span>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {['Todos', 'Romántico', 'Botánico', 'Celeste', 'Postal'].map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setStickerCategoryFilter(cat)}
                    style={{
                      backgroundColor:
                        stickerCategoryFilter === cat ? uiTheme.accent : uiTheme.softControlBg,
                      color: stickerCategoryFilter === cat ? '#FFFFFF' : uiTheme.textPrimary,
                    }}
                    className="px-2.5 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer"
                  >
                    {cat}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-4 gap-2">
                {visibleStickers.map((stk) => (
                  <button
                    key={stk.kind}
                    type="button"
                    disabled={letter.stickers.length >= 6}
                    onClick={() => handleAddSticker(stk.kind)}
                    style={{ backgroundColor: uiTheme.cardBg, borderColor: uiTheme.border }}
                    className="flex flex-col items-center justify-center gap-1 rounded-xl border p-2 text-center transition-transform hover:scale-105 active:scale-95 disabled:opacity-45 cursor-pointer"
                    title={`Añadir sticker: ${stk.name}`}
                  >
                    <StickerGraphic kind={stk.kind} sizePx={44} />
                    <span className="text-[10px] font-medium truncate w-full">{stk.name}</span>
                  </button>
                ))}
              </div>

              {letter.stickers.length > 0 && (
                <div className="space-y-2.5 pt-2">
                  <span className="block text-xs font-medium" style={{ color: uiTheme.textMuted }}>
                    Stickers puestos en tu carta
                  </span>
                  {letter.stickers.map((stk) => {
                    const meta = STICKER_CATALOG.find((s) => s.kind === stk.kind);
                    return (
                      <div
                        key={stk.id}
                        style={{ backgroundColor: uiTheme.cardBg, borderColor: uiTheme.border }}
                        className="rounded-xl border p-3 space-y-2.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2.5">
                            <StickerGraphic kind={stk.kind} sizePx={30} />
                            <span className="text-xs font-semibold">{meta?.name ?? 'Sticker'}</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleRemoveSticker(stk.id)}
                            aria-label="Quitar sticker"
                            className="p-1 rounded cursor-pointer hover:opacity-70"
                            style={{ color: uiTheme.textMuted }}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <div className="grid grid-cols-2 gap-2">
                          <select
                            value={stk.position}
                            onChange={(e) =>
                              handleUpdateSticker(
                                stk.id,
                                'position',
                                e.target.value as StickerPositionId
                              )
                            }
                            aria-label="Posición del sticker"
                            style={inputStyle}
                            className="rounded-lg border px-2 py-1.5 text-xs focus:outline-none"
                          >
                            {STICKER_POSITIONS.map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.label}
                              </option>
                            ))}
                          </select>

                          <select
                            value={stk.size}
                            onChange={(e) =>
                              handleUpdateSticker(stk.id, 'size', e.target.value as StickerSizeId)
                            }
                            aria-label="Tamaño del sticker"
                            style={inputStyle}
                            className="rounded-lg border px-2 py-1.5 text-xs focus:outline-none"
                          >
                            {STICKER_SIZES.map((s) => (
                              <option key={s.id} value={s.id}>
                                Tamaño {s.label}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="space-y-1">
                          <div className="flex items-center justify-between text-[11px]" style={{ color: uiTheme.textMuted }}>
                            <span>Inclinación</span>
                            <button
                              type="button"
                              onClick={() => handleUpdateSticker(stk.id, 'rotation', 0)}
                              className="font-mono-tabular hover:underline cursor-pointer"
                            >
                              {stk.rotation}° (centrar)
                            </button>
                          </div>
                          <input
                            type="range"
                            min={-45}
                            max={45}
                            value={stk.rotation}
                            onChange={(e) =>
                              handleUpdateSticker(stk.id, 'rotation', Number(e.target.value))
                            }
                            aria-label="Inclinación del sticker"
                            style={{ accentColor: uiTheme.accent }}
                            className="w-full cursor-pointer"
                          />
                        </div>

                        <input
                          type="text"
                          value={stk.note ?? ''}
                          onChange={(e) => handleUpdateSticker(stk.id, 'note', e.target.value)}
                          placeholder="Mensaje breve al tocar el sticker (opcional)"
                          aria-label="Nota del sticker"
                          style={inputStyle}
                          className="w-full rounded-lg border px-2.5 py-1.5 text-xs focus:outline-none"
                        />
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'diseno' && designSubTab === 'musica' && (
          <div className="space-y-6">
            {/* Music & Custom Audio / Spotify / YouTube */}
            <div className="space-y-3.5">
              <div>
                <h2 className="text-sm font-semibold flex items-center gap-1.5">
                  <Music className="w-4 h-4" style={{ color: uiTheme.accent }} />
                  <span>Música del archivo</span>
                </h2>
                <p className="text-xs" style={{ color: uiTheme.textMuted }}>
                  Melodías ambientales, archivos MP3/WAV/MP4 o enlaces de Spotify y YouTube.
                </p>
              </div>

              <div className="space-y-2">
                {MELODIES.map((m) => {
                  const active = letter.melody === m.id;
                  const parsedSpotify =
                    m.id === 'spotify' ? parseSpotifyUrl(letter.customMusicUrl) : null;
                  const parsedYouTube =
                    m.id === 'youtube' ? parseYouTubeUrl(letter.customMusicUrl) : null;
                  const canPreview =
                    m.id !== 'none' &&
                    m.id !== 'spotify' &&
                    m.id !== 'youtube' &&
                    (m.id !== 'custom_audio' || Boolean(audioObjectUrl || letter.customMusicUrl));

                  return (
                    <div
                      key={m.id}
                      style={{
                        backgroundColor: uiTheme.cardBg,
                        borderColor: active ? uiTheme.accent : uiTheme.border,
                      }}
                      className="rounded-xl border p-3 transition-colors space-y-2.5"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <button
                          type="button"
                          onClick={() => updateField('melody', m.id)}
                          className="flex-1 text-left cursor-pointer"
                        >
                          <span className="block text-xs font-semibold">{m.name}</span>
                          <span className="block text-[11px]" style={{ color: uiTheme.textMuted }}>
                            {m.id === 'custom_audio' && letter.customMusicName
                              ? `Archivo: ${letter.customMusicName}`
                              : (m.id === 'spotify' || m.id === 'youtube') && letter.customMusicName
                              ? letter.customMusicName
                              : m.description}
                          </span>
                        </button>

                        {canPreview && (
                          <button
                            type="button"
                            onClick={() => {
                              updateField('melody', m.id);
                              onPreviewMelody(m.id);
                            }}
                            aria-label={`Escuchar ${m.name}`}
                            style={{
                              backgroundColor: uiTheme.softControlBg,
                              color: uiTheme.textPrimary,
                            }}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer"
                          >
                            {active && isPlayingMelody ? (
                              <>
                                <Pause className="w-3.5 h-3.5" />
                                <span>Pausar</span>
                              </>
                            ) : (
                              <>
                                <Play className="w-3.5 h-3.5" />
                                <span>Probar</span>
                              </>
                            )}
                          </button>
                        )}
                      </div>

                      {m.id === 'custom_audio' && active && (
                        <div className="pt-2 border-t space-y-2.5" style={{ borderColor: uiTheme.border }}>
                          <input
                            ref={audioInputRef}
                            type="file"
                            accept="audio/*,video/mp4,.mp4,.m4a,.mp3,.wav,.ogg"
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (file) onUploadAudio(file);
                              e.target.value = '';
                            }}
                            className="hidden"
                          />

                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() => audioInputRef.current?.click()}
                              style={{ backgroundColor: uiTheme.softControlBg, color: uiTheme.textPrimary }}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer"
                            >
                              <Upload className="w-3.5 h-3.5" />
                              <span>{audioObjectUrl ? 'Cambiar audio / MP4' : 'Subir MP3 / WAV / MP4'}</span>
                            </button>

                            {audioObjectUrl && (
                              <button
                                type="button"
                                onClick={onRemoveAudio}
                                style={{ color: uiTheme.textMuted }}
                                className="text-xs hover:underline cursor-pointer"
                              >
                                Quitar archivo
                              </button>
                            )}
                          </div>

                          <div>
                            <label
                              htmlFor="field-custom-music-url"
                              className="block text-[11px] mb-1"
                              style={{ color: uiTheme.textMuted }}
                            >
                              O pega un enlace directo (.mp3 / .ogg / .mp4):
                            </label>
                            <input
                              id="field-custom-music-url"
                              type="url"
                              value={letter.customMusicUrl ?? ''}
                              onChange={(e) =>
                                onChange({
                                  ...letter,
                                  melody: 'custom_audio',
                                  customMusicUrl: e.target.value,
                                })
                              }
                              placeholder="https://.../cancion.mp3 o .mp4"
                              style={inputStyle}
                              className="w-full rounded-lg border px-2.5 py-1.5 font-mono-tabular text-xs focus:outline-none"
                            />
                          </div>
                        </div>
                      )}

                      {m.id === 'spotify' && active && (
                        <div className="pt-2 border-t space-y-2.5" style={{ borderColor: uiTheme.border }}>
                          <div>
                            <label
                              htmlFor="field-spotify-url"
                              className="block text-[11px] font-medium mb-1"
                              style={{ color: uiTheme.textMuted }}
                            >
                              Enlace de Spotify (canción, álbum o playlist):
                            </label>
                            <input
                              id="field-spotify-url"
                              type="url"
                              value={letter.customMusicUrl ?? ''}
                              onChange={(e) =>
                                onChange({
                                  ...letter,
                                  melody: 'spotify',
                                  customMusicUrl: e.target.value,
                                })
                              }
                              placeholder="https://open.spotify.com/track/..."
                              style={inputStyle}
                              className="w-full rounded-lg border px-2.5 py-1.5 font-mono-tabular text-xs focus:outline-none"
                            />
                          </div>

                          <div>
                            <label
                              htmlFor="field-spotify-title"
                              className="block text-[11px] mb-1"
                              style={{ color: uiTheme.textMuted }}
                            >
                              Nombre visible (opcional):
                            </label>
                            <input
                              id="field-spotify-title"
                              type="text"
                              value={letter.customMusicName ?? ''}
                              onChange={(e) =>
                                onChange({
                                  ...letter,
                                  melody: 'spotify',
                                  customMusicName: e.target.value,
                                })
                              }
                              placeholder="Ej. Nuestra canción en Spotify"
                              style={inputStyle}
                              className="w-full rounded-lg border px-2.5 py-1.5 text-xs focus:outline-none"
                            />
                          </div>

                          {letter.customMusicUrl?.trim() ? (
                            parsedSpotify ? (
                              <div className="space-y-2">
                                <p className="text-[11px] font-medium" style={{ color: '#15803D' }}>
                                  ✓ {parsedSpotify.label} detectada y lista
                                </p>
                                <iframe
                                  title="Vista previa Spotify"
                                  src={parsedSpotify.embedUrl}
                                  width="100%"
                                  height="152"
                                  allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
                                  loading="lazy"
                                  className="rounded-xl border-0 w-full"
                                />
                              </div>
                            ) : (
                              <p className="text-[11px] text-amber-600">
                                Pega un enlace válido de open.spotify.com.
                              </p>
                            )
                          ) : null}
                        </div>
                      )}

                      {m.id === 'youtube' && active && (
                        <div className="pt-2 border-t space-y-2.5" style={{ borderColor: uiTheme.border }}>
                          <div>
                            <label
                              htmlFor="field-youtube-url"
                              className="block text-[11px] font-medium mb-1"
                              style={{ color: uiTheme.textMuted }}
                            >
                              Enlace de YouTube o YouTube Music:
                            </label>
                            <input
                              id="field-youtube-url"
                              type="url"
                              value={letter.customMusicUrl ?? ''}
                              onChange={(e) =>
                                onChange({
                                  ...letter,
                                  melody: 'youtube',
                                  customMusicUrl: e.target.value,
                                })
                              }
                              placeholder="https://www.youtube.com/watch?v=... o https://youtu.be/..."
                              style={inputStyle}
                              className="w-full rounded-lg border px-2.5 py-1.5 font-mono-tabular text-xs focus:outline-none"
                            />
                          </div>

                          <div>
                            <label
                              htmlFor="field-youtube-title"
                              className="block text-[11px] mb-1"
                              style={{ color: uiTheme.textMuted }}
                            >
                              Título visible (opcional):
                            </label>
                            <input
                              id="field-youtube-title"
                              type="text"
                              value={letter.customMusicName ?? ''}
                              onChange={(e) =>
                                onChange({
                                  ...letter,
                                  melody: 'youtube',
                                  customMusicName: e.target.value,
                                })
                              }
                              placeholder="Ej. Banda sonora de esta carta"
                              style={inputStyle}
                              className="w-full rounded-lg border px-2.5 py-1.5 text-xs focus:outline-none"
                            />
                          </div>

                          {letter.customMusicUrl?.trim() ? (
                            parsedYouTube ? (
                              <div className="space-y-2">
                                <p className="text-[11px] font-medium" style={{ color: '#15803D' }}>
                                  ✓ {parsedYouTube.label} listo para sonar
                                </p>
                                <div className="overflow-hidden rounded-xl bg-black aspect-video">
                                  <iframe
                                    title="Vista previa YouTube"
                                    src={parsedYouTube.getEmbedUrl({
                                      autoplay: false,
                                      loop: letter.musicLoop,
                                    })}
                                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                                    allowFullScreen
                                    loading="lazy"
                                    className="w-full h-full border-0"
                                  />
                                </div>
                              </div>
                            ) : (
                              <p className="text-[11px] text-amber-600">
                                Pega un enlace válido de youtube.com, youtu.be o music.youtube.com.
                              </p>
                            )
                          ) : null}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {letter.melody !== 'none' && letter.melody !== 'spotify' && (
                <div
                  style={{ backgroundColor: uiTheme.cardBg, borderColor: uiTheme.border }}
                  className="rounded-xl border p-3.5 space-y-3"
                >
                  {letter.melody !== 'youtube' && (
                    <div>
                      <div className="flex justify-between text-xs mb-1">
                        <span style={{ color: uiTheme.textMuted }}>Volumen de la música</span>
                        <span className="font-mono-tabular">{letter.musicVolume}%</span>
                      </div>
                      <input
                        type="range"
                        min={10}
                        max={100}
                        value={letter.musicVolume}
                        onChange={(e) => updateField('musicVolume', Number(e.target.value))}
                        style={{ accentColor: uiTheme.accent }}
                        className="w-full cursor-pointer"
                      />
                    </div>
                  )}

                  <label className="flex items-center justify-between text-xs cursor-pointer">
                    <span>Repetir música continuamente mientras lee</span>
                    <input
                      type="checkbox"
                      checked={letter.musicLoop}
                      onChange={(e) => updateField('musicLoop', e.target.checked)}
                      style={{ accentColor: uiTheme.accent }}
                      className="h-4 w-4 cursor-pointer"
                    />
                  </label>
                </div>
              )}

              {/* Pestaña / Estudio de Sonido EQ, Capa Ambiental y SFX (v4.0) */}
              <div
                style={{ backgroundColor: uiTheme.cardBg, borderColor: uiTheme.border }}
                className="rounded-xl border p-4 space-y-4"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-xs font-semibold flex items-center gap-1.5">
                      <span>Estudio de Sonido y Ecualizador</span>
                      {!hasProAccess && (
                        <span
                          style={{ color: uiTheme.accent }}
                          className="inline-flex items-center gap-0.5 text-[10px] font-semibold"
                        >
                          <Lock className="w-3 h-3" />
                          <span>Pro</span>
                        </span>
                      )}
                    </h3>
                    <p className="text-[11px]" style={{ color: uiTheme.textMuted }}>
                      Modifica graves, agudos, velocidad, ambiente de fondo y efectos sonoros del sobre.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handlePatchSound({ ...DEFAULT_SOUND_SETTINGS })}
                    style={{ backgroundColor: uiTheme.softControlBg, color: uiTheme.textPrimary }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium cursor-pointer hover:opacity-85 shrink-0"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Reiniciar</span>
                  </button>
                </div>

                {!hasProAccess && onOpenPlans && (
                  <div
                    style={{ backgroundColor: uiTheme.softControlBg, borderColor: uiTheme.border }}
                    className="rounded-lg border px-3 py-2 flex items-center justify-between gap-2 text-[11px]"
                  >
                    <span className="inline-flex items-center gap-1.5 min-w-0" style={{ color: uiTheme.textMuted }}>
                      <Lock className="w-3.5 h-3.5 shrink-0" style={{ color: uiTheme.accent }} />
                      <span className="truncate">
                        EQ 3 bandas, velocidad, fade-in y capas ambientales disponibles en Star Pro
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={onOpenPlans}
                      style={{ color: uiTheme.accent }}
                      className="font-semibold hover:underline cursor-pointer shrink-0"
                    >
                      Desbloquear Pro
                    </button>
                  </div>
                )}

                {/* EQ Quick Presets */}
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { id: 'plano', label: 'Plano', bass: 0, mid: 0, treble: 0 },
                    { id: 'navidad', label: 'Navidad Cálida', bass: 4, mid: 1, treble: 3 },
                    { id: 'voz', label: 'Voz Nítida', bass: -2, mid: 5, treble: 4 },
                    { id: 'gamer', label: 'Bajo Profundo', bass: 7, mid: -1, treble: 3 },
                  ].map((eq) => {
                    const locked = eq.id !== 'plano' && !hasProAccess;
                    return (
                      <button
                        key={eq.id}
                        type="button"
                        onClick={() => {
                          if (locked) {
                            onOpenPlans?.();
                            return;
                          }
                          handlePatchSound({
                            bassGain: eq.bass,
                            midGain: eq.mid,
                            trebleGain: eq.treble,
                          });
                        }}
                        style={{ backgroundColor: uiTheme.softControlBg, color: uiTheme.textPrimary }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium cursor-pointer hover:opacity-85"
                      >
                        {locked && <Lock className="w-2.5 h-2.5 shrink-0" style={{ color: uiTheme.accent }} />}
                        <span>{eq.label}</span>
                      </button>
                    );
                  })}
                </div>

                {/* 3-band EQ sliders */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {(
                    [
                      { key: 'bassGain', label: 'Graves' },
                      { key: 'midGain', label: 'Medios' },
                      { key: 'trebleGain', label: 'Agudos' },
                    ] as const
                  ).map((band) => {
                    const val = hasProAccess ? currentSoundSettings[band.key] : 0;
                    return (
                      <div key={band.key}>
                        <div className="flex justify-between text-[11px] mb-1">
                          <span className="inline-flex items-center gap-1" style={{ color: uiTheme.textMuted }}>
                            {!hasProAccess && <Lock className="w-2.5 h-2.5" style={{ color: uiTheme.accent }} />}
                            <span>{band.label}</span>
                          </span>
                          <span className="font-mono-tabular font-medium">
                            {val > 0 ? `+${val}` : val} dB
                          </span>
                        </div>
                        <input
                          type="range"
                          min={-10}
                          max={10}
                          step={1}
                          value={val}
                          onChange={(e) => {
                            if (!hasProAccess) {
                              onOpenPlans?.();
                              return;
                            }
                            handlePatchSound({ [band.key]: Number(e.target.value) });
                          }}
                          style={{ accentColor: uiTheme.accent }}
                          className="w-full cursor-pointer"
                        />
                      </div>
                    );
                  })}
                </div>

                {/* Fade-in & Speed */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <div className="flex justify-between text-[11px] mb-1">
                      <span className="inline-flex items-center gap-1" style={{ color: uiTheme.textMuted }}>
                        {!hasProAccess && <Lock className="w-2.5 h-2.5" style={{ color: uiTheme.accent }} />}
                        <span>Velocidad musical</span>
                      </span>
                      <span className="font-mono-tabular font-medium">
                        {(hasProAccess ? currentSoundSettings.playbackSpeed : 1).toFixed(2)}x
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.75}
                      max={1.35}
                      step={0.05}
                      value={hasProAccess ? currentSoundSettings.playbackSpeed : 1}
                      onChange={(e) => {
                        if (!hasProAccess) {
                          onOpenPlans?.();
                          return;
                        }
                        handlePatchSound({ playbackSpeed: Number(e.target.value) });
                      }}
                      style={{ accentColor: uiTheme.accent }}
                      className="w-full cursor-pointer"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between text-[11px] mb-1">
                      <span className="inline-flex items-center gap-1" style={{ color: uiTheme.textMuted }}>
                        {!hasProAccess && <Lock className="w-2.5 h-2.5" style={{ color: uiTheme.accent }} />}
                        <span>Entrada suave (Fade-in)</span>
                      </span>
                      <span className="font-mono-tabular font-medium">
                        {(hasProAccess ? currentSoundSettings.fadeInSeconds : 0).toFixed(1)}s
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={6}
                      step={0.4}
                      value={hasProAccess ? currentSoundSettings.fadeInSeconds : 0}
                      onChange={(e) => {
                        if (!hasProAccess) {
                          onOpenPlans?.();
                          return;
                        }
                        handlePatchSound({ fadeInSeconds: Number(e.target.value) });
                      }}
                      style={{ accentColor: uiTheme.accent }}
                      className="w-full cursor-pointer"
                    />
                  </div>
                </div>

                {/* Ambient Layer */}
                <div className="space-y-2 pt-2 border-t" style={{ borderColor: uiTheme.border }}>
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold" style={{ color: uiTheme.textMuted }}>
                      Sonido ambiental adicional
                    </span>
                    {!hasProAccess && (
                      <span className="text-[10px] font-semibold" style={{ color: uiTheme.accent }}>
                        Capas extra en Star Pro
                      </span>
                    )}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    {SOUND_AMBIENT_LAYERS.map((amb) => {
                      const locked = amb.id !== 'none' && !hasProAccess;
                      const active = !locked && currentSoundSettings.ambientLayer === amb.id;
                      return (
                        <button
                          key={amb.id}
                          type="button"
                          onClick={() => {
                            if (locked) {
                              onOpenPlans?.();
                              return;
                            }
                            handlePatchSound({ ambientLayer: amb.id as SoundAmbientLayerId });
                          }}
                          style={{
                            backgroundColor: active ? uiTheme.accent : uiTheme.softControlBg,
                            color: active ? '#FFFFFF' : uiTheme.textPrimary,
                          }}
                          className="rounded-lg px-2.5 py-2 text-left cursor-pointer transition-colors"
                        >
                          <span className="flex items-center justify-between gap-1 text-[11px] font-semibold">
                            <span className="truncate">{amb.name}</span>
                            {locked && <Lock className="w-3 h-3 shrink-0" style={{ color: uiTheme.accent }} />}
                          </span>
                          <span
                            className="block text-[10px] truncate"
                            style={{ opacity: active ? 0.9 : 0.72 }}
                          >
                            {amb.description}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {hasProAccess && currentSoundSettings.ambientLayer !== 'none' && (
                    <div className="pt-1">
                      <div className="flex justify-between text-[11px] mb-1">
                        <span style={{ color: uiTheme.textMuted }}>Volumen del ambiente</span>
                        <span className="font-mono-tabular font-medium">
                          {currentSoundSettings.ambientVolume}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={10}
                        max={100}
                        value={currentSoundSettings.ambientVolume}
                        onChange={(e) =>
                          handlePatchSound({ ambientVolume: Number(e.target.value) })
                        }
                        style={{ accentColor: uiTheme.accent }}
                        className="w-full cursor-pointer"
                      />
                    </div>
                  )}
                </div>

                {/* Envelope & Paper SFX */}
                <div className="space-y-2.5 pt-2 border-t" style={{ borderColor: uiTheme.border }}>
                  <label className="flex items-center justify-between text-xs cursor-pointer">
                    <span>Efectos de sonido (romper lacre, hojas y sellos)</span>
                    <input
                      type="checkbox"
                      checked={currentSoundSettings.sfxEnabled}
                      onChange={(e) => handlePatchSound({ sfxEnabled: e.target.checked })}
                      style={{ accentColor: uiTheme.accent }}
                      className="h-4 w-4 cursor-pointer"
                    />
                  </label>

                  {currentSoundSettings.sfxEnabled && (
                    <div>
                      <div className="flex justify-between text-[11px] mb-1">
                        <span style={{ color: uiTheme.textMuted }}>Volumen de efectos (SFX)</span>
                        <span className="font-mono-tabular font-medium">
                          {currentSoundSettings.sfxVolume}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={15}
                        max={100}
                        value={currentSoundSettings.sfxVolume}
                        onChange={(e) =>
                          handlePatchSound({ sfxVolume: Number(e.target.value) })
                        }
                        style={{ accentColor: uiTheme.accent }}
                        className="w-full cursor-pointer"
                      />
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Animator System */}
            <div style={{ borderColor: uiTheme.border }} className="pt-5 border-t space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-sm font-semibold">Animador interactivo</h2>
                  <p className="text-xs" style={{ color: uiTheme.textMuted }}>
                    Entrada de hojas, partículas, stickers y sello de lacre.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onPreviewOpenChange(true);
                    onReplayAnimation();
                  }}
                  style={{ backgroundColor: uiTheme.accent }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white rounded-lg cursor-pointer hover:opacity-90 whitespace-nowrap shrink-0"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Probar</span>
                </button>
              </div>

              <div>
                <span className="block text-xs font-medium mb-2" style={{ color: uiTheme.textMuted }}>
                  Entrada del texto y hoja
                </span>
                <div className="grid grid-cols-2 gap-2">
                  {ENTRY_ANIMATIONS.map((anim) => {
                    const active = letter.animation.entry === anim.id;
                    return (
                      <button
                        key={anim.id}
                        type="button"
                        onClick={() => {
                          updateAnimation({ entry: anim.id as EntryAnimationId });
                          onPreviewOpenChange(true);
                          onReplayAnimation();
                        }}
                        style={{
                          backgroundColor: uiTheme.cardBg,
                          borderColor: active ? uiTheme.accent : uiTheme.border,
                        }}
                        className="rounded-xl border p-2.5 text-left transition-colors cursor-pointer"
                      >
                        <span className="block text-xs font-semibold">{anim.name}</span>
                        <span className="block text-[11px] truncate" style={{ color: uiTheme.textMuted }}>
                          {anim.description}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <span className="block text-xs font-medium mb-2" style={{ color: uiTheme.textMuted }}>
                  Partículas ambientales
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {AMBIENT_EFFECTS.map((ef) => {
                    const active = letter.animation.ambient === ef.id;
                    return (
                      <button
                        key={ef.id}
                        type="button"
                        onClick={() => {
                          updateAnimation({ ambient: ef.id as AmbientEffectId });
                          onPreviewOpenChange(true);
                        }}
                        style={{
                          backgroundColor: active ? uiTheme.accent : uiTheme.softControlBg,
                          color: active ? '#FFFFFF' : uiTheme.textPrimary,
                        }}
                        className="px-2.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer"
                      >
                        {ef.name}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <span className="block text-xs font-medium mb-1.5" style={{ color: uiTheme.textMuted }}>
                    Velocidad
                  </span>
                  <div
                    style={{ backgroundColor: uiTheme.softControlBg }}
                    className="flex items-center gap-1 p-1 rounded-xl"
                  >
                    {ANIMATION_SPEEDS.map((sp) => (
                      <button
                        key={sp.id}
                        type="button"
                        onClick={() => {
                          updateAnimation({ speed: sp.id as AnimationSpeedId });
                          onPreviewOpenChange(true);
                          onReplayAnimation();
                        }}
                        style={{
                          backgroundColor:
                            letter.animation.speed === sp.id ? uiTheme.cardBg : 'transparent',
                          color:
                            letter.animation.speed === sp.id
                              ? uiTheme.textPrimary
                              : uiTheme.textMuted,
                        }}
                        className="flex-1 py-1.5 px-2 text-xs font-medium rounded-lg cursor-pointer"
                      >
                        {sp.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <span className="block text-xs font-medium mb-1.5" style={{ color: uiTheme.textMuted }}>
                    Cantidad ambiental
                  </span>
                  <div
                    style={{ backgroundColor: uiTheme.softControlBg }}
                    className="flex items-center gap-1 p-1 rounded-xl"
                  >
                    {AMBIENT_INTENSITIES.map((int) => (
                      <button
                        key={int.id}
                        type="button"
                        onClick={() => updateAnimation({ intensity: int.id as AmbientIntensityId })}
                        style={{
                          backgroundColor:
                            letter.animation.intensity === int.id ? uiTheme.cardBg : 'transparent',
                          color:
                            letter.animation.intensity === int.id
                              ? uiTheme.textPrimary
                              : uiTheme.textMuted,
                        }}
                        className="flex-1 py-1.5 px-2 text-xs font-medium rounded-lg cursor-pointer"
                      >
                        {int.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div>
                <span className="block text-xs font-medium mb-1.5" style={{ color: uiTheme.textMuted }}>
                  Transición entre páginas del archivo
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                  {PAGE_TRANSITION_OPTIONS.map((pt) => {
                    const active = (letter.animation.pageTransition ?? 'deslizar') === pt.id;
                    return (
                      <button
                        key={pt.id}
                        type="button"
                        onClick={() => {
                          updateAnimation({ pageTransition: pt.id as PageTransitionId });
                          onPreviewOpenChange(true);
                        }}
                        style={{
                          backgroundColor: active ? uiTheme.accent : uiTheme.cardBg,
                          borderColor: active ? uiTheme.accent : uiTheme.border,
                          color: active ? '#FFFFFF' : uiTheme.textPrimary,
                        }}
                        className="py-1.5 px-2 rounded-lg border text-[11px] font-medium cursor-pointer"
                      >
                        {pt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <span className="block text-xs font-medium mb-1.5" style={{ color: uiTheme.textMuted }}>
                  Animación de stickers
                </span>
                <div className="grid grid-cols-3 gap-1.5">
                  {STICKER_MOTIONS.map((sm) => {
                    const active = letter.animation.stickerMotion === sm.id;
                    return (
                      <button
                        key={sm.id}
                        type="button"
                        onClick={() => {
                          updateAnimation({ stickerMotion: sm.id as StickerMotionId });
                          onPreviewOpenChange(true);
                        }}
                        style={{
                          backgroundColor: active ? uiTheme.accent : uiTheme.cardBg,
                          borderColor: active ? uiTheme.accent : uiTheme.border,
                          color: active ? '#FFFFFF' : uiTheme.textPrimary,
                        }}
                        className="py-1.5 px-2 text-xs font-medium rounded-lg border cursor-pointer"
                      >
                        {sm.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2 pt-1">
                <label className="flex items-center justify-between gap-3 cursor-pointer">
                  <span className="text-xs font-medium">Latido suave en el sello de lacre</span>
                  <input
                    type="checkbox"
                    checked={letter.animation.sealPulse}
                    onChange={(e) => updateAnimation({ sealPulse: e.target.checked })}
                    style={{ accentColor: uiTheme.accent }}
                    className="h-4 w-4 cursor-pointer"
                  />
                </label>

                <label className="flex items-center justify-between gap-3 cursor-pointer">
                  <span className="text-xs font-medium">Revelado suave en títulos de cada página</span>
                  <input
                    type="checkbox"
                    checked={Boolean(letter.animation.titleShimmer)}
                    onChange={(e) => {
                      updateAnimation({ titleShimmer: e.target.checked });
                      onPreviewOpenChange(true);
                      onReplayAnimation();
                    }}
                    style={{ accentColor: uiTheme.accent }}
                    className="h-4 w-4 cursor-pointer"
                  />
                </label>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'diseno' && designSubTab === 'app' && (
          <div className="space-y-6">
            {/* Modos de uso (v4.0) */}
            {onSelectUserMode && (
              <div className="space-y-2.5">
                <div>
                  <h2 className="text-sm font-semibold">Modos de experiencia (v4.0)</h2>
                  <p className="text-xs mt-0.5" style={{ color: uiTheme.textMuted }}>
                    Adapta la interfaz a tu necesidad: principiante, estudio completo, clips gamer o Navidad.
                  </p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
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
                          backgroundColor: active ? uiTheme.accent : uiTheme.cardBg,
                          borderColor: active ? uiTheme.accent : uiTheme.border,
                          color: active ? '#FFFFFF' : uiTheme.textPrimary,
                        }}
                        className="rounded-xl border p-3 text-left cursor-pointer transition-colors space-y-1"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1 text-xs font-semibold">
                            {locked && <Lock className="w-3 h-3 shrink-0" style={{ color: uiTheme.accent }} />}
                            <span>{m.label}</span>
                          </span>
                          <span
                            className="text-[10px] font-mono-tabular uppercase"
                            style={{ opacity: active ? 0.9 : 0.7 }}
                          >
                            {locked ? 'Pro' : m.badge}
                          </span>
                        </div>
                        <p
                          className="text-[11px] leading-snug"
                          style={{ opacity: active ? 0.92 : 0.75 }}
                        >
                          {m.description}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Fuente de letra global de la app */}
            {onSelectAppUiFont && (
              <div className="space-y-2.5 pt-4 border-t" style={{ borderColor: uiTheme.border }}>
                <div>
                  <h2 className="text-sm font-semibold">Fuente de letra de la aplicación</h2>
                  <p className="text-xs mt-0.5" style={{ color: uiTheme.textMuted }}>
                    Cambia la tipografía general de menús, botones y paneles en toda la app.
                  </p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {APP_UI_FONTS.map((f) => {
                    const locked = f.id !== 'plus_jakarta' && f.id !== 'zen_maru' && !hasProAccess;
                    const active = !locked && appUiFontId === f.id;
                    return (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => {
                          if (locked) {
                            onOpenPlans?.();
                            return;
                          }
                          onSelectAppUiFont(f.id);
                        }}
                        style={{
                          backgroundColor: active ? uiTheme.accent : uiTheme.cardBg,
                          borderColor: active ? uiTheme.accent : uiTheme.border,
                          color: active ? '#FFFFFF' : uiTheme.textPrimary,
                          fontFamily: f.fontFamilyCss,
                        }}
                        className="rounded-xl border p-2.5 text-left cursor-pointer transition-colors"
                      >
                        <span className="flex items-center justify-between gap-1.5 text-xs font-semibold">
                          <span className="truncate">{f.name}</span>
                          {locked && (
                            <span
                              className="inline-flex items-center gap-0.5 text-[10px] font-medium shrink-0"
                              style={{ color: uiTheme.accent }}
                            >
                              <Lock className="w-3 h-3" />
                              <span>Pro</span>
                            </span>
                          )}
                        </span>
                        <span
                          className="block text-[11px]"
                          style={{ opacity: active ? 0.9 : 0.7 }}
                        >
                          {f.subtitle}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Modo Navidad nieve en pantalla */}
            {onToggleNavidadSnow && (
              <div
                style={{ backgroundColor: uiTheme.cardBg, borderColor: uiTheme.border }}
                className="rounded-xl border p-3.5"
              >
                <label className="flex items-center justify-between gap-3 cursor-pointer">
                  <div>
                    <span className="block text-xs font-semibold">Nieve suave Modo Navidad</span>
                    <span className="block text-[11px]" style={{ color: uiTheme.textMuted }}>
                      Añade copos ligeros en toda la aplicación para el ambiente navideño.
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={navidadSnow}
                    onChange={(e) => onToggleNavidadSnow(e.target.checked)}
                    style={{ accentColor: uiTheme.accent }}
                    className="h-4 w-4 cursor-pointer shrink-0"
                  />
                </label>
              </div>
            )}

            {/* Colores y temas */}
            <div className="space-y-3 pt-4 border-t" style={{ borderColor: uiTheme.border }}>
              <div>
                <h2 className="text-sm font-semibold">Colores y ambiente de la aplicación</h2>
                <p className="text-xs mt-0.5" style={{ color: uiTheme.textMuted }}>
                  Incluye Modo Navidad, Blanca Navidad, Nochevieja y Arena Gamer OLED.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {(Object.keys(STUDIO_THEMES) as Exclude<StudioThemeId, 'personalizado'>[]).map(
                  (id) => {
                    const st = STUDIO_THEMES[id];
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
                          backgroundColor: st.panelBg,
                          borderColor: active ? uiTheme.accent : st.border,
                          color: st.textPrimary,
                        }}
                        className="flex items-center gap-3 px-3.5 py-3 rounded-xl border text-left text-xs font-medium cursor-pointer transition-transform active:scale-95"
                      >
                        <span
                          aria-hidden="true"
                          style={{ backgroundColor: st.accent }}
                          className="h-4 w-4 rounded-full shrink-0"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-1.5">
                            <span className="truncate font-semibold">{st.name}</span>
                            {locked && (
                              <span
                                className="inline-flex items-center gap-0.5 text-[10px] font-semibold shrink-0"
                                style={{ color: st.accent }}
                              >
                                <Lock className="w-3 h-3" />
                                <span>{requiredTier === 'elite' ? 'Elite' : 'Pro'}</span>
                              </span>
                            )}
                          </div>
                          <span className="block truncate text-[10px]" style={{ color: st.textMuted }}>
                            {st.subtitle}
                          </span>
                        </div>
                      </button>
                    );
                  }
                )}
              </div>

              <button
                type="button"
                onClick={() => onSelectStudioTheme('personalizado')}
                style={{
                  backgroundColor: studioThemeId === 'personalizado' ? uiTheme.accent : uiTheme.cardBg,
                  borderColor: studioThemeId === 'personalizado' ? uiTheme.accent : uiTheme.border,
                  color: studioThemeId === 'personalizado' ? '#FFFFFF' : uiTheme.textPrimary,
                }}
                className="w-full px-3.5 py-2.5 rounded-xl border text-xs font-semibold cursor-pointer"
              >
                Personalizar colores manualmente
              </button>

              {studioThemeId === 'personalizado' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                  {(
                    [
                      { key: 'accent', label: 'Color de botones' },
                      { key: 'appBg', label: 'Fondo escritorio' },
                      { key: 'panelBg', label: 'Fondo panel' },
                      { key: 'cardBg', label: 'Fondo tarjetas' },
                      { key: 'textPrimary', label: 'Color de texto' },
                    ] as const
                  ).map((item) => (
                    <label
                      key={item.key}
                      style={{ backgroundColor: uiTheme.cardBg, borderColor: uiTheme.border }}
                      className="flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs cursor-pointer"
                    >
                      <span className="truncate font-medium">{item.label}</span>
                      <input
                        type="color"
                        value={customColors[item.key]}
                        onChange={(e) =>
                          onUpdateCustomColors({ ...customColors, [item.key]: e.target.value })
                        }
                        className="h-6 w-8 cursor-pointer rounded border-0 bg-transparent p-0"
                      />
                    </label>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 3: PLANTILLAS */}
        {activeTab === 'plantillas' && (
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold">
                  Biblioteca de {TOTAL_TEMPLATES_COUNT.toLocaleString('es-ES')} plantillas
                </h2>
                <p className="text-xs mt-0.5" style={{ color: uiTheme.textMuted }}>
                  {hasEliteAccess
                    ? `Plan ${isAdmin ? 'Administrador' : STUDIO_PLANS[planId].name}: todas las plantillas y colecciones exclusivas Pro y Elite desbloqueadas.`
                    : hasProAccess
                    ? 'Plan Star Pro activo: más de 3.575 plantillas + Exclusivas Star Pro desbloqueadas.'
                    : 'Selección gratuita en Básico o desbloquea las exclusivas Star Pro y Star Elite.'}
                </p>
              </div>
              <button
                type="button"
                onClick={handlePickRandomTemplate}
                style={{ backgroundColor: uiTheme.accent }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white rounded-lg transition-opacity hover:opacity-90 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Shuffle className="w-3.5 h-3.5" />
                <span>Sorpréndeme</span>
              </button>
            </div>

            {!hasEliteAccess && (
              <div
                style={{ backgroundColor: uiTheme.softControlBg, borderColor: uiTheme.border }}
                className="rounded-xl border px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
              >
                <span style={{ color: uiTheme.textMuted }}>
                  {hasProAccess
                    ? 'Tienes Star Pro. Sube a Star Elite para desbloquear narración por voz y ediciones Gala Nocturna.'
                    : 'Explora nuestras nuevas plantillas exclusivas Star Pro y Star Elite con clave en sobre, narración y línea de tiempo.'}
                </span>
                {onOpenPlans && (
                  <button
                    type="button"
                    onClick={onOpenPlans}
                    style={{ color: uiTheme.accent }}
                    className="inline-flex items-center gap-1 font-semibold hover:underline cursor-pointer shrink-0"
                  >
                    <Crown className="w-3.5 h-3.5" />
                    <span>{hasProAccess ? 'Subir a Elite' : 'Ver planes'}</span>
                  </button>
                )}
              </div>
            )}

            {/* Quick Tier Showcase Bar */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
              {(
                [
                  { id: 'all', label: 'Todas', cat: 'Todas' },
                  { id: 'free', label: 'Gratis (Básico)', cat: 'Todas' },
                  {
                    id: 'pro_exclusive',
                    label: `Exclusivas Pro (${EXCLUSIVE_PRO_TEMPLATES.length})`,
                    cat: 'Exclusivas Pro',
                  },
                  {
                    id: 'elite_exclusive',
                    label: `Exclusivas Elite (${EXCLUSIVE_ELITE_TEMPLATES.length})`,
                    cat: 'Exclusivas Elite',
                  },
                ] as const
              ).map((tier) => {
                const active = templateTierFilter === tier.id;
                return (
                  <button
                    key={tier.id}
                    type="button"
                    onClick={() => {
                      setTemplateTierFilter(tier.id);
                      setTemplateCategory(tier.cat);
                      setTemplatePage(1);
                    }}
                    style={{
                      backgroundColor: active ? uiTheme.accent : uiTheme.cardBg,
                      borderColor: active ? uiTheme.accent : uiTheme.border,
                      color: active ? '#FFFFFF' : uiTheme.textPrimary,
                    }}
                    className="px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold transition-colors cursor-pointer truncate"
                  >
                    {tier.label}
                  </button>
                );
              })}
            </div>

            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4"
                style={{ color: uiTheme.textMuted }}
              />
              <input
                type="search"
                value={templateSearch}
                onChange={(e) => {
                  setTemplateSearch(e.target.value);
                  setTemplatePage(1);
                }}
                placeholder="Buscar por tema, tono o función (ej. voz, clave, foil)..."
                aria-label="Buscar plantillas"
                style={inputStyle}
                className="w-full rounded-xl border pl-9 pr-3 py-2 text-xs focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap gap-1.5">
              {TEMPLATE_CATEGORIES.map((cat) => {
                const active = templateCategory === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => {
                      setTemplateCategory(cat);
                      if (cat === 'Exclusivas Pro') setTemplateTierFilter('pro_exclusive');
                      else if (cat === 'Exclusivas Elite') setTemplateTierFilter('elite_exclusive');
                      else if (
                        templateTierFilter === 'pro_exclusive' ||
                        templateTierFilter === 'elite_exclusive'
                      ) {
                        setTemplateTierFilter('all');
                      }
                      setTemplatePage(1);
                    }}
                    style={{
                      backgroundColor: active ? uiTheme.accent : uiTheme.softControlBg,
                      color: active ? '#FFFFFF' : uiTheme.textPrimary,
                    }}
                    className="px-2.5 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer"
                  >
                    {cat}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center justify-between text-xs" style={{ color: uiTheme.textMuted }}>
              <span className="font-mono-tabular">
                {templateResults.totalMatches.toLocaleString('es-ES')} resultados
              </span>
              <span className="font-mono-tabular">
                Página {templatePage} de {templateResults.totalPages}
              </span>
            </div>

            {templateResults.items.length === 0 ? (
              <div
                style={{ backgroundColor: uiTheme.cardBg, borderColor: uiTheme.border }}
                className="rounded-xl border p-6 text-center space-y-2"
              >
                <p className="text-sm font-medium">Sin coincidencias exactas</p>
                <p className="text-xs" style={{ color: uiTheme.textMuted }}>
                  Prueba limpiando el buscador o cambiando de categoría.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {templateResults.items.map((tpl) => {
                  const paperMeta = PAPER_THEMES[tpl.data.paperTheme];
                  const sealMeta = SEAL_COLORS[tpl.data.sealColor];
                  const requiredTier: PlanId =
                    tpl.requiredPlan ?? (isTemplateFreeInBasico(tpl.index) ? 'basico' : 'pro');
                  const isLocked = !hasPlanAccess(planId, requiredTier, isAdmin);
                  const isEliteExclusive = tpl.isExclusive && requiredTier === 'elite';
                  const isProExclusive = tpl.isExclusive && requiredTier === 'pro';

                  return (
                    <div
                      key={tpl.id}
                      style={{
                        backgroundColor: uiTheme.cardBg,
                        borderColor: tpl.isExclusive ? '#C9A24D' : uiTheme.border,
                      }}
                      className="rounded-2xl border p-4 flex items-start gap-3.5"
                    >
                      {/* Miniature stationery paper + wax seal swatch */}
                      <div
                        aria-hidden="true"
                        style={{
                          backgroundColor: paperMeta.paperBg,
                          borderColor: tpl.isExclusive ? '#C9A24D' : paperMeta.borderHairline,
                        }}
                        className="relative h-14 w-11 shrink-0 rounded-lg border flex items-center justify-center shadow-xs"
                      >
                        <span
                          className="font-editorial text-sm font-semibold"
                          style={{ color: paperMeta.inkPrimary }}
                        >
                          Aa
                        </span>
                        <span
                          style={{ backgroundColor: sealMeta.base }}
                          className="absolute -bottom-1 -right-1 h-4 w-4 rounded-full border-2 border-white shadow-xs"
                        />
                      </div>

                      <div className="min-w-0 flex-1 space-y-1.5">
                        {(isProExclusive || isEliteExclusive) && (
                          <span
                            className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-[0.18em]"
                            style={{ color: isEliteExclusive ? '#B88D40' : uiTheme.accent }}
                          >
                            <Crown className="w-3 h-3" />
                            <span>
                              {isEliteExclusive ? 'Exclusiva Star Elite' : 'Exclusiva Star Pro'}
                            </span>
                          </span>
                        )}

                        <div className="flex items-baseline justify-between gap-2">
                          <h3 className="font-editorial text-lg font-semibold leading-tight truncate">
                            {tpl.title}
                          </h3>
                          <div className="flex items-center gap-1.5 shrink-0">
                            {isLocked && (
                              <span
                                style={{
                                  backgroundColor: uiTheme.softControlBg,
                                  color: uiTheme.accent,
                                }}
                                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-semibold"
                              >
                                <Lock className="w-2.5 h-2.5" />
                                <span>{requiredTier === 'elite' ? 'Star Elite' : 'Star Pro'}</span>
                              </span>
                            )}
                            <span
                              className="font-mono-tabular text-[11px]"
                              style={{ color: uiTheme.textMuted }}
                            >
                              #{tpl.index}
                            </span>
                          </div>
                        </div>

                        <div
                          className="flex flex-wrap items-center gap-1.5 text-[11px]"
                          style={{ color: uiTheme.textMuted }}
                        >
                          <span>{tpl.tone}</span>
                          <span aria-hidden="true">·</span>
                          <span>{FONT_OPTIONS.find((f) => f.id === tpl.data.fontFamily)?.name}</span>
                          <span aria-hidden="true">·</span>
                          <span>{paperMeta.name}</span>
                        </div>

                        {tpl.exclusiveHighlights && tpl.exclusiveHighlights.length > 0 && (
                          <div className="flex flex-wrap gap-1 pt-0.5">
                            {tpl.exclusiveHighlights.map((feat) => (
                              <span
                                key={feat}
                                style={{
                                  backgroundColor: uiTheme.softControlBg,
                                  color: uiTheme.textPrimary,
                                  borderColor: uiTheme.border,
                                }}
                                className="px-1.5 py-0.5 rounded-md border text-[10px] font-medium"
                              >
                                {feat}
                              </span>
                            ))}
                          </div>
                        )}

                        <p className="text-xs leading-relaxed line-clamp-2" style={{ color: uiTheme.textMuted }}>
                          {tpl.summary}
                        </p>

                        <div className="pt-1 flex items-center gap-2">
                          {isLocked ? (
                            <button
                              type="button"
                              onClick={() => onOpenPlans?.()}
                              style={{
                                backgroundColor: uiTheme.softControlBg,
                                color: uiTheme.accent,
                                borderColor: uiTheme.border,
                              }}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 border text-xs font-semibold rounded-lg hover:opacity-85 cursor-pointer"
                            >
                              <Crown className="w-3.5 h-3.5" />
                              <span>
                                {requiredTier === 'elite'
                                  ? 'Desbloquear con Star Elite'
                                  : 'Desbloquear con Star Pro'}
                              </span>
                            </button>
                          ) : (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  onChange({ ...tpl.data });
                                  onPageChange?.(0);
                                  onPreviewOpenChange(true);
                                }}
                                style={{ backgroundColor: uiTheme.accent }}
                                className="px-3 py-1.5 text-xs font-medium text-white rounded-lg transition-opacity hover:opacity-90 cursor-pointer"
                              >
                                Aplicar plantilla
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  onChange({ ...tpl.data });
                                  onPageChange?.(0);
                                  onTabChange('redactar');
                                  setContentSubTab('paginas');
                                }}
                                style={{ color: uiTheme.textMuted }}
                                className="px-2.5 py-1.5 text-xs font-medium hover:underline cursor-pointer"
                              >
                                Editar páginas
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {templateResults.totalPages > 1 && (
              <div className="flex items-center justify-between pt-2">
                <button
                  type="button"
                  disabled={templatePage <= 1}
                  onClick={() => setTemplatePage((p) => Math.max(1, p - 1))}
                  style={{ backgroundColor: uiTheme.cardBg, borderColor: uiTheme.border }}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border text-xs font-medium disabled:opacity-40 cursor-pointer disabled:cursor-default"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span>Anterior</span>
                </button>

                <span className="font-mono-tabular text-xs" style={{ color: uiTheme.textMuted }}>
                  {templatePage} / {templateResults.totalPages}
                </span>

                <button
                  type="button"
                  disabled={templatePage >= templateResults.totalPages}
                  onClick={() => setTemplatePage((p) => Math.min(templateResults.totalPages, p + 1))}
                  style={{ backgroundColor: uiTheme.cardBg, borderColor: uiTheme.border }}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border text-xs font-medium disabled:opacity-40 cursor-pointer disabled:cursor-default"
                >
                  <span>Siguiente</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            <div style={{ borderColor: uiTheme.border }} className="pt-4 border-t">
              <button
                type="button"
                onClick={() => {
                  onChange({ ...DEFAULT_LETTER });
                  onPageChange?.(0);
                }}
                className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer hover:underline"
                style={{ color: uiTheme.textMuted }}
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Restablecer archivo inicial</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
};
