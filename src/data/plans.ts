export type SpecializedPlanModuleId =
  | 'video_clips'
  | 'animacion_ia'
  | 'audio_piano'
  | 'cartas_gala';

export type PlanId =
  | 'basico'
  | 'pro'
  | 'elite'
  | 'empresas'
  | SpecializedPlanModuleId;

export type PaidPlanId = Exclude<PlanId, 'basico'>;

export interface StudioPlanDefinition {
  id: PlanId;
  name: string;
  priceLabel: string;
  priceAmount: number;
  monthlyVideoLimit: number | null; // null = Ilimitados
  monthlyVideoLabel: string;
  maxDurationSeconds: number;
  maxDurationLabel: string;
  aiSpeed: 'lenta' | 'rapida' | 'instantanea';
  aiSpeedLabel: string;
  resolution: '720p' | '1080p' | '4K';
  watermark: boolean;
  watermarkLabel: string;
  allTemplates: boolean;
  customAiStyleTraining: boolean;
  earlyAccess: boolean;
  category: 'general' | 'especializado' | 'empresas';
  highlightBadge?: string;
  features: string[];
}

export const STUDIO_PLANS: Record<PlanId, StudioPlanDefinition> = {
  basico: {
    id: 'basico',
    name: 'Básico',
    priceLabel: 'Gratis',
    priceAmount: 0,
    monthlyVideoLimit: 10,
    monthlyVideoLabel: '10 videos al mes',
    maxDurationSeconds: 60,
    maxDurationLabel: '1 min max',
    aiSpeed: 'lenta',
    aiSpeedLabel: 'IA lenta',
    resolution: '720p',
    watermark: true,
    watermarkLabel: 'Con marca de agua',
    allTemplates: false,
    customAiStyleTraining: false,
    earlyAccess: false,
    category: 'general',
    features: [
      '10 videos IA al mes · 1 min max · Calidad 720p',
      'IA lenta (cola estándar y espera de 60s por imagen)',
      'Captura básica de juegos (30 fps) y recorte estándar',
      'Modo Fácil, Modo Navidad base y Lista de Amigos',
      'Con marca de agua en video exportado',
    ],
  },
  pro: {
    id: 'pro',
    name: 'Star Pro',
    priceLabel: '$10.000 / mes',
    priceAmount: 10000,
    monthlyVideoLimit: 100,
    monthlyVideoLabel: '100 videos al mes',
    maxDurationSeconds: 180,
    maxDurationLabel: 'hasta 3 min',
    aiSpeed: 'rapida',
    aiSpeedLabel: 'IA rápida',
    resolution: '1080p',
    watermark: false,
    watermarkLabel: 'Sin marca de agua',
    allTemplates: true,
    customAiStyleTraining: false,
    earlyAccess: false,
    category: 'general',
    highlightBadge: 'Más popular',
    features: [
      '100 videos al mes · Full HD 1080p · Sin marca de agua · hasta 3 min',
      'IA rápida (imágenes cada 15s, capacidad profunda y video sin espera)',
      'Captura Gamer 60 FPS fluida + Perfeccionamiento Pro (Nitidez, Shorts 9:16 y 0.25x–2x)',
      'Estudio de Sonido Pro (Ecualizador 3 bandas, ganancia 200%, Fade y capas ambientales)',
      'Plantillas exclusivas Star Pro (Foil Oro, Clave en sobre, Línea de tiempo y RSVP)',
      'Modo Gamer Clips, Arena Gamer OLED y fuentes premium de la app',
    ],
  },
  elite: {
    id: 'elite',
    name: 'Star Elite',
    priceLabel: '$25.000 / mes',
    priceAmount: 25000,
    monthlyVideoLimit: null,
    monthlyVideoLabel: 'Videos ilimitados',
    maxDurationSeconds: 600,
    maxDurationLabel: 'hasta 10 min',
    aiSpeed: 'instantanea',
    aiSpeedLabel: 'IA instantánea / prioritaria',
    resolution: '4K',
    watermark: false,
    watermarkLabel: 'Sin marca de agua',
    allTemplates: true,
    customAiStyleTraining: true,
    earlyAccess: true,
    category: 'general',
    highlightBadge: 'Máximo personal',
    features: [
      'Videos ilimitados · Ultra HD 4K 60fps · Sin marca de agua · hasta 10 min',
      'IA instantánea y prioritaria (imágenes sin espera y renderizado 4K prioritario)',
      'Todo lo de Star Pro (60 FPS, Nitidez Gamer, Ecualizador, Sonido Ambiental y Fuentes Pro)',
      'Plantillas exclusivas Star Elite + Narración por voz automática y temas Gala / Nochevieja',
      'Entrena a INCOGNIT con tu estilo personal',
      'Acceso anticipado a nuevas funciones',
    ],
  },
  video_clips: {
    id: 'video_clips',
    name: 'Módulo Video & Clips',
    priceLabel: '$29.990 / mes',
    priceAmount: 29990,
    monthlyVideoLimit: 150,
    monthlyVideoLabel: '150 videos al mes',
    maxDurationSeconds: 300,
    maxDurationLabel: 'hasta 5 min',
    aiSpeed: 'rapida',
    aiSpeedLabel: 'IA rápida en video',
    resolution: '1080p',
    watermark: false,
    watermarkLabel: 'Sin marca de agua',
    allTemplates: false,
    customAiStyleTraining: false,
    earlyAccess: false,
    category: 'especializado',
    highlightBadge: 'Video Pro 60 FPS',
    features: [
      '150 videos/mes · Full HD 1080p 60 FPS sin marca de agua · hasta 5 min',
      'Captura interna Gamer 60 FPS, modo Shorts 9:16 y velocidad 0.25x–2x',
      'Perfeccionamiento Pro (Nitidez HD, colorimetría y transiciones de clips)',
      'Modo Gamer Clips y Arena Gamer OLED desbloqueados',
    ],
  },
  animacion_ia: {
    id: 'animacion_ia',
    name: 'Módulo Animación & IA',
    priceLabel: '$40.000 / mes',
    priceAmount: 40000,
    monthlyVideoLimit: null,
    monthlyVideoLabel: 'Escenas y videos ilimitados',
    maxDurationSeconds: 600,
    maxDurationLabel: 'hasta 10 min',
    aiSpeed: 'instantanea',
    aiSpeedLabel: 'IA instantánea dedicada',
    resolution: '4K',
    watermark: false,
    watermarkLabel: 'Sin marca de agua',
    allTemplates: true,
    customAiStyleTraining: true,
    earlyAccess: true,
    category: 'especializado',
    highlightBadge: 'Motor IA Total',
    features: [
      'Renderizado ilimitado en 4K · Estudio de Animación IA sin cola ni espera',
      'Entrenamiento de estilo propio con INCOGNIT IA en tus proyectos',
      'Storyboard automático, secuencias animadas e imágenes sin cooldown',
      'Incluye plantillas visuales y exportación limpia sin marca de agua',
    ],
  },
  audio_piano: {
    id: 'audio_piano',
    name: 'Módulo Sonido & Piano',
    priceLabel: '$15.000 / mes',
    priceAmount: 15000,
    monthlyVideoLimit: 25,
    monthlyVideoLabel: '25 exportaciones/mes',
    maxDurationSeconds: 180,
    maxDurationLabel: 'hasta 3 min',
    aiSpeed: 'rapida',
    aiSpeedLabel: 'IA rápida',
    resolution: '1080p',
    watermark: false,
    watermarkLabel: 'Sin marca de agua',
    allTemplates: false,
    customAiStyleTraining: false,
    earlyAccess: false,
    category: 'especializado',
    highlightBadge: 'Audio Maestro',
    features: [
      'Salón completo de 10 piezas en Piano Clásico de cola en reproducción continua',
      'Ecualizador profesional de 3 bandas, ganancia al 200% y Fade suave',
      'Capas ambientales (Lluvia, Chimenea, Campanas navideñas, Arcade) + audio MP3 propio',
      'Narración por voz automática y efectos SFX sincronizados en cartas y video',
    ],
  },
  cartas_gala: {
    id: 'cartas_gala',
    name: 'Módulo Cartas & Imagen',
    priceLabel: '$15.000 / mes',
    priceAmount: 15000,
    monthlyVideoLimit: 25,
    monthlyVideoLabel: '25 piezas/mes',
    maxDurationSeconds: 180,
    maxDurationLabel: 'hasta 3 min',
    aiSpeed: 'rapida',
    aiSpeedLabel: 'IA rápida en diseño',
    resolution: '1080p',
    watermark: false,
    watermarkLabel: 'Sin marca de agua',
    allTemplates: true,
    customAiStyleTraining: false,
    earlyAccess: false,
    category: 'especializado',
    highlightBadge: 'Cartas VIP',
    features: [
      'Desbloquea todas las plantillas exclusivas Star Pro y Star Elite',
      'Estudio de Imagen HD sin espera extendida ni marca de agua',
      'Sellos Foil Oro, clave en sobre 3D, Línea de tiempo y tarjetas RSVP',
      'Fuentes tipográficas premium y temas visuales Gala / Nochevieja',
    ],
  },
  empresas: {
    id: 'empresas',
    name: 'Plan Empresas',
    priceLabel: '$50.000 / mes',
    priceAmount: 50000,
    monthlyVideoLimit: null,
    monthlyVideoLabel: 'Campañas y spots ilimitados',
    maxDurationSeconds: 600,
    maxDurationLabel: 'hasta 10 min',
    aiSpeed: 'instantanea',
    aiSpeedLabel: 'IA instantánea comercial',
    resolution: '4K',
    watermark: false,
    watermarkLabel: 'Sin marca de agua',
    allTemplates: true,
    customAiStyleTraining: true,
    earlyAccess: true,
    category: 'empresas',
    highlightBadge: 'Comercial 5.5',
    features: [
      'Tarifa fija oficial: $50.000 COP / mes · Licencia de uso comercial completo',
      'Diseñador de Campañas Publicitarias con IA (estrategia, ganchos, copys y CTA)',
      'Compositor de Imágenes de Anuncio (1:1, 9:16, 16:9, 4:3) + Videos comerciales WebM 4K',
      'Incluye acceso total a todos los módulos personales (Pro, Elite, Video, Animación, Sonido y Cartas)',
    ],
  },
};

