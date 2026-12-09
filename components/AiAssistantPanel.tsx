import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookPlus,
  Check,
  Copy,
  Crown,
  Gift,
  Loader2,
  Lock,
  Plus,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Trash2,
  Wand2,
  X,
} from 'lucide-react';
import { PlanId, STUDIO_PLANS, hasPlanAccess } from '../data/plans';
import { resolveStudioTheme } from '../data/presets';
import { auth } from '../firebase';
import {
  CustomStudioColors,
  InteractiveButtonItem,
  LetterData,
  StudioThemeId,
} from '../types/letter';
import { resolveLetterPages } from '../utils/share';
import { AiAllianceHub } from './AiAllianceHub';

export type AiMode = 'draft' | 'page' | 'extras' | 'ideas' | 'chat' | 'alliance';
type AiDepth = 'standard' | 'deep';
type AiLength = 'short' | 'medium' | 'long';

export interface AiApplyAction {
  type:
    | 'patch'
    | 'update_page'
    | 'add_page'
    | 'add_button'
    | 'replace_voucher'
    | 'add_secret_note';
  patch?: Partial<LetterData>;
  pageIndex?: number;
  pageData?: {
    title?: string;
    heading?: string;
    body?: string;
    pullQuote?: string;
    postscript?: string;
  };
  button?: InteractiveButtonItem;
  secretNote?: {
    label: string;
    content: string;
  };
}

interface AiAssistantPanelProps {
  isOpen: boolean;
  onClose: () => void;
  letter: LetterData;
  activePageIndex: number;
  hasVideoActive: boolean;
  preferredMode?: AiMode | null;
  onApplyAiAction: (action: AiApplyAction) => void;
  onImportImageToLetter?: (dataUrl: string) => void;
  studioThemeId: StudioThemeId;
  customColors: CustomStudioColors;
  planId?: PlanId;
  isAdmin?: boolean;
  aiStyleProfile?: string;
  onSaveAiStyleProfile?: (style: string) => Promise<void>;
  onOpenPlans?: () => void;
}

interface DraftVoucher {
  label?: string;
  title?: string;
  revealText?: string;
  code?: string;
  validity?: string;
}

interface DraftOrPageResult {
  bookletTitle?: string;
  salutation?: string;
  body?: string;
  farewell?: string;
  postscript?: string;
  pullQuote?: string;
  secretLabel?: string;
  secretContent?: string;
  pageTitle?: string;
  heading?: string;
  voucher?: DraftVoucher;
}

interface ExtrasResult {
  voucher?: DraftVoucher;
  secretNote?: { label?: string; content?: string };
  playlist?: { title?: string; subtitle?: string; items?: string[] };
  question?: { prompt?: string; yesLabel?: string; altLabel?: string };
  promise?: { title?: string; buttonLabel?: string; revealText?: string };
}

interface IdeaItem {
  kind?: string;
  title?: string;
  text?: string;
}

interface ChatTurn {
  role: 'user' | 'assistant';
  text: string;
}

function formatClientAiError(raw?: string): string {
  const fallback =
    'No se pudo completar la consulta con INCOGNIT. Inténtalo de nuevo en unos segundos.';
  if (!raw || !raw.trim()) return fallback;

  const trimmed = raw.trim();
  const lower = trimmed.toLowerCase();

  if (trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed) as {
        error?: { code?: number; status?: string; message?: string } | string;
      };
      const inner = typeof parsed.error === 'string' ? parsed.error : parsed.error?.message ?? '';
      const code =
        typeof parsed.error === 'object' && parsed.error ? parsed.error.code : undefined;
      const status =
        typeof parsed.error === 'object' && parsed.error ? parsed.error.status : undefined;
      if (
        code === 503 ||
        status === 'UNAVAILABLE' ||
        inner.toLowerCase().includes('high demand') ||
        inner.toLowerCase().includes('unavailable')
      ) {
        return 'INCOGNIT tiene mucha demanda en este momento. Espera unos segundos y pulsa «Reintentar».';
      }
      if (code === 429 || status === 'RESOURCE_EXHAUSTED') {
        return 'INCOGNIT alcanzó temporalmente el límite de consultas. Espera unos segundos e inténtalo de nuevo.';
      }
    } catch {
      // fall back to string checks
    }
  }

  if (lower.includes('high demand') || lower.includes('unavailable') || lower.includes('"code":503')) {
    return 'INCOGNIT tiene mucha demanda en este momento. Espera unos segundos y pulsa «Reintentar».';
  }

  if (lower.includes('resource_exhausted') || lower.includes('"code":429')) {
    return 'INCOGNIT alcanzó temporalmente el límite de consultas. Espera unos segundos e inténtalo de nuevo.';
  }

  return trimmed;
}

