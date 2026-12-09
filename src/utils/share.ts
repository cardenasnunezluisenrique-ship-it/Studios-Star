import { deflateSync, inflateSync, strFromU8, strToU8 } from 'fflate';
import {
  DEFAULT_ANIMATION,
  DEFAULT_CUSTOM_COLORS,
  DEFAULT_LETTER,
  DEFAULT_PHOTO_EDITS,
  DEFAULT_SOUND_SETTINGS,
  DEFAULT_VIDEO_EDITS,
} from '../data/presets';
import {
  AppUiFontId,
  CustomStudioColors,
  LetterData,
  MediaFilterPresetId,
  PhotoEditSettings,
  StudioThemeId,
  UserExperienceMode,
} from '../types/letter';

const DRAFT_STORAGE_KEY = 'epistolario_draft_v1';
const REACTION_STORAGE_KEY = 'epistolario_reactions_v1';
const STUDIO_THEME_KEY = 'epistolario_studio_theme_v1';
const STUDIO_CUSTOM_COLORS_KEY = 'epistolario_custom_colors_v1';
const AI_ENABLED_KEY = 'epistolario_ai_enabled_v1';
const APP_UI_FONT_KEY = 'epistolario_ui_font_v1';
const USER_MODE_KEY = 'epistolario_user_mode_v1';
const NAVIDAD_SNOW_KEY = 'epistolario_navidad_snow_v1';

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToBytes(base64Url: string): Uint8Array {
  const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
  const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function fromBase64Url(base64Url: string): string {
  return new TextDecoder().decode(base64UrlToBytes(base64Url));
}

const COMPACT_FIELD_KEYS: Array<[keyof LetterData, string]> = [
  ['recipient', 'r'],
  ['sender', 's'],
  ['city', 'c'],
  ['dateLabel', 'd'],
  ['bookletTitle', 'bt'],
  ['salutation', 'sa'],
  ['body', 'b'],
  ['farewell', 'f'],
  ['postscript', 'ps'],
  ['signatureNote', 'sn'],
  ['stampText', 'st'],
  ['paperTheme', 'pt'],
  ['paperTexture', 'tx'],
  ['borderDecoration', 'bd'],
  ['dividerDecoration', 'dd'],
  ['fontFamily', 'ff'],
  ['fontSize', 'fs'],
  ['textAlign', 'ta'],
  ['lineSpacing', 'ls'],
  ['useDropCap', 'dc'],
  ['sealColor', 'sc'],
  ['sealEmblem', 'se'],
  ['melody', 'm'],
  ['musicVolume', 'mv'],
  ['musicLoop', 'ml'],
  ['customMusicUrl', 'mu'],
  ['customMusicName', 'mn'],
  ['keepsakePreset', 'kp'],
  ['keepsakeCaption', 'kc'],
  ['customImageDataUrl', 'ci'],
  ['photoEdits', 'pe'],
  ['videoEdits', 've'],
  ['animation', 'an'],
  ['stickers', 'sk'],
  ['secretNotes', 'no'],
  ['interactiveButtons', 'ib'],
  ['pages', 'pg'],
  ['exclusiveSuite', 'es'],
  ['soundSettings', 'ss'],
];

function compactDiffObject<T extends object>(value: T, defaults: T): Partial<T> | undefined {
  const out: Partial<T> = {};
  let hasDiff = false;
  for (const key of Object.keys(value) as Array<keyof T>) {
    if (JSON.stringify(value[key]) !== JSON.stringify(defaults[key])) {
      out[key] = value[key];
      hasDiff = true;
    }
  }
  return hasDiff ? out : undefined;
}

function packLetterForShortHash(payload: LetterData): Record<string, unknown> {
  const packed: Record<string, unknown> = {};
  for (const [field, shortKey] of COMPACT_FIELD_KEYS) {
    const val = payload[field];
    if (val === undefined) continue;
    if (field === 'photoEdits') {
      const diff = compactDiffObject(payload.photoEdits, DEFAULT_PHOTO_EDITS);
      if (diff) packed[shortKey] = diff;
      continue;
    }
    if (field === 'videoEdits') {
      const diff = compactDiffObject(payload.videoEdits, DEFAULT_VIDEO_EDITS);
      if (diff) packed[shortKey] = diff;
      continue;
    }
    if (field === 'animation') {
      const diff = compactDiffObject(payload.animation, DEFAULT_ANIMATION);
      if (diff) packed[shortKey] = diff;
      continue;
    }
    const defVal = DEFAULT_LETTER[field];
    if (JSON.stringify(val) !== JSON.stringify(defVal)) {
      packed[shortKey] = val;
    }
  }
  return packed;
}

function unpackLetterFromShortHash(packed: Record<string, unknown>): Partial<LetterData> {
  const shortToField = new Map<string, keyof LetterData>(
    COMPACT_FIELD_KEYS.map(([field, shortKey]) => [shortKey, field])
  );
  const out: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(packed)) {
    const field = shortToField.get(key) ?? key;
    out[field] = val;
  }
  return out as Partial<LetterData>;
}

