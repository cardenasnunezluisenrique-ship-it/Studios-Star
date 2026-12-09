import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { KeyRound, Lock, Sparkles } from 'lucide-react';
import { FONT_OPTIONS, PAPER_THEMES } from '../data/presets';
import { LetterData } from '../types/letter';
import { playPaperSlideSound, playWaxCrackSound } from '../utils/audio';
import { LetterSheet } from './LetterSheet';
import { WaxSeal } from './WaxSeal';

import { resolveLetterPages } from '../utils/share';

interface EnvelopeStageProps {
  letter: LetterData;
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  isPlayingMelody: boolean;
  onToggleMelody: () => void;
  onStartMelodyIfConfigured: () => void;
  videoObjectUrl: string | null;
  animationReplayKey?: number;
  compactContainer?: boolean;
  onSealBrokenForTracking?: () => void;
  onRemoteReactionSelected?: (reactionLabel: string) => void;
  initialReaction?: string | null;
  activePageIndex?: number;
  onPageChange?: (idx: number) => void;
}

export const EnvelopeStage: React.FC<EnvelopeStageProps> = ({
  letter,
  isOpen,
  onOpenChange,
  isPlayingMelody,
  onToggleMelody,
  onStartMelodyIfConfigured,
  videoObjectUrl,
  animationReplayKey = 0,
  compactContainer = false,
  onSealBrokenForTracking,
  onRemoteReactionSelected,
  initialReaction = null,
  activePageIndex,
  onPageChange,
}) => {
  const theme = PAPER_THEMES[letter.paperTheme];
  const fontOption = FONT_OPTIONS.find((f) => f.id === letter.fontFamily) ?? FONT_OPTIONS[0];
  const [openingStep, setOpeningStep] = useState<'sealed' | 'cracking' | 'flap-open' | 'letter'>(
    isOpen ? 'letter' : 'sealed'
  );
  const [passcodePromptOpen, setPasscodePromptOpen] = useState(false);
  const [passcodeInput, setPasscodeInput] = useState('');
  const [passcodeError, setPasscodeError] = useState(false);
  const [passcodeUnlocked, setPasscodeUnlocked] = useState(false);

  const prevIsOpenRef = useRef<boolean>(isOpen);
  const timersRef = useRef<number[]>([]);

  const passcodeConfig = letter.exclusiveSuite?.passcode;
  const hasPasscodeLock = Boolean(
    passcodeConfig?.enabled && passcodeConfig.code && passcodeConfig.code.trim().length > 0
  );
  const atmosphere = letter.exclusiveSuite?.atmosphere ?? 'estandar';

  const clearPendingTimers = () => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  };

  useEffect(() => {
    return () => clearPendingTimers();
  }, []);

  useEffect(() => {
    setPasscodeUnlocked(false);
    setPasscodePromptOpen(false);
    setPasscodeInput('');
    setPasscodeError(false);
  }, [passcodeConfig?.enabled, passcodeConfig?.code]);

  useEffect(() => {
    if (prevIsOpenRef.current === isOpen) return;
    prevIsOpenRef.current = isOpen;
    clearPendingTimers();
    setOpeningStep(isOpen ? 'letter' : 'sealed');
  }, [isOpen]);

  const executeSealBreakAnimation = () => {
    if (openingStep !== 'sealed') return;
    clearPendingTimers();
    const sfxVol = (letter.soundSettings?.sfxVolume ?? 75) / 100;
    const sfxOn = letter.soundSettings?.sfxEnabled ?? true;
    playWaxCrackSound(sfxVol, sfxOn);
    setOpeningStep('cracking');
    onSealBrokenForTracking?.();

    const t1 = window.setTimeout(() => {
      setOpeningStep('flap-open');
      playPaperSlideSound(sfxVol, sfxOn);
    }, 260);

    const t2 = window.setTimeout(() => {
      setOpeningStep('letter');
      onOpenChange(true);
      onStartMelodyIfConfigured();
    }, 820);

    timersRef.current = [t1, t2];
  };

  const handleBreakSeal = () => {
    if (openingStep !== 'sealed') return;
    if (hasPasscodeLock && !passcodeUnlocked) {
      setPasscodePromptOpen(true);
      setPasscodeError(false);
      return;
    }
    executeSealBreakAnimation();
  };

  const handleVerifyPasscode = (e: React.FormEvent) => {
    e.preventDefault();
    const expected = (passcodeConfig?.code ?? '').trim().toLowerCase();
    const attempt = passcodeInput.trim().toLowerCase();
    if (!expected || attempt === expected) {
      setPasscodeUnlocked(true);
      setPasscodePromptOpen(false);
      setPasscodeError(false);
      executeSealBreakAnimation();
    } else {
      setPasscodeError(true);
    }
  };

  const handleReseal = () => {
    clearPendingTimers();
    setOpeningStep('sealed');
    setPasscodeUnlocked(false);
    setPasscodeInput('');
    setPasscodeError(false);
    onOpenChange(false);
  };

  const pageCount = resolveLetterPages(
    letter,
    Boolean(videoObjectUrl && letter.videoEdits.hasVideo)
  ).length;
  const extraCount =
    letter.secretNotes.length +
    letter.interactiveButtons.length +
    letter.stickers.length +
    (letter.exclusiveSuite?.timeline?.events.length ? 1 : 0) +
    (letter.exclusiveSuite?.rsvpCard?.enabled ? 1 : 0);

  const envelopeBorderAccent =
    atmosphere === 'foil_oro'
      ? '#C9A24D'
      : atmosphere === 'gala_nocturna'
      ? '#D4AF6A'
      : atmosphere === 'aurora_editorial'
      ? theme.accentColor
      : theme.borderHairline;

  return (
    <div
      style={{ backgroundColor: theme.deskBg }}
      className={`${
        compactContainer ? 'min-h-[460px] py-8 px-5' : 'min-h-[calc(100vh-61px)] px-4 py-8 sm:px-8 sm:py-12'
      } w-full transition-colors duration-300 flex flex-col items-center justify-center`}
    >
      <AnimatePresence mode="wait">
        {openingStep !== 'letter' ? (
          <motion.div
            key="envelope-view"
            initial={{ opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, y: -16 }}
            transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
            className="w-full max-w-[580px] flex flex-col items-center"
          >
            {letter.exclusiveSuite?.editionLabel && (
              <div
                className="mb-3 inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.22em]"
                style={{
                  color:
                    atmosphere === 'foil_oro' || atmosphere === 'gala_nocturna'
                      ? '#C9A24D'
                      : theme.accentColor,
                }}
              >
                <Sparkles className="w-3 h-3" />
                <span>{letter.exclusiveSuite.editionLabel}</span>
              </div>
            )}

            <div className="envelope-perspective relative w-full aspect-[1.48/1] select-none">
              <div
                style={{
                  backgroundColor: theme.envelopeInnerBg,
                  backgroundImage: `repeating-linear-gradient(45deg, transparent 0 10px, ${theme.borderHairline} 10px 11px), repeating-linear-gradient(-45deg, transparent 0 10px, ${theme.borderHairline} 10px 11px)`,
                  borderColor: envelopeBorderAccent,
                  boxShadow:
                    atmosphere === 'foil_oro'
                      ? '0 32px 68px -22px rgba(180,136,52,0.42)'
                      : atmosphere === 'gala_nocturna'
                      ? '0 34px 72px -18px rgba(0,0,0,0.55)'
                      : '0 32px 68px -22px rgba(0,0,0,0.34)',
                }}
                className="relative h-full w-full rounded-2xl border overflow-hidden"
              >
                <motion.div
                  initial={false}
                  animate={{
                    y: openingStep === 'flap-open' ? '-34%' : '8%',
                  }}
                  transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
                  style={{
                    backgroundColor: theme.paperBg,
                    borderColor: theme.borderHairline,
                  }}
                  className="absolute inset-x-6 top-6 bottom-4 rounded-t-lg border p-5 shadow-sm"
                >
                  <p className={`${fontOption.cssClass} text-lg font-medium`} style={{ color: theme.inkPrimary }}>
                    {letter.salutation || `Para ${letter.recipient},`}
                  </p>
                  <p className={`${fontOption.cssClass} mt-2 text-sm line-clamp-2 opacity-60`} style={{ color: theme.inkMuted }}>
                    {letter.body}
                  </p>
                </motion.div>

                <div className="pointer-events-none absolute inset-0 z-10">
                  <svg viewBox="0 0 100 68" preserveAspectRatio="none" className="h-full w-full">
                    <polygon points="0,0 50,36 0,68" fill={theme.envelopeBg} />
                    <polygon points="100,0 50,36 100,68" fill={theme.envelopeBg} />
                    <polygon points="0,68 50,33 100,68" fill={theme.envelopeFlapBg} />
                    <polyline
                      points="0,0 50,36 100,0"
                      fill="none"
                      stroke={envelopeBorderAccent}
                      strokeWidth="0.45"
                    />
                    <polyline
                      points="0,68 50,33 100,68"
                      fill="none"
                      stroke={envelopeBorderAccent}
                      strokeWidth="0.45"
                    />
                  </svg>
                </div>

                <motion.div
                  initial={false}
                  animate={{
                    rotateX: openingStep === 'flap-open' ? 175 : 0,
                  }}
                  transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
                  style={{
                    transformOrigin: 'top center',
                    zIndex: openingStep === 'flap-open' ? 5 : 20,
                  }}
                  className="preserve-3d absolute inset-x-0 top-0 h-[56%]"
                >
                  <svg viewBox="0 0 100 38" preserveAspectRatio="none" className="h-full w-full drop-shadow-[0_6px_10px_rgba(0,0,0,0.08)]">
                    <polygon
                      points="0,0 100,0 50,37"
                      fill={theme.envelopeFlapBg}
                      stroke={envelopeBorderAccent}
                      strokeWidth="0.45"
                    />
                    <polyline
                      points="4,1.2 96,1.2 50,34.5 4,1.2"
                      fill="none"
                      stroke={envelopeBorderAccent}
                      strokeWidth="0.25"
                      opacity="0.7"
                    />
                  </svg>
                </motion.div>

                <div className="pointer-events-none absolute right-5 top-5 z-25 flex items-center gap-3">
                  <div className="hidden sm:block text-right">
                    <p
                      className="text-[10px] uppercase tracking-[0.18em] font-medium"
                      style={{ color: theme.inkMuted }}
                    >
                      {letter.city || 'Correo Privado'}
                    </p>
                    <p className="font-mono-tabular text-[10px]" style={{ color: theme.inkMuted }}>
                      {letter.dateLabel}
                    </p>
                  </div>
                  <div
                    style={{
                      borderColor: envelopeBorderAccent,
                      backgroundColor: theme.paperBg,
                    }}
                    className="flex h-13 w-11 items-center justify-center rounded-sm border border-dashed p-1 shadow-xs"
                  >
                    <div
                      style={{ borderColor: theme.borderHairline }}
                      className="flex h-full w-full flex-col items-center justify-center border px-0.5"
                    >
                      <span className="font-editorial text-xs font-semibold leading-none" style={{ color: theme.accentColor }}>
                        ★
                      </span>
                      <span className="font-mono-tabular mt-0.5 text-[7.5px] uppercase tracking-wider truncate max-w-[32px]" style={{ color: theme.inkMuted }}>
                        {letter.stampText?.trim() || 'POST'}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="pointer-events-none absolute bottom-5 left-6 z-25 max-w-[58%]">
                  <span
                    className="block text-[9.5px] font-semibold uppercase tracking-[0.2em]"
                    style={{ color: theme.accentColor }}
                  >
                    Destinatario
                  </span>
                  <p
                    className={`${fontOption.cssClass} text-xl sm:text-2xl font-semibold leading-tight truncate`}
                    style={{ color: theme.inkPrimary }}
                  >
                    {letter.recipient || 'Destinatario'}
                  </p>
                  <span className="mt-0.5 block text-xs opacity-85" style={{ color: theme.inkMuted }}>
                    De {letter.sender || 'Remitente'}
                  </span>
                </div>

                <motion.div
                  animate={
                    letter.animation.sealPulse && openingStep === 'sealed'
                      ? { scale: [1, 1.05, 1] }
                      : { scale: 1 }
                  }
                  transition={
                    letter.animation.sealPulse && openingStep === 'sealed'
                      ? { duration: 2.2, repeat: Infinity, ease: 'easeInOut' }
                      : undefined
                  }
                  className="absolute left-1/2 top-[53%] -translate-x-1/2 -translate-y-1/2 z-30"
                >
                  <WaxSeal
                    colorId={letter.sealColor}
                    emblemId={letter.sealEmblem}
                    senderName={letter.sender}
                    size={84}
                    cracked={openingStep === 'cracking' || openingStep === 'flap-open'}
                    interactive={openingStep === 'sealed'}
                    onClick={handleBreakSeal}
                    ariaLabel="Romper sello de lacre y abrir la carta"
                  />
                </motion.div>
              </div>
            </div>

            <div className="mt-7 w-full max-w-sm flex flex-col items-center gap-3 text-center">
              {hasPasscodeLock && !passcodeUnlocked && passcodePromptOpen ? (
                <motion.form
                  initial={{ opacity: 0, y: 8 }}
                  animate={
                    passcodeError
                      ? { opacity: 1, y: 0, x: [-6, 6, -4, 4, 0] }
                      : { opacity: 1, y: 0, x: 0 }
                  }
                  transition={{ duration: 0.25 }}
                  onSubmit={handleVerifyPasscode}
                  style={{
                    backgroundColor: theme.paperBg,
                    borderColor: passcodeError ? '#B91C1C' : envelopeBorderAccent,
                    color: theme.inkPrimary,
                  }}
                  className="w-full rounded-xl border p-4 shadow-md space-y-2.5 text-left"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold">
                      <KeyRound className="w-3.5 h-3.5" style={{ color: theme.accentColor }} />
                      <span>Sobre protegido con clave</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => setPasscodePromptOpen(false)}
                      className="text-[11px] hover:underline cursor-pointer"
                      style={{ color: theme.inkMuted }}
                    >
                      Cancelar
                    </button>
                  </div>

                  {passcodeConfig?.hint && (
                    <p className="text-[11px] italic" style={{ color: theme.inkMuted }}>
                      {passcodeConfig.hint}
                    </p>
                  )}

                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={passcodeInput}
                      onChange={(e) => {
                        setPasscodeInput(e.target.value);
                        setPasscodeError(false);
                      }}
                      placeholder="Escribe la palabra clave..."
                      aria-label="Clave secreta del sobre"
                      autoFocus
                      style={{
                        borderColor: passcodeError ? '#B91C1C' : theme.borderHairline,
                        color: theme.inkPrimary,
                        backgroundColor: 'transparent',
                      }}
                      className="flex-1 rounded-lg border px-3 py-1.5 text-xs focus:outline-none"
                    />
                    <button
                      type="submit"
                      style={{ backgroundColor: theme.accentColor }}
                      className="px-3.5 py-1.5 rounded-lg text-xs font-semibold text-white cursor-pointer hover:opacity-90 shrink-0"
                    >
                      Abrir
                    </button>
                  </div>

                  {passcodeError && (
                    <p className="text-[11px] font-medium text-red-600">
                      La clave no coincide. Revisa la pista e inténtalo de nuevo.
                    </p>
                  )}
                </motion.form>
              ) : (
                <button
                  type="button"
                  onClick={handleBreakSeal}
                  disabled={openingStep !== 'sealed'}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium rounded-xl transition-transform active:scale-95 cursor-pointer focus-visible:outline-none focus-visible:ring-2 shadow-xs"
                  style={{
                    backgroundColor: theme.paperBg,
                    color: theme.inkPrimary,
                    border: `1px solid ${envelopeBorderAccent}`,
                  }}
                >
                  {hasPasscodeLock && !passcodeUnlocked && (
                    <Lock className="w-3.5 h-3.5" style={{ color: theme.accentColor }} />
                  )}
                  <span>
                    {hasPasscodeLock && !passcodeUnlocked
                      ? 'Ingresar clave para romper el sello'
                      : 'Toca el sello para abrir el archivo'}
                  </span>
                </button>
              )}

              <p className="text-xs" style={{ color: theme.inkMuted }}>
                {pageCount > 1 ? `${pageCount} páginas interactivas` : 'Archivo epistolar'}
                {extraCount > 0 ? ` · ${extraCount} detalles` : ''}
                {letter.exclusiveSuite?.voiceNarration?.enabled ? ' · Con voz narrada' : ''}
                {letter.melody === 'spotify'
                  ? ' · Spotify'
                  : letter.melody === 'youtube'
                  ? ' · YouTube'
                  : letter.melody !== 'none'
                  ? ' · Con música'
                  : ''}
              </p>
            </div>
          </motion.div>
        ) : (
          <motion.div
            key="letter-view"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="w-full"
          >
            <LetterSheet
              letter={letter}
              isPlayingMelody={isPlayingMelody}
              onToggleMelody={onToggleMelody}
              onResealEnvelope={handleReseal}
              videoObjectUrl={videoObjectUrl}
              animationReplayKey={animationReplayKey}
              onRemoteReactionSelected={onRemoteReactionSelected}
              initialReaction={initialReaction}
              activePageIndex={activePageIndex}
              onPageChange={onPageChange}
            />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
