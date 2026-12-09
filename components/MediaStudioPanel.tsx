import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  Download,
  Film,
  FlipHorizontal2,
  FlipVertical2,
  ImagePlus,
  Lock,
  RotateCcw,
  RotateCw,
  Trash2,
  Video,
} from 'lucide-react';
import { hasPlanAccess, PlanId } from '../data/plans';
import {
  DEFAULT_PHOTO_EDITS,
  DEFAULT_VIDEO_EDITS,
  KEEPSAKE_PRINTS,
  MEDIA_ASPECT_OPTIONS,
  MEDIA_FILTER_PRESETS,
  MEDIA_FRAME_OPTIONS,
  PHOTO_QUICK_PRESETS,
} from '../data/presets';
import {
  KeepsakePresetId,
  LetterData,
  MediaAspectId,
  MediaFilterPresetId,
  MediaFrameId,
  OverlayTextPositionId,
  PhotoEditSettings,
  StudioThemeConfig,
  VideoEditSettings,
} from '../types/letter';
import {
  bakeEditedPhotoToDataUrl,
  buildCssFilterString,
  compressImageFileToDataUrl,
} from '../utils/share';

interface MediaStudioPanelProps {
  letter: LetterData;
  onChange: (updated: LetterData) => void;
  uiTheme: StudioThemeConfig;
  videoObjectUrl: string | null;
  onUploadVideo: (file: File) => void;
  onRemoveVideo: () => void;
  onOpenCamera: () => void;
  onOpenVideoStudio?: () => void;
  planId?: PlanId;
  isAdmin?: boolean;
  onOpenPlans?: () => void;
}

