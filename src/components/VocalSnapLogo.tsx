import React from 'react';

interface VocalSnapLogoProps {
  className?: string;
  size?: number;
  glow?: boolean;
}

/**
 * Clean inline SVG reproducing the official soft-rounded cyan-to-amber
 * play-waveform VocalSnap emblem across all screens and badges.
 */
export const VocalSnapLogo: React.FC<VocalSnapLogoProps> = ({
  className = '',
  size = 32,
  glow = false,
}) => {
  const gradId = React.useId();
  const barGradId = React.useId();
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      style={
        glow
          ? { filter: 'drop-shadow(0 0 18px rgba(127, 227, 240, 0.28)) drop-shadow(0 0 18px rgba(245, 180, 81, 0.26))' }
          : undefined
      }
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gradId} x1="20" y1="16" x2="96" y2="104" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#7FE3F0" />
          <stop offset="52%" stopColor="#A9DFC8" />
          <stop offset="100%" stopColor="#F5B451" />
        </linearGradient>
        <linearGradient id={barGradId} x1="60" y1="14" x2="60" y2="106" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#7FE3F0" />
          <stop offset="55%" stopColor="#9EDEC9" />
          <stop offset="100%" stopColor="#F5B451" />
        </linearGradient>
      </defs>

      {/* Left short waveform accents */}
      <rect x="10" y="54" width="4.5" height="12" rx="2.25" fill={`url(#${barGradId})`} opacity="0.82" />
      <rect x="18" y="45" width="4.5" height="30" rx="2.25" fill={`url(#${barGradId})`} opacity="0.92" />

      {/* Right symmetrical waveform bars */}
      <rect x="52" y="26" width="5" height="16" rx="2.5" fill="#7FE3F0" />
      <rect x="61" y="18" width="5" height="22" rx="2.5" fill="#7FE3F0" />
      <rect x="70" y="25" width="5" height="19" rx="2.5" fill="#88E0DC" />
      <rect x="79" y="14" width="5" height="34" rx="2.5" fill="#7FE3F0" />
      <rect x="88" y="34" width="5" height="22" rx="2.5" fill="#9FDDC5" />
      <rect x="97" y="42" width="5" height="36" rx="2.5" fill={`url(#${barGradId})`} />
      <rect x="106" y="51" width="4.5" height="18" rx="2.25" fill={`url(#${barGradId})`} opacity="0.88" />

      <rect x="52" y="78" width="5" height="16" rx="2.5" fill="#F5B451" />
      <rect x="61" y="80" width="5" height="22" rx="2.5" fill="#F5B451" />
      <rect x="70" y="76" width="5" height="19" rx="2.5" fill="#E8BE6E" />
      <rect x="79" y="72" width="5" height="34" rx="2.5" fill="#F5B451" />
      <rect x="88" y="64" width="5" height="22" rx="2.5" fill="#DFC37E" />

      {/* Soft-rounded cyan-to-amber gradient play triangle with inner cutout */}
      <path
        d="M32 30.5C32 25.1 37.9 21.8 42.5 24.6L81.2 48.1C85.6 50.8 85.6 57.2 81.2 59.9L42.5 83.4C37.9 86.2 32 82.9 32 77.5V30.5Z"
        transform="translate(-4, 6)"
        fill={`url(#${gradId})`}
      />
      <path
        d="M44 43.2C44 40.8 46.6 39.3 48.7 40.6L64.8 50.4C66.8 51.6 66.8 54.4 64.8 55.6L48.7 65.4C46.6 66.7 44 65.2 44 62.8V43.2Z"
        transform="translate(-4, 6)"
        fill="#0A0B0D"
      />
    </svg>
  );
};

export const VOCALSNAP_LOGO_SVG_STRING = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" fill="none">
  <defs>
    <linearGradient id="vsl_g" x1="20" y1="16" x2="96" y2="104" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#7FE3F0"/>
      <stop offset="52%" stop-color="#A9DFC8"/>
      <stop offset="100%" stop-color="#F5B451"/>
    </linearGradient>
    <linearGradient id="vsl_b" x1="60" y1="14" x2="60" y2="106" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#7FE3F0"/>
      <stop offset="55%" stop-color="#9EDEC9"/>
      <stop offset="100%" stop-color="#F5B451"/>
    </linearGradient>
  </defs>
  <rect width="120" height="120" rx="28" fill="#0A0B0D"/>
  <rect x="10" y="54" width="4.5" height="12" rx="2.25" fill="url(#vsl_b)" opacity="0.82"/>
  <rect x="18" y="45" width="4.5" height="30" rx="2.25" fill="url(#vsl_b)" opacity="0.92"/>
  <rect x="52" y="26" width="5" height="16" rx="2.5" fill="#7FE3F0"/>
  <rect x="61" y="18" width="5" height="22" rx="2.5" fill="#7FE3F0"/>
  <rect x="70" y="25" width="5" height="19" rx="2.5" fill="#88E0DC"/>
  <rect x="79" y="14" width="5" height="34" rx="2.5" fill="#7FE3F0"/>
  <rect x="88" y="34" width="5" height="22" rx="2.5" fill="#9FDDC5"/>
  <rect x="97" y="42" width="5" height="36" rx="2.5" fill="url(#vsl_b)"/>
  <rect x="106" y="51" width="4.5" height="18" rx="2.25" fill="url(#vsl_b)" opacity="0.88"/>
  <rect x="52" y="78" width="5" height="16" rx="2.5" fill="#F5B451"/>
  <rect x="61" y="80" width="5" height="22" rx="2.5" fill="#F5B451"/>
  <rect x="70" y="76" width="5" height="19" rx="2.5" fill="#E8BE6E"/>
  <rect x="79" y="72" width="5" height="34" rx="2.5" fill="#F5B451"/>
  <rect x="88" y="64" width="5" height="22" rx="2.5" fill="#DFC37E"/>
  <path d="M28 36.5C28 31.1 33.9 27.8 38.5 30.6L77.2 54.1C81.6 56.8 81.6 63.2 77.2 65.9L38.5 89.4C33.9 92.2 28 88.9 28 83.5V36.5Z" fill="url(#vsl_g)"/>
  <path d="M40 49.2C40 46.8 42.6 45.3 44.7 46.6L60.8 56.4C62.8 57.6 62.8 60.4 60.8 61.6L44.7 71.4C42.6 72.7 40 71.2 40 68.8V49.2Z" fill="#0A0B0D"/>
</svg>`;

export const VOCALSNAP_LOGO_DATA_URL = `data:image/svg+xml;utf8,${encodeURIComponent(
  VOCALSNAP_LOGO_SVG_STRING
)}`;
