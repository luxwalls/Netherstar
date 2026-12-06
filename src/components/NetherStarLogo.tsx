import React from 'react';

interface NetherStarLogoProps {
  size?: number;
  className?: string;
  glow?: boolean;
}

export const NetherStarLogo: React.FC<NetherStarLogoProps> = ({
  size = 28,
  className = '',
  glow = true,
}) => {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      style={
        glow
          ? { filter: 'drop-shadow(0 0 10px rgba(248, 250, 252, 0.38))' }
          : undefined
      }
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="ns-star-light" x1="12" y1="8" x2="52" y2="56" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="48%" stopColor="#E2E8F0" />
          <stop offset="100%" stopColor="#94A3B8" />
        </linearGradient>
        <linearGradient id="ns-star-facet" x1="32" y1="4" x2="32" y2="60" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.95" />
          <stop offset="100%" stopColor="#CBD5E1" stopOpacity="0.65" />
        </linearGradient>
      </defs>

      {/* Secondary diagonal crystal spikes */}
      <path
        d="M32 16 L36.5 27.5 L48 32 L36.5 36.5 L32 48 L27.5 36.5 L16 32 L27.5 27.5 Z"
        fill="#CBD5E1"
        fillOpacity="0.42"
        transform="rotate(45 32 32)"
      />

      {/* Primary 4-point Nether Star silhouette */}
      <path
        d="M32 3 L38.5 25.5 L61 32 L38.5 38.5 L32 61 L25.5 38.5 L3 32 L25.5 25.5 Z"
        fill="url(#ns-star-light)"
      />

      {/* Inner faceted crystal highlight */}
      <path
        d="M32 12 L36 28 L52 32 L36 36 L32 52 L28 36 L12 32 L28 28 Z"
        fill="url(#ns-star-facet)"
      />

      {/* Radiant core */}
      <path d="M32 24 L35 32 L32 40 L29 32 Z" fill="#FFFFFF" />
      <path d="M24 32 L32 29 L40 32 L32 35 Z" fill="#FFFFFF" />
    </svg>
  );
};