export async function copyToClipboardSafely(text: string): Promise<boolean> {
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall through to legacy textarea copy fallback
  }
  try {
    if (typeof document === 'undefined') return false;
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.left = '-9999px';
    textarea.style.top = '0';
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export function normalizeLetterData(parsed: Partial<LetterData>): LetterData {
  return {
    ...DEFAULT_LETTER,
    ...parsed,
    pages: Array.isArray(parsed.pages) && parsed.pages.length > 0 ? parsed.pages : undefined,
    photoEdits: { ...DEFAULT_PHOTO_EDITS, ...(parsed.photoEdits ?? {}) },
    videoEdits: { ...DEFAULT_VIDEO_EDITS, ...(parsed.videoEdits ?? {}) },
    animation: { ...DEFAULT_ANIMATION, ...(parsed.animation ?? {}) },
    secretNotes: Array.isArray(parsed.secretNotes) ? parsed.secretNotes : DEFAULT_LETTER.secretNotes,
    interactiveButtons: Array.isArray(parsed.interactiveButtons)
      ? parsed.interactiveButtons
      : DEFAULT_LETTER.interactiveButtons,
    stickers: Array.isArray(parsed.stickers) ? parsed.stickers : DEFAULT_LETTER.stickers,
    exclusiveSuite: parsed.exclusiveSuite ? { ...parsed.exclusiveSuite } : undefined,
    soundSettings: parsed.soundSettings
      ? { ...DEFAULT_SOUND_SETTINGS, ...parsed.soundSettings }
      : undefined,
  };
}

export interface ResolvedLetterPage {
  id: string;
  title: string;
  heading?: string;
  body: string;
  pullQuote?: string;
  includeMedia: boolean;
  includeExtras: boolean;
}

export function resolveLetterPages(
  letter: LetterData,
  hasVideoActive: boolean
): ResolvedLetterPage[] {
  if (Array.isArray(letter.pages) && letter.pages.length > 0) {
    return letter.pages.map((p, idx) => ({
      id: p.id || `page-${idx + 1}`,
      title: p.title || `Página ${idx + 1}`,
      heading: p.heading,
      body: idx === 0 && !p.body.trim() ? letter.body : p.body,
      pullQuote: p.pullQuote,
      includeMedia: Boolean(p.includeMedia),
      includeExtras: Boolean(p.includeExtras),
    }));
  }

  const hasPhoto = letter.keepsakePreset !== 'none';
  const hasMedia = hasPhoto || hasVideoActive;
  const hasExtras = letter.secretNotes.length > 0 || letter.interactiveButtons.length > 0;

  const generated: ResolvedLetterPage[] = [
    {
      id: 'auto-page-1',
      title: 'Carta principal',
      body: letter.body,
      includeMedia: false,
      includeExtras: !hasMedia && !hasExtras,
    },
  ];

  if (hasMedia) {
    generated.push({
      id: 'auto-page-2',
      title: 'Recuerdos',
      heading: hasVideoActive ? 'Fotografía y video' : 'Lámina de recuerdo',
      body: letter.keepsakeCaption || 'Un recuerdo visual guardado dentro de este archivo.',
      includeMedia: true,
      includeExtras: false,
    });
  }

  if (hasExtras) {
    generated.push({
      id: 'auto-page-3',
      title: 'Notas y botones',
      heading: 'Detalles interactivos',
      body: 'Explora las notas secretas y los botones preparados especialmente para ti.',
      includeMedia: false,
      includeExtras: true,
    });
  }

  return generated;
}

export function encodeLetterToShareUrl(data: LetterData): {
  url: string;
  includesCustomImage: boolean;
  excludedLocalVideo: boolean;
} {
  const payload: LetterData = { ...data };
  let includesCustomImage = true;
  let excludedLocalVideo = false;

  if (payload.videoEdits.hasVideo) {
    excludedLocalVideo = true;
    payload.videoEdits = { ...DEFAULT_VIDEO_EDITS };
  }

  if (payload.melody === 'custom_audio' && !payload.customMusicUrl) {
    payload.melody = 'nocturne';
    delete payload.customMusicName;
  }

  if (payload.customMusicUrl) {
    payload.customMusicUrl = payload.customMusicUrl.trim().slice(0, 500);
  }
  if (payload.customMusicName) {
    payload.customMusicName = payload.customMusicName.trim().slice(0, 100);
  }

  if (
    payload.keepsakePreset === 'custom' &&
    payload.customImageDataUrl &&
    payload.customImageDataUrl.length > 24000
  ) {
    includesCustomImage = false;
    delete payload.customImageDataUrl;
    payload.keepsakePreset = 'none';
  }

  const packed = packLetterForShortHash(payload);
  const compressed = deflateSync(strToU8(JSON.stringify(packed)), { level: 9 });
  const encoded = bytesToBase64Url(compressed);
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  return {
    url: `${origin}/#s=${encoded}`,
    includesCustomImage,
    excludedLocalVideo,
  };
}

export function decodeLetterFromHash(hash: string): LetterData | null {
  if (!hash) return null;
  if (hash.startsWith('#s=')) {
    try {
      const raw = hash.slice('#s='.length);
      const inflated = inflateSync(base64UrlToBytes(raw));
      const packed = JSON.parse(strFromU8(inflated)) as Record<string, unknown>;
      return normalizeLetterData(unpackLetterFromShortHash(packed));
    } catch {
      return null;
    }
  }
  if (hash.startsWith('#carta=')) {
    try {
      const raw = hash.slice('#carta='.length);
      const json = fromBase64Url(raw);
      const parsed = JSON.parse(json) as Partial<LetterData>;
      return normalizeLetterData(parsed);
    } catch {
      return null;
    }
  }
  return null;
}

export function saveDraftToStorage(data: LetterData): void {
  try {
    localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function loadDraftFromStorage(): LetterData {
  try {
    const raw = localStorage.getItem(DRAFT_STORAGE_KEY);
    if (!raw) return DEFAULT_LETTER;
    const parsed = JSON.parse(raw) as Partial<LetterData>;
    return normalizeLetterData(parsed);
  } catch {
    return DEFAULT_LETTER;
  }
}

export function saveStudioTheme(themeId: StudioThemeId): void {
  try {
    localStorage.setItem(STUDIO_THEME_KEY, themeId);
  } catch {
    // Ignore
  }
}

export function loadStudioTheme(): StudioThemeId {
  try {
    const raw = localStorage.getItem(STUDIO_THEME_KEY);
    if (
      raw === 'clasico' ||
      raw === 'rosa' ||
      raw === 'salvia' ||
      raw === 'bruma' ||
      raw === 'terracota' ||
      raw === 'nocturno' ||
      raw === 'medianoche' ||
      raw === 'navidad' ||
      raw === 'navidad_blanco' ||
      raw === 'ano_nuevo' ||
      raw === 'gamer_oled' ||
      raw === 'personalizado'
    ) {
      return raw;
    }
    return 'clasico';
  } catch {
    return 'clasico';
  }
}

export function saveAppUiFont(fontId: AppUiFontId): void {
  try {
    localStorage.setItem(APP_UI_FONT_KEY, fontId);
  } catch {
    // Ignore
  }
}

export function loadAppUiFont(): AppUiFontId {
  try {
    const raw = localStorage.getItem(APP_UI_FONT_KEY);
    if (
      raw === 'plus_jakarta' ||
      raw === 'zen_maru' ||
      raw === 'lora' ||
      raw === 'eb_garamond' ||
      raw === 'fraunces' ||
      raw === 'jetbrains'
    ) {
      return raw;
    }
    return 'plus_jakarta';
  } catch {
    return 'plus_jakarta';
  }
}

export function saveUserMode(mode: UserExperienceMode): void {
  try {
    localStorage.setItem(USER_MODE_KEY, mode);
  } catch {
    // Ignore
  }
}

export function loadUserMode(): UserExperienceMode {
  try {
    const raw = localStorage.getItem(USER_MODE_KEY);
    if (raw === 'facil' || raw === 'editorial' || raw === 'gamer' || raw === 'navidad') {
      return raw;
    }
    return 'editorial';
  } catch {
    return 'editorial';
  }
}

export function saveNavidadSnow(enabled: boolean): void {
  try {
    localStorage.setItem(NAVIDAD_SNOW_KEY, enabled ? 'true' : 'false');
  } catch {
    // Ignore
  }
}

export function loadNavidadSnow(): boolean {
  try {
    const raw = localStorage.getItem(NAVIDAD_SNOW_KEY);
    return raw === 'true';
  } catch {
    return false;
  }
}

export function saveCustomStudioColors(colors: CustomStudioColors): void {
  try {
    localStorage.setItem(STUDIO_CUSTOM_COLORS_KEY, JSON.stringify(colors));
  } catch {
    // Ignore
  }
}

export function loadCustomStudioColors(): CustomStudioColors {
  try {
    const raw = localStorage.getItem(STUDIO_CUSTOM_COLORS_KEY);
    if (!raw) return DEFAULT_CUSTOM_COLORS;
    return { ...DEFAULT_CUSTOM_COLORS, ...(JSON.parse(raw) as Partial<CustomStudioColors>) };
  } catch {
    return DEFAULT_CUSTOM_COLORS;
  }
}

export function loadAiEnabled(): boolean {
  try {
    return localStorage.getItem(AI_ENABLED_KEY) === 'true';
  } catch {
    return false;
  }
}

export function saveAiEnabled(enabled: boolean): void {
  try {
    localStorage.setItem(AI_ENABLED_KEY, enabled ? 'true' : 'false');
  } catch {
    // Ignore
  }
}

export function getLetterSignatureHash(data: LetterData): string {
  return `${data.recipient}|${data.sender}|${data.dateLabel}`.slice(0, 64);
}

export function saveRecipientReaction(letterKey: string, reactionLabel: string): void {
  try {
    const raw = localStorage.getItem(REACTION_STORAGE_KEY);
    const map: Record<string, string> = raw ? JSON.parse(raw) : {};
    map[letterKey] = reactionLabel;
    localStorage.setItem(REACTION_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore
  }
}

export function loadRecipientReaction(letterKey: string): string | null {
  try {
    const raw = localStorage.getItem(REACTION_STORAGE_KEY);
    if (!raw) return null;
    const map: Record<string, string> = JSON.parse(raw);
    return map[letterKey] ?? null;
  } catch {
    return null;
  }
}

export function compressImageFileToDataUrl(file: File, maxWidth = 720, quality = 0.78): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxWidth / img.width);
        const width = Math.round(img.width * scale);
        const height = Math.round(img.height * scale);
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('No se pudo procesar la imagen.'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.onerror = () => reject(new Error('Archivo de imagen inválido.'));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error('Error leyendo el archivo.'));
    reader.readAsDataURL(file);
  });
}

