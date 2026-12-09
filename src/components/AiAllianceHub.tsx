import React, { useRef, useState } from 'react';
import {
  ArrowRight,
  BookPlus,
  Check,
  Copy,
  ExternalLink,
  ImagePlus,
  Link2,
  Sparkles,
  Wand2,
} from 'lucide-react';
import { resolveStudioTheme } from '../data/presets';
import {
  AiPartnerId,
  AiPartnerLinkConfig,
  CustomStudioColors,
  LetterData,
  StudioThemeId,
} from '../types/letter';
import {
  AI_PARTNER_PROFILES,
  buildLetterAlliancePrompt,
  loadAiAllianceLinks,
  resolvePartnerLaunchUrl,
  saveAiAllianceLinks,
} from '../utils/aiAlliance';
import { compressImageFileToDataUrl, sanitizeExternalUrl } from '../utils/share';
import { type AiApplyAction } from './AiAssistantPanel';

interface AiAllianceHubProps {
  letter: LetterData;
  activePageIndex: number;
  studioThemeId: StudioThemeId;
  customColors: CustomStudioColors;
  onApplyAiAction: (action: AiApplyAction) => void;
  onPolishWithIncognit?: (externalDraft: string) => void;
  onImportImageToLetter?: (dataUrl: string) => void;
  compact?: boolean;
}

