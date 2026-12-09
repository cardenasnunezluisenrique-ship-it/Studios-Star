import React, { useEffect, useRef, useState } from 'react';
import { User } from 'firebase/auth';
import {
  Bookmark,
  Camera,
  Check,
  Clapperboard,
  Crop,
  Crown,
  Download,
  Eye,
  Film,
  FlipHorizontal2,
  FlipVertical2,
  Gamepad2,
  Grid,
  Loader2,
  Lock,
  Mic,
  MicOff,
  Monitor,
  Pause,
  Play,
  Plus,
  RotateCcw,
  RotateCw,
  Scissors,
  Send,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
  Sparkles,
  Square,
  Subtitles,
  Trash2,
  Type,
  Upload,
  Video,
  Volume2,
  VolumeX,
  Wand2,
  X,
} from 'lucide-react';
import {
  DEFAULT_VIDEO_EDITS,
  MEDIA_ASPECT_OPTIONS,
  MEDIA_FILTER_PRESETS,
  MEDIA_FRAME_OPTIONS,
  resolveStudioTheme,
  VIDEO_QUICK_PRESETS,
} from '../data/presets';
import {
  CustomStudioColors,
  LetterData,
  MediaFilterPresetId,
  MediaFrameId,
  OverlayTextPositionId,
  StudioThemeId,
  VideoAspectId,
  VideoEditSettings,
  VideoOverlayStyleId,
  VideoTimedCaption,
  VideoTimelineMarker,
} from '../types/letter';
import {
  getCurrentMonthKey,
  hasPlanAccess,
  PlanId,
  STUDIO_PLAN_LIST,
  STUDIO_PLANS,
} from '../data/plans';
import {
  recordAiVideoGenerated,
  saveLocalAiVideoCount,
} from '../utils/cloudLetters';
import { buildCssFilterString } from '../utils/share';

type VideoStudioTab =
  | 'crear_ia'
  | 'captura'
  | 'recorte'
  | 'color'
  | 'encuadre'
  | 'sonido'
  | 'texto';
type AiVideoAspect = '16:9' | '1:1' | '3:4';

interface AiVideoStoryboardScene {
  caption: string;
  skyTop: string;
  skyBottom: string;
  accentHex: string;
  glowHex: string;
}

interface AiVideoStoryboard {
  title: string;
  particleType: string;
  cameraMotion: string;
  durationSeconds: number;
  width: number;
  height: number;
  scenes: AiVideoStoryboardScene[];
  openingSvg: string;
  closingSvg: string;
}

interface GeneratedAiVideoHistoryItem {
  id: string;
  title: string;
  prompt: string;
  durationSeconds: number;
  file: File;
}

const AI_VIDEO_STYLES = [
  'Cinematográfico cálido',
  'Acuarela en movimiento',
  'Nocturno estelar',
  'Romántico vintage',
] as const;

const AI_VIDEO_PROMPT_IDEAS = [
  'Atardecer dorado en el océano con velero iluminado',
  'Jardín secreto de rosas bajo luz de luna y luciérnagas',
  'Lluvia suave de pétalos de cerezo frente a una ventana cálida',
  'Montañas tranquilas bajo aurora boreal y estrellas brillantes',
] as const;

function loadSvgAsImage(svgMarkup: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const blob = new Blob([svgMarkup], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('No se pudo cargar la escena visual para renderizar el video.'));
    };
    img.src = url;
  });
}

