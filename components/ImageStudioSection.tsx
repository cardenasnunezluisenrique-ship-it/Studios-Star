import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Brush,
  Camera,
  Check,
  Clock,
  Columns2,
  Crop,
  Crown,
  Download,
  Eraser,
  FlipHorizontal2,
  FlipVertical2,
  Frame,
  ImagePlus,
  Loader2,
  Lock,
  Move,
  RotateCcw,
  RotateCw,
  Send,
  SlidersHorizontal,
  Sparkles,
  Type,
  Undo2,
  Wand2,
} from 'lucide-react';
import { PlanId, STUDIO_PLANS, hasPlanAccess } from '../data/plans';
import { resolveStudioTheme } from '../data/presets';
import { auth } from '../firebase';
import { CustomStudioColors, StudioThemeId } from '../types/letter';

type StudioTab = 'crear_ia' | 'filtros' | 'ajustes' | 'recorte' | 'texto_pincel' | 'marcos';
type AiImageAspect = '1:1' | '4:3' | '3:4' | '16:9';
const AI_IMAGE_COOLDOWN_KEY = 'epistolario_ai_image_cooldown_until_v1';

const AI_IMAGE_STYLES = [
  'Acuarela editorial',
  'Óleo clásico',
  'Grabado vintage',
  'Minimalista geométrico',
  'Nocturno luminoso',
] as const;

const AI_PROMPT_IDEAS = [
  'Atardecer cálido frente al mar con velero lejano',
  'Jardín secreto de rosas bajo luz de luna',
  'Mesa de café parisina con carta sellada y flores',
  'Cielo estrellado sobre montañas tranquilas',
  'Farol antiguo iluminando un callejón lluvioso',
] as const;

interface GeneratedAiImageItem {
  id: string;
  title: string;
  prompt: string;
  dataUrl: string;
  aspect: AiImageAspect;
}