const PartnerMonogram: React.FC<{ partnerId: AiPartnerId; accent: string }> = ({
  partnerId,
  accent,
}) => {
  if (partnerId === 'gemini') {
    return (
      <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" aria-hidden="true">
        <path
          d="M12 2C12.7 7.3 16.7 11.3 22 12C16.7 12.7 12.7 16.7 12 22C11.3 16.7 7.3 12.7 2 12C7.3 11.3 11.3 7.3 12 2Z"
          fill={accent}
        />
      </svg>
    );
  }
  if (partnerId === 'nano_banana') {
    return (
      <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" aria-hidden="true">
        <path
          d="M17.5 4.5C18.5 8.5 16.2 14.2 11.6 17.6C8.6 19.8 5.4 20.1 3.5 19.4C7.2 18.2 10.7 15.6 13.1 12.2C15.1 9.4 16 6.7 16 4.2L17.5 4.5Z"
          fill={accent}
        />
        <circle cx="7.5" cy="7.5" r="2" stroke={accent} strokeWidth="1.8" />
      </svg>
    );
  }
  if (partnerId === 'chatgpt') {
    return (
      <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" aria-hidden="true">
        <circle cx="12" cy="12" r="7.5" stroke={accent} strokeWidth="1.8" strokeDasharray="5 3" />
        <circle cx="12" cy="12" r="3" fill={accent} />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" aria-hidden="true">
      <path
        d="M5 14.5C5 11.2 7.2 8.5 9.4 8.5C11.2 8.5 12 10.6 12 12C12 13.4 12.8 15.5 14.6 15.5C16.8 15.5 19 12.8 19 9.5C19 7.8 17.7 6.5 16 6.5C13.8 6.5 12.6 8.9 12 10.5C11.4 8.9 10.2 6.5 8 6.5C6.3 6.5 5 7.8 5 9.5"
        stroke={accent}
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
};

export const AiAllianceHub: React.FC<AiAllianceHubProps> = ({
  letter,
  activePageIndex,
  studioThemeId,
  customColors,
  onApplyAiAction,
  onPolishWithIncognit,
  onImportImageToLetter,
  compact = false,
}) => {
  const uiTheme = resolveStudioTheme(studioThemeId, customColors);
  const [links, setLinks] = useState<Record<AiPartnerId, AiPartnerLinkConfig>>(() =>
    loadAiAllianceLinks()
  );
  const [selectedPartner, setSelectedPartner] = useState<AiPartnerId>('gemini');
  const [customGoal, setCustomGoal] = useState('');
  const [externalDraft, setExternalDraft] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [editingUrlPartner, setEditingUrlPartner] = useState<AiPartnerId | null>(null);
  const nanoFileRef = useRef<HTMLInputElement | null>(null);

  const notify = (msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => setToastMsg(null), 2600);
  };

  const updatePartnerConfig = (
    partnerId: AiPartnerId,
    patch: Partial<AiPartnerLinkConfig>
  ) => {
    setLinks((prev) => {
      const next: Record<AiPartnerId, AiPartnerLinkConfig> = {
        ...prev,
        [partnerId]: { ...prev[partnerId], ...patch },
      };
      saveAiAllianceLinks(next);
      return next;
    });
  };

  const handleCopyPrompt = async (partnerId: AiPartnerId) => {
    const promptText = buildLetterAlliancePrompt(letter, partnerId, customGoal);
    try {
      await navigator.clipboard.writeText(promptText);
      setCopiedId(partnerId);
      window.setTimeout(() => setCopiedId(null), 1800);
      notify(`Contexto de tu carta copiado para ${AI_PARTNER_PROFILES.find((p) => p.id === partnerId)?.name}`);
    } catch {
      notify('Selecciona y copia el texto manualmente si tu navegador bloqueó el portapapeles.');
    }
  };

  const handleNanoFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageFileToDataUrl(file);
      if (onImportImageToLetter) {
        onImportImageToLetter(dataUrl);
      } else {
        onApplyAiAction({
          type: 'patch',
          patch: {
            keepsakePreset: 'custom',
            customImageDataUrl: dataUrl,
            keepsakeCaption: letter.keepsakeCaption || 'Lámina creada con Nano Banana.',
          },
        });
      }
      notify('Imagen de Nano Banana aplicada a tu carta');
    } catch {
      notify('No se pudo importar esa imagen. Prueba con JPG, PNG o WebP.');
    } finally {
      e.target.value = '';
    }
  };

  const enabledCount = (Object.values(links) as AiPartnerLinkConfig[]).filter((l) => l.enabled).length;
  const activeProfile =
    AI_PARTNER_PROFILES.find((p) => p.id === selectedPartner) ?? AI_PARTNER_PROFILES[0];
  const promptPreview = buildLetterAlliancePrompt(letter, selectedPartner, customGoal);
  const launchHref = resolvePartnerLaunchUrl(selectedPartner, links, promptPreview);

  const inputStyle = {
    backgroundColor: uiTheme.cardBg,
    borderColor: uiTheme.border,
    color: uiTheme.textPrimary,
  };

  return (
    <div className={compact ? 'space-y-4' : 'space-y-5'}>
      <input
        ref={nanoFileRef}
        type="file"
        accept="image/*"
        onChange={handleNanoFileChange}
        className="hidden"
      />

      {/* INCOGNIT Core + Alliance Overview */}
      <div
        style={{ backgroundColor: uiTheme.softControlBg, borderColor: uiTheme.border }}
        className="rounded-xl border p-3.5 flex flex-wrap items-center justify-between gap-2"
      >
        <div className="space-y-0.5">
          <div className="flex items-center gap-2 text-xs font-semibold">
            <Sparkles className="w-3.5 h-3.5" style={{ color: uiTheme.accent }} />
            <span>INCOGNIT · Núcleo Editorial de Studios Star</span>
          </div>
          <p className="text-[11px]" style={{ color: uiTheme.textMuted }}>
            IA nativa integrada + {enabledCount} {enabledCount === 1 ? 'IA aliada enlazada' : 'IAs aliadas enlazadas'} (Gemini, Nano Banana, ChatGPT y Meta AI).
          </p>
        </div>
      </div>

      {/* 4 Alliance Partners */}
      <div className={`grid gap-2.5 ${compact ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1 md:grid-cols-2'}`}>
        {AI_PARTNER_PROFILES.map((partner) => {
          const cfg = links[partner.id];
          const isSelected = selectedPartner === partner.id;
          const safeCustom = sanitizeExternalUrl(cfg.customUrl);
          const href = resolvePartnerLaunchUrl(
            partner.id,
            links,
            buildLetterAlliancePrompt(letter, partner.id, customGoal)
          );

          return (
            <div
              key={partner.id}
              style={{
                backgroundColor: uiTheme.cardBg,
                borderColor: isSelected ? uiTheme.accent : uiTheme.border,
              }}
              className="rounded-xl border p-3 space-y-2.5 transition-colors"
            >
              <div className="flex items-start justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedPartner(partner.id)}
                  className="flex items-center gap-2.5 text-left cursor-pointer min-w-0"
                >
                  <span
                    style={{ backgroundColor: uiTheme.softControlBg }}
                    className="h-9 w-9 rounded-lg flex items-center justify-center shrink-0"
                  >
                    <PartnerMonogram partnerId={partner.id} accent={partner.accentColor} />
                  </span>
                  <div className="min-w-0">
                    <span className="block text-xs font-semibold truncate">{partner.name}</span>
                    <span className="block text-[11px] truncate" style={{ color: uiTheme.textMuted }}>
                      {partner.specialty}
                    </span>
                  </div>
                </button>

                <label className="inline-flex items-center gap-1.5 text-[11px] cursor-pointer shrink-0">
                  <input
                    type="checkbox"
                    checked={cfg.enabled}
                    onChange={(e) =>
                      updatePartnerConfig(partner.id, { enabled: e.target.checked })
                    }
                    style={{ accentColor: uiTheme.accent }}
                    className="h-3.5 w-3.5 cursor-pointer"
                  />
                  <span style={{ color: cfg.enabled ? uiTheme.textPrimary : uiTheme.textMuted }}>
                    {cfg.enabled ? 'Enlazada' : 'Enlazar'}
                  </span>
                </label>
              </div>

              <p className="text-[11px] leading-relaxed" style={{ color: uiTheme.textMuted }}>
                {partner.description}
              </p>

              {editingUrlPartner === partner.id && (
                <div className="space-y-1.5 pt-1">
                  <input
                    type="url"
                    value={cfg.customUrl}
                    onChange={(e) =>
                      updatePartnerConfig(partner.id, { customUrl: e.target.value })
                    }
                    placeholder={partner.defaultUrl}
                    style={inputStyle}
                    className="w-full rounded-lg border px-2.5 py-1.5 text-[11px] focus:outline-none"
                  />
                  <p className="text-[10px]" style={{ color: uiTheme.textMuted }}>
                    Opcional: pega tu enlace de proyecto, Gem o chat personalizado.
                  </p>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                <button
                  type="button"
                  onClick={() => void handleCopyPrompt(partner.id)}
                  style={{ backgroundColor: uiTheme.softControlBg, color: uiTheme.textPrimary }}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium cursor-pointer hover:opacity-85"
                >
                  {copiedId === partner.id ? (
                    <Check className="w-3 h-3" style={{ color: uiTheme.accent }} />
                  ) : (
                    <Copy className="w-3 h-3" />
                  )}
                  <span>{copiedId === partner.id ? 'Copiado' : 'Copiar contexto'}</span>
                </button>

                <a
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => {
                    if (!cfg.enabled) {
                      updatePartnerConfig(partner.id, { enabled: true });
                    }
                  }}
                  style={{
                    backgroundColor: cfg.enabled ? partner.accentColor : uiTheme.softControlBg,
                    color: cfg.enabled ? '#FFFFFF' : uiTheme.textPrimary,
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold hover:opacity-90"
                >
                  <span>Abrir</span>
                  <ExternalLink className="w-3 h-3" />
                </a>

                <button
                  type="button"
                  onClick={() =>
                    setEditingUrlPartner((cur) => (cur === partner.id ? null : partner.id))
                  }
                  title="Configurar enlace personalizado"
                  style={{ color: safeCustom ? uiTheme.accent : uiTheme.textMuted }}
                  className="ml-auto inline-flex items-center gap-1 px-1.5 py-1 rounded-md text-[11px] hover:underline cursor-pointer"
                >
                  <Link2 className="w-3 h-3" />
                  <span>{safeCustom ? 'URL propia' : 'Enlace'}</span>
                </button>
              </div>

              {partner.id === 'nano_banana' && (
                <button
                  type="button"
                  onClick={() => nanoFileRef.current?.click()}
                  style={{ borderColor: uiTheme.border, color: uiTheme.textPrimary }}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-dashed text-[11px] font-medium cursor-pointer hover:opacity-85"
                >
                  <ImagePlus className="w-3.5 h-3.5" style={{ color: partner.accentColor }} />
                  <span>Importar lámina creada en Nano Banana</span>
                </button>
              )}
            </div>
          );
        })}
      </div>

      {/* Contextual Bridge & Import into Letter / INCOGNIT */}
      <div
        style={{ backgroundColor: uiTheme.cardBg, borderColor: uiTheme.border }}
        className="rounded-xl border p-3.5 space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold">
            Puente con {activeProfile.name} e INCOGNIT
          </span>
          <a
            href={launchHref}
            target="_blank"
            rel="noopener noreferrer"
            style={{ color: uiTheme.accent }}
            className="inline-flex items-center gap-1 text-[11px] font-semibold hover:underline"
          >
            <span>Ir a {activeProfile.name}</span>
            <ArrowRight className="w-3 h-3" />
          </a>
        </div>

        <input
          type="text"
          value={customGoal}
          onChange={(e) => setCustomGoal(e.target.value)}
          placeholder={`¿Qué le quieres pedir a ${activeProfile.name} para tu carta?`}
          style={inputStyle}
          className="w-full rounded-lg border px-2.5 py-1.5 text-xs focus:outline-none"
        />

        <div className="space-y-1.5">
          <label
            htmlFor="field-alliance-import"
            className="block text-[11px] font-medium"
            style={{ color: uiTheme.textMuted }}
          >
            Pega aquí el texto o idea recibida de {activeProfile.name} para insertarla en tu carta:
          </label>
          <textarea
            id="field-alliance-import"
            rows={3}
            value={externalDraft}
            onChange={(e) => setExternalDraft(e.target.value)}
            placeholder="Pega aquí un párrafo, dedicatoria o borrador generado con Gemini, ChatGPT o Meta AI..."
            style={inputStyle}
            className="w-full rounded-lg border px-2.5 py-2 text-xs leading-relaxed focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            disabled={!externalDraft.trim()}
            onClick={() => {
              onApplyAiAction({
                type: 'update_page',
                pageIndex: activePageIndex,
                pageData: { body: externalDraft.trim() },
              });
              notify(`Texto importado en Hoja ${activePageIndex + 1}`);
            }}
            style={{ backgroundColor: uiTheme.accent }}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold text-white disabled:opacity-40 cursor-pointer"
          >
            <Check className="w-3 h-3" />
            <span>Aplicar a hoja {activePageIndex + 1}</span>
          </button>

          <button
            type="button"
            disabled={!externalDraft.trim()}
            onClick={() => {
              onApplyAiAction({
                type: 'add_page',
                pageData: {
                  title: `Desde ${activeProfile.name}`,
                  body: externalDraft.trim(),
                },
              });
              notify('Nueva página creada con el borrador importado');
            }}
            style={{ backgroundColor: uiTheme.softControlBg, color: uiTheme.textPrimary }}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-medium disabled:opacity-40 cursor-pointer"
          >
            <BookPlus className="w-3 h-3" />
            <span>+ Página nueva</span>
          </button>

          <button
            type="button"
            disabled={!externalDraft.trim()}
            onClick={() => {
              const clean = externalDraft.trim();
              onApplyAiAction({
                type: 'patch',
                patch: {
                  postscript: clean.toLowerCase().startsWith('p.d.') ? clean : `P.D. ${clean}`,
                },
              });
              notify('Posdata actualizada');
            }}
            style={{ backgroundColor: uiTheme.softControlBg, color: uiTheme.textPrimary }}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-medium disabled:opacity-40 cursor-pointer"
          >
            <span>Usar P.D.</span>
          </button>

          {onPolishWithIncognit && (
            <button
              type="button"
              disabled={!externalDraft.trim()}
              onClick={() => onPolishWithIncognit(externalDraft.trim())}
              style={{ backgroundColor: uiTheme.softControlBg, color: uiTheme.accent }}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold disabled:opacity-40 cursor-pointer"
            >
              <Wand2 className="w-3 h-3" />
              <span>Pulir con INCOGNIT</span>
            </button>
          )}
        </div>
      </div>

      {toastMsg && (
        <div
          style={{ backgroundColor: uiTheme.softControlBg, borderColor: uiTheme.accent }}
          className="rounded-xl border px-3 py-2 text-xs font-medium flex items-center gap-2"
        >
          <Check className="w-3.5 h-3.5 shrink-0" style={{ color: uiTheme.accent }} />
          <span>{toastMsg}</span>
        </div>
      )}
    </div>
  );
};
