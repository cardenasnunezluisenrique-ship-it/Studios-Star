import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { User } from 'firebase/auth';
import {
  BriefcaseBusiness,
  Building2,
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  Film,
  Image as ImageIcon,
  Layers,
  Loader2,
  Megaphone,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Send,
  Sparkles,
  Trash2,
  Upload,
  Wand2,
} from 'lucide-react';
import {
  ENTERPRISE_PLAN_DEFINITION,
  OFFICIAL_DISCORD_INVITE_URL,
  OFFICIAL_DISCORD_LABEL,
  PlanId,
} from '../data/plans';
import { resolveStudioTheme } from '../data/presets';
import { CustomStudioColors, StudioThemeId } from '../types/letter';

type EnterpriseWorkspaceTab = 'campana' | 'imagen' | 'video' | 'suscripcion';
type AdAspectFormat = '1:1' | '9:16' | '16:9' | '4:3';

export interface EnterpriseVideoScene {
  id: string;
  label: string;
  headline: string;
  subline: string;
  bgHex: string;
  accentHex: string;
  durationSec: number;
}

export interface EnterpriseCampaignDraft {
  id: string;
  updatedAt: string;
  brandName: string;
  sector: string;
  productOrOffer: string;
  audience: string;
  objective: string;
  tone: string;
  websiteOrContact: string;
  campaignName: string;
  tagline: string;
  hook: string;
  headline: string;
  bodyCopy: string;
  ctaText: string;
  offerBadge: string;
  hashtags: string[];
  adImagePrompt: string;
  aspect: AdAspectFormat;
  bgHex: string;
  accentHex: string;
  textHex: string;
  scrimOpacity: number;
  backgroundDataUrl: string | null;
  logoDataUrl: string | null;
  videoScenes: EnterpriseVideoScene[];
}

interface EnterpriseStudioSectionProps {
  studioThemeId: StudioThemeId;
  customColors: CustomStudioColors;
  user: User | null;
  planId: PlanId;
  isAdmin: boolean;
  onOpenAuth: () => void;
  onOpenPlans: () => void;
  onUseAdImageInLetter?: (dataUrl: string) => void;
  onUseAdVideoInLetter?: (file: File) => Promise<void> | void;
}

const STORAGE_KEY = 'studios_star_enterprise_campaigns_v1';

const AD_FORMAT_DIMENSIONS: Record<
  AdAspectFormat,
  { width: number; height: number; label: string; channelHint: string }
> = {
  '1:1': { width: 1080, height: 1080, label: '1:1 Cuadrado', channelHint: 'Feed Instagram · Facebook · LinkedIn' },
  '9:16': { width: 1080, height: 1920, label: '9:16 Vertical', channelHint: 'Reels · TikTok · Shorts · Stories' },
  '16:9': { width: 1280, height: 720, label: '16:9 Panorámico', channelHint: 'YouTube Ads · Banner Web · Pantallas' },
  '4:3': { width: 1200, height: 900, label: '4:3 Display', channelHint: 'Catálogo · Presentación · Pauta Display' },
};

const PALETTE_PRESETS = [
  { name: 'Ejecutivo Marino', bg: '#0F172A', accent: '#1E40AF', text: '#F8FAFC' },
  { name: 'Editorial Borgoña', bg: '#1C1416', accent: '#9B2235', text: '#FDF8F3' },
  { name: 'Estudio Dorado', bg: '#141311', accent: '#D97706', text: '#FAF7F0' },
  { name: 'Esmeralda Retail', bg: '#0B1F1A', accent: '#059669', text: '#ECFDF5' },
  { name: 'Blanco Minimal', bg: '#F4F4F5', accent: '#18181B', text: '#18181B' },
];

function createDefaultCampaignDraft(seedBrand = 'Café Aurora'): EnterpriseCampaignDraft {
  return {
    id: `cmp_${Date.now()}`,
    updatedAt: new Date().toISOString(),
    brandName: seedBrand,
    sector: 'Gastronomía y Retail',
    productOrOffer: '2x1 en bebidas de especialidad y pastelería artesanal de lunes a jueves',
    audience: 'Jóvenes profesionales y amantes del café entre 20 y 42 años',
    objective: 'Tráfico a tienda y pedidos por WhatsApp',
    tone: 'Cercano, moderno y directo',
    websiteOrContact: 'wa.me/573000000000 · @cafeaurora',
    campaignName: 'Tardes 2x1 de Especialidad',
    tagline: 'El descanso perfecto de tu jornada, ahora al doble.',
    hook: '¿Buscas tu próximo café favorito cerca de ti?',
    headline: '2x1 en Café de Especialidad toda la tarde',
    bodyCopy:
      'Ven con quien quieras de lunes a jueves entre 2:00 p. m. y 6:00 p. m. Tueste fresco diario y atención inmediata en barra o para llevar.',
    ctaText: 'Reserva tu promo hoy',
    offerBadge: 'PROMO 2X1',
    hashtags: ['#CafeDeEspecialidad', '#PromoLocal', '#EmpresasStudiosStar'],
    adImagePrompt:
      'Ilustración editorial cálida de taza de café de especialidad con granos tostados, iluminación dorada de tarde sobre mesa de roble oscura',
    aspect: '1:1',
    bgHex: '#1C1416',
    accentHex: '#D97706',
    textHex: '#FDF8F3',
    scrimOpacity: 52,
    backgroundDataUrl: null,
    logoDataUrl: null,
    videoScenes: [
      {
        id: 'sc-1',
        label: '01 · Gancho',
        headline: '¿Tarde pesada en la oficina?',
        subline: 'Haz una pausa con café recién molido.',
        bgHex: '#1C1416',
        accentHex: '#D97706',
        durationSec: 3,
      },
      {
        id: 'sc-2',
        label: '02 · Oferta',
        headline: '2x1 de lunes a jueves',
        subline: 'En todas las bebidas de especialidad y pastelería.',
        bgHex: '#0F172A',
        accentHex: '#D97706',
        durationSec: 4,
      },
      {
        id: 'sc-3',
        label: '03 · Beneficio',
        headline: 'Tueste fresco del día',
        subline: 'Listo en barra en menos de 4 minutos.',
        bgHex: '#18181B',
        accentHex: '#F59E0B',
        durationSec: 3,
      },
      {
        id: 'sc-4',
        label: '04 · Cierre CTA',
        headline: 'Reserva tu promo hoy',
        subline: 'Café Aurora · Escríbenos ahora',
        bgHex: '#1C1416',
        accentHex: '#9B2235',
        durationSec: 4,
      },
    ],
  };
}

function loadSavedCampaigns(): EnterpriseCampaignDraft[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [createDefaultCampaignDraft()];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed;
    }
  } catch {
    // Ignore storage read errors
  }
  return [createDefaultCampaignDraft()];
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let current = words[0];

  for (let i = 1; i < words.length; i++) {
    const candidate = `${current} ${words[i]}`;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      current = words[i];
      if (lines.length >= maxLines - 1) {
        // Append remaining into last line truncated if needed
        const rest = words.slice(i + 1).join(' ');
        const tail = rest ? `${current} ${rest}` : current;
        lines.push(tail.slice(0, Math.max(12, Math.floor(tail.length))));
        return lines;
      }
    }
  }
  lines.push(current);
  return lines.slice(0, maxLines);
}