async function synthesizeStoryboardToWebm(
  storyboard: AiVideoStoryboard,
  includeSubtitles: boolean,
  withWatermark: boolean,
  onProgress: (pct: number) => void,
  captureFps: 30 | 60 = 30,
  videoBitsPerSecond = 2_200_000
): Promise<File> {
  if (typeof MediaRecorder === 'undefined' || !HTMLCanvasElement.prototype.captureStream) {
    throw new Error('Tu navegador no admite sintetizar video WebM desde el lienzo.');
  }

  const [openingImg, closingImg] = await Promise.all([
    loadSvgAsImage(storyboard.openingSvg),
    loadSvgAsImage(storyboard.closingSvg),
  ]);

  const canvas = document.createElement('canvas');
  canvas.width = storyboard.width;
  canvas.height = storyboard.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('No se pudo inicializar el motor gráfico de video.');
  }

  const durationMs = Math.max(4000, Math.min(60000, storyboard.durationSeconds * 1000));
  const stream = canvas.captureStream(captureFps);
  const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
    ? 'video/webm;codecs=vp9'
    : MediaRecorder.isTypeSupported('video/webm')
    ? 'video/webm'
    : '';
  const recorder = mimeType
    ? new MediaRecorder(stream, { mimeType, videoBitsPerSecond })
    : new MediaRecorder(stream, { videoBitsPerSecond });
  const chunks: Blob[] = [];
  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) {
      chunks.push(ev.data);
    }
  };

  // Pre-seed deterministic particles
  const particles = Array.from({ length: 34 }, (_, idx) => {
    const seedA = ((idx * 97 + 13) % 100) / 100;
    const seedB = ((idx * 53 + 29) % 100) / 100;
    const seedC = ((idx * 71 + 7) % 100) / 100;
    return {
      baseX: seedA * storyboard.width,
      baseY: seedB * storyboard.height,
      size: 2.5 + seedC * 5.5,
      speed: 0.4 + seedA * 0.9,
      phase: seedB * Math.PI * 2,
      drift: (seedC - 0.5) * 40,
    };
  });

  return new Promise<File>((resolve, reject) => {
    recorder.onerror = () => {
      reject(new Error('Ocurrió un error al codificar el video con IA.'));
    };

    recorder.onstop = () => {
      if (chunks.length === 0) {
        reject(new Error('No se capturaron fotogramas de video.'));
        return;
      }
      const blob = new Blob(chunks, { type: recorder.mimeType || 'video/webm' });
      const safeName = storyboard.title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 28);
      const file = new File(
        [blob],
        `video-ia-${safeName || 'incognit'}-${Date.now()}.webm`,
        { type: blob.type || 'video/webm' }
      );
      onProgress(100);
      resolve(file);
    };

    const drawFrame = (progress: number) => {
      const w = storyboard.width;
      const h = storyboard.height;
      const scenes = storyboard.scenes;
      const sceneIdx = Math.min(scenes.length - 1, Math.floor(progress * scenes.length));
      const activeScene = scenes[sceneIdx] || scenes[0];

      ctx.clearRect(0, 0, w, h);

      // Compute Ken Burns camera transform
      let scale = 1.06;
      let offsetX = 0;
      let offsetY = 0;
      if (storyboard.cameraMotion === 'zoom_in') {
        scale = 1.0 + progress * 0.12;
      } else if (storyboard.cameraMotion === 'pan_right') {
        scale = 1.1;
        offsetX = (0.5 - progress) * (w * 0.06);
      } else if (storyboard.cameraMotion === 'pan_left') {
        scale = 1.1;
        offsetX = (progress - 0.5) * (w * 0.06);
      } else {
        scale = 1.08;
        offsetY = (0.5 - progress) * (h * 0.06);
      }

      const drawLayer = (img: HTMLImageElement, alpha: number) => {
        if (alpha <= 0.005) return;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(w / 2 + offsetX, h / 2 + offsetY);
        ctx.scale(scale, scale);
        ctx.drawImage(img, -w / 2, -h / 2, w, h);
        ctx.restore();
      };

      // Smooth crossfade from opening scene to closing scene
      const blendStart = 0.35;
      const blendEnd = 0.72;
      const closeAlpha =
        progress <= blendStart
          ? 0
          : progress >= blendEnd
          ? 1
          : (progress - blendStart) / (blendEnd - blendStart);

      drawLayer(openingImg, 1 - closeAlpha * 0.95);
      drawLayer(closingImg, closeAlpha);

      // Subtle pulsing atmospheric glow tint
      const pulse = 0.08 + 0.07 * Math.sin(progress * Math.PI * 3);
      const glowGrad = ctx.createRadialGradient(w * 0.5, h * 0.42, w * 0.05, w * 0.5, h * 0.5, w * 0.68);
      glowGrad.addColorStop(0, `${activeScene.glowHex}26`);
      glowGrad.addColorStop(1, 'rgba(0,0,0,0.32)');
      ctx.save();
      ctx.globalAlpha = Math.min(1, 0.75 + pulse);
      ctx.fillStyle = glowGrad;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();

      // Animated atmospheric particles
      ctx.save();
      for (const p of particles) {
        let px = (p.baseX + Math.sin(progress * Math.PI * 2 * p.speed + p.phase) * p.drift + w) % w;
        let py: number;
        if (storyboard.particleType === 'petals' || storyboard.particleType === 'snow') {
          py = (p.baseY + progress * h * p.speed) % h;
        } else {
          py = (p.baseY - progress * h * p.speed * 0.7 + h * 2) % h;
        }
        const twinkle = 0.35 + 0.65 * Math.abs(Math.sin(progress * Math.PI * 4 + p.phase));
        ctx.globalAlpha = twinkle * 0.78;
        ctx.fillStyle =
          storyboard.particleType === 'petals'
            ? activeScene.accentHex
            : storyboard.particleType === 'snow'
            ? '#FFFFFF'
            : activeScene.glowHex;

        ctx.beginPath();
        if (storyboard.particleType === 'petals') {
          ctx.ellipse(px, py, p.size * 1.1, p.size * 0.55, progress * 4 + p.phase, 0, Math.PI * 2);
        } else {
          ctx.arc(px, py, p.size * 0.65, 0, Math.PI * 2);
        }
        ctx.fill();
      }
      ctx.restore();

      // Optional editorial subtitles per chapter
      if (includeSubtitles && activeScene?.caption) {
        const segLen = 1 / scenes.length;
        const segLocal = (progress - sceneIdx * segLen) / segLen;
        const captionAlpha = Math.min(1, segLocal * 5) * Math.min(1, (1 - segLocal) * 5);
        if (captionAlpha > 0.03) {
          ctx.save();
          ctx.globalAlpha = Math.max(0, Math.min(1, captionAlpha));
          const barGrad = ctx.createLinearGradient(0, h * 0.76, 0, h);
          barGrad.addColorStop(0, 'rgba(0,0,0,0)');
          barGrad.addColorStop(1, 'rgba(0,0,0,0.68)');
          ctx.fillStyle = barGrad;
          ctx.fillRect(0, h * 0.76, w, h * 0.24);

          ctx.font = `italic 600 ${Math.max(18, Math.round(h * 0.044))}px Georgia, serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'bottom';
          ctx.fillStyle = '#FFFFFF';
          ctx.shadowColor = 'rgba(0,0,0,0.85)';
          ctx.shadowBlur = 10;
          ctx.fillText(activeScene.caption, w / 2, h - Math.max(20, h * 0.045), w - 56);
          ctx.restore();
        }
      }

      // Plan Básico includes Studios Star watermark
      if (withWatermark) {
        ctx.save();
        const pad = Math.max(14, Math.round(w * 0.018));
        const fontSize = Math.max(12, Math.round(h * 0.024));
        ctx.font = `600 ${fontSize}px system-ui, -apple-system, sans-serif`;
        const label = 'Studios Star · Básico 720p';
        const textW = ctx.measureText(label).width;
        const boxW = textW + 18;
        const boxH = fontSize + 12;
        ctx.fillStyle = 'rgba(0,0,0,0.45)';
        ctx.fillRect(w - boxW - pad, pad, boxW, boxH);
        ctx.fillStyle = 'rgba(255,255,255,0.9)';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, w - pad - boxW / 2, pad + boxH / 2);
        ctx.restore();
      }
    };

    drawFrame(0);
    recorder.start(200);
    const startTime = performance.now();

    const step = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / durationMs);
      drawFrame(progress);
      onProgress(Math.min(98, Math.round(progress * 100)));

      if (progress < 1) {
        requestAnimationFrame(step);
      } else {
        window.setTimeout(() => {
          if (recorder.state !== 'inactive') {
            recorder.stop();
          }
        }, 120);
      }
    };

    requestAnimationFrame(step);
  });
}

interface VideoStudioSectionProps {
  studioThemeId: StudioThemeId;
  customColors: CustomStudioColors;
  letter: LetterData;
  onUpdateVideoEdits: (patch: Partial<VideoEditSettings>) => void;
  videoObjectUrl: string | null;
  onUploadVideo: (file: File) => Promise<void> | void;
  onRemoveVideo: () => Promise<void> | void;
  onUseFrameAsPhoto: (dataUrl: string, goToPhotoEditor?: boolean) => void;
  onApplyToLetter: () => void;
  user: User | null;
  planId: PlanId;
  isAdmin?: boolean;
  aiVideosUsed: number;
  aiStyleProfile?: string;
  onSaveAiStyleProfile?: (style: string) => Promise<void>;
  onOpenPlans: () => void;
  onAiVideoCreated: (nextCount: number) => void;
}

function formatSeconds(sec: number): string {
  const safe = Math.max(0, Math.floor(sec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

function formatTimecode(sec: number): string {
  const safe = Math.max(0, sec);
  const m = Math.floor(safe / 60);
  const s = Math.floor(safe % 60);
  const tenths = Math.floor((safe - Math.floor(safe)) * 10);
  return `${m}:${s.toString().padStart(2, '0')}.${tenths}`;
}

function computeVideoFadeBlackAlpha(
  timeSec: number,
  edits: VideoEditSettings,
  fallbackDuration: number
): number {
  const startSec = edits.trimStart || 0;
  const endSec = edits.trimEnd > startSec ? edits.trimEnd : fallbackDuration;
  const fadeIn = Math.max(0, edits.fadeInVideo ?? 0);
  const fadeOut = Math.max(0, edits.fadeOutVideo ?? 0);
  let visibility = 1;
  if (fadeIn > 0.05) {
    const into = timeSec - startSec;
    if (into >= 0 && into < fadeIn) {
      visibility = Math.min(visibility, Math.max(0, into / fadeIn));
    }
  }
  if (fadeOut > 0.05 && endSec > startSec) {
    const rem = endSec - timeSec;
    if (rem >= 0 && rem < fadeOut) {
      visibility = Math.min(visibility, Math.max(0, rem / fadeOut));
    }
  }
  return Math.max(0, Math.min(1, 1 - visibility));
}

function findActiveTimedCaption(
  timeSec: number,
  captions?: VideoTimedCaption[]
): VideoTimedCaption | null {
  if (!captions || captions.length === 0) return null;
  for (const cap of captions) {
    if (cap.text.trim() && timeSec >= cap.startSec && timeSec <= cap.endSec) {
      return cap;
    }
  }
  return null;
}

export const VideoStudioSection: React.FC<VideoStudioSectionProps> = ({
  studioThemeId,
  customColors,
  letter,
  onUpdateVideoEdits,
  videoObjectUrl,
  onUploadVideo,
  onRemoveVideo,
  onUseFrameAsPhoto,
  onApplyToLetter,
  user,
  planId,
  isAdmin = false,
  aiVideosUsed,
  aiStyleProfile = '',
  onSaveAiStyleProfile,
  onOpenPlans,
  onAiVideoCreated,
}) => {
  const uiTheme = resolveStudioTheme(studioThemeId, customColors);
  const edits = letter.videoEdits;
  const effectivePlanId: PlanId = isAdmin ? 'elite' : planId;
  const activePlan = STUDIO_PLANS[effectivePlanId];
  const hasProAccess = hasPlanAccess(planId, 'pro', isAdmin);
  const hasEliteAccess = hasPlanAccess(planId, 'elite', isAdmin);
  const monthlyLimit = activePlan.monthlyVideoLimit;

  const [activeTab, setActiveTab] = useState<VideoStudioTab>(
    videoObjectUrl ? 'recorte' : 'crear_ia'
  );
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // AI Video Creator State (Plan v3.0 monthly quota)
  const [aiVideoPrompt, setAiVideoPrompt] = useState('');
  const [aiVideoStyle, setAiVideoStyle] = useState<string>(AI_VIDEO_STYLES[0]);
  const [aiVideoAspect, setAiVideoAspect] = useState<AiVideoAspect>('16:9');
  const [aiVideoDuration, setAiVideoDuration] = useState<5 | 7 | 9 | 15>(7);
  const [aiIncludeSubtitles, setAiIncludeSubtitles] = useState(true);
  const [aiVideoPhase, setAiVideoPhase] = useState<'idle' | 'scripting' | 'rendering'>('idle');
  const [aiRenderProgress, setAiRenderProgress] = useState(0);
  const [aiVideoError, setAiVideoError] = useState<string | null>(null);
  const [quotaUsed, setQuotaUsed] = useState<number>(aiVideosUsed);
  const [aiVideoHistory, setAiVideoHistory] = useState<GeneratedAiVideoHistoryItem[]>([]);
  const [styleDraft, setStyleDraft] = useState(aiStyleProfile);
  const [savingStyle, setSavingStyle] = useState(false);

  // Webcam quick video recorder
  const [isRecording, setIsRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const recordVideoRef = useRef<HTMLVideoElement | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const recordChunksRef = useRef<Blob[]>([]);
  const recordTimerRef = useRef<number | null>(null);

  // Game / Screen Clip Capture State
  const [isGameCapturing, setIsGameCapturing] = useState(false);
  const [gameCapturePaused, setGameCapturePaused] = useState(false);
  const [gameCaptureSeconds, setGameCaptureSeconds] = useState(0);
  const [gameCaptureFps, setGameCaptureFps] = useState<30 | 60>(() => (hasProAccess ? 60 : 30));
  const [gameCaptureMic, setGameCaptureMic] = useState(true);

  useEffect(() => {
    if (!hasProAccess && gameCaptureFps === 60) {
      setGameCaptureFps(30);
    }
  }, [hasProAccess, gameCaptureFps]);
  const gamePreviewRef = useRef<HTMLVideoElement | null>(null);
  const gameDisplayStreamRef = useRef<MediaStream | null>(null);
  const gameMicStreamRef = useRef<MediaStream | null>(null);
  const gameAudioCtxRef = useRef<AudioContext | null>(null);
  const gameRecorderRef = useRef<MediaRecorder | null>(null);
  const gameChunksRef = useRef<Blob[]>([]);
  const gameTimerRef = useRef<number | null>(null);

  // Live Web Audio EQ, Gain & Peak Analyser on clip preview
  const clipAudioCtxRef = useRef<AudioContext | null>(null);
  const clipSourceConnectedRef = useRef<boolean>(false);
  const clipGainNodeRef = useRef<GainNode | null>(null);
  const clipBassNodeRef = useRef<BiquadFilterNode | null>(null);
  const clipTrebleNodeRef = useRef<BiquadFilterNode | null>(null);
  const clipAnalyserRef = useRef<AnalyserNode | null>(null);

  // Expanded Editor Stage & Multi-Track State
  const [compareOriginal, setCompareOriginal] = useState(false);
  const [showRuleOfThirds, setShowRuleOfThirds] = useState(false);
  const [audioMeterLevel, setAudioMeterLevel] = useState(0);
  const [newMarkerLabel, setNewMarkerLabel] = useState('');
  const [newSubText, setNewSubText] = useState('');
  const [newSubDuration, setNewSubDuration] = useState(3);

  // Export edited clip
  const [exportingClip, setExportingClip] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const exportCancelledRef = useRef(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const showNotice = (msg: string) => {
    setNoticeMsg(msg);
    window.setTimeout(() => setNoticeMsg(null), 2800);
  };

  useEffect(() => {
    setStyleDraft(aiStyleProfile);
  }, [aiStyleProfile]);

  useEffect(() => {
    setQuotaUsed((prev) => Math.max(prev, aiVideosUsed));
  }, [aiVideosUsed]);

  useEffect(() => {
    if (!user || !user.emailVerified) return;
    let cancelled = false;
    const monthKey = getCurrentMonthKey();
    user
      .getIdToken()
      .then((token) =>
        fetch(
          `/api/ai/video-quota?planId=${encodeURIComponent(planId)}&knownUsed=${encodeURIComponent(String(aiVideosUsed))}`,
          {
            headers: { Authorization: `Bearer ${token}` },
          }
        )
      )
      .then(async (res) => {
        if (!res.ok) return null;
        return (await res.json()) as { used?: number };
      })
      .then((data) => {
        if (cancelled || !data || typeof data.used !== 'number') return;
        const merged =
          monthlyLimit === null
            ? Math.max(aiVideosUsed, data.used)
            : Math.max(aiVideosUsed, Math.min(monthlyLimit, data.used));
        setQuotaUsed(merged);
        saveLocalAiVideoCount(user.uid, merged, monthKey);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [user, aiVideosUsed, planId, monthlyLimit]);

  useEffect(() => {
    return () => {
      exportCancelledRef.current = true;
      if (recordTimerRef.current) window.clearInterval(recordTimerRef.current);
      if (mediaStreamRef.current) {
        mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      }
      if (gameTimerRef.current) window.clearInterval(gameTimerRef.current);
      if (gameDisplayStreamRef.current) {
        gameDisplayStreamRef.current.getTracks().forEach((t) => t.stop());
      }
      if (gameMicStreamRef.current) {
        gameMicStreamRef.current.getTracks().forEach((t) => t.stop());
      }
      if (gameAudioCtxRef.current) {
        void gameAudioCtxRef.current.close().catch(() => {});
      }
      if (clipAudioCtxRef.current) {
        void clipAudioCtxRef.current.close().catch(() => {});
      }
    };
  }, []);

  useEffect(() => {
    const vid = videoRef.current;
    if (!vid) return;
    vid.muted = edits.muted;
    vid.volume = Math.max(0, Math.min(1, (edits.volume ?? 85) / 100));
    vid.playbackRate = edits.playbackRate;
    vid.loop = edits.loop;

    if (videoObjectUrl?.startsWith('blob:') && !clipSourceConnectedRef.current && typeof window !== 'undefined') {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        try {
          const ctx = new AudioCtx();
          const source = ctx.createMediaElementSource(vid);
          const bass = ctx.createBiquadFilter();
          bass.type = 'lowshelf';
          bass.frequency.value = 140;

          const treble = ctx.createBiquadFilter();
          treble.type = 'highshelf';
          treble.frequency.value = 4800;

          const gain = ctx.createGain();
          gain.gain.value = (edits.audioGain ?? 100) / 100;

          const analyser = ctx.createAnalyser();
          analyser.fftSize = 64;

          source.connect(bass);
          bass.connect(treble);
          treble.connect(gain);
          gain.connect(analyser);
          analyser.connect(ctx.destination);

          clipAudioCtxRef.current = ctx;
          clipBassNodeRef.current = bass;
          clipTrebleNodeRef.current = treble;
          clipGainNodeRef.current = gain;
          clipAnalyserRef.current = analyser;
          clipSourceConnectedRef.current = true;
        } catch {
          // Direct video element audio remains active
        }
      }
    }

    if (clipAudioCtxRef.current && clipGainNodeRef.current && clipBassNodeRef.current && clipTrebleNodeRef.current) {
      const now = clipAudioCtxRef.current.currentTime;
      const preset = edits.audioEqPreset ?? 'normal';
      const bassDb = preset === 'gamer_bass' ? 7 : preset === 'navidad_calida' ? 4 : preset === 'voz_clara' ? -3 : 0;
      const trebleDb = preset === 'voz_clara' ? 6 : preset === 'gamer_bass' ? 4 : preset === 'navidad_calida' ? 2 : 0;
      clipBassNodeRef.current.gain.setTargetAtTime(bassDb, now, 0.06);
      clipTrebleNodeRef.current.gain.setTargetAtTime(trebleDb, now, 0.06);
      clipGainNodeRef.current.gain.setTargetAtTime(
        Math.max(0, Math.min(2, (edits.audioGain ?? 100) / 100)),
        now,
        0.05
      );
    }
  }, [
    edits.muted,
    edits.volume,
    edits.playbackRate,
    edits.loop,
    edits.audioGain,
    edits.audioEqPreset,
    videoObjectUrl,
  ]);

  useEffect(() => {
    if (!isPlaying || edits.muted) {
      setAudioMeterLevel(0);
      return;
    }
    const buf = new Uint8Array(32);
    const id = window.setInterval(() => {
      if (clipAnalyserRef.current) {
        clipAnalyserRef.current.getByteFrequencyData(buf);
        let peak = 0;
        for (let i = 0; i < buf.length; i++) {
          if (buf[i] > peak) peak = buf[i];
        }
        setAudioMeterLevel(Math.min(100, Math.round((peak / 255) * 100)));
      } else {
        const base = ((edits.volume ?? 85) / 100) * ((edits.audioGain ?? 100) / 100);
        setAudioMeterLevel(Math.min(100, Math.round(base * (42 + Math.random() * 28))));
      }
    }, 90);
    return () => window.clearInterval(id);
  }, [isPlaying, edits.muted, edits.volume, edits.audioGain]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    await onUploadVideo(file);
    showNotice(`Video cargado: ${file.name}`);
    e.target.value = '';
  };

  const handleLoadedMetadata = () => {
    const vid = videoRef.current;
    if (!vid) return;

    const applyValidDuration = (rawDur: number) => {
      if (!Number.isFinite(rawDur) || rawDur <= 0) return;
      const dur = Math.max(1, Math.round(rawDur));
      if (edits.duration !== dur || edits.trimEnd === 0) {
        const nextTrimEnd = edits.trimEnd > 0 && edits.trimEnd <= dur ? edits.trimEnd : dur;
        const nextTrimStart = Math.min(edits.trimStart, Math.max(0, nextTrimEnd - 1));
        onUpdateVideoEdits({
          duration: dur,
          trimStart: nextTrimStart,
          trimEnd: nextTrimEnd,
        });
      }
    };

    if (Number.isFinite(vid.duration) && vid.duration > 0) {
      applyValidDuration(vid.duration);
      return;
    }

    // Chrome MediaRecorder WebM blobs often report Infinity duration until seeked once
    const resolveInfinityDuration = () => {
      vid.removeEventListener('timeupdate', resolveInfinityDuration);
      const resolved = Number.isFinite(vid.duration) && vid.duration > 0
        ? vid.duration
        : vid.seekable.length > 0
        ? vid.seekable.end(vid.seekable.length - 1)
        : 0;
      vid.currentTime = 0;
      if (resolved > 0) {
        applyValidDuration(resolved);
      }
    };
    vid.addEventListener('timeupdate', resolveInfinityDuration);
    vid.currentTime = 1e6;
  };

  const handleTimeUpdate = () => {
    const vid = videoRef.current;
    if (!vid) return;
    setCurrentTime(vid.currentTime);
    if (edits.fadeAudio && !edits.muted) {
      const startSec = edits.trimStart || 0;
      const endSec = edits.trimEnd > startSec ? edits.trimEnd : vid.duration || edits.duration || 0;
      const baseVol = Math.max(0, Math.min(1, (edits.volume ?? 85) / 100));
      let factor = 1;
      const into = vid.currentTime - startSec;
      const rem = endSec - vid.currentTime;
      if (into >= 0 && into < 1.0) factor = Math.min(factor, Math.max(0.05, into));
      if (endSec > startSec + 2 && rem >= 0 && rem < 1.0) factor = Math.min(factor, Math.max(0.05, rem));
      vid.volume = baseVol * factor;
    }
    if (!exportingClip && edits.trimEnd > edits.trimStart && vid.currentTime >= edits.trimEnd) {
      if (edits.loop) {
        vid.currentTime = edits.trimStart;
      } else {
        vid.pause();
        setIsPlaying(false);
      }
    }
  };

  const togglePlayPause = () => {
    const vid = videoRef.current;
    if (!vid) return;
    if (clipAudioCtxRef.current?.state === 'suspended') {
      void clipAudioCtxRef.current.resume().catch(() => {});
    }
    if (vid.paused) {
      if (edits.trimEnd > edits.trimStart && (vid.currentTime < edits.trimStart || vid.currentTime >= edits.trimEnd)) {
        vid.currentTime = edits.trimStart;
      }
      void vid.play();
      setIsPlaying(true);
    } else {
      vid.pause();
      setIsPlaying(false);
    }
  };

  const handleTestTrimSegment = () => {
    const vid = videoRef.current;
    if (!vid) return;
    if (clipAudioCtxRef.current?.state === 'suspended') {
      void clipAudioCtxRef.current.resume().catch(() => {});
    }
    vid.currentTime = edits.trimStart;
    void vid.play();
    setIsPlaying(true);
  };

  const handleStepSeek = (deltaSec: number) => {
    const vid = videoRef.current;
    if (!vid) return;
    const maxD = Number.isFinite(vid.duration) && vid.duration > 0 ? vid.duration : edits.duration || 1;
    const next = Math.max(0, Math.min(maxD, vid.currentTime + deltaSec));
    vid.currentTime = next;
    setCurrentTime(next);
  };

  const handleJumpToTime = (targetSec: number) => {
    const vid = videoRef.current;
    const maxD = edits.duration || (vid && Number.isFinite(vid.duration) ? vid.duration : 1);
    const clamped = Math.max(0, Math.min(maxD, targetSec));
    setCurrentTime(clamped);
    if (vid) vid.currentTime = clamped;
  };

  const handleAddMarker = () => {
    const existing = edits.markers ?? [];
    const label = newMarkerLabel.trim() || `Escena ${existing.length + 1}`;
    const item: VideoTimelineMarker = {
      id: `mk_${Date.now().toString(36)}`,
      timeSec: Math.round(currentTime * 10) / 10,
      label: label.slice(0, 32),
    };
    const next = [...existing, item].sort((a, b) => a.timeSec - b.timeSec);
    onUpdateVideoEdits({ markers: next });
    setNewMarkerLabel('');
    showNotice(`Marcador "${item.label}" añadido en ${formatTimecode(item.timeSec)}`);
  };

  const handleAddTimedCaption = () => {
    const clean = newSubText.trim();
    if (!clean) return;
    const maxD = Math.max(1, edits.duration || 1);
    const startSec = Math.round(Math.min(maxD - 0.3, Math.max(0, currentTime)) * 10) / 10;
    const endSec = Math.round(Math.min(maxD, startSec + Math.max(0.8, newSubDuration)) * 10) / 10;
    const item: VideoTimedCaption = {
      id: `sub_${Date.now().toString(36)}`,
      startSec,
      endSec,
      text: clean.slice(0, 120),
    };
    const next = [...(edits.timedCaptions ?? []), item].sort((a, b) => a.startSec - b.startSec);
    onUpdateVideoEdits({ timedCaptions: next });
    setNewSubText('');
    showNotice(`Subtítulo añadido (${formatTimecode(startSec)} – ${formatTimecode(endSec)})`);
  };

  const stopWebcamStream = () => {
    if (recordTimerRef.current) {
      window.clearInterval(recordTimerRef.current);
      recordTimerRef.current = null;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      mediaStreamRef.current = null;
    }
  };

  const handleStartRecording = async () => {
    setErrorMsg(null);
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setErrorMsg('Tu navegador no permite grabar video desde la cámara en este contexto.');
      return;
    }
    try {
      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
      } catch {
        stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      }
      mediaStreamRef.current = stream;
      recordChunksRef.current = [];
      setRecordSeconds(0);
      setIsRecording(true);

      window.setTimeout(() => {
        if (recordVideoRef.current) {
          recordVideoRef.current.srcObject = stream;
          void recordVideoRef.current.play().catch(() => {});
        }
      }, 40);

      const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
        ? 'video/webm;codecs=vp9'
        : MediaRecorder.isTypeSupported('video/webm')
        ? 'video/webm'
        : '';
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      recorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          recordChunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = () => {
        const blob = new Blob(recordChunksRef.current, { type: recorder.mimeType || 'video/webm' });
        stopWebcamStream();
        setIsRecording(false);
        if (blob.size > 0) {
          const ext = (recorder.mimeType || '').includes('mp4') ? 'mp4' : 'webm';
          const file = new File([blob], `grabacion-estudio-${Date.now()}.${ext}`, {
            type: blob.type || 'video/webm',
          });
          void onUploadVideo(file);
          showNotice('Clip grabado y cargado en el estudio');
        }
      };

      recorder.start(250);
      recordTimerRef.current = window.setInterval(() => {
        setRecordSeconds((s) => s + 1);
      }, 1000);
    } catch {
      stopWebcamStream();
      setIsRecording(false);
      setErrorMsg('No se pudo acceder a la cámara. Verifica los permisos del navegador.');
    }
  };

  const handleStopRecording = () => {
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    } else {
      stopWebcamStream();
      setIsRecording(false);
    }
  };

  const cleanupGameCaptureStreams = () => {
    if (gameTimerRef.current) {
      window.clearInterval(gameTimerRef.current);
      gameTimerRef.current = null;
    }
    if (gameDisplayStreamRef.current) {
      gameDisplayStreamRef.current.getTracks().forEach((t) => t.stop());
      gameDisplayStreamRef.current = null;
    }
    if (gameMicStreamRef.current) {
      gameMicStreamRef.current.getTracks().forEach((t) => t.stop());
      gameMicStreamRef.current = null;
    }
    if (gameAudioCtxRef.current) {
      void gameAudioCtxRef.current.close().catch(() => {});
      gameAudioCtxRef.current = null;
    }
  };

  const handleStartGameCapture = async () => {
    setErrorMsg(null);
    if (!navigator.mediaDevices?.getDisplayMedia || typeof MediaRecorder === 'undefined') {
      setErrorMsg('La captura de pantalla y juegos requiere un navegador moderno con getDisplayMedia.');
      return;
    }
    try {
      const displayStream = await navigator.mediaDevices.getDisplayMedia({
        video: {
          frameRate: { ideal: gameCaptureFps, max: gameCaptureFps },
        },
        audio: true,
      });
      gameDisplayStreamRef.current = displayStream;

      const combinedStream = new MediaStream();
      displayStream.getVideoTracks().forEach((t) => {
        combinedStream.addTrack(t);
        t.onended = () => {
          if (gameRecorderRef.current && gameRecorderRef.current.state !== 'inactive') {
            gameRecorderRef.current.stop();
          }
        };
      });

      let micStream: MediaStream | null = null;
      if (gameCaptureMic) {
        try {
          micStream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
          gameMicStreamRef.current = micStream;
        } catch {
          micStream = null;
        }
      }

      const displayAudio = displayStream.getAudioTracks();
      const micAudio = micStream ? micStream.getAudioTracks() : [];

      if (displayAudio.length > 0 && micAudio.length > 0) {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (AudioCtx) {
          const ctx = new AudioCtx();
          gameAudioCtxRef.current = ctx;
          const dest = ctx.createMediaStreamDestination();
          ctx.createMediaStreamSource(new MediaStream(displayAudio)).connect(dest);
          ctx.createMediaStreamSource(new MediaStream(micAudio)).connect(dest);
          dest.stream.getAudioTracks().forEach((t) => combinedStream.addTrack(t));
        } else {
          displayAudio.forEach((t) => combinedStream.addTrack(t));
        }
      } else {
        displayAudio.forEach((t) => combinedStream.addTrack(t));
        micAudio.forEach((t) => combinedStream.addTrack(t));
      }

      gameChunksRef.current = [];
      setGameCaptureSeconds(0);
      setGameCapturePaused(false);
      setIsGameCapturing(true);
      setActiveTab('captura');

      window.setTimeout(() => {
        if (gamePreviewRef.current) {
          gamePreviewRef.current.srcObject = displayStream;
          void gamePreviewRef.current.play().catch(() => {});
        }
      }, 40);

      const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9,opus')
        ? 'video/webm;codecs=vp9,opus'
        : MediaRecorder.isTypeSupported('video/webm;codecs=vp8,opus')
        ? 'video/webm;codecs=vp8,opus'
        : MediaRecorder.isTypeSupported('video/webm')
        ? 'video/webm'
        : '';
      const recorder = mimeType
        ? new MediaRecorder(combinedStream, { mimeType, videoBitsPerSecond: 6_000_000 })
        : new MediaRecorder(combinedStream);
      gameRecorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          gameChunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = () => {
        const blob = new Blob(gameChunksRef.current, { type: recorder.mimeType || 'video/webm' });
        cleanupGameCaptureStreams();
        setIsGameCapturing(false);
        setGameCapturePaused(false);
        if (blob.size > 0) {
          const file = new File([blob], `clip-gamer-${gameCaptureFps}fps-${Date.now()}.webm`, {
            type: blob.type || 'video/webm',
          });
          void (async () => {
            await onUploadVideo(file);
            onUpdateVideoEdits({
              caption: `Clip de partida capturado (${gameCaptureFps} fps).`,
              clipBadge: gameCaptureFps === 60 ? 'CLIP 60FPS' : 'GAMEPLAY',
              sharpen: hasProAccess ? 35 : 0,
            });
            setActiveTab('color');
            showNotice('Clip de juego guardado y listo para perfeccionar');
          })();
        }
      };

      recorder.start(300);
      gameTimerRef.current = window.setInterval(() => {
        setGameCaptureSeconds((s) => s + 1);
      }, 1000);
    } catch {
      cleanupGameCaptureStreams();
      setIsGameCapturing(false);
      setGameCapturePaused(false);
      setErrorMsg('Se canceló la selección de pantalla/juego o no se otorgaron permisos.');
    }
  };

  const handleTogglePauseGameCapture = () => {
    const rec = gameRecorderRef.current;
    if (!rec) return;
    if (rec.state === 'recording') {
      rec.pause();
      setGameCapturePaused(true);
      if (gameTimerRef.current) {
        window.clearInterval(gameTimerRef.current);
        gameTimerRef.current = null;
      }
    } else if (rec.state === 'paused') {
      rec.resume();
      setGameCapturePaused(false);
      gameTimerRef.current = window.setInterval(() => {
        setGameCaptureSeconds((s) => s + 1);
      }, 1000);
    }
  };

  const handleStopGameCapture = () => {
    if (gameRecorderRef.current && gameRecorderRef.current.state !== 'inactive') {
      gameRecorderRef.current.stop();
    } else {
      cleanupGameCaptureStreams();
      setIsGameCapturing(false);
      setGameCapturePaused(false);
    }
  };

  const isQuotaReached = monthlyLimit !== null && quotaUsed >= monthlyLimit;

  const handleSaveEliteStyle = async () => {
    if (!onSaveAiStyleProfile) return;
    setSavingStyle(true);
    try {
      await onSaveAiStyleProfile(styleDraft);
      showNotice('Estilo personal de IA guardado para Star Elite');
    } catch {
      setAiVideoError('No se pudo guardar tu estilo personalizado.');
    } finally {
      setSavingStyle(false);
    }
  };

  const handleGenerateAiVideo = async () => {
    const cleanPrompt = aiVideoPrompt.trim();
    if (!cleanPrompt) {
      setAiVideoError('Describe la escena o momento que quieres convertir en video.');
      return;
    }
    if (!user || !user.emailVerified) {
      setAiVideoError('Inicia sesión con tu cuenta verificada para crear videos con IA.');
      return;
    }
    if (isQuotaReached && monthlyLimit !== null) {
      setAiVideoError(
        `Has alcanzado el límite de ${monthlyLimit} videos al mes de tu plan ${activePlan.name}. Mejora tu plan para seguir creando.`
      );
      return;
    }

    setAiVideoError(null);
    setAiVideoPhase('scripting');
    setAiRenderProgress(0);
    const monthKey = getCurrentMonthKey();

    try {
      const token = await user.getIdToken();
      const resp = await fetch('/api/ai/generate-video', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          prompt: cleanPrompt,
          style: aiVideoStyle,
          aspect: aiVideoAspect,
          durationSeconds: aiVideoDuration,
          knownUsed: quotaUsed,
          planId: effectivePlanId,
          aiStyleProfile: hasEliteAccess ? styleDraft : undefined,
        }),
      });

      const payload = (await resp.json().catch(() => ({}))) as {
        error?: string;
        used?: number;
        limitReached?: boolean;
        storyboard?: AiVideoStoryboard;
      };

      if (!resp.ok || !payload.storyboard) {
        if (payload.limitReached || typeof payload.used === 'number') {
          const synced =
            monthlyLimit === null
              ? payload.used ?? quotaUsed
              : Math.min(monthlyLimit, payload.used ?? monthlyLimit);
          setQuotaUsed(synced);
          saveLocalAiVideoCount(user.uid, synced, monthKey);
          onAiVideoCreated(synced);
        }
        throw new Error(payload.error || 'No se pudo generar la escena de video con IA.');
      }

      setAiVideoPhase('rendering');
      const storyboard = payload.storyboard;
      const webmFile = await synthesizeStoryboardToWebm(
        storyboard,
        aiIncludeSubtitles,
        activePlan.watermark,
        (pct) => setAiRenderProgress(pct),
        hasProAccess ? 60 : 30,
        hasEliteAccess ? 8_000_000 : hasProAccess ? 4_500_000 : 2_200_000
      );

      let nextUsed =
        monthlyLimit === null
          ? Math.max(quotaUsed + 1, payload.used ?? quotaUsed + 1)
          : Math.min(monthlyLimit, Math.max(quotaUsed + 1, payload.used ?? quotaUsed + 1));
      try {
        const persistedCount = await recordAiVideoGenerated(user, effectivePlanId);
        nextUsed = Math.max(nextUsed, persistedCount);
      } catch {
        saveLocalAiVideoCount(user.uid, nextUsed, monthKey);
      }

      setQuotaUsed(nextUsed);
      onAiVideoCreated(nextUsed);

      await onUploadVideo(webmFile);
      onUpdateVideoEdits({
        caption: storyboard.title,
      });

      setAiVideoHistory((prev) => [
        {
          id: `aivid-${Date.now()}`,
          title: storyboard.title,
          prompt: cleanPrompt,
          durationSeconds: storyboard.durationSeconds,
          file: webmFile,
        },
        ...prev.slice(0, 5),
      ]);

      showNotice(
        monthlyLimit === null
          ? `Video IA 4K creado: "${storyboard.title}"`
          : `Video IA (${activePlan.resolution}) creado (${monthlyLimit - nextUsed} restantes este mes)`
      );
    } catch (err) {
      setAiVideoError(
        err instanceof Error ? err.message : 'No se pudo crear el video con IA en este momento.'
      );
    } finally {
      setAiVideoPhase('idle');
      setAiRenderProgress(0);
    }
  };

  const renderVideoFrameToCanvas = (
    vid: HTMLVideoElement,
    canvas: HTMLCanvasElement,
    ctx: CanvasRenderingContext2D
  ) => {
    const outW = canvas.width;
    const outH = canvas.height;
    const rot = (((edits.rotation ?? 0) % 360) + 360) % 360;
    const rotated = rot === 90 || rot === 270;
    const srcW = rotated ? vid.videoHeight : vid.videoWidth;
    const srcH = rotated ? vid.videoWidth : vid.videoHeight;

    ctx.clearRect(0, 0, outW, outH);
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, outW, outH);

    const sharpenBoost = edits.sharpen ?? 0;
    const effectiveContrast = Math.min(180, Math.round(edits.contrast + sharpenBoost * 0.28));
    const effectiveSat = Math.min(200, Math.round(edits.saturation + sharpenBoost * 0.14));

    ctx.save();
    ctx.filter = buildCssFilterString(
      edits.filterPreset,
      edits.brightness,
      effectiveContrast,
      effectiveSat,
      edits.warmth ?? 0,
      edits.blur ?? 0,
      edits.hueRotate ?? 0
    );
    const zoomFactor = (edits.zoom ?? 100) / 100;
    const panOffsetX = ((edits.panX ?? 0) / 100) * outW;
    const panOffsetY = ((edits.panY ?? 0) / 100) * outH;
    const scale = Math.max(outW / Math.max(1, srcW), outH / Math.max(1, srcH)) * zoomFactor;
    ctx.translate(outW / 2 + panOffsetX, outH / 2 + panOffsetY);
    ctx.rotate((rot * Math.PI) / 180);
    ctx.scale(edits.flipHorizontal ? -1 : 1, edits.flipVertical ? -1 : 1);
    ctx.drawImage(
      vid,
      (-vid.videoWidth * scale) / 2,
      (-vid.videoHeight * scale) / 2,
      vid.videoWidth * scale,
      vid.videoHeight * scale
    );
    ctx.restore();

    const vignette = edits.vignette ?? 0;
    if (vignette > 0) {
      const grad = ctx.createRadialGradient(
        outW / 2,
        outH / 2,
        Math.min(outW, outH) * 0.25,
        outW / 2,
        outH / 2,
        Math.max(outW, outH) * 0.74
      );
      grad.addColorStop(0, 'rgba(0,0,0,0)');
      grad.addColorStop(1, `rgba(0,0,0,${(vignette / 100).toFixed(2)})`);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, outW, outH);
    }

    if (edits.letterboxBars) {
      const barH = Math.round(outH * 0.115);
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, outW, barH);
      ctx.fillRect(0, outH - barH, outW, barH);
    }

    if (edits.clipBadge?.trim()) {
      ctx.save();
      const pad = Math.max(14, Math.round(outW * 0.02));
      const barOffset = edits.letterboxBars ? Math.round(outH * 0.115) : 0;
      const fSize = Math.max(12, Math.round(outH * 0.026));
      ctx.font = `700 ${fSize}px system-ui, -apple-system, sans-serif`;
      const badge = edits.clipBadge.trim().slice(0, 28);
      const tw = ctx.measureText(badge).width;
      const bw = tw + 18;
      const bh = fSize + 12;
      ctx.fillStyle = 'rgba(14, 165, 233, 0.88)';
      ctx.fillRect(pad, pad + barOffset, bw, bh);
      ctx.fillStyle = '#FFFFFF';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(badge, pad + bw / 2, pad + barOffset + bh / 2);
      ctx.restore();
    }

    if (edits.overlayText?.trim()) {
      ctx.save();
      const styleId = edits.overlayStyle ?? 'editorial';
      const sizeScale = edits.overlaySize === 'sm' ? 0.04 : edits.overlaySize === 'lg' ? 0.072 : 0.055;
      const fontSizePx = Math.max(18, Math.round(outH * sizeScale));
      ctx.font =
        styleId === 'gamer'
          ? `800 ${fontSizePx}px system-ui, -apple-system, sans-serif`
          : styleId === 'cinematic'
          ? `500 ${fontSizePx}px "Plus Jakarta Sans", system-ui, sans-serif`
          : styleId === 'minimal'
          ? `600 ${fontSizePx}px system-ui, -apple-system, sans-serif`
          : `italic 600 ${fontSizePx}px Georgia, serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline =
        edits.overlayPosition === 'top'
          ? 'top'
          : edits.overlayPosition === 'center'
          ? 'middle'
          : 'alphabetic';
      const edgePad = edits.letterboxBars ? Math.round(outH * 0.13) : 24;
      const y =
        edits.overlayPosition === 'top'
          ? edgePad
          : edits.overlayPosition === 'center'
          ? outH / 2
          : outH - edgePad;
      const text = edits.overlayText.trim();
      if (styleId === 'cinematic') {
        const tw = Math.min(outW - 40, ctx.measureText(text).width + 28);
        const boxY =
          edits.overlayPosition === 'top'
            ? y - 4
            : edits.overlayPosition === 'center'
            ? y - fontSizePx * 0.72
            : y - fontSizePx * 1.15;
        ctx.fillStyle = 'rgba(0,0,0,0.68)';
        ctx.fillRect(outW / 2 - tw / 2, boxY, tw, fontSizePx * 1.45);
      }
      ctx.fillStyle = edits.overlayColor || '#FFFFFF';
      ctx.shadowColor = 'rgba(0,0,0,0.8)';
      ctx.shadowBlur = styleId === 'minimal' ? 4 : 10;
      ctx.fillText(text, outW / 2, y, outW - 48);
      ctx.restore();
    }

    const activeTimed = findActiveTimedCaption(vid.currentTime, edits.timedCaptions);
    if (activeTimed) {
      ctx.save();
      const subFont = Math.max(15, Math.round(outH * 0.036));
      ctx.font = `600 ${subFont}px system-ui, -apple-system, sans-serif`;
      const tw = Math.min(outW - 48, ctx.measureText(activeTimed.text).width + 26);
      const subY = edits.letterboxBars ? outH - Math.round(outH * 0.058) : outH - Math.round(outH * 0.09);
      ctx.fillStyle = 'rgba(10, 10, 12, 0.78)';
      ctx.fillRect(outW / 2 - tw / 2, subY - subFont * 0.75, tw, subFont * 1.5);
      ctx.fillStyle = '#FFFFFF';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(activeTimed.text, outW / 2, subY, outW - 60);
      ctx.restore();
    }

    const fadeBlackAlpha = computeVideoFadeBlackAlpha(
      vid.currentTime,
      edits,
      vid.duration || edits.duration || 1
    );
    if (fadeBlackAlpha > 0.01) {
      ctx.fillStyle = `rgba(0,0,0,${fadeBlackAlpha.toFixed(3)})`;
      ctx.fillRect(0, 0, outW, outH);
    }

    if (activePlan.watermark) {
      ctx.save();
      ctx.font = '600 13px system-ui, -apple-system, sans-serif';
      const label = 'Studios Star · Básico 720p';
      const tw = ctx.measureText(label).width;
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.fillRect(outW - tw - 28, 12, tw + 16, 24);
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, outW - tw / 2 - 20, 24);
      ctx.restore();
    }
  };

  const computeCanvasDimensions = (vid: HTMLVideoElement): { width: number; height: number } => {
    const rot = (((edits.rotation ?? 0) % 360) + 360) % 360;
    const rotated = rot === 90 || rot === 270;
    const baseW = rotated ? vid.videoHeight : vid.videoWidth;
    const baseH = rotated ? vid.videoWidth : vid.videoHeight;
    const aspect = edits.aspect ?? 'original';
    const ratio =
      aspect === '16:9'
        ? 16 / 9
        : aspect === '9:16'
        ? 9 / 16
        : aspect === '4:3'
        ? 4 / 3
        : aspect === '1:1'
        ? 1
        : aspect === '3:4'
        ? 3 / 4
        : baseW / Math.max(1, baseH);

    const maxW = planId === 'elite' ? 2160 : planId === 'pro' ? 1920 : 1280;
    let outW = maxW;
    let outH = Math.round(maxW / ratio);
    if (outH > maxW) {
      outH = maxW;
      outW = Math.round(maxW * ratio);
    }
    return {
      width: outW % 2 === 0 ? outW : outW + 1,
      height: outH % 2 === 0 ? outH : outH + 1,
    };
  };

  const handleCaptureFrame = (sendToPhotoStudio: boolean) => {
    const vid = videoRef.current;
    if (!vid || vid.videoWidth === 0) return;
    const { width, height } = computeCanvasDimensions(vid);
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    renderVideoFrameToCanvas(vid, canvas, ctx);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.88);
    if (sendToPhotoStudio) {
      onUseFrameAsPhoto(dataUrl, true);
      showNotice('Fotograma enviado al Estudio de Imagen');
    } else {
      const link = document.createElement('a');
      link.href = dataUrl;
      link.download = `fotograma-studios-star-${Date.now()}.jpg`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      showNotice('Fotograma JPG descargado');
    }
  };

  const handleExportClip = async () => {
    const vid = videoRef.current;
    if (!vid || vid.videoWidth === 0) return;
    if (typeof MediaRecorder === 'undefined' || !HTMLCanvasElement.prototype.captureStream) {
      setErrorMsg('La exportación directa de video no está disponible en este navegador.');
      return;
    }

    setErrorMsg(null);
    exportCancelledRef.current = false;
    setExportingClip(true);
    setExportProgress(0);

    const { width, height } = computeCanvasDimensions(vid);
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      setExportingClip(false);
      return;
    }

    const startSec = Math.max(0, edits.trimStart || 0);
    const rawEndSec = Math.max(startSec + 0.5, edits.trimEnd || vid.duration || 1);
    const maxEndSec = startSec + activePlan.maxDurationSeconds;
    const wasClampedByPlan = rawEndSec > maxEndSec;
    const endSec = Math.min(rawEndSec, maxEndSec);
    const totalSpan = Math.max(0.5, endSec - startSec);
    if (wasClampedByPlan) {
      showNotice(
        `Exportando tramo máximo de tu plan ${activePlan.name} (${activePlan.maxDurationLabel}).`
      );
    }

    vid.pause();
    setIsPlaying(false);
    const prevLoop = vid.loop;
    vid.loop = false;
    vid.currentTime = startSec;

    await new Promise<void>((resolve) => {
      const onSeeked = () => {
        vid.removeEventListener('seeked', onSeeked);
        resolve();
      };
      vid.addEventListener('seeked', onSeeked);
      window.setTimeout(resolve, 600);
    });

    const exportFps = hasProAccess ? 60 : 30;
    const exportBitrate = hasEliteAccess ? 8_000_000 : hasProAccess ? 4_500_000 : 2_000_000;
    const stream = canvas.captureStream(exportFps);
    // Preserve audio track if supported and not muted
    const vidAny = vid as HTMLVideoElement & { captureStream?: () => MediaStream };
    if (!edits.muted && typeof vidAny.captureStream === 'function') {
      try {
        const audioTracks = vidAny.captureStream().getAudioTracks();
        audioTracks.forEach((t) => stream.addTrack(t));
      } catch {
        // Silent canvas capture fallback
      }
    }

    const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
      ? 'video/webm;codecs=vp9'
      : MediaRecorder.isTypeSupported('video/webm')
      ? 'video/webm'
      : '';
    const recorder = mimeType
      ? new MediaRecorder(stream, { mimeType, videoBitsPerSecond: exportBitrate })
      : new MediaRecorder(stream, { videoBitsPerSecond: exportBitrate });
    const chunks: Blob[] = [];
    recorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) chunks.push(ev.data);
    };

    recorder.onstop = () => {
      vid.pause();
      vid.loop = prevLoop;
      setIsPlaying(false);
      setExportingClip(false);
      setExportProgress(100);
      if (!exportCancelledRef.current && chunks.length > 0) {
        const blob = new Blob(chunks, { type: recorder.mimeType || 'video/webm' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `studios-star-clip-${Date.now()}.webm`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        window.setTimeout(() => URL.revokeObjectURL(url), 4000);
        showNotice('Clip editado descargado');
      }
    };

    vid.playbackRate = edits.playbackRate;
    recorder.start(200);
    void vid.play();

    const step = () => {
      if (exportCancelledRef.current) {
        if (recorder.state !== 'inactive') recorder.stop();
        return;
      }
      renderVideoFrameToCanvas(vid, canvas, ctx);
      const pct = Math.min(99, Math.max(0, Math.round(((vid.currentTime - startSec) / totalSpan) * 100)));
      setExportProgress(pct);

      if (vid.currentTime >= endSec || vid.ended) {
        if (recorder.state !== 'inactive') recorder.stop();
        return;
      }
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };

  const previewSharpen = edits.sharpen ?? 0;
  const videoFilterCss = compareOriginal
    ? 'none'
    : buildCssFilterString(
        edits.filterPreset,
        edits.brightness,
        Math.min(180, Math.round(edits.contrast + previewSharpen * 0.28)),
        Math.min(200, Math.round(edits.saturation + previewSharpen * 0.14)),
        edits.warmth ?? 0,
        edits.blur ?? 0,
        edits.hueRotate ?? 0
      );

  const liveFadeAlpha = compareOriginal
    ? 0
    : computeVideoFadeBlackAlpha(currentTime, edits, edits.duration || 1);
  const activeTimedCaption = compareOriginal
    ? null
    : findActiveTimedCaption(currentTime, edits.timedCaptions);

  const aspectClass =
    edits.aspect === '9:16'
      ? 'aspect-[9/16] max-h-[540px] mx-auto'
      : edits.aspect && edits.aspect !== 'original'
      ? MEDIA_ASPECT_OPTIONS.find((a) => a.id === edits.aspect)?.cssClass ?? 'aspect-video'
      : 'aspect-video';

  const overlayPosClass =
    edits.overlayPosition === 'top'
      ? 'top-3'
      : edits.overlayPosition === 'center'
      ? 'top-1/2 -translate-y-1/2'
      : 'bottom-3';

  const frameWrapperClass =
    edits.frame === 'polaroid'
      ? 'rounded-xs border p-3 pb-7 shadow-md'
      : edits.frame === 'redondeado'
      ? 'rounded-2xl border p-2 shadow-sm'
      : edits.frame === 'limpio'
      ? 'border-0 p-0'
      : 'rounded-xl border p-3 shadow-sm';

  const durationSafe = Math.max(1, edits.duration || 1);
  const trimLeftPct = Math.min(100, Math.max(0, (edits.trimStart / durationSafe) * 100));
  const trimRightPct = Math.min(100, Math.max(trimLeftPct, (edits.trimEnd / durationSafe) * 100));

  const inputStyle = {
    backgroundColor: uiTheme.cardBg,
    borderColor: uiTheme.border,
    color: uiTheme.textPrimary,
  };

  return (
    <div
      style={{ backgroundColor: uiTheme.appBg, color: uiTheme.textPrimary }}
      className="min-h-[calc(100vh-61px)] w-full transition-colors duration-300"
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="video/*,video/mp4,.mp4,.m4v,.mov,.webm"
        onChange={handleFileChange}
        className="hidden"
      />

      <div className="mx-auto max-w-[1360px] px-5 sm:px-8 py-7 space-y-6">
        {/* Studio Header */}
        <div
          style={{ backgroundColor: uiTheme.panelBg, borderColor: uiTheme.border }}
          className="rounded-2xl border px-5 py-4 flex flex-wrap items-center justify-between gap-4"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div
              style={{ backgroundColor: uiTheme.softControlBg, color: uiTheme.accent }}
              className="h-10 w-10 rounded-xl flex items-center justify-center shrink-0"
            >
              <Film className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-editorial text-2xl font-semibold tracking-tight leading-tight">
                  Estudio de Video
                </h1>
                <button
                  type="button"
                  onClick={onOpenPlans}
                  style={{
                    backgroundColor: isQuotaReached ? '#FEF2F2' : uiTheme.softControlBg,
                    color: isQuotaReached ? '#DC2626' : uiTheme.accent,
                    borderColor: uiTheme.border,
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg border text-[11px] font-mono-tabular font-semibold cursor-pointer hover:opacity-85 whitespace-nowrap"
                >
                  <Crown className="w-3 h-3" />
                  <span>
                    {activePlan.name} ·{' '}
                    {monthlyLimit === null
                      ? 'IA Ilimitada · 4K'
                      : `IA ${quotaUsed}/${monthlyLimit} · ${activePlan.resolution}`}
                  </span>
                </button>
              </div>
              <p className="text-xs truncate" style={{ color: uiTheme.textMuted }}>
                {activePlan.aiSpeedLabel} · {activePlan.maxDurationLabel} ·{' '}
                {activePlan.watermarkLabel}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setActiveTab('crear_ia')}
              style={{
                backgroundColor: activeTab === 'crear_ia' ? uiTheme.accent : uiTheme.softControlBg,
                color: activeTab === 'crear_ia' ? '#FFFFFF' : uiTheme.textPrimary,
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold cursor-pointer hover:opacity-90 whitespace-nowrap"
            >
              <Wand2 className="w-3.5 h-3.5" />
              <span>Crear con IA</span>
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              style={{ backgroundColor: uiTheme.softControlBg, color: uiTheme.textPrimary }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium cursor-pointer hover:opacity-85 whitespace-nowrap"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>{videoObjectUrl ? 'Cambiar video' : 'Subir video'}</span>
            </button>

            {isGameCapturing ? (
              <button
                type="button"
                onClick={handleStopGameCapture}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-red-600 text-white cursor-pointer whitespace-nowrap"
              >
                <Square className="w-3.5 h-3.5 fill-current" />
                <span className="font-mono-tabular">
                  Fin Clip ({formatSeconds(gameCaptureSeconds)})
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void handleStartGameCapture()}
                style={{ backgroundColor: uiTheme.softControlBg, color: uiTheme.textPrimary }}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium cursor-pointer hover:opacity-85 whitespace-nowrap"
              >
                <Gamepad2 className="w-3.5 h-3.5" style={{ color: uiTheme.accent }} />
                <span>Clip de Juego</span>
              </button>
            )}

            {isRecording ? (
              <button
                type="button"
                onClick={handleStopRecording}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-red-600 text-white cursor-pointer whitespace-nowrap"
              >
                <Square className="w-3.5 h-3.5 fill-current" />
                <span className="font-mono-tabular">Detener ({formatSeconds(recordSeconds)})</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void handleStartRecording()}
                style={{ backgroundColor: uiTheme.softControlBg, color: uiTheme.textPrimary }}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium cursor-pointer hover:opacity-85 whitespace-nowrap"
              >
                <Camera className="w-3.5 h-3.5" style={{ color: uiTheme.accent }} />
                <span>Cámara</span>
              </button>
            )}

            {videoObjectUrl && !isRecording && (
              <>
                {exportingClip ? (
                  <div className="inline-flex items-center gap-1.5">
                    <span
                      style={{ backgroundColor: uiTheme.softControlBg, color: uiTheme.textPrimary }}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-mono-tabular font-medium whitespace-nowrap"
                    >
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Exportando {exportProgress}%</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        exportCancelledRef.current = true;
                      }}
                      className="px-2.5 py-2 rounded-xl text-xs font-medium bg-red-600 text-white cursor-pointer whitespace-nowrap"
                    >
                      Cancelar
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => void handleExportClip()}
                    style={{ backgroundColor: uiTheme.softControlBg, color: uiTheme.textPrimary }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium cursor-pointer hover:opacity-85 whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Descargar WebM</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={onApplyToLetter}
                  style={{ backgroundColor: uiTheme.accent }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer hover:opacity-90 whitespace-nowrap shadow-xs"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Usar en mi carta</span>
                </button>
              </>
            )}
          </div>
        </div>

        {noticeMsg && (
          <div
            style={{ backgroundColor: uiTheme.panelBg, borderColor: uiTheme.accent }}
            className="rounded-xl border px-4 py-2.5 text-xs font-medium flex items-center gap-2"
          >
            <Check className="w-4 h-4 shrink-0" style={{ color: uiTheme.accent }} />
            <span>{noticeMsg}</span>
          </div>
        )}

        {errorMsg && (
          <div
            role="alert"
            className="rounded-xl border border-red-400/40 bg-red-500/10 px-4 py-2.5 text-xs text-red-500"
          >
            {errorMsg}
          </div>
        )}

        {/* Main Workspace */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Cinema Preview Stage & Timeline */}
          <div
            style={{ backgroundColor: uiTheme.panelBg, borderColor: uiTheme.border }}
            className="lg:col-span-7 rounded-2xl border p-5 space-y-4"
          >
            {isGameCapturing ? (
              <div className="space-y-3">
                <div className="relative overflow-hidden rounded-xl bg-black aspect-video">
                  <video
                    ref={gamePreviewRef}
                    muted
                    autoPlay
                    playsInline
                    className="w-full h-full object-contain"
                  />
                  <div className="absolute top-3 left-3 rounded-lg bg-red-600/95 px-2.5 py-1 text-[11px] font-semibold text-white font-mono-tabular flex items-center gap-1.5">
                    <Gamepad2 className="w-3.5 h-3.5" />
                    <span>
                      {gameCapturePaused ? 'PAUSA' : 'CAPTURA JUEGO'} · {gameCaptureFps}fps ·{' '}
                      {formatSeconds(gameCaptureSeconds)}
                    </span>
                  </div>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs" style={{ color: uiTheme.textMuted }}>
                    Capturando ventana o pantalla de juego.
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleTogglePauseGameCapture}
                      style={{ backgroundColor: uiTheme.softControlBg, color: uiTheme.textPrimary }}
                      className="px-3 py-2 rounded-xl text-xs font-medium cursor-pointer"
                    >
                      {gameCapturePaused ? 'Reanudar' : 'Pausar'}
                    </button>
                    <button
                      type="button"
                      onClick={handleStopGameCapture}
                      className="px-4 py-2 rounded-xl text-xs font-semibold bg-red-600 text-white cursor-pointer"
                    >
                      Guardar y perfeccionar
                    </button>
                  </div>
                </div>
              </div>
            ) : isRecording ? (
              <div className="space-y-3">
                <div className="relative overflow-hidden rounded-xl bg-black aspect-video">
                  <video
                    ref={recordVideoRef}
                    muted
                    autoPlay
                    playsInline
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute top-3 left-3 rounded-lg bg-red-600/90 px-2.5 py-1 text-[11px] font-semibold text-white font-mono-tabular">
                    REC · {formatSeconds(recordSeconds)}
                  </div>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-xs" style={{ color: uiTheme.textMuted }}>
                    Grabando desde tu cámara web. Pulsa «Detener» cuando termines.
                  </span>
                  <button
                    type="button"
                    onClick={handleStopRecording}
                    className="px-4 py-2 rounded-xl text-xs font-semibold bg-red-600 text-white cursor-pointer"
                  >
                    Detener y editar
                  </button>
                </div>
              </div>
            ) : !videoObjectUrl ? (
              <div className="py-10 px-4 text-center space-y-5">
                <div
                  style={{ backgroundColor: uiTheme.softControlBg, color: uiTheme.accent }}
                  className="mx-auto h-14 w-14 rounded-2xl flex items-center justify-center"
                >
                  <Video className="w-7 h-7" />
                </div>
                <div className="space-y-1.5 max-w-md mx-auto">
                  <h2 className="font-editorial text-2xl font-semibold">
                    Crea un video con IA, sube o graba un saludo
                  </h2>
                  <p className="text-xs leading-relaxed" style={{ color: uiTheme.textMuted }}>
                    Genera escenas con INCOGNIT según tu plan ({activePlan.name}:{' '}
                    {activePlan.monthlyVideoLabel}, {activePlan.maxDurationLabel}, {activePlan.resolution}
                    ), o sube y graba tu propio clip.
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setActiveTab('crear_ia')}
                    style={{ backgroundColor: uiTheme.accent }}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-semibold text-white cursor-pointer hover:opacity-90"
                  >
                    <Wand2 className="w-4 h-4" />
                    <span>
                      {monthlyLimit === null
                        ? 'Crear video con IA (Ilimitado · 4K)'
                        : `Crear video con IA (${Math.max(0, monthlyLimit - quotaUsed)} disp.)`}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    style={{
                      backgroundColor: uiTheme.cardBg,
                      borderColor: uiTheme.border,
                      color: uiTheme.textPrimary,
                    }}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border text-xs font-medium cursor-pointer hover:opacity-85"
                  >
                    <Upload className="w-4 h-4" />
                    <span>Subir video</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleStartGameCapture()}
                    style={{
                      backgroundColor: uiTheme.cardBg,
                      borderColor: uiTheme.border,
                      color: uiTheme.textPrimary,
                    }}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border text-xs font-semibold cursor-pointer hover:opacity-85"
                  >
                    <Gamepad2 className="w-4 h-4" style={{ color: uiTheme.accent }} />
                    <span>Capturar clip de juego</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleStartRecording()}
                    style={{
                      backgroundColor: uiTheme.cardBg,
                      borderColor: uiTheme.border,
                      color: uiTheme.textPrimary,
                    }}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border text-xs font-medium cursor-pointer hover:opacity-85"
                  >
                    <Camera className="w-4 h-4" style={{ color: uiTheme.accent }} />
                    <span>Grabar con cámara</span>
                  </button>
                </div>
              </div>
            ) : (
              <>
                {/* Stage Preview with Frame, Aspect, Compare & Guides */}
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-medium truncate" style={{ color: uiTheme.textMuted }}>
                    {edits.fileName || 'Clip del estudio'} ·{' '}
                    <span className="font-mono-tabular">{edits.playbackRate}x</span>
                    {edits.letterboxBars ? ' · Cine 2.39:1' : ''}
                  </span>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setCompareOriginal((v) => !v)}
                      style={{
                        backgroundColor: compareOriginal ? uiTheme.accent : uiTheme.softControlBg,
                        color: compareOriginal ? '#FFFFFF' : uiTheme.textPrimary,
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium cursor-pointer whitespace-nowrap"
                      title="Comparar antes y después"
                    >
                      <Eye className="w-3 h-3" />
                      <span>{compareOriginal ? 'Viendo original' : 'Comparar'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowRuleOfThirds((v) => !v)}
                      style={{
                        backgroundColor: showRuleOfThirds ? uiTheme.accent : uiTheme.softControlBg,
                        color: showRuleOfThirds ? '#FFFFFF' : uiTheme.textPrimary,
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium cursor-pointer whitespace-nowrap"
                      title="Guía de tercios"
                    >
                      <Grid className="w-3 h-3" />
                      <span>Guía 3×3</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void onRemoveVideo()}
                      style={{ color: uiTheme.textMuted }}
                      className="inline-flex items-center gap-1 hover:text-red-500 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Quitar</span>
                    </button>
                  </div>
                </div>

                <div
                  style={{
                    borderColor: uiTheme.border,
                    backgroundColor: uiTheme.cardBg,
                  }}
                  className={frameWrapperClass}
                >
                  <div className={`relative w-full overflow-hidden rounded-lg bg-black ${aspectClass}`}>
                    <video
                      ref={videoRef}
                      src={videoObjectUrl}
                      playsInline
                      onLoadedMetadata={handleLoadedMetadata}
                      onTimeUpdate={handleTimeUpdate}
                      onPlay={() => setIsPlaying(true)}
                      onPause={() => setIsPlaying(false)}
                      onClick={togglePlayPause}
                      style={{
                        filter: videoFilterCss,
                        transform: compareOriginal
                          ? 'none'
                          : `translate(${edits.panX ?? 0}%, ${edits.panY ?? 0}%) rotate(${
                              edits.rotation ?? 0
                            }deg) scale(${(edits.zoom ?? 100) / 100}) scaleX(${
                              edits.flipHorizontal ? -1 : 1
                            }) scaleY(${edits.flipVertical ? -1 : 1})`,
                      }}
                      className="w-full h-full object-contain cursor-pointer transition-transform duration-200"
                    />

                    {!compareOriginal && (edits.vignette ?? 0) > 0 && (
                      <div
                        aria-hidden="true"
                        style={{
                          background: `radial-gradient(circle, transparent 40%, rgba(0,0,0,${(
                            (edits.vignette ?? 0) / 100
                          ).toFixed(2)}) 100%)`,
                        }}
                        className="pointer-events-none absolute inset-0"
                      />
                    )}

                    {!compareOriginal && edits.letterboxBars && (
                      <>
                        <div className="pointer-events-none absolute top-0 inset-x-0 h-[11.5%] bg-black" />
                        <div className="pointer-events-none absolute bottom-0 inset-x-0 h-[11.5%] bg-black" />
                      </>
                    )}

                    {showRuleOfThirds && (
                      <div className="pointer-events-none absolute inset-0 grid grid-cols-3 grid-rows-3">
                        {Array.from({ length: 9 }).map((_, idx) => (
                          <div key={idx} className="border border-white/25" />
                        ))}
                      </div>
                    )}

                    {!compareOriginal && edits.clipBadge?.trim() && (
                      <div
                        className={`pointer-events-none absolute left-3 rounded-md bg-sky-500/90 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white shadow-sm ${
                          edits.letterboxBars ? 'top-[13%]' : 'top-3'
                        }`}
                      >
                        {edits.clipBadge}
                      </div>
                    )}

                    {!compareOriginal && edits.overlayText?.trim() && (
                      <div
                        className={`pointer-events-none absolute inset-x-4 text-center ${overlayPosClass}`}
                      >
                        <span
                          style={{ color: edits.overlayColor || '#FFFFFF' }}
                          className={`${
                            edits.overlayStyle === 'gamer'
                              ? 'font-sans font-extrabold uppercase tracking-wider'
                              : edits.overlayStyle === 'cinematic'
                              ? 'font-sans font-medium bg-black/70 px-3 py-1 rounded-md tracking-wide'
                              : edits.overlayStyle === 'minimal'
                              ? 'font-sans font-semibold tracking-tight'
                              : 'font-editorial italic font-semibold'
                          } ${
                            edits.overlaySize === 'sm'
                              ? 'text-sm'
                              : edits.overlaySize === 'lg'
                              ? 'text-xl sm:text-2xl'
                              : 'text-base sm:text-lg'
                          } drop-shadow-[0_2px_8px_rgba(0,0,0,0.85)]`}
                        >
                          {edits.overlayText}
                        </span>
                      </div>
                    )}

                    {activeTimedCaption && (
                      <div
                        className={`pointer-events-none absolute inset-x-4 text-center ${
                          edits.letterboxBars ? 'bottom-[13%]' : 'bottom-4'
                        }`}
                      >
                        <span className="inline-block rounded-md bg-black/80 px-3 py-1 text-xs sm:text-sm font-semibold text-white">
                          {activeTimedCaption.text}
                        </span>
                      </div>
                    )}

                    {liveFadeAlpha > 0.01 && (
                      <div
                        aria-hidden="true"
                        style={{ opacity: liveFadeAlpha }}
                        className="pointer-events-none absolute inset-0 bg-black"
                      />
                    )}
                  </div>

                  {edits.caption && (
                    <p
                      className="mt-2.5 text-center font-editorial text-sm italic"
                      style={{ color: uiTheme.textMuted }}
                    >
                      {edits.caption}
                    </p>
                  )}
                </div>

                {/* Precision NLE Transport & Multi-Track Timeline */}
                <div
                  style={{ backgroundColor: uiTheme.cardBg, borderColor: uiTheme.border }}
                  className="rounded-xl border p-3.5 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleJumpToTime(edits.trimStart)}
                        style={{ backgroundColor: uiTheme.softControlBg, color: uiTheme.textPrimary }}
                        className="h-8 w-8 rounded-lg flex items-center justify-center cursor-pointer shrink-0"
                        title="Ir al inicio del tramo"
                      >
                        <SkipBack className="w-3.5 h-3.5" />
                      </button>

                      <button
                        type="button"
                        onClick={() => handleStepSeek(-0.2)}
                        style={{ backgroundColor: uiTheme.softControlBg, color: uiTheme.textPrimary }}
                        className="px-2 h-8 rounded-lg text-[10px] font-mono-tabular font-semibold cursor-pointer shrink-0"
                        title="Retroceder 0.2s"
                      >
                        -0.2s
                      </button>

                      <button
                        type="button"
                        onClick={togglePlayPause}
                        style={{ backgroundColor: uiTheme.accent }}
                        className="h-9 w-9 rounded-xl text-white flex items-center justify-center cursor-pointer hover:opacity-90 shrink-0"
                        aria-label={isPlaying ? 'Pausar video' : 'Reproducir video'}
                      >
                        {isPlaying ? (
                          <Pause className="w-4 h-4" />
                        ) : (
                          <Play className="w-4 h-4 ml-0.5" />
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => handleStepSeek(0.2)}
                        style={{ backgroundColor: uiTheme.softControlBg, color: uiTheme.textPrimary }}
                        className="px-2 h-8 rounded-lg text-[10px] font-mono-tabular font-semibold cursor-pointer shrink-0"
                        title="Avanzar 0.2s"
                      >
                        +0.2s
                      </button>

                      <button
                        type="button"
                        onClick={() => handleJumpToTime(edits.trimEnd)}
                        style={{ backgroundColor: uiTheme.softControlBg, color: uiTheme.textPrimary }}
                        className="h-8 w-8 rounded-lg flex items-center justify-center cursor-pointer shrink-0"
                        title="Ir al final del tramo"
                      >
                        <SkipForward className="w-3.5 h-3.5" />
                      </button>

                      <button
                        type="button"
                        onClick={() => onUpdateVideoEdits({ muted: !edits.muted })}
                        style={{ backgroundColor: uiTheme.softControlBg, color: uiTheme.textPrimary }}
                        className="h-8 w-8 rounded-lg flex items-center justify-center cursor-pointer shrink-0"
                        aria-label={edits.muted ? 'Activar sonido' : 'Silenciar'}
                      >
                        {edits.muted ? (
                          <VolumeX className="w-3.5 h-3.5" />
                        ) : (
                          <Volume2 className="w-3.5 h-3.5" />
                        )}
                      </button>

                      <span className="font-mono-tabular text-xs font-medium pl-1 whitespace-nowrap">
                        {formatTimecode(currentTime)} / {formatSeconds(edits.duration)}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          const t = Math.min(Math.floor(currentTime), Math.max(0, edits.trimEnd - 1));
                          onUpdateVideoEdits({ trimStart: t });
                        }}
                        style={{ backgroundColor: uiTheme.softControlBg, color: uiTheme.textPrimary }}
                        className="px-2.5 py-1.5 rounded-lg text-[11px] font-medium cursor-pointer whitespace-nowrap"
                      >
                        Inicio aquí
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const t = Math.max(
                            Math.ceil(currentTime),
                            Math.min(edits.duration, edits.trimStart + 1)
                          );
                          onUpdateVideoEdits({ trimEnd: t });
                        }}
                        style={{ backgroundColor: uiTheme.softControlBg, color: uiTheme.textPrimary }}
                        className="px-2.5 py-1.5 rounded-lg text-[11px] font-medium cursor-pointer whitespace-nowrap"
                      >
                        Fin aquí
                      </button>
                      <button
                        type="button"
                        onClick={handleAddMarker}
                        style={{ backgroundColor: uiTheme.softControlBg, color: uiTheme.textPrimary }}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-medium cursor-pointer whitespace-nowrap"
                      >
                        <Bookmark className="w-3 h-3" />
                        <span>Marcador</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleTestTrimSegment}
                        style={{ backgroundColor: uiTheme.softControlBg, color: uiTheme.accent }}
                        className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold cursor-pointer whitespace-nowrap"
                      >
                        Probar tramo
                      </button>
                    </div>
                  </div>

                  {/* Multi-Track Visual Timeline */}
                  <div className="space-y-2">
                    {/* Track 1: Video Clip & Markers */}
                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-[10px]" style={{ color: uiTheme.textMuted }}>
                        <span>Pista Video</span>
                        <span className="font-mono-tabular">
                          Tramo {formatSeconds(edits.trimStart)} – {formatSeconds(edits.trimEnd)} ({formatSeconds(Math.max(0, edits.trimEnd - edits.trimStart))})
                        </span>
                      </div>
                      <div
                        style={{ backgroundColor: uiTheme.softControlBg }}
                        className="relative h-6 w-full rounded-lg overflow-hidden"
                      >
                        <div
                          style={{
                            left: `${trimLeftPct}%`,
                            width: `${Math.max(2, trimRightPct - trimLeftPct)}%`,
                            backgroundColor: uiTheme.accent,
                          }}
                          className="absolute inset-y-0.5 rounded-md opacity-35"
                        />
                        {(edits.markers ?? []).map((mk) => {
                          const leftPct = Math.min(98, Math.max(1, (mk.timeSec / durationSafe) * 100));
                          return (
                            <button
                              key={mk.id}
                              type="button"
                              onClick={() => handleJumpToTime(mk.timeSec)}
                              style={{ left: `${leftPct}%` }}
                              title={`${mk.label} (${formatTimecode(mk.timeSec)})`}
                              className="absolute top-0.5 -translate-x-1/2 px-1 py-0.5 rounded bg-amber-500 text-[9px] font-bold text-white cursor-pointer hover:scale-105"
                            >
                              {mk.label.slice(0, 6)}
                            </button>
                          );
                        })}
                        <div
                          style={{
                            left: `${Math.min(100, Math.max(0, (currentTime / durationSafe) * 100))}%`,
                            backgroundColor: uiTheme.textPrimary,
                          }}
                          className="pointer-events-none absolute inset-y-0 w-0.5"
                        />
                      </div>
                    </div>

                    {/* Track 2: Timed Subtitles Lane */}
                    {(edits.timedCaptions?.length ?? 0) > 0 && (
                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-[10px]" style={{ color: uiTheme.textMuted }}>
                          <span>Pista Subtítulos ({edits.timedCaptions?.length ?? 0})</span>
                          <span>Pulsa un bloque para saltar</span>
                        </div>
                        <div
                          style={{ backgroundColor: uiTheme.softControlBg }}
                          className="relative h-5 w-full rounded-lg overflow-hidden"
                        >
                          {edits.timedCaptions!.map((sub) => {
                            const leftPct = Math.min(96, Math.max(0, (sub.startSec / durationSafe) * 100));
                            const widthPct = Math.max(4, ((sub.endSec - sub.startSec) / durationSafe) * 100);
                            return (
                              <button
                                key={sub.id}
                                type="button"
                                onClick={() => handleJumpToTime(sub.startSec)}
                                style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                                title={`${sub.text} (${formatTimecode(sub.startSec)} – ${formatTimecode(sub.endSec)})`}
                                className="absolute inset-y-0.5 rounded bg-sky-600/85 px-1 text-[9px] text-white truncate text-left cursor-pointer hover:bg-sky-500"
                              >
                                {sub.text}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    <input
                      type="range"
                      min={0}
                      max={durationSafe}
                      step={0.1}
                      value={Math.min(durationSafe, currentTime)}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        setCurrentTime(val);
                        if (videoRef.current) videoRef.current.currentTime = val;
                      }}
                      style={{ accentColor: uiTheme.accent }}
                      className="w-full cursor-pointer"
                      aria-label="Posición de reproducción"
                    />
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Right: 7-Tab Video Editing, Game Capture, Sound & AI Creation Controls */}
          <div
            style={{ backgroundColor: uiTheme.panelBg, borderColor: uiTheme.border }}
            className="lg:col-span-5 rounded-2xl border p-5 space-y-5"
          >
            <div
              style={{ backgroundColor: uiTheme.softControlBg }}
              className="grid grid-cols-4 sm:grid-cols-7 gap-1 p-1 rounded-xl"
            >
              {(
                [
                  { id: 'crear_ia', label: 'IA', icon: Wand2 },
                  { id: 'captura', label: 'Juego', icon: Gamepad2 },
                  { id: 'recorte', label: 'Recorte', icon: Scissors },
                  { id: 'color', label: 'Mejorar', icon: SlidersHorizontal },
                  { id: 'encuadre', label: 'Formato', icon: Crop },
                  { id: 'sonido', label: 'Sonido', icon: Volume2 },
                  { id: 'texto', label: 'Texto', icon: Type },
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
                      backgroundColor: active ? uiTheme.cardBg : 'transparent',
                      color: active ? uiTheme.textPrimary : uiTheme.textMuted,
                    }}
                    className="inline-flex flex-col items-center justify-center gap-0.5 py-2 px-1 text-[10px] font-medium rounded-lg cursor-pointer truncate"
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{tab.label}</span>
                  </button>
                );
              })}
            </div>

            {activeTab === 'captura' && (
              <div className="space-y-4">
                <div
                  style={{ backgroundColor: uiTheme.cardBg, borderColor: uiTheme.border }}
                  className="rounded-xl border p-4 space-y-3"
                >
                  <div className="flex items-start gap-2.5">
                    <Gamepad2 className="w-4 h-4 mt-0.5 shrink-0" style={{ color: uiTheme.accent }} />
                    <div>
                      <p className="text-xs font-semibold">
                        Capturadora de Clips de Juegos
                      </p>
                      <p className="text-[11px] mt-0.5 leading-relaxed" style={{ color: uiTheme.textMuted }}>
                        Graba la ventana de tu juego o navegador con audio interno y micrófono opcional, luego recorta y mejora la nitidez aquí mismo.
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="space-y-1">
                      <span className="block text-[11px] font-medium" style={{ color: uiTheme.textMuted }}>
                        Fluidez de captura
                      </span>
                      <div className="grid grid-cols-2 gap-1">
                        {([30, 60] as const).map((fps) => {
                          const locked = fps === 60 && !hasProAccess;
                          return (
                            <button
                              key={fps}
                              type="button"
                              disabled={isGameCapturing}
                              onClick={() => {
                                if (locked) {
                                  onOpenPlans();
                                  return;
                                }
                                setGameCaptureFps(fps);
                              }}
                              style={{
                                backgroundColor:
                                  gameCaptureFps === fps && !locked
                                    ? uiTheme.accent
                                    : uiTheme.softControlBg,
                                color:
                                  gameCaptureFps === fps && !locked ? '#FFFFFF' : uiTheme.textPrimary,
                              }}
                              className="inline-flex items-center justify-center gap-1 py-1.5 rounded-lg text-xs font-mono-tabular font-semibold cursor-pointer disabled:opacity-50"
                              title={locked ? 'Captura 60 FPS disponible desde Star Pro' : undefined}
                            >
                              {locked && <Lock className="w-3 h-3 shrink-0" />}
                              <span>{fps} fps</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="space-y-1">
                      <span className="block text-[11px] font-medium" style={{ color: uiTheme.textMuted }}>
                        Voz / Micrófono
                      </span>
                      <button
                        type="button"
                        disabled={isGameCapturing}
                        onClick={() => setGameCaptureMic((prev) => !prev)}
                        style={{
                          backgroundColor: gameCaptureMic ? uiTheme.accent : uiTheme.softControlBg,
                          color: gameCaptureMic ? '#FFFFFF' : uiTheme.textPrimary,
                        }}
                        className="w-full py-1.5 px-2.5 rounded-lg text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                      >
                        {gameCaptureMic ? (
                          <Mic className="w-3.5 h-3.5" />
                        ) : (
                          <MicOff className="w-3.5 h-3.5" />
                        )}
                        <span>{gameCaptureMic ? 'Mic incluido' : 'Solo juego'}</span>
                      </button>
                    </div>
                  </div>

                  {!isGameCapturing ? (
                    <button
                      type="button"
                      onClick={() => void handleStartGameCapture()}
                      style={{ backgroundColor: uiTheme.accent }}
                      className="w-full py-2.5 px-4 rounded-xl text-xs font-semibold text-white inline-flex items-center justify-center gap-2 cursor-pointer hover:opacity-90"
                    >
                      <Monitor className="w-4 h-4" />
                      <span>Elegir juego o ventana y grabar</span>
                    </button>
                  ) : (
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={handleTogglePauseGameCapture}
                        style={{ backgroundColor: uiTheme.softControlBg, color: uiTheme.textPrimary }}
                        className="py-2 rounded-xl text-xs font-medium cursor-pointer"
                      >
                        {gameCapturePaused ? 'Reanudar' : 'Pausar'}
                      </button>
                      <button
                        type="button"
                        onClick={handleStopGameCapture}
                        className="py-2 rounded-xl text-xs font-semibold bg-red-600 text-white cursor-pointer"
                      >
                        Finalizar ({formatSeconds(gameCaptureSeconds)})
                      </button>
                    </div>
                  )}
                </div>

                <div
                  style={{ backgroundColor: uiTheme.cardBg, borderColor: uiTheme.border }}
                  className="rounded-xl border p-3.5 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-semibold">Perfeccionamiento rápido de clip</p>
                    {!hasProAccess && (
                      <button
                        type="button"
                        onClick={onOpenPlans}
                        style={{ color: uiTheme.accent }}
                        className="inline-flex items-center gap-1 text-[10px] font-semibold hover:underline cursor-pointer"
                      >
                        <Lock className="w-3 h-3" />
                        <span>Star Pro</span>
                      </button>
                    )}
                  </div>
                  <p className="text-[11px]" style={{ color: uiTheme.textMuted }}>
                    Aplica nitidez de partida o formato vertical 9:16 para Shorts/Reels en un toque:
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        if (!hasProAccess) {
                          onOpenPlans();
                          return;
                        }
                        onUpdateVideoEdits({
                          filterPreset: 'vivido',
                          brightness: 104,
                          contrast: 120,
                          saturation: 128,
                          sharpen: 65,
                          clipBadge: 'HIGHLIGHT PRO',
                          audioEqPreset: 'gamer_bass',
                        });
                        showNotice('Mejora Gamer 60fps aplicada');
                      }}
                      style={{ backgroundColor: uiTheme.softControlBg, color: uiTheme.textPrimary }}
                      className="inline-flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-lg text-xs font-medium cursor-pointer hover:opacity-85"
                    >
                      {!hasProAccess && <Lock className="w-3 h-3 shrink-0" style={{ color: uiTheme.accent }} />}
                      <span>Realzar nitidez Gamer</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (!hasProAccess) {
                          onOpenPlans();
                          return;
                        }
                        onUpdateVideoEdits({ aspect: '9:16', zoom: 112 });
                        showNotice('Encuadre vertical 9:16 aplicado');
                      }}
                      style={{ backgroundColor: uiTheme.softControlBg, color: uiTheme.textPrimary }}
                      className="inline-flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-lg text-xs font-medium cursor-pointer hover:opacity-85"
                    >
                      {!hasProAccess && <Lock className="w-3 h-3 shrink-0" style={{ color: uiTheme.accent }} />}
                      <span>Formato Shorts 9:16</span>
                    </button>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'crear_ia' && (
              <div className="space-y-4">
                {/* Active Plan Quota Header Card */}
                <div
                  style={{
                    backgroundColor: uiTheme.cardBg,
                    borderColor: isQuotaReached ? '#DC2626' : uiTheme.border,
                  }}
                  className="rounded-xl border p-3.5 space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-semibold flex items-center gap-1.5">
                        <Wand2 className="w-3.5 h-3.5" style={{ color: uiTheme.accent }} />
                        <span>Crear Video con INCOGNIT · {activePlan.name}</span>
                      </p>
                      <p className="text-[11px] mt-0.5 leading-relaxed" style={{ color: uiTheme.textMuted }}>
                        {activePlan.aiSpeedLabel} · {activePlan.resolution} ·{' '}
                        {activePlan.watermarkLabel} · {activePlan.maxDurationLabel}
                      </p>
                    </div>
                    <span
                      style={{
                        backgroundColor: isQuotaReached ? '#FEF2F2' : uiTheme.softControlBg,
                        color: isQuotaReached ? '#DC2626' : uiTheme.accent,
                      }}
                      className="px-2 py-1 rounded-lg font-mono-tabular text-[11px] font-semibold shrink-0"
                    >
                      {monthlyLimit === null ? `${quotaUsed} / ∞` : `${quotaUsed} / ${monthlyLimit}`}
                    </span>
                  </div>

                  {monthlyLimit !== null ? (
                    <div className="space-y-1">
                      <div
                        style={{ backgroundColor: uiTheme.softControlBg }}
                        className="h-2 w-full rounded-full overflow-hidden"
                      >
                        <div
                          style={{
                            width: `${Math.min(100, (quotaUsed / monthlyLimit) * 100)}%`,
                            backgroundColor: isQuotaReached ? '#DC2626' : uiTheme.accent,
                          }}
                          className="h-full transition-all duration-300"
                        />
                      </div>
                      <div
                        className="flex items-center justify-between text-[11px]"
                        style={{ color: uiTheme.textMuted }}
                      >
                        <span>
                          {isQuotaReached
                            ? `Alcanzaste los ${monthlyLimit} videos de este mes`
                            : `Te quedan ${monthlyLimit - quotaUsed} videos este mes`}
                        </span>
                        <button
                          type="button"
                          onClick={onOpenPlans}
                          style={{ color: uiTheme.accent }}
                          className="font-semibold hover:underline cursor-pointer"
                        >
                          Mejorar plan
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between text-[11px]" style={{ color: uiTheme.accent }}>
                      <span className="font-semibold">
                        Star Elite activo · Videos ilimitados en 4K sin marca de agua
                      </span>
                      <span className="font-mono-tabular">{quotaUsed} este mes</span>
                    </div>
                  )}
                </div>

                {isQuotaReached && monthlyLimit !== null ? (
                  <div
                    style={{ backgroundColor: uiTheme.softControlBg, borderColor: '#DC2626' }}
                    className="rounded-xl border p-3.5 space-y-2.5"
                  >
                    <p className="text-xs font-semibold text-red-600 flex items-center gap-1.5">
                      <Lock className="w-3.5 h-3.5" />
                      <span>Límite mensual de {monthlyLimit} videos alcanzado</span>
                    </p>
                    <p className="text-[11px] leading-relaxed" style={{ color: uiTheme.textMuted }}>
                      Tu plan {activePlan.name} incluye {activePlan.monthlyVideoLabel}. Pasa a{' '}
                      {effectivePlanId === 'basico'
                        ? 'Star Pro ($10.000/mes · 100 videos 1080p) o Star Elite ($25.000/mes · ilimitados 4K)'
                        : 'Star Elite ($25.000/mes · videos ilimitados 4K y entrenamiento con tu estilo)'}{' '}
                      para seguir creando sin pausas.
                    </p>
                    <button
                      type="button"
                      onClick={onOpenPlans}
                      style={{ backgroundColor: uiTheme.accent }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-white cursor-pointer hover:opacity-90"
                    >
                      <Crown className="w-3.5 h-3.5" />
                      <span>Ver planes Studios Star</span>
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="space-y-1.5">
                      <label
                        htmlFor="ai-video-prompt"
                        className="block text-[11px] font-medium"
                        style={{ color: uiTheme.textMuted }}
                      >
                        Describe la escena del video que quieres crear
                      </label>
                      <textarea
                        id="ai-video-prompt"
                        rows={3}
                        maxLength={800}
                        value={aiVideoPrompt}
                        onChange={(e) => setAiVideoPrompt(e.target.value)}
                        placeholder="Ej. Un velero navegando al atardecer dorado con brisa suave y estrellas apareciendo..."
                        style={inputStyle}
                        className="w-full rounded-xl border px-3 py-2 text-xs leading-relaxed focus:outline-none resize-none"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <span className="block text-[11px] font-medium" style={{ color: uiTheme.textMuted }}>
                        Ideas rápidas
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {AI_VIDEO_PROMPT_IDEAS.map((idea) => (
                          <button
                            key={idea}
                            type="button"
                            onClick={() => setAiVideoPrompt(idea)}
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
                        Estilo cinematográfico
                      </span>
                      <div className="grid grid-cols-2 gap-1.5">
                        {AI_VIDEO_STYLES.map((st) => {
                          const active = aiVideoStyle === st;
                          return (
                            <button
                              key={st}
                              type="button"
                              onClick={() => setAiVideoStyle(st)}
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

                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1.5">
                        <span className="block text-[11px] font-medium" style={{ color: uiTheme.textMuted }}>
                          Formato
                        </span>
                        <div className="grid grid-cols-3 gap-1">
                          {(['16:9', '1:1', '3:4'] as const).map((ratio) => {
                            const active = aiVideoAspect === ratio;
                            return (
                              <button
                                key={ratio}
                                type="button"
                                onClick={() => setAiVideoAspect(ratio)}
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

                      <div className="space-y-1.5">
                        <span className="block text-[11px] font-medium" style={{ color: uiTheme.textMuted }}>
                          Duración escena ({activePlan.maxDurationLabel})
                        </span>
                        <div className="grid grid-cols-4 gap-1">
                          {([5, 7, 9, 15] as const).map((sec) => {
                            const locked = sec === 15 && planId === 'basico';
                            const active = aiVideoDuration === sec;
                            return (
                              <button
                                key={sec}
                                type="button"
                                onClick={() => {
                                  if (locked) {
                                    onOpenPlans();
                                    return;
                                  }
                                  setAiVideoDuration(sec);
                                }}
                                style={{
                                  backgroundColor: active ? uiTheme.softControlBg : uiTheme.cardBg,
                                  borderColor: active ? uiTheme.accent : uiTheme.border,
                                  color: locked ? uiTheme.textMuted : uiTheme.textPrimary,
                                }}
                                className="py-1.5 rounded-lg border font-mono-tabular text-[11px] font-medium cursor-pointer inline-flex items-center justify-center gap-0.5"
                                title={locked ? 'Disponible en Star Pro y Star Elite' : undefined}
                              >
                                {locked && <Lock className="w-2.5 h-2.5" />}
                                <span>{sec}s</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>

                    <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
                      <input
                        type="checkbox"
                        checked={aiIncludeSubtitles}
                        onChange={(e) => setAiIncludeSubtitles(e.target.checked)}
                        style={{ accentColor: uiTheme.accent }}
                        className="h-4 w-4 cursor-pointer"
                      />
                      <span>Incluir subtítulos poéticos generados por IA</span>
                    </label>

                    {/* Star Elite: Entrena la IA con tu estilo */}
                    {activePlan.customAiStyleTraining ? (
                      <div
                        style={{ backgroundColor: uiTheme.cardBg, borderColor: uiTheme.accent }}
                        className="rounded-xl border p-3 space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-semibold flex items-center gap-1" style={{ color: uiTheme.accent }}>
                            <Sparkles className="w-3.5 h-3.5" />
                            <span>Entrena la IA con tu estilo (Star Elite)</span>
                          </span>
                          <button
                            type="button"
                            disabled={savingStyle}
                            onClick={() => void handleSaveEliteStyle()}
                            style={{ backgroundColor: uiTheme.softControlBg, color: uiTheme.textPrimary }}
                            className="px-2 py-0.5 rounded-md text-[10px] font-semibold cursor-pointer hover:opacity-85 disabled:opacity-50"
                          >
                            {savingStyle ? 'Guardando...' : 'Guardar estilo'}
                          </button>
                        </div>
                        <input
                          type="text"
                          maxLength={400}
                          value={styleDraft}
                          onChange={(e) => setStyleDraft(e.target.value)}
                          placeholder="Ej. Poesía nostálgica, tonos dorados suaves y metáforas de estrellas..."
                          style={inputStyle}
                          className="w-full rounded-lg border px-2.5 py-1.5 text-[11px] focus:outline-none"
                        />
                      </div>
                    ) : (
                      <div
                        style={{ backgroundColor: uiTheme.softControlBg, borderColor: uiTheme.border }}
                        className="rounded-xl border px-3 py-2 flex items-center justify-between gap-2"
                      >
                        <span className="text-[11px]" style={{ color: uiTheme.textMuted }}>
                          Entrena la IA con tu estilo y exporta en 4K con Star Elite
                        </span>
                        <button
                          type="button"
                          onClick={onOpenPlans}
                          style={{ color: uiTheme.accent }}
                          className="text-[11px] font-semibold hover:underline cursor-pointer shrink-0"
                        >
                          Ver Star Elite
                        </button>
                      </div>
                    )}

                    {aiVideoError && (
                      <p className="text-xs font-medium text-red-600 leading-relaxed">
                        {aiVideoError}
                      </p>
                    )}

                    <button
                      type="button"
                      disabled={aiVideoPhase !== 'idle' || !aiVideoPrompt.trim()}
                      onClick={() => void handleGenerateAiVideo()}
                      style={{ backgroundColor: uiTheme.accent }}
                      className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold text-white cursor-pointer hover:opacity-90 disabled:opacity-50"
                    >
                      {aiVideoPhase === 'scripting' ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>
                            {activePlan.aiSpeed === 'lenta'
                              ? 'INCOGNIT preparando en cola estándar...'
                              : 'Componiendo escenas con INCOGNIT...'}
                          </span>
                        </>
                      ) : aiVideoPhase === 'rendering' ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span className="font-mono-tabular">
                            Renderizando video {activePlan.resolution} {aiRenderProgress}%
                          </span>
                        </>
                      ) : (
                        <>
                          <Wand2 className="w-4 h-4" />
                          <span>
                            {monthlyLimit === null
                              ? 'Generar video IA 4K prioritario'
                              : `Generar video IA ${activePlan.resolution} (${Math.max(0, monthlyLimit - quotaUsed)} disp.)`}
                          </span>
                        </>
                      )}
                    </button>
                  </>
                )}

                {aiVideoHistory.length > 0 && (
                  <div className="space-y-2 pt-2 border-t" style={{ borderColor: uiTheme.border }}>
                    <p className="text-[11px] font-semibold" style={{ color: uiTheme.textMuted }}>
                      Videos IA creados en esta sesión ({aiVideoHistory.length})
                    </p>
                    <div className="space-y-1.5">
                      {aiVideoHistory.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            void onUploadVideo(item.file);
                            onUpdateVideoEdits({ caption: item.title });
                            showNotice(`Cargado: "${item.title}"`);
                          }}
                          style={{ backgroundColor: uiTheme.cardBg, borderColor: uiTheme.border }}
                          className="w-full rounded-xl border px-3 py-2 text-left flex items-center justify-between gap-2 hover:opacity-85 cursor-pointer"
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-medium truncate">{item.title}</p>
                            <p className="text-[10px] truncate" style={{ color: uiTheme.textMuted }}>
                              {item.prompt}
                            </p>
                          </div>
                          <span
                            className="font-mono-tabular text-[11px] shrink-0"
                            style={{ color: uiTheme.accent }}
                          >
                            {item.durationSeconds}s
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Planes oficiales Studios Star v4.0 */}
                <div
                  style={{ borderColor: uiTheme.border }}
                  className="pt-3 border-t space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-semibold flex items-center gap-1.5">
                      <Crown className="w-3.5 h-3.5" style={{ color: uiTheme.accent }} />
                      <span>Planes Studios Star · 5.5</span>
                    </p>
                    <button
                      type="button"
                      onClick={onOpenPlans}
                      style={{ color: uiTheme.accent }}
                      className="text-[11px] font-semibold hover:underline cursor-pointer"
                    >
                      Comparar y cambiar
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {STUDIO_PLAN_LIST.map((plan) => {
                      const isCurrent = plan.id === planId;
                      return (
                        <button
                          key={plan.id}
                          type="button"
                          onClick={onOpenPlans}
                          style={{
                            backgroundColor: isCurrent ? uiTheme.softControlBg : uiTheme.cardBg,
                            borderColor: isCurrent ? uiTheme.accent : uiTheme.border,
                          }}
                          className="rounded-xl border p-2.5 space-y-1 text-left cursor-pointer hover:opacity-90"
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-[11px] font-semibold truncate">{plan.name}</span>
                            {isCurrent && (
                              <span
                                style={{ color: uiTheme.accent }}
                                className="text-[9px] font-bold uppercase shrink-0"
                              >
                                Activo
                              </span>
                            )}
                          </div>
                          <p
                            className="text-[11px] font-semibold font-mono-tabular"
                            style={{ color: uiTheme.accent }}
                          >
                            {plan.priceLabel}
                          </p>
                          <p className="text-[10px] leading-snug" style={{ color: uiTheme.textMuted }}>
                            {plan.monthlyVideoLabel} · {plan.maxDurationLabel} · {plan.resolution}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'recorte' && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <div className="flex justify-between text-xs mb-1">
                      <span style={{ color: uiTheme.textMuted }}>Inicio</span>
                      <span className="font-mono-tabular">{formatSeconds(edits.trimStart)}</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={Math.max(0, edits.trimEnd - 1)}
                      value={edits.trimStart}
                      disabled={!videoObjectUrl}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        onUpdateVideoEdits({ trimStart: val });
                        if (videoRef.current) videoRef.current.currentTime = val;
                      }}
                      style={{ accentColor: uiTheme.accent }}
                      className="w-full cursor-pointer"
                    />
                  </div>
                  <div>
                    <div className="flex justify-between text-xs mb-1">
                      <span style={{ color: uiTheme.textMuted }}>Fin</span>
                      <span className="font-mono-tabular">{formatSeconds(edits.trimEnd)}</span>
                    </div>
                    <input
                      type="range"
                      min={Math.min(durationSafe, edits.trimStart + 1)}
                      max={durationSafe}
                      value={edits.trimEnd}
                      disabled={!videoObjectUrl}
                      onChange={(e) => onUpdateVideoEdits({ trimEnd: Number(e.target.value) })}
                      style={{ accentColor: uiTheme.accent }}
                      className="w-full cursor-pointer"
                    />
                  </div>
                </div>

                <div>
                  <span className="block text-xs font-medium mb-2" style={{ color: uiTheme.textMuted }}>
                    Velocidad (cámara lenta / rápida)
                  </span>
                  <div className="grid grid-cols-7 gap-1">
                    {([0.25, 0.5, 0.75, 1, 1.25, 1.5, 2] as const).map((rate) => {
                      const locked = (rate === 0.25 || rate === 0.5 || rate === 2) && !hasProAccess;
                      const active = edits.playbackRate === rate && !locked;
                      return (
                        <button
                          key={rate}
                          type="button"
                          onClick={() => {
                            if (locked) {
                              onOpenPlans();
                              return;
                            }
                            onUpdateVideoEdits({ playbackRate: rate });
                          }}
                          style={{
                            backgroundColor: active ? uiTheme.accent : uiTheme.softControlBg,
                            color: active ? '#FFFFFF' : uiTheme.textPrimary,
                          }}
                          className="inline-flex items-center justify-center gap-0.5 py-1.5 rounded-lg text-[11px] font-mono-tabular font-medium cursor-pointer"
                          title={locked ? 'Velocidades extremas disponibles en Star Pro' : undefined}
                        >
                          {locked && <Lock className="w-2.5 h-2.5 shrink-0" />}
                          <span>{rate}x</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span style={{ color: uiTheme.textMuted }}>Volumen del video</span>
                    <span className="font-mono-tabular">{edits.volume}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={edits.volume}
                    onChange={(e) => onUpdateVideoEdits({ volume: Number(e.target.value) })}
                    style={{ accentColor: uiTheme.accent }}
                    className="w-full cursor-pointer"
                  />
                </div>

                  <div className="flex flex-wrap gap-4 text-xs pt-1">
                    <label className="inline-flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={edits.muted}
                        onChange={(e) => onUpdateVideoEdits({ muted: e.target.checked })}
                        style={{ accentColor: uiTheme.accent }}
                        className="h-4 w-4 cursor-pointer"
                      />
                      <span>Silenciar audio</span>
                    </label>

                    <label className="inline-flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={edits.loop}
                        onChange={(e) => onUpdateVideoEdits({ loop: e.target.checked })}
                        style={{ accentColor: uiTheme.accent }}
                        className="h-4 w-4 cursor-pointer"
                      />
                      <span>Repetir tramo en bucle</span>
                    </label>
                  </div>

                  {/* Transiciones Visuales (Fade In / Fade Out) */}
                  <div
                    style={{ borderColor: uiTheme.border }}
                    className="pt-3 border-t grid grid-cols-2 gap-3"
                  >
                    <div>
                      <div className="flex justify-between text-xs mb-1">
                        <span style={{ color: uiTheme.textMuted }}>Fade entrada</span>
                        <span className="font-mono-tabular">{(edits.fadeInVideo ?? 0).toFixed(1)}s</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={2.5}
                        step={0.1}
                        value={edits.fadeInVideo ?? 0}
                        onChange={(e) => onUpdateVideoEdits({ fadeInVideo: Number(e.target.value) })}
                        style={{ accentColor: uiTheme.accent }}
                        className="w-full cursor-pointer"
                      />
                    </div>
                    <div>
                      <div className="flex justify-between text-xs mb-1">
                        <span style={{ color: uiTheme.textMuted }}>Fade salida</span>
                        <span className="font-mono-tabular">{(edits.fadeOutVideo ?? 0).toFixed(1)}s</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={2.5}
                        step={0.1}
                        value={edits.fadeOutVideo ?? 0}
                        onChange={(e) => onUpdateVideoEdits({ fadeOutVideo: Number(e.target.value) })}
                        style={{ accentColor: uiTheme.accent }}
                        className="w-full cursor-pointer"
                      />
                    </div>
                  </div>

                  {/* Marcadores de escena */}
                  <div
                    style={{ borderColor: uiTheme.border }}
                    className="pt-3 border-t space-y-2"
                  >
                    <span className="block text-xs font-medium" style={{ color: uiTheme.textMuted }}>
                      Marcadores y capítulos ({edits.markers?.length ?? 0})
                    </span>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={newMarkerLabel}
                        onChange={(e) => setNewMarkerLabel(e.target.value)}
                        maxLength={32}
                        placeholder="Etiqueta (ej. Intro, Clímax)"
                        style={inputStyle}
                        className="flex-1 rounded-lg border px-2.5 py-1.5 text-xs focus:outline-none"
                      />
                      <button
                        type="button"
                        disabled={!videoObjectUrl}
                        onClick={handleAddMarker}
                        style={{ backgroundColor: uiTheme.softControlBg, color: uiTheme.textPrimary }}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer disabled:opacity-50 whitespace-nowrap"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Fijar en {formatTimecode(currentTime)}</span>
                      </button>
                    </div>
                    {(edits.markers?.length ?? 0) > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {edits.markers!.map((mk) => (
                          <div
                            key={mk.id}
                            style={{ backgroundColor: uiTheme.cardBg, borderColor: uiTheme.border }}
                            className="inline-flex items-center gap-1.5 rounded-lg border px-2 py-1 text-[11px]"
                          >
                            <button
                              type="button"
                              onClick={() => handleJumpToTime(mk.timeSec)}
                              className="font-medium hover:underline cursor-pointer"
                            >
                              {mk.label} · <span className="font-mono-tabular">{formatTimecode(mk.timeSec)}</span>
                            </button>
                            <button
                              type="button"
                              aria-label="Eliminar marcador"
                              onClick={() =>
                                onUpdateVideoEdits({
                                  markers: (edits.markers ?? []).filter((m) => m.id !== mk.id),
                                })
                              }
                              className="text-red-500 hover:opacity-75 cursor-pointer"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
            )}

            {activeTab === 'color' && (
              <div className="space-y-4">
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-medium" style={{ color: uiTheme.textMuted }}>
                      Recetas rápidas de video
                    </span>
                    {!hasProAccess && (
                      <button
                        type="button"
                        onClick={onOpenPlans}
                        style={{ color: uiTheme.accent }}
                        className="inline-flex items-center gap-1 text-[10px] font-semibold hover:underline cursor-pointer"
                      >
                        <Lock className="w-3 h-3" />
                        <span>Star Pro</span>
                      </button>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {VIDEO_QUICK_PRESETS.map((recipe) => (
                      <button
                        key={recipe.id}
                        type="button"
                        onClick={() => {
                          if (!hasProAccess) {
                            onOpenPlans();
                            return;
                          }
                          onUpdateVideoEdits(recipe.patch);
                        }}
                        style={{
                          backgroundColor: uiTheme.softControlBg,
                          color: uiTheme.textPrimary,
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer hover:opacity-85"
                      >
                        {!hasProAccess ? (
                          <Lock className="w-3 h-3" style={{ color: uiTheme.accent }} />
                        ) : (
                          <Sparkles className="w-3 h-3" style={{ color: uiTheme.accent }} />
                        )}
                        <span>{recipe.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <span className="block text-xs font-medium mb-2" style={{ color: uiTheme.textMuted }}>
                    Filtro base
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {MEDIA_FILTER_PRESETS.map((fp) => {
                      const active = edits.filterPreset === fp.id;
                      return (
                        <button
                          key={fp.id}
                          type="button"
                          onClick={() =>
                            onUpdateVideoEdits({ filterPreset: fp.id as MediaFilterPresetId })
                          }
                          style={{
                            backgroundColor: active ? uiTheme.accent : uiTheme.softControlBg,
                            color: active ? '#FFFFFF' : uiTheme.textPrimary,
                          }}
                          className="px-2.5 py-1 rounded-lg text-xs font-medium cursor-pointer"
                        >
                          {fp.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <div className="flex justify-between text-xs mb-1">
                      <span style={{ color: uiTheme.textMuted }}>Brillo</span>
                      <span className="font-mono-tabular">{edits.brightness}%</span>
                    </div>
                    <input
                      type="range"
                      min={60}
                      max={140}
                      value={edits.brightness}
                      onChange={(e) => onUpdateVideoEdits({ brightness: Number(e.target.value) })}
                      style={{ accentColor: uiTheme.accent }}
                      className="w-full cursor-pointer"
                    />
                  </div>
                  <div>
                    <div className="flex justify-between text-xs mb-1">
                      <span style={{ color: uiTheme.textMuted }}>Contraste</span>
                      <span className="font-mono-tabular">{edits.contrast}%</span>
                    </div>
                    <input
                      type="range"
                      min={60}
                      max={140}
                      value={edits.contrast}
                      onChange={(e) => onUpdateVideoEdits({ contrast: Number(e.target.value) })}
                      style={{ accentColor: uiTheme.accent }}
                      className="w-full cursor-pointer"
                    />
                  </div>
                  <div>
                    <div className="flex justify-between text-xs mb-1">
                      <span style={{ color: uiTheme.textMuted }}>Saturación</span>
                      <span className="font-mono-tabular">{edits.saturation}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={180}
                      value={edits.saturation}
                      onChange={(e) => onUpdateVideoEdits({ saturation: Number(e.target.value) })}
                      style={{ accentColor: uiTheme.accent }}
                      className="w-full cursor-pointer"
                    />
                  </div>
                  <div>
                    <div className="flex justify-between text-xs mb-1">
                      <span style={{ color: uiTheme.textMuted }}>Calidez</span>
                      <span className="font-mono-tabular">{edits.warmth ?? 0}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={60}
                      value={edits.warmth ?? 0}
                      onChange={(e) => onUpdateVideoEdits({ warmth: Number(e.target.value) })}
                      style={{ accentColor: uiTheme.accent }}
                      className="w-full cursor-pointer"
                    />
                  </div>
                  <div>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="inline-flex items-center gap-1" style={{ color: uiTheme.textMuted }}>
                        {!hasProAccess && <Lock className="w-3 h-3" style={{ color: uiTheme.accent }} />}
                        <span>Nitidez / Claridad gamer</span>
                      </span>
                      {hasProAccess ? (
                        <span className="font-mono-tabular">{edits.sharpen ?? 0}%</span>
                      ) : (
                        <button
                          type="button"
                          onClick={onOpenPlans}
                          style={{ color: uiTheme.accent }}
                          className="text-[11px] font-semibold hover:underline cursor-pointer"
                        >
                          Desbloquear Pro
                        </button>
                      )}
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={hasProAccess ? edits.sharpen ?? 0 : 0}
                      onChange={(e) => {
                        if (!hasProAccess) {
                          onOpenPlans();
                          return;
                        }
                        onUpdateVideoEdits({ sharpen: Number(e.target.value) });
                      }}
                      style={{ accentColor: uiTheme.accent }}
                      className="w-full cursor-pointer"
                    />
                  </div>
                    <div>
                      <div className="flex justify-between text-xs mb-1">
                        <span style={{ color: uiTheme.textMuted }}>Matiz (Hue)</span>
                        <span className="font-mono-tabular">{edits.hueRotate ?? 0}°</span>
                      </div>
                      <input
                        type="range"
                        min={-180}
                        max={180}
                        step={5}
                        value={edits.hueRotate ?? 0}
                        onChange={(e) => onUpdateVideoEdits({ hueRotate: Number(e.target.value) })}
                        style={{ accentColor: uiTheme.accent }}
                        className="w-full cursor-pointer"
                      />
                    </div>
                    <div>
                      <div className="flex justify-between text-xs mb-1">
                        <span style={{ color: uiTheme.textMuted }}>Suavizado / Desenfoque</span>
                        <span className="font-mono-tabular">{(edits.blur ?? 0).toFixed(1)}px</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={4}
                        step={0.2}
                        value={edits.blur ?? 0}
                        onChange={(e) => onUpdateVideoEdits({ blur: Number(e.target.value) })}
                        style={{ accentColor: uiTheme.accent }}
                        className="w-full cursor-pointer"
                      />
                    </div>
                    <div>
                      <div className="flex justify-between text-xs mb-1">
                        <span style={{ color: uiTheme.textMuted }}>Viñeta cinematográfica</span>
                        <span className="font-mono-tabular">{edits.vignette ?? 0}%</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={80}
                        value={edits.vignette ?? 0}
                        onChange={(e) => onUpdateVideoEdits({ vignette: Number(e.target.value) })}
                        style={{ accentColor: uiTheme.accent }}
                        className="w-full cursor-pointer"
                      />
                    </div>
                  </div>

                  <label
                    style={{ backgroundColor: uiTheme.cardBg, borderColor: uiTheme.border }}
                    className="flex items-center justify-between gap-3 rounded-xl border p-3 text-xs cursor-pointer"
                  >
                    <span className="inline-flex items-center gap-2 font-medium">
                      <Clapperboard className="w-4 h-4" style={{ color: uiTheme.accent }} />
                      <span>Barras cinematográficas 2.39:1 (Letterbox)</span>
                    </span>
                    <input
                      type="checkbox"
                      checked={Boolean(edits.letterboxBars)}
                      onChange={(e) => onUpdateVideoEdits({ letterboxBars: e.target.checked })}
                      style={{ accentColor: uiTheme.accent }}
                      className="h-4 w-4 cursor-pointer"
                    />
                  </label>
                </div>
            )}

            {activeTab === 'encuadre' && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <span className="block text-xs font-medium mb-1.5" style={{ color: uiTheme.textMuted }}>
                      Proporción del lienzo
                    </span>
                    <select
                      value={edits.aspect ?? 'original'}
                      onChange={(e) => {
                        const nextAspect = e.target.value as VideoAspectId;
                        if (nextAspect === '9:16' && !hasProAccess) {
                          onOpenPlans();
                          return;
                        }
                        onUpdateVideoEdits({ aspect: nextAspect });
                      }}
                      style={inputStyle}
                      className="w-full rounded-lg border px-2.5 py-2 text-xs focus:outline-none"
                    >
                      <option value="original">16:9 Panorámico (Original)</option>
                      <option value="9:16">
                        {hasProAccess
                          ? '9:16 Vertical Shorts / Reels'
                          : '9:16 Vertical Shorts / Reels · Star Pro'}
                      </option>
                      {MEDIA_ASPECT_OPTIONS.map((opt) => (
                        <option key={opt.id} value={opt.id}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <span className="block text-xs font-medium mb-1.5" style={{ color: uiTheme.textMuted }}>
                      Marco en la carta
                    </span>
                    <select
                      value={edits.frame}
                      onChange={(e) =>
                        onUpdateVideoEdits({ frame: e.target.value as MediaFrameId })
                      }
                      style={inputStyle}
                      className="w-full rounded-lg border px-2.5 py-2 text-xs focus:outline-none"
                    >
                      {MEDIA_FRAME_OPTIONS.map((fr) => (
                        <option key={fr.id} value={fr.id}>
                          {fr.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span style={{ color: uiTheme.textMuted }}>Zoom / Reencuadre</span>
                    <span className="font-mono-tabular">{edits.zoom ?? 100}%</span>
                  </div>
                  <input
                    type="range"
                    min={100}
                    max={160}
                    value={edits.zoom ?? 100}
                    onChange={(e) => onUpdateVideoEdits({ zoom: Number(e.target.value) })}
                    style={{ accentColor: uiTheme.accent }}
                    className="w-full cursor-pointer"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <div className="flex justify-between text-xs mb-1">
                      <span style={{ color: uiTheme.textMuted }}>Mover X (Pan)</span>
                      <span className="font-mono-tabular">{edits.panX ?? 0}%</span>
                    </div>
                    <input
                      type="range"
                      min={-40}
                      max={40}
                      value={edits.panX ?? 0}
                      onChange={(e) => onUpdateVideoEdits({ panX: Number(e.target.value) })}
                      style={{ accentColor: uiTheme.accent }}
                      className="w-full cursor-pointer"
                    />
                  </div>
                  <div>
                    <div className="flex justify-between text-xs mb-1">
                      <span style={{ color: uiTheme.textMuted }}>Mover Y (Tilt)</span>
                      <span className="font-mono-tabular">{edits.panY ?? 0}%</span>
                    </div>
                    <input
                      type="range"
                      min={-40}
                      max={40}
                      value={edits.panY ?? 0}
                      onChange={(e) => onUpdateVideoEdits({ panY: Number(e.target.value) })}
                      style={{ accentColor: uiTheme.accent }}
                      className="w-full cursor-pointer"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateVideoEdits({ rotation: ((edits.rotation ?? 0) + 90) % 360 })
                    }
                    style={{ backgroundColor: uiTheme.softControlBg, color: uiTheme.textPrimary }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer"
                  >
                    <RotateCw className="w-3.5 h-3.5" />
                    <span>Rotar 90°</span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      onUpdateVideoEdits({ flipHorizontal: !edits.flipHorizontal })
                    }
                    style={{
                      backgroundColor: edits.flipHorizontal
                        ? uiTheme.accent
                        : uiTheme.softControlBg,
                      color: edits.flipHorizontal ? '#FFFFFF' : uiTheme.textPrimary,
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer"
                  >
                    <FlipHorizontal2 className="w-3.5 h-3.5" />
                    <span>Espejo H</span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      onUpdateVideoEdits({ flipVertical: !edits.flipVertical })
                    }
                    style={{
                      backgroundColor: edits.flipVertical
                        ? uiTheme.accent
                        : uiTheme.softControlBg,
                      color: edits.flipVertical ? '#FFFFFF' : uiTheme.textPrimary,
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer"
                  >
                    <FlipVertical2 className="w-3.5 h-3.5" />
                    <span>Voltear V</span>
                  </button>

                  {(edits.panX || edits.panY || (edits.zoom ?? 100) !== 100 || edits.rotation) ? (
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateVideoEdits({ zoom: 100, panX: 0, panY: 0, rotation: 0 })
                      }
                      style={{ color: uiTheme.textMuted }}
                      className="text-[11px] hover:underline cursor-pointer ml-auto"
                    >
                      Centrar encuadre
                    </button>
                  ) : null}
                </div>
              </div>
            )}

            {activeTab === 'sonido' && (
              <div className="space-y-4">
                <div
                  style={{ backgroundColor: uiTheme.cardBg, borderColor: uiTheme.border }}
                  className="rounded-xl border p-3 space-y-1.5"
                >
                  <div className="flex items-center justify-between text-[11px]">
                    <span style={{ color: uiTheme.textMuted }}>Medidor de señal en vivo</span>
                    <span className="font-mono-tabular">
                      {edits.muted ? 'Silenciado' : `${audioMeterLevel}%`}
                    </span>
                  </div>
                  <div
                    style={{ backgroundColor: uiTheme.softControlBg }}
                    className="h-2 w-full rounded-full overflow-hidden"
                  >
                    <div
                      style={{
                        width: `${audioMeterLevel}%`,
                        backgroundColor: audioMeterLevel > 84 ? '#DC2626' : uiTheme.accent,
                      }}
                      className="h-full transition-all duration-100"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span style={{ color: uiTheme.textMuted }}>Volumen base del clip</span>
                    <span className="font-mono-tabular">{edits.volume}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={edits.volume}
                    onChange={(e) => onUpdateVideoEdits({ volume: Number(e.target.value) })}
                    style={{ accentColor: uiTheme.accent }}
                    className="w-full cursor-pointer"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="inline-flex items-center gap-1" style={{ color: uiTheme.textMuted }}>
                      {!hasProAccess && <Lock className="w-3 h-3" style={{ color: uiTheme.accent }} />}
                      <span>Impulso / Ganancia de audio (hasta {hasProAccess ? '200%' : '100%'})</span>
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="font-mono-tabular">
                        {hasProAccess ? edits.audioGain ?? 100 : Math.min(100, edits.audioGain ?? 100)}%
                      </span>
                      {!hasProAccess && (
                        <button
                          type="button"
                          onClick={onOpenPlans}
                          style={{ color: uiTheme.accent }}
                          className="text-[11px] font-semibold hover:underline cursor-pointer"
                        >
                          200% en Pro
                        </button>
                      )}
                    </div>
                  </div>
                  <input
                    type="range"
                    min={20}
                    max={hasProAccess ? 200 : 100}
                    step={5}
                    value={hasProAccess ? edits.audioGain ?? 100 : Math.min(100, edits.audioGain ?? 100)}
                    onChange={(e) => onUpdateVideoEdits({ audioGain: Number(e.target.value) })}
                    style={{ accentColor: uiTheme.accent }}
                    className="w-full cursor-pointer"
                  />
                </div>

                <div>
                  <span className="block text-xs font-medium mb-2" style={{ color: uiTheme.textMuted }}>
                    Perfil de ecualización del video
                  </span>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(
                      [
                        { id: 'normal', label: 'Original plano' },
                        { id: 'voz_clara', label: 'Voz clara' },
                        { id: 'gamer_bass', label: 'Impacto Gamer Bass' },
                        { id: 'navidad_calida', label: 'Calidez Navidad' },
                      ] as const
                    ).map((preset) => {
                      const locked = preset.id !== 'normal' && !hasProAccess;
                      const active = (edits.audioEqPreset ?? 'normal') === preset.id && !locked;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => {
                            if (locked) {
                              onOpenPlans();
                              return;
                            }
                            onUpdateVideoEdits({ audioEqPreset: preset.id });
                          }}
                          style={{
                            backgroundColor: active ? uiTheme.accent : uiTheme.softControlBg,
                            color: active ? '#FFFFFF' : uiTheme.textPrimary,
                          }}
                          className="inline-flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-lg text-xs font-medium cursor-pointer"
                        >
                          {locked && <Lock className="w-3 h-3 shrink-0" style={{ color: uiTheme.accent }} />}
                          <span>{preset.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex flex-wrap gap-4 text-xs pt-1">
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={hasProAccess ? Boolean(edits.fadeAudio) : false}
                      onChange={(e) => {
                        if (!hasProAccess) {
                          onOpenPlans();
                          return;
                        }
                        onUpdateVideoEdits({ fadeAudio: e.target.checked });
                      }}
                      style={{ accentColor: uiTheme.accent }}
                      className="h-4 w-4 cursor-pointer"
                    />
                    <span className="inline-flex items-center gap-1">
                      {!hasProAccess && <Lock className="w-3 h-3" style={{ color: uiTheme.accent }} />}
                      <span>Entrada y salida suave de audio (Fade{hasProAccess ? '' : ' · Pro'})</span>
                    </span>
                  </label>

                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={edits.muted}
                      onChange={(e) => onUpdateVideoEdits({ muted: e.target.checked })}
                      style={{ accentColor: uiTheme.accent }}
                      className="h-4 w-4 cursor-pointer"
                    />
                    <span>Silenciar pista de video</span>
                  </label>

                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={edits.loop}
                      onChange={(e) => onUpdateVideoEdits({ loop: e.target.checked })}
                      style={{ accentColor: uiTheme.accent }}
                      className="h-4 w-4 cursor-pointer"
                    />
                    <span>Repetir en bucle</span>
                  </label>
                </div>
              </div>
            )}

            {activeTab === 'texto' && (
              <div className="space-y-4">
                <div>
                  <label
                    htmlFor="video-studio-badge"
                    className="block text-xs font-medium mb-1.5"
                    style={{ color: uiTheme.textMuted }}
                  >
                    Etiqueta en esquina (ej. HIGHLIGHT PRO, 60FPS, NAVIDAD)
                  </label>
                  <input
                    id="video-studio-badge"
                    type="text"
                    maxLength={28}
                    value={edits.clipBadge ?? ''}
                    onChange={(e) => onUpdateVideoEdits({ clipBadge: e.target.value })}
                    placeholder="Opcional: GG · CLUTCH / NAVIDAD 4.0"
                    style={inputStyle}
                    className="w-full rounded-xl border px-3 py-2 text-xs focus:outline-none mb-2"
                  />
                  <div className="flex flex-wrap gap-1.5">
                    {['HIGHLIGHT PRO', 'GG · CLUTCH', 'CLIP 60FPS', 'NAVIDAD 4.0', ''].map((tag) => (
                      <button
                        key={tag || 'clear'}
                        type="button"
                        onClick={() => onUpdateVideoEdits({ clipBadge: tag })}
                        style={{ backgroundColor: uiTheme.softControlBg, color: uiTheme.textPrimary }}
                        className="px-2 py-1 rounded-md text-[10px] font-medium cursor-pointer hover:opacity-85"
                      >
                        {tag || 'Quitar etiqueta'}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="video-studio-overlay"
                    className="block text-xs font-medium mb-1.5"
                    style={{ color: uiTheme.textMuted }}
                  >
                    Título sobre el video (opcional)
                  </label>
                  <input
                    id="video-studio-overlay"
                    type="text"
                    value={edits.overlayText ?? ''}
                    onChange={(e) => onUpdateVideoEdits({ overlayText: e.target.value })}
                    placeholder="Ej. Nuestro brindis de aniversario"
                    style={inputStyle}
                    className="w-full rounded-xl border px-3 py-2 text-xs focus:outline-none"
                  />
                </div>

                {Boolean(edits.overlayText?.trim()) && (
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1">
                        {(
                          [
                            { id: 'top', label: 'Arriba' },
                            { id: 'center', label: 'Centro' },
                            { id: 'bottom', label: 'Abajo' },
                          ] as { id: OverlayTextPositionId; label: string }[]
                        ).map((pos) => {
                          const active = (edits.overlayPosition ?? 'bottom') === pos.id;
                          return (
                            <button
                              key={pos.id}
                              type="button"
                              onClick={() => onUpdateVideoEdits({ overlayPosition: pos.id })}
                              style={{
                                backgroundColor: active ? uiTheme.accent : uiTheme.softControlBg,
                                color: active ? '#FFFFFF' : uiTheme.textPrimary,
                              }}
                              className="px-2.5 py-1 rounded-lg text-[11px] font-medium cursor-pointer"
                            >
                              {pos.label}
                            </button>
                          );
                        })}
                      </div>

                      <div className="flex items-center gap-1">
                        {(['sm', 'md', 'lg'] as const).map((sz) => {
                          const active = (edits.overlaySize ?? 'md') === sz;
                          return (
                            <button
                              key={sz}
                              type="button"
                              onClick={() => onUpdateVideoEdits({ overlaySize: sz })}
                              style={{
                                backgroundColor: active ? uiTheme.accent : uiTheme.softControlBg,
                                color: active ? '#FFFFFF' : uiTheme.textPrimary,
                              }}
                              className="px-2 py-1 rounded-lg text-[10px] font-mono-tabular uppercase font-semibold cursor-pointer"
                            >
                              {sz}
                            </button>
                          );
                        })}
                      </div>

                      <div className="flex items-center gap-1.5">
                        {[
                          { color: '#FFFFFF', label: 'Blanco' },
                          { color: '#F5C451', label: 'Dorado' },
                          { color: '#171614', label: 'Negro' },
                        ].map((sw) => {
                          const active = (edits.overlayColor ?? '#FFFFFF') === sw.color;
                          return (
                            <button
                              key={sw.color}
                              type="button"
                              onClick={() => onUpdateVideoEdits({ overlayColor: sw.color })}
                              aria-label={`Color ${sw.label}`}
                              style={{
                                backgroundColor: sw.color,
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

                    <div className="grid grid-cols-4 gap-1">
                      {(
                        [
                          { id: 'editorial', label: 'Editorial' },
                          { id: 'cinematic', label: 'Cine' },
                          { id: 'gamer', label: 'Gamer' },
                          { id: 'minimal', label: 'Minimal' },
                        ] as { id: VideoOverlayStyleId; label: string }[]
                      ).map((st) => {
                        const active = (edits.overlayStyle ?? 'editorial') === st.id;
                        return (
                          <button
                            key={st.id}
                            type="button"
                            onClick={() => onUpdateVideoEdits({ overlayStyle: st.id })}
                            style={{
                              backgroundColor: active ? uiTheme.accent : uiTheme.softControlBg,
                              color: active ? '#FFFFFF' : uiTheme.textPrimary,
                            }}
                            className="py-1.5 rounded-lg text-[11px] font-medium cursor-pointer"
                          >
                            {st.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Timed Subtitles Track Editor */}
                <div
                  style={{ borderColor: uiTheme.border }}
                  className="pt-3 border-t space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold">
                      <Subtitles className="w-3.5 h-3.5" style={{ color: uiTheme.accent }} />
                      <span>Subtítulos por tiempo ({edits.timedCaptions?.length ?? 0})</span>
                    </span>
                    <span className="text-[11px] font-mono-tabular" style={{ color: uiTheme.textMuted }}>
                      En {formatTimecode(currentTime)}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      value={newSubText}
                      onChange={(e) => setNewSubText(e.target.value)}
                      maxLength={120}
                      placeholder="Texto del subtítulo en este instante..."
                      style={inputStyle}
                      className="flex-1 min-w-[160px] rounded-xl border px-3 py-2 text-xs focus:outline-none"
                    />
                    <select
                      value={newSubDuration}
                      onChange={(e) => setNewSubDuration(Number(e.target.value))}
                      style={inputStyle}
                      className="rounded-xl border px-2 py-2 text-xs font-mono-tabular focus:outline-none"
                    >
                      <option value={2}>2s</option>
                      <option value={3}>3s</option>
                      <option value={5}>5s</option>
                      <option value={8}>8s</option>
                    </select>
                    <button
                      type="button"
                      disabled={!videoObjectUrl || !newSubText.trim()}
                      onClick={handleAddTimedCaption}
                      style={{ backgroundColor: uiTheme.accent }}
                      className="inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer disabled:opacity-50 whitespace-nowrap"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Añadir</span>
                    </button>
                  </div>

                  {(edits.timedCaptions?.length ?? 0) > 0 && (
                    <div className="space-y-1.5 max-h-36 overflow-y-auto studio-scroll pr-1">
                      {edits.timedCaptions!.map((sub) => (
                        <div
                          key={sub.id}
                          style={{ backgroundColor: uiTheme.cardBg, borderColor: uiTheme.border }}
                          className="rounded-lg border px-2.5 py-1.5 flex items-center justify-between gap-2 text-xs"
                        >
                          <button
                            type="button"
                            onClick={() => handleJumpToTime(sub.startSec)}
                            className="text-left min-w-0 flex-1 hover:underline cursor-pointer"
                          >
                            <span className="font-mono-tabular text-[11px] font-semibold mr-2" style={{ color: uiTheme.accent }}>
                              {formatTimecode(sub.startSec)}–{formatTimecode(sub.endSec)}
                            </span>
                            <span className="truncate">{sub.text}</span>
                          </button>
                          <button
                            type="button"
                            aria-label="Eliminar subtítulo"
                            onClick={() =>
                              onUpdateVideoEdits({
                                timedCaptions: (edits.timedCaptions ?? []).filter((s) => s.id !== sub.id),
                              })
                            }
                            className="text-red-500 hover:opacity-75 cursor-pointer shrink-0"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="video-studio-caption"
                    className="block text-xs font-medium mb-1.5"
                    style={{ color: uiTheme.textMuted }}
                  >
                    Pie de video dentro de la carta
                  </label>
                  <input
                    id="video-studio-caption"
                    type="text"
                    value={edits.caption}
                    onChange={(e) => onUpdateVideoEdits({ caption: e.target.value })}
                    placeholder="Un momento en movimiento guardado en esta carta."
                    style={inputStyle}
                    className="w-full rounded-xl border px-3 py-2 text-xs focus:outline-none"
                  />
                </div>
              </div>
            )}

            {/* Footer Utilities: Capture Frame & Reset */}
            <div
              style={{ borderColor: uiTheme.border }}
              className="pt-4 border-t space-y-2.5"
            >
              {videoObjectUrl && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => handleCaptureFrame(false)}
                    style={{ backgroundColor: uiTheme.softControlBg, color: uiTheme.textPrimary }}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium cursor-pointer hover:opacity-85"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Fotograma JPG</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCaptureFrame(true)}
                    style={{ backgroundColor: uiTheme.softControlBg, color: uiTheme.textPrimary }}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium cursor-pointer hover:opacity-85"
                  >
                    <Camera className="w-3.5 h-3.5" style={{ color: uiTheme.accent }} />
                    <span>Editar foto en Imagen</span>
                  </button>
                </div>
              )}

              <div className="flex items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  onClick={() =>
                    onUpdateVideoEdits({
                      ...DEFAULT_VIDEO_EDITS,
                      hasVideo: Boolean(videoObjectUrl),
                      fileName: edits.fileName,
                      duration: edits.duration,
                      trimEnd: edits.duration,
                    })
                  }
                  className="inline-flex items-center gap-1.5 text-xs hover:underline cursor-pointer"
                  style={{ color: uiTheme.textMuted }}
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Restablecer ajustes de video</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
