import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { User } from 'firebase/auth';
import {
  Crown,
  Download,
  Film,
  Image as ImageIcon,
  Layers,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  Type as TypeIcon,
  Upload,
  Wand2,
} from 'lucide-react';
import { hasPlanAccess, PlanId } from '../data/plans';
import { resolveStudioTheme } from '../data/presets';
import { CustomStudioColors, StudioThemeId } from '../types/letter';

export type AnimationBackgroundStyle =
  | 'cielo_estrellado'
  | 'navidad_nevada'
  | 'salon_clasico'
  | 'aurora_boreal'
  | 'atardecer_calido'
  | 'oled_gamer';

export type AnimationParticleType =
  | 'none'
  | 'estrellas'
  | 'nieve'
  | 'chispas'
  | 'corazones'
  | 'notas';

export type AnimationCameraMotion =
  | 'none'
  | 'slow_zoom'
  | 'pan_drift'
  | 'gentle_breathe';

export type AnimationActorShape =
  | 'star'
  | 'heart'
  | 'tree'
  | 'gift'
  | 'moon'
  | 'music'
  | 'spark'
  | 'crown'
  | 'sun'
  | 'butterfly'
  | 'text'
  | 'image';

export type AnimationMotionType =
  | 'float'
  | 'orbit'
  | 'bounce'
  | 'slide'
  | 'pulse'
  | 'sway'
  | 'spiral';

export type AnimationAspect = '16:9' | '9:16' | '1:1';

export interface AnimationActor {
  id: string;
  name: string;
  shape: AnimationActorShape;
  text?: string;
  color: string;
  startX: number; // 0..100
  startY: number; // 0..100
  endX: number; // 0..100
  endY: number; // 0..100
  startTime: number; // seconds
  endTime: number; // seconds
  motionType: AnimationMotionType;
  scaleFrom: number;
  scaleTo: number;
  rotationDelta: number;
  opacity: number;
  speed: number;
  size: number;
}

export interface AnimationScene {
  title: string;
  directorNotes: string;
  backgroundStyle: AnimationBackgroundStyle;
  particleType: AnimationParticleType;
  particleDensity: number;
  cameraMotion: AnimationCameraMotion;
  durationSec: number;
  actors: AnimationActor[];
}

interface AnimationStudioSectionProps {
  studioThemeId: StudioThemeId;
  customColors: CustomStudioColors;
  user: User | null;
  planId: PlanId;
  isAdmin: boolean;
  currentLetterImage?: string | null;
  onOpenAuth: () => void;
  onOpenPlans: () => void;
  onUseAnimationInLetter: (file: File, title: string) => Promise<void> | void;
}

const DEFAULT_SCENE: AnimationScene = {
  title: 'Salón de Navidad & Música Clásica',
  directorNotes:
    'Escena de muestra lista para reproducir, editar por capas o transformar con el Director IA.',
  backgroundStyle: 'salon_clasico',
  particleType: 'notas',
  particleDensity: 28,
  cameraMotion: 'gentle_breathe',
  durationSec: 8,
  actors: [
    {
      id: 'actor-title',
      name: 'Título central',
      shape: 'text',
      text: 'Studios Star',
      color: '#F6E2B3',
      startX: 50,
      startY: 56,
      endX: 50,
      endY: 46,
      startTime: 0.2,
      endTime: 8,
      motionType: 'float',
      scaleFrom: 0.85,
      scaleTo: 1.05,
      rotationDelta: 0,
      opacity: 0.96,
      speed: 1,
      size: 62,
    },
    {
      id: 'actor-sub',
      name: 'Subtítulo',
      shape: 'text',
      text: 'Melodías Clásicas & Recuerdos',
      color: '#FFFFFF',
      startX: 50,
      startY: 66,
      endX: 50,
      endY: 60,
      startTime: 0.8,
      endTime: 8,
      motionType: 'slide',
      scaleFrom: 0.95,
      scaleTo: 1,
      rotationDelta: 0,
      opacity: 0.85,
      speed: 1,
      size: 28,
    },
    {
      id: 'actor-crown',
      name: 'Corona dorada',
      shape: 'crown',
      color: '#F59E0B',
      startX: 50,
      startY: 32,
      endX: 50,
      endY: 28,
      startTime: 0,
      endTime: 8,
      motionType: 'float',
      scaleFrom: 0.9,
      scaleTo: 1.08,
      rotationDelta: 12,
      opacity: 0.95,
      speed: 1.2,
      size: 56,
    },
    {
      id: 'actor-music-1',
      name: 'Nota musical izquierda',
      shape: 'music',
      color: '#FCD34D',
      startX: 20,
      startY: 68,
      endX: 26,
      endY: 30,
      startTime: 0,
      endTime: 8,
      motionType: 'sway',
      scaleFrom: 0.8,
      scaleTo: 1.15,
      rotationDelta: -18,
      opacity: 0.9,
      speed: 1.4,
      size: 46,
    },
    {
      id: 'actor-star-2',
      name: 'Estrella órbita',
      shape: 'star',
      color: '#FDE68A',
      startX: 78,
      startY: 35,
      endX: 74,
      endY: 62,
      startTime: 0.4,
      endTime: 8,
      motionType: 'orbit',
      scaleFrom: 0.75,
      scaleTo: 1.2,
      rotationDelta: 180,
      opacity: 0.92,
      speed: 1.3,
      size: 48,
    },
  ],
};

const QUICK_AI_PROMPTS = [
  'Árbol de Navidad iluminándose con nieve suave, regalos flotantes y mensaje ¡Feliz Navidad!',
  'Noche romántica bajo luna llena con mariposas doradas, corazones y dedicatoria Eres mi historia',
  'Concierto de piano clásico con notas musicales flotando entre estrellas doradas',
  'Intro gamer dinámica con corona dorada, chispas brillantes y título Nivel Épico',
];

const BACKGROUND_LABELS: { id: AnimationBackgroundStyle; label: string }[] = [
  { id: 'salon_clasico', label: 'Salón Clásico' },
  { id: 'navidad_nevada', label: 'Navidad Nevada' },
  { id: 'cielo_estrellado', label: 'Cielo Estrellado' },
  { id: 'aurora_boreal', label: 'Aurora Boreal' },
  { id: 'atardecer_calido', label: 'Atardecer Cálido' },
  { id: 'oled_gamer', label: 'OLED Gamer' },
];

const PARTICLE_LABELS: { id: AnimationParticleType; label: string }[] = [
  { id: 'estrellas', label: 'Estrellas' },
  { id: 'nieve', label: 'Nieve' },
  { id: 'chispas', label: 'Chispas' },
  { id: 'corazones', label: 'Corazones' },
  { id: 'notas', label: 'Notas musicales' },
  { id: 'none', label: 'Sin partículas' },
];

