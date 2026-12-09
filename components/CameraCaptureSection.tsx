import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  Check,
  Download,
  FlipHorizontal2,
  ImagePlus,
  RefreshCw,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Timer,
  Trash2,
} from 'lucide-react';
import {
  MEDIA_ASPECT_OPTIONS,
  MEDIA_FILTER_PRESETS,
  resolveStudioTheme,
} from '../data/presets';
import {
  CustomStudioColors,
  MediaAspectId,
  MediaFilterPresetId,
  StudioThemeId,
} from '../types/letter';
import {
  requestCameraPermission,
  requestStoragePermission,
  triggerAndroidNativePermissions,
} from '../utils/permissionsAndNotifications';
import { buildCssFilterString, compressImageFileToDataUrl } from '../utils/share';

interface CapturedShot {
  id: string;
  dataUrl: string;
  aspect: MediaAspectId;
  filterPreset: MediaFilterPresetId;
  takenAt: string;
}

interface CameraCaptureSectionProps {
  studioThemeId: StudioThemeId;
  customColors: CustomStudioColors;
  onUsePhotoInLetter: (dataUrl: string, goToPhotoEditor?: boolean) => void;
  onOpenPermissions?: () => void;
}

export const CameraCaptureSection: React.FC<CameraCaptureSectionProps> = ({
  studioThemeId,
  customColors,
  onUsePhotoInLetter,
  onOpenPermissions,
}) => {
  const uiTheme = resolveStudioTheme(studioThemeId, customColors);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fallbackInputRef = useRef<HTMLInputElement | null>(null);

  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('user');
  const [mirror, setMirror] = useState<boolean>(true);
  const [filterPreset, setFilterPreset] = useState<MediaFilterPresetId>('original');
  const [aspect, setAspect] = useState<MediaAspectId>('4:3');
  const [timerSec, setTimerSec] = useState<0 | 3 | 5>(0);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [flashActive, setFlashActive] = useState(false);

  const [cameraState, setCameraState] = useState<'starting' | 'ready' | 'error'>('starting');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [shots, setShots] = useState<CapturedShot[]>([]);
  const [appliedShotId, setAppliedShotId] = useState<string | null>(null);

  const stopStream = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
  };

  const startCamera = async (mode: 'user' | 'environment') => {
    stopStream();
    setCameraState('starting');
    setCameraError(null);

    triggerAndroidNativePermissions();

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraState('error');
      setCameraError('Este navegador no permite acceso directo a cámara. Puedes subir una foto manualmente.');
      return;
    }

    try {
      void requestStoragePermission();
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: mode },
          width: { ideal: 1280 },
          height: { ideal: 960 },
        },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => {});
      }
      setCameraState('ready');
    } catch {
      setCameraState('error');
      setCameraError(
        'No se pudo iniciar la cámara (permiso denegado o cámara ocupada). Revisa los permisos o sube una foto.'
      );
    }
  };

  useEffect(() => {
    void startCamera(facingMode);
    return () => {
      stopStream();
    };
  }, [facingMode]);

  const captureFrameNow = () => {
    const video = videoRef.current;
    if (!video || video.videoWidth === 0 || video.videoHeight === 0) return;

    const targetRatio =
      aspect === '1:1'
        ? 1
        : aspect === '16:9'
        ? 16 / 9
        : aspect === '3:4'
        ? 3 / 4
        : 4 / 3;

    const maxDim = 760;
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
    if (!ctx) return;

    ctx.save();
    ctx.filter = buildCssFilterString(filterPreset, 100, 100, 100);
    const scale = Math.max(outW / video.videoWidth, outH / video.videoHeight);
    ctx.translate(outW / 2, outH / 2);
    if (mirror) {
      ctx.scale(-1, 1);
    }
    ctx.drawImage(
      video,
      (-video.videoWidth * scale) / 2,
      (-video.videoHeight * scale) / 2,
      video.videoWidth * scale,
      video.videoHeight * scale
    );
    ctx.restore();

    const dataUrl = canvas.toDataURL('image/jpeg', 0.84);
    const shot: CapturedShot = {
      id: `shot-${Date.now()}`,
      dataUrl,
      aspect,
      filterPreset,
      takenAt: new Date().toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' }),
    };

    setFlashActive(true);
    window.setTimeout(() => setFlashActive(false), 180);
    setShots((prev) => [shot, ...prev]);
  };

  const handleShutterClick = () => {
    if (cameraState !== 'ready' || countdown !== null) return;
    if (timerSec === 0) {
      captureFrameNow();
      return;
    }

    let remaining = timerSec;
    setCountdown(remaining);
    const intervalId = window.setInterval(() => {
      remaining -= 1;
      if (remaining <= 0) {
        window.clearInterval(intervalId);
        setCountdown(null);
        captureFrameNow();
      } else {
        setCountdown(remaining);
      }
    }, 1000);
  };

  const handleFallbackUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageFileToDataUrl(file);
      const shot: CapturedShot = {
        id: `shot-${Date.now()}`,
        dataUrl,
        aspect,
        filterPreset,
        takenAt: new Date().toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' }),
      };
      setShots((prev) => [shot, ...prev]);
    } finally {
      e.target.value = '';
    }
  };

  const handleDownloadShot = (shot: CapturedShot) => {
    const a = document.createElement('a');
    a.href = shot.dataUrl;
    a.download = `foto-studios-star-${shot.id}.jpg`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const aspectClass =
    MEDIA_ASPECT_OPTIONS.find((a) => a.id === aspect)?.cssClass ?? 'aspect-[4/3]';
  const liveFilter = buildCssFilterString(filterPreset, 100, 100, 100);

  return (
    <div
      style={{ backgroundColor: uiTheme.appBg, color: uiTheme.textPrimary }}
      className="min-h-[calc(100vh-65px)] w-full px-6 py-8 lg:py-10"
    >
      <div className="mx-auto max-w-[1260px] space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-medium tracking-widest uppercase" style={{ color: uiTheme.textMuted }}>
              Estudio fotográfico integrado
            </p>
            <h1 className="font-editorial text-3xl sm:text-4xl font-semibold tracking-tight mt-1">
              Toma de imágenes para tu carta
            </h1>
            <p className="text-sm mt-1" style={{ color: uiTheme.textMuted }}>
              Captura retratos o recuerdos al instante con filtros en vivo e insértalos directo en tu sobre.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {onOpenPermissions && (
              <button
                type="button"
                onClick={onOpenPermissions}
                style={{
                  backgroundColor: uiTheme.cardBg,
                  borderColor: uiTheme.border,
                  color: uiTheme.textPrimary,
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-medium cursor-pointer hover:opacity-85"
              >
                <ShieldCheck className="w-4 h-4" style={{ color: uiTheme.accent }} />
                <span>Permisos</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => fallbackInputRef.current?.click()}
              style={{
                backgroundColor: uiTheme.cardBg,
                borderColor: uiTheme.border,
                color: uiTheme.textPrimary,
              }}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-medium cursor-pointer hover:opacity-85"
            >
              <ImagePlus className="w-4 h-4" />
              <span>Importar desde galería</span>
            </button>
            <input
              ref={fallbackInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handleFallbackUpload}
              className="hidden"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Viewfinder Column */}
          <div
            style={{ backgroundColor: uiTheme.panelBg, borderColor: uiTheme.border }}
            className="lg:col-span-7 rounded-2xl border p-5 space-y-4 shadow-sm"
          >
            {/* Camera Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setFacingMode((m) => (m === 'user' ? 'environment' : 'user'))}
                  style={{ backgroundColor: uiTheme.softControlBg }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>{facingMode === 'user' ? 'Cámara frontal' : 'Cámara trasera'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setMirror((v) => !v)}
                  style={{
                    backgroundColor: mirror ? uiTheme.accent : uiTheme.softControlBg,
                    color: mirror ? '#FFFFFF' : uiTheme.textPrimary,
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer"
                >
                  <FlipHorizontal2 className="w-3.5 h-3.5" />
                  <span>Espejo</span>
                </button>
              </div>

              <div className="flex items-center gap-1.5">
                <Timer className="w-3.5 h-3.5" style={{ color: uiTheme.textMuted }} />
                {([0, 3, 5] as const).map((sec) => (
                  <button
                    key={sec}
                    type="button"
                    onClick={() => setTimerSec(sec)}
                    style={{
                      backgroundColor: timerSec === sec ? uiTheme.accent : uiTheme.softControlBg,
                      color: timerSec === sec ? '#FFFFFF' : uiTheme.textPrimary,
                    }}
                    className="px-2.5 py-1 rounded-lg text-xs font-mono-tabular font-medium cursor-pointer"
                  >
                    {sec === 0 ? 'Directo' : `${sec}s`}
                  </button>
                ))}
              </div>
            </div>

            {/* Live Video Viewfinder */}
            <div className="relative overflow-hidden rounded-xl bg-[#111214] flex items-center justify-center">
              <div className={`relative w-full max-h-[460px] overflow-hidden ${aspectClass}`}>
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  style={{
                    filter: liveFilter,
                    transform: mirror ? 'scaleX(-1)' : 'none',
                  }}
                  className="w-full h-full object-cover"
                />

                {cameraState !== 'ready' && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-[#15171B]/90 p-6 text-center text-white">
                    <Camera className="w-8 h-8 opacity-75" />
                    <p className="text-sm font-medium max-w-sm">
                      {cameraState === 'starting'
                        ? 'Activando cámara...'
                        : cameraError || 'Cámara no disponible'}
                    </p>
                    {cameraState === 'error' && (
                      <div className="flex flex-wrap justify-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={async () => {
                            await requestCameraPermission();
                            await startCamera(facingMode);
                          }}
                          style={{ backgroundColor: uiTheme.accent }}
                          className="px-3.5 py-1.5 rounded-lg text-xs font-semibold text-white cursor-pointer"
                        >
                          Solicitar cámara y reintentar
                        </button>
                        <button
                          type="button"
                          onClick={() => fallbackInputRef.current?.click()}
                          className="px-3.5 py-1.5 rounded-lg text-xs font-medium bg-white/15 text-white cursor-pointer"
                        >
                          Subir foto manual
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {countdown !== null && (
                  <div className="absolute inset-0 flex items-center justify-center bg-black/35">
                    <span className="font-editorial text-7xl font-bold text-white drop-shadow-lg">
                      {countdown}
                    </span>
                  </div>
                )}

                {flashActive && <div className="absolute inset-0 bg-white/85 pointer-events-none" />}
              </div>
            </div>

            {/* Aspect & Filter Strip */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-medium" style={{ color: uiTheme.textMuted }}>
                  Formato del encuadre
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {MEDIA_ASPECT_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setAspect(opt.id)}
                      style={{
                        backgroundColor: aspect === opt.id ? uiTheme.accent : uiTheme.softControlBg,
                        color: aspect === opt.id ? '#FFFFFF' : uiTheme.textPrimary,
                      }}
                      className="px-2.5 py-1 rounded-lg text-xs font-medium cursor-pointer"
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <span className="block text-xs font-medium mb-1.5" style={{ color: uiTheme.textMuted }}>
                  Filtro en vivo
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {MEDIA_FILTER_PRESETS.map((fp) => (
                    <button
                      key={fp.id}
                      type="button"
                      onClick={() => setFilterPreset(fp.id)}
                      style={{
                        backgroundColor:
                          filterPreset === fp.id ? uiTheme.accent : uiTheme.softControlBg,
                        color: filterPreset === fp.id ? '#FFFFFF' : uiTheme.textPrimary,
                      }}
                      className="px-2.5 py-1 rounded-lg text-xs font-medium cursor-pointer"
                    >
                      {fp.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Shutter Button */}
            <div className="pt-2 flex justify-center">
              <button
                type="button"
                disabled={cameraState !== 'ready' || countdown !== null}
                onClick={handleShutterClick}
                style={{ backgroundColor: uiTheme.accent }}
                className="inline-flex items-center gap-2.5 px-7 py-3.5 rounded-full text-sm font-semibold text-white shadow-md transition-transform active:scale-95 disabled:opacity-45 cursor-pointer"
              >
                <Camera className="w-5 h-5" />
                <span>{countdown !== null ? `Capturando en ${countdown}...` : 'Tomar fotografía'}</span>
              </button>
            </div>
          </div>

          {/* Captured Shots Gallery */}
          <div
            style={{ backgroundColor: uiTheme.panelBg, borderColor: uiTheme.border }}
            className="lg:col-span-5 rounded-2xl border p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-sm font-semibold">Carrete de capturas</h2>
                <p className="text-xs mt-0.5" style={{ color: uiTheme.textMuted }}>
                  Elige cualquier foto para insertarla o editarla en tu carta.
                </p>
              </div>
              <span className="font-mono-tabular text-xs" style={{ color: uiTheme.textMuted }}>
                {shots.length} {shots.length === 1 ? 'foto' : 'fotos'}
              </span>
            </div>

            {shots.length === 0 ? (
              <div
                style={{ backgroundColor: uiTheme.cardBg, borderColor: uiTheme.border }}
                className="rounded-xl border border-dashed p-8 text-center space-y-2"
              >
                <Sparkles className="w-6 h-6 mx-auto opacity-60" style={{ color: uiTheme.accent }} />
                <p className="text-sm font-medium">Aún no has tomado fotografías</p>
                <p className="text-xs" style={{ color: uiTheme.textMuted }}>
                  Pulsa «Tomar fotografía» o importa una imagen para verla aquí.
                </p>
              </div>
            ) : (
              <div className="space-y-3 max-h-[560px] overflow-y-auto studio-scroll pr-1">
                {shots.map((shot) => {
                  const isApplied = appliedShotId === shot.id;
                  return (
                    <div
                      key={shot.id}
                      style={{ backgroundColor: uiTheme.cardBg, borderColor: uiTheme.border }}
                      className="rounded-xl border p-3 space-y-3"
                    >
                      <img
                        src={shot.dataUrl}
                        alt={`Captura ${shot.takenAt}`}
                        className="w-full max-h-60 object-cover rounded-lg"
                      />

                      <div className="flex items-center justify-between text-xs" style={{ color: uiTheme.textMuted }}>
                        <span className="font-mono-tabular">
                          {shot.takenAt} · {shot.aspect}
                        </span>
                        <button
                          type="button"
                          onClick={() => setShots((prev) => prev.filter((s) => s.id !== shot.id))}
                          aria-label="Eliminar foto del carrete"
                          className="p-1 hover:opacity-75 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setAppliedShotId(shot.id);
                            onUsePhotoInLetter(shot.dataUrl, false);
                          }}
                          style={{ backgroundColor: uiTheme.accent }}
                          className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold text-white cursor-pointer hover:opacity-90"
                        >
                          {isApplied ? <Check className="w-3.5 h-3.5" /> : <Sparkles className="w-3.5 h-3.5" />}
                          <span>{isApplied ? 'Añadida' : 'Usar en la carta'}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => onUsePhotoInLetter(shot.dataUrl, true)}
                          style={{ backgroundColor: uiTheme.softControlBg, color: uiTheme.textPrimary }}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium cursor-pointer"
                        >
                          <SlidersHorizontal className="w-3.5 h-3.5" />
                          <span>Retocar</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleDownloadShot(shot)}
                          style={{ borderColor: uiTheme.border, color: uiTheme.textMuted }}
                          className="inline-flex items-center justify-center px-2.5 py-2 rounded-lg border text-xs cursor-pointer"
                          aria-label="Descargar fotografía"
                        >
                          <Download className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