export function buildCssFilterString(
  filterPreset: MediaFilterPresetId,
  brightness: number,
  contrast: number,
  saturation: number,
  warmth = 0,
  blur = 0,
  hueRotate = 0
): string {
  const parts: string[] = [
    `brightness(${brightness}%)`,
    `contrast(${contrast}%)`,
    `saturate(${saturation}%)`,
  ];

  if (warmth > 0) {
    parts.push(`sepia(${warmth}%)`);
  }
  if (hueRotate !== 0) {
    parts.push(`hue-rotate(${hueRotate}deg)`);
  }
  if (blur > 0) {
    parts.push(`blur(${blur}px)`);
  }

  switch (filterPreset) {
    case 'calido':
      parts.push('sepia(24%) hue-rotate(-6deg)');
      break;
    case 'blanco_negro':
      parts.push('grayscale(100%)');
      break;
    case 'sepia':
      parts.push('sepia(78%)');
      break;
    case 'nocturno':
      parts.push('hue-rotate(18deg) saturate(85%) brightness(95%)');
      break;
    case 'vivido':
      parts.push('saturate(135%) contrast(108%)');
      break;
    case 'vintage':
      parts.push('sepia(35%) contrast(92%) brightness(106%) saturate(85%)');
      break;
    case 'contraste_alto':
      parts.push('contrast(132%) saturate(112%)');
      break;
    default:
      break;
  }

  return parts.join(' ');
}