const SHAPE_LABELS: { id: AnimationActorShape; label: string }[] = [
  { id: 'text', label: 'Texto' },
  { id: 'star', label: 'Estrella' },
  { id: 'heart', label: 'Corazón' },
  { id: 'tree', label: 'Árbol Navidad' },
  { id: 'gift', label: 'Regalo' },
  { id: 'moon', label: 'Luna' },
  { id: 'music', label: 'Nota musical' },
  { id: 'crown', label: 'Corona' },
  { id: 'sun', label: 'Sol' },
  { id: 'butterfly', label: 'Mariposa' },
  { id: 'spark', label: 'Destello' },
  { id: 'image', label: 'Imagen propia' },
];

const MOTION_LABELS: { id: AnimationMotionType; label: string }[] = [
  { id: 'float', label: 'Flotar suave' },
  { id: 'slide', label: 'Deslizar' },
  { id: 'orbit', label: 'Órbita' },
  { id: 'bounce', label: 'Rebote' },
  { id: 'pulse', label: 'Pulso' },
  { id: 'sway', label: 'Balanceo' },
  { id: 'spiral', label: 'Espiral' },
];

function clampNum(v: unknown, min: number, max: number, fallback: number): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) return fallback;
  return Math.max(min, Math.min(max, v));
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function sanitizeShape(raw: unknown): AnimationActorShape {
  const found = SHAPE_LABELS.find((s) => s.id === raw);
  return found ? found.id : 'star';
}

function sanitizeMotion(raw: unknown): AnimationMotionType {
  const found = MOTION_LABELS.find((m) => m.id === raw);
  return found ? found.id : 'float';
}

function normalizeAiChoreography(
  raw: Record<string, unknown>,
  durationFallback: number
): AnimationScene {
  const durationSec = clampNum(raw.durationSec, 4, 15, durationFallback);
  const bgValid = BACKGROUND_LABELS.some((b) => b.id === raw.backgroundStyle);
  const particleValid = PARTICLE_LABELS.some((p) => p.id === raw.particleType);
  const rawActors = Array.isArray(raw.actors) ? raw.actors : [];

  const actors: AnimationActor[] = rawActors.map((item, idx) => {
    const a = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
    const startTime = clampNum(a.startTime, 0, Math.max(0, durationSec - 1), 0);
    const endTime = clampNum(a.endTime, startTime + 1, durationSec, durationSec);
    const shape = sanitizeShape(a.shape);
    const rawColor = typeof a.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(a.color.trim())
      ? a.color.trim()
      : '#FDE68A';
    return {
      id: `ai-actor-${Date.now()}-${idx}`,
      name:
        typeof a.name === 'string' && a.name.trim()
          ? a.name.trim().slice(0, 40)
          : `Capa ${idx + 1}`,
      shape,
      text:
        shape === 'text'
          ? typeof a.text === 'string' && a.text.trim()
            ? a.text.trim().slice(0, 60)
            : typeof a.name === 'string' && a.name.trim()
            ? a.name.trim().slice(0, 60)
            : 'Studios Star'
          : undefined,
      color: rawColor,
      startX: clampNum(a.startX, 6, 94, 50),
      startY: clampNum(a.startY, 8, 92, 50),
      endX: clampNum(a.endX, 6, 94, 50),
      endY: clampNum(a.endY, 8, 92, 50),
      startTime,
      endTime,
      motionType: sanitizeMotion(a.motionType),
      scaleFrom: clampNum(a.scaleFrom, 0.35, 2.2, 0.9),
      scaleTo: clampNum(a.scaleTo, 0.35, 2.2, 1.08),
      rotationDelta: clampNum(a.rotationDelta, -360, 360, 0),
      opacity: clampNum(a.opacity, 0.25, 1, 0.95),
      speed: clampNum(a.speed, 0.4, 3, 1.1),
      size: clampNum(a.size, 22, 120, shape === 'text' ? 50 : 54),
    };
  });

  const camRaw = raw.cameraMotion;
  const cameraMotion: AnimationCameraMotion =
    camRaw === 'slow_zoom' || camRaw === 'pan_drift' || camRaw === 'gentle_breathe'
      ? camRaw
      : 'none';

  return {
    title:
      typeof raw.title === 'string' && raw.title.trim()
        ? raw.title.trim().slice(0, 80)
        : 'Animación dirigida por IA',
    directorNotes:
      typeof raw.directorNotes === 'string' && raw.directorNotes.trim()
        ? raw.directorNotes.trim().slice(0, 260)
        : 'Escena animada generada por INCOGNIT IA.',
    backgroundStyle: bgValid
      ? (raw.backgroundStyle as AnimationBackgroundStyle)
      : 'salon_clasico',
    particleType: particleValid
      ? (raw.particleType as AnimationParticleType)
      : 'estrellas',
    particleDensity: clampNum(raw.particleDensity, 0, 60, 26),
    cameraMotion,
    durationSec,
    actors: actors.length > 0 ? actors : DEFAULT_SCENE.actors,
  };
}

