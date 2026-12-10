import React, { useEffect, useRef } from 'react';
import { renderGlTransitionToCanvas, resolveGlTransition } from '../engines/glTransitionEngine';
import type { TransitionType } from '../types/studio';

interface GlTransitionStageProps {
  fromUrl?: string;
  toUrl?: string;
  transitionType: TransitionType;
  progress: number;
}

export const GlTransitionStage: React.FC<GlTransitionStageProps> = ({
  fromUrl,
  toUrl,
  transitionType,
  progress,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const { shader } = resolveGlTransition(transitionType);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !fromUrl || !toUrl || progress <= 0 || progress >= 1) return;

    let cancelled = false;
    const loadImg = (src: string) =>
      new Promise<HTMLImageElement>((resolve, reject) => {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => resolve(img);
        img.onerror = reject;
        img.src = src;
      });

    Promise.all([loadImg(fromUrl), loadImg(toUrl)])
      .then(([imgA, imgB]) => {
        if (!cancelled && canvasRef.current) {
          renderGlTransitionToCanvas(canvasRef.current, imgA, imgB, transitionType, progress);
        }
      })
      .catch(() => {
        // Fallback smoothly if cross-origin asset blocks WebGL texture upload
      });

    return () => {
      cancelled = true;
    };
  }, [fromUrl, toUrl, transitionType, progress]);

  if (!fromUrl || !toUrl || progress <= 0 || progress >= 1) return null;

  return (
    <div className="absolute inset-0 z-20 pointer-events-none">
      <canvas
        ref={canvasRef}
        width={640}
        height={360}
        data-gl-shader={shader.name}
        className="w-full h-full object-cover"
      />
      <span className="absolute top-2 right-2 px-2 py-0.5 rounded bg-[#0A0B0D]/80 border border-[#7FE3F0]/40 text-[10px] font-timecode text-[#7FE3F0]">
        GLSL · {shader.name}
      </span>
    </div>
  );
};
