import React, { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { motion } from 'motion/react';
import { VocalSnapLogo } from './VocalSnapLogo';

interface RiveEmblemCanvasProps {
  size?: number;
  interactive?: boolean;
  onActivate?: () => void;
  ariaLabel?: string;
}

/**
 * Interactive magnetic SVG emblem powered by GSAP & Motion (with optional Rive .riv drop-in ready)
 * Styled strictly to Obsidian Black + Cinema Amber-Gold & Studio Cyan radial energy.
 */
export const RiveEmblemCanvas: React.FC<RiveEmblemCanvasProps> = ({
  size = 56,
  interactive = true,
  onActivate,
  ariaLabel = 'Interactive VocalSnap Launch Emblem',
}) => {
  const wrapRef = useRef<HTMLButtonElement | null>(null);
  const ringRef = useRef<HTMLSpanElement | null>(null);

  useEffect(() => {
    if (!ringRef.current) return;
    const tween = gsap.to(ringRef.current, {
      rotate: 360,
      duration: 14,
      repeat: -1,
      ease: 'none',
    });
    return () => {
      tween.kill();
    };
  }, []);

  const handleMouseMove = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (!interactive || !wrapRef.current) return;
    const rect = wrapRef.current.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    gsap.to(wrapRef.current, {
      rotateY: nx * 24,
      rotateX: -ny * 24,
      x: nx * 6,
      y: ny * 6,
      duration: 0.25,
      ease: 'power2.out',
    });
  };

  const handleMouseLeave = () => {
    if (!wrapRef.current) return;
    gsap.to(wrapRef.current, {
      rotateY: 0,
      rotateX: 0,
      x: 0,
      y: 0,
      duration: 0.45,
      ease: 'power3.out',
    });
  };

  return (
    <motion.button
      ref={wrapRef}
      type="button"
      onClick={onActivate}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      whileHover={{ scale: 1.08 }}
      whileTap={{ scale: 0.94 }}
      aria-label={ariaLabel}
      style={{ width: size, height: size, perspective: 600 }}
      className="relative flex items-center justify-center rounded-full bg-[#14171D] border border-[#F5B451]/55 shadow-[0_0_24px_rgba(245,180,81,0.22),0_0_24px_rgba(127,227,240,0.16)] cursor-pointer select-none"
    >
      <span
        ref={ringRef}
        aria-hidden="true"
        className="absolute inset-0 rounded-full opacity-75 pointer-events-none"
        style={{
          background:
            'conic-gradient(from 0deg, rgba(127,227,240,0.38), rgba(245,180,81,0.38), transparent 65%, rgba(127,227,240,0.38))',
          maskImage: 'radial-gradient(transparent 58%, black 60%)',
          WebkitMaskImage: 'radial-gradient(transparent 58%, black 60%)',
        }}
      />
      <VocalSnapLogo size={Math.round(size * 0.58)} className="relative z-10" />
    </motion.button>
  );
};