function formatSeconds(sec: number): string {
  const safe = Math.max(0, Math.floor(sec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export const MediaStudioPanel: React.FC<MediaStudioPanelProps> = ({
  letter,
  onChange,
  uiTheme,
  videoObjectUrl,
  onUploadVideo,
  onRemoveVideo,
  onOpenCamera,
  onOpenVideoStudio,
  planId = 'basico',
  isAdmin = false,
  onOpenPlans,
}) => {
  const hasProAccess = hasPlanAccess(planId, 'pro', isAdmin);
  const [mediaTab, setMediaTab] = useState<'foto' | 'video'>('foto');
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);

  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const videoInputRef = useRef<HTMLInputElement | null>(null);
  const previewVideoRef = useRef<HTMLVideoElement | null>(null);

  const updatePhotoEdits = (patch: Partial<PhotoEditSettings>) => {
    onChange({
      ...letter,
      photoEdits: { ...letter.photoEdits, ...patch },
    });
  };

  const updateVideoEdits = (patch: Partial<VideoEditSettings>) => {
    onChange({
      ...letter,
      videoEdits: { ...letter.videoEdits, ...patch },
    });
  };

  const handleSelectKeepsake = (preset: KeepsakePresetId) => {
    if (preset === 'none') {
      onChange({ ...letter, keepsakePreset: 'none' });
      return;
    }
    const found = KEEPSAKE_PRINTS.find((k) => k.id === preset);
    onChange({
      ...letter,
      keepsakePreset: preset,
      keepsakeCaption: found ? found.defaultCaption : letter.keepsakeCaption,
    });
  };

  const handleCustomPhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError(null);
    try {
      const dataUrl = await compressImageFileToDataUrl(file);
      onChange({
        ...letter,
        keepsakePreset: 'custom',
        customImageDataUrl: dataUrl,
        keepsakeCaption: letter.keepsakeCaption || 'Un recuerdo guardado contigo.',
      });
    } catch {
      setUploadError('No pudimos cargar esa imagen. Prueba con JPG, PNG o WebP.');
    } finally {
      e.target.value = '';
    }
  };

  const handleVideoFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError(null);
    onUploadVideo(file);
    e.target.value = '';
  };

  const activePhotoSrc =
    letter.keepsakePreset === 'custom'
      ? letter.customImageDataUrl
      : letter.keepsakePreset !== 'none'
      ? KEEPSAKE_PRINTS.find((k) => k.id === letter.keepsakePreset)?.imageSrc
      : undefined;

  const handleExportPhoto = async () => {
    if (!activePhotoSrc) return;
    setExporting(true);
    try {
      const dataUrl = await bakeEditedPhotoToDataUrl(activePhotoSrc, letter.photoEdits);
      const link = document.createElement('a');
      link.href = dataUrl;
      link.download = `recuerdo-editado-${Date.now()}.jpg`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch {
      setUploadError('No se pudo descargar la fotografía editada.');
    } finally {
      setExporting(false);
    }
  };

  const handleCaptureVideoFrame = () => {
    const vid = previewVideoRef.current;
    if (!vid || vid.videoWidth === 0 || vid.videoHeight === 0) return;
    const rot = (((letter.videoEdits.rotation ?? 0) % 360) + 360) % 360;
    const rotated = rot === 90 || rot === 270;
    const targetW = Math.min(720, rotated ? vid.videoHeight : vid.videoWidth);
    const targetH = Math.round(
      (targetW / (rotated ? vid.videoHeight : vid.videoWidth)) *
        (rotated ? vid.videoWidth : vid.videoHeight)
    );
    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.save();
    ctx.filter = buildCssFilterString(
      letter.videoEdits.filterPreset,
      letter.videoEdits.brightness,
      letter.videoEdits.contrast,
      letter.videoEdits.saturation,
      letter.videoEdits.warmth ?? 0
    );
    const zoomFactor = (letter.videoEdits.zoom ?? 100) / 100;
    const scale =
      Math.max(
        targetW / (rotated ? vid.videoHeight : vid.videoWidth),
        targetH / (rotated ? vid.videoWidth : vid.videoHeight)
      ) * zoomFactor;
    ctx.translate(targetW / 2, targetH / 2);
    ctx.rotate((rot * Math.PI) / 180);
    ctx.scale(
      letter.videoEdits.flipHorizontal ? -1 : 1,
      letter.videoEdits.flipVertical ? -1 : 1
    );
    ctx.drawImage(
      vid,
      (-vid.videoWidth * scale) / 2,
      (-vid.videoHeight * scale) / 2,
      vid.videoWidth * scale,
      vid.videoHeight * scale
    );
    ctx.restore();
    const dataUrl = canvas.toDataURL('image/jpeg', 0.84);
    onChange({
      ...letter,
      keepsakePreset: 'custom',
      customImageDataUrl: dataUrl,
      keepsakeCaption: letter.keepsakeCaption || 'Fotograma capturado del video.',
    });
    setMediaTab('foto');
  };

  useEffect(() => {
    const vid = previewVideoRef.current;
    if (!vid) return;
    vid.muted = letter.videoEdits.muted;
    vid.volume = Math.max(0, Math.min(1, (letter.videoEdits.volume ?? 85) / 100));
    vid.playbackRate = letter.videoEdits.playbackRate;
    vid.loop = letter.videoEdits.loop;
  }, [
    letter.videoEdits.muted,
    letter.videoEdits.volume,
    letter.videoEdits.playbackRate,
    letter.videoEdits.loop,
  ]);

  const handlePreviewTimeUpdate = () => {
    const vid = previewVideoRef.current;
    if (!vid) return;
    const { trimStart, trimEnd } = letter.videoEdits;
    if (trimEnd > trimStart && vid.currentTime >= trimEnd) {
      vid.currentTime = trimStart;
    }
  };

  const handleLoadedMetadata = () => {
    const vid = previewVideoRef.current;
    if (!vid || !Number.isFinite(vid.duration)) return;
    const dur = Math.max(1, Math.round(vid.duration));
    if (letter.videoEdits.duration !== dur || letter.videoEdits.trimEnd === 0) {
      updateVideoEdits({
        duration: dur,
        trimStart: 0,
        trimEnd: dur,
      });
    }
  };

  const photoFilterCss = buildCssFilterString(
    letter.photoEdits.filterPreset,
    letter.photoEdits.brightness,
    letter.photoEdits.contrast,
    letter.photoEdits.saturation,
    letter.photoEdits.warmth,
    letter.photoEdits.blur,
    letter.photoEdits.hueRotate ?? 0
  );

  const videoFilterCss = buildCssFilterString(
    letter.videoEdits.filterPreset,
    letter.videoEdits.brightness,
    letter.videoEdits.contrast,
    letter.videoEdits.saturation,
    letter.videoEdits.warmth ?? 0
  );

  const overlayPosClass =
    letter.photoEdits.overlayPosition === 'top'
      ? 'top-2.5'
      : letter.photoEdits.overlayPosition === 'center'
      ? 'top-1/2 -translate-y-1/2'
      : 'bottom-2.5';

  const aspectClass =
    MEDIA_ASPECT_OPTIONS.find((a) => a.id === letter.photoEdits.aspect)?.cssClass ?? 'aspect-[4/3]';

  const inputStyle = {
    backgroundColor: uiTheme.cardBg,
    borderColor: uiTheme.border,
    color: uiTheme.textPrimary,
  };

  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold">Editor de fotografías y videos</h2>
          <p className="text-xs mt-0.5" style={{ color: uiTheme.textMuted }}>
            Filtros, viñeta, zoom, texto en foto, cámara y recorte de video.
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenCamera}
          style={{ backgroundColor: uiTheme.softControlBg, color: uiTheme.textPrimary }}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium shrink-0 cursor-pointer hover:opacity-85"
        >
          <Camera className="w-3.5 h-3.5" />
          <span>Tomar foto</span>
        </button>
      </div>

      {/* Photo / Video Switcher */}
      <div style={{ backgroundColor: uiTheme.softControlBg }} className="flex items-center gap-1 p-1 rounded-xl">
        <button
          type="button"
          onClick={() => setMediaTab('foto')}
          style={{
            backgroundColor: mediaTab === 'foto' ? uiTheme.cardBg : 'transparent',
            color: mediaTab === 'foto' ? uiTheme.textPrimary : uiTheme.textMuted,
          }}
          className="flex-1 py-1.5 px-3 text-xs font-medium rounded-lg transition-colors cursor-pointer"
        >
          Editor de Fotos
        </button>
        <button
          type="button"
          onClick={() => setMediaTab('video')}
          style={{
            backgroundColor: mediaTab === 'video' ? uiTheme.cardBg : 'transparent',
            color: mediaTab === 'video' ? uiTheme.textPrimary : uiTheme.textMuted,
          }}
          className="flex-1 py-1.5 px-3 text-xs font-medium rounded-lg transition-colors cursor-pointer"
        >
          Editor de Videos
        </button>
      </div>

      {uploadError && <p className="text-xs text-red-600">{uploadError}</p>}

      {mediaTab === 'foto' ? (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-2.5">
            {KEEPSAKE_PRINTS.map((print) => {
              const selected = letter.keepsakePreset === print.id;
              return (
                <button
                  key={print.id}
                  type="button"
                  onClick={() => handleSelectKeepsake(print.id)}
                  style={{
                    backgroundColor: uiTheme.cardBg,
                    borderColor: selected ? uiTheme.accent : uiTheme.border,
                  }}
                  className="text-left rounded-xl border p-2 transition-colors cursor-pointer"
                >
                  <img
                    src={print.imageSrc}
                    alt={print.title}
                    referrerPolicy="no-referrer"
                    className="w-full aspect-[4/3] object-cover rounded-lg mb-1.5"
                  />
                  <span className="block text-xs font-semibold truncate">{print.title}</span>
                  <span className="block text-[11px] truncate" style={{ color: uiTheme.textMuted }}>
                    {print.subtitle}
                  </span>
                </button>
              );
            })}

            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={() => photoInputRef.current?.click()}
                style={{
                  backgroundColor: uiTheme.cardBg,
                  borderColor: letter.keepsakePreset === 'custom' ? uiTheme.accent : uiTheme.border,
                }}
                className="flex-1 flex flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed p-3 text-center transition-colors cursor-pointer"
              >
                <ImagePlus className="w-5 h-5" />
                <span className="text-xs font-medium">Subir foto</span>
              </button>

              <button
                type="button"
                onClick={() => handleSelectKeepsake('none')}
                style={{
                  backgroundColor: letter.keepsakePreset === 'none' ? uiTheme.accent : uiTheme.cardBg,
                  borderColor: letter.keepsakePreset === 'none' ? uiTheme.accent : uiTheme.border,
                  color: letter.keepsakePreset === 'none' ? '#FFFFFF' : uiTheme.textMuted,
                }}
                className="py-2 px-3 rounded-xl border text-xs font-medium transition-colors cursor-pointer"
              >
                Sin fotografía
              </button>
            </div>
          </div>

          <input
            ref={photoInputRef}
            type="file"
            accept="image/*"
            onChange={handleCustomPhotoUpload}
            className="hidden"
          />

          {activePhotoSrc && (
            <div
              style={{ backgroundColor: uiTheme.cardBg, borderColor: uiTheme.border }}
              className="rounded-xl border p-4 space-y-4"
            >
              {/* Live Cropped/Filtered Preview */}
              <div className="overflow-hidden rounded-lg bg-black/5">
                <div className={`relative w-full overflow-hidden ${aspectClass}`}>
                  <img
                    src={activePhotoSrc}
                    alt="Vista previa editada"
                    referrerPolicy="no-referrer"
                    style={{
                      filter: photoFilterCss,
                      transform: `rotate(${letter.photoEdits.rotation}deg) scale(${
                        (letter.photoEdits.zoom || 100) / 100
                      }) scaleX(${letter.photoEdits.flipHorizontal ? -1 : 1}) scaleY(${
                        letter.photoEdits.flipVertical ? -1 : 1
                      })`,
                    }}
                    className="w-full h-full object-cover transition-transform duration-200"
                  />
                  {letter.photoEdits.vignette > 0 && (
                    <div
                      aria-hidden="true"
                      style={{
                        background: `radial-gradient(circle, transparent 40%, rgba(0,0,0,${(
                          letter.photoEdits.vignette / 100
                        ).toFixed(2)}) 100%)`,
                      }}
                      className="pointer-events-none absolute inset-0"
                    />
                  )}
                  {letter.photoEdits.overlayText && (
                    <div className={`pointer-events-none absolute inset-x-3 text-center ${overlayPosClass}`}>
                      <span
                        style={{ color: letter.photoEdits.overlayColor || '#FFFFFF' }}
                        className="font-editorial italic text-sm font-semibold drop-shadow-[0_2px_6px_rgba(0,0,0,0.85)]"
                      >
                        {letter.photoEdits.overlayText}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {/* 1-Click Photo Recipes */}
              <div>
                <span className="block text-xs font-medium mb-2" style={{ color: uiTheme.textMuted }}>
                  Recetas de 1 toque
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {PHOTO_QUICK_PRESETS.map((recipe) => (
                    <button
                      key={recipe.id}
                      type="button"
                      onClick={() => updatePhotoEdits(recipe.patch)}
                      style={{
                        backgroundColor: uiTheme.softControlBg,
                        color: uiTheme.textPrimary,
                      }}
                      className="px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer hover:opacity-85 transition-opacity"
                    >
                      {recipe.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Filter Presets */}
              <div>
                <span className="block text-xs font-medium mb-2" style={{ color: uiTheme.textMuted }}>
                  Filtro de color
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {MEDIA_FILTER_PRESETS.map((fp) => {
                    const active = letter.photoEdits.filterPreset === fp.id;
                    return (
                      <button
                        key={fp.id}
                        type="button"
                        onClick={() => updatePhotoEdits({ filterPreset: fp.id as MediaFilterPresetId })}
                        style={{
                          backgroundColor: active ? uiTheme.accent : uiTheme.softControlBg,
                          color: active ? '#FFFFFF' : uiTheme.textPrimary,
                        }}
                        className="px-2.5 py-1 rounded-lg text-xs font-medium cursor-pointer transition-colors"
                      >
                        {fp.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Sliders */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span style={{ color: uiTheme.textMuted }}>Brillo</span>
                    <span className="font-mono-tabular">{letter.photoEdits.brightness}%</span>
                  </div>
                  <input
                    type="range"
                    min={60}
                    max={140}
                    value={letter.photoEdits.brightness}
                    onChange={(e) => updatePhotoEdits({ brightness: Number(e.target.value) })}
                    style={{ accentColor: uiTheme.accent }}
                    className="w-full cursor-pointer"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span style={{ color: uiTheme.textMuted }}>Contraste</span>
                    <span className="font-mono-tabular">{letter.photoEdits.contrast}%</span>
                  </div>
                  <input
                    type="range"
                    min={60}
                    max={140}
                    value={letter.photoEdits.contrast}
                    onChange={(e) => updatePhotoEdits({ contrast: Number(e.target.value) })}
                    style={{ accentColor: uiTheme.accent }}
                    className="w-full cursor-pointer"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span style={{ color: uiTheme.textMuted }}>Saturación</span>
                    <span className="font-mono-tabular">{letter.photoEdits.saturation}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={180}
                    value={letter.photoEdits.saturation}
                    onChange={(e) => updatePhotoEdits({ saturation: Number(e.target.value) })}
                    style={{ accentColor: uiTheme.accent }}
                    className="w-full cursor-pointer"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span style={{ color: uiTheme.textMuted }}>Calidez</span>
                    <span className="font-mono-tabular">{letter.photoEdits.warmth}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={60}
                    value={letter.photoEdits.warmth}
                    onChange={(e) => updatePhotoEdits({ warmth: Number(e.target.value) })}
                    style={{ accentColor: uiTheme.accent }}
                    className="w-full cursor-pointer"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span style={{ color: uiTheme.textMuted }}>Viñeta</span>
                    <span className="font-mono-tabular">{letter.photoEdits.vignette}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={80}
                    value={letter.photoEdits.vignette}
                    onChange={(e) => updatePhotoEdits({ vignette: Number(e.target.value) })}
                    style={{ accentColor: uiTheme.accent }}
                    className="w-full cursor-pointer"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span style={{ color: uiTheme.textMuted }}>Zoom / Enfoque</span>
                    <span className="font-mono-tabular">{letter.photoEdits.zoom}%</span>
                  </div>
                  <input
                    type="range"
                    min={100}
                    max={150}
                    value={letter.photoEdits.zoom}
                    onChange={(e) => updatePhotoEdits({ zoom: Number(e.target.value) })}
                    style={{ accentColor: uiTheme.accent }}
                    className="w-full cursor-pointer"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span style={{ color: uiTheme.textMuted }}>Desenfoque artístico</span>
                    <span className="font-mono-tabular">{letter.photoEdits.blur}px</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={4}
                    step={0.5}
                    value={letter.photoEdits.blur}
                    onChange={(e) => updatePhotoEdits({ blur: Number(e.target.value) })}
                    style={{ accentColor: uiTheme.accent }}
                    className="w-full cursor-pointer"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span style={{ color: uiTheme.textMuted }}>Matiz / Tono</span>
                    <span className="font-mono-tabular">{letter.photoEdits.hueRotate ?? 0}°</span>
                  </div>
                  <input
                    type="range"
                    min={-180}
                    max={180}
                    step={5}
                    value={letter.photoEdits.hueRotate ?? 0}
                    onChange={(e) => updatePhotoEdits({ hueRotate: Number(e.target.value) })}
                    style={{ accentColor: uiTheme.accent }}
                    className="w-full cursor-pointer"
                  />
                </div>
              </div>

              {/* Aspect Ratio & Frame */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <span className="block text-xs font-medium mb-1.5" style={{ color: uiTheme.textMuted }}>
                    Recorte / Proporción
                  </span>
                  <select
                    value={letter.photoEdits.aspect}
                    onChange={(e) => updatePhotoEdits({ aspect: e.target.value as MediaAspectId })}
                    style={inputStyle}
                    className="w-full rounded-lg border px-2.5 py-1.5 text-xs focus:outline-none"
                  >
                    {MEDIA_ASPECT_OPTIONS.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <span className="block text-xs font-medium mb-1.5" style={{ color: uiTheme.textMuted }}>
                    Estilo de marco
                  </span>
                  <select
                    value={letter.photoEdits.frame}
                    onChange={(e) => updatePhotoEdits({ frame: e.target.value as MediaFrameId })}
                    style={inputStyle}
                    className="w-full rounded-lg border px-2.5 py-1.5 text-xs focus:outline-none"
                  >
                    {MEDIA_FRAME_OPTIONS.map((fr) => (
                      <option key={fr.id} value={fr.id}>
                        {fr.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Transform & Export Actions */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      updatePhotoEdits({ rotation: (letter.photoEdits.rotation + 90) % 360 })
                    }
                    style={{ backgroundColor: uiTheme.softControlBg }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer"
                  >
                    <RotateCw className="w-3.5 h-3.5" />
                    <span>Rotar</span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      updatePhotoEdits({ flipHorizontal: !letter.photoEdits.flipHorizontal })
                    }
                    style={{
                      backgroundColor: letter.photoEdits.flipHorizontal
                        ? uiTheme.accent
                        : uiTheme.softControlBg,
                      color: letter.photoEdits.flipHorizontal ? '#FFFFFF' : uiTheme.textPrimary,
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer"
                  >
                    <FlipHorizontal2 className="w-3.5 h-3.5" />
                    <span>Voltear H</span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      updatePhotoEdits({ flipVertical: !letter.photoEdits.flipVertical })
                    }
                    style={{
                      backgroundColor: letter.photoEdits.flipVertical
                        ? uiTheme.accent
                        : uiTheme.softControlBg,
                      color: letter.photoEdits.flipVertical ? '#FFFFFF' : uiTheme.textPrimary,
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer"
                  >
                    <FlipVertical2 className="w-3.5 h-3.5" />
                    <span>Voltear V</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => updatePhotoEdits({ ...DEFAULT_PHOTO_EDITS })}
                    style={{ color: uiTheme.textMuted }}
                    className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs font-medium cursor-pointer hover:underline"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Reiniciar</span>
                  </button>
                </div>

                <button
                  type="button"
                  disabled={exporting}
                  onClick={handleExportPhoto}
                  style={{ backgroundColor: uiTheme.accent }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-white cursor-pointer hover:opacity-90 disabled:opacity-50"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{exporting ? 'Exportando...' : 'Descargar JPG'}</span>
                </button>
              </div>

              <div className="space-y-2.5">
                <label htmlFor="field-photo-overlay" className="block text-xs font-medium" style={{ color: uiTheme.textMuted }}>
                  Texto sobre la fotografía (opcional)
                </label>
                <input
                  id="field-photo-overlay"
                  type="text"
                  value={letter.photoEdits.overlayText}
                  onChange={(e) => updatePhotoEdits({ overlayText: e.target.value })}
                  placeholder="Ej. Lisboa, verano 2026"
                  style={inputStyle}
                  className="w-full rounded-xl border px-3 py-2 text-xs focus:outline-none"
                />
                {letter.photoEdits.overlayText.trim() && (
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                    <div className="flex items-center gap-1">
                      {(
                        [
                          { id: 'top', label: 'Arriba' },
                          { id: 'center', label: 'Centro' },
                          { id: 'bottom', label: 'Abajo' },
                        ] as { id: OverlayTextPositionId; label: string }[]
                      ).map((pos) => {
                        const active = (letter.photoEdits.overlayPosition ?? 'bottom') === pos.id;
                        return (
                          <button
                            key={pos.id}
                            type="button"
                            onClick={() => updatePhotoEdits({ overlayPosition: pos.id })}
                            style={{
                              backgroundColor: active ? uiTheme.accent : uiTheme.softControlBg,
                              color: active ? '#FFFFFF' : uiTheme.textPrimary,
                            }}
                            className="px-2 py-1 rounded-md text-[11px] font-medium cursor-pointer"
                          >
                            {pos.label}
                          </button>
                        );
                      })}
                    </div>

                    <div className="flex items-center gap-1.5">
                      {[
                        { color: '#FFFFFF', label: 'Blanco' },
                        { color: '#F5C451', label: 'Dorado' },
                        { color: '#171614', label: 'Negro' },
                      ].map((swatch) => {
                        const active = (letter.photoEdits.overlayColor ?? '#FFFFFF') === swatch.color;
                        return (
                          <button
                            key={swatch.color}
                            type="button"
                            onClick={() => updatePhotoEdits({ overlayColor: swatch.color })}
                            aria-label={`Color ${swatch.label}`}
                            style={{
                              backgroundColor: swatch.color,
                              borderColor: active ? uiTheme.accent : uiTheme.border,
                            }}
                            className={`h-5 w-5 rounded-full border-2 cursor-pointer ${
                              active ? 'scale-110' : ''
                            }`}
                          />
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              <div>
                <label htmlFor="field-caption-photo" className="block text-xs font-medium mb-1.5" style={{ color: uiTheme.textMuted }}>
                  Pie de foto en la carta
                </label>
                <input
                  id="field-caption-photo"
                  type="text"
                  value={letter.keepsakeCaption}
                  onChange={(e) => onChange({ ...letter, keepsakeCaption: e.target.value })}
                  placeholder="Describe este recuerdo..."
                  style={inputStyle}
                  className="w-full rounded-xl border px-3 py-2 text-sm focus:outline-none"
                />
              </div>
            </div>
          )}
        </div>
      ) : (
        /* Video Editor Panel */
        <div className="space-y-4">
          {onOpenVideoStudio && (
            <button
              type="button"
              onClick={onOpenVideoStudio}
              style={{
                backgroundColor: uiTheme.softControlBg,
                borderColor: uiTheme.border,
                color: uiTheme.textPrimary,
              }}
              className="w-full flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-semibold cursor-pointer hover:opacity-90"
            >
              <span className="inline-flex items-center gap-2">
                <Film className="w-4 h-4" style={{ color: uiTheme.accent }} />
                <span>Abrir Mini Estudio de Video (pantalla completa)</span>
              </span>
              <span style={{ color: uiTheme.accent }}>Abrir</span>
            </button>
          )}

          <input
            ref={videoInputRef}
            type="file"
            accept="video/*,video/mp4,.mp4,.m4v,.mov,.webm"
            onChange={handleVideoFileChange}
            className="hidden"
          />

          {!videoObjectUrl ? (
            <button
              type="button"
              onClick={() => videoInputRef.current?.click()}
              style={{ backgroundColor: uiTheme.cardBg, borderColor: uiTheme.border }}
              className="w-full rounded-xl border border-dashed p-6 flex flex-col items-center justify-center gap-2 text-center cursor-pointer hover:opacity-85 transition-opacity"
            >
              <Video className="w-7 h-7" style={{ color: uiTheme.accent }} />
              <span className="text-sm font-semibold">Subir video MP4 para tu carta</span>
              <span className="text-xs max-w-xs" style={{ color: uiTheme.textMuted }}>
                Compatible con archivos MP4, WebM o MOV. Recorta inicio/fin, aplica filtros, espejo, bucle y velocidad.
              </span>
            </button>
          ) : (
            <div
              style={{ backgroundColor: uiTheme.cardBg, borderColor: uiTheme.border }}
              className="rounded-xl border p-4 space-y-4"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <Film className="w-4 h-4 shrink-0" style={{ color: uiTheme.accent }} />
                  <span className="text-xs font-semibold truncate">
                    {letter.videoEdits.fileName || 'Video adjunto'}
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => videoInputRef.current?.click()}
                    className="text-xs underline cursor-pointer"
                    style={{ color: uiTheme.textMuted }}
                  >
                    Cambiar
                  </button>
                  <button
                    type="button"
                    onClick={onRemoveVideo}
                    aria-label="Eliminar video"
                    className="p-1 rounded cursor-pointer hover:opacity-70"
                    style={{ color: uiTheme.textMuted }}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="overflow-hidden rounded-lg bg-black">
                <video
                  ref={previewVideoRef}
                  src={videoObjectUrl}
                  controls
                  playsInline
                  onLoadedMetadata={handleLoadedMetadata}
                  onTimeUpdate={handlePreviewTimeUpdate}
                  style={{
                    filter: videoFilterCss,
                    transform: `rotate(${letter.videoEdits.rotation ?? 0}deg) scale(${
                      (letter.videoEdits.zoom ?? 100) / 100
                    }) scaleX(${letter.videoEdits.flipHorizontal ? -1 : 1}) scaleY(${
                      letter.videoEdits.flipVertical ? -1 : 1
                    })`,
                  }}
                  className="w-full aspect-video object-contain transition-transform duration-200"
                />
              </div>

              {letter.videoEdits.duration > 1 && (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between text-xs gap-2">
                    <span className="font-medium" style={{ color: uiTheme.textMuted }}>
                      Recortar clip
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="font-mono-tabular">
                        {formatSeconds(letter.videoEdits.trimStart)} –{' '}
                        {formatSeconds(letter.videoEdits.trimEnd)}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          if (previewVideoRef.current) {
                            previewVideoRef.current.currentTime = letter.videoEdits.trimStart;
                            void previewVideoRef.current.play();
                          }
                        }}
                        style={{ backgroundColor: uiTheme.softControlBg, color: uiTheme.textPrimary }}
                        className="px-2 py-0.5 rounded text-[11px] font-medium cursor-pointer"
                      >
                        Probar tramo
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <span className="block text-[11px] mb-1" style={{ color: uiTheme.textMuted }}>
                        Inicio ({formatSeconds(letter.videoEdits.trimStart)})
                      </span>
                      <input
                        type="range"
                        min={0}
                        max={Math.max(0, letter.videoEdits.trimEnd - 1)}
                        value={letter.videoEdits.trimStart}
                        onChange={(e) => {
                          const val = Number(e.target.value);
                          updateVideoEdits({ trimStart: val });
                          if (previewVideoRef.current) previewVideoRef.current.currentTime = val;
                        }}
                        style={{ accentColor: uiTheme.accent }}
                        className="w-full cursor-pointer"
                      />
                    </div>

                    <div>
                      <span className="block text-[11px] mb-1" style={{ color: uiTheme.textMuted }}>
                        Fin ({formatSeconds(letter.videoEdits.trimEnd)})
                      </span>
                      <input
                        type="range"
                        min={Math.min(letter.videoEdits.duration, letter.videoEdits.trimStart + 1)}
                        max={letter.videoEdits.duration}
                        value={letter.videoEdits.trimEnd}
                        onChange={(e) => updateVideoEdits({ trimEnd: Number(e.target.value) })}
                        style={{ accentColor: uiTheme.accent }}
                        className="w-full cursor-pointer"
                      />
                    </div>
                  </div>
                </div>
              )}

              <div>
                <span className="block text-xs font-medium mb-2" style={{ color: uiTheme.textMuted }}>
                  Filtro de video
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {MEDIA_FILTER_PRESETS.map((fp) => {
                    const active = letter.videoEdits.filterPreset === fp.id;
                    return (
                      <button
                        key={fp.id}
                        type="button"
                        onClick={() => updateVideoEdits({ filterPreset: fp.id as MediaFilterPresetId })}
                        style={{
                          backgroundColor: active ? uiTheme.accent : uiTheme.softControlBg,
                          color: active ? '#FFFFFF' : uiTheme.textPrimary,
                        }}
                        className="px-2.5 py-1 rounded-lg text-xs font-medium cursor-pointer transition-colors"
                      >
                        {fp.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <div className="flex justify-between text-[11px] mb-1">
                    <span style={{ color: uiTheme.textMuted }}>Brillo</span>
                    <span className="font-mono-tabular">{letter.videoEdits.brightness}%</span>
                  </div>
                  <input
                    type="range"
                    min={60}
                    max={140}
                    value={letter.videoEdits.brightness}
                    onChange={(e) => updateVideoEdits({ brightness: Number(e.target.value) })}
                    style={{ accentColor: uiTheme.accent }}
                    className="w-full cursor-pointer"
                  />
                </div>
                <div>
                  <div className="flex justify-between text-[11px] mb-1">
                    <span style={{ color: uiTheme.textMuted }}>Contraste</span>
                    <span className="font-mono-tabular">{letter.videoEdits.contrast}%</span>
                  </div>
                  <input
                    type="range"
                    min={60}
                    max={140}
                    value={letter.videoEdits.contrast}
                    onChange={(e) => updateVideoEdits({ contrast: Number(e.target.value) })}
                    style={{ accentColor: uiTheme.accent }}
                    className="w-full cursor-pointer"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-[11px] mb-1">
                    <span style={{ color: uiTheme.textMuted }}>Saturación</span>
                    <span className="font-mono-tabular">{letter.videoEdits.saturation}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={180}
                    value={letter.videoEdits.saturation}
                    onChange={(e) => updateVideoEdits({ saturation: Number(e.target.value) })}
                    style={{ accentColor: uiTheme.accent }}
                    className="w-full cursor-pointer"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-[11px] mb-1">
                    <span style={{ color: uiTheme.textMuted }}>Calidez</span>
                    <span className="font-mono-tabular">{letter.videoEdits.warmth ?? 0}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={60}
                    value={letter.videoEdits.warmth ?? 0}
                    onChange={(e) => updateVideoEdits({ warmth: Number(e.target.value) })}
                    style={{ accentColor: uiTheme.accent }}
                    className="w-full cursor-pointer"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <div className="flex justify-between text-[11px] mb-1">
                    <span style={{ color: uiTheme.textMuted }}>Volumen</span>
                    <span className="font-mono-tabular">{letter.videoEdits.volume}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={letter.videoEdits.volume}
                    onChange={(e) => updateVideoEdits({ volume: Number(e.target.value) })}
                    style={{ accentColor: uiTheme.accent }}
                    className="w-full cursor-pointer"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-[11px] mb-1">
                    <span style={{ color: uiTheme.textMuted }}>Zoom</span>
                    <span className="font-mono-tabular">{letter.videoEdits.zoom ?? 100}%</span>
                  </div>
                  <input
                    type="range"
                    min={100}
                    max={140}
                    value={letter.videoEdits.zoom ?? 100}
                    onChange={(e) => updateVideoEdits({ zoom: Number(e.target.value) })}
                    style={{ accentColor: uiTheme.accent }}
                    className="w-full cursor-pointer"
                  />
                </div>

                <div>
                  <span className="block text-[11px] mb-1" style={{ color: uiTheme.textMuted }}>
                    Marco del video
                  </span>
                  <select
                    value={letter.videoEdits.frame}
                    onChange={(e) => updateVideoEdits({ frame: e.target.value as MediaFrameId })}
                    style={inputStyle}
                    className="w-full rounded-lg border px-2 py-1 text-xs focus:outline-none"
                  >
                    {MEDIA_FRAME_OPTIONS.map((fr) => (
                      <option key={fr.id} value={fr.id}>
                        {fr.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <div className="flex flex-wrap items-center gap-1">
                  <span className="text-xs mr-1" style={{ color: uiTheme.textMuted }}>
                    Velocidad:
                  </span>
                  {([0.25, 0.5, 0.75, 1, 1.25, 1.5, 2] as const).map((rate) => {
                    const locked = (rate === 0.25 || rate === 0.5 || rate === 2) && !hasProAccess;
                    const active = letter.videoEdits.playbackRate === rate && !locked;
                    return (
                      <button
                        key={rate}
                        type="button"
                        onClick={() => {
                          if (locked) {
                            onOpenPlans?.();
                            return;
                          }
                          updateVideoEdits({ playbackRate: rate });
                        }}
                        style={{
                          backgroundColor: active ? uiTheme.accent : uiTheme.softControlBg,
                          color: active ? '#FFFFFF' : uiTheme.textPrimary,
                        }}
                        className="inline-flex items-center gap-0.5 px-2 py-1 rounded-md text-xs font-mono-tabular cursor-pointer"
                        title={locked ? 'Disponible en Star Pro' : undefined}
                      >
                        {locked && <Lock className="w-2.5 h-2.5 shrink-0" />}
                        <span>{rate}x</span>
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={() =>
                    updateVideoEdits({ rotation: ((letter.videoEdits.rotation ?? 0) + 90) % 360 })
                  }
                  style={{ backgroundColor: uiTheme.softControlBg, color: uiTheme.textPrimary }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium cursor-pointer"
                >
                  <RotateCw className="w-3.5 h-3.5" />
                  <span>Rotar 90°</span>
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-4 text-xs">
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={letter.videoEdits.muted}
                    onChange={(e) => updateVideoEdits({ muted: e.target.checked })}
                    style={{ accentColor: uiTheme.accent }}
                    className="h-3.5 w-3.5"
                  />
                  <span>Silenciar</span>
                </label>

                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={letter.videoEdits.loop}
                    onChange={(e) => updateVideoEdits({ loop: e.target.checked })}
                    style={{ accentColor: uiTheme.accent }}
                    className="h-3.5 w-3.5"
                  />
                  <span>Repetir en bucle</span>
                </label>

                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={letter.videoEdits.flipHorizontal}
                    onChange={(e) => updateVideoEdits({ flipHorizontal: e.target.checked })}
                    style={{ accentColor: uiTheme.accent }}
                    className="h-3.5 w-3.5"
                  />
                  <span>Espejo H</span>
                </label>

                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(letter.videoEdits.flipVertical)}
                    onChange={(e) => updateVideoEdits({ flipVertical: e.target.checked })}
                    style={{ accentColor: uiTheme.accent }}
                    className="h-3.5 w-3.5"
                  />
                  <span>Voltear V</span>
                </label>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleCaptureVideoFrame}
                  style={{ backgroundColor: uiTheme.softControlBg, color: uiTheme.textPrimary }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer"
                >
                  <Camera className="w-3.5 h-3.5" />
                  <span>Sacar foto del fotograma</span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    updateVideoEdits({
                      ...DEFAULT_VIDEO_EDITS,
                      hasVideo: true,
                      fileName: letter.videoEdits.fileName,
                      duration: letter.videoEdits.duration,
                      trimEnd: letter.videoEdits.duration,
                    })
                  }
                  className="inline-flex items-center gap-1.5 text-xs cursor-pointer hover:underline"
                  style={{ color: uiTheme.textMuted }}
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Restablecer video</span>
                </button>
              </div>

              <div>
                <label htmlFor="field-caption-video" className="block text-xs font-medium mb-1.5" style={{ color: uiTheme.textMuted }}>
                  Título o descripción del video
                </label>
                <input
                  id="field-caption-video"
                  type="text"
                  value={letter.videoEdits.caption}
                  onChange={(e) => updateVideoEdits({ caption: e.target.value })}
                  placeholder="Momento especial..."
                  style={inputStyle}
                  className="w-full rounded-xl border px-3 py-2 text-sm focus:outline-none"
                />
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
