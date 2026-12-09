import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  CalendarClock,
  Check,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Clock,
  Coffee,
  ExternalLink,
  Gift,
  Heart,
  Layers,
  Lock,
  LockOpen,
  Maximize2,
  MessageCircleHeart,
  Mic,
  Music,
  PartyPopper,
  Pause,
  Play,
  Printer,
  RotateCcw,
  Send,
  ShieldCheck,
  Sparkles,
  Square,
  Ticket,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import {
  AMBIENT_INTENSITIES,
  ANIMATION_SPEEDS,
  FONT_OPTIONS,
  FONT_SIZE_OPTIONS,
  KEEPSAKE_PRINTS,
  MEDIA_ASPECT_OPTIONS,
  MELODIES,
  PAPER_TEXTURES,
  PAPER_THEMES,
  RECIPIENT_REACTIONS,
} from '../data/presets';
import { InteractiveButtonItem, LetterData, StickerPositionId } from '../types/letter';
import { playPaperSlideSound, playWaxCrackSound } from '../utils/audio';
import {
  buildCssFilterString,
  getLetterSignatureHash,
  loadRecipientReaction,
  ResolvedLetterPage,
  resolveLetterPages,
  sanitizeExternalUrl,
  saveRecipientReaction,
} from '../utils/share';
import { LetterBorderOverlay, OrnamentalDivider } from './LetterDecorations';
import { STICKER_SIZES, StickerGraphic } from './Stickers';
import { parseSpotifyUrl, parseYouTubeUrl } from '../utils/musicEmbed';

interface LetterSheetProps {
  letter: LetterData;
  isPlayingMelody: boolean;
  onToggleMelody: () => void;
  onResealEnvelope: () => void;
  videoObjectUrl: string | null;
  animationReplayKey?: number;
  onRemoteReactionSelected?: (reactionLabel: string) => void;
  initialReaction?: string | null;
  activePageIndex?: number;
  onPageChange?: (idx: number) => void;
}

interface PetalParticle {
  id: number;
  x: number;
  delay: number;
  rotate: number;
}

const POSITION_CLASSES: Record<StickerPositionId, string> = {
  'top-right': 'top-4 right-4 sm:top-6 sm:right-6',
  'top-left': 'top-4 left-4 sm:top-6 sm:left-6',
  'mid-right': 'top-1/2 -translate-y-1/2 right-2 sm:right-4',
  'mid-left': 'top-1/2 -translate-y-1/2 left-2 sm:left-4',
  'bottom-right': 'bottom-4 right-4 sm:bottom-6 sm:right-6',
  'bottom-left': 'bottom-4 left-4 sm:bottom-6 sm:left-6',
};

