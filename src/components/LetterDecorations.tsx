import React from 'react';
import { BorderDecorationId, DividerDecorationId } from '../types/letter';

interface LetterBorderOverlayProps {
  styleId: BorderDecorationId;
  borderColor: string;
  accentColor: string;
}

export const LetterBorderOverlay: React.FC<LetterBorderOverlayProps> = ({
  styleId,
  borderColor,
  accentColor,
}) => {
  if (styleId === 'minimal') return null;

  if (styleId === 'clasico') {
    return (
      <>
        <div
          aria-hidden="true"
          style={{ borderColor }}
          className="pointer-events-none absolute inset-3.5 rounded-lg border opacity-75"
        />
        <div
          aria-hidden="true"
          style={{ borderColor }}
          className="pointer-events-none absolute inset-5 rounded-md border opacity-40"
        />
      </>
    );
  }

  if (styleId === 'postal') {
    return (
      <div
        aria-hidden="true"
        style={{
          backgroundImage: `repeating-linear-gradient(135deg, ${accentColor} 0 12px, transparent 12px 20px, ${borderColor} 20px 32px, transparent 32px 40px)`,
          opacity: 0.48,
        }}
        className="pointer-events-none absolute inset-0 rounded-xl p-[6px] [mask:linear-gradient(#fff_0_0)_content-box,linear-gradient(#fff_0_0)] [mask-composite:exclude]"
      />
    );
  }

  if (styleId === 'paspartu') {
    return (
      <div aria-hidden="true" className="pointer-events-none absolute inset-3 overflow-hidden rounded-lg">
        <div style={{ borderColor }} className="absolute inset-0 rounded-lg border opacity-75" />
        <div style={{ borderColor }} className="absolute inset-2.5 rounded-md border opacity-45" />
        <span style={{ backgroundColor: accentColor }} className="absolute top-2.5 left-2.5 h-2 w-[1.5px] opacity-75" />
        <span style={{ backgroundColor: accentColor }} className="absolute top-2.5 left-2.5 h-[1.5px] w-2 opacity-75" />
        <span style={{ backgroundColor: accentColor }} className="absolute top-2.5 right-2.5 h-2 w-[1.5px] opacity-75" />
        <span style={{ backgroundColor: accentColor }} className="absolute top-2.5 right-2.5 h-[1.5px] w-2 opacity-75" />
        <span style={{ backgroundColor: accentColor }} className="absolute bottom-2.5 left-2.5 h-2 w-[1.5px] opacity-75" />
        <span style={{ backgroundColor: accentColor }} className="absolute bottom-2.5 left-2.5 h-[1.5px] w-2 opacity-75" />
        <span style={{ backgroundColor: accentColor }} className="absolute bottom-2.5 right-2.5 h-2 w-[1.5px] opacity-75" />
        <span style={{ backgroundColor: accentColor }} className="absolute bottom-2.5 right-2.5 h-[1.5px] w-2 opacity-75" />
      </div>
    );
  }

  if (styleId === 'medallon_real') {
    return (
      <div aria-hidden="true" className="pointer-events-none absolute inset-3.5 overflow-hidden rounded-lg">
        <div style={{ borderColor }} className="absolute inset-0 rounded-lg border opacity-65" />
        <div style={{ borderColor }} className="absolute inset-1.5 rounded-md border opacity-30" />
        <svg
          viewBox="0 0 120 24"
          className="absolute top-0.5 left-1/2 -translate-x-1/2 w-24 h-5 opacity-85"
          fill="none"
          stroke={accentColor}
          strokeWidth="1.25"
        >
          <path d="M10 12 H44 M76 12 H110" opacity="0.55" />
          <path d="M60 3 L66 12 L60 21 L54 12 Z" fill={accentColor} fillOpacity="0.16" />
          <circle cx="48" cy="12" r="2" fill={accentColor} stroke="none" />
          <circle cx="72" cy="12" r="2" fill={accentColor} stroke="none" />
        </svg>
        <svg
          viewBox="0 0 120 24"
          className="absolute bottom-0.5 left-1/2 -translate-x-1/2 w-24 h-5 opacity-85"
          fill="none"
          stroke={accentColor}
          strokeWidth="1.25"
        >
          <path d="M10 12 H44 M76 12 H110" opacity="0.55" />
          <path d="M60 3 L66 12 L60 21 L54 12 Z" fill={accentColor} fillOpacity="0.16" />
          <circle cx="48" cy="12" r="2" fill={accentColor} stroke="none" />
          <circle cx="72" cy="12" r="2" fill={accentColor} stroke="none" />
        </svg>
      </div>
    );
  }

  const CornerSvg = ({ className }: { className: string }) => {
    if (styleId === 'botanico') {
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none" stroke={accentColor} strokeWidth="1.35">
          <path d="M6 52 C12 32 28 16 54 8" strokeLinecap="round" />
          <path d="M22 30 C16 24 17 17 24 16 C27 21 26 26 22 30 Z" fill={accentColor} fillOpacity="0.12" />
          <path d="M36 18 C34 11 40 7 45 10 C45 15 41 18 36 18 Z" fill={accentColor} fillOpacity="0.12" />
          <path d="M16 42 C10 38 9 31 15 29 C19 33 19 38 16 42 Z" fill={accentColor} fillOpacity="0.12" />
          <circle cx="56" cy="7" r="1.8" fill={accentColor} stroke="none" />
        </svg>
      );
    }

    if (styleId === 'celeste') {
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none" stroke={accentColor} strokeWidth="1.2">
          <path d="M10 10 L36 10 M10 10 L10 36" opacity="0.45" />
          <path d="M22 14 L23.5 19.5 L29 21 L23.5 22.5 L22 28 L20.5 22.5 L15 21 L20.5 19.5 Z" fill={accentColor} fillOpacity="0.22" />
          <circle cx="42" cy="14" r="1.5" fill={accentColor} stroke="none" />
          <circle cx="14" cy="42" r="1.5" fill={accentColor} stroke="none" />
          <circle cx="34" cy="28" r="1" fill={accentColor} stroke="none" opacity="0.7" />
        </svg>
      );
    }

    if (styleId === 'doble_oro') {
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none" stroke={accentColor} strokeWidth="1.35">
          <path d="M8 8 H38 M8 8 V38" />
          <path d="M14 14 H30 M14 14 V30" opacity="0.65" />
          <path d="M14 8 L20 14 L14 20 L8 14 Z" fill={accentColor} fillOpacity="0.22" />
        </svg>
      );
    }

    if (styleId === 'art_deco') {
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none" stroke={accentColor} strokeWidth="1.35">
          <path d="M6 46 V12 H12 V6 H46" />
          <path d="M14 38 V18 H18 V14 H38" opacity="0.7" />
          <path d="M10 10 L26 26" opacity="0.55" />
          <rect x="6" y="6" width="8" height="8" fill={accentColor} fillOpacity="0.22" />
          <circle cx="52" cy="6" r="1.5" fill={accentColor} stroke="none" />
          <circle cx="6" cy="52" r="1.5" fill={accentColor} stroke="none" />
        </svg>
      );
    }

    if (styleId === 'japon_zen') {
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none" stroke={accentColor} strokeWidth="1.5">
          <path d="M10 34 V10 H34" strokeLinecap="square" />
          <path d="M16 24 V16 H24" opacity="0.55" strokeLinecap="square" />
          <rect x="38" y="8" width="4" height="4" fill={accentColor} fillOpacity="0.5" stroke="none" />
        </svg>
      );
    }

    if (styleId === 'corazones') {
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none" stroke={accentColor} strokeWidth="1.25">
          <path d="M10 34 C10 18 18 10 34 10" opacity="0.55" />
          <path
            d="M17 24 C17 24 11 19.5 11 15.8 C11 13.7 12.6 12.2 14.5 12.2 C15.7 12.2 16.5 12.9 17 13.8 C17.5 12.9 18.3 12.2 19.5 12.2 C21.4 12.2 23 13.7 23 15.8 C23 19.5 17 24 17 24 Z"
            fill={accentColor}
            fillOpacity="0.18"
          />
        </svg>
      );
    }

    // filigrana
    return (
      <svg viewBox="0 0 64 64" className={className} fill="none" stroke={accentColor} strokeWidth="1.3">
        <path d="M8 44 C8 20 20 8 44 8" />
        <path d="M14 34 C14 21 21 14 34 14" opacity="0.6" />
        <path d="M8 8 C15 8 18 13 14 18 C10 18 8 14 8 8 Z" fill={accentColor} fillOpacity="0.16" />
        <circle cx="48" cy="8" r="1.6" fill={accentColor} stroke="none" />
        <circle cx="8" cy="48" r="1.6" fill={accentColor} stroke="none" />
      </svg>
    );
  };

  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-3.5 overflow-hidden rounded-lg">
      <div style={{ borderColor }} className="absolute inset-0 rounded-lg border opacity-45" />
      <CornerSvg className="absolute top-1.5 left-1.5 w-11 h-11 sm:w-14 sm:h-14 opacity-80" />
      <CornerSvg className="absolute top-1.5 right-1.5 w-11 h-11 sm:w-14 sm:h-14 opacity-80 -scale-x-100" />
      <CornerSvg className="absolute bottom-1.5 left-1.5 w-11 h-11 sm:w-14 sm:h-14 opacity-80 -scale-y-100" />
      <CornerSvg className="absolute bottom-1.5 right-1.5 w-11 h-11 sm:w-14 sm:h-14 opacity-80 -scale-x-100 -scale-y-100" />
    </div>
  );
};