export const OFFICIAL_NEQUI_NUMBER = '3016217435';
export const OFFICIAL_NEQUI_DISPLAY = '301 621 7435';
export const OFFICIAL_DISCORD_INVITE_URL = 'https://discord.gg/asHVTPmXH';
export const OFFICIAL_DISCORD_LABEL = 'discord.gg/asHVTPmXH';

export const STUDIO_PLAN_LIST: StudioPlanDefinition[] = [
  STUDIO_PLANS.basico,
  STUDIO_PLANS.pro,
  STUDIO_PLANS.elite,
];

export const SPECIALIZED_PLAN_LIST: StudioPlanDefinition[] = [
  STUDIO_PLANS.video_clips,
  STUDIO_PLANS.animacion_ia,
  STUDIO_PLANS.audio_piano,
  STUDIO_PLANS.cartas_gala,
];

export const ALL_ASSIGNABLE_PLANS: StudioPlanDefinition[] = [
  STUDIO_PLANS.basico,
  STUDIO_PLANS.pro,
  STUDIO_PLANS.elite,
  STUDIO_PLANS.audio_piano,
  STUDIO_PLANS.cartas_gala,
  STUDIO_PLANS.video_clips,
  STUDIO_PLANS.animacion_ia,
  STUDIO_PLANS.empresas,
];