function rasterizeSvgToPngDataUrl(
  svgMarkup: string,
  width: number,
  height: number
): Promise<string> {
  return new Promise((resolve, reject) => {
    const svgBlob = new Blob([svgMarkup], { type: 'image/svg+xml;charset=utf-8' });
    const blobUrl = URL.createObjectURL(svgBlob);
    const img = new Image();
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          URL.revokeObjectURL(blobUrl);
          reject(new Error('No se pudo inicializar el lienzo de imagen.'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const pngDataUrl = canvas.toDataURL('image/png');
        URL.revokeObjectURL(blobUrl);
        resolve(pngDataUrl);
      } catch {
        URL.revokeObjectURL(blobUrl);
        reject(new Error('Error al convertir la ilustración a PNG.'));
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(blobUrl);
      reject(new Error('No se pudo renderizar la ilustración generada.'));
    };
    img.src = blobUrl;
  });
}
type CropAspect = 'original' | '1:1' | '4:3' | '3:4' | '16:9' | '9:16';
type FrameStyle = 'none' | 'gallery' | 'polaroid' | 'film' | 'gold' | 'studios_star';
type TextFontChoice = 'editorial' | 'sans' | 'script' | 'mono';
type TextPosition = 'top' | 'center' | 'bottom';
type PointerMode = 'pan' | 'brush';

interface BrushStroke {
  points: Array<{ x: number; y: number }>;
  color: string;
  size: number;
  opacity: number;
}

interface ImageStudioState {
  presetId: string;
  brightness: number; // 50..160
  contrast: number; // 50..160
  saturation: number; // 0..200
  warmth: number; // -40..60
  hue: number; // -180..180
  blur: number; // 0..8
  vignette: number; // 0..85
  fade: number; // 0..45
  grain: number; // 0..40
  aspect: CropAspect;
  zoom: number; // 100..240
  panX: number; // -50..50
  panY: number; // -50..50
  straighten: number; // -45..45
  rotate90: number; // 0, 90, 180, 270
  flipH: boolean;
  flipV: boolean;
  frame: FrameStyle;
  overlayText: string;
  overlaySubtext: string;
  textFont: TextFontChoice;
  textSize: number; // 18..64
  textColor: string;
  textBackdrop: boolean;
  textPosition: TextPosition;
}

const DEFAULT_STUDIO_STATE: ImageStudioState = {
  presetId: 'original',
  brightness: 100,
  contrast: 100,
  saturation: 100,
  warmth: 0,
  hue: 0,
  blur: 0,
  vignette: 0,
  fade: 0,
  grain: 0,
  aspect: 'original',
  zoom: 100,
  panX: 0,
  panY: 0,
  straighten: 0,
  rotate90: 0,
  flipH: false,
  flipV: false,
  frame: 'none',
  overlayText: '',
  overlaySubtext: '',
  textFont: 'editorial',
  textSize: 34,
  textColor: '#FFFFFF',
  textBackdrop: true,
  textPosition: 'bottom',
};

interface FilterPresetDef {
  id: string;
  name: string;
  patch: Partial<ImageStudioState>;
}

const STUDIO_FILTER_PRESETS: FilterPresetDef[] = [
  {
    id: 'original',
    name: 'Original',
    patch: {
      brightness: 100,
      contrast: 100,
      saturation: 100,
      warmth: 0,
      hue: 0,
      fade: 0,
      vignette: 0,
      grain: 0,
    },
  },
  {
    id: 'cine_35',
    name: 'Cine 35mm',
    patch: {
      brightness: 98,
      contrast: 114,
      saturation: 92,
      warmth: 12,
      fade: 14,
      vignette: 28,
      grain: 14,
    },
  },
  {
    id: 'editorial_bw',
    name: 'Blanco y Negro',
    patch: {
      brightness: 102,
      contrast: 124,
      saturation: 0,
      warmth: 0,
      fade: 8,
      vignette: 22,
      grain: 12,
    },
  },
  {
    id: 'polaroid_warm',
    name: 'Polaroid Cálida',
    patch: {
      brightness: 106,
      contrast: 96,
      saturation: 112,
      warmth: 24,
      fade: 18,
      vignette: 16,
      grain: 8,
    },
  },
  {
    id: 'nocturno',
    name: 'Nocturno Frío',
    patch: {
      brightness: 92,
      contrast: 116,
      saturation: 88,
      warmth: -24,
      hue: -8,
      fade: 6,
      vignette: 35,
      grain: 6,
    },
  },
  {
    id: 'dorado',
    name: 'Hora Dorada',
    patch: {
      brightness: 105,
      contrast: 108,
      saturation: 122,
      warmth: 34,
      fade: 6,
      vignette: 14,
      grain: 0,
    },
  },
  {
    id: 'pastel',
    name: 'Pastel Suave',
    patch: {
      brightness: 110,
      contrast: 86,
      saturation: 84,
      warmth: 10,
      fade: 26,
      vignette: 0,
      grain: 0,
    },
  },
  {
    id: 'sepia_classic',
    name: 'Archivo Sepia',
    patch: {
      brightness: 100,
      contrast: 108,
      saturation: 35,
      warmth: 44,
      fade: 12,
      vignette: 26,
      grain: 16,
    },
  },
  {
    id: 'vivido',
    name: 'Color Vívido',
    patch: {
      brightness: 104,
      contrast: 114,
      saturation: 148,
      warmth: 6,
      fade: 0,
      vignette: 10,
      grain: 0,
    },
  },
  {
    id: 'dramatico',
    name: 'Alto Contraste',
    patch: {
      brightness: 96,
      contrast: 142,
      saturation: 108,
      warmth: -6,
      fade: 0,
      vignette: 42,
      grain: 8,
    },
  },
];

const ASPECT_OPTIONS: { id: CropAspect; label: string; ratio: number | null }[] = [
  { id: 'original', label: 'Original', ratio: null },
  { id: '1:1', label: '1:1', ratio: 1 },
  { id: '4:3', label: '4:3', ratio: 4 / 3 },
  { id: '3:4', label: '3:4', ratio: 3 / 4 },
  { id: '16:9', label: '16:9', ratio: 16 / 9 },
  { id: '9:16', label: '9:16', ratio: 9 / 16 },
];

const FRAME_OPTIONS: { id: FrameStyle; label: string }[] = [
  { id: 'none', label: 'Sin marco' },
  { id: 'gallery', label: 'Galería' },
  { id: 'polaroid', label: 'Polaroid' },
  { id: 'film', label: 'Película 35mm' },
  { id: 'gold', label: 'Doble Dorado' },
  { id: 'studios_star', label: 'Sello Studios Star' },
];

const BRUSH_COLORS = ['#FFFFFF', '#171614', '#8C1D2F', '#D97706', '#2563EB', '#16A34A', '#EC4899'];

function resolveFontCss(choice: TextFontChoice): string {
  if (choice === 'editorial') return '"Cormorant Garamond", Georgia, serif';
  if (choice === 'script') return '"Dancing Script", cursive';
  if (choice === 'mono') return '"JetBrains Mono", monospace';
  return '"Plus Jakarta Sans", sans-serif';
}

interface ImageStudioSectionProps {
  studioThemeId: StudioThemeId;
  customColors: CustomStudioColors;
  currentLetterImage?: string;
  planId?: PlanId;
  isAdmin?: boolean;
  onOpenPlans?: () => void;
  onUsePhotoInLetter: (dataUrl: string, goToPhotoEditor?: boolean) => void;
  onOpenCamera: () => void;
}

export const ImageStudioSection: React.FC<ImageStudioSectionProps> = ({
  studioThemeId,
  customColors,
  currentLetterImage,
  planId = 'basico',
  isAdmin = false,
  onOpenPlans,
  onUsePhotoInLetter,
  onOpenCamera,
}) => {
  const uiTheme = resolveStudioTheme(studioThemeId, customColors);
  const effectivePlanId: PlanId = isAdmin ? 'elite' : planId;
  const activePlan = STUDIO_PLANS[effectivePlanId];
  const hasProAccess = hasPlanAccess(planId, 'pro', isAdmin);
  const hasEliteAccess = hasPlanAccess(planId, 'elite', isAdmin);
  const defaultCooldownTotal =
    isAdmin || effectivePlanId === 'elite' || effectivePlanId === 'empresas' || effectivePlanId === 'animacion_ia'
      ? 0
      : hasProAccess
      ? 15
      : 60;

  const [sourceUrl, setSourceUrl] = useState<string | null>(
    () => currentLetterImage || '/assets/aistudio/teamhuman-profile__2__3306441f.jpg'
  );
  const [loadedImage, setLoadedImage] = useState<HTMLImageElement | null>(null);
  const [state, setState] = useState<ImageStudioState>(DEFAULT_STUDIO_STATE);
  const [strokes, setStrokes] = useState<BrushStroke[]>([]);
  const [activeTab, setActiveTab] = useState<StudioTab>('filtros');
  const [pointerMode, setPointerMode] = useState<PointerMode>('pan');
  const [brushColor, setBrushColor] = useState<string>('#FFFFFF');
  const [brushSize, setBrushSize] = useState<number>(8);
  const [brushOpacity, setBrushOpacity] = useState<number>(95);
  const [compareOriginal, setCompareOriginal] = useState<boolean>(false);
  const [isDraggingCanvas, setIsDraggingCanvas] = useState<boolean>(false);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [exporting, setExporting] = useState<boolean>(false);

  // AI Image Creator state (tier-based cooldown: Básico 60s, Pro 15s, Elite instantáneo)
  const [aiPrompt, setAiPrompt] = useState<string>('');
  const [aiStyle, setAiStyle] = useState<string>(AI_IMAGE_STYLES[0]);
  const [aiAspect, setAiAspect] = useState<AiImageAspect>('1:1');
  const [aiGenerating, setAiGenerating] = useState<boolean>(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiHistory, setAiHistory] = useState<GeneratedAiImageItem[]>([]);
  const [cooldownTotalSec, setCooldownTotalSec] = useState<number>(defaultCooldownTotal);
  const [cooldownUntilMs, setCooldownUntilMs] = useState<number>(() => {
    if (defaultCooldownTotal <= 0) return 0;
    try {
      const raw = Number(localStorage.getItem(AI_IMAGE_COOLDOWN_KEY) || '0');
      return Number.isFinite(raw) && raw > Date.now() ? raw : 0;
    } catch {
      return 0;
    }
  });
  const [cooldownRemainingSec, setCooldownRemainingSec] = useState<number>(() => {
    if (defaultCooldownTotal <= 0) return 0;
    try {
      const raw = Number(localStorage.getItem(AI_IMAGE_COOLDOWN_KEY) || '0');
      return Number.isFinite(raw) && raw > Date.now() ? Math.ceil((raw - Date.now()) / 1000) : 0;
    } catch {
      return 0;
    }
  });

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const activeStrokeRef = useRef<BrushStroke | null>(null);
  const panStartRef = useRef<{ x: number; y: number; panX: number; panY: number } | null>(null);

  const applyCooldownSeconds = useCallback((seconds: number) => {
    if (seconds <= 0) {
      setCooldownUntilMs(0);
      setCooldownRemainingSec(0);
      try {
        localStorage.removeItem(AI_IMAGE_COOLDOWN_KEY);
      } catch {
        // Ignore
      }
      return;
    }
    const target = Date.now() + seconds * 1000;
    setCooldownUntilMs(target);
    setCooldownRemainingSec(seconds);
    try {
      localStorage.setItem(AI_IMAGE_COOLDOWN_KEY, String(target));
    } catch {
      // Ignore
    }
  }, []);

  useEffect(() => {
    setCooldownTotalSec(defaultCooldownTotal);
    if (defaultCooldownTotal <= 0) {
      applyCooldownSeconds(0);
    }
  }, [defaultCooldownTotal, applyCooldownSeconds]);

  useEffect(() => {
    if (!cooldownUntilMs) {
      setCooldownRemainingSec(0);
      return;
    }
    const tick = () => {
      const diff = Math.ceil((cooldownUntilMs - Date.now()) / 1000);
      if (diff <= 0) {
        applyCooldownSeconds(0);
      } else {
        setCooldownRemainingSec(diff);
      }
    };
    tick();
    const timer = window.setInterval(tick, 500);
    return () => window.clearInterval(timer);
  }, [cooldownUntilMs, applyCooldownSeconds]);

  useEffect(() => {
    let cancelled = false;
    const syncServerCooldown = async () => {
      try {
        const token = await auth.currentUser?.getIdToken();
        if (!token) return;
        const resp = await fetch(`/api/ai/image-cooldown?planId=${encodeURIComponent(effectivePlanId)}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!resp.ok) return;
        const data = (await resp.json()) as {
          remainingSeconds?: number;
          cooldownTotalSeconds?: number;
        };
        if (!cancelled) {
          if (typeof data.cooldownTotalSeconds === 'number') {
            setCooldownTotalSec(data.cooldownTotalSeconds);
          }
          if (typeof data.remainingSeconds === 'number') {
            applyCooldownSeconds(data.remainingSeconds);
          }
        }
      } catch {
        // Ignore silent sync error
      }
    };
    void syncServerCooldown();
    return () => {
      cancelled = true;
    };
  }, [applyCooldownSeconds, effectivePlanId]);

  useEffect(() => {
    if (!sourceUrl) {
      setLoadedImage(null);
      return;
    }
    let cancelled = false;
    const img = new Image();
    if (!sourceUrl.startsWith('data:') && !sourceUrl.startsWith('blob:')) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => {
      if (!cancelled) {
        setLoadedImage(img);
      }
    };
    img.onerror = () => {
      if (!cancelled) {
        setLoadedImage(null);
      }
    };
    img.src = sourceUrl;
    return () => {
      cancelled = true;
    };
  }, [sourceUrl]);

  const showNotice = (msg: string) => {
    setStatusNotice(msg);
    window.setTimeout(() => {
      setStatusNotice((curr) => (curr === msg ? null : curr));
    }, 2600);
  };

  const renderToCanvas = useCallback(
    (
      canvas: HTMLCanvasElement,
      img: HTMLImageElement,
      renderState: ImageStudioState,
      renderStrokes: BrushStroke[],
      maxDimension: number,
      previewOriginalOnly = false
    ) => {
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const aspectDef = ASPECT_OPTIONS.find((a) => a.id === renderState.aspect);
      const naturalRatio =
        img.naturalWidth > 0 && img.naturalHeight > 0
          ? img.naturalWidth / img.naturalHeight
          : 4 / 3;
      const isRotatedOdd = renderState.rotate90 % 180 !== 0;
      const orientedRatio = isRotatedOdd ? 1 / naturalRatio : naturalRatio;
      const targetRatio = previewOriginalOnly
        ? naturalRatio
        : aspectDef?.ratio ?? orientedRatio;

      let innerW = maxDimension;
      let innerH = Math.round(maxDimension / targetRatio);
      if (innerH > maxDimension) {
        innerH = maxDimension;
        innerW = Math.round(maxDimension * targetRatio);
      }

      const frame = previewOriginalOnly ? 'none' : renderState.frame;
      const padTop =
        frame === 'gallery'
          ? Math.round(innerW * 0.05)
          : frame === 'polaroid'
          ? Math.round(innerW * 0.05)
          : frame === 'film'
          ? Math.round(innerW * 0.08)
          : frame === 'gold' || frame === 'studios_star'
          ? Math.round(innerW * 0.055)
          : 0;
      const padSide = padTop;
      const padBottom =
        frame === 'polaroid'
          ? Math.round(innerW * 0.19)
          : frame === 'studios_star'
          ? Math.round(innerW * 0.13)
          : padTop;

      const totalW = innerW + padSide * 2;
      const totalH = innerH + padTop + padBottom;
      canvas.width = totalW;
      canvas.height = totalH;

      // Frame backdrop
      if (frame === 'film') {
        ctx.fillStyle = '#141413';
        ctx.fillRect(0, 0, totalW, totalH);
      } else if (frame === 'studios_star') {
        ctx.fillStyle = '#F6F0E4';
        ctx.fillRect(0, 0, totalW, totalH);
      } else if (frame !== 'none') {
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, totalW, totalH);
      } else {
        ctx.clearRect(0, 0, totalW, totalH);
      }

      // Inner photo clip
      ctx.save();
      ctx.beginPath();
      ctx.rect(padSide, padTop, innerW, innerH);
      ctx.clip();

      ctx.fillStyle = '#1A1917';
      ctx.fillRect(padSide, padTop, innerW, innerH);

      if (previewOriginalOnly) {
        ctx.drawImage(img, padSide, padTop, innerW, innerH);
        ctx.restore();
        return;
      }

      // Filter string
      const cssFilters = [
        `brightness(${renderState.brightness}%)`,
        `contrast(${renderState.contrast}%)`,
        `saturate(${renderState.saturation}%)`,
        renderState.warmth > 0 ? `sepia(${Math.round(renderState.warmth * 0.9)}%)` : '',
        renderState.hue !== 0 ? `hue-rotate(${renderState.hue}deg)` : '',
        renderState.blur > 0 ? `blur(${(renderState.blur * (innerW / 800)).toFixed(2)}px)` : '',
      ]
        .filter(Boolean)
        .join(' ');

      ctx.save();
      ctx.filter = cssFilters || 'none';

      const centerX = padSide + innerW / 2 + (renderState.panX / 100) * innerW;
      const centerY = padTop + innerH / 2 + (renderState.panY / 100) * innerH;
      ctx.translate(centerX, centerY);

      const totalRadians = ((renderState.rotate90 + renderState.straighten) * Math.PI) / 180;
      ctx.rotate(totalRadians);
      ctx.scale(
        (renderState.flipH ? -1 : 1) * (renderState.zoom / 100),
        (renderState.flipV ? -1 : 1) * (renderState.zoom / 100)
      );

      // Cover sizing inside innerW x innerH
      const baseScale = Math.max(
        innerW / (isRotatedOdd ? img.naturalHeight : img.naturalWidth),
        innerH / (isRotatedOdd ? img.naturalWidth : img.naturalHeight)
      );
      const drawW = img.naturalWidth * baseScale;
      const drawH = img.naturalHeight * baseScale;
      ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
      ctx.restore();

      // Cool warmth tint if negative warmth
      if (renderState.warmth < 0) {
        ctx.fillStyle = `rgba(56, 132, 255, ${Math.min(0.28, Math.abs(renderState.warmth) / 160)})`;
        ctx.fillRect(padSide, padTop, innerW, innerH);
      }

      // Matte fade
      if (renderState.fade > 0) {
        ctx.fillStyle = `rgba(244, 240, 232, ${(renderState.fade / 100) * 0.55})`;
        ctx.fillRect(padSide, padTop, innerW, innerH);
      }

      // Film grain
      if (renderState.grain > 0) {
        const dotsCount = Math.round((renderState.grain / 40) * 2600);
        for (let i = 0; i < dotsCount; i++) {
          const gx = padSide + ((i * 7919) % 997) / 997 * innerW;
          const gy = padTop + ((i * 104729) % 991) / 991 * innerH;
          ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)';
          ctx.fillRect(gx, gy, 1.5, 1.5);
        }
      }

      // Vignette
      if (renderState.vignette > 0) {
        const grad = ctx.createRadialGradient(
          padSide + innerW / 2,
          padTop + innerH / 2,
          Math.min(innerW, innerH) * 0.25,
          padSide + innerW / 2,
          padTop + innerH / 2,
          Math.max(innerW, innerH) * 0.72
        );
        grad.addColorStop(0, 'rgba(0,0,0,0)');
        grad.addColorStop(1, `rgba(0,0,0,${Math.min(0.85, renderState.vignette / 100)})`);
        ctx.fillStyle = grad;
        ctx.fillRect(padSide, padTop, innerW, innerH);
      }

      // Brush strokes (normalized 0..1 inside inner photo frame)
      for (const stroke of renderStrokes) {
        if (stroke.points.length === 0) continue;
        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.strokeStyle = stroke.color;
        ctx.globalAlpha = Math.max(0.1, Math.min(1, stroke.opacity / 100));
        ctx.lineWidth = Math.max(1.5, (stroke.size * innerW) / 700);
        ctx.beginPath();
        const first = stroke.points[0];
        ctx.moveTo(padSide + first.x * innerW, padTop + first.y * innerH);
        for (let i = 1; i < stroke.points.length; i++) {
          const pt = stroke.points[i];
          ctx.lineTo(padSide + pt.x * innerW, padTop + pt.y * innerH);
        }
        if (stroke.points.length === 1) {
          ctx.lineTo(padSide + first.x * innerW + 0.1, padTop + first.y * innerH + 0.1);
        }
        ctx.stroke();
        ctx.restore();
      }

      // Text overlay inside image
      const mainTxt = renderState.overlayText.trim();
      const subTxt = renderState.overlaySubtext.trim();
      if (mainTxt || subTxt) {
        const fontScale = innerW / 760;
        const mainPx = Math.max(14, Math.round(renderState.textSize * fontScale));
        const subPx = Math.max(11, Math.round(mainPx * 0.56));
        const fontFamily = resolveFontCss(renderState.textFont);

        const yAnchor =
          renderState.textPosition === 'top'
            ? padTop + Math.round(innerH * 0.12)
            : renderState.textPosition === 'center'
            ? padTop + Math.round(innerH * 0.5)
            : padTop + Math.round(innerH * 0.87);

        if (renderState.textBackdrop) {
          const bandH = mainPx + (subTxt ? subPx + 18 : 0) + 26;
          ctx.fillStyle = 'rgba(15, 14, 13, 0.52)';
          ctx.fillRect(padSide, yAnchor - bandH / 2, innerW, bandH);
        }

        ctx.save();
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.shadowColor = 'rgba(0,0,0,0.48)';
        ctx.shadowBlur = 8;
        ctx.fillStyle = renderState.textColor;

        if (mainTxt) {
          ctx.font = `600 ${mainPx}px ${fontFamily}`;
          ctx.fillText(
            mainTxt,
            padSide + innerW / 2,
            subTxt ? yAnchor - subPx * 0.55 : yAnchor,
            innerW - 36
          );
        }
        if (subTxt) {
          ctx.font = `400 ${subPx}px "Plus Jakarta Sans", sans-serif`;
          ctx.globalAlpha = 0.9;
          ctx.fillText(
            subTxt,
            padSide + innerW / 2,
            mainTxt ? yAnchor + mainPx * 0.65 : yAnchor,
            innerW - 36
          );
        }
        ctx.restore();
      }

      ctx.restore(); // End inner clip

      // Decorative frame details
      if (frame === 'film') {
        ctx.fillStyle = '#F3F1EC';
        const holeW = Math.max(8, Math.round(innerW * 0.025));
        const holeH = Math.max(6, Math.round(padTop * 0.42));
        const holes = 12;
        for (let i = 0; i < holes; i++) {
          const hx = padSide + ((i + 0.5) / holes) * innerW - holeW / 2;
          ctx.fillRect(hx, padTop * 0.28, holeW, holeH);
          ctx.fillRect(hx, padTop + innerH + padBottom * 0.3, holeW, holeH);
        }
      } else if (frame === 'gold') {
        ctx.strokeStyle = '#C6A355';
        ctx.lineWidth = Math.max(2, Math.round(innerW * 0.005));
        ctx.strokeRect(
          padSide * 0.45,
          padTop * 0.45,
          totalW - padSide * 0.9,
          totalH - padTop * 0.9
        );
        ctx.lineWidth = Math.max(1, Math.round(innerW * 0.002));
        ctx.strokeRect(padSide - 3, padTop - 3, innerW + 6, innerH + 6);
      } else if (frame === 'studios_star') {
        ctx.strokeStyle = '#36444D';
        ctx.lineWidth = Math.max(1.5, Math.round(innerW * 0.003));
        ctx.strokeRect(padSide - 2, padTop - 2, innerW + 4, innerH + 4);
        ctx.fillStyle = '#242A2F';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = `600 ${Math.max(12, Math.round(innerW * 0.028))}px "Plus Jakarta Sans", sans-serif`;
        ctx.fillText(
          'STUDIOS STAR · EDICIÓN DE ESTUDIO',
          totalW / 2,
          padTop + innerH + padBottom * 0.52
        );
      }
    },
    []
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !loadedImage) return;
    renderToCanvas(canvas, loadedImage, state, strokes, 920, compareOriginal);
  }, [loadedImage, state, strokes, compareOriginal, renderToCanvas]);

  const handleFileSelected = (file: File | null | undefined) => {
    if (!file || !file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setSourceUrl(reader.result);
        setStrokes([]);
        setState(DEFAULT_STUDIO_STATE);
        showNotice(`Imagen cargada: ${file.name}`);
      }
    };
    reader.readAsDataURL(file);
  };

  const getNormalizedCoords = (e: React.PointerEvent<HTMLCanvasElement>): { x: number; y: number } => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0.5, y: 0.5 };
    const rect = canvas.getBoundingClientRect();
    const x = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const y = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
    return { x, y };
  };

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!loadedImage || compareOriginal) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsDraggingCanvas(true);

    if (pointerMode === 'brush') {
      const pt = getNormalizedCoords(e);
      const nextStroke: BrushStroke = {
        points: [pt],
        color: brushColor,
        size: brushSize,
        opacity: brushOpacity,
      };
      activeStrokeRef.current = nextStroke;
      setStrokes((prev) => [...prev, nextStroke]);
    } else {
      panStartRef.current = {
        x: e.clientX,
        y: e.clientY,
        panX: state.panX,
        panY: state.panY,
      };
    }
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDraggingCanvas) return;
    if (pointerMode === 'brush' && activeStrokeRef.current) {
      const pt = getNormalizedCoords(e);
      activeStrokeRef.current = {
        ...activeStrokeRef.current,
        points: [...activeStrokeRef.current.points, pt],
      };
      setStrokes((prev) => [...prev.slice(0, -1), activeStrokeRef.current!]);
    } else if (pointerMode === 'pan' && panStartRef.current && canvasRef.current) {
      const rect = canvasRef.current.getBoundingClientRect();
      const dxPct = ((e.clientX - panStartRef.current.x) / rect.width) * 100;
      const dyPct = ((e.clientY - panStartRef.current.y) / rect.height) * 100;
      setState((prev) => ({
        ...prev,
        panX: Math.max(-50, Math.min(50, Math.round(panStartRef.current!.panX + dxPct))),
        panY: Math.max(-50, Math.min(50, Math.round(panStartRef.current!.panY + dyPct))),
      }));
    }
  };

  const handleCanvasPointerUp = () => {
    setIsDraggingCanvas(false);
    activeStrokeRef.current = null;
    panStartRef.current = null;
  };

  const buildExportDataUrl = (
    mime: 'image/png' | 'image/jpeg',
    maxDim: number,
    maxChars?: number
  ): string | null => {
    if (!loadedImage) return null;
    const offscreen = document.createElement('canvas');
    renderToCanvas(offscreen, loadedImage, state, strokes, maxDim, false);
    if (mime === 'image/png') {
      return offscreen.toDataURL('image/png');
    }
    let quality = 0.92;
    let out = offscreen.toDataURL('image/jpeg', quality);
    while (maxChars && out.length > maxChars && quality > 0.45) {
      quality -= 0.1;
      out = offscreen.toDataURL('image/jpeg', quality);
    }
    if (maxChars && out.length > maxChars) {
      const smaller = document.createElement('canvas');
      renderToCanvas(smaller, loadedImage, state, strokes, 820, false);
      out = smaller.toDataURL('image/jpeg', 0.78);
    }
    return out;
  };

  const handleDownload = (format: 'png' | 'jpg') => {
    setExporting(true);
    try {
      const exportMaxDim = hasEliteAccess ? 2048 : hasProAccess ? 1600 : 1200;
      const dataUrl = buildExportDataUrl(format === 'png' ? 'image/png' : 'image/jpeg', exportMaxDim);
      if (!dataUrl) return;
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = `studios-star-edicion-${Date.now()}.${format}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      showNotice(`Imagen exportada en ${format.toUpperCase()} (${exportMaxDim}px).`);
    } finally {
      setExporting(false);
    }
  };

  const handleSendToLetter = () => {
    setExporting(true);
    try {
      const dataUrl = buildExportDataUrl('image/jpeg', 1100, 310000);
      if (!dataUrl) return;
      onUsePhotoInLetter(dataUrl, false);
      showNotice('Imagen editada aplicada a tu carta.');
    } finally {
      setExporting(false);
    }
  };

  const updateState = (patch: Partial<ImageStudioState>) => {
    setState((prev) => ({ ...prev, ...patch }));
  };

  const handleGenerateAiImage = async () => {
    const cleanPrompt = aiPrompt.trim();
    if (!cleanPrompt || aiGenerating || cooldownRemainingSec > 0) return;

    setAiError(null);
    setAiGenerating(true);

    try {
      const idToken = await auth.currentUser?.getIdToken();
      if (!idToken) {
        setAiError('Inicia sesión con tu cuenta verificada para crear imágenes con INCOGNIT.');
        return;
      }

      const resp = await fetch('/api/ai/generate-image', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          prompt: cleanPrompt,
          style: aiStyle,
          aspect: aiAspect,
          planId: effectivePlanId,
        }),
      });

      const data = (await resp.json()) as {
        title?: string;
        svgMarkup?: string;
        width?: number;
        height?: number;
        cooldownSeconds?: number;
        retryAfterSeconds?: number;
        error?: string;
      };

      if (!resp.ok) {
        if (typeof data.retryAfterSeconds === 'number' && data.retryAfterSeconds > 0) {
          applyCooldownSeconds(data.retryAfterSeconds);
        }
        setAiError(data.error || 'No se pudo generar la imagen en este momento.');
        return;
      }

      if (!data.svgMarkup) {
        setAiError('INCOGNIT no devolvió una ilustración válida. Prueba con otra descripción.');
        return;
      }

      const pngDataUrl = await rasterizeSvgToPngDataUrl(
        data.svgMarkup,
        data.width || 1024,
        data.height || 1024
      );
      const nextItem: GeneratedAiImageItem = {
        id: `ai-img-${Date.now()}`,
        title: data.title || 'Ilustración con IA',
        prompt: cleanPrompt,
        dataUrl: pngDataUrl,
        aspect: aiAspect,
      };
      setAiHistory((prev) => [nextItem, ...prev].slice(0, 6));
      setSourceUrl(pngDataUrl);
      setStrokes([]);
      setState({ ...DEFAULT_STUDIO_STATE, aspect: aiAspect });
      const appliedCooldown =
        typeof data.cooldownSeconds === 'number' ? data.cooldownSeconds : defaultCooldownTotal;
      setCooldownTotalSec(appliedCooldown);
      applyCooldownSeconds(appliedCooldown);
      showNotice(
        appliedCooldown <= 0
          ? `Imagen creada al instante con ${activePlan.name}: "${nextItem.title}".`
          : `Imagen creada con INCOGNIT: "${nextItem.title}". Siguiente disponible en ${appliedCooldown}s.`
      );
    } catch {
      setAiError('Ocurrió un error al conectar con INCOGNIT para crear la imagen.');
    } finally {
      setAiGenerating(false);
    }
  };

  const sliderRow = (
    label: string,
    value: number,
    min: number,
    max: number,
    unit: string,
    defaultVal: number,
    onChangeVal: (val: number) => void
  ) => (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-xs">
        <span style={{ color: uiTheme.textPrimary }} className="font-medium">
          {label}
        </span>
        <div className="flex items-center gap-2">
          <span className="font-mono tabular-nums text-[11px]" style={{ color: uiTheme.textMuted }}>
            {value}
            {unit}
          </span>
          {value !== defaultVal && (
            <button
              type="button"
              onClick={() => onChangeVal(defaultVal)}
              style={{ color: uiTheme.accent }}
              className="text-[11px] hover:underline cursor-pointer"
            >
              Reset
            </button>
          )}
        </div>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        value={value}
        onChange={(e) => onChangeVal(Number(e.target.value))}
        style={{ accentColor: uiTheme.accent }}
        className="w-full cursor-pointer"
      />
    </div>
  );

  return (
    <div
      style={{ backgroundColor: uiTheme.appBg, color: uiTheme.textPrimary }}
      className="min-h-[calc(100vh-61px)] w-full px-5 sm:px-7 py-6"
    >
      <div className="mx-auto max-w-[1400px] space-y-5">
        {/* Studio Header */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-editorial text-3xl font-semibold tracking-tight">
              Estudio de Imagen
            </h1>
            <p className="text-xs mt-0.5" style={{ color: uiTheme.textMuted }}>
              Edición completa con revelado de color, recorte, pincel libre, tipografía y marcos listos para descargar o insertar en tu carta.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                handleFileSelected(e.target.files?.[0]);
                e.target.value = '';
              }}
            />

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              style={{
                backgroundColor: uiTheme.cardBg,
                borderColor: uiTheme.border,
                color: uiTheme.textPrimary,
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-medium hover:opacity-85 cursor-pointer whitespace-nowrap"
            >
              <ImagePlus className="w-3.5 h-3.5" />
              <span>Subir imagen</span>
            </button>

            {currentLetterImage && (
              <button
                type="button"
                onClick={() => {
                  setSourceUrl(currentLetterImage);
                  setStrokes([]);
                  setState(DEFAULT_STUDIO_STATE);
                  showNotice('Foto actual de la carta cargada en el estudio.');
                }}
                style={{
                  backgroundColor: uiTheme.cardBg,
                  borderColor: uiTheme.border,
                  color: uiTheme.textPrimary,
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-medium hover:opacity-85 cursor-pointer whitespace-nowrap"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Cargar foto de carta</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setActiveTab('crear_ia')}
              style={{
                backgroundColor: activeTab === 'crear_ia' ? uiTheme.softControlBg : uiTheme.cardBg,
                borderColor: activeTab === 'crear_ia' ? uiTheme.accent : uiTheme.border,
                color: activeTab === 'crear_ia' ? uiTheme.accent : uiTheme.textPrimary,
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-semibold hover:opacity-85 cursor-pointer whitespace-nowrap"
            >
              <Wand2 className="w-3.5 h-3.5" />
              <span>Crear con IA</span>
            </button>

            <button
              type="button"
              onClick={onOpenCamera}
              style={{
                backgroundColor: uiTheme.cardBg,
                borderColor: uiTheme.border,
                color: uiTheme.textPrimary,
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-medium hover:opacity-85 cursor-pointer whitespace-nowrap"
            >
              <Camera className="w-3.5 h-3.5" />
              <span>Ir a cámara</span>
            </button>

            <button
              type="button"
              disabled={!loadedImage || exporting}
              onClick={() => handleDownload('png')}
              style={{
                backgroundColor: uiTheme.cardBg,
                borderColor: uiTheme.border,
                color: uiTheme.textPrimary,
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-medium hover:opacity-85 cursor-pointer disabled:opacity-45 whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>PNG</span>
            </button>

            <button
              type="button"
              disabled={!loadedImage || exporting}
              onClick={() => handleDownload('jpg')}
              style={{
                backgroundColor: uiTheme.cardBg,
                borderColor: uiTheme.border,
                color: uiTheme.textPrimary,
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-medium hover:opacity-85 cursor-pointer disabled:opacity-45 whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>JPG</span>
            </button>

            <button
              type="button"
              disabled={!loadedImage || exporting}
              onClick={handleSendToLetter}
              style={{ backgroundColor: uiTheme.accent }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-white hover:opacity-90 cursor-pointer disabled:opacity-45 whitespace-nowrap shadow-xs"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Usar en mi carta</span>
            </button>
          </div>
        </div>

        {statusNotice && (
          <div
            style={{
              backgroundColor: uiTheme.softControlBg,
              borderColor: uiTheme.accent,
            }}
            className="rounded-xl border px-4 py-2 text-xs font-medium flex items-center gap-2"
          >
            <Check className="w-3.5 h-3.5 shrink-0" style={{ color: uiTheme.accent }} />
            <span>{statusNotice}</span>
          </div>
        )}

        {/* Main Workspace Split */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left / Center Interactive Canvas */}
          <div
            style={{
              backgroundColor: uiTheme.panelBg,
              borderColor: uiTheme.border,
            }}
            className="lg:col-span-8 rounded-2xl border overflow-hidden flex flex-col"
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              handleFileSelected(e.dataTransfer.files?.[0]);
            }}
          >
            {/* Canvas Quick Bar */}
            <div
              style={{ borderColor: uiTheme.border }}
              className="px-4 py-2.5 border-b flex flex-wrap items-center justify-between gap-2"
            >
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setPointerMode('pan')}
                  style={{
                    backgroundColor:
                      pointerMode === 'pan' ? uiTheme.softControlBg : 'transparent',
                    color: pointerMode === 'pan' ? uiTheme.accent : uiTheme.textMuted,
                  }}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer"
                >
                  <Move className="w-3.5 h-3.5" />
                  <span>Encuadrar</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPointerMode('brush');
                    setActiveTab('texto_pincel');
                  }}
                  style={{
                    backgroundColor:
                      pointerMode === 'brush' ? uiTheme.softControlBg : 'transparent',
                    color: pointerMode === 'brush' ? uiTheme.accent : uiTheme.textMuted,
                  }}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer"
                >
                  <Brush className="w-3.5 h-3.5" />
                  <span>Pincel</span>
                </button>
                {strokes.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setStrokes((prev) => prev.slice(0, -1))}
                    style={{ color: uiTheme.textMuted }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs hover:underline cursor-pointer"
                  >
                    <Undo2 className="w-3.5 h-3.5" />
                    <span>Deshacer trazo</span>
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setCompareOriginal((v) => !v)}
                  style={{
                    backgroundColor: compareOriginal ? uiTheme.accent : uiTheme.cardBg,
                    borderColor: uiTheme.border,
                    color: compareOriginal ? '#FFFFFF' : uiTheme.textPrimary,
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium cursor-pointer"
                >
                  <Columns2 className="w-3.5 h-3.5" />
                  <span>{compareOriginal ? 'Viendo original' : 'Comparar original'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setState(DEFAULT_STUDIO_STATE);
                    setStrokes([]);
                    showNotice('Ajustes restablecidos.');
                  }}
                  style={{ color: uiTheme.textMuted }}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs hover:underline cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reiniciar</span>
                </button>
              </div>
            </div>

            {/* Canvas Stage */}
            <div className="min-h-[420px] lg:min-h-[560px] bg-[#161513] flex items-center justify-center p-4 sm:p-6">
              {loadedImage ? (
                <canvas
                  ref={canvasRef}
                  onPointerDown={handleCanvasPointerDown}
                  onPointerMove={handleCanvasPointerMove}
                  onPointerUp={handleCanvasPointerUp}
                  onPointerCancel={handleCanvasPointerUp}
                  className={`max-w-full max-h-[520px] object-contain rounded-lg shadow-2xl touch-none ${
                    pointerMode === 'brush' ? 'cursor-crosshair' : 'cursor-grab active:cursor-grabbing'
                  }`}
                />
              ) : (
                <div className="text-center space-y-3 text-neutral-300 max-w-sm">
                  <p className="text-sm font-medium">
                    Sube o arrastra una fotografía aquí para editarla
                  </p>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    style={{ backgroundColor: uiTheme.accent }}
                    className="px-4 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer"
                  >
                    Seleccionar imagen
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Right Studio Control Panel */}
          <aside
            style={{
              backgroundColor: uiTheme.panelBg,
              borderColor: uiTheme.border,
            }}
            className="lg:col-span-4 rounded-2xl border overflow-hidden"
          >
            {/* Segmented Tab Strip */}
            <div
              style={{ borderColor: uiTheme.border }}
              className="grid grid-cols-6 border-b text-[11px] font-medium"
            >
              {(
                [
                  { id: 'crear_ia', label: 'Crear IA', icon: Wand2 },
                  { id: 'filtros', label: 'Filtros', icon: Sparkles },
                  { id: 'ajustes', label: 'Ajustes', icon: SlidersHorizontal },
                  { id: 'recorte', label: 'Recorte', icon: Crop },
                  { id: 'texto_pincel', label: 'Arte', icon: Type },
                  { id: 'marcos', label: 'Marcos', icon: Frame },
                ] as const
              ).map((tab) => {
                const Icon = tab.icon;
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    style={{
                      backgroundColor: active ? uiTheme.softControlBg : 'transparent',
                      color: active ? uiTheme.accent : uiTheme.textMuted,
                      borderBottom: active ? `2px solid ${uiTheme.accent}` : '2px solid transparent',
                    }}
                    className="flex flex-col items-center justify-center gap-1 py-2.5 px-1 cursor-pointer transition-colors"
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span className="truncate">{tab.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="p-4 space-y-4 max-h-[540px] overflow-y-auto studio-scroll">
              {activeTab === 'crear_ia' && (
                <div className="space-y-3.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-semibold">Crear imagen con INCOGNIT</p>
                      <p className="text-[11px] mt-0.5 leading-relaxed" style={{ color: uiTheme.textMuted }}>
                        {effectivePlanId === 'elite'
                          ? 'IA Instantánea (Elite): sin espera entre ilustraciones editoriales.'
                          : effectivePlanId === 'pro'
                          ? 'IA Rápida 15s (Star Pro): 4x más rápida que Básico entre imágenes.'
                          : 'Plan Básico (60s de espera). Mejora a Star Pro (15s) o Star Elite (sin espera).'}
                      </p>
                    </div>
                    <span
                      style={{
                        backgroundColor: cooldownRemainingSec > 0 ? uiTheme.softControlBg : uiTheme.cardBg,
                        borderColor: cooldownRemainingSec > 0 ? uiTheme.accent : uiTheme.border,
                        color: cooldownRemainingSec > 0 ? uiTheme.accent : uiTheme.textMuted,
                      }}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border font-mono-tabular text-[10px] font-semibold shrink-0"
                    >
                      <Clock className="w-3 h-3" />
                      <span>
                        {cooldownRemainingSec > 0
                          ? `0:${String(cooldownRemainingSec).padStart(2, '0')}`
                          : effectivePlanId === 'elite'
                          ? 'Instantánea'
                          : 'Lista'}
                      </span>
                    </span>
                  </div>

                  {!hasEliteAccess && onOpenPlans && (
                    <div
                      style={{ backgroundColor: uiTheme.softControlBg, borderColor: uiTheme.border }}
                      className="rounded-xl border px-3 py-2 flex items-center justify-between gap-2 text-[11px]"
                    >
                      <span className="inline-flex items-center gap-1.5 min-w-0" style={{ color: uiTheme.textMuted }}>
                        {hasProAccess ? (
                          <Crown className="w-3.5 h-3.5 shrink-0" style={{ color: uiTheme.accent }} />
                        ) : (
                          <Lock className="w-3.5 h-3.5 shrink-0" style={{ color: uiTheme.accent }} />
                        )}
                        <span className="truncate">
                          {hasProAccess
                            ? 'IA Rápida 15s activa · Pasa a Elite para IA instantánea 0s'
                            : 'Espera 60s en Básico · Pro (15s) y Elite (0s) sin colas'}
                        </span>
                      </span>
                      <button
                        type="button"
                        onClick={onOpenPlans}
                        style={{ color: uiTheme.accent }}
                        className="font-semibold hover:underline cursor-pointer shrink-0"
                      >
                        {hasProAccess ? 'Ver Elite' : 'Acelerar'}
                      </button>
                    </div>
                  )}

                  {cooldownRemainingSec > 0 && cooldownTotalSec > 0 && (
                    <div
                      style={{ backgroundColor: uiTheme.softControlBg, borderColor: uiTheme.border }}
                      className="rounded-xl border p-3 space-y-2"
                    >
                      <div className="flex items-center justify-between text-[11px] font-medium">
                        <span style={{ color: uiTheme.textPrimary }}>
                          {hasProAccess
                            ? `IA Rápida Star Pro (espera de ${cooldownTotalSec}s)`
                            : `Cola estándar Básico (${cooldownTotalSec}s entre imágenes)`}
                        </span>
                        <span className="font-mono-tabular font-semibold" style={{ color: uiTheme.accent }}>
                          {cooldownRemainingSec}s
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full overflow-hidden bg-black/10">
                        <div
                          style={{
                            width: `${Math.max(
                              4,
                              ((cooldownTotalSec - cooldownRemainingSec) / Math.max(1, cooldownTotalSec)) * 100
                            )}%`,
                            backgroundColor: uiTheme.accent,
                          }}
                          className="h-full transition-all duration-500"
                        />
                      </div>
                    </div>
                  )}

                  <div className="space-y-1.5">
                    <label htmlFor="ai-image-prompt" className="block text-[11px] font-medium" style={{ color: uiTheme.textMuted }}>
                      Describe la imagen que quieres producir
                    </label>
                    <textarea
                      id="ai-image-prompt"
                      rows={3}
                      maxLength={800}
                      value={aiPrompt}
                      onChange={(e) => setAiPrompt(e.target.value)}
                      placeholder="Ej. Un jardín secreto iluminado con faroles cálidos bajo un cielo estrellado..."
                      style={{
                        backgroundColor: uiTheme.cardBg,
                        borderColor: uiTheme.border,
                        color: uiTheme.textPrimary,
                      }}
                      className="w-full rounded-xl border px-3 py-2 text-xs leading-relaxed focus:outline-none resize-none"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <span className="block text-[11px] font-medium" style={{ color: uiTheme.textMuted }}>
                      Ideas rápidas
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {AI_PROMPT_IDEAS.map((idea) => (
                        <button
                          key={idea}
                          type="button"
                          onClick={() => setAiPrompt(idea)}
                          style={{
                            backgroundColor: uiTheme.cardBg,
                            borderColor: uiTheme.border,
                            color: uiTheme.textPrimary,
                          }}
                          className="px-2.5 py-1 rounded-lg border text-[10px] hover:opacity-80 cursor-pointer text-left"
                        >
                          {idea}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <span className="block text-[11px] font-medium" style={{ color: uiTheme.textMuted }}>
                      Estilo artístico
                    </span>
                    <div className="grid grid-cols-2 gap-1.5">
                      {AI_IMAGE_STYLES.map((st) => {
                        const active = aiStyle === st;
                        return (
                          <button
                            key={st}
                            type="button"
                            onClick={() => setAiStyle(st)}
                            style={{
                              backgroundColor: active ? uiTheme.softControlBg : uiTheme.cardBg,
                              borderColor: active ? uiTheme.accent : uiTheme.border,
                              color: uiTheme.textPrimary,
                            }}
                            className="px-2.5 py-2 rounded-xl border text-[11px] font-medium text-left cursor-pointer"
                          >
                            {st}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <span className="block text-[11px] font-medium" style={{ color: uiTheme.textMuted }}>
                      Proporción
                    </span>
                    <div className="grid grid-cols-4 gap-1.5">
                      {(['1:1', '4:3', '3:4', '16:9'] as const).map((ratio) => {
                        const active = aiAspect === ratio;
                        return (
                          <button
                            key={ratio}
                            type="button"
                            onClick={() => setAiAspect(ratio)}
                            style={{
                              backgroundColor: active ? uiTheme.softControlBg : uiTheme.cardBg,
                              borderColor: active ? uiTheme.accent : uiTheme.border,
                              color: uiTheme.textPrimary,
                            }}
                            className="py-1.5 rounded-lg border font-mono-tabular text-[11px] font-medium cursor-pointer"
                          >
                            {ratio}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {aiError && (
                    <p className="text-xs font-medium text-red-600 leading-relaxed">
                      {aiError}
                    </p>
                  )}

                  <button
                    type="button"
                    disabled={aiGenerating || cooldownRemainingSec > 0 || !aiPrompt.trim()}
                    onClick={() => void handleGenerateAiImage()}
                    style={{ backgroundColor: uiTheme.accent }}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold text-white cursor-pointer hover:opacity-90 disabled:opacity-50"
                  >
                    {aiGenerating ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Creando ilustración con INCOGNIT...</span>
                      </>
                    ) : cooldownRemainingSec > 0 ? (
                      <>
                        <Clock className="w-4 h-4" />
                        <span>Espera {cooldownRemainingSec}s para generar otra</span>
                      </>
                    ) : (
                      <>
                        <Wand2 className="w-4 h-4" />
                        <span>Generar imagen con IA</span>
                      </>
                    )}
                  </button>

                  {aiHistory.length > 0 && (
                    <div className="space-y-2 pt-2 border-t" style={{ borderColor: uiTheme.border }}>
                      <p className="text-[11px] font-semibold" style={{ color: uiTheme.textMuted }}>
                        Creadas en esta sesión ({aiHistory.length})
                      </p>
                      <div className="grid grid-cols-3 gap-2">
                        {aiHistory.map((item) => (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => {
                              setSourceUrl(item.dataUrl);
                              setStrokes([]);
                              setState({ ...DEFAULT_STUDIO_STATE, aspect: item.aspect });
                              showNotice(`Cargada: "${item.title}"`);
                            }}
                            style={{ borderColor: sourceUrl === item.dataUrl ? uiTheme.accent : uiTheme.border }}
                            className="group relative aspect-square rounded-xl border overflow-hidden cursor-pointer bg-black/5"
                            title={item.title}
                          >
                            <img
                              src={item.dataUrl}
                              alt={item.title}
                              className="w-full h-full object-cover"
                            />
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {activeTab === 'filtros' && (
                <div className="space-y-3">
                  <p className="text-xs font-semibold">Estilos predefinidos de revelado</p>
                  <div className="grid grid-cols-2 gap-2">
                    {STUDIO_FILTER_PRESETS.map((preset) => {
                      const active = state.presetId === preset.id;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() =>
                            updateState({
                              ...preset.patch,
                              presetId: preset.id,
                            })
                          }
                          style={{
                            backgroundColor: active ? uiTheme.softControlBg : uiTheme.cardBg,
                            borderColor: active ? uiTheme.accent : uiTheme.border,
                            color: uiTheme.textPrimary,
                          }}
                          className="px-3 py-2.5 rounded-xl border text-xs font-medium text-left hover:opacity-85 cursor-pointer"
                        >
                          {preset.name}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {activeTab === 'ajustes' && (
                <div className="space-y-3.5">
                  {sliderRow('Brillo', state.brightness, 50, 160, '%', 100, (v) =>
                    updateState({ brightness: v })
                  )}
                  {sliderRow('Contraste', state.contrast, 50, 160, '%', 100, (v) =>
                    updateState({ contrast: v })
                  )}
                  {sliderRow('Saturación', state.saturation, 0, 200, '%', 100, (v) =>
                    updateState({ saturation: v })
                  )}
                  {sliderRow('Temperatura', state.warmth, -40, 60, '', 0, (v) =>
                    updateState({ warmth: v })
                  )}
                  {sliderRow('Matiz de color', state.hue, -180, 180, '°', 0, (v) =>
                    updateState({ hue: v })
                  )}
                  {sliderRow('Viñeta', state.vignette, 0, 85, '%', 0, (v) =>
                    updateState({ vignette: v })
                  )}
                  {sliderRow('Mate / Desvanecido', state.fade, 0, 45, '%', 0, (v) =>
                    updateState({ fade: v })
                  )}
                  {sliderRow('Grano de película', state.grain, 0, 40, '', 0, (v) =>
                    updateState({ grain: v })
                  )}
                  {sliderRow('Desenfoque', state.blur, 0, 8, 'px', 0, (v) =>
                    updateState({ blur: v })
                  )}
                </div>
              )}

              {activeTab === 'recorte' && (
                <div className="space-y-4">
                  <div className="space-y-2">
                    <p className="text-xs font-semibold">Proporción de recorte</p>
                    <div className="grid grid-cols-3 gap-2">
                      {ASPECT_OPTIONS.map((opt) => {
                        const active = state.aspect === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => updateState({ aspect: opt.id })}
                            style={{
                              backgroundColor: active ? uiTheme.softControlBg : uiTheme.cardBg,
                              borderColor: active ? uiTheme.accent : uiTheme.border,
                            }}
                            className="px-2.5 py-2 rounded-xl border text-xs font-medium cursor-pointer"
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {sliderRow('Zoom', state.zoom, 100, 240, '%', 100, (v) =>
                    updateState({ zoom: v })
                  )}
                  {sliderRow('Enderezar ángulo', state.straighten, -45, 45, '°', 0, (v) =>
                    updateState({ straighten: v })
                  )}
                  {sliderRow('Posición horizontal', state.panX, -50, 50, '%', 0, (v) =>
                    updateState({ panX: v })
                  )}
                  {sliderRow('Posición vertical', state.panY, -50, 50, '%', 0, (v) =>
                    updateState({ panY: v })
                  )}

                  <div className="grid grid-cols-3 gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => updateState({ rotate90: (state.rotate90 + 90) % 360 })}
                      style={{ backgroundColor: uiTheme.cardBg, borderColor: uiTheme.border }}
                      className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl border text-xs font-medium cursor-pointer"
                    >
                      <RotateCw className="w-3.5 h-3.5" />
                      <span>90°</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => updateState({ flipH: !state.flipH })}
                      style={{
                        backgroundColor: state.flipH ? uiTheme.softControlBg : uiTheme.cardBg,
                        borderColor: state.flipH ? uiTheme.accent : uiTheme.border,
                      }}
                      className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl border text-xs font-medium cursor-pointer"
                    >
                      <FlipHorizontal2 className="w-3.5 h-3.5" />
                      <span>Voltear H</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => updateState({ flipV: !state.flipV })}
                      style={{
                        backgroundColor: state.flipV ? uiTheme.softControlBg : uiTheme.cardBg,
                        borderColor: state.flipV ? uiTheme.accent : uiTheme.border,
                      }}
                      className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl border text-xs font-medium cursor-pointer"
                    >
                      <FlipVertical2 className="w-3.5 h-3.5" />
                      <span>Voltear V</span>
                    </button>
                  </div>
                </div>
              )}

              {activeTab === 'texto_pincel' && (
                <div className="space-y-4">
                  {/* Brush Controls */}
                  <div className="space-y-2.5 pb-3 border-b" style={{ borderColor: uiTheme.border }}>
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-semibold">Pincel libre sobre la foto</p>
                      <button
                        type="button"
                        onClick={() =>
                          setPointerMode((m) => (m === 'brush' ? 'pan' : 'brush'))
                        }
                        style={{
                          backgroundColor:
                            pointerMode === 'brush' ? uiTheme.accent : uiTheme.cardBg,
                          borderColor: uiTheme.border,
                          color: pointerMode === 'brush' ? '#FFFFFF' : uiTheme.textPrimary,
                        }}
                        className="px-2.5 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer"
                      >
                        {pointerMode === 'brush' ? 'Dibujando activo' : 'Activar pincel'}
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {BRUSH_COLORS.map((c) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => {
                            setBrushColor(c);
                            setPointerMode('brush');
                          }}
                          aria-label={`Color ${c}`}
                          style={{
                            backgroundColor: c,
                            outline: brushColor === c ? `2px solid ${uiTheme.accent}` : 'none',
                            outlineOffset: '2px',
                          }}
                          className="w-6 h-6 rounded-full border border-black/20 cursor-pointer"
                        />
                      ))}
                    </div>

                    {sliderRow('Grosor del trazo', brushSize, 2, 32, 'px', 8, setBrushSize)}
                    {sliderRow('Opacidad del pincel', brushOpacity, 15, 100, '%', 95, setBrushOpacity)}

                    {strokes.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setStrokes([])}
                        style={{ color: '#DC2626' }}
                        className="inline-flex items-center gap-1.5 text-xs font-medium hover:underline cursor-pointer"
                      >
                        <Eraser className="w-3.5 h-3.5" />
                        <span>Borrar todos los trazos ({strokes.length})</span>
                      </button>
                    )}
                  </div>

                  {/* Text Overlay Controls */}
                  <div className="space-y-3">
                    <p className="text-xs font-semibold">Texto sobre la imagen</p>
                    <input
                      type="text"
                      maxLength={80}
                      value={state.overlayText}
                      onChange={(e) => updateState({ overlayText: e.target.value })}
                      placeholder="Título o frase principal..."
                      style={{
                        backgroundColor: uiTheme.cardBg,
                        borderColor: uiTheme.border,
                        color: uiTheme.textPrimary,
                      }}
                      className="w-full rounded-xl border px-3 py-2 text-xs focus:outline-none"
                    />
                    <input
                      type="text"
                      maxLength={100}
                      value={state.overlaySubtext}
                      onChange={(e) => updateState({ overlaySubtext: e.target.value })}
                      placeholder="Subtítulo o fecha (opcional)..."
                      style={{
                        backgroundColor: uiTheme.cardBg,
                        borderColor: uiTheme.border,
                        color: uiTheme.textPrimary,
                      }}
                      className="w-full rounded-xl border px-3 py-2 text-xs focus:outline-none"
                    />

                    <div className="grid grid-cols-2 gap-2">
                      {(
                        [
                          { id: 'editorial', label: 'Editorial' },
                          { id: 'sans', label: 'Moderna' },
                          { id: 'script', label: 'Caligrafía' },
                          { id: 'mono', label: 'Máquina' },
                        ] as const
                      ).map((f) => (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => updateState({ textFont: f.id })}
                          style={{
                            backgroundColor:
                              state.textFont === f.id ? uiTheme.softControlBg : uiTheme.cardBg,
                            borderColor: state.textFont === f.id ? uiTheme.accent : uiTheme.border,
                          }}
                          className="px-2.5 py-1.5 rounded-lg border text-xs font-medium cursor-pointer"
                        >
                          {f.label}
                        </button>
                      ))}
                    </div>

                    <div className="grid grid-cols-3 gap-2">
                      {(
                        [
                          { id: 'top', label: 'Arriba' },
                          { id: 'center', label: 'Centro' },
                          { id: 'bottom', label: 'Abajo' },
                        ] as const
                      ).map((pos) => (
                        <button
                          key={pos.id}
                          type="button"
                          onClick={() => updateState({ textPosition: pos.id })}
                          style={{
                            backgroundColor:
                              state.textPosition === pos.id
                                ? uiTheme.softControlBg
                                : uiTheme.cardBg,
                            borderColor:
                              state.textPosition === pos.id ? uiTheme.accent : uiTheme.border,
                          }}
                          className="px-2.5 py-1.5 rounded-lg border text-xs font-medium cursor-pointer"
                        >
                          {pos.label}
                        </button>
                      ))}
                    </div>

                    {sliderRow('Tamaño del texto', state.textSize, 18, 64, 'px', 34, (v) =>
                      updateState({ textSize: v })
                    )}

                    <div className="flex items-center justify-between text-xs">
                      <label className="inline-flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={state.textBackdrop}
                          onChange={(e) => updateState({ textBackdrop: e.target.checked })}
                          style={{ accentColor: uiTheme.accent }}
                        />
                        <span>Banda oscura de lectura</span>
                      </label>
                      <input
                        type="color"
                        value={state.textColor}
                        onChange={(e) => updateState({ textColor: e.target.value })}
                        className="h-6 w-8 cursor-pointer rounded border-0 bg-transparent p-0"
                        title="Color del texto"
                      />
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'marcos' && (
                <div className="space-y-3">
                  <p className="text-xs font-semibold">Marcos de presentación y exportación</p>
                  <div className="grid grid-cols-2 gap-2">
                    {FRAME_OPTIONS.map((fr) => {
                      const active = state.frame === fr.id;
                      return (
                        <button
                          key={fr.id}
                          type="button"
                          onClick={() => updateState({ frame: fr.id })}
                          style={{
                            backgroundColor: active ? uiTheme.softControlBg : uiTheme.cardBg,
                            borderColor: active ? uiTheme.accent : uiTheme.border,
                          }}
                          className="px-3 py-2.5 rounded-xl border text-xs font-medium text-left hover:opacity-85 cursor-pointer"
                        >
                          {fr.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
};