function drawStarPath(ctx: CanvasRenderingContext2D, r: number, points = 5) {
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const rad = i % 2 === 0 ? r : r * 0.44;
    const angle = (Math.PI / points) * i - Math.PI / 2;
    const px = Math.cos(angle) * rad;
    const py = Math.sin(angle) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function drawHeartPath(ctx: CanvasRenderingContext2D, r: number) {
  ctx.beginPath();
  ctx.moveTo(0, r * 0.35);
  ctx.bezierCurveTo(-r * 0.1, -r * 0.4, -r, -r * 0.25, -r, r * 0.2);
  ctx.bezierCurveTo(-r, r * 0.65, -r * 0.35, r * 0.9, 0, r * 1.05);
  ctx.bezierCurveTo(r * 0.35, r * 0.9, r, r * 0.65, r, r * 0.2);
  ctx.bezierCurveTo(r, -r * 0.25, r * 0.1, -r * 0.4, 0, r * 0.35);
  ctx.closePath();
}

function renderAnimationFrame(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  scene: AnimationScene,
  t: number,
  customImgEl: HTMLImageElement | null
) {
  ctx.save();
  ctx.clearRect(0, 0, w, h);

  // Camera Transform
  let camScale = 1;
  let camX = 0;
  let camY = 0;
  const normT = scene.durationSec > 0 ? t / scene.durationSec : 0;
  if (scene.cameraMotion === 'slow_zoom') {
    camScale = 1 + 0.08 * normT;
  } else if (scene.cameraMotion === 'pan_drift') {
    camScale = 1.05;
    camX = Math.sin(normT * Math.PI * 2) * w * 0.018;
    camY = Math.cos(normT * Math.PI * 2) * h * 0.012;
  } else if (scene.cameraMotion === 'gentle_breathe') {
    camScale = 1.02 + Math.sin(t * 0.9) * 0.02;
  }

  ctx.translate(w / 2 + camX, h / 2 + camY);
  ctx.scale(camScale, camScale);
  ctx.translate(-w / 2, -h / 2);

  // 1. Backdrop
  const grad = ctx.createLinearGradient(0, 0, w, h);
  if (scene.backgroundStyle === 'navidad_nevada') {
    grad.addColorStop(0, '#0C241C');
    grad.addColorStop(0.55, '#193B2C');
    grad.addColorStop(1, '#3D1418');
  } else if (scene.backgroundStyle === 'cielo_estrellado') {
    grad.addColorStop(0, '#070B1E');
    grad.addColorStop(0.6, '#131D42');
    grad.addColorStop(1, '#1E1B3A');
  } else if (scene.backgroundStyle === 'aurora_boreal') {
    grad.addColorStop(0, '#06131F');
    grad.addColorStop(0.5, '#0F3D3E');
    grad.addColorStop(1, '#1A2444');
  } else if (scene.backgroundStyle === 'atardecer_calido') {
    grad.addColorStop(0, '#2B112B');
    grad.addColorStop(0.5, '#7C2D46');
    grad.addColorStop(1, '#D97736');
  } else if (scene.backgroundStyle === 'oled_gamer') {
    grad.addColorStop(0, '#050508');
    grad.addColorStop(0.55, '#11111B');
    grad.addColorStop(1, '#1C142B');
  } else {
    // salon_clasico
    grad.addColorStop(0, '#1B1310');
    grad.addColorStop(0.55, '#2C1D17');
    grad.addColorStop(1, '#140E0C');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(-w * 0.1, -h * 0.1, w * 1.2, h * 1.2);

  // Ambient subtle backdrop texture / aurora / vignette
  if (scene.backgroundStyle === 'aurora_boreal') {
    for (let i = 0; i < 3; i++) {
      ctx.save();
      ctx.globalAlpha = 0.18;
      ctx.fillStyle = i % 2 === 0 ? '#34D399' : '#38BDF8';
      ctx.beginPath();
      const baseY = h * (0.28 + i * 0.14);
      ctx.moveTo(0, baseY);
      for (let x = 0; x <= w; x += 60) {
        const y = baseY + Math.sin(x * 0.008 + t * (0.9 + i * 0.3) + i) * (h * 0.08);
        ctx.lineTo(x, y);
      }
      ctx.lineTo(w, h);
      ctx.lineTo(0, h);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  } else if (scene.backgroundStyle === 'oled_gamer') {
    ctx.save();
    ctx.strokeStyle = 'rgba(139, 92, 246, 0.16)';
    ctx.lineWidth = 1;
    const horizon = h * 0.62;
    for (let i = -8; i <= 8; i++) {
      ctx.beginPath();
      ctx.moveTo(w / 2 + i * 35, horizon);
      ctx.lineTo(w / 2 + i * 180, h * 1.05);
      ctx.stroke();
    }
    for (let r = 1; r <= 6; r++) {
      const shift = ((t * 0.4 + r / 6) % 1);
      const y = horizon + Math.pow(shift, 1.8) * (h - horizon);
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Warm concert spotlight glow
  const glow = ctx.createRadialGradient(w * 0.5, h * 0.45, 10, w * 0.5, h * 0.45, Math.max(w, h) * 0.6);
  glow.addColorStop(0, 'rgba(255, 224, 160, 0.13)');
  glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);

  // 2. Deterministic Atmospheric Particles
  if (scene.particleType !== 'none' && scene.particleDensity > 0) {
    const count = Math.min(60, Math.max(4, Math.round(scene.particleDensity)));
    for (let i = 0; i < count; i++) {
      const seedX = ((i * 197.3) % 100) / 100;
      const seedY = ((i * 313.7) % 100) / 100;
      const spd = 0.08 + ((i * 29) % 17) * 0.01;
      const px =
        (seedX * w + Math.sin(t * 0.9 + i) * 22 + w) % w;
      const py =
        scene.particleType === 'nieve'
          ? ((seedY + t * spd) % 1.08) * h - h * 0.04
          : scene.particleType === 'estrellas'
          ? seedY * h
          : ((seedY - t * spd + 10) % 1.08) * h - h * 0.04;

      const twinkle = 0.35 + 0.55 * (0.5 + 0.5 * Math.sin(t * 2.5 + i * 1.7));
      ctx.save();
      ctx.translate(px, py);
      ctx.globalAlpha = twinkle;

      if (scene.particleType === 'nieve') {
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(0, 0, 2.2 + (i % 4), 0, Math.PI * 2);
        ctx.fill();
      } else if (scene.particleType === 'estrellas' || scene.particleType === 'chispas') {
        ctx.fillStyle = scene.particleType === 'chispas' ? '#FBBF24' : '#FEF3C7';
        drawStarPath(ctx, 2.5 + (i % 4) * 1.1, 4);
        ctx.fill();
      } else if (scene.particleType === 'corazones') {
        ctx.fillStyle = '#FB7185';
        ctx.scale(0.6, 0.6);
        drawHeartPath(ctx, 7 + (i % 4));
        ctx.fill();
      } else if (scene.particleType === 'notas') {
        ctx.fillStyle = '#FDE68A';
        ctx.font = `600 ${14 + (i % 8)}px serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(i % 2 === 0 ? '♪' : '♫', 0, 0);
      }
      ctx.restore();
    }
  }

  // 3. Actors & Keyframes
  const unitScale = Math.min(w, h) / 720;

  scene.actors.forEach((actor, idx) => {
    if (t < actor.startTime || t > actor.endTime) return;
    const span = Math.max(0.25, actor.endTime - actor.startTime);
    const localProgress = Math.min(1, Math.max(0, (t - actor.startTime) / span));
    const eased = easeInOutCubic(localProgress);

    // Smooth enter / exit opacity fade
    const fadeIn = Math.min(1, (t - actor.startTime) / 0.35);
    const fadeOut = Math.min(1, (actor.endTime - t) / 0.35);
    const alpha = Math.max(0, Math.min(1, actor.opacity * Math.min(fadeIn, fadeOut)));

    let baseX = (actor.startX + (actor.endX - actor.startX) * eased) * (w / 100);
    let baseY = (actor.startY + (actor.endY - actor.startY) * eased) * (h / 100);

    const oscPhase = t * actor.speed * 2.2 + idx * 1.1;
    let extraScale = 1;
    let extraRot = 0;

    if (actor.motionType === 'float') {
      baseY += Math.sin(oscPhase) * 14 * unitScale;
    } else if (actor.motionType === 'orbit') {
      baseX += Math.cos(oscPhase) * 28 * unitScale;
      baseY += Math.sin(oscPhase) * 18 * unitScale;
    } else if (actor.motionType === 'bounce') {
      baseY -= Math.abs(Math.sin(oscPhase * 1.3)) * 28 * unitScale;
    } else if (actor.motionType === 'pulse') {
      extraScale = 1 + Math.sin(oscPhase * 1.6) * 0.14;
    } else if (actor.motionType === 'sway') {
      extraRot = Math.sin(oscPhase) * 14;
      baseX += Math.sin(oscPhase * 0.7) * 14 * unitScale;
    } else if (actor.motionType === 'spiral') {
      const rSpiral = (1 - eased) * 55 * unitScale;
      baseX += Math.cos(oscPhase * 2) * rSpiral;
      baseY += Math.sin(oscPhase * 2) * rSpiral;
    }

    const scale =
      (actor.scaleFrom + (actor.scaleTo - actor.scaleFrom) * eased) * extraScale * unitScale;
    const rotRad = ((actor.rotationDelta * eased + extraRot) * Math.PI) / 180;

    ctx.save();
    ctx.translate(baseX, baseY);
    ctx.rotate(rotRad);
    ctx.scale(scale, scale);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = actor.color;
    ctx.strokeStyle = actor.color;

    const r = actor.size;

    if (actor.shape === 'text') {
      ctx.font = `700 ${Math.max(18, actor.size)}px "Playfair Display", Georgia, serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.shadowColor = 'rgba(0,0,0,0.55)';
      ctx.shadowBlur = 14;
      ctx.fillText(actor.text || actor.name || 'Studios Star', 0, 0);
    } else if (actor.shape === 'image' && customImgEl && customImgEl.complete && customImgEl.naturalWidth > 0) {
      const box = r * 3.1;
      const ratio = customImgEl.naturalWidth / customImgEl.naturalHeight;
      const dw = ratio >= 1 ? box : box * ratio;
      const dh = ratio >= 1 ? box / ratio : box;
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,0.45)';
      ctx.shadowBlur = 22;
      ctx.beginPath();
      ctx.roundRect(-dw / 2, -dh / 2, dw, dh, 18);
      ctx.clip();
      ctx.drawImage(customImgEl, -dw / 2, -dh / 2, dw, dh);
      ctx.restore();
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(-dw / 2, -dh / 2, dw, dh, 18);
      ctx.stroke();
    } else if (actor.shape === 'heart') {
      ctx.shadowColor = actor.color;
      ctx.shadowBlur = 14;
      drawHeartPath(ctx, r * 0.75);
      ctx.fill();
    } else if (actor.shape === 'star') {
      ctx.shadowColor = actor.color;
      ctx.shadowBlur = 16;
      drawStarPath(ctx, r * 0.85, 5);
      ctx.fill();
    } else if (actor.shape === 'spark') {
      ctx.shadowColor = actor.color;
      ctx.shadowBlur = 18;
      drawStarPath(ctx, r * 0.9, 4);
      ctx.fill();
    } else if (actor.shape === 'moon') {
      ctx.shadowColor = actor.color;
      ctx.shadowBlur = 16;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.72, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalCompositeOperation = 'destination-out';
      ctx.beginPath();
      ctx.arc(r * 0.28, -r * 0.12, r * 0.62, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalCompositeOperation = 'source-over';
    } else if (actor.shape === 'sun') {
      ctx.shadowColor = actor.color;
      ctx.shadowBlur = 20;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.48, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 4;
      for (let ray = 0; ray < 8; ray++) {
        const ang = (Math.PI / 4) * ray + t * 0.4;
        ctx.beginPath();
        ctx.moveTo(Math.cos(ang) * r * 0.6, Math.sin(ang) * r * 0.6);
        ctx.lineTo(Math.cos(ang) * r * 0.88, Math.sin(ang) * r * 0.88);
        ctx.stroke();
      }
    } else if (actor.shape === 'crown') {
      ctx.shadowColor = actor.color;
      ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.moveTo(-r * 0.75, r * 0.45);
      ctx.lineTo(-r * 0.85, -r * 0.35);
      ctx.lineTo(-r * 0.35, r * 0.05);
      ctx.lineTo(0, -r * 0.55);
      ctx.lineTo(r * 0.35, r * 0.05);
      ctx.lineTo(r * 0.85, -r * 0.35);
      ctx.lineTo(r * 0.75, r * 0.45);
      ctx.closePath();
      ctx.fill();
    } else if (actor.shape === 'tree') {
      // Pine layers
      ctx.fillStyle = '#15803D';
      for (let tier = 0; tier < 3; tier++) {
        const topY = -r * 0.9 + tier * r * 0.42;
        const halfW = r * (0.38 + tier * 0.22);
        const botY = topY + r * 0.68;
        ctx.beginPath();
        ctx.moveTo(0, topY);
        ctx.lineTo(-halfW, botY);
        ctx.lineTo(halfW, botY);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = '#78350F';
      ctx.fillRect(-r * 0.14, r * 0.6, r * 0.28, r * 0.36);
      ctx.fillStyle = '#FACC15';
      ctx.save();
      ctx.translate(0, -r * 0.95);
      drawStarPath(ctx, r * 0.2, 5);
      ctx.fill();
      ctx.restore();
    } else if (actor.shape === 'gift') {
      ctx.fillStyle = actor.color;
      ctx.beginPath();
      ctx.roundRect(-r * 0.65, -r * 0.45, r * 1.3, r * 1.05, 8);
      ctx.fill();
      ctx.fillStyle = '#FACC15';
      ctx.fillRect(-r * 0.12, -r * 0.45, r * 0.24, r * 1.05);
      ctx.fillRect(-r * 0.65, -r * 0.06, r * 1.3, r * 0.22);
    } else if (actor.shape === 'butterfly') {
      const flap = 0.55 + 0.45 * Math.abs(Math.sin(t * 7 + idx));
      ctx.shadowColor = actor.color;
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.ellipse(-r * 0.38 * flap, -r * 0.2, r * 0.46 * flap, r * 0.32, -0.35, 0, Math.PI * 2);
      ctx.ellipse(r * 0.38 * flap, -r * 0.2, r * 0.46 * flap, r * 0.32, 0.35, 0, Math.PI * 2);
      ctx.ellipse(-r * 0.3 * flap, r * 0.26, r * 0.34 * flap, r * 0.25, 0.3, 0, Math.PI * 2);
      ctx.ellipse(r * 0.3 * flap, r * 0.26, r * 0.34 * flap, r * 0.25, -0.3, 0, Math.PI * 2);
      ctx.fill();
    } else if (actor.shape === 'music') {
      ctx.shadowColor = actor.color;
      ctx.shadowBlur = 14;
      ctx.font = `700 ${Math.round(r * 1.6)}px serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('♫', 0, 0);
    } else {
      // Fallback geometric medallion
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.65, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  });

  ctx.restore();
}

export const AnimationStudioSection: React.FC<AnimationStudioSectionProps> = ({
  studioThemeId,
  customColors,
  user,
  planId,
  isAdmin,
  currentLetterImage,
  onOpenAuth,
  onOpenPlans,
  onUseAnimationInLetter,
}) => {
  const uiTheme = resolveStudioTheme(studioThemeId, customColors);
  const hasProAccess = hasPlanAccess(planId, 'pro', isAdmin);

  const [scene, setScene] = useState<AnimationScene>(DEFAULT_SCENE);
  const [aspect, setAspect] = useState<AnimationAspect>('16:9');
  const [selectedActorId, setSelectedActorId] = useState<string>(DEFAULT_SCENE.actors[0].id);
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [currentTime, setCurrentTime] = useState<number>(0);

  const [aiPrompt, setAiPrompt] = useState<string>('');
  const [aiLoading, setAiLoading] = useState<boolean>(false);
  const [aiError, setAiError] = useState<string | null>(null);

  const [customImageUrl, setCustomImageUrl] = useState<string | null>(
    currentLetterImage || null
  );
  const customImageElRef = useRef<HTMLImageElement | null>(null);

  const [exporting, setExporting] = useState<boolean>(false);
  const [exportedVideoUrl, setExportedVideoUrl] = useState<string | null>(null);
  const [exportedBlob, setExportedBlob] = useState<Blob | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const timeRef = useRef<number>(0);
  const lastRafRef = useRef<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const canvasDimensions = useMemo(() => {
    if (aspect === '9:16') return { w: 720, h: 1280 };
    if (aspect === '1:1') return { w: 960, h: 960 };
    return { w: 1280, h: 720 };
  }, [aspect]);

  // Keep HTMLImageElement synced when customImageUrl changes
  useEffect(() => {
    if (!customImageUrl) {
      customImageElRef.current = null;
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.src = customImageUrl;
    customImageElRef.current = img;
  }, [customImageUrl]);

  useEffect(() => {
    return () => {
      if (exportedVideoUrl) {
        URL.revokeObjectURL(exportedVideoUrl);
      }
    };
  }, [exportedVideoUrl]);

  const drawNow = useCallback(
    (tSec: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      renderAnimationFrame(ctx, canvas.width, canvas.height, scene, tSec, customImageElRef.current);
    },
    [scene]
  );

  // Main 60fps animation loop
  useEffect(() => {
    if (!isPlaying || exporting) {
      lastRafRef.current = null;
      drawNow(timeRef.current);
      return;
    }

    let rafId = 0;
    const tick = (now: number) => {
      if (lastRafRef.current === null) {
        lastRafRef.current = now;
      }
      const dt = Math.min(0.1, (now - lastRafRef.current) / 1000);
      lastRafRef.current = now;
      let next = timeRef.current + dt;
      if (next > scene.durationSec) {
        next = 0;
      }
      timeRef.current = next;
      setCurrentTime(next);
      drawNow(next);
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, exporting, scene, drawNow]);

  // Redraw immediately when dimensions or scene change while paused
  useEffect(() => {
    drawNow(timeRef.current);
  }, [canvasDimensions, drawNow]);

  const selectedActor =
    scene.actors.find((a) => a.id === selectedActorId) ?? scene.actors[0] ?? null;

  const updateSelectedActor = (patch: Partial<AnimationActor>) => {
    if (!selectedActor) return;
    setScene((prev) => ({
      ...prev,
      actors: prev.actors.map((a) => (a.id === selectedActor.id ? { ...a, ...patch } : a)),
    }));
  };

  const handleAddActor = (shape: AnimationActorShape) => {
    const maxCap = hasProAccess ? 12 : 6;
    if (scene.actors.length >= maxCap) {
      onOpenPlans();
      return;
    }
    const newId = `actor-${Date.now()}`;
    const newActor: AnimationActor = {
      id: newId,
      name: shape === 'text' ? 'Nuevo texto' : `Capa ${SHAPE_LABELS.find((s) => s.id === shape)?.label || 'Figura'}`,
      shape,
      text: shape === 'text' ? 'Tu mensaje animado' : undefined,
      color: '#FDE68A',
      startX: 25 + ((scene.actors.length * 14) % 50),
      startY: 55,
      endX: 70 - ((scene.actors.length * 10) % 40),
      endY: 35,
      startTime: 0,
      endTime: scene.durationSec,
      motionType: shape === 'text' ? 'slide' : 'float',
      scaleFrom: 0.85,
      scaleTo: 1.05,
      rotationDelta: shape === 'text' ? 0 : 25,
      opacity: 0.95,
      speed: 1.1,
      size: shape === 'text' ? 48 : 52,
    };
    setScene((prev) => ({ ...prev, actors: [...prev.actors, newActor] }));
    setSelectedActorId(newId);
  };

  const handleDeleteActor = (id: string) => {
    setScene((prev) => {
      if (prev.actors.length <= 1) return prev;
      const filtered = prev.actors.filter((a) => a.id !== id);
      if (selectedActorId === id && filtered[0]) {
        setSelectedActorId(filtered[0].id);
      }
      return { ...prev, actors: filtered };
    });
  };

  const handleUploadImageForCanvas = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setCustomImageUrl(reader.result);
        const alreadyHasImg = scene.actors.some((a) => a.shape === 'image');
        if (!alreadyHasImg) {
          handleAddActor('image');
        }
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleAiAnimate = async (overridePrompt?: string) => {
    const textPrompt = (overridePrompt ?? aiPrompt).trim();
    if (textPrompt.length < 3) {
      setAiError('Escribe una idea breve para que la IA cree la animación.');
      return;
    }
    if (!user || !user.emailVerified) {
      onOpenAuth();
      return;
    }

    setAiError(null);
    setAiLoading(true);
    setStatusNotice(null);

    try {
      const token = await user.getIdToken();
      const resp = await fetch('/api/ai/animate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          prompt: textPrompt,
          durationSec: scene.durationSec,
          aspectRatio: aspect,
          hasCustomImage: Boolean(customImageUrl),
          planId,
        }),
      });
      const data = (await resp.json()) as {
        choreography?: Record<string, unknown>;
        error?: string;
      };
      if (!resp.ok || !data.choreography) {
        setAiError(data.error || 'No se pudo generar la animación en este momento.');
        return;
      }

      const nextScene = normalizeAiChoreography(data.choreography, scene.durationSec);
      setScene(nextScene);
      setSelectedActorId(nextScene.actors[0]?.id ?? '');
      timeRef.current = 0;
      setCurrentTime(0);
      setIsPlaying(true);
      setStatusNotice(`Escena "${nextScene.title}" animada por IA.`);
    } catch {
      setAiError('Error de conexión con el servicio de animación IA.');
    } finally {
      setAiLoading(false);
    }
  };

  const handleRenderExportWebm = async (sendToLetterAfter = false) => {
    const canvas = canvasRef.current;
    if (!canvas || typeof MediaRecorder === 'undefined') {
      setAiError('Tu navegador no admite grabación directa de lienzo a video.');
      return;
    }

    setExporting(true);
    setIsPlaying(false);
    setStatusNotice('Grabando animación en alta calidad...');

    const fps = hasProAccess ? 60 : 30;
    const stream = canvas.captureStream(fps);
    const mimeCandidates = [
      'video/webm;codecs=vp9',
      'video/webm;codecs=vp8',
      'video/webm',
    ];
    const chosenMime =
      mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m)) || '';

    const chunks: BlobPart[] = [];
    const recorder = chosenMime
      ? new MediaRecorder(stream, { mimeType: chosenMime, videoBitsPerSecond: hasProAccess ? 6_000_000 : 2_800_000 })
      : new MediaRecorder(stream);

    recorder.ondataavailable = (ev) => {
      if (ev.data.size > 0) chunks.push(ev.data);
    };

    const donePromise = new Promise<Blob>((resolve) => {
      recorder.onstop = () => {
        resolve(new Blob(chunks, { type: chosenMime || 'video/webm' }));
      };
    });

    recorder.start(100);
    const totalMs = scene.durationSec * 1000;
    const startWall = performance.now();

    await new Promise<void>((resolve) => {
      const renderStep = (now: number) => {
        const elapsedSec = (now - startWall) / 1000;
        if (elapsedSec >= scene.durationSec) {
          timeRef.current = scene.durationSec;
          setCurrentTime(scene.durationSec);
          drawNow(scene.durationSec);
          resolve();
          return;
        }
        timeRef.current = elapsedSec;
        setCurrentTime(elapsedSec);
        drawNow(elapsedSec);
        requestAnimationFrame(renderStep);
      };
      requestAnimationFrame(renderStep);
      window.setTimeout(resolve, totalMs + 120);
    });

    if (recorder.state !== 'inactive') {
      recorder.stop();
    }

    const finalBlob = await donePromise;
    if (exportedVideoUrl) URL.revokeObjectURL(exportedVideoUrl);
    const nextUrl = URL.createObjectURL(finalBlob);
    setExportedVideoUrl(nextUrl);
    setExportedBlob(finalBlob);
    setExporting(false);
    timeRef.current = 0;
    setCurrentTime(0);
    setIsPlaying(true);

    if (sendToLetterAfter) {
      const safeFile = new File([finalBlob], `animacion-${Date.now()}.webm`, {
        type: finalBlob.type || 'video/webm',
      });
      await onUseAnimationInLetter(safeFile, scene.title);
      setStatusNotice('Animación enviada directamente al video de tu carta.');
    } else {
      setStatusNotice('Video WebM listo para descargar o enviar a tu carta.');
    }
  };

  return (
    <div
      style={{ backgroundColor: uiTheme.appBg, color: uiTheme.textPrimary }}
      className="min-h-[calc(100vh-110px)] w-full px-4 sm:px-8 py-6 sm:py-8 transition-colors duration-300"
    >
      <div className="mx-auto max-w-[1380px] space-y-6">
        {/* Studio Header */}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-1">
            <span
              className="block text-xs font-medium"
              style={{ color: uiTheme.textMuted }}
            >
              Estudio de Animación IA · {hasProAccess ? '60 FPS y hasta 15s (Pro/Admin)' : '30 FPS y hasta 8s (Básico)'}
            </span>
            <h1 className="font-editorial text-3xl sm:text-4xl font-semibold tracking-tight leading-tight">
              {scene.title}
            </h1>
            <p className="text-xs sm:text-sm max-w-2xl leading-relaxed" style={{ color: uiTheme.textMuted }}>
              {scene.directorNotes}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(['16:9', '9:16', '1:1'] as AnimationAspect[]).map((ratio) => (
              <button
                key={ratio}
                type="button"
                onClick={() => setAspect(ratio)}
                style={{
                  backgroundColor: aspect === ratio ? uiTheme.accent : uiTheme.panelBg,
                  borderColor: aspect === ratio ? uiTheme.accent : uiTheme.border,
                  color: aspect === ratio ? '#FFFFFF' : uiTheme.textPrimary,
                }}
                className="px-3 py-1.5 rounded-lg border text-xs font-mono-tabular font-semibold cursor-pointer whitespace-nowrap"
              >
                {ratio}
              </button>
            ))}

            {!hasProAccess && (
              <button
                type="button"
                onClick={onOpenPlans}
                style={{
                  backgroundColor: uiTheme.panelBg,
                  borderColor: uiTheme.accent,
                  color: uiTheme.accent,
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                <Crown className="w-3.5 h-3.5" />
                <span>Desbloquear 60 FPS</span>
              </button>
            )}
          </div>
        </div>

        {/* Main 12-Col Workspace */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left / Center: Stage + Timeline + Export */}
          <div className="lg:col-span-7 space-y-4">
            <div
              style={{
                backgroundColor: uiTheme.panelBg,
                borderColor: uiTheme.border,
              }}
              className="rounded-2xl border p-4 space-y-4"
            >
              {/* Canvas Viewport */}
              <div className="w-full rounded-xl overflow-hidden bg-black flex items-center justify-center max-h-[540px]">
                <canvas
                  ref={canvasRef}
                  width={canvasDimensions.w}
                  height={canvasDimensions.h}
                  className={
                    aspect === '9:16'
                      ? 'h-[480px] w-auto object-contain'
                      : aspect === '1:1'
                      ? 'h-[440px] w-auto object-contain'
                      : 'w-full h-auto max-h-[480px] object-contain'
                  }
                />
              </div>

              {/* Transport & Timeline Scrubber */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={exporting}
                      onClick={() => setIsPlaying((p) => !p)}
                      style={{ backgroundColor: uiTheme.accent }}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer disabled:opacity-50 whitespace-nowrap"
                    >
                      {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                      <span>{isPlaying ? 'Pausar' : 'Reproducir'}</span>
                    </button>

                    <button
                      type="button"
                      disabled={exporting}
                      onClick={() => {
                        timeRef.current = 0;
                        setCurrentTime(0);
                        drawNow(0);
                      }}
                      style={{
                        backgroundColor: uiTheme.cardBg,
                        borderColor: uiTheme.border,
                        color: uiTheme.textPrimary,
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-medium cursor-pointer"
                      aria-label="Reiniciar línea de tiempo"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Inicio</span>
                    </button>
                  </div>

                  <div className="flex items-center gap-3 text-xs font-mono-tabular">
                    <span style={{ color: uiTheme.textMuted }}>
                      {currentTime.toFixed(1)}s / {scene.durationSec.toFixed(1)}s
                    </span>
                    <label className="inline-flex items-center gap-1.5">
                      <span style={{ color: uiTheme.textMuted }}>Duración:</span>
                      <select
                        value={scene.durationSec}
                        onChange={(e) => {
                          const nextDur = Number(e.target.value);
                          setScene((prev) => ({
                            ...prev,
                            durationSec: nextDur,
                            actors: prev.actors.map((a) => ({
                              ...a,
                              endTime: Math.min(nextDur, Math.max(a.startTime + 1, a.endTime)),
                            })),
                          }));
                        }}
                        style={{
                          backgroundColor: uiTheme.cardBg,
                          borderColor: uiTheme.border,
                          color: uiTheme.textPrimary,
                        }}
                        className="rounded-lg border px-2 py-1 text-xs cursor-pointer"
                      >
                        <option value={6}>6s</option>
                        <option value={8}>8s</option>
                        {hasProAccess && <option value={12}>12s (Pro)</option>}
                        {hasProAccess && <option value={15}>15s (Pro)</option>}
                      </select>
                    </label>
                  </div>
                </div>

                <input
                  type="range"
                  aria-label="Posición de la animación"
                  min={0}
                  max={scene.durationSec}
                  step={0.05}
                  value={currentTime}
                  disabled={exporting}
                  onChange={(e) => {
                    const nextT = Number(e.target.value);
                    setIsPlaying(false);
                    timeRef.current = nextT;
                    setCurrentTime(nextT);
                    drawNow(nextT);
                  }}
                  style={{ accentColor: uiTheme.accent }}
                  className="w-full cursor-pointer"
                />
              </div>

              {/* Export & Send to Letter Actions */}
              <div
                className="pt-3 border-t flex flex-wrap items-center justify-between gap-2.5"
                style={{ borderColor: uiTheme.border }}
              >
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={exporting}
                    onClick={() => void handleRenderExportWebm(false)}
                    style={{
                      backgroundColor: uiTheme.cardBg,
                      borderColor: uiTheme.border,
                      color: uiTheme.textPrimary,
                    }}
                    className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-semibold hover:opacity-85 cursor-pointer disabled:opacity-50 whitespace-nowrap"
                  >
                    <Film className="w-3.5 h-3.5" style={{ color: uiTheme.accent }} />
                    <span>{exporting ? 'Renderizando video...' : 'Grabar animación (.webm)'}</span>
                  </button>

                  <button
                    type="button"
                    disabled={exporting}
                    onClick={() => void handleRenderExportWebm(true)}
                    style={{ backgroundColor: uiTheme.accent }}
                    className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold text-white hover:opacity-90 cursor-pointer disabled:opacity-50 whitespace-nowrap"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Enviar a mi carta</span>
                  </button>
                </div>

                {exportedVideoUrl && exportedBlob && (
                  <a
                    href={exportedVideoUrl}
                    download={`animacion-studios-star.webm`}
                    style={{ color: uiTheme.accent }}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold hover:underline whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Descargar WebM ({Math.round(exportedBlob.size / 1024)} KB)</span>
                  </a>
                )}
              </div>

              {statusNotice && (
                <p className="text-xs font-medium text-emerald-600">{statusNotice}</p>
              )}
            </div>
          </div>

          {/* Right: AI Director + Scene Backdrop + Layer Timeline Inspector */}
          <div className="lg:col-span-5 space-y-4">
            {/* AI Animation Director Card */}
            <div
              style={{
                backgroundColor: uiTheme.panelBg,
                borderColor: uiTheme.border,
              }}
              className="rounded-2xl border p-4 sm:p-5 space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-editorial text-xl font-semibold inline-flex items-center gap-2">
                  <Wand2 className="w-4 h-4" style={{ color: uiTheme.accent }} />
                  <span>Director de Animación IA</span>
                </h2>
                <span className="text-[11px] font-medium" style={{ color: uiTheme.textMuted }}>
                  INCOGNIT Motion
                </span>
              </div>

              <textarea
                rows={3}
                value={aiPrompt}
                onChange={(e) => setAiPrompt(e.target.value)}
                placeholder="Describe qué quieres animar (ej: 'Un pino navideño iluminándose con estrellas y un mensaje de Feliz Navidad')..."
                style={{
                  backgroundColor: uiTheme.cardBg,
                  borderColor: uiTheme.border,
                  color: uiTheme.textPrimary,
                }}
                className="w-full rounded-xl border px-3 py-2.5 text-xs leading-relaxed focus:outline-none resize-none"
              />

              <div className="flex flex-wrap gap-1.5">
                {QUICK_AI_PROMPTS.map((q) => (
                  <button
                    key={q}
                    type="button"
                    disabled={aiLoading}
                    onClick={() => {
                      setAiPrompt(q);
                      void handleAiAnimate(q);
                    }}
                    style={{
                      backgroundColor: uiTheme.cardBg,
                      borderColor: uiTheme.border,
                      color: uiTheme.textMuted,
                    }}
                    className="text-left text-[11px] px-2.5 py-1 rounded-lg border hover:opacity-85 cursor-pointer truncate max-w-full"
                    title={q}
                  >
                    {q}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  disabled={aiLoading}
                  onClick={() => void handleAiAnimate()}
                  style={{ backgroundColor: uiTheme.accent }}
                  className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold text-white hover:opacity-90 cursor-pointer disabled:opacity-50 whitespace-nowrap"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>{aiLoading ? 'Coreografiando escena...' : 'Animar con IA'}</span>
                </button>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleUploadImageForCanvas}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  style={{
                    backgroundColor: uiTheme.cardBg,
                    borderColor: uiTheme.border,
                    color: uiTheme.textPrimary,
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl border text-xs font-medium hover:opacity-85 cursor-pointer whitespace-nowrap"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Subir foto</span>
                </button>
              </div>

              {aiError && (
                <p className="text-xs text-red-600 font-medium">{aiError}</p>
              )}
            </div>

            {/* Scene Atmosphere Controls */}
            <div
              style={{
                backgroundColor: uiTheme.panelBg,
                borderColor: uiTheme.border,
              }}
              className="rounded-2xl border p-4 space-y-3"
            >
              <span className="block text-xs font-semibold">Escenario, partículas y cámara</span>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <select
                  aria-label="Fondo de animación"
                  value={scene.backgroundStyle}
                  onChange={(e) =>
                    setScene((prev) => ({
                      ...prev,
                      backgroundStyle: e.target.value as AnimationBackgroundStyle,
                    }))
                  }
                  style={{
                    backgroundColor: uiTheme.cardBg,
                    borderColor: uiTheme.border,
                    color: uiTheme.textPrimary,
                  }}
                  className="rounded-lg border px-2.5 py-2 text-xs cursor-pointer"
                >
                  {BACKGROUND_LABELS.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.label}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Partículas"
                  value={scene.particleType}
                  onChange={(e) =>
                    setScene((prev) => ({
                      ...prev,
                      particleType: e.target.value as AnimationParticleType,
                    }))
                  }
                  style={{
                    backgroundColor: uiTheme.cardBg,
                    borderColor: uiTheme.border,
                    color: uiTheme.textPrimary,
                  }}
                  className="rounded-lg border px-2.5 py-2 text-xs cursor-pointer"
                >
                  {PARTICLE_LABELS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Movimiento de cámara"
                  value={scene.cameraMotion}
                  onChange={(e) =>
                    setScene((prev) => ({
                      ...prev,
                      cameraMotion: e.target.value as AnimationCameraMotion,
                    }))
                  }
                  style={{
                    backgroundColor: uiTheme.cardBg,
                    borderColor: uiTheme.border,
                    color: uiTheme.textPrimary,
                  }}
                  className="rounded-lg border px-2.5 py-2 text-xs cursor-pointer"
                >
                  <option value="gentle_breathe">Cámara suave</option>
                  <option value="slow_zoom">Zoom lento</option>
                  <option value="pan_drift">Paneo flotante</option>
                  <option value="none">Cámara fija</option>
                </select>
              </div>
            </div>

            {/* Layers & Keyframes Inspector */}
            <div
              style={{
                backgroundColor: uiTheme.panelBg,
                borderColor: uiTheme.border,
              }}
              className="rounded-2xl border p-4 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold">
                  <Layers className="w-3.5 h-3.5" style={{ color: uiTheme.accent }} />
                  <span>Capas animadas ({scene.actors.length})</span>
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleAddActor('text')}
                    style={{
                      backgroundColor: uiTheme.cardBg,
                      borderColor: uiTheme.border,
                      color: uiTheme.textPrimary,
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[11px] font-medium cursor-pointer"
                  >
                    <TypeIcon className="w-3 h-3" />
                    <span>+ Texto</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAddActor('star')}
                    style={{
                      backgroundColor: uiTheme.cardBg,
                      borderColor: uiTheme.border,
                      color: uiTheme.textPrimary,
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[11px] font-medium cursor-pointer"
                  >
                    <Plus className="w-3 h-3" />
                    <span>+ Figura</span>
                  </button>
                  {customImageUrl && (
                    <button
                      type="button"
                      onClick={() => handleAddActor('image')}
                      style={{
                        backgroundColor: uiTheme.cardBg,
                        borderColor: uiTheme.border,
                        color: uiTheme.textPrimary,
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[11px] font-medium cursor-pointer"
                    >
                      <ImageIcon className="w-3 h-3" />
                      <span>+ Foto</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Layer List */}
              <div className="space-y-1.5 max-h-40 overflow-y-auto studio-scroll pr-1">
                {scene.actors.map((actor) => {
                  const active = actor.id === selectedActor?.id;
                  return (
                    <div
                      key={actor.id}
                      style={{
                        backgroundColor: active ? uiTheme.softControlBg : uiTheme.cardBg,
                        borderColor: active ? uiTheme.accent : uiTheme.border,
                      }}
                      className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl border text-xs"
                    >
                      <button
                        type="button"
                        onClick={() => setSelectedActorId(actor.id)}
                        className="flex-1 flex items-center gap-2 text-left min-w-0 cursor-pointer"
                      >
                        <span
                          aria-hidden="true"
                          style={{ backgroundColor: actor.color }}
                          className="w-3 h-3 rounded-full shrink-0"
                        />
                        <span className="font-semibold truncate">
                          {actor.shape === 'text' ? actor.text || actor.name : actor.name}
                        </span>
                        <span
                          className="font-mono-tabular text-[11px] shrink-0"
                          style={{ color: uiTheme.textMuted }}
                        >
                          {actor.startTime.toFixed(1)}s–{actor.endTime.toFixed(1)}s
                        </span>
                      </button>

                      {scene.actors.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleDeleteActor(actor.id)}
                          aria-label={`Eliminar ${actor.name}`}
                          style={{ color: uiTheme.textMuted }}
                          className="p-1 hover:text-red-500 cursor-pointer shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Selected Actor Properties */}
              {selectedActor && (
                <div
                  className="pt-3 border-t space-y-2.5 text-xs"
                  style={{ borderColor: uiTheme.border }}
                >
                  {selectedActor.shape === 'text' && (
                    <input
                      type="text"
                      maxLength={60}
                      value={selectedActor.text || ''}
                      onChange={(e) => updateSelectedActor({ text: e.target.value })}
                      placeholder="Texto visible en la animación"
                      style={{
                        backgroundColor: uiTheme.cardBg,
                        borderColor: uiTheme.border,
                        color: uiTheme.textPrimary,
                      }}
                      className="w-full rounded-lg border px-2.5 py-1.5 text-xs"
                    />
                  )}

                  <div className="grid grid-cols-3 gap-2">
                    <select
                      aria-label="Forma de capa"
                      value={selectedActor.shape}
                      onChange={(e) =>
                        updateSelectedActor({ shape: e.target.value as AnimationActorShape })
                      }
                      style={{
                        backgroundColor: uiTheme.cardBg,
                        borderColor: uiTheme.border,
                        color: uiTheme.textPrimary,
                      }}
                      className="rounded-lg border px-2 py-1.5 text-xs cursor-pointer"
                    >
                      {SHAPE_LABELS.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.label}
                        </option>
                      ))}
                    </select>

                    <select
                      aria-label="Tipo de movimiento"
                      value={selectedActor.motionType}
                      onChange={(e) =>
                        updateSelectedActor({
                          motionType: e.target.value as AnimationMotionType,
                        })
                      }
                      style={{
                        backgroundColor: uiTheme.cardBg,
                        borderColor: uiTheme.border,
                        color: uiTheme.textPrimary,
                      }}
                      className="rounded-lg border px-2 py-1.5 text-xs cursor-pointer"
                    >
                      {MOTION_LABELS.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.label}
                        </option>
                      ))}
                    </select>

                    <label
                      style={{
                        backgroundColor: uiTheme.cardBg,
                        borderColor: uiTheme.border,
                      }}
                      className="flex items-center justify-between gap-2 rounded-lg border px-2.5 py-1 text-xs cursor-pointer"
                    >
                      <span>Color</span>
                      <input
                        type="color"
                        value={selectedActor.color}
                        onChange={(e) => updateSelectedActor({ color: e.target.value })}
                        className="h-5 w-6 bg-transparent border-0 p-0 cursor-pointer"
                      />
                    </label>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <label className="space-y-1">
                      <span className="block text-[11px]" style={{ color: uiTheme.textMuted }}>
                        Tamaño ({Math.round(selectedActor.size)})
                      </span>
                      <input
                        type="range"
                        min={20}
                        max={110}
                        value={selectedActor.size}
                        onChange={(e) =>
                          updateSelectedActor({ size: Number(e.target.value) })
                        }
                        style={{ accentColor: uiTheme.accent }}
                        className="w-full cursor-pointer"
                      />
                    </label>

                    <label className="space-y-1">
                      <span className="block text-[11px]" style={{ color: uiTheme.textMuted }}>
                        Velocidad ({selectedActor.speed.toFixed(1)}x)
                      </span>
                      <input
                        type="range"
                        min={0.4}
                        max={3}
                        step={0.1}
                        value={selectedActor.speed}
                        onChange={(e) =>
                          updateSelectedActor({ speed: Number(e.target.value) })
                        }
                        style={{ accentColor: uiTheme.accent }}
                        className="w-full cursor-pointer"
                      />
                    </label>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