export const AiAssistantPanel: React.FC<AiAssistantPanelProps> = ({
  isOpen,
  onClose,
  letter,
  activePageIndex,
  hasVideoActive,
  preferredMode,
  onApplyAiAction,
  onImportImageToLetter,
  studioThemeId,
  customColors,
  planId = 'basico',
  isAdmin = false,
  aiStyleProfile = '',
  onSaveAiStyleProfile,
  onOpenPlans,
}) => {
  const uiTheme = resolveStudioTheme(studioThemeId, customColors);
  const effectivePlanId: PlanId = isAdmin ? 'elite' : planId;
  const activePlan = STUDIO_PLANS[effectivePlanId];
  const hasProAccess = hasPlanAccess(planId, 'pro', isAdmin);
  const hasEliteAccess = hasPlanAccess(planId, 'elite', isAdmin);
  const [mode, setMode] = useState<AiMode>('draft');
  const [prompt, setPrompt] = useState('');
  const [tone, setTone] = useState('Cálida y sincera');
  const [depth, setDepth] = useState<AiDepth>('standard');
  const [length, setLength] = useState<AiLength>('medium');
  const [includeVoucherInDraft, setIncludeVoucherInDraft] = useState(true);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const lastCustomPromptRef = useRef<string | undefined>(undefined);
  const [styleDraft, setStyleDraft] = useState(aiStyleProfile);
  const [savingStyle, setSavingStyle] = useState(false);

  const [draftResult, setDraftResult] = useState<DraftOrPageResult | null>(null);
  const [pageResult, setPageResult] = useState<DraftOrPageResult | null>(null);
  const [extrasResult, setExtrasResult] = useState<ExtrasResult | null>(null);
  const [ideasResult, setIdeasResult] = useState<IdeaItem[]>([]);
  const [chatHistory, setChatHistory] = useState<ChatTurn[]>([]);
  const [appliedToast, setAppliedToast] = useState<string | null>(null);
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);

  useEffect(() => {
    setStyleDraft(aiStyleProfile);
  }, [aiStyleProfile]);

  useEffect(() => {
    if (!hasProAccess && depth === 'deep') {
      setDepth('standard');
    }
  }, [hasProAccess, depth]);

  useEffect(() => {
    if (preferredMode) {
      setMode(preferredMode);
      setErrorMsg(null);
    }
  }, [preferredMode]);

  const resolvedPages = useMemo(
    () => resolveLetterPages(letter, hasVideoActive),
    [letter, hasVideoActive]
  );
  const safePageIdx = Math.max(0, Math.min(resolvedPages.length - 1, activePageIndex));
  const activePage = resolvedPages[safePageIdx] ?? resolvedPages[0];
  const hasExistingVoucher = letter.interactiveButtons.some((b) => b.kind === 'voucher');

  if (!isOpen) return null;

  const showToast = (msg: string) => {
    setAppliedToast(msg);
    window.setTimeout(() => setAppliedToast(null), 2200);
  };

  const runAssist = async (customPrompt?: string) => {
    const promptToSend = (customPrompt ?? prompt).trim();
    lastCustomPromptRef.current = customPrompt;
    setLoading(true);
    setErrorMsg(null);
    setAppliedToast(null);

    try {
      const currentUser = auth.currentUser;
      if (!currentUser) {
        setErrorMsg('Debes iniciar sesión para usar INCOGNIT.');
        setLoading(false);
        return;
      }
      const idToken = await currentUser.getIdToken();

      const existingVouchersSummary = letter.interactiveButtons
        .map((b) => `[${b.kind}] ${b.label}${b.secondaryLabel ? ` — ${b.secondaryLabel}` : ''}`)
        .join('; ');

      const response = await fetch('/api/ai/assist', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          mode,
          prompt: promptToSend,
          tone,
          depth,
          length,
          recipient: letter.recipient,
          sender: letter.sender,
          currentBody: letter.body,
          currentSalutation: letter.salutation,
          activePageIndex: safePageIdx,
          activePageTitle: activePage?.title ?? `Página ${safePageIdx + 1}`,
          activePageBody: activePage?.body ?? letter.body,
          pagesSummary: resolvedPages.map((p) => ({
            title: p.title,
            heading: p.heading,
            body: p.body,
          })),
          existingVouchersSummary,
          history: mode === 'chat' ? chatHistory.slice(-8) : undefined,
          planId: effectivePlanId,
          aiStyleProfile: hasEliteAccess ? styleDraft : undefined,
        }),
      });

      const rawText = await response.text();
      let data: {
        error?: string;
        result?: DraftOrPageResult &
          ExtrasResult & {
            suggestions?: Array<IdeaItem | string>;
            reply?: string;
          };
      } = {};

      if (rawText) {
        try {
          data = JSON.parse(rawText) as typeof data;
        } catch {
          if (!response.ok) {
            setErrorMsg(formatClientAiError(rawText));
            return;
          }
        }
      }

      if (!response.ok || data.error) {
        setErrorMsg(formatClientAiError(data.error));
        return;
      }

      if (mode === 'draft') {
        setDraftResult(data.result ?? null);
      } else if (mode === 'page') {
        setPageResult(data.result ?? null);
      } else if (mode === 'extras') {
        setExtrasResult(data.result ?? null);
      } else if (mode === 'ideas') {
        const rawSuggestions = data.result?.suggestions ?? [];
        const normalized: IdeaItem[] = rawSuggestions.map((item) =>
          typeof item === 'string' ? { kind: 'postscript', title: 'Idea', text: item } : item
        );
        setIdeasResult(normalized);
      } else if (mode === 'chat') {
        const replyText = data.result?.reply ?? '';
        if (promptToSend || replyText) {
          setChatHistory((prev) => [
            ...prev.slice(-10),
            ...(promptToSend ? [{ role: 'user' as const, text: promptToSend }] : []),
            ...(replyText ? [{ role: 'assistant' as const, text: replyText }] : []),
          ]);
          if (!customPrompt) setPrompt('');
        }
      }
    } catch {
      setErrorMsg('No se pudo conectar con el servidor de INCOGNIT.');
    } finally {
      setLoading(false);
    }
  };

  const handleApplyDraft = () => {
    if (!draftResult) return;
    const patch: Partial<LetterData> = {};
    if (draftResult.bookletTitle) patch.bookletTitle = draftResult.bookletTitle;
    if (draftResult.salutation) patch.salutation = draftResult.salutation;
    if (draftResult.body) patch.body = draftResult.body;
    if (draftResult.farewell) patch.farewell = draftResult.farewell;
    if (draftResult.postscript) patch.postscript = draftResult.postscript;
    if (draftResult.secretLabel && draftResult.secretContent) {
      patch.secretNotes = [
        ...letter.secretNotes.slice(0, 2),
        {
          id: `note-ai-${Date.now()}`,
          label: draftResult.secretLabel,
          content: draftResult.secretContent,
        },
      ];
    }
    if (includeVoucherInDraft && draftResult.voucher?.title) {
      const nextVoucher: InteractiveButtonItem = {
        id: `btn-ai-${Date.now()}`,
        kind: 'voucher',
        label: draftResult.voucher.label || 'Canjear vale',
        secondaryLabel: draftResult.voucher.title,
        revealText: draftResult.voucher.revealText || '¡Vale activado!',
        code: draftResult.voucher.code || 'ESPECIAL',
        validity: draftResult.voucher.validity || 'Sin fecha límite',
        voucherTheme: 'dorado',
        icon: 'gift',
      };
      patch.interactiveButtons = [...letter.interactiveButtons.slice(0, 5), nextVoucher];
    }
    onApplyAiAction({
      type: 'patch',
      patch,
      pageData: draftResult.pullQuote ? { pullQuote: draftResult.pullQuote } : undefined,
    });
    showToast('Borrador aplicado a tu carta');
  };

  const handleCopyText = async (text: string, idx: number) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedIdx(idx);
      window.setTimeout(() => setCopiedIdx(null), 1600);
    } catch {
      // ignore clipboard restrictions
    }
  };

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
      className="no-print fixed bottom-4 right-4 z-40 w-[calc(100vw-2rem)] max-w-lg rounded-2xl border shadow-2xl overflow-hidden flex flex-col max-h-[86vh]"
      aria-label="INCOGNIT IA Editorial"
    >
      <div
        style={{ borderColor: uiTheme.border }}
        className="px-4 py-3 border-b flex items-center justify-between gap-3"
      >
        <div className="flex items-center gap-2 min-w-0">
          <Sparkles className="w-4 h-4 shrink-0" style={{ color: uiTheme.accent }} />
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <h2 className="text-sm font-semibold tracking-tight">INCOGNIT · IA de Studios Star</h2>
              <button
                type="button"
                onClick={onOpenPlans}
                style={{
                  backgroundColor: uiTheme.softControlBg,
                  color: uiTheme.accent,
                  borderColor: uiTheme.border,
                }}
                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md border text-[10px] font-semibold cursor-pointer hover:opacity-85"
              >
                <Crown className="w-2.5 h-2.5" />
                <span>{activePlan.aiSpeedLabel}</span>
              </button>
            </div>
            <p className="text-[11px] truncate" style={{ color: uiTheme.textMuted }}>
              Conoce tus páginas, vales y tono · Plan {activePlan.name}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar panel de INCOGNIT"
          style={{ color: uiTheme.textMuted }}
          className="p-1.5 rounded-lg hover:opacity-75 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="p-4 space-y-3 overflow-y-auto studio-scroll">
        {/* Star Elite style training strip */}
        {activePlan.customAiStyleTraining ? (
          <div
            style={{ backgroundColor: uiTheme.softControlBg, borderColor: uiTheme.accent }}
            className="rounded-xl border p-2.5 space-y-1.5"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold" style={{ color: uiTheme.accent }}>
                Tu estilo entrenado (Star Elite)
              </span>
              {onSaveAiStyleProfile && (
                <button
                  type="button"
                  disabled={savingStyle}
                  onClick={async () => {
                    setSavingStyle(true);
                    try {
                      await onSaveAiStyleProfile(styleDraft);
                      showToast('Estilo personal guardado en Star Elite');
                    } catch {
                      setErrorMsg('No se pudo guardar tu estilo personal.');
                    } finally {
                      setSavingStyle(false);
                    }
                  }}
                  style={{ backgroundColor: uiTheme.cardBg, color: uiTheme.textPrimary }}
                  className="px-2 py-0.5 rounded-md text-[10px] font-semibold cursor-pointer disabled:opacity-50"
                >
                  {savingStyle ? 'Guardando...' : 'Guardar'}
                </button>
              )}
            </div>
            <input
              type="text"
              maxLength={400}
              value={styleDraft}
              onChange={(e) => setStyleDraft(e.target.value)}
              placeholder="Ej. Escribe con metáforas nocturnas, frases cortas y tono cercano..."
              style={inputStyle}
              className="w-full rounded-lg border px-2.5 py-1.5 text-[11px] focus:outline-none"
            />
          </div>
        ) : (
          onOpenPlans && (
            <div
              style={{ backgroundColor: uiTheme.softControlBg, borderColor: uiTheme.border }}
              className="rounded-xl border px-3 py-1.5 flex items-center justify-between gap-2 text-[11px]"
            >
              <span className="inline-flex items-center gap-1.5 truncate" style={{ color: uiTheme.textMuted }}>
                <Lock className="w-3 h-3 shrink-0" />
                <span className="truncate">Entrena a INCOGNIT con tu estilo en Star Elite</span>
              </span>
              <button
                type="button"
                onClick={onOpenPlans}
                style={{ color: uiTheme.accent }}
                className="font-semibold hover:underline cursor-pointer shrink-0"
              >
                Ver Star Elite
              </button>
            </div>
          )
        )}

        {/* 6 Modes */}
        <div
          style={{ backgroundColor: uiTheme.softControlBg }}
          className="grid grid-cols-6 gap-1 p-1 rounded-xl"
        >
          {(
            [
              { id: 'draft', label: 'Redactar' },
              { id: 'page', label: 'Página' },
              { id: 'extras', label: 'Vales' },
              { id: 'ideas', label: 'Ideas' },
              { id: 'chat', label: 'Chat' },
              { id: 'alliance', label: 'Alianza' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setMode(tab.id);
                setErrorMsg(null);
              }}
              style={{
                backgroundColor: mode === tab.id ? uiTheme.cardBg : 'transparent',
                color: mode === tab.id ? uiTheme.textPrimary : uiTheme.textMuted,
              }}
              className="py-1.5 px-1 text-[11px] font-medium rounded-lg cursor-pointer truncate"
            >
              {tab.label}
            </button>
          ))}
        </div>

        {mode === 'alliance' ? (
          <AiAllianceHub
            letter={letter}
            activePageIndex={safePageIdx}
            studioThemeId={studioThemeId}
            customColors={customColors}
            onApplyAiAction={onApplyAiAction}
            onImportImageToLetter={onImportImageToLetter}
            compact
            onPolishWithIncognit={(externalDraft) => {
              setMode('page');
              setPrompt(
                `Adapta, pule y armoniza este texto externo manteniendo mi voz personal y el tono de mi carta:\n\n${externalDraft}`
              );
              setErrorMsg(null);
            }}
          />
        ) : (
          <>

        {/* Depth & Length Controls */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <div className="flex items-center gap-1">
            <span style={{ color: uiTheme.textMuted }}>Capacidad:</span>
            {(
              [
                { id: 'standard', label: 'Alta' },
                { id: 'deep', label: 'Profunda' },
              ] as const
            ).map((d) => {
              const locked = d.id === 'deep' && !hasProAccess;
              return (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => {
                    if (locked) {
                      onOpenPlans?.();
                      return;
                    }
                    setDepth(d.id);
                  }}
                  style={{
                    backgroundColor: depth === d.id && !locked ? uiTheme.accent : uiTheme.softControlBg,
                    color: depth === d.id && !locked ? '#FFFFFF' : uiTheme.textPrimary,
                  }}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-md font-medium cursor-pointer"
                  title={locked ? 'Disponible desde Star Pro' : undefined}
                >
                  {locked && <Lock className="w-2.5 h-2.5 shrink-0" />}
                  <span>{d.label}</span>
                </button>
              );
            })}
          </div>

          {(mode === 'draft' || mode === 'page') && (
            <div className="flex items-center gap-1">
              <span style={{ color: uiTheme.textMuted }}>Extensión:</span>
              {(
                [
                  { id: 'short', label: 'Breve' },
                  { id: 'medium', label: 'Media' },
                  { id: 'long', label: 'Larga' },
                ] as const
              ).map((len) => (
                <button
                  key={len.id}
                  type="button"
                  onClick={() => setLength(len.id)}
                  style={{
                    backgroundColor: length === len.id ? uiTheme.accent : uiTheme.softControlBg,
                    color: length === len.id ? '#FFFFFF' : uiTheme.textPrimary,
                  }}
                  className="px-2 py-1 rounded-md font-medium cursor-pointer"
                >
                  {len.label}
                </button>
              ))}
            </div>
          )}
        </div>

        {(mode === 'draft' || mode === 'page' || mode === 'extras') && (
          <div className="flex flex-wrap gap-1.5">
            {[
              'Cálida y sincera',
              'Poética y literaria',
              'Divertida y cercana',
              'Nostálgica y profunda',
              'Formal y elegante',
            ].map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTone(t)}
                style={{
                  backgroundColor: tone === t ? uiTheme.accent : uiTheme.softControlBg,
                  color: tone === t ? '#FFFFFF' : uiTheme.textPrimary,
                }}
                className="px-2.5 py-1 rounded-lg text-[11px] font-medium cursor-pointer"
              >
                {t}
              </button>
            ))}
          </div>
        )}

        {mode === 'page' && (
          <div
            style={{ backgroundColor: uiTheme.softControlBg, borderColor: uiTheme.border }}
            className="rounded-xl border px-3 py-2 space-y-2"
          >
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-semibold">
                Hoja activa: {String(safePageIdx + 1).padStart(2, '0')}. {activePage?.title}
              </span>
              <span style={{ color: uiTheme.textMuted }}>Lee todo el archivo</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {[
                {
                  label: 'Igual que la hoja 1',
                  text: 'Redacta o mejora esta página manteniendo exactamente el mismo tono, ritmo y estilo narrativo que la hoja 1.',
                },
                {
                  label: 'Corregir estilo',
                  text: 'Corrige ortografía, ritmo y repeticiones manteniendo intacta mi voz personal.',
                },
                {
                  label: 'Más emotiva',
                  text: 'Hazla más emotiva, íntima y con imágenes sensoriales memorables.',
                },
                {
                  label: 'Párrafo de recuerdos',
                  text: 'Escribe una sección de recuerdos compartidos coherente con el inicio de la carta.',
                },
              ].map((quick) => (
                <button
                  key={quick.label}
                  type="button"
                  disabled={loading}
                  onClick={() => void runAssist(quick.text)}
                  style={{ backgroundColor: uiTheme.cardBg, borderColor: uiTheme.border }}
                  className="px-2 py-1 rounded-lg border text-[11px] font-medium cursor-pointer hover:opacity-85"
                >
                  {quick.label}
                </button>
              ))}
            </div>
          </div>
        )}

        <textarea
          rows={3}
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder={
            mode === 'draft'
              ? 'Ej. Carta de aniversario recordando nuestro viaje a la playa, con humor suave y un vale de cena...'
              : mode === 'page'
              ? 'Ej. Ayúdame a escribir esta página de recuerdos con el mismo estilo poético del inicio...'
              : mode === 'extras'
              ? 'Ej. Crea vales, promesa y nota secreta para alguien amante del café y los viajes...'
              : mode === 'ideas'
              ? 'Ej. Dame 5 ideas entre posdatas, citas y vales para sorprender...'
              : 'Pregúntame cualquier cosa sobre tu carta o pídeme alternativas...'
          }
          style={inputStyle}
          className="w-full rounded-xl border px-3 py-2 text-xs leading-relaxed focus:outline-none"
        />

        {mode === 'draft' && (
          <label className="flex items-center justify-between gap-2 text-xs cursor-pointer">
            <span style={{ color: uiTheme.textMuted }}>
              Incluir un vale personalizado al aplicar el borrador
            </span>
            <input
              type="checkbox"
              checked={includeVoucherInDraft}
              onChange={(e) => setIncludeVoucherInDraft(e.target.checked)}
              style={{ accentColor: uiTheme.accent }}
              className="h-4 w-4 cursor-pointer"
            />
          </label>
        )}

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={loading}
            onClick={() => void runAssist()}
            style={{ backgroundColor: uiTheme.accent }}
            className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold text-white hover:opacity-90 disabled:opacity-50 cursor-pointer"
          >
            {loading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Wand2 className="w-3.5 h-3.5" />
            )}
            <span>
              {loading
                ? depth === 'deep'
                  ? 'Analizando en profundidad...'
                  : 'Escribiendo...'
                : mode === 'draft'
                ? 'Generar borrador completo'
                : mode === 'page'
                ? 'Generar / mejorar página'
                : mode === 'extras'
                ? 'Crear paquete de vales y extras'
                : mode === 'ideas'
                ? 'Sugerir 5 ideas listas'
                : 'Enviar al chat'}
            </span>
          </button>
        </div>

        {appliedToast && (
          <div
            style={{ backgroundColor: uiTheme.softControlBg, borderColor: uiTheme.accent }}
            className="rounded-xl border px-3 py-2 text-xs font-semibold flex items-center gap-2"
          >
            <Check className="w-3.5 h-3.5" style={{ color: uiTheme.accent }} />
            <span>{appliedToast}</span>
          </div>
        )}

        {errorMsg && (
          <div
            role="alert"
            className="text-xs text-red-500 rounded-xl border border-red-400/30 bg-red-500/10 p-2.5 flex items-start justify-between gap-2"
          >
            <p className="leading-relaxed">{errorMsg}</p>
            <button
              type="button"
              disabled={loading}
              onClick={() => void runAssist(lastCustomPromptRef.current)}
              className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-red-500/20 text-red-400 hover:bg-red-500/30 disabled:opacity-50 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Reintentar</span>
            </button>
          </div>
        )}

        {/* DRAFT RESULT */}
        {mode === 'draft' && draftResult && (
          <div
            style={{ backgroundColor: uiTheme.cardBg, borderColor: uiTheme.border }}
            className="rounded-xl border p-3 space-y-2.5"
          >
            {draftResult.bookletTitle && (
              <span
                className="block text-[10px] uppercase tracking-widest font-semibold"
                style={{ color: uiTheme.accent }}
              >
                {draftResult.bookletTitle}
              </span>
            )}
            {draftResult.salutation && (
              <p className="text-xs font-semibold">{draftResult.salutation}</p>
            )}
            {draftResult.body && (
              <p
                className="text-xs leading-relaxed whitespace-pre-line"
                style={{ color: uiTheme.textMuted }}
              >
                {draftResult.body}
              </p>
            )}
            {draftResult.pullQuote && (
              <p className="text-xs italic border-l-2 pl-2.5" style={{ borderColor: uiTheme.accent }}>
                “{draftResult.pullQuote}”
              </p>
            )}
            {draftResult.voucher?.title && (
              <div
                style={{ backgroundColor: uiTheme.softControlBg }}
                className="rounded-lg p-2 text-[11px]"
              >
                <strong>Vale incluido:</strong> {draftResult.voucher.title} ({draftResult.voucher.code})
              </div>
            )}
            {draftResult.postscript && (
              <p className="text-[11px] italic" style={{ color: uiTheme.textMuted }}>
                {draftResult.postscript}
              </p>
            )}
            <button
              type="button"
              onClick={handleApplyDraft}
              style={{ backgroundColor: uiTheme.accent }}
              className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold text-white cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Aplicar borrador a mi carta</span>
            </button>
          </div>
        )}

        {/* PAGE RESULT */}
        {mode === 'page' && pageResult && (
          <div
            style={{ backgroundColor: uiTheme.cardBg, borderColor: uiTheme.border }}
            className="rounded-xl border p-3 space-y-2.5"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold" style={{ color: uiTheme.accent }}>
                {pageResult.pageTitle || 'Página sugerida'}
              </span>
            </div>
            {pageResult.heading && <p className="text-xs font-semibold">{pageResult.heading}</p>}
            {pageResult.body && (
              <p
                className="text-xs leading-relaxed whitespace-pre-line"
                style={{ color: uiTheme.textMuted }}
              >
                {pageResult.body}
              </p>
            )}
            {pageResult.pullQuote && (
              <p className="text-[11px] italic border-l-2 pl-2" style={{ borderColor: uiTheme.accent }}>
                “{pageResult.pullQuote}”
              </p>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  onApplyAiAction({
                    type: 'update_page',
                    pageIndex: safePageIdx,
                    pageData: {
                      title: pageResult.pageTitle,
                      heading: pageResult.heading,
                      body: pageResult.body,
                      pullQuote: pageResult.pullQuote,
                      postscript: pageResult.postscript,
                    },
                  });
                  showToast(`Aplicado a Hoja ${safePageIdx + 1}`);
                }}
                style={{ backgroundColor: uiTheme.accent }}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold text-white cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Aplicar a hoja {safePageIdx + 1}</span>
              </button>
              <button
                type="button"
                disabled={resolvedPages.length >= 6}
                onClick={() => {
                  onApplyAiAction({
                    type: 'add_page',
                    pageData: {
                      title: pageResult.pageTitle || 'Nuevo capítulo',
                      heading: pageResult.heading,
                      body: pageResult.body,
                      pullQuote: pageResult.pullQuote,
                    },
                  });
                  showToast('Página nueva añadida al archivo');
                }}
                style={{ backgroundColor: uiTheme.softControlBg, color: uiTheme.textPrimary }}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold disabled:opacity-45 cursor-pointer"
              >
                <BookPlus className="w-3.5 h-3.5" />
                <span>+ Crear página nueva</span>
              </button>
            </div>
          </div>
        )}

        {/* EXTRAS & VOUCHERS RESULT */}
        {mode === 'extras' && extrasResult && (
          <div className="space-y-2.5">
            {extrasResult.voucher && (
              <div
                style={{ backgroundColor: uiTheme.cardBg, borderColor: uiTheme.border }}
                className="rounded-xl border p-3 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold flex items-center gap-1.5" style={{ color: uiTheme.accent }}>
                    <Gift className="w-3.5 h-3.5" />
                    <span>Vale sugerido ({extrasResult.voucher.code || 'ESPECIAL'})</span>
                  </span>
                </div>
                <p className="text-xs font-semibold">{extrasResult.voucher.title}</p>
                <p className="text-[11px]" style={{ color: uiTheme.textMuted }}>
                  {extrasResult.voucher.revealText} · {extrasResult.voucher.validity}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    disabled={letter.interactiveButtons.length >= 6}
                    onClick={() => {
                      onApplyAiAction({
                        type: 'add_button',
                        button: {
                          id: `btn-ai-v-${Date.now()}`,
                          kind: 'voucher',
                          label: extrasResult.voucher?.label || 'Canjear vale',
                          secondaryLabel: extrasResult.voucher?.title || 'Vale especial',
                          revealText: extrasResult.voucher?.revealText || '¡Vale activado!',
                          code: extrasResult.voucher?.code || 'ESPECIAL',
                          validity: extrasResult.voucher?.validity || '',
                          voucherTheme: 'dorado',
                          icon: 'gift',
                        },
                      });
                      showToast('Vale añadido a la carta');
                    }}
                    style={{ backgroundColor: uiTheme.accent }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold text-white disabled:opacity-45 cursor-pointer"
                  >
                    <Plus className="w-3 h-3" />
                    <span>Añadir vale</span>
                  </button>
                  {hasExistingVoucher && (
                    <button
                      type="button"
                      onClick={() => {
                        onApplyAiAction({
                          type: 'replace_voucher',
                          button: {
                            id: `btn-ai-vr-${Date.now()}`,
                            kind: 'voucher',
                            label: extrasResult.voucher?.label || 'Canjear vale',
                            secondaryLabel: extrasResult.voucher?.title || 'Vale especial',
                            revealText: extrasResult.voucher?.revealText || '¡Vale activado!',
                            code: extrasResult.voucher?.code || 'ESPECIAL',
                            validity: extrasResult.voucher?.validity || '',
                            voucherTheme: 'dorado',
                            icon: 'gift',
                          },
                        });
                        showToast('Vale actual reemplazado');
                      }}
                      style={{ backgroundColor: uiTheme.softControlBg, color: uiTheme.textPrimary }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold cursor-pointer"
                    >
                      <RefreshCw className="w-3 h-3" />
                      <span>Reemplazar vale actual</span>
                    </button>
                  )}
                </div>
              </div>
            )}

            {extrasResult.secretNote && (
              <div
                style={{ backgroundColor: uiTheme.cardBg, borderColor: uiTheme.border }}
                className="rounded-xl border p-3 flex items-start justify-between gap-2"
              >
                <div className="space-y-1">
                  <span className="text-xs font-semibold block">{extrasResult.secretNote.label}</span>
                  <p className="text-[11px]" style={{ color: uiTheme.textMuted }}>
                    {extrasResult.secretNote.content}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={letter.secretNotes.length >= 3}
                  onClick={() => {
                    onApplyAiAction({
                      type: 'add_secret_note',
                      secretNote: {
                        label: extrasResult.secretNote?.label || 'Nota secreta',
                        content: extrasResult.secretNote?.content || '',
                      },
                    });
                    showToast('Nota secreta añadida');
                  }}
                  style={{ backgroundColor: uiTheme.softControlBg }}
                  className="px-2.5 py-1 rounded-lg text-[11px] font-semibold shrink-0 disabled:opacity-45 cursor-pointer"
                >
                  + Añadir
                </button>
              </div>
            )}

            {extrasResult.playlist && (
              <div
                style={{ backgroundColor: uiTheme.cardBg, borderColor: uiTheme.border }}
                className="rounded-xl border p-3 flex items-start justify-between gap-2"
              >
                <div className="space-y-1">
                  <span className="text-xs font-semibold block">
                    Lista: {extrasResult.playlist.title}
                  </span>
                  <p className="text-[11px]" style={{ color: uiTheme.textMuted }}>
                    {(extrasResult.playlist.items ?? []).join(' · ')}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={letter.interactiveButtons.length >= 6}
                  onClick={() => {
                    onApplyAiAction({
                      type: 'add_button',
                      button: {
                        id: `btn-ai-pl-${Date.now()}`,
                        kind: 'playlist',
                        label: extrasResult.playlist?.title || 'Planes juntos',
                        secondaryLabel: extrasResult.playlist?.subtitle || 'Marca los que prefieras',
                        revealText: (extrasResult.playlist?.items ?? []).join('\n'),
                      },
                    });
                    showToast('Lista interactiva añadida');
                  }}
                  style={{ backgroundColor: uiTheme.softControlBg }}
                  className="px-2.5 py-1 rounded-lg text-[11px] font-semibold shrink-0 disabled:opacity-45 cursor-pointer"
                >
                  + Añadir
                </button>
              </div>
            )}

            {extrasResult.promise && (
              <div
                style={{ backgroundColor: uiTheme.cardBg, borderColor: uiTheme.border }}
                className="rounded-xl border p-3 flex items-start justify-between gap-2"
              >
                <div className="space-y-1">
                  <span className="text-xs font-semibold block">Promesa sellada</span>
                  <p className="text-[11px]" style={{ color: uiTheme.textMuted }}>
                    {extrasResult.promise.title}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={letter.interactiveButtons.length >= 6}
                  onClick={() => {
                    onApplyAiAction({
                      type: 'add_button',
                      button: {
                        id: `btn-ai-pr-${Date.now()}`,
                        kind: 'promise_seal',
                        label: extrasResult.promise?.buttonLabel || 'Sellar promesa',
                        secondaryLabel: extrasResult.promise?.title || 'Promesa especial',
                        revealText: extrasResult.promise?.revealText || 'Promesa sellada.',
                      },
                    });
                    showToast('Promesa sellada añadida');
                  }}
                  style={{ backgroundColor: uiTheme.softControlBg }}
                  className="px-2.5 py-1 rounded-lg text-[11px] font-semibold shrink-0 disabled:opacity-45 cursor-pointer"
                >
                  + Añadir
                </button>
              </div>
            )}

            {extrasResult.question && (
              <div
                style={{ backgroundColor: uiTheme.cardBg, borderColor: uiTheme.border }}
                className="rounded-xl border p-3 flex items-start justify-between gap-2"
              >
                <div className="space-y-1">
                  <span className="text-xs font-semibold block">Pregunta interactiva</span>
                  <p className="text-[11px]" style={{ color: uiTheme.textMuted }}>
                    {extrasResult.question.prompt} ({extrasResult.question.yesLabel} /{' '}
                    {extrasResult.question.altLabel})
                  </p>
                </div>
                <button
                  type="button"
                  disabled={letter.interactiveButtons.length >= 6}
                  onClick={() => {
                    onApplyAiAction({
                      type: 'add_button',
                      button: {
                        id: `btn-ai-q-${Date.now()}`,
                        kind: 'question',
                        label: extrasResult.question?.yesLabel || 'Sí',
                        secondaryLabel: extrasResult.question?.altLabel || 'Claro que sí',
                        revealText: extrasResult.question?.prompt || '¿Qué dices?',
                      },
                    });
                    showToast('Pregunta añadida');
                  }}
                  style={{ backgroundColor: uiTheme.softControlBg }}
                  className="px-2.5 py-1 rounded-lg text-[11px] font-semibold shrink-0 disabled:opacity-45 cursor-pointer"
                >
                  + Añadir
                </button>
              </div>
            )}
          </div>
        )}

        {/* IDEAS RESULT */}
        {mode === 'ideas' && ideasResult.length > 0 && (
          <div className="space-y-2">
            {ideasResult.map((idea, idx) => (
              <div
                key={idx}
                style={{ backgroundColor: uiTheme.cardBg, borderColor: uiTheme.border }}
                className="rounded-xl border p-2.5 space-y-2 text-xs"
              >
                <div>
                  {idea.title && (
                    <span className="block text-[11px] font-semibold" style={{ color: uiTheme.accent }}>
                      {idea.title}
                    </span>
                  )}
                  <span className="leading-relaxed">{idea.text}</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      onApplyAiAction({
                        type: 'patch',
                        patch: { postscript: `P.D. ${idea.text ?? ''}` },
                      });
                      showToast('Posdata actualizada');
                    }}
                    style={{ backgroundColor: uiTheme.softControlBg }}
                    className="px-2 py-1 rounded-md text-[11px] font-medium cursor-pointer"
                  >
                    Usar P.D.
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onApplyAiAction({
                        type: 'update_page',
                        pageIndex: safePageIdx,
                        pageData: { pullQuote: idea.text ?? '' },
                      });
                      showToast('Cita aplicada a esta hoja');
                    }}
                    style={{ backgroundColor: uiTheme.softControlBg }}
                    className="px-2 py-1 rounded-md text-[11px] font-medium cursor-pointer"
                  >
                    Usar como cita
                  </button>
                  <button
                    type="button"
                    disabled={letter.interactiveButtons.length >= 6}
                    onClick={() => {
                      onApplyAiAction({
                        type: 'add_button',
                        button: {
                          id: `btn-ai-id-${Date.now()}`,
                          kind: 'voucher',
                          label: 'Canjear vale',
                          secondaryLabel: idea.text ?? 'Vale especial',
                          revealText: '¡Vale activado! Solo dime cuándo.',
                          code: 'IDEA-VIP',
                          voucherTheme: 'clasico',
                          icon: 'sparkles',
                        },
                      });
                      showToast('Añadida como vale');
                    }}
                    style={{ backgroundColor: uiTheme.softControlBg }}
                    className="px-2 py-1 rounded-md text-[11px] font-medium disabled:opacity-45 cursor-pointer"
                  >
                    + Añadir como vale
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* CHAT HISTORY */}
        {mode === 'chat' && chatHistory.length > 0 && (
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px]" style={{ color: uiTheme.textMuted }}>
                Conversación en sesión
              </span>
              <button
                type="button"
                onClick={() => setChatHistory([])}
                className="inline-flex items-center gap-1 text-[11px] hover:underline cursor-pointer"
                style={{ color: uiTheme.textMuted }}
              >
                <Trash2 className="w-3 h-3" />
                <span>Limpiar</span>
              </button>
            </div>
            {chatHistory.map((turn, idx) => (
              <div
                key={idx}
                style={{
                  backgroundColor: turn.role === 'user' ? uiTheme.softControlBg : uiTheme.cardBg,
                  borderColor: uiTheme.border,
                }}
                className="rounded-xl border p-2.5 text-xs leading-relaxed whitespace-pre-line space-y-1.5"
              >
                <div className="flex items-center justify-between">
                  <span
                    className="text-[10px] uppercase tracking-wider font-semibold"
                    style={{ color: turn.role === 'user' ? uiTheme.textMuted : uiTheme.accent }}
                  >
                    {turn.role === 'user' ? 'Tú' : 'INCOGNIT'}
                  </span>
                  {turn.role === 'assistant' && (
                    <button
                      type="button"
                      onClick={() => void handleCopyText(turn.text, idx)}
                      style={{ color: uiTheme.textMuted }}
                      className="inline-flex items-center gap-1 text-[10px] hover:opacity-80 cursor-pointer"
                    >
                      {copiedIdx === idx ? (
                        <Check className="w-3 h-3" />
                      ) : (
                        <Copy className="w-3 h-3" />
                      )}
                      <span>{copiedIdx === idx ? 'Copiado' : 'Copiar'}</span>
                    </button>
                  )}
                </div>
                <p>{turn.text}</p>
              </div>
            ))}
          </div>
        )}
          </>
        )}
      </div>
    </aside>
  );
};