export function bakeEditedPhotoToDataUrl(
  imageSrc: string,
  edits: PhotoEditSettings
): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const rot = ((edits.rotation % 360) + 360) % 360;
      const rotated = rot === 90 || rot === 270;
      const srcW = rotated ? img.height : img.width;
      const srcH = rotated ? img.width : img.height;

      const targetRatio =
        edits.aspect === '1:1'
          ? 1
          : edits.aspect === '16:9'
          ? 16 / 9
          : edits.aspect === '3:4'
          ? 3 / 4
          : 4 / 3;

      const maxDim = 960;
      let outW = maxDim;
      let outH = Math.round(maxDim / targetRatio);
      if (outH > maxDim) {
        outH = maxDim;
        outW = Math.round(maxDim * targetRatio);
      }

      const canvas = document.createElement('canvas');
      canvas.width = outW;
      canvas.height = outH;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('No se pudo exportar la foto.'));
        return;
      }

      ctx.save();
      ctx.filter = buildCssFilterString(
        edits.filterPreset,
        edits.brightness,
        edits.contrast,
        edits.saturation,
        edits.warmth,
        edits.blur,
        edits.hueRotate ?? 0
      );

      const zoomFactor = (edits.zoom || 100) / 100;
      const scale = Math.max(outW / srcW, outH / srcH) * zoomFactor;
      ctx.translate(outW / 2, outH / 2);
      ctx.rotate((rot * Math.PI) / 180);
      ctx.scale(edits.flipHorizontal ? -1 : 1, edits.flipVertical ? -1 : 1);
      ctx.drawImage(
        img,
        (-img.width * scale) / 2,
        (-img.height * scale) / 2,
        img.width * scale,
        img.height * scale
      );
      ctx.restore();

      if (edits.vignette > 0) {
        const grad = ctx.createRadialGradient(
          outW / 2,
          outH / 2,
          Math.min(outW, outH) * 0.25,
          outW / 2,
          outH / 2,
          Math.max(outW, outH) * 0.72
        );
        grad.addColorStop(0, 'rgba(0,0,0,0)');
        grad.addColorStop(1, `rgba(0,0,0,${(edits.vignette / 100).toFixed(2)})`);
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, outW, outH);
      }

      if (edits.overlayText?.trim()) {
        ctx.save();
        ctx.font = 'italic 600 28px Georgia, serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = edits.overlayPosition === 'top' ? 'top' : edits.overlayPosition === 'center' ? 'middle' : 'alphabetic';
        ctx.fillStyle = edits.overlayColor || 'rgba(255,255,255,0.94)';
        ctx.shadowColor = 'rgba(0,0,0,0.68)';
        ctx.shadowBlur = 10;
        const textY =
          edits.overlayPosition === 'top'
            ? 28
            : edits.overlayPosition === 'center'
            ? outH / 2
            : outH - 28;
        ctx.fillText(edits.overlayText.trim(), outW / 2, textY, outW - 48);
        ctx.restore();
      }

      resolve(canvas.toDataURL('image/jpeg', 0.88));
    };
    img.onerror = () => reject(new Error('No se pudo cargar la imagen para exportar.'));
    img.src = imageSrc;
  });
}

export function sanitizeExternalUrl(rawUrl?: string): string | null {
  if (!rawUrl) return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  try {
    const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    const parsed = new URL(candidate);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}