export function normalizePlanId(value: unknown): PlanId {
  if (
    value === 'pro' ||
    value === 'elite' ||
    value === 'basico' ||
    value === 'empresas' ||
    value === 'video_clips' ||
    value === 'animacion_ia' ||
    value === 'audio_piano' ||
    value === 'cartas_gala'
  ) {
    return value;
  }
  return 'basico';
}

export function isPaidPlanId(value: unknown): value is PaidPlanId {
  const normalized = normalizePlanId(value);
  return normalized !== 'basico';
}

export function getPlanTierRank(planId: PlanId): number {
  if (planId === 'empresas') return 5;
  if (planId === 'elite') return 4;
  if (planId === 'animacion_ia') return 3;
  if (planId === 'video_clips') return 2;
  if (planId === 'pro' || planId === 'audio_piano' || planId === 'cartas_gala') return 1;
  return 0;
}

export function hasPlanAccess(
  userPlanId: PlanId,
  requiredPlan: PlanId,
  isAdmin = false
): boolean {
  if (isAdmin) return true;
  if (userPlanId === requiredPlan) return true;
  if (userPlanId === 'empresas') return true;
  if (userPlanId === 'elite') return requiredPlan !== 'empresas';
  if (requiredPlan === 'basico') return true;
  if (requiredPlan === 'pro') {
    return (
      userPlanId === 'pro' ||
      userPlanId === 'video_clips' ||
      userPlanId === 'animacion_ia' ||
      userPlanId === 'cartas_gala' ||
      userPlanId === 'audio_piano'
    );
  }
  if (requiredPlan === 'elite') {
    return userPlanId === 'animacion_ia';
  }
  return false;
}

