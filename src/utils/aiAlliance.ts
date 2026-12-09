import { AiPartnerId, AiPartnerLinkConfig, LetterData } from '../types/letter';
import { sanitizeExternalUrl } from './share';

export interface AiPartnerProfile {
  id: AiPartnerId;
  name: string;
  tagline: string;
  specialty: string;
  description: string;
  defaultUrl: string;
  accentColor: string;
  supportsQueryPrefill: boolean;
}

export const AI_PARTNER_PROFILES: AiPartnerProfile[] = [
  {
    id: 'gemini',
    name: 'Gemini',
    tagline: 'Redacción extensa y multilingüe',
    specialty: 'Texto y contexto',
    description:
      'Enlaza tus cartas con Gemini para redactar borradores extensos, traducir páginas o explorar ideas creativas con contexto completo.',
    defaultUrl: 'https://gemini.google.com/app',
    accentColor: '#1A73E8',
    supportsQueryPrefill: false,
  },
  {
    id: 'nano_banana',
    name: 'Nano Banana',
    tagline: 'Creación y edición visual creativa',
    specialty: 'Láminas e imagen',
    description:
      'Diseña ilustraciones, retratos y láminas exclusivas con Nano Banana e impórtalas directamente al Estudio de Imagen o a tu carta.',
    defaultUrl: 'https://aistudio.google.com/',
    accentColor: '#D97706',
    supportsQueryPrefill: false,
  },
  {
    id: 'chatgpt',
    name: 'ChatGPT',
    tagline: 'Diálogo ágil y lluvia de ideas',
    specialty: 'Guiones y poemas',
    description:
      'Abre una conversación prellenada con los datos de tu carta para generar poemas, discursos o ideas interactivas y traerlas a INCOGNIT.',
    defaultUrl: 'https://chatgpt.com/',
    accentColor: '#10A37F',
    supportsQueryPrefill: true,
  },
  {
    id: 'meta_ai',
    name: 'Meta AI',
    tagline: 'Asistente rápido y estilos sociales',
    specialty: 'Dedicatorias y tonos',
    description:
      'Conecta con Meta AI para pulir dedicatorias rápidas, crear variaciones frescas o inspirarte antes de sellar el sobre.',
    defaultUrl: 'https://www.meta.ai/',
    accentColor: '#0668E1',
    supportsQueryPrefill: false,
  },
];

const AI_ALLIANCE_STORAGE_KEY = 'studios_star_ai_alliance_v27';

export function getDefaultAiAllianceLinks(): Record<AiPartnerId, AiPartnerLinkConfig> {
  return {
    gemini: { id: 'gemini', enabled: true, customUrl: '' },
    nano_banana: { id: 'nano_banana', enabled: true, customUrl: '' },
    chatgpt: { id: 'chatgpt', enabled: false, customUrl: '' },
    meta_ai: { id: 'meta_ai', enabled: false, customUrl: '' },
  };
}

export function loadAiAllianceLinks(): Record<AiPartnerId, AiPartnerLinkConfig> {
  const defaults = getDefaultAiAllianceLinks();
  try {
    const raw = localStorage.getItem(AI_ALLIANCE_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<Record<AiPartnerId, Partial<AiPartnerLinkConfig>>>;
    const next = { ...defaults };
    (Object.keys(defaults) as AiPartnerId[]).forEach((id) => {
      if (parsed[id]) {
        next[id] = {
          id,
          enabled:
            typeof parsed[id]?.enabled === 'boolean' ? Boolean(parsed[id]?.enabled) : defaults[id].enabled,
          customUrl: typeof parsed[id]?.customUrl === 'string' ? parsed[id]!.customUrl! : '',
        };
      }
    });
    return next;
  } catch {
    return defaults;
  }
}

export function saveAiAllianceLinks(links: Record<AiPartnerId, AiPartnerLinkConfig>): void {
  try {
    localStorage.setItem(AI_ALLIANCE_STORAGE_KEY, JSON.stringify(links));
  } catch {
    // Ignore storage quota restrictions
  }
}

export function resolvePartnerLaunchUrl(
  partnerId: AiPartnerId,
  links: Record<AiPartnerId, AiPartnerLinkConfig>,
  prompt?: string
): string {
  const profile = AI_PARTNER_PROFILES.find((p) => p.id === partnerId) ?? AI_PARTNER_PROFILES[0];
  const custom = sanitizeExternalUrl(links[partnerId]?.customUrl);
  const baseUrl = custom || profile.defaultUrl;

  if (partnerId === 'chatgpt' && !custom && prompt?.trim()) {
    return `https://chatgpt.com/?q=${encodeURIComponent(prompt.trim().slice(0, 1200))}`;
  }
  return baseUrl;
}

export function buildLetterAlliancePrompt(
  letter: LetterData,
  partnerId: AiPartnerId,
  customGoal?: string
): string {
  const goal =
    customGoal?.trim() ||
    (partnerId === 'nano_banana'
      ? 'Diseña una lámina artística elegante y cálida en formato 4:3 para acompañar esta carta.'
      : 'Redacta o sugiere mejoras emotivas manteniendo una voz humana, cálida y natural.');

  const excerpt = (letter.body || '').trim().slice(0, 500);

  if (partnerId === 'nano_banana') {
    return [
      `Prompt visual para Studios Star (${letter.recipient || 'Destinatario'}):`,
      goal,
      `Ambiente de papel: ${letter.paperTheme} · Dedicatoria: "${letter.keepsakeCaption || excerpt.slice(0, 120)}"`,
      `Estilo editorial limpio, luz natural cinematográfica, sin texto superpuesto.`,
    ].join('\n');
  }

  return [
    `Contexto de carta en Studios Star (conectado vía INCOGNIT):`,
    `- De: ${letter.sender || 'Remitente'} | Para: ${letter.recipient || 'Destinatario'}`,
    `- Ciudad/Fecha: ${letter.city || '—'}, ${letter.dateLabel || '—'}`,
    `- Saludo actual: ${letter.salutation || ''}`,
    excerpt ? `- Extracto:\n"${excerpt}"` : '',
    `\nObjetivo: ${goal}`,
  ]
    .filter(Boolean)
    .join('\n');
}
