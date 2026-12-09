import React from 'react';
import { SEAL_COLORS } from '../data/presets';
import { SealColorId, SealEmblemId } from '../types/letter';

interface WaxSealProps {
  colorId: SealColorId;
  emblemId: SealEmblemId;
  senderName?: string;
  size?: number;
  cracked?: boolean;
  interactive?: boolean;
  onClick?: () => void;
  ariaLabel?: string;
}

function getInitials(name: string): string {
  const cleaned = name.trim();
  if (!cleaned) return 'E';
  const words = cleaned.split(/\s+/).filter(Boolean);
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[1][0]}`.toUpperCase();
}

export const WaxSeal: React.FC<WaxSealProps> = ({
  colorId,
  emblemId,
  senderName = '',
  size = 76,
  cracked = false,
  interactive = false,
  onClick,
  ariaLabel = 'Romper sello de lacre y abrir la carta',
}) => {
  const palette = SEAL_COLORS[colorId];
  const gradientId = `wax-grad-${colorId}-${size}`;
  const innerGradientId = `wax-inner-${colorId}-${size}`;
  const initials = getInitials(senderName);

  const renderEmblem = () => {
    const isLightWax = colorId === 'perla';
    const strokeColor = isLightWax ? 'rgba(56, 42, 28, 0.72)' : 'rgba(255, 248, 240, 0.78)';
    const shadowColor = isLightWax ? 'rgba(255, 255, 255, 0.55)' : 'rgba(0, 0, 0, 0.35)';

    switch (emblemId) {
      case 'heart':
        return (
          <g>
            <path
              d="M50 66 C50 66 31 53 31 41 C31 34.5 36 30 41.5 30 C45.2 30 48.2 32 50 34.8 C51.8 32 54.8 30 58.5 30 C64 30 69 34.5 69 41 C69 53 50 66 50 66 Z"
              fill="none"
              stroke={shadowColor}
              strokeWidth="2.8"
              transform="translate(0, 1)"
            />
            <path
              d="M50 66 C50 66 31 53 31 41 C31 34.5 36 30 41.5 30 C45.2 30 48.2 32 50 34.8 C51.8 32 54.8 30 58.5 30 C64 30 69 34.5 69 41 C69 53 50 66 50 66 Z"
              fill="none"
              stroke={strokeColor}
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
          </g>
        );
      case 'star':
        return (
          <g>
            <path
              d="M50 28 L53.5 43.5 L69 47 L53.5 50.5 L50 66 L46.5 50.5 L31 47 L46.5 43.5 Z"
              fill="none"
              stroke={strokeColor}
              strokeWidth="2"
              strokeLinejoin="round"
            />
            <circle cx="50" cy="47" r="2.2" fill={strokeColor} />
          </g>
        );
      case 'leaf':
        return (
          <g fill="none" stroke={strokeColor} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M36 62 C41 52 50 42 63 32" />
            <path d="M44 50 C39 46 39 40 45 38 C48 42 48 47 44 50 Z" />
            <path d="M51 43 C55 37 61 37 62 43 C58 46 54 46 51 43 Z" />
            <path d="M49 54 C54 51 59 53 58 59 C53 60 50 58 49 54 Z" />
          </g>
        );
      case 'feather':
        return (
          <g fill="none" stroke={strokeColor} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M35 64 L63 32" />
            <path d="M42 56 C40 46 47 36 63 32 C61 45 53 54 42 56 Z" />
            <path d="M48 49 L54 49" />
          </g>
        );
      case 'moon':
        return (
          <g fill="none" stroke={strokeColor} strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
            <path d="M56 32 A16 16 0 1 0 65 56 A12.5 12.5 0 1 1 56 32 Z" />
            <circle cx="60" cy="40" r="1.4" fill={strokeColor} stroke="none" />
          </g>
        );
      case 'monogram':
        return (
          <text
            x="50"
            y="55"
            textAnchor="middle"
            fill={strokeColor}
            fontSize="22"
            fontFamily="Cormorant Garamond, Georgia, serif"
            fontWeight="600"
            letterSpacing="1"
          >
            {initials}
          </text>
        );
      case 'crown':
        return (
          <g fill="none" stroke={strokeColor} strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
            <path d="M32 58 L30 39 L41 47 L50 33 L59 47 L70 39 L68 58 Z" />
            <line x1="33" y1="63" x2="67" y2="63" />
          </g>
        );
      case 'sun':
        return (
          <g fill="none" stroke={strokeColor} strokeWidth="2" strokeLinecap="round">
            <circle cx="50" cy="50" r="8.5" />
            {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
              <line
                key={deg}
                x1="50"
                y1="36"
                x2="50"
                y2="31"
                transform={`rotate(${deg} 50 50)`}
              />
            ))}
          </g>
        );
      case 'rose':
        return (
          <g fill="none" stroke={strokeColor} strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="50" cy="44" r="11" />
            <path d="M44 43 C46 37 54 37 56 44 C54 50 45 49 46 42" />
            <line x1="50" y1="55" x2="50" y2="70" />
            <path d="M50 62 C44 59 41 61 42 65 C46 66 49 64 50 62 Z" />
          </g>
        );
      case 'infinity':
        return (
          <g fill="none" stroke={strokeColor} strokeWidth="2.2" strokeLinecap="round">
            <path d="M50 50 C44 40 32 40 32 50 C32 60 44 60 50 50 C56 40 68 40 68 50 C68 60 56 60 50 50 Z" />
          </g>
        );
      case 'compass':
        return (
          <g fill="none" stroke={strokeColor} strokeWidth="1.9" strokeLinejoin="round">
            <circle cx="50" cy="50" r="18" />
            <polygon points="50,35 54,50 50,47 46,50" fill={strokeColor} />
            <polygon points="50,65 54,50 50,53 46,50" />
          </g>
        );
      case 'butterfly':
        return (
          <g fill="none" stroke={strokeColor} strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
            <path d="M50 49 C39 34 29 36 32 47 C34 52 42 52 50 49 Z" />
            <path d="M50 49 C61 34 71 36 68 47 C66 52 58 52 50 49 Z" />
            <path d="M50 51 C41 54 35 62 40 65 C45 67 49 59 50 51 Z" />
            <path d="M50 51 C59 54 65 62 60 65 C55 67 51 59 50 51 Z" />
            <line x1="50" y1="39" x2="50" y2="63" />
          </g>
        );
    }
  };

  const svgContent = (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      className={`select-none transition-transform duration-300 ${
        cracked ? 'scale-110 opacity-0' : ''
      } ${interactive ? 'group-hover:scale-105 group-active:scale-95' : ''}`}
      aria-hidden={!interactive}
    >
      <defs>
        <radialGradient id={gradientId} cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor={palette.highlight} />
          <stop offset="55%" stopColor={palette.base} />
          <stop offset="100%" stopColor={palette.shadow} />
        </radialGradient>
        <radialGradient id={innerGradientId} cx="60%" cy="65%" r="65%">
          <stop offset="0%" stopColor={palette.shadow} />
          <stop offset="100%" stopColor={palette.base} />
        </radialGradient>
        <filter id="wax-shadow" x="-15%" y="-15%" width="130%" height="135%">
          <feDropShadow dx="0" dy="4" stdDeviation="3.5" floodColor="#000000" floodOpacity="0.28" />
        </filter>
      </defs>

      {/* Organic scalloped wax rim */}
      <path
        d="M50 5 C58 4 65 7 72 11 C79 14 87 19 90 27 C94 34 96 42 95 50 C96 58 92 66 89 73 C84 81 78 88 70 91 C62 95 54 95 46 95 C38 95 30 92 23 87 C16 82 10 76 7 67 C4 59 5 50 6 42 C6 33 10 24 16 18 C22 11 31 7 40 6 C43 5 47 5 50 5 Z"
        fill={`url(#${gradientId})`}
        filter="url(#wax-shadow)"
      />

      {/* Recessed inner stamp circle */}
      <circle
        cx="50"
        cy="50"
        r="32"
        fill={`url(#${innerGradientId})`}
        stroke="rgba(255,255,255,0.16)"
        strokeWidth="1.2"
      />

      <circle
        cx="50"
        cy="50"
        r="27"
        fill="none"
        stroke="rgba(0,0,0,0.22)"
        strokeWidth="1"
      />

      {/* Specular wax sheen */}
      <ellipse
        cx="38"
        cy="34"
        rx="12"
        ry="6"
        transform="rotate(-28 38 34)"
        fill="rgba(255,255,255,0.14)"
      />

      {renderEmblem()}
    </svg>
  );

  if (interactive) {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-label={ariaLabel}
        className="group relative inline-flex items-center justify-center rounded-full cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-4 focus-visible:ring-[#8C1D2F]"
      >
        {svgContent}
      </button>
    );
  }

  return svgContent;
};