export function hasModuleAccess(
  userPlanId: PlanId,
  moduleId: SpecializedPlanModuleId | 'empresas',
  isAdmin = false
): boolean {
  if (isAdmin) return true;
  if (userPlanId === 'empresas') return true;
  if (userPlanId === moduleId) return true;
  if (moduleId === 'empresas') return false;
  if (userPlanId === 'elite') return true;
  if (userPlanId === 'pro') {
    return moduleId === 'video_clips' || moduleId === 'audio_piano' || moduleId === 'cartas_gala';
  }
  return false;
}

export function getCurrentMonthKey(date = new Date()): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

export function getVideoDimensionsForPlan(
  aspect: '16:9' | '1:1' | '3:4',
  planId: PlanId
): { width: number; height: number } {
  if (planId === 'elite' || planId === 'empresas' || planId === 'animacion_ia') {
    if (aspect === '1:1') return { width: 2160, height: 2160 };
    if (aspect === '3:4') return { width: 2160, height: 2880 };
    return { width: 3840, height: 2160 };
  }
  if (
    planId === 'pro' ||
    planId === 'video_clips' ||
    planId === 'audio_piano' ||
    planId === 'cartas_gala'
  ) {
    if (aspect === '1:1') return { width: 1080, height: 1080 };
    if (aspect === '3:4') return { width: 1080, height: 1440 };
    return { width: 1920, height: 1080 };
  }
  // basico = 720p
  if (aspect === '1:1') return { width: 720, height: 720 };
  if (aspect === '3:4') return { width: 720, height: 960 };
  return { width: 1280, height: 720 };
}

export function isTemplateFreeInBasico(templateIndex: number): boolean {
  // Generous free selection: 1 out of every 4 templates across all categories (plus first 12)
  return templateIndex <= 12 || templateIndex % 4 === 1;
}

export interface SpecializedFeaturePlanDraft {
  id: SpecializedPlanModuleId;
  moduleName: string;
  headline: string;
  priceLabel: string;
  priceAmount: number;
  summary: string;
  targetCapability: string;
  status: 'disponible';
}