interface OrnamentalDividerProps {
  styleId: DividerDecorationId;
  lineColor: string;
  accentColor: string;
}

export const OrnamentalDivider: React.FC<OrnamentalDividerProps> = ({
  styleId,
  lineColor,
  accentColor,
}) => {
  return (
    <div aria-hidden="true" className="my-7 flex items-center justify-center gap-3">
      <span className="h-[1px] flex-1" style={{ backgroundColor: lineColor }} />
      {styleId === 'linea' && (
        <span
          className="h-2 w-2 rotate-45 border"
          style={{ borderColor: accentColor, backgroundColor: 'transparent' }}
        />
      )}
      {styleId === 'flores' && (
        <svg viewBox="0 0 28 20" className="w-7 h-5" fill="none" stroke={accentColor} strokeWidth="1.4">
          <path d="M14 3 C16 7 16 13 14 17 C12 13 12 7 14 3 Z" fill={accentColor} fillOpacity="0.16" />
          <path d="M5 12 C9 9 11 11 14 14 C17 11 19 9 23 12" strokeLinecap="round" />
        </svg>
      )}
      {styleId === 'corazon' && (
        <svg viewBox="0 0 24 20" className="w-5 h-4" fill={accentColor} fillOpacity="0.2" stroke={accentColor} strokeWidth="1.4">
          <path d="M12 17 C12 17 4 11.5 4 6.8 C4 4.2 6 2.5 8.4 2.5 C10 2.5 11.3 3.4 12 4.6 C12.7 3.4 14 2.5 15.6 2.5 C18 2.5 20 4.2 20 6.8 C20 11.5 12 17 12 17 Z" />
        </svg>
      )}
      {styleId === 'estrellas' && (
        <svg viewBox="0 0 42 16" className="w-10 h-4" fill={accentColor}>
          <path d="M21 1 L22.4 6.6 L28 8 L22.4 9.4 L21 15 L19.6 9.4 L14 8 L19.6 6.6 Z" />
          <circle cx="7" cy="8" r="1.4" opacity="0.7" />
          <circle cx="35" cy="8" r="1.4" opacity="0.7" />
        </svg>
      )}
      {styleId === 'pluma' && (
        <svg viewBox="0 0 24 20" className="w-5 h-5" fill="none" stroke={accentColor} strokeWidth="1.4" strokeLinecap="round">
          <path d="M5 17 L19 3" />
          <path d="M9 13 C8 8 12 4 19 3 C18 9 14 13 9 13 Z" fill={accentColor} fillOpacity="0.15" />
        </svg>
      )}
      {styleId === 'infinito' && (
        <svg viewBox="0 0 36 16" className="w-9 h-4" fill="none" stroke={accentColor} strokeWidth="1.4">
          <path d="M18 8 C15 3 8 3 8 8 C8 13 15 13 18 8 C21 3 28 3 28 8 C28 13 21 13 18 8 Z" />
        </svg>
      )}
      {styleId === 'lacre' && (
        <div className="flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 rounded-full opacity-60" style={{ backgroundColor: accentColor }} />
          <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: accentColor }} />
          <span className="h-1.5 w-1.5 rounded-full opacity-60" style={{ backgroundColor: accentColor }} />
        </div>
      )}
      {styleId === 'laurel' && (
        <svg viewBox="0 0 56 20" className="w-14 h-5" fill="none" stroke={accentColor} strokeWidth="1.3" strokeLinecap="round">
          <path d="M24 14 C16 14 10 10 6 5" />
          <path d="M32 14 C40 14 46 10 50 5" />
          <ellipse cx="14" cy="10" rx="3.2" ry="1.6" transform="rotate(-25 14 10)" fill={accentColor} fillOpacity="0.2" />
          <ellipse cx="19" cy="12.5" rx="3.2" ry="1.6" transform="rotate(-10 19 12.5)" fill={accentColor} fillOpacity="0.2" />
          <ellipse cx="42" cy="10" rx="3.2" ry="1.6" transform="rotate(25 42 10)" fill={accentColor} fillOpacity="0.2" />
          <ellipse cx="37" cy="12.5" rx="3.2" ry="1.6" transform="rotate(10 37 12.5)" fill={accentColor} fillOpacity="0.2" />
          <circle cx="28" cy="10" r="2" fill={accentColor} stroke="none" />
        </svg>
      )}
      {styleId === 'ondas' && (
        <svg viewBox="0 0 48 16" className="w-12 h-4" fill="none" stroke={accentColor} strokeWidth="1.4" strokeLinecap="round">
          <path d="M4 9 Q10 3 16 9 T28 9 T40 9 T46 7" />
          <path d="M8 13 Q14 7 20 13 T32 13 T42 12" opacity="0.55" />
        </svg>
      )}
      {styleId === 'sol_luna' && (
        <svg viewBox="0 0 40 20" className="w-10 h-5" fill="none" stroke={accentColor} strokeWidth="1.35" strokeLinecap="round">
          <circle cx="14" cy="10" r="3.5" fill={accentColor} fillOpacity="0.2" />
          <path d="M14 3 V5 M14 15 V17 M7 10 H9 M19 10 H21" />
          <path d="M28 5 A5 5 0 1 0 32 14 A3.8 3.8 0 1 1 28 5 Z" fill={accentColor} fillOpacity="0.22" />
        </svg>
      )}
      <span className="h-[1px] flex-1" style={{ backgroundColor: lineColor }} />
    </div>
  );
};