export const LetterSheet: React.FC<LetterSheetProps> = ({
  letter,
  isPlayingMelody,
  onToggleMelody,
  onResealEnvelope,
  videoObjectUrl,
  animationReplayKey = 0,
  onRemoteReactionSelected,
  initialReaction = null,
  activePageIndex,
  onPageChange,
}) => {
  const theme = PAPER_THEMES[letter.paperTheme];
  const fontOption = FONT_OPTIONS.find((f) => f.id === letter.fontFamily) ?? FONT_OPTIONS[0];
  const fontSizeOption =
    FONT_SIZE_OPTIONS.find((s) => s.id === letter.fontSize) ?? FONT_SIZE_OPTIONS[1];
  const textureOption =
    PAPER_TEXTURES.find((t) => t.id === letter.paperTexture) ?? PAPER_TEXTURES[0];

  const speedFactor =
    ANIMATION_SPEEDS.find((s) => s.id === letter.animation.speed)?.factor ?? 1;

  const ambientCount =
    AMBIENT_INTENSITIES.find((i) => i.id === letter.animation.intensity)?.count ?? 14;

  const ambientSeeds = useMemo(
    () =>
      Array.from({ length: ambientCount }, (_, i) => ({
        id: i,
        left: 4 + ((i * 9.1) % 90),
        delay: (i * 0.37) % 4,
        duration: 5.2 + (i % 4) * 1.2,
      })),
    [ambientCount]
  );

  const hasVideoActive = Boolean(letter.videoEdits.hasVideo && videoObjectUrl);
  const pages = useMemo(
    () => resolveLetterPages(letter, hasVideoActive),
    [letter, hasVideoActive]
  );

  const [internalPageIndex, setInternalPageIndex] = useState(0);
  const [pageDirection, setPageDirection] = useState<1 | -1>(1);
  const [showAllPages, setShowAllPages] = useState(false);

  const rawPageIndex = activePageIndex ?? internalPageIndex;
  const currentPage = Math.max(0, Math.min(pages.length - 1, rawPageIndex));

  const [revealedNotes, setRevealedNotes] = useState<Record<string, boolean>>({});
  const [activatedButtons, setActivatedButtons] = useState<Record<string, boolean>>({});
  const [questionChoices, setQuestionChoices] = useState<Record<string, string>>({});
  const [hugCounts, setHugCounts] = useState<Record<string, number>>({});
  const [checkedItems, setCheckedItems] = useState<Record<string, boolean>>({});
  const [ratingChoices, setRatingChoices] = useState<Record<string, number>>({});
  const [moodChoices, setMoodChoices] = useState<Record<string, string>>({});
  const [nowTick, setNowTick] = useState(() => Date.now());
  const [activeStickerNoteId, setActiveStickerNoteId] = useState<string | null>(null);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [imageError, setImageError] = useState(false);
  const [petals, setPetals] = useState<PetalParticle[]>([]);
  const [isNarrating, setIsNarrating] = useState(false);
  const [activeTimelineIdx, setActiveTimelineIdx] = useState(0);
  const [rsvpNote, setRsvpNote] = useState('');
  const [rsvpConfirmed, setRsvpConfirmed] = useState(false);

  const letterKey = getLetterSignatureHash(letter);

  const speechSupported =
    typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined';

  useEffect(() => {
    return () => {
      if (speechSupported) {
        window.speechSynthesis.cancel();
      }
    };
  }, [speechSupported]);

  useEffect(() => {
    if (speechSupported) {
      window.speechSynthesis.cancel();
    }
    setIsNarrating(false);
    setActiveTimelineIdx(0);
    setRsvpConfirmed(false);
    setRsvpNote('');
  }, [letterKey, speechSupported]);

  useEffect(() => {
    const hasCountdown = letter.interactiveButtons.some((b) => b.kind === 'countdown');
    if (!hasCountdown) return;
    const timer = window.setInterval(() => setNowTick(Date.now()), 60000);
    return () => window.clearInterval(timer);
  }, [letter.interactiveButtons]);

  const letterVideoRef = useRef<HTMLVideoElement | null>(null);
  const [letterVideoTime, setLetterVideoTime] = useState(0);
  const [letterVideoDuration, setLetterVideoDuration] = useState(0);

  const [selectedReaction, setSelectedReaction] = useState<string | null>(
    () => initialReaction || loadRecipientReaction(letterKey)
  );

  useEffect(() => {
    setSelectedReaction(initialReaction || loadRecipientReaction(letterKey));
  }, [letterKey, initialReaction]);

  useEffect(() => {
    setImageError(false);
  }, [letter.keepsakePreset, letter.customImageDataUrl]);

  useEffect(() => {
    setLetterVideoTime(letter.videoEdits.trimStart || 0);
  }, [videoObjectUrl, letter.videoEdits.trimStart]);

  useEffect(() => {
    const vid = letterVideoRef.current;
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
    videoObjectUrl,
    currentPage,
    showAllPages,
  ]);

  useEffect(() => {
    if (!lightboxOpen) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxOpen(false);
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [lightboxOpen]);

  const sfxScale = (letter.soundSettings?.sfxVolume ?? 75) / 100;
  const sfxOn = letter.soundSettings?.sfxEnabled ?? true;

  const goToPage = (targetIdx: number) => {
    const clamped = Math.max(0, Math.min(pages.length - 1, targetIdx));
    if (clamped === currentPage) return;
    setPageDirection(clamped > currentPage ? 1 : -1);
    playPaperSlideSound(sfxScale, sfxOn);
    if (onPageChange) {
      onPageChange(clamped);
    } else {
      setInternalPageIndex(clamped);
    }
  };

  useEffect(() => {
    if (pages.length <= 1 || showAllPages || lightboxOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.key === 'ArrowRight') {
        if (currentPage < pages.length - 1) {
          e.preventDefault();
          setPageDirection(1);
          playPaperSlideSound(sfxScale, sfxOn);
          if (onPageChange) onPageChange(currentPage + 1);
          else setInternalPageIndex(currentPage + 1);
        }
      } else if (e.key === 'ArrowLeft') {
        if (currentPage > 0) {
          e.preventDefault();
          setPageDirection(-1);
          playPaperSlideSound(sfxScale, sfxOn);
          if (onPageChange) onPageChange(currentPage - 1);
          else setInternalPageIndex(currentPage - 1);
        }
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [pages.length, showAllPages, lightboxOpen, currentPage, onPageChange, sfxScale, sfxOn]);

  const spawnPetals = (count = 16) => {
    const newPetals: PetalParticle[] = Array.from({ length: count }, (_, idx) => ({
      id: Date.now() + idx + Math.random(),
      x: 8 + Math.random() * 84,
      delay: Math.random() * 0.35,
      rotate: Math.random() * 260 - 130,
    }));
    setPetals(newPetals);
    window.setTimeout(() => setPetals([]), 2400);
  };

  const toggleSecretNote = (id: string) => {
    setRevealedNotes((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleSelectReaction = (label: string) => {
    setSelectedReaction(label);
    saveRecipientReaction(letterKey, label);
    onRemoteReactionSelected?.(label);
    playWaxCrackSound(sfxScale, sfxOn);
    spawnPetals(14);
  };

  const handleConfirmRsvp = (e: React.FormEvent) => {
    e.preventDefault();
    setRsvpConfirmed(true);
    playWaxCrackSound(sfxScale, sfxOn);
    spawnPetals(18);
    const noteSummary = rsvpNote.trim()
      ? `RSVP confirmado: ${rsvpNote.trim().slice(0, 75)}`
      : 'RSVP confirmado';
    onRemoteReactionSelected?.(noteSummary);
  };

  const handleToggleNarration = () => {
    if (!speechSupported) return;
    if (isNarrating) {
      window.speechSynthesis.cancel();
      setIsNarrating(false);
      return;
    }

    window.speechSynthesis.cancel();
    const narrationParts: string[] = [];
    if (letter.exclusiveSuite?.epigraph?.trim()) {
      narrationParts.push(letter.exclusiveSuite.epigraph.trim());
    }
    if (letter.salutation?.trim()) {
      narrationParts.push(letter.salutation.trim());
    }
    pages.forEach((p, idx) => {
      if (idx > 0 && (p.heading || p.title)) {
        narrationParts.push((p.heading || p.title).trim());
      }
      if (p.body?.trim()) {
        narrationParts.push(p.body.trim());
      }
      if (p.pullQuote?.trim()) {
        narrationParts.push(p.pullQuote.trim());
      }
    });
    if (letter.farewell?.trim()) narrationParts.push(letter.farewell.trim());
    if (letter.sender?.trim()) narrationParts.push(letter.sender.trim());
    if (letter.postscript?.trim()) narrationParts.push(letter.postscript.trim());

    const script = narrationParts.join('. ');
    if (!script) return;

    const utterance = new SpeechSynthesisUtterance(script);
    utterance.lang = 'es-ES';
    utterance.rate = letter.exclusiveSuite?.voiceNarration?.rate ?? 0.94;
    utterance.pitch = 1;
    const voices = window.speechSynthesis.getVoices();
    const spanishVoice =
      voices.find((v) => v.lang.toLowerCase().startsWith('es-co')) ??
      voices.find((v) => v.lang.toLowerCase().startsWith('es-mx')) ??
      voices.find((v) => v.lang.toLowerCase().startsWith('es'));
    if (spanishVoice) {
      utterance.voice = spanishVoice;
    }
    utterance.onend = () => setIsNarrating(false);
    utterance.onerror = () => setIsNarrating(false);
    setIsNarrating(true);
    window.speechSynthesis.speak(utterance);
  };

  const handleInteractiveButtonClick = (btn: InteractiveButtonItem, choice?: string) => {
    if (btn.kind === 'celebration') {
      playWaxCrackSound(sfxScale, sfxOn);
      spawnPetals(20);
      setActivatedButtons((prev) => ({ ...prev, [btn.id]: true }));
    } else if (
      btn.kind === 'voucher' ||
      btn.kind === 'scratch_reveal' ||
      btn.kind === 'promise_seal'
    ) {
      playWaxCrackSound(sfxScale, sfxOn);
      spawnPetals(14);
      setActivatedButtons((prev) => ({ ...prev, [btn.id]: !prev[btn.id] }));
    } else if (btn.kind === 'question') {
      playWaxCrackSound(sfxScale, sfxOn);
      spawnPetals(16);
      setQuestionChoices((prev) => ({ ...prev, [btn.id]: choice ?? btn.label }));
    } else if (btn.kind === 'mood_picker') {
      playWaxCrackSound(sfxScale, sfxOn);
      spawnPetals(12);
      if (choice) {
        setMoodChoices((prev) => ({ ...prev, [btn.id]: choice }));
      }
    } else if (btn.kind === 'hug_counter') {
      setHugCounts((prev) => ({ ...prev, [btn.id]: (prev[btn.id] ?? 0) + 1 }));
    }
  };

  const handleVideoTimeUpdate = () => {
    const vid = letterVideoRef.current;
    if (!vid) return;
    const { trimStart, trimEnd, loop } = letter.videoEdits;
    if (trimEnd > trimStart && vid.currentTime >= trimEnd) {
      if (loop) {
        vid.currentTime = trimStart;
        setLetterVideoTime(trimStart);
      } else {
        vid.pause();
        vid.currentTime = trimStart;
        setLetterVideoTime(trimStart);
      }
      return;
    }
    setLetterVideoTime(vid.currentTime);
  };

  const melodyInfo = MELODIES.find((m) => m.id === letter.melody);
  const parsedSpotify =
    letter.melody === 'spotify' ? parseSpotifyUrl(letter.customMusicUrl) : null;
  const parsedYouTube =
    letter.melody === 'youtube' ? parseYouTubeUrl(letter.customMusicUrl) : null;

  const melodyDisplayName =
    letter.melody === 'spotify'
      ? letter.customMusicName || 'Spotify'
      : letter.melody === 'youtube'
      ? letter.customMusicName || 'YouTube'
      : letter.melody === 'custom_audio'
      ? letter.customMusicName || 'Tu canción'
      : melodyInfo?.name ?? 'Música';

  const activeKeepsakeImage =
    letter.keepsakePreset === 'custom'
      ? letter.customImageDataUrl
      : letter.keepsakePreset !== 'none'
      ? KEEPSAKE_PRINTS.find((k) => k.id === letter.keepsakePreset)?.imageSrc
      : undefined;

  const activeKeepsakeTitle =
    letter.keepsakePreset === 'custom'
      ? 'Fotografía adjunta'
      : KEEPSAKE_PRINTS.find((k) => k.id === letter.keepsakePreset)?.title ?? 'Recuerdo';

  const photoFilterCss = buildCssFilterString(
    letter.photoEdits.filterPreset,
    letter.photoEdits.brightness,
    letter.photoEdits.contrast,
    letter.photoEdits.saturation,
    letter.photoEdits.warmth,
    letter.photoEdits.blur,
    letter.photoEdits.hueRotate ?? 0
  );

  const videoSharpen = letter.videoEdits.sharpen ?? 0;
  const videoFilterCss = buildCssFilterString(
    letter.videoEdits.filterPreset,
    letter.videoEdits.brightness,
    Math.min(180, Math.round(letter.videoEdits.contrast + videoSharpen * 0.28)),
    Math.min(200, Math.round(letter.videoEdits.saturation + videoSharpen * 0.14)),
    letter.videoEdits.warmth ?? 0,
    letter.videoEdits.blur ?? 0,
    letter.videoEdits.hueRotate ?? 0
  );

  const letterVideoFadeAlpha = (() => {
    const ve = letter.videoEdits;
    const startSec = ve.trimStart || 0;
    const fallbackDur = letterVideoDuration || ve.duration || 1;
    const endSec = ve.trimEnd > startSec ? ve.trimEnd : fallbackDur;
    const fadeIn = Math.max(0, ve.fadeInVideo ?? 0);
    const fadeOut = Math.max(0, ve.fadeOutVideo ?? 0);
    let visibility = 1;
    if (fadeIn > 0.05) {
      const into = letterVideoTime - startSec;
      if (into >= 0 && into < fadeIn) {
        visibility = Math.min(visibility, Math.max(0, into / fadeIn));
      }
    }
    if (fadeOut > 0.05 && endSec > startSec) {
      const rem = endSec - letterVideoTime;
      if (rem >= 0 && rem < fadeOut) {
        visibility = Math.min(visibility, Math.max(0, rem / fadeOut));
      }
    }
    return Math.max(0, Math.min(1, 1 - visibility));
  })();

  const activeLetterTimedCaption = useMemo(() => {
    const list = letter.videoEdits.timedCaptions;
    if (!list || list.length === 0) return null;
    for (const cap of list) {
      if (
        cap.text.trim() &&
        letterVideoTime >= cap.startSec &&
        letterVideoTime <= cap.endSec
      ) {
        return cap;
      }
    }
    return null;
  }, [letter.videoEdits.timedCaptions, letterVideoTime]);

  const photoOverlayPosClass =
    letter.photoEdits.overlayPosition === 'top'
      ? 'top-3'
      : letter.photoEdits.overlayPosition === 'center'
      ? 'top-1/2 -translate-y-1/2'
      : 'bottom-3';

  const videoOverlayPosClass =
    letter.videoEdits.overlayPosition === 'top'
      ? 'top-3'
      : letter.videoEdits.overlayPosition === 'center'
      ? 'top-1/2 -translate-y-1/2'
      : 'bottom-3';

  const photoAspectClass =
    MEDIA_ASPECT_OPTIONS.find((a) => a.id === letter.photoEdits.aspect)?.cssClass ?? 'aspect-[4/3]';

  const videoAspectClass =
    letter.videoEdits.aspect === '9:16'
      ? 'aspect-[9/16] max-h-[520px] mx-auto'
      : letter.videoEdits.aspect && letter.videoEdits.aspect !== 'original'
      ? MEDIA_ASPECT_OPTIONS.find((a) => a.id === letter.videoEdits.aspect)?.cssClass ?? 'aspect-video'
      : 'aspect-video';

  const getFrameClass = (frameId: string) =>
    frameId === 'polaroid'
      ? 'rounded-xs border p-3 pb-7 shadow-md'
      : frameId === 'redondeado'
      ? 'rounded-2xl border p-2 shadow-sm'
      : frameId === 'limpio'
      ? 'border-0 p-0'
      : 'rounded-lg border p-3 shadow-sm';

  const photoFrameClass = getFrameClass(letter.photoEdits.frame);
  const videoFrameClass = getFrameClass(letter.videoEdits.frame || 'museo');

  const textAlignClass =
    letter.textAlign === 'center'
      ? 'text-center'
      : letter.textAlign === 'justify'
      ? 'text-justify'
      : 'text-left';

  const lineSpacingClass =
    letter.lineSpacing === 'normal'
      ? 'leading-[1.55]'
      : letter.lineSpacing === 'airy'
      ? 'leading-[1.95]'
      : 'leading-[1.74]';

  const entryInitial =
    letter.animation.entry === 'ninguna'
      ? { opacity: 1, y: 0, x: 0, scale: 1, rotateX: 0, filter: 'blur(0px)' }
      : letter.animation.entry === 'brisa'
      ? { opacity: 0, x: -32, y: 0, scale: 1, rotateX: 0, filter: 'blur(0px)' }
      : letter.animation.entry === 'zoom_elegante'
      ? { opacity: 0, scale: 0.92, y: 10, x: 0, rotateX: 0, filter: 'blur(0px)' }
      : letter.animation.entry === 'despliegue'
      ? { opacity: 0, rotateX: -24, y: 20, scale: 0.96, filter: 'blur(0px)' }
      : letter.animation.entry === 'flotante'
      ? { opacity: 0, y: 42, x: 0, scale: 0.98, rotateX: 0, filter: 'blur(0px)' }
      : letter.animation.entry === 'cinematografica'
      ? { opacity: 0, scale: 1.05, y: 12, x: 0, rotateX: 0, filter: 'blur(6px)' }
      : letter.animation.entry === 'latido_calido'
      ? { opacity: 0, scale: 0.86, y: 14, x: 0, rotateX: 0, filter: 'blur(0px)' }
      : { opacity: 0, y: 26, x: 0, scale: 1, rotateX: 0, filter: 'blur(0px)' };

  const stickerAnim =
    letter.animation.stickerMotion === 'flotar'
      ? { y: [0, -6, 0] }
      : letter.animation.stickerMotion === 'latido'
      ? { scale: [1, 1.09, 1] }
      : letter.animation.stickerMotion === 'balanceo'
      ? { rotate: [-5, 5, -5] }
      : letter.animation.stickerMotion === 'rebote'
      ? { y: [0, -10, 0], scale: [1, 1.04, 1] }
      : letter.animation.stickerMotion === 'brillo'
      ? { opacity: [0.85, 1, 0.85], scale: [0.97, 1.05, 0.97] }
      : undefined;

  const pageTransitionMode = letter.animation.pageTransition ?? 'deslizar';
  const pageAnimVariants =
    pageTransitionMode === 'desvanecer'
      ? {
          initial: { opacity: 0 },
          animate: { opacity: 1 },
          exit: { opacity: 0 },
        }
      : pageTransitionMode === 'volteo'
      ? {
          initial: { opacity: 0, rotateY: pageDirection * 18, scale: 0.97 },
          animate: { opacity: 1, rotateY: 0, scale: 1 },
          exit: { opacity: 0, rotateY: pageDirection * -18, scale: 0.97 },
        }
      : pageTransitionMode === 'escala'
      ? {
          initial: { opacity: 0, scale: 0.96, y: 8 },
          animate: { opacity: 1, scale: 1, y: 0 },
          exit: { opacity: 0, scale: 1.02, y: -6 },
        }
      : {
          initial: { opacity: 0, x: pageDirection * 18 },
          animate: { opacity: 1, x: 0 },
          exit: { opacity: 0, x: pageDirection * -18 },
        };

  const hasExplicitMediaPage = pages.some((p) => p.includeMedia);
  const hasExplicitExtrasPage = pages.some((p) => p.includeExtras);

  const renderPageContent = (page: ResolvedLetterPage, pageIdx: number, isLastPage: boolean) => {
    const paragraphs = page.body
      .split(/\n\s*\n/)
      .map((p) => p.trim())
      .filter(Boolean);

    const shouldShowMedia = page.includeMedia || (!hasExplicitMediaPage && isLastPage);
    const shouldShowExtras = page.includeExtras || (!hasExplicitExtrasPage && isLastPage);
  const exclusiveSuite = letter.exclusiveSuite;
  const atmosphere = exclusiveSuite?.atmosphere ?? 'estandar';
  const hasTimeline = Boolean(exclusiveSuite?.timeline && exclusiveSuite.timeline.events.length > 0);
  const hasRsvpCard = Boolean(exclusiveSuite?.rsvpCard?.enabled);
  const hasExtrasContent =
    shouldShowExtras &&
    (letter.interactiveButtons.length > 0 ||
      letter.secretNotes.length > 0 ||
      hasTimeline ||
      hasRsvpCard);
  const headingText =
    pageIdx === 0
      ? letter.salutation || `Para ${letter.recipient},`
      : page.heading?.trim() || page.title;

  return (
    <div className="space-y-6">
      {showAllPages && pages.length > 1 && (
        <div
          className="flex items-center justify-between text-[11px] uppercase tracking-widest pb-2 border-b"
          style={{ borderColor: theme.borderHairline, color: theme.accentColor }}
        >
          <span>
            {String(pageIdx + 1).padStart(2, '0')}. {page.title}
          </span>
        </div>
      )}

      {pageIdx === 0 && exclusiveSuite?.epigraph?.trim() && (
        <p
          className={`border-l-2 pl-3.5 py-0.5 ${fontOption.cssClass} text-sm sm:text-base italic`}
          style={{
            borderColor:
              atmosphere === 'foil_oro' || atmosphere === 'gala_nocturna'
                ? '#C9A24D'
                : theme.accentColor,
            color: theme.inkMuted,
          }}
        >
          {exclusiveSuite.epigraph.trim()}
        </p>
      )}

        {/* Heading / Salutation */}
        {letter.animation.titleShimmer ? (
          <motion.h2
            key={`${page.id}-shimmer-${animationReplayKey}`}
            initial={{ opacity: 0.4, letterSpacing: '0.02em' }}
            animate={{ opacity: 1, letterSpacing: '-0.015em' }}
            transition={{ duration: 0.9 * speedFactor, ease: [0.16, 1, 0.3, 1] }}
            className={`${fontOption.cssClass} ${textAlignClass} text-2xl sm:text-3xl font-semibold leading-snug`}
            style={{ textWrap: 'balance' }}
          >
            {headingText}
          </motion.h2>
        ) : (
          <h2
            className={`${fontOption.cssClass} ${textAlignClass} text-2xl sm:text-3xl font-semibold tracking-tight leading-snug`}
            style={{ textWrap: 'balance' }}
          >
            {headingText}
          </h2>
        )}

        {/* Page Prose */}
        <div
          className={`${fontOption.cssClass} ${fontSizeOption.bodyClass} ${textAlignClass} ${lineSpacingClass} space-y-5`}
        >
          {paragraphs.length > 0 ? (
            paragraphs.map((paragraph, idx) =>
              letter.animation.entry === 'cascada' || letter.animation.entry === 'maquina' ? (
                <motion.p
                  key={`${page.id}-${idx}-${animationReplayKey}-${letter.animation.entry}`}
                  initial={
                    letter.animation.entry === 'maquina'
                      ? { opacity: 0, clipPath: 'inset(0 100% 0 0)' }
                      : { opacity: 0, y: 12 }
                  }
                  animate={
                    letter.animation.entry === 'maquina'
                      ? { opacity: 1, clipPath: 'inset(0 0% 0 0)' }
                      : { opacity: 1, y: 0 }
                  }
                  transition={{
                    duration: (letter.animation.entry === 'maquina' ? 0.75 : 0.42) * speedFactor,
                    delay: idx * 0.2 * speedFactor,
                    ease: [0.16, 1, 0.3, 1],
                  }}
                  className={
                    pageIdx === 0 && idx === 0 && letter.useDropCap
                      ? `first-letter:text-5xl ${fontOption.cssClass} first-letter:font-semibold first-letter:float-left first-letter:mr-3 first-letter:mt-1 first-letter:leading-[0.85]`
                      : ''
                  }
                >
                  {paragraph}
                </motion.p>
              ) : (
                <p
                  key={`${page.id}-${idx}`}
                  className={
                    pageIdx === 0 && idx === 0 && letter.useDropCap
                      ? `first-letter:text-5xl ${fontOption.cssClass} first-letter:font-semibold first-letter:float-left first-letter:mr-3 first-letter:mt-1 first-letter:leading-[0.85]`
                      : ''
                  }
                >
                  {paragraph}
                </p>
              )
            )
          ) : (
            <p className="italic opacity-60">Escribe el mensaje de esta página en el taller...</p>
          )}
        </div>

        {/* Editorial Pull Quote (clean top/bottom hairline dividers) */}
        {page.pullQuote?.trim() && (
          <blockquote
            style={{ borderColor: theme.borderHairline, color: theme.accentColor }}
            className={`border-y py-4 my-7 px-2 ${fontOption.cssClass} ${textAlignClass} text-xl sm:text-2xl italic leading-relaxed`}
          >
            “{page.pullQuote.trim()}”
          </blockquote>
        )}

        {/* Interactive Extras (Buttons & Secret Notes) */}
        {hasExtrasContent && (
          <>
            <OrnamentalDivider
              styleId={letter.dividerDecoration}
              lineColor={theme.borderHairline}
              accentColor={theme.accentColor}
            />

            {letter.interactiveButtons.length > 0 && (
              <section className="no-print space-y-4" aria-label="Botones interactivos de la carta">
                {letter.interactiveButtons.map((btn) => {
                  const isActivated = !!activatedButtons[btn.id];
                  const chosenAnswer = questionChoices[btn.id];
                  const hugs = hugCounts[btn.id] ?? 0;
                  const safeHref = sanitizeExternalUrl(btn.url);

                  if (btn.kind === 'celebration') {
                    return (
                      <div
                        key={btn.id}
                        style={{
                          borderColor: theme.borderHairline,
                          backgroundColor: theme.isDark
                            ? 'rgba(255,255,255,0.03)'
                            : 'rgba(23,22,20,0.02)',
                        }}
                        className="rounded-lg border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <p className="text-sm font-medium">
                          {isActivated
                            ? btn.revealText || '¡Momento celebrado!'
                            : 'Un gesto interactivo para ti'}
                        </p>
                        <button
                          type="button"
                          onClick={() => handleInteractiveButtonClick(btn)}
                          style={{ backgroundColor: theme.accentColor }}
                          className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-white rounded-lg transition-transform active:scale-95 whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <PartyPopper className="w-4 h-4" />
                          <span>{btn.label || 'Celebrar'}</span>
                        </button>
                      </div>
                    );
                  }

                  if (btn.kind === 'voucher') {
                    const vTheme = btn.voucherTheme ?? 'clasico';
                    const VoucherIcon =
                      btn.icon === 'coffee'
                        ? Coffee
                        : btn.icon === 'heart'
                        ? Heart
                        : btn.icon === 'ticket'
                        ? Ticket
                        : btn.icon === 'sparkles'
                        ? Sparkles
                        : btn.icon === 'music'
                        ? Music
                        : Gift;

                    const isDarkVoucher = vTheme === 'nocturno';
                    const voucherBg =
                      vTheme === 'dorado'
                        ? 'linear-gradient(135deg, rgba(212,175,106,0.16) 0%, rgba(255,248,231,0.75) 100%)'
                        : vTheme === 'floral'
                        ? 'rgba(166,52,82,0.06)'
                        : vTheme === 'nocturno'
                        ? 'linear-gradient(135deg, #171A22 0%, #242936 100%)'
                        : vTheme === 'ticket'
                        ? theme.isDark
                          ? 'rgba(255,255,255,0.05)'
                          : 'rgba(247,242,231,0.9)'
                        : theme.isDark
                        ? 'rgba(255,255,255,0.03)'
                        : 'rgba(23,22,20,0.02)';
                    const voucherBorderColor = isActivated
                      ? theme.accentColor
                      : vTheme === 'dorado'
                      ? '#C59A45'
                      : vTheme === 'nocturno'
                      ? '#D4AF6A'
                      : theme.borderHairline;
                    const voucherTextColor = isDarkVoucher ? '#F5F1E8' : theme.inkPrimary;
                    const voucherMutedColor = isDarkVoucher ? '#B8B1A3' : theme.inkMuted;
                    const voucherAccent = vTheme === 'dorado' || isDarkVoucher ? '#C59A45' : theme.accentColor;

                    return (
                      <div
                        key={btn.id}
                        style={{
                          borderColor: voucherBorderColor,
                          background: voucherBg,
                          color: voucherTextColor,
                        }}
                        className={`rounded-lg border p-4 space-y-3 transition-colors ${
                          vTheme === 'ticket' ? 'border-2 border-dotted' : 'border-dashed'
                        }`}
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span
                                className="inline-flex items-center gap-1 text-[11px] uppercase tracking-widest"
                                style={{ color: voucherMutedColor }}
                              >
                                <VoucherIcon className="w-3.5 h-3.5" style={{ color: voucherAccent }} />
                                <span>Vale interactivo</span>
                              </span>
                              {btn.code?.trim() && (
                                <span
                                  className="font-mono-tabular text-[10px] font-semibold px-2 py-0.5 rounded border"
                                  style={{
                                    borderColor: voucherBorderColor,
                                    color: voucherAccent,
                                  }}
                                >
                                  {btn.code.trim()}
                                </span>
                              )}
                            </div>
                            <p className={`${fontOption.cssClass} text-lg font-semibold`}>
                              {btn.secondaryLabel || 'Vale especial'}
                            </p>
                            {btn.validity?.trim() && (
                              <p className="text-[11px]" style={{ color: voucherMutedColor }}>
                                {btn.validity.trim()}
                              </p>
                            )}
                          </div>

                          <button
                            type="button"
                            onClick={() => handleInteractiveButtonClick(btn)}
                            style={{
                              backgroundColor: isActivated ? 'transparent' : voucherAccent,
                              color: isActivated ? voucherAccent : '#FFFFFF',
                              borderColor: voucherAccent,
                            }}
                            className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg border transition-transform active:scale-95 whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            {isActivated ? (
                              <Check className="w-4 h-4" />
                            ) : (
                              <VoucherIcon className="w-4 h-4" />
                            )}
                            <span>{isActivated ? 'Vale canjeado' : btn.label || 'Canjear vale'}</span>
                          </button>
                        </div>

                        {isActivated && btn.revealText && (
                          <p
                            className="pt-2.5 border-t text-xs leading-relaxed"
                            style={{ borderColor: voucherBorderColor, color: voucherMutedColor }}
                          >
                            {btn.revealText}
                          </p>
                        )}
                      </div>
                    );
                  }

                  if (btn.kind === 'question') {
                    return (
                      <div
                        key={btn.id}
                        style={{
                          borderColor: theme.borderHairline,
                          backgroundColor: theme.isDark
                            ? 'rgba(255,255,255,0.03)'
                            : 'rgba(23,22,20,0.02)',
                        }}
                        className="rounded-lg border p-4 space-y-3"
                      >
                        <p className={`${fontOption.cssClass} text-lg font-medium`}>
                          {btn.revealText || '¿Qué dices a esta propuesta?'}
                        </p>

                        {chosenAnswer ? (
                          <div className="flex items-center justify-between gap-3 pt-1">
                            <span
                              className="inline-flex items-center gap-1.5 text-xs font-semibold"
                              style={{ color: theme.accentColor }}
                            >
                              <Check className="w-4 h-4" />
                              <span>Tu respuesta: {chosenAnswer}</span>
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                setQuestionChoices((prev) => {
                                  const copy = { ...prev };
                                  delete copy[btn.id];
                                  return copy;
                                })
                              }
                              className="text-xs underline opacity-75 hover:opacity-100 cursor-pointer"
                              style={{ color: theme.inkMuted }}
                            >
                              Cambiar
                            </button>
                          </div>
                        ) : (
                          <div className="flex flex-wrap items-center gap-2.5">
                            <button
                              type="button"
                              onClick={() => handleInteractiveButtonClick(btn, btn.label)}
                              style={{ backgroundColor: theme.accentColor }}
                              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white rounded-lg transition-transform active:scale-95 cursor-pointer"
                            >
                              <MessageCircleHeart className="w-3.5 h-3.5" />
                              <span>{btn.label || 'Sí'}</span>
                            </button>
                            {btn.secondaryLabel && (
                              <button
                                type="button"
                                onClick={() =>
                                  handleInteractiveButtonClick(btn, btn.secondaryLabel)
                                }
                                style={{
                                  borderColor: theme.borderHairline,
                                  color: theme.inkPrimary,
                                }}
                                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg border transition-transform active:scale-95 cursor-pointer"
                              >
                                <span>{btn.secondaryLabel}</span>
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  }

                  if (btn.kind === 'hug_counter') {
                    return (
                      <div
                        key={btn.id}
                        style={{
                          borderColor: theme.borderHairline,
                          backgroundColor: theme.isDark
                            ? 'rgba(255,255,255,0.03)'
                            : 'rgba(23,22,20,0.02)',
                        }}
                        className="rounded-lg border p-4 flex flex-wrap items-center justify-between gap-3"
                      >
                        <div>
                          <span className="block text-xs" style={{ color: theme.inkMuted }}>
                            {btn.revealText || 'Abrazos enviados desde esta carta'}
                          </span>
                          <span
                            className="font-mono-tabular text-lg font-semibold"
                            style={{ color: theme.accentColor }}
                          >
                            {hugs}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleInteractiveButtonClick(btn)}
                          style={{ borderColor: theme.accentColor, color: theme.accentColor }}
                          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg border transition-transform active:scale-90 cursor-pointer"
                        >
                          <Heart className="w-3.5 h-3.5" />
                          <span>{btn.label || 'Enviar abrazo'}</span>
                        </button>
                      </div>
                    );
                  }

                  if (btn.kind === 'countdown') {
                    const targetMs = btn.revealText ? new Date(`${btn.revealText.trim()}T00:00:00`).getTime() : NaN;
                    const diffMs = Number.isFinite(targetMs) ? targetMs - nowTick : 0;
                    const reached = Number.isFinite(targetMs) && diffMs <= 0;
                    const days = Math.max(0, Math.floor(diffMs / 86400000));
                    const hours = Math.max(0, Math.floor((diffMs % 86400000) / 3600000));
                    const mins = Math.max(0, Math.floor((diffMs % 3600000) / 60000));
                    return (
                      <div
                        key={btn.id}
                        style={{
                          borderColor: theme.borderHairline,
                          backgroundColor: theme.isDark
                            ? 'rgba(255,255,255,0.03)'
                            : 'rgba(23,22,20,0.02)',
                        }}
                        className="rounded-lg border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="flex items-start gap-2.5">
                          <CalendarClock className="w-4 h-4 mt-0.5 shrink-0" style={{ color: theme.accentColor }} />
                          <div>
                            <span className="block text-[11px] uppercase tracking-widest" style={{ color: theme.inkMuted }}>
                              {btn.label || 'Cuenta regresiva'}
                            </span>
                            <p className={`${fontOption.cssClass} text-lg font-semibold`}>
                              {btn.secondaryLabel || 'Fecha señalada'}
                            </p>
                          </div>
                        </div>

                        {!Number.isFinite(targetMs) ? (
                          <span className="text-xs italic" style={{ color: theme.inkMuted }}>
                            Configura una fecha válida
                          </span>
                        ) : reached ? (
                          <span
                            style={{ backgroundColor: theme.accentColor }}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-white"
                          >
                            <Sparkles className="w-3.5 h-3.5" />
                            <span>¡El día llegó!</span>
                          </span>
                        ) : (
                          <div className="flex items-center gap-2 font-mono-tabular text-xs">
                            <span
                              style={{ borderColor: theme.borderHairline }}
                              className="rounded-lg border px-2.5 py-1 text-center"
                            >
                              <strong className="block text-sm" style={{ color: theme.accentColor }}>
                                {days}
                              </strong>
                              días
                            </span>
                            <span
                              style={{ borderColor: theme.borderHairline }}
                              className="rounded-lg border px-2.5 py-1 text-center"
                            >
                              <strong className="block text-sm" style={{ color: theme.accentColor }}>
                                {hours}
                              </strong>
                              h
                            </span>
                            <span
                              style={{ borderColor: theme.borderHairline }}
                              className="rounded-lg border px-2.5 py-1 text-center"
                            >
                              <strong className="block text-sm" style={{ color: theme.accentColor }}>
                                {mins}
                              </strong>
                              min
                            </span>
                          </div>
                        )}
                      </div>
                    );
                  }

                  if (btn.kind === 'playlist') {
                    const items = (btn.revealText || '')
                      .split(/\r?\n|\|/)
                      .map((item) => item.trim())
                      .filter(Boolean);
                    const doneCount = items.filter((_, idx) => checkedItems[`${btn.id}-${idx}`]).length;
                    return (
                      <div
                        key={btn.id}
                        style={{
                          borderColor: theme.borderHairline,
                          backgroundColor: theme.isDark
                            ? 'rgba(255,255,255,0.03)'
                            : 'rgba(23,22,20,0.02)',
                        }}
                        className="rounded-lg border p-4 space-y-3"
                      >
                        <div className="flex items-baseline justify-between gap-2">
                          <div>
                            <p className={`${fontOption.cssClass} text-lg font-semibold`}>
                              {btn.label || 'Lista especial'}
                            </p>
                            {btn.secondaryLabel && (
                              <span className="block text-xs" style={{ color: theme.inkMuted }}>
                                {btn.secondaryLabel}
                              </span>
                            )}
                          </div>
                          <span className="font-mono-tabular text-xs font-semibold" style={{ color: theme.accentColor }}>
                            {doneCount}/{items.length}
                          </span>
                        </div>

                        <div className="space-y-1.5">
                          {items.map((item, idx) => {
                            const key = `${btn.id}-${idx}`;
                            const checked = !!checkedItems[key];
                            return (
                              <button
                                key={key}
                                type="button"
                                onClick={() => {
                                  const nextVal = !checked;
                                  setCheckedItems((prev) => ({ ...prev, [key]: nextVal }));
                                  if (nextVal) spawnPetals(8);
                                }}
                                className="w-full flex items-center gap-2.5 text-left py-1 text-xs cursor-pointer"
                              >
                                {checked ? (
                                  <CheckSquare className="w-4 h-4 shrink-0" style={{ color: theme.accentColor }} />
                                ) : (
                                  <Square className="w-4 h-4 shrink-0" style={{ color: theme.inkMuted }} />
                                )}
                                <span className={checked ? 'line-through opacity-60' : ''}>{item}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  }

                  if (btn.kind === 'scratch_reveal') {
                    return (
                      <div
                        key={btn.id}
                        style={{
                          borderColor: isActivated ? theme.accentColor : theme.borderHairline,
                          backgroundColor: theme.isDark
                            ? 'rgba(255,255,255,0.03)'
                            : 'rgba(23,22,20,0.02)',
                        }}
                        className="rounded-lg border p-4 space-y-2.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold" style={{ color: theme.accentColor }}>
                            {btn.label || 'Sorpresa oculta'}
                          </span>
                          {isActivated && (
                            <span className="text-[11px]" style={{ color: theme.inkMuted }}>
                              Descubierta
                            </span>
                          )}
                        </div>

                        {isActivated ? (
                          <motion.div
                            initial={{ opacity: 0, scale: 0.96 }}
                            animate={{ opacity: 1, scale: 1 }}
                            className={`rounded-lg border px-4 py-3 ${fontOption.cssClass} text-lg italic`}
                            style={{ borderColor: theme.borderHairline }}
                          >
                            {btn.revealText || '¡Sorpresa revelada!'}
                          </motion.div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleInteractiveButtonClick(btn)}
                            style={{
                              background:
                                'linear-gradient(135deg, #D4AF6A 0%, #B88D40 50%, #CFA255 100%)',
                            }}
                            className="w-full rounded-lg px-4 py-4 text-xs font-semibold text-white shadow-inner transition-transform active:scale-[0.98] cursor-pointer flex items-center justify-center gap-2"
                          >
                            <Sparkles className="w-4 h-4" />
                            <span>{btn.secondaryLabel || 'Toca la lámina dorada para revelar'}</span>
                          </button>
                        )}
                      </div>
                    );
                  }

                  if (btn.kind === 'rating') {
                    const currentRating = ratingChoices[btn.id] ?? 0;
                    return (
                      <div
                        key={btn.id}
                        style={{
                          borderColor: theme.borderHairline,
                          backgroundColor: theme.isDark
                            ? 'rgba(255,255,255,0.03)'
                            : 'rgba(23,22,20,0.02)',
                        }}
                        className="rounded-lg border p-4 space-y-2.5"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <div>
                            <p className="text-xs font-semibold">{btn.label || '¿Cuánto te gustó?'}</p>
                            {btn.secondaryLabel && (
                              <span className="text-[11px]" style={{ color: theme.inkMuted }}>
                                {btn.secondaryLabel}
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-1.5">
                            {[1, 2, 3, 4, 5].map((star) => {
                              const filled = star <= currentRating;
                              return (
                                <button
                                  key={star}
                                  type="button"
                                  onClick={() => {
                                    setRatingChoices((prev) => ({ ...prev, [btn.id]: star }));
                                    playWaxCrackSound(sfxScale, sfxOn);
                                    spawnPetals(star * 3);
                                  }}
                                  aria-label={`Calificar con ${star} corazones`}
                                  className="p-1 transition-transform hover:scale-115 active:scale-95 cursor-pointer"
                                >
                                  <Heart
                                    className="w-5 h-5"
                                    style={{
                                      color: filled ? theme.accentColor : theme.inkMuted,
                                      fill: filled ? theme.accentColor : 'transparent',
                                    }}
                                  />
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {currentRating > 0 && (
                          <p className="text-xs font-medium pt-1" style={{ color: theme.accentColor }}>
                            {currentRating}/5 — {btn.revealText || '¡Gracias por tu puntuación!'}
                          </p>
                        )}
                      </div>
                    );
                  }

                  if (btn.kind === 'link') {
                    return (
                      <div
                        key={btn.id}
                        style={{
                          borderColor: theme.borderHairline,
                          backgroundColor: theme.isDark
                            ? 'rgba(255,255,255,0.03)'
                            : 'rgba(23,22,20,0.02)',
                        }}
                        className="rounded-lg border p-4 flex flex-wrap items-center justify-between gap-3"
                      >
                        <span className="text-xs" style={{ color: theme.inkMuted }}>
                          {btn.revealText || 'Enlace dedicado adjunto'}
                        </span>
                        {safeHref ? (
                          <a
                            href={safeHref}
                            target="_blank"
                            rel="noopener noreferrer"
                            style={{ backgroundColor: theme.accentColor }}
                            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white rounded-lg transition-opacity hover:opacity-90"
                          >
                            <span>{btn.label || 'Abrir enlace'}</span>
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        ) : (
                          <span className="text-xs italic" style={{ color: theme.inkMuted }}>
                            Agrega una URL válida en el editor
                          </span>
                        )}
                      </div>
                    );
                  }

                  if (btn.kind === 'promise_seal') {
                    return (
                      <div
                        key={btn.id}
                        style={{
                          borderColor: isActivated ? theme.accentColor : theme.borderHairline,
                          backgroundColor: theme.isDark
                            ? 'rgba(255,255,255,0.03)'
                            : 'rgba(23,22,20,0.02)',
                        }}
                        className="rounded-lg border p-4 space-y-3"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="flex items-start gap-2.5">
                            <ShieldCheck
                              className="w-4 h-4 mt-1 shrink-0"
                              style={{ color: theme.accentColor }}
                            />
                            <div>
                              <span
                                className="block text-[11px] uppercase tracking-widest"
                                style={{ color: theme.inkMuted }}
                              >
                                Promesa sellada
                              </span>
                              <p className={`${fontOption.cssClass} text-lg font-medium mt-0.5`}>
                                {btn.secondaryLabel || 'Un compromiso guardado en papel'}
                              </p>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => handleInteractiveButtonClick(btn)}
                            style={{
                              backgroundColor: isActivated ? 'transparent' : theme.accentColor,
                              color: isActivated ? theme.accentColor : '#FFFFFF',
                              borderColor: theme.accentColor,
                            }}
                            className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg border transition-transform active:scale-95 whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            {isActivated ? <Check className="w-4 h-4" /> : <ShieldCheck className="w-4 h-4" />}
                            <span>{isActivated ? 'Promesa sellada' : btn.label || 'Sellar promesa'}</span>
                          </button>
                        </div>

                        {isActivated && (
                          <p
                            className="pt-2.5 border-t text-xs italic"
                            style={{ borderColor: theme.borderHairline, color: theme.accentColor }}
                          >
                            {btn.revealText || 'Promesa sellada desde hoy.'}
                          </p>
                        )}
                      </div>
                    );
                  }

                  if (btn.kind === 'mood_picker') {
                    const options = (btn.secondaryLabel || 'Emocionada | Sonriendo | Agradecida')
                      .split(/\||,|\r?\n/)
                      .map((o) => o.trim())
                      .filter(Boolean)
                      .slice(0, 6);
                    const picked = moodChoices[btn.id];
                    return (
                      <div
                        key={btn.id}
                        style={{
                          borderColor: theme.borderHairline,
                          backgroundColor: theme.isDark
                            ? 'rgba(255,255,255,0.03)'
                            : 'rgba(23,22,20,0.02)',
                        }}
                        className="rounded-lg border p-4 space-y-3"
                      >
                        <p className={`${fontOption.cssClass} text-lg font-medium`}>
                          {btn.label || '¿Cómo te hizo sentir esta carta?'}
                        </p>
                        <div className="flex flex-wrap gap-2">
                          {options.map((opt) => {
                            const active = picked === opt;
                            return (
                              <button
                                key={opt}
                                type="button"
                                onClick={() => handleInteractiveButtonClick(btn, opt)}
                                style={{
                                  backgroundColor: active ? theme.accentColor : 'transparent',
                                  borderColor: active ? theme.accentColor : theme.borderHairline,
                                  color: active ? '#FFFFFF' : theme.inkPrimary,
                                }}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium cursor-pointer transition-colors"
                              >
                                {active && <Check className="w-3.5 h-3.5" />}
                                <span>{opt}</span>
                              </button>
                            );
                          })}
                        </div>
                        {picked && (
                          <p className="text-xs italic" style={{ color: theme.accentColor }}>
                            {picked} — {btn.revealText || 'Gracias por compartir cómo te sientes.'}
                          </p>
                        )}
                      </div>
                    );
                  }

                  return null;
                })}
              </section>
            )}

            {letter.secretNotes.length > 0 && (
              <section className="space-y-3" aria-label="Notas secretas">
                {letter.secretNotes.map((note) => {
                  const isOpen = !!revealedNotes[note.id];
                  return (
                    <div
                      key={note.id}
                      style={{
                        borderColor: theme.borderHairline,
                        backgroundColor: theme.isDark
                          ? 'rgba(255,255,255,0.03)'
                          : 'rgba(23,22,20,0.025)',
                      }}
                      className="rounded-lg border overflow-hidden transition-colors"
                    >
                      <button
                        type="button"
                        onClick={() => toggleSecretNote(note.id)}
                        aria-expanded={isOpen}
                        className="w-full flex items-center justify-between gap-4 px-5 py-3.5 text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2"
                      >
                        <span className="flex items-center gap-2.5 text-sm font-medium">
                          {isOpen ? (
                            <LockOpen
                              className="w-4 h-4 shrink-0"
                              style={{ color: theme.accentColor }}
                            />
                          ) : (
                            <Lock
                              className="w-4 h-4 shrink-0"
                              style={{ color: theme.accentColor }}
                            />
                          )}
                          <span>{note.label || 'Nota secreta'}</span>
                        </span>
                        <span className="text-xs font-medium" style={{ color: theme.accentColor }}>
                          {isOpen ? 'Ocultar' : 'Abrir nota'}
                        </span>
                      </button>

                      <AnimatePresence initial={false}>
                        {isOpen && (
                          <motion.div
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: 'auto' }}
                            exit={{ opacity: 0, height: 0 }}
                            transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
                            className="overflow-hidden"
                          >
                            <div
                              className={`px-5 pb-4 pt-2 border-t ${fontOption.cssClass} text-lg italic leading-relaxed`}
                              style={{ borderColor: theme.borderHairline, color: theme.inkPrimary }}
                            >
                              {note.content || 'Sin contenido secreto todavía.'}
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  );
                })}
              </section>
            )}

            {/* Exclusive Feature: Interactive Story Timeline */}
            {hasTimeline && exclusiveSuite?.timeline && (
              <section
                aria-label="Línea de tiempo de la historia"
                style={{
                  borderColor:
                    atmosphere === 'foil_oro' || atmosphere === 'gala_nocturna'
                      ? '#C9A24D'
                      : theme.borderHairline,
                  backgroundColor: theme.isDark
                    ? 'rgba(255,255,255,0.03)'
                    : 'rgba(23,22,20,0.02)',
                }}
                className="rounded-xl border p-4 sm:p-5 space-y-3.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Clock className="w-4 h-4 shrink-0" style={{ color: theme.accentColor }} />
                    <h3 className={`${fontOption.cssClass} text-lg font-semibold`}>
                      {exclusiveSuite.timeline.title || 'Línea de tiempo'}
                    </h3>
                  </div>
                  <span
                    className="font-mono-tabular text-[11px]"
                    style={{ color: theme.inkMuted }}
                  >
                    {exclusiveSuite.timeline.events.length} hitos
                  </span>
                </div>

                <div className="space-y-2">
                  {exclusiveSuite.timeline.events.map((ev, idx) => {
                    const selected = activeTimelineIdx === idx;
                    return (
                      <button
                        key={ev.id}
                        type="button"
                        onClick={() => {
                          setActiveTimelineIdx(idx);
                          playPaperSlideSound(sfxScale, sfxOn);
                        }}
                        style={{
                          borderColor: selected ? theme.accentColor : theme.borderHairline,
                          backgroundColor: selected
                            ? theme.isDark
                              ? 'rgba(255,255,255,0.06)'
                              : 'rgba(255,255,255,0.75)'
                            : 'transparent',
                        }}
                        className="w-full text-left rounded-lg border px-3.5 py-2.5 transition-colors cursor-pointer"
                      >
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="text-xs font-semibold">{ev.title}</span>
                          <span
                            className="font-mono-tabular text-[10px] uppercase tracking-wider shrink-0"
                            style={{ color: theme.accentColor }}
                          >
                            {ev.date}
                          </span>
                        </div>
                        {selected && ev.detail && (
                          <p
                            className={`mt-1.5 ${fontOption.cssClass} text-sm italic leading-relaxed`}
                            style={{ color: theme.inkMuted }}
                          >
                            {ev.detail}
                          </p>
                        )}
                      </button>
                    );
                  })}
                </div>
              </section>
            )}

            {/* Exclusive Feature: Interactive RSVP / Confirmation Card */}
            {hasRsvpCard && exclusiveSuite?.rsvpCard && (
              <section
                aria-label="Confirmación RSVP"
                style={{
                  borderColor:
                    rsvpConfirmed || atmosphere === 'foil_oro' || atmosphere === 'gala_nocturna'
                      ? '#C9A24D'
                      : theme.borderHairline,
                  backgroundColor: theme.isDark
                    ? 'rgba(255,255,255,0.04)'
                    : 'rgba(255,255,255,0.65)',
                }}
                className="no-print rounded-xl border p-4 sm:p-5 space-y-3"
              >
                <span
                  className="block text-[10px] font-semibold uppercase tracking-[0.2em]"
                  style={{ color: theme.accentColor }}
                >
                  Confirmación RSVP
                </span>
                <p className={`${fontOption.cssClass} text-lg font-medium`}>
                  {exclusiveSuite.rsvpCard.prompt}
                </p>

                {rsvpConfirmed ? (
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <span
                      className="inline-flex items-center gap-1.5 text-xs font-semibold"
                      style={{ color: theme.accentColor }}
                    >
                      <Check className="w-4 h-4" />
                      <span>
                        Confirmado{rsvpNote.trim() ? `: "${rsvpNote.trim()}"` : ''}
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={() => setRsvpConfirmed(false)}
                      className="text-xs underline cursor-pointer"
                      style={{ color: theme.inkMuted }}
                    >
                      Editar nota
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleConfirmRsvp} className="space-y-2.5">
                    <input
                      type="text"
                      value={rsvpNote}
                      onChange={(e) => setRsvpNote(e.target.value)}
                      placeholder={
                        exclusiveSuite.rsvpCard.notePlaceholder ||
                        'Escribe una nota breve de confirmación (opcional)...'
                      }
                      style={{
                        borderColor: theme.borderHairline,
                        color: theme.inkPrimary,
                        backgroundColor: 'transparent',
                      }}
                      className="w-full rounded-lg border px-3 py-2 text-xs focus:outline-none"
                    />
                    <button
                      type="submit"
                      style={{ backgroundColor: theme.accentColor }}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold text-white cursor-pointer hover:opacity-90"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>{exclusiveSuite.rsvpCard.acceptLabel || 'Confirmar'}</span>
                    </button>
                  </form>
                )}
              </section>
            )}
          </>
        )}

        {/* Edited Keepsake Photograph & Video */}
        {shouldShowMedia && activeKeepsakeImage && (
          <figure className="pt-2">
            <div
              style={{
                borderColor: theme.borderHairline,
                backgroundColor: theme.isDark ? 'rgba(255,255,255,0.04)' : '#FFFFFF',
              }}
              className={`group relative transition-transform duration-300 hover:-rotate-0.5 ${photoFrameClass}`}
            >
              {!imageError ? (
                <button
                  type="button"
                  onClick={() => setLightboxOpen(true)}
                  className={`relative block w-full overflow-hidden ${
                    letter.photoEdits.frame === 'redondeado' ? 'rounded-xl' : 'rounded'
                  } ${photoAspectClass} cursor-pointer focus-visible:outline-none focus-visible:ring-2`}
                  aria-label={`Ampliar imagen: ${activeKeepsakeTitle}`}
                >
                  <img
                    src={activeKeepsakeImage}
                    alt={letter.keepsakeCaption || activeKeepsakeTitle}
                    referrerPolicy="no-referrer"
                    onError={() => setImageError(true)}
                    style={{
                      filter: photoFilterCss,
                      transform: `rotate(${letter.photoEdits.rotation}deg) scale(${
                        (letter.photoEdits.zoom || 100) / 100
                      }) scaleX(${letter.photoEdits.flipHorizontal ? -1 : 1}) scaleY(${
                        letter.photoEdits.flipVertical ? -1 : 1
                      })`,
                    }}
                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.02]"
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
                    <div className={`pointer-events-none absolute inset-x-4 text-center ${photoOverlayPosClass}`}>
                      <span
                        style={{ color: letter.photoEdits.overlayColor || '#FFFFFF' }}
                        className="font-editorial italic text-base sm:text-lg font-semibold drop-shadow-[0_2px_6px_rgba(0,0,0,0.85)]"
                      >
                        {letter.photoEdits.overlayText}
                      </span>
                    </div>
                  )}
                  <span className="no-print absolute top-3 right-3 inline-flex items-center gap-1.5 rounded-md bg-black/65 px-2.5 py-1 text-xs font-medium text-white backdrop-blur-xs opacity-90 group-hover:opacity-100">
                    <Maximize2 className="w-3.5 h-3.5" />
                    <span>Ampliar</span>
                  </span>
                </button>
              ) : (
                <div
                  className="flex aspect-[4/3] w-full flex-col items-center justify-center rounded border text-center p-6"
                  style={{ borderColor: theme.borderHairline, color: theme.inkMuted }}
                >
                  <span className="font-editorial text-xl font-medium">{activeKeepsakeTitle}</span>
                  <span className="mt-1 text-xs">Lámina archivada</span>
                </div>
              )}

              {letter.keepsakeCaption && (
                <figcaption
                  className={`mt-3 px-1 ${fontOption.cssClass} text-sm italic`}
                  style={{ color: theme.inkMuted }}
                >
                  {letter.keepsakeCaption}
                </figcaption>
              )}
            </div>
          </figure>
        )}

        {shouldShowMedia && hasVideoActive && videoObjectUrl && (
          <figure className="no-print pt-2">
            <div
              style={{
                borderColor: theme.borderHairline,
                backgroundColor: theme.isDark ? 'rgba(255,255,255,0.04)' : '#FFFFFF',
              }}
              className={videoFrameClass}
            >
              <div className={`relative overflow-hidden rounded-lg bg-black ${videoAspectClass}`}>
                <video
                  ref={letterVideoRef}
                  src={videoObjectUrl}
                  controls
                  playsInline
                  onLoadedMetadata={(e) => {
                    const dur = e.currentTarget.duration;
                    if (Number.isFinite(dur) && dur > 0) {
                      setLetterVideoDuration(dur);
                    }
                  }}
                  onTimeUpdate={handleVideoTimeUpdate}
                  onPlay={() => {
                    if (
                      letterVideoRef.current &&
                      letter.videoEdits.trimStart > 0 &&
                      letterVideoRef.current.currentTime < letter.videoEdits.trimStart
                    ) {
                      letterVideoRef.current.currentTime = letter.videoEdits.trimStart;
                      setLetterVideoTime(letter.videoEdits.trimStart);
                    }
                  }}
                  style={{
                    filter: videoFilterCss,
                    transform: `translate(${letter.videoEdits.panX ?? 0}%, ${
                      letter.videoEdits.panY ?? 0
                    }%) rotate(${letter.videoEdits.rotation ?? 0}deg) scale(${
                      (letter.videoEdits.zoom ?? 100) / 100
                    }) scaleX(${letter.videoEdits.flipHorizontal ? -1 : 1}) scaleY(${
                      letter.videoEdits.flipVertical ? -1 : 1
                    })`,
                  }}
                  className="w-full h-full object-contain"
                />
                {(letter.videoEdits.vignette ?? 0) > 0 && (
                  <div
                    aria-hidden="true"
                    style={{
                      background: `radial-gradient(circle, transparent 40%, rgba(0,0,0,${(
                        (letter.videoEdits.vignette ?? 0) / 100
                      ).toFixed(2)}) 100%)`,
                    }}
                    className="pointer-events-none absolute inset-0"
                  />
                )}
                {letter.videoEdits.letterboxBars && (
                  <>
                    <div className="pointer-events-none absolute top-0 inset-x-0 h-[11.5%] bg-black" />
                    <div className="pointer-events-none absolute bottom-0 inset-x-0 h-[11.5%] bg-black" />
                  </>
                )}
                {letter.videoEdits.clipBadge?.trim() && (
                  <div
                    className={`pointer-events-none absolute left-3 rounded-md bg-sky-500/90 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white shadow-sm ${
                      letter.videoEdits.letterboxBars ? 'top-[13%]' : 'top-3'
                    }`}
                  >
                    {letter.videoEdits.clipBadge}
                  </div>
                )}
                {letter.videoEdits.overlayText?.trim() && (
                  <div className={`pointer-events-none absolute inset-x-3 text-center ${videoOverlayPosClass}`}>
                    <span
                      style={{ color: letter.videoEdits.overlayColor || '#FFFFFF' }}
                      className={`${
                        letter.videoEdits.overlayStyle === 'gamer'
                          ? 'font-sans font-extrabold uppercase tracking-wider'
                          : letter.videoEdits.overlayStyle === 'cinematic'
                          ? 'font-sans font-medium bg-black/70 px-3 py-1 rounded-md tracking-wide'
                          : letter.videoEdits.overlayStyle === 'minimal'
                          ? 'font-sans font-semibold tracking-tight'
                          : 'font-editorial italic font-semibold'
                      } ${
                        letter.videoEdits.overlaySize === 'sm'
                          ? 'text-sm'
                          : letter.videoEdits.overlaySize === 'lg'
                          ? 'text-lg sm:text-xl'
                          : 'text-sm sm:text-base'
                      } drop-shadow-[0_2px_6px_rgba(0,0,0,0.85)]`}
                    >
                      {letter.videoEdits.overlayText}
                    </span>
                  </div>
                )}
                {activeLetterTimedCaption && (
                  <div
                    className={`pointer-events-none absolute inset-x-4 text-center ${
                      letter.videoEdits.letterboxBars ? 'bottom-[13%]' : 'bottom-4'
                    }`}
                  >
                    <span className="inline-block rounded-md bg-black/80 px-3 py-1 text-xs sm:text-sm font-semibold text-white">
                      {activeLetterTimedCaption.text}
                    </span>
                  </div>
                )}
                {letterVideoFadeAlpha > 0.01 && (
                  <div
                    aria-hidden="true"
                    style={{ opacity: letterVideoFadeAlpha }}
                    className="pointer-events-none absolute inset-0 bg-black"
                  />
                )}
              </div>
              {letter.videoEdits.caption && (
                <figcaption
                  className={`mt-3 px-1 ${fontOption.cssClass} text-sm italic`}
                  style={{ color: theme.inkMuted }}
                >
                  {letter.videoEdits.caption}
                </figcaption>
              )}
            </div>
          </figure>
        )}

        {/* Signature, Postscript & Reaction Stamp on final page */}
        {isLastPage && (
          <footer
            className={`mt-10 pt-8 border-t ${textAlignClass}`}
            style={{ borderColor: theme.borderHairline }}
          >
            <p className={`${fontOption.cssClass} text-xl italic`} style={{ color: theme.inkMuted }}>
              {letter.farewell || 'Con cariño,'}
            </p>
            <p className={`${fontOption.cssClass} mt-2 text-3xl font-semibold tracking-tight`}>
              {letter.sender || 'Tu remitente'}
            </p>
            {letter.signatureNote?.trim() && (
              <p className="mt-1 text-xs italic" style={{ color: theme.inkMuted }}>
                {letter.signatureNote.trim()}
              </p>
            )}

            {letter.postscript && (
              <p
                className={`mt-6 ${fontOption.cssClass} text-lg italic leading-relaxed`}
                style={{ color: theme.inkMuted }}
              >
                {letter.postscript}
              </p>
            )}

            <div
              className="no-print mt-8 pt-6 border-t flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-left"
              style={{ borderColor: theme.borderHairline }}
            >
              <span className="text-xs font-medium" style={{ color: theme.inkMuted }}>
                {selectedReaction
                  ? `Respuesta sellada: ${selectedReaction}`
                  : 'Deja una señal de lectura en el archivo'}
              </span>

              <div className="flex flex-wrap items-center gap-2">
                {RECIPIENT_REACTIONS.map((reaction) => {
                  const isSelected = selectedReaction === reaction.label;
                  return (
                    <button
                      key={reaction.id}
                      type="button"
                      onClick={() => handleSelectReaction(reaction.label)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2"
                      style={{
                        borderColor: isSelected ? theme.accentColor : theme.borderHairline,
                        backgroundColor: isSelected ? theme.accentColor : 'transparent',
                        color: isSelected ? '#FFFFFF' : theme.inkPrimary,
                      }}
                    >
                      {isSelected && <Check className="w-3.5 h-3.5" />}
                      <span>{reaction.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </footer>
        )}
      </div>
    );
  };

  return (
    <div className="relative w-full max-w-[800px] mx-auto">
      {/* Ambient Background Effect */}
      {letter.animation.ambient !== 'ninguno' && (
        <div
          aria-hidden="true"
          className="no-print pointer-events-none fixed inset-0 overflow-hidden z-10"
        >
          {ambientSeeds.map((seed) => {
            const amb = letter.animation.ambient;
            const isSparkle = amb === 'destellos';
            const isSnow = amb === 'nieve';
            const isFirefly = amb === 'luciernagas';
            const isHeart = amb === 'corazones';
            const isLeaf = amb === 'hojas';
            const isConfetti = amb === 'confeti';
            const isBubble = amb === 'burbujas';
            const isShootingStar = amb === 'estrellas_fugaces';

            if (isConfetti) {
              const palette = ['#8C1D2F', '#D4AF6A', '#235C44', '#C13584', '#1E3A6E'];
              const confettiColor = palette[seed.id % palette.length];
              return (
                <motion.span
                  key={seed.id}
                  initial={{ opacity: 0, y: '-5vh', x: `${seed.left}vw`, rotate: 0 }}
                  animate={{
                    opacity: [0, 0.9, 0.9, 0],
                    y: '105vh',
                    x: [`${seed.left}vw`, `${Math.min(96, seed.left + (seed.id % 2 === 0 ? 5 : -5))}vw`],
                    rotate: 360,
                  }}
                  transition={{
                    duration: (seed.duration * 0.85) * speedFactor,
                    delay: seed.delay,
                    repeat: Infinity,
                    ease: 'linear',
                  }}
                  style={{ backgroundColor: confettiColor }}
                  className="absolute block w-2 h-3 rounded-xs"
                />
              );
            }

            if (isBubble) {
              return (
                <motion.span
                  key={seed.id}
                  initial={{ opacity: 0, y: '105vh', x: `${seed.left}vw`, scale: 0.7 }}
                  animate={{
                    opacity: [0, 0.55, 0.45, 0],
                    y: '-12vh',
                    scale: [0.7, 1.05, 0.9],
                  }}
                  transition={{
                    duration: (seed.duration * 1.15) * speedFactor,
                    delay: seed.delay,
                    repeat: Infinity,
                    ease: 'easeInOut',
                  }}
                  style={{
                    borderColor: theme.accentColor,
                    backgroundColor: 'rgba(255,255,255,0.22)',
                  }}
                  className="absolute block w-4 h-4 rounded-full border backdrop-blur-[1px]"
                />
              );
            }

            if (isShootingStar) {
              return (
                <motion.span
                  key={seed.id}
                  initial={{ opacity: 0, x: `${seed.left - 15}vw`, y: `${(seed.id * 9) % 45}vh` }}
                  animate={{
                    opacity: [0, 0.95, 0],
                    x: `${seed.left + 28}vw`,
                    y: `${((seed.id * 9) % 45) + 22}vh`,
                  }}
                  transition={{
                    duration: 1.8 * speedFactor,
                    delay: seed.delay * 1.3,
                    repeat: Infinity,
                    repeatDelay: 2.2,
                    ease: 'easeOut',
                  }}
                  style={{
                    background: `linear-gradient(90deg, transparent, ${theme.accentColor}, #FDE68A)`,
                  }}
                  className="absolute block h-0.5 w-12 rotate-[26deg] rounded-full"
                />
              );
            }

            if (isHeart) {
              return (
                <motion.span
                  key={seed.id}
                  initial={{ opacity: 0, y: '105vh', x: `${seed.left}vw` }}
                  animate={{ opacity: [0, 0.75, 0.75, 0], y: '-10vh' }}
                  transition={{
                    duration: seed.duration * speedFactor,
                    delay: seed.delay,
                    repeat: Infinity,
                    ease: 'linear',
                  }}
                  style={{ color: theme.accentColor }}
                  className="absolute text-sm select-none"
                >
                  ♥
                </motion.span>
              );
            }

            if (isFirefly) {
              return (
                <motion.span
                  key={seed.id}
                  initial={{
                    opacity: 0.15,
                    y: `${15 + ((seed.id * 7) % 70)}vh`,
                    x: `${seed.left}vw`,
                  }}
                  animate={{
                    opacity: [0.15, 0.95, 0.2],
                    x: [`${seed.left}vw`, `${Math.min(95, seed.left + 4)}vw`, `${seed.left}vw`],
                    y: [`${15 + ((seed.id * 7) % 70)}vh`, `${10 + ((seed.id * 7) % 70)}vh`],
                  }}
                  transition={{
                    duration: 3.6 * speedFactor,
                    delay: seed.delay,
                    repeat: Infinity,
                    repeatType: 'reverse',
                    ease: 'easeInOut',
                  }}
                  style={{
                    backgroundColor: '#F5C451',
                    boxShadow: '0 0 10px 2px rgba(245,196,81,0.65)',
                  }}
                  className="absolute block w-2 h-2 rounded-full"
                />
              );
            }

            return (
              <motion.span
                key={seed.id}
                initial={{ opacity: 0, y: '-5vh', x: `${seed.left}vw` }}
                animate={{
                  opacity: [0, 0.75, 0.75, 0],
                  y: '105vh',
                  rotate: isSparkle ? 0 : 220,
                }}
                transition={{
                  duration: seed.duration * speedFactor,
                  delay: seed.delay,
                  repeat: Infinity,
                  ease: 'linear',
                }}
                style={{
                  backgroundColor: isSnow
                    ? '#FFFFFF'
                    : isSparkle
                    ? '#F3C978'
                    : isLeaf
                    ? '#C56A32'
                    : theme.accentColor,
                }}
                className={`absolute block ${
                  isSnow
                    ? 'w-2 h-2 rounded-full opacity-75'
                    : isSparkle
                    ? 'w-1.5 h-1.5 rounded-full'
                    : isLeaf
                    ? 'w-3 h-2 rounded-tr-full rounded-bl-full'
                    : 'w-2.5 h-3.5 rounded-tl-full rounded-br-full'
                }`}
              />
            );
          })}
        </div>
      )}

      {/* Floating confirmation petals */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 overflow-hidden z-40">
        <AnimatePresence>
          {petals.map((petal) => (
            <motion.span
              key={petal.id}
              initial={{ opacity: 0, y: '85vh', x: `${petal.x}vw`, scale: 0.6, rotate: 0 }}
              animate={{
                opacity: [0, 0.95, 0],
                y: '12vh',
                rotate: petal.rotate,
                scale: 1,
              }}
              exit={{ opacity: 0 }}
              transition={{ duration: 2.1, delay: petal.delay, ease: [0.16, 1, 0.3, 1] }}
              style={{ backgroundColor: theme.accentColor }}
              className="absolute block w-2.5 h-3.5 rounded-tl-full rounded-br-full"
            />
          ))}
        </AnimatePresence>
      </div>

      {/* Quiet utility toolbar above the letter */}
      <div className="no-print relative z-20 mb-4 flex flex-wrap items-center justify-between gap-2.5 px-1">
        <button
          type="button"
          onClick={() => {
            if (speechSupported) {
              window.speechSynthesis.cancel();
            }
            setIsNarrating(false);
            onResealEnvelope();
          }}
          className="inline-flex items-center gap-2 px-3 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2"
          style={{
            color: theme.inkMuted,
            backgroundColor: theme.isDark ? 'rgba(255,255,255,0.06)' : 'rgba(23,22,20,0.05)',
          }}
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Volver al sobre</span>
        </button>

        <div className="flex flex-wrap items-center gap-2">
          {letter.exclusiveSuite?.voiceNarration?.enabled && speechSupported && (
            <button
              type="button"
              onClick={handleToggleNarration}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2"
              style={{
                color: isNarrating ? '#FFFFFF' : theme.inkPrimary,
                backgroundColor: isNarrating
                  ? theme.accentColor
                  : theme.isDark
                  ? 'rgba(255,255,255,0.08)'
                  : 'rgba(23,22,20,0.06)',
              }}
            >
              {isNarrating ? <VolumeX className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
              <span>
                {isNarrating
                  ? 'Detener narración'
                  : letter.exclusiveSuite.voiceNarration.voiceLabel || 'Escuchar narración'}
              </span>
            </button>
          )}

          {pages.length > 1 && (
            <button
              type="button"
              onClick={() => setShowAllPages((prev) => !prev)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2"
              style={{
                color: showAllPages ? '#FFFFFF' : theme.inkPrimary,
                backgroundColor: showAllPages
                  ? theme.accentColor
                  : theme.isDark
                  ? 'rgba(255,255,255,0.08)'
                  : 'rgba(23,22,20,0.06)',
              }}
            >
              {showAllPages ? (
                <BookOpen className="w-3.5 h-3.5" />
              ) : (
                <Layers className="w-3.5 h-3.5" />
              )}
              <span>{showAllPages ? 'Por páginas' : 'Vista completa'}</span>
            </button>
          )}

          {letter.melody !== 'none' && letter.melody !== 'spotify' && (
            <button
              type="button"
              onClick={onToggleMelody}
              className="inline-flex items-center gap-2 px-3 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2"
              style={{
                color: isPlayingMelody ? '#FFFFFF' : theme.inkPrimary,
                backgroundColor: isPlayingMelody
                  ? theme.accentColor
                  : theme.isDark
                  ? 'rgba(255,255,255,0.08)'
                  : 'rgba(23,22,20,0.06)',
              }}
            >
              {isPlayingMelody ? (
                <Pause className="w-3.5 h-3.5" />
              ) : (
                <Play className="w-3.5 h-3.5" />
              )}
              <span>{melodyDisplayName}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 px-3 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2"
            style={{
              color: theme.inkMuted,
              backgroundColor: theme.isDark ? 'rgba(255,255,255,0.06)' : 'rgba(23,22,20,0.05)',
            }}
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Imprimir</span>
          </button>
        </div>
      </div>

      {/* Embedded Spotify / YouTube Music Player */}
      {(parsedSpotify || parsedYouTube) && (
        <div
          style={{
            backgroundColor: theme.paperBg,
            borderColor: theme.borderHairline,
            color: theme.inkPrimary,
          }}
          className="no-print relative z-20 mb-4 rounded-xl border p-3.5 shadow-sm space-y-2.5"
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 min-w-0">
              <Volume2 className="w-4 h-4 shrink-0" style={{ color: theme.accentColor }} />
              <span className="text-xs font-semibold truncate">
                {parsedSpotify
                  ? letter.customMusicName || parsedSpotify.label
                  : letter.customMusicName || parsedYouTube?.label}
              </span>
            </div>
            <a
              href={(parsedSpotify ?? parsedYouTube)!.openUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-[11px] font-medium hover:underline shrink-0"
              style={{ color: theme.accentColor }}
            >
              <span>{parsedSpotify ? 'Abrir en Spotify' : 'Abrir en YouTube'}</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>

          {parsedSpotify && (
            <iframe
              title={letter.customMusicName || 'Reproductor de Spotify'}
              src={parsedSpotify.embedUrl}
              width="100%"
              height="152"
              allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
              loading="lazy"
              className="rounded-xl border-0 w-full"
            />
          )}

          {parsedYouTube && (
            <div className="overflow-hidden rounded-xl bg-black aspect-video max-h-[220px] w-full mx-auto">
              <iframe
                title={letter.customMusicName || 'Reproductor de YouTube'}
                src={parsedYouTube.getEmbedUrl({
                  autoplay: isPlayingMelody,
                  loop: letter.musicLoop,
                })}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                loading="lazy"
                className="w-full h-full border-0"
              />
            </div>
          )}
        </div>
      )}

      {/* Interactive Multi-Page Dossier Container with Stacked Sheet Depth */}
      <div className="relative">
        {pages.length > 1 && !showAllPages && (
          <>
            <div
              aria-hidden="true"
              style={{
                backgroundColor: theme.paperBg,
                borderColor: theme.borderHairline,
                opacity: 0.72,
              }}
              className="no-print pointer-events-none absolute inset-x-3 -bottom-2.5 top-2.5 rounded-xl border rotate-[0.9deg] z-0"
            />
            <div
              aria-hidden="true"
              style={{
                backgroundColor: theme.paperBg,
                borderColor: theme.borderHairline,
                opacity: 0.9,
              }}
              className="no-print pointer-events-none absolute inset-x-1.5 -bottom-1.5 top-1.5 rounded-xl border -rotate-[0.5deg] z-10"
            />
          </>
        )}

        <motion.article
          key={`${letter.animation.entry}-${animationReplayKey}`}
          initial={entryInitial}
          animate={{ opacity: 1, y: 0, x: 0, scale: 1, rotateX: 0, filter: 'blur(0px)' }}
          transition={{
            duration:
              letter.animation.entry === 'ninguna'
                ? 0
                : (letter.animation.entry === 'cinematografica' ? 0.78 : 0.52) * speedFactor,
            ease:
              letter.animation.entry === 'latido_calido'
                ? [0.34, 1.56, 0.64, 1]
                : [0.16, 1, 0.3, 1],
          }}
          style={{
            backgroundColor: theme.paperBg,
            color: theme.inkPrimary,
            borderColor:
              letter.exclusiveSuite?.atmosphere === 'foil_oro' ||
              letter.exclusiveSuite?.atmosphere === 'gala_nocturna'
                ? '#C9A24D'
                : theme.borderHairline,
            boxShadow:
              letter.exclusiveSuite?.atmosphere === 'foil_oro'
                ? '0 28px 72px -18px rgba(184,141,64,0.34)'
                : letter.exclusiveSuite?.atmosphere === 'gala_nocturna'
                ? '0 30px 76px -16px rgba(0,0,0,0.52)'
                : undefined,
          }}
          className={`print-letter-container ${textureOption.cssClass} relative z-20 rounded-2xl border px-7 py-10 sm:px-14 sm:py-14 shadow-[0_28px_72px_-20px_rgba(0,0,0,0.22)] overflow-hidden`}
        >
          {(letter.exclusiveSuite?.atmosphere === 'foil_oro' ||
            letter.exclusiveSuite?.atmosphere === 'gala_nocturna' ||
            letter.exclusiveSuite?.atmosphere === 'aurora_editorial') && (
            <div
              aria-hidden="true"
              style={{
                background:
                  letter.exclusiveSuite?.atmosphere === 'aurora_editorial'
                    ? `linear-gradient(90deg, transparent, ${theme.accentColor}, transparent)`
                    : 'linear-gradient(90deg, transparent, #D4AF6A, #F3D998, #C59A45, transparent)',
              }}
              className="pointer-events-none absolute inset-x-0 top-0 h-1 opacity-90"
            />
          )}

          <LetterBorderOverlay
            styleId={letter.borderDecoration}
            borderColor={theme.borderHairline}
            accentColor={theme.accentColor}
          />

          {/* Placed Interactive Stickers */}
          {letter.stickers.map((stk) => {
            const sizeMeta = STICKER_SIZES.find((s) => s.id === stk.size) ?? STICKER_SIZES[1];
            const isNoteVisible = activeStickerNoteId === stk.id && Boolean(stk.note?.trim());
            return (
              <div
                key={stk.id}
                className={`absolute z-20 ${POSITION_CLASSES[stk.position]}`}
                style={{ transform: `rotate(${stk.rotation}deg)` }}
              >
                <motion.button
                  type="button"
                  animate={stickerAnim}
                  transition={
                    stickerAnim
                      ? { duration: 2.6 * speedFactor, repeat: Infinity, ease: 'easeInOut' }
                      : undefined
                  }
                  onClick={() => {
                    setActiveStickerNoteId((prev) => (prev === stk.id ? null : stk.id));
                    spawnPetals(6);
                  }}
                  aria-label={stk.note ? `Sticker: ${stk.note}` : 'Sticker decorativo'}
                  className="relative group transition-transform hover:scale-110 active:scale-95 cursor-pointer focus-visible:outline-none focus-visible:ring-2 rounded-full"
                >
                  <StickerGraphic kind={stk.kind} sizePx={sizeMeta.px} />
                </motion.button>

                {isNoteVisible && (
                  <div
                    style={{
                      backgroundColor: theme.isDark ? '#1F242D' : '#171614',
                      color: '#FFFFFF',
                      transform: `rotate(${-stk.rotation}deg)`,
                    }}
                    className="no-print absolute left-1/2 -translate-x-1/2 mt-1.5 whitespace-nowrap rounded-lg px-2.5 py-1 text-[11px] font-medium shadow-lg z-30"
                  >
                    {stk.note}
                  </div>
                )}
              </div>
            );
          })}

          <div className="relative z-10 mx-auto max-w-[58ch]">
            {/* Letterhead Metadata */}
            <header
              className="flex flex-wrap items-end justify-between gap-3 pb-4 border-b"
              style={{ borderColor: theme.borderHairline }}
            >
              <div>
                {letter.exclusiveSuite?.editionLabel && (
                  <span
                    className="block text-[9.5px] font-semibold uppercase tracking-[0.22em] mb-0.5"
                    style={{
                      color:
                        letter.exclusiveSuite.atmosphere === 'foil_oro' ||
                        letter.exclusiveSuite.atmosphere === 'gala_nocturna'
                          ? '#B88D40'
                          : theme.accentColor,
                    }}
                  >
                    ★ {letter.exclusiveSuite.editionLabel}
                  </span>
                )}
                <span
                  className="block text-[10px] font-semibold uppercase tracking-[0.22em]"
                  style={{ color: theme.accentColor }}
                >
                  {letter.bookletTitle?.trim() || 'Archivo epistolar'}
                </span>
                <div
                  className="mt-1 flex items-center gap-2 text-xs tracking-wider uppercase"
                  style={{ color: theme.inkMuted }}
                >
                  <span>{letter.city || 'Sin ciudad'}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-tabular">{letter.dateLabel || 'Hoy'}</span>
                </div>
              </div>

              {letter.melody !== 'none' && (
                <button
                  type="button"
                  onClick={onToggleMelody}
                  className="no-print inline-flex items-center gap-1.5 text-xs font-medium transition-opacity hover:opacity-80 cursor-pointer"
                  style={{ color: theme.accentColor }}
                >
                  <Volume2 className="w-3.5 h-3.5" />
                  <span>
                    {isPlayingMelody ? 'Sonando: ' : 'Escuchar: '}
                    {melodyDisplayName}
                  </span>
                </button>
              )}
            </header>

            {/* Interactive Folio Chapter Tabs */}
            {pages.length > 1 && !showAllPages && (
              <nav
                aria-label="Índice de páginas del archivo"
                className="no-print mt-4 pb-3 border-b flex items-center justify-between gap-3"
                style={{ borderColor: theme.borderHairline }}
              >
                <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
                  {pages.map((p, idx) => {
                    const active = idx === currentPage;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => goToPage(idx)}
                        style={{
                          color: active ? theme.accentColor : theme.inkMuted,
                          borderColor: active ? theme.accentColor : 'transparent',
                        }}
                        className="px-2.5 py-1.5 text-xs font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer hover:opacity-85"
                      >
                        <span className="font-mono-tabular mr-1">
                          {String(idx + 1).padStart(2, '0')}.
                        </span>
                        <span>{p.title}</span>
                      </button>
                    );
                  })}
                </div>

                <span
                  className="font-mono-tabular text-[11px] shrink-0 hidden sm:inline"
                  style={{ color: theme.inkMuted }}
                >
                  Hoja {String(currentPage + 1).padStart(2, '0')} /{' '}
                  {String(pages.length).padStart(2, '0')}
                </span>
              </nav>
            )}

            {/* Page Body */}
            <div className="mt-7">
              {showAllPages ? (
                <div className="space-y-12">
                  {pages.map((page, idx) => (
                    <section key={page.id}>
                      {renderPageContent(page, idx, idx === pages.length - 1)}
                    </section>
                  ))}
                </div>
              ) : (
                <AnimatePresence mode="wait" initial={false}>
                  <motion.div
                    key={`${pages[currentPage]?.id ?? currentPage}-${currentPage}`}
                    initial={pageAnimVariants.initial}
                    animate={pageAnimVariants.animate}
                    exit={pageAnimVariants.exit}
                    transition={{ duration: 0.26 * speedFactor, ease: [0.16, 1, 0.3, 1] }}
                  >
                    {pages[currentPage] &&
                      renderPageContent(
                        pages[currentPage],
                        currentPage,
                        currentPage === pages.length - 1
                      )}
                  </motion.div>
                </AnimatePresence>
              )}
            </div>

            {/* Bottom Page Turn Bar */}
            {pages.length > 1 && !showAllPages && (
              <div
                className="no-print mt-10 pt-5 border-t flex items-center justify-between gap-3"
                style={{ borderColor: theme.borderHairline }}
              >
                <button
                  type="button"
                  disabled={currentPage <= 0}
                  onClick={() => goToPage(currentPage - 1)}
                  style={{
                    borderColor: theme.borderHairline,
                    color: theme.inkPrimary,
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium disabled:opacity-35 cursor-pointer disabled:cursor-default transition-opacity"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span>Anterior</span>
                </button>

                <div className="flex items-center gap-2">
                  <div className="flex items-center gap-1.5">
                    {pages.map((p, idx) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => goToPage(idx)}
                        aria-label={`Ir a página ${idx + 1}: ${p.title}`}
                        style={{
                          backgroundColor:
                            idx === currentPage ? theme.accentColor : theme.borderHairline,
                        }}
                        className={`h-2 rounded-full transition-all cursor-pointer ${
                          idx === currentPage ? 'w-5' : 'w-2'
                        }`}
                      />
                    ))}
                  </div>
                  <span
                    className="font-mono-tabular text-[11px] hidden sm:inline"
                    style={{ color: theme.inkMuted }}
                  >
                    Página {currentPage + 1} de {pages.length}
                  </span>
                </div>

                <button
                  type="button"
                  disabled={currentPage >= pages.length - 1}
                  onClick={() => goToPage(currentPage + 1)}
                  style={{
                    backgroundColor:
                      currentPage < pages.length - 1 ? theme.accentColor : 'transparent',
                    borderColor:
                      currentPage < pages.length - 1
                        ? theme.accentColor
                        : theme.borderHairline,
                    color: currentPage < pages.length - 1 ? '#FFFFFF' : theme.inkMuted,
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium disabled:opacity-35 cursor-pointer disabled:cursor-default transition-opacity"
                >
                  <span>Siguiente</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>
        </motion.article>
      </div>

      {/* Fullscreen Lightbox for Keepsake Image */}
      <AnimatePresence>
        {lightboxOpen && activeKeepsakeImage && !imageError && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setLightboxOpen(false)}
            className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 sm:p-8 backdrop-blur-xs"
            role="dialog"
            aria-modal="true"
            aria-label={activeKeepsakeTitle}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="relative max-w-3xl w-full rounded-xl bg-[#161514] p-4 sm:p-6 text-[#F5F2EC]"
            >
              <div className="mb-3 flex items-center justify-between gap-4">
                <div>
                  <h3 className="font-editorial text-xl font-medium">{activeKeepsakeTitle}</h3>
                  {letter.keepsakeCaption && (
                    <p className="text-xs text-[#A9A39A] mt-0.5">{letter.keepsakeCaption}</p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setLightboxOpen(false)}
                  aria-label="Cerrar imagen ampliada"
                  className="rounded-lg p-2 text-[#D5CFC6] hover:bg-white/10 hover:text-white cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="relative overflow-hidden rounded-lg bg-black flex items-center justify-center">
                <img
                  src={activeKeepsakeImage}
                  alt={letter.keepsakeCaption || activeKeepsakeTitle}
                  referrerPolicy="no-referrer"
                  style={{
                    filter: photoFilterCss,
                    transform: `rotate(${letter.photoEdits.rotation}deg) scale(${
                      (letter.photoEdits.zoom || 100) / 100
                    }) scaleX(${letter.photoEdits.flipHorizontal ? -1 : 1}) scaleY(${
                      letter.photoEdits.flipVertical ? -1 : 1
                    })`,
                  }}
                  className="w-full max-h-[72vh] object-contain"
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
                  <div className={`pointer-events-none absolute inset-x-6 text-center ${photoOverlayPosClass}`}>
                    <span
                      style={{ color: letter.photoEdits.overlayColor || '#FFFFFF' }}
                      className="font-editorial italic text-lg sm:text-2xl font-semibold drop-shadow-[0_2px_6px_rgba(0,0,0,0.85)]"
                    >
                      {letter.photoEdits.overlayText}
                    </span>
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