export const SPECIALIZED_FEATURE_PLANS_PREVIEW: SpecializedFeaturePlanDraft[] = [
  {
    id: 'video_clips',
    moduleName: 'Modelo Video & Clips',
    headline: 'Pack Video Gamer 60 FPS & Shorts',
    priceLabel: '$29.990 / mes',
    priceAmount: 29990,
    summary: 'Captura interna 60 FPS, nitidez HD, Shorts 9:16, velocidad 0.25x–2x y exportación sin marca.',
    targetCapability: 'Editor de Video Completo y Arena Gamer',
    status: 'disponible',
  },
  {
    id: 'animacion_ia',
    moduleName: 'Módulo Animación & IA',
    headline: 'Pack Animación + Inteligencia IA',
    priceLabel: '$40.000 / mes',
    priceAmount: 40000,
    summary: 'Estudio de animación IA en 4K, entrenamiento de estilo propio con INCOGNIT y render sin espera.',
    targetCapability: 'Estudio de Animación + Asistente IA Prioritaria',
    status: 'disponible',
  },
  {
    id: 'audio_piano',
    moduleName: 'Módulo Sonido & Piano',
    headline: 'Pack Piano Clásico & Estudio EQ',
    priceLabel: '$15.000 / mes',
    priceAmount: 15000,
    summary: 'Ecualizador 3 bandas, ganancia 200%, capas ambientales, audio externo y narración de voz.',
    targetCapability: 'Motor Piano Clásico + Mezclador EQ Pro',
    status: 'disponible',
  },
  {
    id: 'cartas_gala',
    moduleName: 'Módulo Cartas & Imagen',
    headline: 'Pack Cartas Gala VIP & Imagen HD',
    priceLabel: '$15.000 / mes',
    priceAmount: 15000,
    summary: 'Todas las plantillas exclusivas, sellos Foil Oro, fuentes pro y Estudio de Imagen HD sin marca.',
    targetCapability: 'Cartas Interactivas VIP + Estudio de Imagen',
    status: 'disponible',
  },
];

export interface EnterprisePlanDefinition {
  id: 'empresas';
  name: string;
  audienceLabel: string;
  priceLabel: string;
  priceAmount: number;
  tagline: string;
  statusLabel: string;
  deliverables: string[];
  comparisonRows: Array<{
    capability: string;
    personal: string;
    empresas: string;
  }>;
}

export const ENTERPRISE_PLAN_DEFINITION: EnterprisePlanDefinition = {
  id: 'empresas',
  name: 'Plan Empresas',
  audienceLabel: 'Para marcas, comercios y agencias',
  priceLabel: '$50.000 / mes',
  priceAmount: 50000,
  tagline:
    'Suite comercial completa para diseñar campañas publicitarias, artes gráficos y spots de video 4K sin límite operativo.',
  statusLabel: 'Activo en Nequi 301 621 7435 y solicitudes',
  deliverables: [
    'Diseñador de Campañas Publicitarias con IA (estrategia, ganchos, copys y llamados a la acción)',
    'Compositor de Imágenes Publicitarias en formatos Feed 1:1, Reels/Shorts 9:16, Banner 16:9 y 4:3',
    'Estudio de Videos Publicitarios multi-escena exportables en WebM 4K sin marca de agua',
    'Kit de marca corporativo (logotipo, paleta oficial y reutilización entre campañas)',
    'Acceso total incluido a Video, Animación IA, Sonido EQ y Cartas VIP para todo tu contenido',
  ],
  comparisonRows: [
    {
      capability: 'Imágenes publicitarias (1:1 · 9:16 · 16:9)',
      personal: 'Edición general en Estudio de Imagen',
      empresas: 'Compositor de anuncios con insignia, CTA y exportación 4K limpia',
    },
    {
      capability: 'Videos comerciales multi-escena',
      personal: 'Clips y cartas personales',
      empresas: 'Spots de 4 escenas (Gancho, Oferta, Beneficio, CTA) en WebM ilimitados',
    },
    {
      capability: 'Dirección de campaña con IA',
      personal: 'Redacción epistolar y escenas',
      empresas: 'Guion completo de campaña, copy de pauta y prompt visual comercial',
    },
    {
      capability: 'Tarifa mensual oficial',
      personal: 'Gratis / $10.000 – $40.000 COP según módulo',
      empresas: '$50.000 COP / mes (Suite comercial + todos los módulos)',
    },
  ],
};