function rasterizeSvgToDataUrl(svgMarkup: string, width: number, height: number): Promise<string> {
  return new Promise((resolve, reject) => {
    const blob = new Blob([svgMarkup], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      try {
        const c = document.createElement('canvas');
        c.width = width;
        c.height = height;
        const ctx = c.getContext('2d');
        if (!ctx) {
          URL.revokeObjectURL(url);
          reject(new Error('No se pudo procesar el lienzo.'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const out = c.toDataURL('image/png');
        URL.revokeObjectURL(url);
        resolve(out);
      } catch {
        URL.revokeObjectURL(url);
        reject(new Error('Error convirtiendo ilustración.'));
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('No se pudo renderizar la ilustración IA.'));
    };
    img.src = url;
  });
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Error cargando imagen'));
    img.src = src;
  });
}

export const EnterpriseStudioSection: React.FC<EnterpriseStudioSectionProps> = ({
  studioThemeId,
  customColors,
  user,
  planId,
  onOpenAuth,
  onOpenPlans,
  onUseAdImageInLetter,
  onUseAdVideoInLetter,
}) => {
  const uiTheme = resolveStudioTheme(studioThemeId, customColors);

  const [campaigns, setCampaigns] = useState<EnterpriseCampaignDraft[]>(() => loadSavedCampaigns());
  const [activeCampaignId, setActiveCampaignId] = useState<string>(() => campaigns[0]?.id || '');
  const [activeTab, setActiveTab] = useState<EnterpriseWorkspaceTab>('campana');

  const activeCampaign = useMemo(
    () => campaigns.find((c) => c.id === activeCampaignId) ?? campaigns[0] ?? createDefaultCampaignDraft(),
    [campaigns, activeCampaignId]
  );

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(campaigns.slice(0, 12)));
    } catch {
      // Ignore quota errors on large local base64 images
    }
  }, [campaigns]);

  const updateActiveCampaign = useCallback(
    (patch: Partial<EnterpriseCampaignDraft>) => {
      setCampaigns((prev) =>
        prev.map((item) =>
          item.id === activeCampaign.id
            ? { ...item, ...patch, updatedAt: new Date().toISOString() }
            : item
        )
      );
    },
    [activeCampaign.id]
  );

  // AI Campaign Generator state
  const [generatingCampaign, setGeneratingCampaign] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiSuccessMsg, setAiSuccessMsg] = useState<string | null>(null);
  const [copiedCopy, setCopiedCopy] = useState(false);

  // Ad Image Canvas Designer state
  const adCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [generatingBgImage, setGeneratingBgImage] = useState(false);
  const [imageGenNotice, setImageGenNotice] = useState<string | null>(null);
  const [sentImageToLetter, setSentImageToLetter] = useState(false);

  // Ad Video Spot Studio state
  const videoCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isPlayingSpot, setIsPlayingSpot] = useState(false);
  const [spotElapsedSec, setSpotElapsedSec] = useState(0);
  const [recordingSpot, setRecordingSpot] = useState(false);
  const [exportedVideoUrl, setExportedVideoUrl] = useState<string | null>(null);
  const [exportedVideoFile, setExportedVideoFile] = useState<File | null>(null);
  const [videoNotice, setVideoNotice] = useState<string | null>(null);
  const spotAnimFrameRef = useRef<number | null>(null);

  // Enterprise Subscription Request state ("Precio por definir")
  const [subCompanyName, setSubCompanyName] = useState(activeCampaign.brandName || '');
  const [subEmail, setSubEmail] = useState(user?.email || '');
  const [subPhone, setSubPhone] = useState('');
  const [subSector, setSubSector] = useState(activeCampaign.sector || 'Comercio y retail');
  const [subTeamSize, setSubTeamSize] = useState('2 a 10 personas');
  const [subGoal, setSubGoal] = useState('Campañas publicitarias, imágenes y videos mensuales');
  const [subNotes, setSubNotes] = useState('');
  const [submittingInquiry, setSubmittingInquiry] = useState(false);
  const [inquiryFeedback, setInquiryFeedback] = useState<string | null>(null);
  const [inquiryError, setInquiryError] = useState<string | null>(null);

  useEffect(() => {
    if (user?.email && !subEmail) {
      setSubEmail(user.email);
    }
  }, [user?.email, subEmail]);

  const totalVideoDurationSec = useMemo(
    () =>
      Math.max(
        4,
        activeCampaign.videoScenes.reduce((acc, s) => acc + Math.max(2, s.durationSec), 0)
      ),
    [activeCampaign.videoScenes]
  );

  // Create new blank/template campaign
  const handleCreateCampaign = () => {
    const next = createDefaultCampaignDraft(`Marca ${campaigns.length + 1}`);
    setCampaigns((prev) => [next, ...prev].slice(0, 12));
    setActiveCampaignId(next.id);
    setAiSuccessMsg(null);
    setAiError(null);
  };

  const handleDeleteCampaign = (id: string) => {
    if (campaigns.length <= 1) return;
    const filtered = campaigns.filter((c) => c.id !== id);
    setCampaigns(filtered);
    if (activeCampaignId === id && filtered[0]) {
      setActiveCampaignId(filtered[0].id);
    }
  };

  // Call backend AI Campaign Generator
  const handleGenerateAiCampaign = async () => {
    if (!user || !user.emailVerified) {
      onOpenAuth();
      return;
    }
    setAiError(null);
    setAiSuccessMsg(null);
    setGeneratingCampaign(true);
    try {
      const idToken = await user.getIdToken();
      const resp = await fetch('/api/ai/enterprise-campaign', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          brandName: activeCampaign.brandName,
          sector: activeCampaign.sector,
          productOrOffer: activeCampaign.productOrOffer,
          audience: activeCampaign.audience,
          objective: activeCampaign.objective,
          tone: activeCampaign.tone,
          format: AD_FORMAT_DIMENSIONS[activeCampaign.aspect].label,
          planId,
        }),
      });
      const data = (await resp.json()) as {
        error?: string;
        campaign?: {
          campaignName: string;
          tagline: string;
          hook: string;
          headline: string;
          bodyCopy: string;
          ctaText: string;
          adImageOfferBadge: string;
          adImagePrompt: string;
          hashtags: string[];
          palette: string[];
          videoScenes: Array<{
            label: string;
            headline: string;
            subline: string;
            bgHex: string;
            accentHex: string;
            durationSec: number;
          }>;
        };
      };

      if (!resp.ok || !data.campaign) {
        setAiError(data.error || 'No se pudo generar la campaña publicitaria.');
        return;
      }

      const c = data.campaign;
      updateActiveCampaign({
        campaignName: c.campaignName,
        tagline: c.tagline,
        hook: c.hook,
        headline: c.headline,
        bodyCopy: c.bodyCopy,
        ctaText: c.ctaText,
        offerBadge: c.adImageOfferBadge,
        adImagePrompt: c.adImagePrompt,
        hashtags: c.hashtags,
        bgHex: c.palette?.[0] || activeCampaign.bgHex,
        accentHex: c.palette?.[1] || activeCampaign.accentHex,
        textHex: c.palette?.[2] || activeCampaign.textHex,
        videoScenes: c.videoScenes.map((sc, i) => ({
          id: `sc-${Date.now()}-${i}`,
          label: sc.label,
          headline: sc.headline,
          subline: sc.subline,
          bgHex: sc.bgHex,
          accentHex: sc.accentHex,
          durationSec: sc.durationSec,
        })),
      });
      setAiSuccessMsg(
        'Campaña generada y aplicada automáticamente al Creador de Imágenes y al Estudio de Video.'
      );
    } catch {
      setAiError('Error de red al generar la campaña con IA.');
    } finally {
      setGeneratingCampaign(false);
    }
  };

  const handleCopyFullCopy = async () => {
    const full = [
      `${activeCampaign.hook}`,
      '',
      `${activeCampaign.headline}`,
      activeCampaign.bodyCopy,
      '',
      `${activeCampaign.ctaText} · ${activeCampaign.websiteOrContact}`,
      activeCampaign.hashtags.join(' '),
    ].join('\n');
    try {
      await navigator.clipboard.writeText(full);
      setCopiedCopy(true);
      setTimeout(() => setCopiedCopy(false), 2000);
    } catch {
      // Ignore clipboard failure
    }
  };

  // Generate AI Background Image for Ad Poster via existing /api/ai/generate-image
  const handleGenerateAdBackground = async () => {
    if (!user || !user.emailVerified) {
      onOpenAuth();
      return;
    }
    setImageGenNotice(null);
    setGeneratingBgImage(true);
    try {
      const idToken = await user.getIdToken();
      const aspectParam = activeCampaign.aspect === '9:16' ? '3:4' : activeCampaign.aspect;
      const resp = await fetch('/api/ai/generate-image', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          prompt: `${activeCampaign.adImagePrompt}. Fondo publicitario comercial limpio para ${activeCampaign.brandName}.`,
          style: 'Minimalista geométrico',
          aspect: aspectParam,
          planId,
        }),
      });
      const data = (await resp.json()) as {
        error?: string;
        svgMarkup?: string;
        width?: number;
        height?: number;
      };
      if (!resp.ok || !data.svgMarkup) {
        setImageGenNotice(data.error || 'No se pudo generar el fondo gráfico IA.');
        return;
      }
      const pngDataUrl = await rasterizeSvgToDataUrl(
        data.svgMarkup,
        data.width || 1080,
        data.height || 1080
      );
      updateActiveCampaign({ backgroundDataUrl: pngDataUrl });
      setImageGenNotice('Fondo visual IA aplicado al anuncio publicitario.');
    } catch {
      setImageGenNotice('No se pudo conectar para generar el arte visual.');
    } finally {
      setGeneratingBgImage(false);
    }
  };

  const handleUploadAssetFile = (file: File, target: 'background' | 'logo') => {
    if (!file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        if (target === 'background') {
          updateActiveCampaign({ backgroundDataUrl: reader.result });
        } else {
          updateActiveCampaign({ logoDataUrl: reader.result });
        }
      }
    };
    reader.readAsDataURL(file);
  };

  // Render High-Res Ad Poster Canvas
  const renderAdCanvas = useCallback(async () => {
    const canvas = adCanvasRef.current;
    if (!canvas) return;
    const dims = AD_FORMAT_DIMENSIONS[activeCampaign.aspect];
    canvas.width = dims.width;
    canvas.height = dims.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = dims.width;
    const h = dims.height;
    const pad = Math.round(Math.min(w, h) * 0.075);

    // 1. Base background + subtle directional brand gradient
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, activeCampaign.bgHex);
    grad.addColorStop(1, '#09090B');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Subtle geometric accent beam
    ctx.save();
    ctx.globalAlpha = 0.22;
    ctx.fillStyle = activeCampaign.accentHex;
    ctx.beginPath();
    ctx.arc(w * 0.85, h * 0.18, Math.min(w, h) * 0.42, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 2. Optional Background / Product Photo
    if (activeCampaign.backgroundDataUrl) {
      try {
        const bgImg = await loadImageElement(activeCampaign.backgroundDataUrl);
        const scale = Math.max(w / bgImg.width, h / bgImg.height);
        const drawW = bgImg.width * scale;
        const drawH = bgImg.height * scale;
        ctx.drawImage(bgImg, (w - drawW) / 2, (h - drawH) / 2, drawW, drawH);
      } catch {
        // Fallback silently to gradient
      }
    }

    // 3. Contrast Scrim so ad copy is crisp and legible
    const scrimGrad = ctx.createLinearGradient(0, 0, 0, h);
    const alpha = Math.max(0.15, Math.min(0.88, activeCampaign.scrimOpacity / 100));
    scrimGrad.addColorStop(0, `rgba(10,12,18,${(alpha * 0.65).toFixed(2)})`);
    scrimGrad.addColorStop(0.45, `rgba(10,12,18,${(alpha * 0.48).toFixed(2)})`);
    scrimGrad.addColorStop(1, `rgba(10,12,18,${Math.min(0.92, alpha * 1.15).toFixed(2)})`);
    ctx.fillStyle = scrimGrad;
    ctx.fillRect(0, 0, w, h);

    // 4. Top Brand Lockup (Logo + Brand Name + Offer Tag)
    let headerTextX = pad;
    if (activeCampaign.logoDataUrl) {
      try {
        const logoImg = await loadImageElement(activeCampaign.logoDataUrl);
        const logoSize = Math.round(Math.min(w, h) * 0.085);
        ctx.save();
        ctx.beginPath();
        ctx.arc(pad + logoSize / 2, pad + logoSize / 2, logoSize / 2, 0, Math.PI * 2);
        ctx.clip();
        ctx.drawImage(logoImg, pad, pad, logoSize, logoSize);
        ctx.restore();
        headerTextX = pad + logoSize + 18;
      } catch {
        // Ignore broken logo
      }
    }

    ctx.fillStyle = activeCampaign.textHex;
    ctx.font = `700 ${Math.round(Math.min(w, h) * 0.03)}px "Plus Jakarta Sans", sans-serif`;
    ctx.textBaseline = 'middle';
    ctx.fillText(activeCampaign.brandName.toUpperCase(), headerTextX, pad + 26);

    ctx.fillStyle = 'rgba(255,255,255,0.72)';
    ctx.font = `500 ${Math.round(Math.min(w, h) * 0.018)}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillText(activeCampaign.sector, headerTextX, pad + 56);

    // Offer Stamp in upper right
    if (activeCampaign.offerBadge.trim()) {
      ctx.font = `700 ${Math.round(Math.min(w, h) * 0.02)}px "JetBrains Mono", monospace`;
      const badgeText = activeCampaign.offerBadge.trim().toUpperCase();
      const badgeWidth = Math.min(w * 0.4, ctx.measureText(badgeText).width + 36);
      const badgeHeight = 42;
      const bx = w - pad - badgeWidth;
      const by = pad + 8;
      ctx.fillStyle = activeCampaign.accentHex;
      ctx.beginPath();
      ctx.roundRect(bx, by, badgeWidth, badgeHeight, 8);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.textAlign = 'center';
      ctx.fillText(badgeText, bx + badgeWidth / 2, by + badgeHeight / 2 + 1);
      ctx.textAlign = 'left';
    }

    // 5. Main Headline + Tagline + CTA Footer
    const headlineSize =
      activeCampaign.aspect === '16:9'
        ? Math.round(h * 0.072)
        : activeCampaign.aspect === '9:16'
        ? Math.round(w * 0.068)
        : Math.round(w * 0.056);

    ctx.font = `700 ${headlineSize}px "Fraunces", "Playfair Display", Georgia, serif`;
    ctx.textBaseline = 'top';
    const headlineLines = wrapCanvasText(ctx, activeCampaign.headline, w - pad * 2, 3);
    const lineHeight = Math.round(headlineSize * 1.14);

    const footerHeight = 128;
    const taglineSize = Math.round(Math.min(w, h) * 0.025);
    ctx.font = `400 ${taglineSize}px "Plus Jakarta Sans", sans-serif`;
    const subLines = wrapCanvasText(ctx, activeCampaign.tagline, w - pad * 2, 2);
    const subLineHeight = Math.round(taglineSize * 1.38);

    const blockHeight =
      headlineLines.length * lineHeight +
      20 +
      subLines.length * subLineHeight +
      footerHeight;
    let cursorY = Math.max(pad + 120, h - pad - blockHeight);

    // Hairline accent bar above headline
    ctx.fillStyle = activeCampaign.accentHex;
    ctx.fillRect(pad, cursorY - 22, 68, 5);

    ctx.font = `700 ${headlineSize}px "Fraunces", "Playfair Display", Georgia, serif`;
    ctx.fillStyle = activeCampaign.textHex;
    for (const line of headlineLines) {
      ctx.fillText(line, pad, cursorY);
      cursorY += lineHeight;
    }

    cursorY += 16;
    ctx.font = `400 ${taglineSize}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillStyle = 'rgba(255,255,255,0.88)';
    for (const sLine of subLines) {
      ctx.fillText(sLine, pad, cursorY);
      cursorY += subLineHeight;
    }

    // Bottom CTA Button + Contact Line
    const ctaY = h - pad - 68;
    ctx.font = `700 ${Math.round(Math.min(w, h) * 0.024)}px "Plus Jakarta Sans", sans-serif`;
    const ctaText = activeCampaign.ctaText.trim() || 'Contáctanos hoy';
    const ctaW = Math.min(w - pad * 2, ctx.measureText(ctaText).width + 58);
    ctx.fillStyle = activeCampaign.accentHex;
    ctx.beginPath();
    ctx.roundRect(pad, ctaY, ctaW, 58, 12);
    ctx.fill();

    ctx.fillStyle = '#FFFFFF';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';
    ctx.fillText(ctaText, pad + ctaW / 2, ctaY + 29);

    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(255,255,255,0.78)';
    ctx.font = `500 ${Math.round(Math.min(w, h) * 0.019)}px "JetBrains Mono", monospace`;
    if (activeCampaign.aspect !== '9:16') {
      ctx.fillText(activeCampaign.websiteOrContact.slice(0, 42), w - pad, ctaY + 29);
    } else {
      ctx.textAlign = 'left';
      ctx.fillText(activeCampaign.websiteOrContact.slice(0, 42), pad, ctaY - 24);
    }
    ctx.textAlign = 'left';
  }, [activeCampaign]);

  useEffect(() => {
    if (activeTab === 'imagen' || activeTab === 'campana') {
      void renderAdCanvas();
    }
  }, [activeTab, renderAdCanvas]);

  const handleDownloadAdImage = (format: 'png' | 'jpeg') => {
    const canvas = adCanvasRef.current;
    if (!canvas) return;
    const mime = format === 'jpeg' ? 'image/jpeg' : 'image/png';
    const dataUrl = canvas.toDataURL(mime, 0.94);
    const a = document.createElement('a');
    a.href = dataUrl;
    const safeBrand = activeCampaign.brandName.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    a.download = `anuncio-${safeBrand || 'empresa'}-${activeCampaign.aspect.replace(':', 'x')}.${format}`;
    a.click();
  };

  const handleSendPosterToLetter = () => {
    const canvas = adCanvasRef.current;
    if (!canvas || !onUseAdImageInLetter) return;
    const dataUrl = canvas.toDataURL('image/jpeg', 0.9);
    onUseAdImageInLetter(dataUrl);
    setSentImageToLetter(true);
    setTimeout(() => setSentImageToLetter(false), 2500);
  };

  // Commercial Spot Video Frame Renderer
  const drawSpotFrameAtTime = useCallback(
    async (elapsedSec: number) => {
      const canvas = videoCanvasRef.current;
      if (!canvas) return;
      const dims = AD_FORMAT_DIMENSIONS[activeCampaign.aspect === '9:16' ? '9:16' : '16:9'];
      if (canvas.width !== dims.width || canvas.height !== dims.height) {
        canvas.width = dims.width;
        canvas.height = dims.height;
      }
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const w = dims.width;
      const h = dims.height;
      const pad = Math.round(Math.min(w, h) * 0.08);
      const scenes = activeCampaign.videoScenes;

      // Determine active scene
      let accum = 0;
      let sceneIdx = 0;
      let localTime = 0;
      const clampedT = elapsedSec % totalVideoDurationSec;
      for (let i = 0; i < scenes.length; i++) {
        const dur = Math.max(2, scenes[i].durationSec);
        if (clampedT >= accum && clampedT < accum + dur) {
          sceneIdx = i;
          localTime = clampedT - accum;
          break;
        }
        accum += dur;
      }

      const scene = scenes[sceneIdx] || scenes[0];
      const sceneDur = Math.max(2, scene.durationSec);
      const progress = Math.min(1, localTime / sceneDur);
      const enterEase = Math.min(1, localTime / 0.45);
      const easeOut = 1 - Math.pow(1 - enterEase, 3);

      // Background gradient + animated spotlight sweep
      const bgGrad = ctx.createLinearGradient(0, 0, w, h);
      bgGrad.addColorStop(0, scene.bgHex);
      bgGrad.addColorStop(1, '#05070B');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, w, h);

      ctx.save();
      ctx.globalAlpha = 0.24;
      ctx.fillStyle = scene.accentHex;
      const orbitX = w * (0.25 + 0.55 * progress);
      const orbitY = h * (0.2 + 0.15 * Math.sin(progress * Math.PI));
      ctx.beginPath();
      ctx.arc(orbitX, orbitY, Math.min(w, h) * 0.38, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Top brand header & progress bar segments
      ctx.fillStyle = 'rgba(255,255,255,0.88)';
      ctx.font = `700 ${Math.round(Math.min(w, h) * 0.028)}px "Plus Jakarta Sans", sans-serif`;
      ctx.textBaseline = 'top';
      ctx.fillText(activeCampaign.brandName.toUpperCase(), pad, pad);

      ctx.fillStyle = scene.accentHex;
      ctx.font = `600 ${Math.round(Math.min(w, h) * 0.02)}px "JetBrains Mono", monospace`;
      ctx.textAlign = 'right';
      ctx.fillText(scene.label.toUpperCase(), w - pad, pad + 4);
      ctx.textAlign = 'left';

      // Progress timeline bars across top
      const segGap = 10;
      const segTotalW = w - pad * 2 - segGap * (scenes.length - 1);
      const segW = segTotalW / scenes.length;
      const barY = pad - 24;
      for (let i = 0; i < scenes.length; i++) {
        const bx = pad + i * (segW + segGap);
        ctx.fillStyle = 'rgba(255,255,255,0.22)';
        ctx.fillRect(bx, barY, segW, 5);
        const fillPct = i < sceneIdx ? 1 : i === sceneIdx ? progress : 0;
        if (fillPct > 0) {
          ctx.fillStyle = scene.accentHex;
          ctx.fillRect(bx, barY, segW * fillPct, 5);
        }
      }

      // Main animated kinetic headline & subline
      ctx.save();
      ctx.globalAlpha = easeOut;
      const slideOffsetY = (1 - easeOut) * 34;

      const headFontSize = Math.round(Math.min(w, h) * 0.082);
      ctx.font = `700 ${headFontSize}px "Fraunces", "Playfair Display", Georgia, serif`;
      ctx.fillStyle = '#FFFFFF';
      const headLines = wrapCanvasText(ctx, scene.headline, w - pad * 2, 3);
      const lineH = Math.round(headFontSize * 1.15);

      const subFontSize = Math.round(Math.min(w, h) * 0.032);
      ctx.font = `400 ${subFontSize}px "Plus Jakarta Sans", sans-serif`;
      const subLines = wrapCanvasText(ctx, scene.subline, w - pad * 2, 3);
      const subH = Math.round(subFontSize * 1.4);

      const totalTextH = headLines.length * lineH + 22 + subLines.length * subH;
      let yPos = Math.round((h - totalTextH) / 2 + slideOffsetY);

      ctx.fillStyle = scene.accentHex;
      ctx.fillRect(pad, yPos - 26, Math.round(90 * easeOut), 6);

      ctx.font = `700 ${headFontSize}px "Fraunces", "Playfair Display", Georgia, serif`;
      ctx.fillStyle = '#FFFFFF';
      for (const l of headLines) {
        ctx.fillText(l, pad, yPos);
        yPos += lineH;
      }

      yPos += 22;
      ctx.font = `400 ${subFontSize}px "Plus Jakarta Sans", sans-serif`;
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      for (const sl of subLines) {
        ctx.fillText(sl, pad, yPos);
        yPos += subH;
      }
      ctx.restore();

      // Persistent lower-third commercial CTA strip on final scene or subtle footer on others
      if (sceneIdx === scenes.length - 1) {
        const btnW = Math.min(w - pad * 2, 460);
        const btnY = h - pad - 72;
        ctx.fillStyle = scene.accentHex;
        ctx.beginPath();
        ctx.roundRect(pad, btnY, btnW, 64, 12);
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = `700 ${Math.round(Math.min(w, h) * 0.028)}px "Plus Jakarta Sans", sans-serif`;
        ctx.fillText(activeCampaign.ctaText || 'Contáctanos hoy', pad + btnW / 2, btnY + 32);
        ctx.textAlign = 'left';
      } else {
        ctx.fillStyle = 'rgba(255,255,255,0.6)';
        ctx.font = `500 ${Math.round(Math.min(w, h) * 0.02)}px "JetBrains Mono", monospace`;
        ctx.fillText(activeCampaign.websiteOrContact, pad, h - pad - 24);
      }
    },
    [activeCampaign, totalVideoDurationSec]
  );

  useEffect(() => {
    if (activeTab === 'video') {
      void drawSpotFrameAtTime(spotElapsedSec);
    }
  }, [activeTab, spotElapsedSec, drawSpotFrameAtTime]);

  useEffect(() => {
    if (!isPlayingSpot) {
      if (spotAnimFrameRef.current !== null) {
        cancelAnimationFrame(spotAnimFrameRef.current);
        spotAnimFrameRef.current = null;
      }
      return;
    }
    let lastTs = performance.now();
    const tick = (now: number) => {
      const dt = (now - lastTs) / 1000;
      lastTs = now;
      setSpotElapsedSec((prev) => {
        const next = prev + dt;
        return next >= totalVideoDurationSec ? 0 : next;
      });
      spotAnimFrameRef.current = requestAnimationFrame(tick);
    };
    spotAnimFrameRef.current = requestAnimationFrame(tick);
    return () => {
      if (spotAnimFrameRef.current !== null) {
        cancelAnimationFrame(spotAnimFrameRef.current);
      }
    };
  }, [isPlayingSpot, totalVideoDurationSec]);

  const handleRenderCommercialWebM = async () => {
    const canvas = videoCanvasRef.current;
    if (!canvas || typeof MediaRecorder === 'undefined') {
      setVideoNotice('Tu navegador no soporta exportación directa WebM.');
      return;
    }

    setVideoNotice(null);
    setRecordingSpot(true);
    setIsPlayingSpot(false);

    try {
      const stream = canvas.captureStream(30);
      const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
        ? 'video/webm;codecs=vp9'
        : 'video/webm';
      const recorder = new MediaRecorder(stream, {
        mimeType,
        videoBitsPerSecond: 3_600_000,
      });

      const chunks: BlobPart[] = [];
      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunks.push(e.data);
      };

      const completed = new Promise<Blob>((resolve) => {
        recorder.onstop = () => {
          resolve(new Blob(chunks, { type: mimeType }));
        };
      });

      recorder.start(200);
      const startMs = performance.now();
      const totalMs = totalVideoDurationSec * 1000;

      await new Promise<void>((resolve) => {
        const step = async (now: number) => {
          const elapsedSec = (now - startMs) / 1000;
          setSpotElapsedSec(Math.min(totalVideoDurationSec, elapsedSec));
          await drawSpotFrameAtTime(Math.min(totalVideoDurationSec - 0.02, elapsedSec));
          if (now - startMs < totalMs) {
            requestAnimationFrame((t) => void step(t));
          } else {
            resolve();
          }
        };
        requestAnimationFrame((t) => void step(t));
      });

      recorder.stop();
      const blob = await completed;
      if (exportedVideoUrl) {
        URL.revokeObjectURL(exportedVideoUrl);
      }
      const nextUrl = URL.createObjectURL(blob);
      const safeName = activeCampaign.brandName.toLowerCase().replace(/[^a-z0-9]+/g, '-');
      const file = new File([blob], `spot-${safeName || 'empresa'}.webm`, { type: mimeType });
      setExportedVideoUrl(nextUrl);
      setExportedVideoFile(file);
      setVideoNotice('Spot publicitario renderizado en WebM listo para descargar o publicar.');
    } catch {
      setVideoNotice('No se pudo exportar el spot publicitario en este navegador.');
    } finally {
      setRecordingSpot(false);
    }
  };

  const handleSubmitEnterpriseSubscription = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !user.emailVerified) {
      onOpenAuth();
      return;
    }
    setInquiryError(null);
    setInquiryFeedback(null);
    setSubmittingInquiry(true);
    try {
      const idToken = await user.getIdToken();
      const resp = await fetch('/api/enterprise/request-subscription', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          companyName: subCompanyName,
          contactEmail: subEmail,
          phone: subPhone,
          sector: subSector,
          teamSize: subTeamSize,
          monthlyGoal: subGoal,
          notes: subNotes,
        }),
      });
      const data = (await resp.json()) as { error?: string; message?: string };
      if (!resp.ok) {
        setInquiryError(data.error || 'No se pudo enviar la solicitud.');
        return;
      }
      setInquiryFeedback(
        data.message ||
          'Solicitud registrada para Plan Empresas ($50.000 COP / mes).'
      );
      setSubNotes('');
    } catch {
      setInquiryError('Error de conexión al registrar tu solicitud empresarial.');
    } finally {
      setSubmittingInquiry(false);
    }
  };

  const inputStyle = {
    backgroundColor: uiTheme.cardBg,
    borderColor: uiTheme.border,
    color: uiTheme.textPrimary,
  };

  const workspaceTabs: Array<{
    id: EnterpriseWorkspaceTab;
    num: string;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'campana', num: '01', label: 'Campañas IA', icon: Megaphone },
    { id: 'imagen', num: '02', label: 'Imagen Publicitaria', icon: ImageIcon },
    { id: 'video', num: '03', label: 'Video Publicitario', icon: Film },
    { id: 'suscripcion', num: '04', label: 'Suscripción Empresas', icon: Building2 },
  ];

  return (
    <div
      style={{ backgroundColor: uiTheme.appBg, color: uiTheme.textPrimary }}
      className="min-h-[calc(100vh-61px)] w-full transition-colors duration-300"
    >
      <div className="mx-auto max-w-[1400px] px-4 sm:px-8 py-8 space-y-6">
        {/* Top Editorial Commercial Header */}
        <div
          style={{ borderColor: uiTheme.border }}
          className="flex flex-col lg:flex-row lg:items-end justify-between gap-5 pb-6 border-b"
        >
          <div className="space-y-2 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2 text-xs font-medium" style={{ color: uiTheme.textMuted }}>
              <BriefcaseBusiness className="w-4 h-4" style={{ color: uiTheme.accent }} />
              <span>Estudio Comercial</span>
              <span aria-hidden="true">·</span>
              <span>Studios Star 5.5</span>
              <span aria-hidden="true">·</span>
              <span style={{ color: uiTheme.accent }} className="font-semibold">
                {ENTERPRISE_PLAN_DEFINITION.priceLabel}
              </span>
            </div>
            <h1 className="font-editorial text-3xl sm:text-4xl font-semibold tracking-tight leading-tight">
              Ventana Empresas: Campañas, Imágenes y Video Publicitario
            </h1>
            <p className="text-xs sm:text-sm leading-relaxed" style={{ color: uiTheme.textMuted }}>
              Diseña la estrategia de tu marca con IA, maqueta anuncios gráficos listos para redes o
              renderiza spots comerciales en WebM desde un único taller empresarial.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleCreateCampaign}
              style={{
                backgroundColor: uiTheme.panelBg,
                borderColor: uiTheme.border,
                color: uiTheme.textPrimary,
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border text-xs font-semibold cursor-pointer hover:opacity-85 whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" style={{ color: uiTheme.accent }} />
              <span>Nueva campaña</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('suscripcion')}
              style={{ backgroundColor: uiTheme.accent }}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold text-white cursor-pointer hover:opacity-90 whitespace-nowrap"
            >
              <Building2 className="w-3.5 h-3.5" />
              <span>Plan Empresas · $50.000 / mes</span>
            </button>
          </div>
        </div>

        {/* Campaign Switcher Strip + 4 Workspace Sections */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
            {workspaceTabs.map((t) => {
              const Icon = t.icon;
              const isSelected = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveTab(t.id)}
                  style={{
                    backgroundColor: isSelected ? uiTheme.accent : uiTheme.panelBg,
                    borderColor: isSelected ? uiTheme.accent : uiTheme.border,
                    color: isSelected ? '#FFFFFF' : uiTheme.textPrimary,
                  }}
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 transition-colors"
                >
                  <span className="font-mono-tabular text-[11px] opacity-80">{t.num}</span>
                  <Icon className="w-3.5 h-3.5" />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2 text-xs">
            <span className="text-[11px] font-medium whitespace-nowrap" style={{ color: uiTheme.textMuted }}>
              Campaña activa:
            </span>
            <select
              aria-label="Seleccionar campaña empresarial"
              value={activeCampaign.id}
              onChange={(e) => setActiveCampaignId(e.target.value)}
              style={inputStyle}
              className="rounded-xl border px-3 py-1.5 text-xs font-medium focus:outline-none max-w-[230px]"
            >
              {campaigns.map((cmp) => (
                <option key={cmp.id} value={cmp.id}>
                  {cmp.brandName} — {cmp.campaignName}
                </option>
              ))}
            </select>
            {campaigns.length > 1 && (
              <button
                type="button"
                onClick={() => handleDeleteCampaign(activeCampaign.id)}
                title="Eliminar campaña actual"
                style={{ borderColor: uiTheme.border, color: uiTheme.textMuted }}
                className="p-1.5 rounded-lg border hover:text-red-600 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* TAB 01: AI CAMPAIGN DESIGNER */}
        {activeTab === 'campana' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left: Brand Brief & AI Generator */}
            <div
              style={{ backgroundColor: uiTheme.panelBg, borderColor: uiTheme.border }}
              className="lg:col-span-5 rounded-2xl border p-5 sm:p-6 space-y-4"
            >
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="font-editorial text-xl font-semibold">Brief de Campaña</h2>
                  <p className="text-[11px]" style={{ color: uiTheme.textMuted }}>
                    Define marca, oferta y público para estructurar anuncios gráficos y video.
                  </p>
                </div>
                <span className="font-mono-tabular text-[11px]" style={{ color: uiTheme.accent }}>
                  01 / IA
                </span>
              </div>

              <div className="space-y-3 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-medium mb-1" style={{ color: uiTheme.textMuted }}>
                      Empresa o marca
                    </label>
                    <input
                      type="text"
                      value={activeCampaign.brandName}
                      onChange={(e) => updateActiveCampaign({ brandName: e.target.value })}
                      placeholder="Ej. Café Aurora"
                      style={inputStyle}
                      className="w-full rounded-xl border px-3 py-2 text-xs focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium mb-1" style={{ color: uiTheme.textMuted }}>
                      Sector comercial
                    </label>
                    <input
                      type="text"
                      value={activeCampaign.sector}
                      onChange={(e) => updateActiveCampaign({ sector: e.target.value })}
                      placeholder="Ej. Moda, Tecnología, Alimentos"
                      style={inputStyle}
                      className="w-full rounded-xl border px-3 py-2 text-xs focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-medium mb-1" style={{ color: uiTheme.textMuted }}>
                    Producto, servicio u oferta a promocionar
                  </label>
                  <textarea
                    rows={3}
                    value={activeCampaign.productOrOffer}
                    onChange={(e) => updateActiveCampaign({ productOrOffer: e.target.value })}
                    placeholder="Describe el beneficio, descuento o lanzamiento..."
                    style={inputStyle}
                    className="w-full rounded-xl border px-3 py-2 text-xs focus:outline-none resize-none"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-medium mb-1" style={{ color: uiTheme.textMuted }}>
                      Público objetivo
                    </label>
                    <input
                      type="text"
                      value={activeCampaign.audience}
                      onChange={(e) => updateActiveCampaign({ audience: e.target.value })}
                      style={inputStyle}
                      className="w-full rounded-xl border px-3 py-2 text-xs focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium mb-1" style={{ color: uiTheme.textMuted }}>
                      Objetivo principal
                    </label>
                    <input
                      type="text"
                      value={activeCampaign.objective}
                      onChange={(e) => updateActiveCampaign({ objective: e.target.value })}
                      style={inputStyle}
                      className="w-full rounded-xl border px-3 py-2 text-xs focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-medium mb-1" style={{ color: uiTheme.textMuted }}>
                      Tono de marca
                    </label>
                    <input
                      type="text"
                      value={activeCampaign.tone}
                      onChange={(e) => updateActiveCampaign({ tone: e.target.value })}
                      style={inputStyle}
                      className="w-full rounded-xl border px-3 py-2 text-xs focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium mb-1" style={{ color: uiTheme.textMuted }}>
                      Canal / Web / WhatsApp visible
                    </label>
                    <input
                      type="text"
                      value={activeCampaign.websiteOrContact}
                      onChange={(e) => updateActiveCampaign({ websiteOrContact: e.target.value })}
                      style={inputStyle}
                      className="w-full rounded-xl border px-3 py-2 text-xs focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              <button
                type="button"
                disabled={generatingCampaign}
                onClick={() => void handleGenerateAiCampaign()}
                style={{ backgroundColor: uiTheme.accent }}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl text-xs font-semibold text-white cursor-pointer hover:opacity-90 disabled:opacity-60"
              >
                {generatingCampaign ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Wand2 className="w-4 h-4" />
                )}
                <span>
                  {generatingCampaign
                    ? 'Diseñando campaña completa con IA...'
                    : 'Generar campaña, copy y guion de video con IA'}
                </span>
              </button>

              {aiError && <p className="text-xs font-medium text-red-600">{aiError}</p>}
              {aiSuccessMsg && (
                <p className="text-xs font-medium text-emerald-700 inline-flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{aiSuccessMsg}</span>
                </p>
              )}
            </div>

            {/* Right: Editable Ad Copy + Live Channel Preview */}
            <div
              style={{ backgroundColor: uiTheme.panelBg, borderColor: uiTheme.border }}
              className="lg:col-span-7 rounded-2xl border p-5 sm:p-6 space-y-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-editorial text-xl font-semibold">
                    Guion y Copy Publicitario
                  </h2>
                  <p className="text-[11px]" style={{ color: uiTheme.textMuted }}>
                    Ajusta el mensaje maestro; los cambios se sincronizan con la imagen y el video comercial.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void handleCopyFullCopy()}
                  style={{
                    backgroundColor: uiTheme.softControlBg,
                    color: uiTheme.textPrimary,
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer hover:opacity-85"
                >
                  {copiedCopy ? (
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span>{copiedCopy ? 'Copy copiado' : 'Copiar anuncio completo'}</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="block text-[11px] font-medium mb-1" style={{ color: uiTheme.textMuted }}>
                    Nombre de campaña
                  </label>
                  <input
                    type="text"
                    value={activeCampaign.campaignName}
                    onChange={(e) => updateActiveCampaign({ campaignName: e.target.value })}
                    style={inputStyle}
                    className="w-full rounded-xl border px-3 py-2 text-xs focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium mb-1" style={{ color: uiTheme.textMuted }}>
                    Llamado a la acción (CTA)
                  </label>
                  <input
                    type="text"
                    value={activeCampaign.ctaText}
                    onChange={(e) => updateActiveCampaign({ ctaText: e.target.value })}
                    style={inputStyle}
                    className="w-full rounded-xl border px-3 py-2 text-xs focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-medium mb-1" style={{ color: uiTheme.textMuted }}>
                    Gancho de apertura (3 primeros segundos)
                  </label>
                  <input
                    type="text"
                    value={activeCampaign.hook}
                    onChange={(e) => updateActiveCampaign({ hook: e.target.value })}
                    style={inputStyle}
                    className="w-full rounded-xl border px-3 py-2 text-xs focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-medium mb-1" style={{ color: uiTheme.textMuted }}>
                    Titular principal del anuncio
                  </label>
                  <input
                    type="text"
                    value={activeCampaign.headline}
                    onChange={(e) => updateActiveCampaign({ headline: e.target.value })}
                    style={inputStyle}
                    className="w-full rounded-xl border px-3 py-2 text-xs focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-medium mb-1" style={{ color: uiTheme.textMuted }}>
                    Texto descriptivo de pauta
                  </label>
                  <textarea
                    rows={3}
                    value={activeCampaign.bodyCopy}
                    onChange={(e) => updateActiveCampaign({ bodyCopy: e.target.value })}
                    style={inputStyle}
                    className="w-full rounded-xl border px-3 py-2 text-xs focus:outline-none resize-none"
                  />
                </div>
              </div>

              <div
                style={{ borderColor: uiTheme.border }}
                className="pt-4 border-t flex flex-wrap items-center justify-between gap-3"
              >
                <div className="text-xs font-mono-tabular" style={{ color: uiTheme.textMuted }}>
                  {activeCampaign.hashtags.join(' · ')}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setActiveTab('imagen')}
                    style={{
                      backgroundColor: uiTheme.softControlBg,
                      color: uiTheme.textPrimary,
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold cursor-pointer hover:opacity-85"
                  >
                    <ImageIcon className="w-3.5 h-3.5" style={{ color: uiTheme.accent }} />
                    <span>Diseñar imagen de campaña</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('video')}
                    style={{ backgroundColor: uiTheme.accent }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer hover:opacity-90"
                  >
                    <Film className="w-3.5 h-3.5" />
                    <span>Ir al video publicitario</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 02: ADVERTISING IMAGE COMPOSITOR */}
        {activeTab === 'imagen' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Controls */}
            <div
              style={{ backgroundColor: uiTheme.panelBg, borderColor: uiTheme.border }}
              className="lg:col-span-5 rounded-2xl border p-5 sm:p-6 space-y-4"
            >
              <div className="flex items-center justify-between">
                <h2 className="font-editorial text-xl font-semibold">
                  Creador de Imágenes Publicitarias
                </h2>
                <span className="font-mono-tabular text-[11px]" style={{ color: uiTheme.accent }}>
                  {AD_FORMAT_DIMENSIONS[activeCampaign.aspect].width}×
                  {AD_FORMAT_DIMENSIONS[activeCampaign.aspect].height}
                </span>
              </div>

              {/* Aspect selector */}
              <div className="space-y-1.5">
                <span className="block text-[11px] font-medium" style={{ color: uiTheme.textMuted }}>
                  Formato publicitario
                </span>
                <div className="grid grid-cols-2 gap-2">
                  {(Object.keys(AD_FORMAT_DIMENSIONS) as AdAspectFormat[]).map((fmt) => {
                    const meta = AD_FORMAT_DIMENSIONS[fmt];
                    const selected = activeCampaign.aspect === fmt;
                    return (
                      <button
                        key={fmt}
                        type="button"
                        onClick={() => updateActiveCampaign({ aspect: fmt })}
                        style={{
                          backgroundColor: selected ? uiTheme.accent : uiTheme.cardBg,
                          borderColor: selected ? uiTheme.accent : uiTheme.border,
                          color: selected ? '#FFFFFF' : uiTheme.textPrimary,
                        }}
                        className="rounded-xl border px-3 py-2 text-left text-xs cursor-pointer"
                      >
                        <span className="block font-semibold">{meta.label}</span>
                        <span className="block text-[10px] opacity-80 truncate">
                          {meta.channelHint}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Texts inside ad poster */}
              <div className="space-y-2.5 text-xs">
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-medium mb-1" style={{ color: uiTheme.textMuted }}>
                      Etiqueta de oferta
                    </label>
                    <input
                      type="text"
                      value={activeCampaign.offerBadge}
                      onChange={(e) => updateActiveCampaign({ offerBadge: e.target.value })}
                      placeholder="Ej. -25% HOY"
                      style={inputStyle}
                      className="w-full rounded-xl border px-3 py-2 text-xs focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium mb-1" style={{ color: uiTheme.textMuted }}>
                      Botón CTA
                    </label>
                    <input
                      type="text"
                      value={activeCampaign.ctaText}
                      onChange={(e) => updateActiveCampaign({ ctaText: e.target.value })}
                      style={inputStyle}
                      className="w-full rounded-xl border px-3 py-2 text-xs focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-medium mb-1" style={{ color: uiTheme.textMuted }}>
                    Titular visual en la pieza
                  </label>
                  <input
                    type="text"
                    value={activeCampaign.headline}
                    onChange={(e) => updateActiveCampaign({ headline: e.target.value })}
                    style={inputStyle}
                    className="w-full rounded-xl border px-3 py-2 text-xs focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-medium mb-1" style={{ color: uiTheme.textMuted }}>
                    Subtítulo comercial
                  </label>
                  <input
                    type="text"
                    value={activeCampaign.tagline}
                    onChange={(e) => updateActiveCampaign({ tagline: e.target.value })}
                    style={inputStyle}
                    className="w-full rounded-xl border px-3 py-2 text-xs focus:outline-none"
                  />
                </div>
              </div>

              {/* Brand Palette Presets */}
              <div className="space-y-1.5">
                <span className="block text-[11px] font-medium" style={{ color: uiTheme.textMuted }}>
                  Paleta de marca
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {PALETTE_PRESETS.map((pal) => (
                    <button
                      key={pal.name}
                      type="button"
                      onClick={() =>
                        updateActiveCampaign({
                          bgHex: pal.bg,
                          accentHex: pal.accent,
                          textHex: pal.text,
                        })
                      }
                      style={{
                        backgroundColor: uiTheme.cardBg,
                        borderColor:
                          activeCampaign.accentHex === pal.accent && activeCampaign.bgHex === pal.bg
                            ? uiTheme.accent
                            : uiTheme.border,
                        color: uiTheme.textPrimary,
                      }}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[11px] font-medium cursor-pointer"
                    >
                      <span
                        className="h-3 w-3 rounded-sm"
                        style={{ backgroundColor: pal.accent }}
                      />
                      <span>{pal.name}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* AI Visual Generator + Uploads */}
              <div style={{ borderColor: uiTheme.border }} className="pt-3 border-t space-y-2.5 text-xs">
                <label className="block text-[11px] font-medium" style={{ color: uiTheme.textMuted }}>
                  Fondo visual IA para el anuncio
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={activeCampaign.adImagePrompt}
                    onChange={(e) => updateActiveCampaign({ adImagePrompt: e.target.value })}
                    style={inputStyle}
                    className="flex-1 rounded-xl border px-3 py-2 text-xs focus:outline-none"
                  />
                  <button
                    type="button"
                    disabled={generatingBgImage}
                    onClick={() => void handleGenerateAdBackground()}
                    style={{ backgroundColor: uiTheme.accent }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer hover:opacity-90 disabled:opacity-60 shrink-0"
                  >
                    {generatingBgImage ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Sparkles className="w-3.5 h-3.5" />
                    )}
                    <span>Arte IA</span>
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <label
                    style={{
                      backgroundColor: uiTheme.cardBg,
                      borderColor: uiTheme.border,
                    }}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border text-[11px] font-semibold cursor-pointer hover:opacity-85"
                  >
                    <Upload className="w-3.5 h-3.5" style={{ color: uiTheme.accent }} />
                    <span>Subir foto producto</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) handleUploadAssetFile(f, 'background');
                      }}
                    />
                  </label>
                  <label
                    style={{
                      backgroundColor: uiTheme.cardBg,
                      borderColor: uiTheme.border,
                    }}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border text-[11px] font-semibold cursor-pointer hover:opacity-85"
                  >
                    <Upload className="w-3.5 h-3.5" style={{ color: uiTheme.accent }} />
                    <span>Subir logo marca</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) handleUploadAssetFile(f, 'logo');
                      }}
                    />
                  </label>
                </div>

                <div className="flex items-center justify-between gap-3 pt-1">
                  <span className="text-[11px]" style={{ color: uiTheme.textMuted }}>
                    Contraste de fondo ({activeCampaign.scrimOpacity}%)
                  </span>
                  <input
                    type="range"
                    min={20}
                    max={85}
                    value={activeCampaign.scrimOpacity}
                    onChange={(e) => updateActiveCampaign({ scrimOpacity: Number(e.target.value) })}
                    style={{ accentColor: uiTheme.accent }}
                    className="w-36 cursor-pointer"
                  />
                </div>

                {(activeCampaign.backgroundDataUrl || activeCampaign.logoDataUrl) && (
                  <button
                    type="button"
                    onClick={() =>
                      updateActiveCampaign({ backgroundDataUrl: null, logoDataUrl: null })
                    }
                    className="inline-flex items-center gap-1 text-[11px] hover:underline cursor-pointer"
                    style={{ color: uiTheme.textMuted }}
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Quitar imágenes cargadas</span>
                  </button>
                )}

                {imageGenNotice && (
                  <p className="text-[11px] font-medium" style={{ color: uiTheme.accent }}>
                    {imageGenNotice}
                  </p>
                )}
              </div>
            </div>

            {/* Canvas Preview & Export */}
            <div
              style={{ backgroundColor: uiTheme.panelBg, borderColor: uiTheme.border }}
              className="lg:col-span-7 rounded-2xl border p-5 sm:p-6 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold">
                  Vista previa en alta resolución · {AD_FORMAT_DIMENSIONS[activeCampaign.aspect].label}
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleDownloadAdImage('png')}
                    style={{ backgroundColor: uiTheme.accent }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer hover:opacity-90"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Descargar PNG</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDownloadAdImage('jpeg')}
                    style={{
                      backgroundColor: uiTheme.softControlBg,
                      color: uiTheme.textPrimary,
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold cursor-pointer hover:opacity-85"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>JPG</span>
                  </button>
                  {onUseAdImageInLetter && (
                    <button
                      type="button"
                      onClick={handleSendPosterToLetter}
                      style={{
                        borderColor: uiTheme.border,
                        color: uiTheme.textPrimary,
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-semibold cursor-pointer hover:opacity-85"
                    >
                      <Send className="w-3.5 h-3.5" style={{ color: uiTheme.accent }} />
                      <span>{sentImageToLetter ? 'Enviado al taller' : 'Usar en carta'}</span>
                    </button>
                  )}
                </div>
              </div>

              <div
                style={{ backgroundColor: uiTheme.appBg, borderColor: uiTheme.border }}
                className="rounded-xl border p-4 flex items-center justify-center min-h-[420px]"
              >
                <canvas
                  ref={adCanvasRef}
                  className="max-w-full max-h-[540px] rounded-lg shadow-sm object-contain"
                />
              </div>
            </div>
          </div>
        )}

        {/* TAB 03: COMMERCIAL AD VIDEO STUDIO */}
        {activeTab === 'video' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Scene Editor */}
            <div
              style={{ backgroundColor: uiTheme.panelBg, borderColor: uiTheme.border }}
              className="lg:col-span-5 rounded-2xl border p-5 sm:p-6 space-y-4"
            >
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="font-editorial text-xl font-semibold">
                    Estudio de Videos Publicitarios
                  </h2>
                  <p className="text-[11px]" style={{ color: uiTheme.textMuted }}>
                    Secuencia comercial de {activeCampaign.videoScenes.length} escenas · Duración total{' '}
                    <span className="font-mono-tabular">{totalVideoDurationSec}s</span>
                  </p>
                </div>
                <Layers className="w-4 h-4" style={{ color: uiTheme.accent }} />
              </div>

              <div className="space-y-3 max-h-[520px] overflow-y-auto pr-1 studio-scroll">
                {activeCampaign.videoScenes.map((scene, idx) => (
                  <div
                    key={scene.id}
                    style={{
                      backgroundColor: uiTheme.cardBg,
                      borderColor: uiTheme.border,
                    }}
                    className="rounded-xl border p-3.5 space-y-2.5 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold" style={{ color: uiTheme.accent }}>
                        {scene.label}
                      </span>
                      <div className="flex items-center gap-2">
                        <label className="text-[10px]" style={{ color: uiTheme.textMuted }}>
                          Duración (s)
                        </label>
                        <input
                          type="number"
                          min={2}
                          max={6}
                          value={scene.durationSec}
                          onChange={(e) => {
                            const val = Math.max(2, Math.min(6, Number(e.target.value) || 3));
                            const updated = activeCampaign.videoScenes.map((s, i) =>
                              i === idx ? { ...s, durationSec: val } : s
                            );
                            updateActiveCampaign({ videoScenes: updated });
                          }}
                          style={inputStyle}
                          className="w-14 rounded-lg border px-2 py-1 text-xs font-mono-tabular focus:outline-none"
                        />
                      </div>
                    </div>

                    <input
                      type="text"
                      value={scene.headline}
                      onChange={(e) => {
                        const updated = activeCampaign.videoScenes.map((s, i) =>
                          i === idx ? { ...s, headline: e.target.value } : s
                        );
                        updateActiveCampaign({ videoScenes: updated });
                      }}
                      placeholder="Titular de escena"
                      style={inputStyle}
                      className="w-full rounded-lg border px-2.5 py-1.5 text-xs font-medium focus:outline-none"
                    />
                    <input
                      type="text"
                      value={scene.subline}
                      onChange={(e) => {
                        const updated = activeCampaign.videoScenes.map((s, i) =>
                          i === idx ? { ...s, subline: e.target.value } : s
                        );
                        updateActiveCampaign({ videoScenes: updated });
                      }}
                      placeholder="Mensaje secundario"
                      style={inputStyle}
                      className="w-full rounded-lg border px-2.5 py-1.5 text-xs focus:outline-none"
                    />

                    <div className="flex items-center gap-3 text-[11px]" style={{ color: uiTheme.textMuted }}>
                      <label className="inline-flex items-center gap-1.5 cursor-pointer">
                        <span>Fondo</span>
                        <input
                          type="color"
                          value={scene.bgHex}
                          onChange={(e) => {
                            const updated = activeCampaign.videoScenes.map((s, i) =>
                              i === idx ? { ...s, bgHex: e.target.value } : s
                            );
                            updateActiveCampaign({ videoScenes: updated });
                          }}
                          className="h-5 w-6 bg-transparent border-0 cursor-pointer"
                        />
                      </label>
                      <label className="inline-flex items-center gap-1.5 cursor-pointer">
                        <span>Acento</span>
                        <input
                          type="color"
                          value={scene.accentHex}
                          onChange={(e) => {
                            const updated = activeCampaign.videoScenes.map((s, i) =>
                              i === idx ? { ...s, accentHex: e.target.value } : s
                            );
                            updateActiveCampaign({ videoScenes: updated });
                          }}
                          className="h-5 w-6 bg-transparent border-0 cursor-pointer"
                        />
                      </label>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Video Spot Preview & WebM Render */}
            <div
              style={{ backgroundColor: uiTheme.panelBg, borderColor: uiTheme.border }}
              className="lg:col-span-7 rounded-2xl border p-5 sm:p-6 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIsPlayingSpot((prev) => !prev)}
                    style={{
                      backgroundColor: uiTheme.softControlBg,
                      color: uiTheme.textPrimary,
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer"
                  >
                    {isPlayingSpot ? (
                      <>
                        <Pause className="w-3.5 h-3.5" />
                        <span>Pausar vista previa</span>
                      </>
                    ) : (
                      <>
                        <Play className="w-3.5 h-3.5" />
                        <span>Reproducir spot</span>
                      </>
                    )}
                  </button>

                  <span className="font-mono-tabular text-xs" style={{ color: uiTheme.textMuted }}>
                    {spotElapsedSec.toFixed(1)}s / {totalVideoDurationSec.toFixed(1)}s
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      updateActiveCampaign({
                        aspect: activeCampaign.aspect === '9:16' ? '16:9' : '9:16',
                      })
                    }
                    style={{ borderColor: uiTheme.border, color: uiTheme.textPrimary }}
                    className="px-3 py-2 rounded-xl border text-xs font-medium cursor-pointer"
                  >
                    {activeCampaign.aspect === '9:16' ? 'Formato 9:16 Reels' : 'Formato 16:9 Spot'}
                  </button>

                  <button
                    type="button"
                    disabled={recordingSpot}
                    onClick={() => void handleRenderCommercialWebM()}
                    style={{ backgroundColor: uiTheme.accent }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer hover:opacity-90 disabled:opacity-60"
                  >
                    {recordingSpot ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Film className="w-3.5 h-3.5" />
                    )}
                    <span>{recordingSpot ? 'Renderizando WebM...' : 'Exportar Video WebM'}</span>
                  </button>
                </div>
              </div>

              <div
                style={{ backgroundColor: uiTheme.appBg, borderColor: uiTheme.border }}
                className="rounded-xl border p-4 flex items-center justify-center min-h-[380px]"
              >
                <canvas
                  ref={videoCanvasRef}
                  className="max-w-full max-h-[500px] rounded-lg shadow-sm object-contain"
                />
              </div>

              {(videoNotice || exportedVideoUrl) && (
                <div
                  style={{ backgroundColor: uiTheme.cardBg, borderColor: uiTheme.border }}
                  className="rounded-xl border p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs"
                >
                  <span style={{ color: uiTheme.textPrimary }}>
                    {videoNotice || 'Spot comercial listo.'}
                  </span>
                  {exportedVideoUrl && (
                    <div className="flex flex-wrap items-center gap-2">
                      <a
                        href={exportedVideoUrl}
                        download={exportedVideoFile?.name || 'spot-publicitario.webm'}
                        style={{ backgroundColor: uiTheme.accent }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-white font-semibold hover:opacity-90"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Descargar WebM</span>
                      </a>
                      {onUseAdVideoInLetter && exportedVideoFile && (
                        <button
                          type="button"
                          onClick={() => void onUseAdVideoInLetter(exportedVideoFile)}
                          style={{
                            borderColor: uiTheme.border,
                            color: uiTheme.textPrimary,
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border font-semibold cursor-pointer hover:opacity-85"
                        >
                          <Send className="w-3.5 h-3.5" style={{ color: uiTheme.accent }} />
                          <span>Adjuntar a carta</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 04: ENTERPRISE SUBSCRIPTION ($50.000 / mes) */}
        {activeTab === 'suscripcion' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Plan Spec & Comparison Matrix */}
            <div
              style={{ backgroundColor: uiTheme.panelBg, borderColor: uiTheme.border }}
              className="lg:col-span-7 rounded-2xl border p-6 space-y-6"
            >
              <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b" style={{ borderColor: uiTheme.border }}>
                <div className="space-y-1">
                  <p className="text-[11px] font-semibold uppercase tracking-widest" style={{ color: uiTheme.accent }}>
                    {ENTERPRISE_PLAN_DEFINITION.audienceLabel}
                  </p>
                  <h2 className="font-editorial text-2xl sm:text-3xl font-semibold">
                    {ENTERPRISE_PLAN_DEFINITION.name}
                  </h2>
                  <p className="text-xs leading-relaxed" style={{ color: uiTheme.textMuted }}>
                    {ENTERPRISE_PLAN_DEFINITION.tagline}
                  </p>
                </div>
                <div className="text-left sm:text-right">
                  <p className="font-mono-tabular text-2xl font-bold" style={{ color: uiTheme.accent }}>
                    {ENTERPRISE_PLAN_DEFINITION.priceLabel}
                  </p>
                  <p className="text-[11px]" style={{ color: uiTheme.textMuted }}>
                    {ENTERPRISE_PLAN_DEFINITION.statusLabel}
                  </p>
                </div>
              </div>

              <div className="space-y-2.5 text-xs">
                {ENTERPRISE_PLAN_DEFINITION.deliverables.map((item) => (
                  <div key={item} className="flex items-start gap-2.5">
                    <Check className="w-4 h-4 mt-0.5 shrink-0" style={{ color: uiTheme.accent }} />
                    <span className="leading-relaxed">{item}</span>
                  </div>
                ))}
              </div>

              {/* Clean Comparison Table */}
              <div className="space-y-2">
                <p className="text-xs font-semibold">Comparativa frente a planes personales</p>
                <div
                  style={{ borderColor: uiTheme.border }}
                  className="rounded-xl border overflow-hidden text-xs"
                >
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr style={{ backgroundColor: uiTheme.cardBg, borderColor: uiTheme.border }} className="border-b">
                        <th className="px-3.5 py-2.5 font-semibold">Capacidad</th>
                        <th className="px-3.5 py-2.5 font-semibold" style={{ color: uiTheme.textMuted }}>
                          Planes Personales
                        </th>
                        <th className="px-3.5 py-2.5 font-semibold" style={{ color: uiTheme.accent }}>
                          Plan Empresas
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {ENTERPRISE_PLAN_DEFINITION.comparisonRows.map((row) => (
                        <tr key={row.capability} style={{ borderColor: uiTheme.border }} className="border-t">
                          <td className="px-3.5 py-2.5 font-medium">{row.capability}</td>
                          <td className="px-3.5 py-2.5" style={{ color: uiTheme.textMuted }}>
                            {row.personal}
                          </td>
                          <td className="px-3.5 py-2.5 font-medium">{row.empresas}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 text-xs">
                <button
                  type="button"
                  onClick={onOpenPlans}
                  style={{ backgroundColor: '#DA0081', color: '#FFFFFF' }}
                  className="px-4 py-2 rounded-xl font-semibold hover:opacity-90 cursor-pointer"
                >
                  Pagar $50.000 / mes con Nequi o ver planes
                </button>
                <a
                  href={OFFICIAL_DISCORD_INVITE_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-medium text-indigo-600 hover:underline"
                >
                  <span>Canal Discord ({OFFICIAL_DISCORD_LABEL})</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </div>

            {/* Enterprise Waitlist / Quote Inquiry Form */}
            <form
              onSubmit={(e) => void handleSubmitEnterpriseSubscription(e)}
              style={{ backgroundColor: uiTheme.panelBg, borderColor: uiTheme.border }}
              className="lg:col-span-5 rounded-2xl border p-6 space-y-4"
            >
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-widest" style={{ color: uiTheme.accent }}>
                  Activación comercial · $50.000 COP / mes
                </p>
                <h3 className="font-editorial text-xl font-semibold mt-0.5">
                  Solicitar Plan Empresas
                </h3>
                <p className="text-xs mt-1 leading-relaxed" style={{ color: uiTheme.textMuted }}>
                  El Plan Empresas tiene tarifa oficial de $50.000 COP al mes. Puedes pagar directo
                  por Nequi en Planes o registrar tu empresa aquí para activación guiada.
                </p>
              </div>

              <div className="space-y-3 text-xs">
                <div>
                  <label className="block text-[11px] font-medium mb-1" style={{ color: uiTheme.textMuted }}>
                    Nombre de la empresa o negocio
                  </label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={100}
                    value={subCompanyName}
                    onChange={(e) => setSubCompanyName(e.target.value)}
                    placeholder="Ej. Agencia Horizonte S.A.S."
                    style={inputStyle}
                    className="w-full rounded-xl border px-3 py-2 text-xs focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-medium mb-1" style={{ color: uiTheme.textMuted }}>
                      Correo corporativo
                    </label>
                    <input
                      type="email"
                      required
                      value={subEmail}
                      onChange={(e) => setSubEmail(e.target.value)}
                      placeholder="contacto@empresa.com"
                      style={inputStyle}
                      className="w-full rounded-xl border px-3 py-2 text-xs focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium mb-1" style={{ color: uiTheme.textMuted }}>
                      WhatsApp / Teléfono (opcional)
                    </label>
                    <input
                      type="tel"
                      value={subPhone}
                      onChange={(e) => setSubPhone(e.target.value)}
                      placeholder="300 000 0000"
                      style={inputStyle}
                      className="w-full rounded-xl border px-3 py-2 text-xs focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-medium mb-1" style={{ color: uiTheme.textMuted }}>
                      Sector
                    </label>
                    <input
                      type="text"
                      value={subSector}
                      onChange={(e) => setSubSector(e.target.value)}
                      style={inputStyle}
                      className="w-full rounded-xl border px-3 py-2 text-xs focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium mb-1" style={{ color: uiTheme.textMuted }}>
                      Tamaño del equipo
                    </label>
                    <select
                      value={subTeamSize}
                      onChange={(e) => setSubTeamSize(e.target.value)}
                      style={inputStyle}
                      className="w-full rounded-xl border px-3 py-2 text-xs focus:outline-none"
                    >
                      <option value="1 persona (emprendedor)">1 persona (emprendedor)</option>
                      <option value="2 a 10 personas">2 a 10 personas</option>
                      <option value="11 a 50 personas">11 a 50 personas</option>
                      <option value="Agencia / Más de 50">Agencia / Más de 50</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-medium mb-1" style={{ color: uiTheme.textMuted }}>
                    Necesidad principal
                  </label>
                  <input
                    type="text"
                    value={subGoal}
                    onChange={(e) => setSubGoal(e.target.value)}
                    style={inputStyle}
                    className="w-full rounded-xl border px-3 py-2 text-xs focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-medium mb-1" style={{ color: uiTheme.textMuted }}>
                    Notas adicionales (opcional)
                  </label>
                  <textarea
                    rows={2}
                    value={subNotes}
                    onChange={(e) => setSubNotes(e.target.value)}
                    placeholder="Cuéntanos qué volumen de videos o anuncios necesitas al mes."
                    style={inputStyle}
                    className="w-full rounded-xl border px-3 py-2 text-xs focus:outline-none resize-none"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={submittingInquiry}
                style={{ backgroundColor: uiTheme.accent }}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl text-xs font-semibold text-white cursor-pointer hover:opacity-90 disabled:opacity-60"
              >
                {submittingInquiry ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Building2 className="w-4 h-4" />
                )}
                <span>
                  {submittingInquiry
                    ? 'Enviando solicitud...'
                    : 'Registrar empresa · Plan $50.000 / mes'}
                </span>
              </button>

              {inquiryError && <p className="text-xs font-medium text-red-600">{inquiryError}</p>}
              {inquiryFeedback && (
                <p className="text-xs font-medium text-emerald-700 inline-flex items-start gap-1.5">
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{inquiryFeedback}</span>
                </p>
              )}
            </form>
          </div>
        )}
      </div>
    </div>
  );
};
