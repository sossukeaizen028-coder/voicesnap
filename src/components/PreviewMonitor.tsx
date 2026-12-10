import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  Check,
  ChevronsLeft,
  ChevronsRight,
  Crop,
  FlipHorizontal,
  Focus,
  Maximize2,
  Minimize2,
  Palette,
  Pause,
  Play,
  RotateCcw,
  ShieldAlert,
  SkipBack,
  SkipForward,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  extractSmartCutoutPng,
  isBehindTextActiveAtTime,
} from '../engines/subjectMatteEngine';
import {
  computeGreenScreenCorner,
  formatTimecode,
  interpolateKeyframes,
} from '../engines/timelineEngine';
import type {
  CutoutIsolationEffect,
  SpatialAnnotation,
  StudioProject,
  VideoClip,
} from '../types/studio';
import { GlTransitionStage } from './GlTransitionStage';
import { SpatialKonvaOverlay } from './SpatialKonvaOverlay';
import { VocalSnapLogo } from './VocalSnapLogo';

interface PreviewMonitorProps {
  project: StudioProject;
  playheadMs: number;
  isPlaying: boolean;
  shuttleSpeed: number;
  onTogglePlay: () => void;
  onSeek: (ms: number) => void;
  onUpdateWorkspace: (patch: Partial<StudioProject['workspace']>) => void;
  onUpdateClip: (clipId: string, patch: Partial<VideoClip>) => void;
  onAddSpatialPin: (pin: SpatialAnnotation, applyImmediately: boolean) => void;
  onTriggerGapFill: (clipId: string) => void;
  onCaptureScreenshot: () => void;
  onToggleAudioMonitor: (mode: StudioProject['audio']['monitorMode']) => void;
  selectedOverlayId?: string | null;
  onSelectOverlay?: (overlayId: string) => void;
  onOpenCutoutModal?: () => void;
  onQuickApplyIsolation?: (effect: CutoutIsolationEffect) => void;
}

const ChromaKeyCanvas: React.FC<{
  imageUrl: string;
  keyColor: 'green' | 'blue' | 'custom';
  similarity: number;
  spillSuppression: number;
  flipX: boolean;
}> = ({ imageUrl, keyColor, similarity, spillSuppression, flipX }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !imageUrl) return;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const w = 320;
      const h = 180;
      canvas.width = w;
      canvas.height = h;
      ctx.save();
      if (flipX) {
        ctx.translate(w, 0);
        ctx.scale(-1, 1);
      }
      ctx.drawImage(img, 0, 0, w, h);
      ctx.restore();

      const frame = ctx.getImageData(0, 0, w, h);
      const d = frame.data;
      const thresh = 25 + similarity * 1.4;
      const spillFactor = spillSuppression / 100;

      for (let i = 0; i < d.length; i += 4) {
        const r = d[i];
        const g = d[i + 1];
        const b = d[i + 2];

        if (keyColor === 'blue') {
          const dominance = b - Math.max(r, g);
          if (dominance > 70 - similarity * 0.8 && b > 85) {
            d[i + 3] = 0;
          } else if (dominance > 15) {
            d[i + 2] = Math.round(b - dominance * spillFactor * 0.7);
          }
        } else {
          const dominance = g - Math.max(r, b);
          if (dominance > 70 - similarity * 0.85 && g > 85) {
            d[i + 3] = 0;
          } else if (dominance > 12 && g > thresh * 0.5) {
            d[i + 3] = Math.max(0, Math.min(255, Math.round(255 - dominance * 2.2)));
            d[i + 1] = Math.round(g - dominance * spillFactor * 0.75);
          }
        }
      }
      ctx.putImageData(frame, 0, 0);
    };
    img.src = imageUrl;
  }, [imageUrl, keyColor, similarity, spillSuppression, flipX]);

  return <canvas ref={canvasRef} className="w-full h-full object-cover" />;
};

export const PreviewMonitor: React.FC<PreviewMonitorProps> = ({
  project,
  playheadMs,
  isPlaying,
  shuttleSpeed,
  onTogglePlay,
  onSeek,
  onUpdateWorkspace,
  onUpdateClip,
  onAddSpatialPin,
  onTriggerGapFill,
  onCaptureScreenshot,
  onToggleAudioMonitor,
  selectedOverlayId,
  onSelectOverlay,
  onOpenCutoutModal,
  onQuickApplyIsolation,
}) => {
  const monitorRef = useRef<HTMLDivElement | null>(null);
  const [showStageGuides, setShowStageGuides] = useState(false);
  const [autoCutoutMap, setAutoCutoutMap] = useState<Record<string, string>>({});
  const [spatialBox, setSpatialBox] = useState<{
    xPct: number;
    yPct: number;
    wPct: number;
    hPct: number;
    instruction: string;
    previewApplied: boolean;
  } | null>(null);

  const activeClipIndex = useMemo(() => {
    const idx = project.clips.findIndex((c) => playheadMs >= c.startMs && playheadMs <= c.endMs);
    return idx >= 0 ? idx : 0;
  }, [project.clips, playheadMs]);

  const activeClip = project.clips[activeClipIndex];
  const prevClip = activeClipIndex > 0 ? project.clips[activeClipIndex - 1] : undefined;

  const activeAsset = useMemo(
    () => project.assets.find((a) => a.id === activeClip?.assetId),
    [project.assets, activeClip]
  );
  const prevAsset = useMemo(
    () => project.assets.find((a) => a.id === prevClip?.assetId),
    [project.assets, prevClip]
  );

  const activeChannel =
    project.channelProfiles.find((c) => c.id === project.activeChannelId) ??
    project.channelProfiles[0];

  const activeCaption = project.captions.find(
    (c) => playheadMs >= c.startMs && playheadMs <= c.endMs
  );

  const activeOverlays = project.overlays.filter(
    (o) => playheadMs >= o.startMs && playheadMs <= o.endMs
  );

  // Auto-extract and cache true pixel-alpha foreground cutout when Smart Subject Focus / Cutout is enabled
  const cutoutSig = activeClip?.subjectCutout
    ? `${activeClip.id}:${activeAsset?.url ?? ''}:${activeClip.subjectCutout.cropBox.xPct},${activeClip.subjectCutout.cropBox.yPct},${activeClip.subjectCutout.cropBox.wPct},${activeClip.subjectCutout.cropBox.hPct}:${activeClip.subjectCutout.matteThreshold}:${activeClip.subjectCutout.edgeFeatherPx}:${activeClip.subjectCutout.brushStrokes?.length ?? 0}`
    : activeClip?.smartFocusEnabled && activeAsset?.url
    ? `${activeClip.id}:fallback:${activeAsset.url}`
    : '';

  useEffect(() => {
    if (!cutoutSig || !activeClip || !activeAsset?.url) return;
    if (activeClip.subjectCutout?.cutoutDataUrl || autoCutoutMap[cutoutSig]) return;

    let cancelled = false;
    const cropBox = activeClip.subjectCutout?.cropBox ?? {
      xPct: Math.max(5, (activeClip.focalSubjects[0]?.xPct ?? 66) - 22),
      yPct: Math.max(5, (activeClip.focalSubjects[0]?.yPct ?? 44) - 34),
      wPct: 44,
      hPct: 78,
    };
    extractSmartCutoutPng(activeAsset.url, {
      cropBox,
      matteThreshold: activeClip.subjectCutout?.matteThreshold ?? 36,
      edgeFeatherPx: activeClip.subjectCutout?.edgeFeatherPx ?? 2,
      brushStrokes: activeClip.subjectCutout?.brushStrokes,
    }).then((png) => {
      if (!cancelled && png) {
        setAutoCutoutMap((prev) => ({ ...prev, [cutoutSig]: png }));
      }
    });
    return () => {
      cancelled = true;
    };
  }, [cutoutSig, activeClip, activeAsset?.url, autoCutoutMap]);

  const resolvedCutoutUrl =
    activeClip?.subjectCutout?.cutoutDataUrl || (cutoutSig ? autoCutoutMap[cutoutSig] : '');

  const activeCutout = activeClip?.subjectCutout;
  const isIsolationActive = Boolean(
    activeCutout?.enabled ? activeCutout.isolationEffect !== 'none' : activeClip?.smartFocusEnabled
  );
  const showBehindText = isBehindTextActiveAtTime(activeCutout?.behindText, playheadMs);

  const clipDuration = activeClip ? Math.max(1, activeClip.endMs - activeClip.startMs) : 1000;
  const clipProgress = activeClip
    ? Math.max(0, Math.min(1, (playheadMs - activeClip.startMs) / clipDuration))
    : 0;

  const kf = activeClip
    ? interpolateKeyframes(activeClip.keyframes, clipProgress)
    : { zoom: 1, panX: 0, panY: 0, focusBlur: 0 };

  // Compute transition entry progress (first transitionInFrames of clip)
  const transitionDurationMs = activeClip
    ? (activeClip.transitionInFrames / project.fps) * 1000
    : 200;
  const inTransProgress = activeClip
    ? Math.min(1, Math.max(0, (playheadMs - activeClip.startMs) / Math.max(100, transitionDurationMs)))
    : 1;

  const transitionStyle: React.CSSProperties = useMemo(() => {
    if (!activeClip || inTransProgress >= 1) return {};
    const inv = 1 - inTransProgress;
    switch (activeClip.transitionIn) {
      case 'flash-zoom-beat':
        return {
          transform: `scale(${1 + inv * 0.24}) rotate(${inv * -1.4}deg)`,
          filter: `brightness(${1 + inv * 0.95}) saturate(${1 + inv * 0.35})`,
        };
      case 'whip-orbit-3d':
        return {
          transform: `perspective(900px) rotateY(${inv * 36}deg) rotateZ(${inv * -5}deg) scale(${1 + inv * 0.16})`,
          filter: `blur(${inv * 5}px)`,
        };
      case 'rgb-fan-cascade':
        return {
          transform: `scale(${1 + Math.sin(inv * Math.PI) * 0.16}) translateY(${inv * 10}%)`,
          filter: `drop-shadow(${-inv * 6}px 0 0 rgba(127,227,240,0.85)) drop-shadow(${inv * 6}px 0 0 rgba(255,77,87,0.85)) contrast(${1 + inv * 0.25})`,
        };
      case 'swipe-up':
        return { transform: `translateY(${inv * 24}%)`, opacity: 0.4 + inTransProgress * 0.6 };
      case 'swipe-down':
        return { transform: `translateY(-${inv * 24}%)`, opacity: 0.4 + inTransProgress * 0.6 };
      case 'cube-3d':
        return { transform: `perspective(800px) rotateY(${inv * 42}deg)`, opacity: 0.5 + inTransProgress * 0.5 };
      case 'zoom-blur':
        return { transform: `scale(${1 + inv * 0.25})`, filter: `blur(${inv * 6}px)` };
      case 'whip-pan':
        return { transform: `translateX(${inv * 28}%)`, filter: `blur(${inv * 4}px)` };
      case 'glitch':
        return { transform: `translateX(${Math.sin(inv * 40) * 8}px)` };
      case 'fade':
      case 'cross-dissolve':
      case 'luma-wipe':
        return { opacity: inTransProgress };
      case 'focus-pull':
        return { filter: `blur(${inv * 10}px)` };
      default:
        return {};
    }
  }, [activeClip, inTransProgress]);

  const isPortraitOrSquare =
    project.aspectRatio === '9:16' ||
    project.aspectRatio === '1:1' ||
    project.aspectRatio === '4:5';

  const aspectClass =
    project.aspectRatio === '9:16'
      ? 'aspect-[9/16]'
      : project.aspectRatio === '1:1'
      ? 'aspect-square'
      : project.aspectRatio === '4:5'
      ? 'aspect-[4/5]'
      : 'aspect-video w-full';

  const handleMonitorDoubleClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const xPct = Math.max(10, Math.min(82, ((e.clientX - rect.left) / rect.width) * 100 - 11));
    const yPct = Math.max(10, Math.min(76, ((e.clientY - rect.top) / rect.height) * 100 - 11));
    setSpatialBox({
      xPct: Math.round(xPct),
      yPct: Math.round(yPct),
      wPct: 22,
      hPct: 22,
      instruction: 'Blend cutout edges smoothly',
      previewApplied: false,
    });
  };

  const applySpatialPreviewFix = (instruction: string, commitPin: boolean) => {
    if (!spatialBox) return;
    if (activeClip) {
      const lower = instruction.toLowerCase();
      if (lower.includes('blur') || lower.includes('focus')) {
        onUpdateClip(activeClip.id, {
          smartFocusEnabled: true,
          focusBlurStrength: Math.max(10, activeClip.focusBlurStrength + 4),
        });
      } else if (lower.includes('blend') || lower.includes('feather')) {
        onUpdateClip(activeClip.id, {
          compositeScene: activeClip.compositeScene
            ? {
                ...activeClip.compositeScene,
                layers: activeClip.compositeScene.layers.map((l) => ({
                  ...l,
                  featherPx: Math.min(24, l.featherPx + 6),
                })),
              }
            : activeClip.compositeScene,
        });
      }
    }

    if (commitPin) {
      onAddSpatialPin(
        {
          id: `pin-${Date.now()}`,
          timestampMs: playheadMs,
          xPct: spatialBox.xPct,
          yPct: spatialBox.yPct,
          wPct: spatialBox.wPct,
          hPct: spatialBox.hPct,
          instruction,
          category: 'Visual',
          appliedFixType: 'Spatial Canvas Box',
          accepted: true,
          createdAt: new Date().toISOString(),
        },
        true
      );
      setSpatialBox(null);
    } else {
      setSpatialBox({ ...spatialBox, instruction, previewApplied: true });
    }
  };

  const gs = activeClip?.greenScreen;
  const gsPos = gs ? computeGreenScreenCorner(gs) : null;

  return (
    <div className="h-full bg-[#14171D] border border-[#252A34] rounded-xl p-3 flex flex-col justify-between gap-2 overflow-hidden">
      {/* Monitor Top Controls matching Screenshot 2 */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs shrink-0">
        <div className="flex items-center gap-1.5 text-[#7C93A6] min-w-0">
          <span className="font-semibold text-[#EDF4F6] whitespace-nowrap">
            {project.aspectRatio} Live Video Preview Monitor
          </span>
          {activeClip && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-[#F5B451] font-medium truncate max-w-[140px]">
                #{activeClip.indexNumber} {activeClip.title}
              </span>
            </>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() =>
              onUpdateWorkspace({
                previewQuality: project.workspace.previewQuality === 'half' ? 'full' : 'half',
              })
            }
            className="px-2.5 py-1 rounded border border-[#252A34] bg-[#0A0B0D] text-[11px] font-timecode text-[#7FE3F0] hover:border-[#7FE3F0]/50"
            title="Toggle background proxy quality"
          >
            {project.workspace.previewQuality === 'half' ? '1/2 Proxy' : 'Full Res'}
          </button>

          <button
            type="button"
            onClick={() =>
              onUpdateWorkspace({
                previewScale: project.workspace.previewScale >= 1.15 ? 0.85 : project.workspace.previewScale + 0.15,
              })
            }
            aria-label="Scale Preview Monitor"
            className="p-1.5 rounded border border-[#252A34] bg-[#0A0B0D] text-[#7C93A6] hover:text-[#EDF4F6]"
            title="Scale preview monitor Small to Big"
          >
            {project.workspace.previewScale >= 1.15 ? (
              <Minimize2 className="w-3.5 h-3.5" />
            ) : (
              <Maximize2 className="w-3.5 h-3.5" />
            )}
          </button>

          <button
            type="button"
            onClick={() => onUpdateWorkspace({ mirrored: !project.workspace.mirrored })}
            aria-label="Mirror Workspace Left-Right"
            className={`p-1.5 rounded border text-xs ${
              project.workspace.mirrored
                ? 'border-[#F5B451] bg-[#F5B451]/15 text-[#F5B451]'
                : 'border-[#252A34] bg-[#0A0B0D] text-[#7C93A6] hover:text-[#EDF4F6]'
            }`}
            title="Mirror workspace layout Left-to-Right / Right-to-Left"
          >
            <FlipHorizontal className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => setShowStageGuides((v) => !v)}
            aria-label="Toggle Stage Focus & Pin Guides"
            className={`px-2.5 py-1 rounded border text-[11px] ${
              showStageGuides
                ? 'border-[#7FE3F0] bg-[#7FE3F0]/15 text-[#7FE3F0]'
                : 'border-[#252A34] bg-[#0A0B0D] text-[#7C93A6] hover:text-[#EDF4F6]'
            }`}
          >
            Guides
          </button>

          <button
            type="button"
            onClick={onCaptureScreenshot}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[#252A34] bg-[#0A0B0D] text-[11px] text-[#EDF4F6] hover:border-[#F5B451]"
            title="Smart Screenshot Frame-Gap Capture"
          >
            <Camera className="w-3.5 h-3.5 text-[#F5B451]" />
            <span>Snap Frame</span>
          </button>
        </div>
      </div>

      {/* Main Stage Viewport (fits cleanly inside vertical split pane) */}
      <div className="flex-1 min-h-0 flex items-center justify-center bg-[#0A0B0D] border border-[#252A34] rounded-lg p-1.5 overflow-hidden">
        <div
          ref={monitorRef}
          data-testid="preview-monitor-stage"
          onDoubleClick={handleMonitorDoubleClick}
          style={
            isPortraitOrSquare
              ? { height: '100%', maxHeight: `${Math.round(310 * project.workspace.previewScale)}px`, maxWidth: '100%' }
              : { width: '100%', maxWidth: `${Math.round(520 * project.workspace.previewScale)}px`, maxHeight: '100%' }
          }
          className={`relative ${aspectClass} mx-auto overflow-hidden rounded bg-[#0A0B0D] select-none cursor-crosshair`}
          title="Double-click anywhere on the video monitor to draw a spatial fix box"
        >
          {/* GPU-Accelerated gl-transitions WebGL Shader Bridge at clip boundaries */}
          {activeClip && prevAsset?.url && activeAsset?.url && inTransProgress > 0 && inTransProgress < 1 && (
            <GlTransitionStage
              fromUrl={prevAsset.url}
              toUrl={activeAsset.url}
              transitionType={activeClip.transitionIn}
              progress={inTransProgress}
            />
          )}
          {/* Base Visual Layer (Gap Alert, Composite Scene, Chroma-Keyed Presenter, or Media Asset) */}
          {activeClip?.isGap && !activeClip.compositeScene ? (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#14171D] border-2 border-dashed border-[#FF4D57] p-4 text-center">
              <ShieldAlert className="w-8 h-8 text-[#FF4D57] mb-2" />
              <div className="text-sm font-semibold text-[#EDF4F6]">
                Visual Gap Detected ({formatTimecode(activeClip.endMs - activeClip.startMs, project.fps)})
              </div>
              <p className="text-xs text-[#7C93A6] mt-1 max-w-xs">
                Voiceover narration continues here without a clip. Fill 100% offline with Multi-Image Compositing or B-Roll.
              </p>
              <button
                type="button"
                onClick={() => onTriggerGapFill(activeClip.id)}
                className="mt-3 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#F5B451] text-[#0A0B0D] text-xs font-semibold"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Smart Fill Gap
              </button>
            </div>
          ) : activeClip?.compositeScene ? (
            <div className="absolute inset-0 overflow-hidden" style={transitionStyle}>
              {activeClip.compositeScene.layers.map((layer) => {
                const layerAsset = project.assets.find((a) => a.id === layer.assetId);
                if (!layerAsset?.url) return null;
                return (
                  <img
                    key={layer.id}
                    src={layerAsset.url}
                    alt={layer.label}
                    referrerPolicy="no-referrer"
                    className="absolute object-cover pointer-events-none"
                    style={{
                      left: `${layer.xPct}%`,
                      top: `${layer.yPct}%`,
                      width: layer.role === 'background' ? '100%' : '54%',
                      height: layer.role === 'background' ? '100%' : '62%',
                      opacity: layer.opacity,
                      transform: `translate(-50%, -50%) scale(${layer.scale * kf.zoom}) rotate(${layer.rotationDeg}deg) ${
                        layer.flipX ? 'scaleX(-1)' : ''
                      }`,
                      filter:
                        layer.role !== 'background'
                          ? `drop-shadow(0 ${Math.round(layer.shadowDrop / 2)}px ${layer.shadowDrop}px rgba(0,0,0,0.65))`
                          : activeClip.smartFocusEnabled
                          ? `blur(${Math.round((activeClip.focusBlurStrength || 6) * 0.4)}px)`
                          : undefined,
                      clipPath:
                        layer.role === 'subject'
                          ? 'ellipse(42% 46% at 50% 48%)'
                          : layer.role === 'prop'
                          ? 'polygon(8% 18%, 92% 10%, 96% 92%, 4% 94%)'
                          : undefined,
                      borderRadius: layer.featherPx > 0 ? `${layer.featherPx * 2}px` : undefined,
                    }}
                  />
                );
              })}
              {activeClip.isGap && (
                <div className="absolute top-3 left-3 px-2.5 py-1 rounded bg-[#0A0B0D]/80 border border-[#7FE3F0]/50 text-[11px] text-[#7FE3F0]">
                  Offline Multi-Image Composite · Preview
                </div>
              )}
            </div>
          ) : gs?.enabled && activeAsset?.url ? (
            <div className="absolute inset-0 overflow-hidden" style={transitionStyle}>
              {/* Background screen-recording / scenic backdrop behind chroma-key presenter */}
              <img
                src={project.assets[0]?.url || activeAsset.url}
                alt="Screen backdrop"
                referrerPolicy="no-referrer"
                className="absolute inset-0 w-full h-full object-cover opacity-80"
              />
              {/* Simulated screen UI block on occupied side so obstacle avoidance is visually clear */}
              {gs.obstacleAvoidance && gs.detectedObstacleSide && gs.detectedObstacleSide !== 'none' && (
                <div
                  className={`absolute top-4 bottom-12 w-[42%] rounded-lg border border-[#7FE3F0]/50 bg-[#0A0B0D]/80 p-3 flex flex-col justify-between ${
                    gs.detectedObstacleSide === 'left' ? 'left-4' : 'right-4'
                  }`}
                >
                  <div className="text-[11px] font-medium text-[#7FE3F0]">
                    Screen Content ({gs.detectedObstacleSide} occupied)
                  </div>
                  <div className="space-y-1.5">
                    <div className="h-2 w-4/5 rounded bg-[#252A34]" />
                    <div className="h-2 w-3/5 rounded bg-[#252A34]" />
                    <div className="h-2 w-2/3 rounded bg-[#F5B451]/40" />
                  </div>
                </div>
              )}

              {/* Chroma-Keyed Presenter (Fullscreen or Corner Circle/Box PiP) */}
              <div
                style={
                  gs.pipMode === 'fullscreen'
                    ? { inset: 0 }
                    : {
                        left: `${gsPos?.xPct ?? 82}%`,
                        top: `${gsPos?.yPct ?? 74}%`,
                        width: '26%',
                        aspectRatio: gs.pipMode === 'corner-circle' ? '1 / 1' : '16 / 10',
                        transform: 'translate(-50%, -50%)',
                      }
                }
                className={`absolute overflow-hidden transition-all duration-300 ${
                  gs.pipMode === 'corner-circle'
                    ? 'rounded-full border-2 border-[#F5B451] shadow-2xl bg-[#14171D]'
                    : gs.pipMode === 'corner-box'
                    ? 'rounded-xl border-2 border-[#7FE3F0] shadow-2xl bg-[#14171D]'
                    : ''
                }`}
              >
                <ChromaKeyCanvas
                  imageUrl={activeAsset.url}
                  keyColor={gs.keyColor}
                  similarity={gs.similarity}
                  spillSuppression={gs.spillSuppression}
                  flipX={gs.flipX}
                />
              </div>
            </div>
          ) : activeAsset?.url ? (
            <div className="absolute inset-0 overflow-hidden" style={transitionStyle}>
              {activeAsset.url.endsWith('.mp4') || activeAsset.url.startsWith('blob:') && activeAsset.category === 'video' ? (
                <video
                  src={activeAsset.url}
                  muted
                  loop
                  playsInline
                  autoPlay={isPlaying}
                  className="w-full h-full object-cover"
                  style={{
                    transform: `scale(${kf.zoom}) translate(${kf.panX}%, ${kf.panY}%)`,
                  }}
                />
              ) : (
                <>
                  {/* Layer 1: Background Plate (Wolf Depth Bokeh Blur and/or FOCUS High-Contrast B&W) */}
                  <img
                    src={activeAsset.url}
                    alt={activeClip?.title ?? activeAsset.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                    style={{
                      transform: `scale(${kf.zoom}) translate(${kf.panX}%, ${kf.panY}%)`,
                      filter: [
                        (() => {
                          if (!isIsolationActive) return '';
                          const mode = activeCutout?.enabled
                            ? activeCutout.isolationEffect
                            : activeClip?.smartFocusEnabled
                            ? 'depth-blur'
                            : 'none';
                          const blurPx =
                            activeCutout?.enabled
                              ? activeCutout.blurStrength
                              : Math.max(2, Math.round(kf.focusBlur || activeClip?.focusBlurStrength || 12));
                          const bwContrast = activeCutout?.bwContrast ?? 118;
                          if (mode === 'bw-color-pop') {
                            return `grayscale(100%) contrast(${bwContrast}%) brightness(0.88)`;
                          }
                          if (mode === 'bw-depth-blur') {
                            return `grayscale(100%) contrast(${bwContrast}%) blur(${blurPx}px) brightness(0.86)`;
                          }
                          if (mode === 'depth-blur') {
                            return `blur(${blurPx}px) brightness(0.88)`;
                          }
                          return '';
                        })(),
                        activeClip?.stageFx?.rgbSplitIntensity
                          ? `drop-shadow(${-activeClip.stageFx.rgbSplitIntensity}px 0 0 rgba(127,227,240,0.45)) drop-shadow(${activeClip.stageFx.rgbSplitIntensity}px 0 0 rgba(255,77,87,0.45))`
                          : '',
                      ]
                        .filter(Boolean)
                        .join(' ') || undefined,
                    }}
                  />

                  {/* Layer 2: Behind-Subject Display Typography (active within specific timestamps) */}
                  {showBehindText && activeCutout?.behindText && (
                    <div
                      style={{
                        left: `${activeCutout.behindText.xPct ?? 50}%`,
                        top: `${activeCutout.behindText.yPct}%`,
                        opacity: activeCutout.behindText.opacity,
                        transform: 'translate(-50%, -50%)',
                      }}
                      className="absolute flex items-center justify-center pointer-events-none select-none overflow-visible"
                    >
                      <span
                        style={{
                          fontFamily: `'${activeCutout.behindText.fontFamily}', sans-serif`,
                          color: activeCutout.behindText.color,
                          fontSize: `${Math.round(
                            activeCutout.behindText.fontSizePct * (isPortraitOrSquare ? 1.5 : 2.15)
                          )}px`,
                          letterSpacing: `${activeCutout.behindText.letterSpacingEm}em`,
                          lineHeight: 0.9,
                        }}
                        className="font-extrabold uppercase whitespace-nowrap drop-shadow-2xl"
                      >
                        {activeCutout.behindText.text}
                      </span>
                    </div>
                  )}

                  {/* Layer 3: Foreground True Alpha-Segmented Subject Cutout (zero rectangular box or halo) */}
                  {isIsolationActive && resolvedCutoutUrl && (
                    <img
                      src={resolvedCutoutUrl}
                      alt="Isolated foreground subject cutout"
                      className="absolute inset-0 w-full h-full object-cover pointer-events-none"
                      style={{
                        transform: `scale(${kf.zoom}) translate(${kf.panX}%, ${kf.panY}%)`,
                        filter: 'drop-shadow(0 4px 16px rgba(0,0,0,0.55))',
                      }}
                    />
                  )}

                  {isIsolationActive && showStageGuides &&
                    activeClip?.focalSubjects.map((subj) => (
                      <div
                        key={subj.id}
                        style={{ left: `${subj.xPct}%`, top: `${subj.yPct}%` }}
                        className={`absolute -translate-x-1/2 -translate-y-1/2 px-2 py-0.5 rounded text-[10px] font-medium pointer-events-none border ${
                          subj.mentionedInVo
                            ? 'bg-[#0A0B0D]/80 border-[#F5B451] text-[#F5B451]'
                            : 'bg-[#0A0B0D]/70 border-[#7C93A6]/50 text-[#7C93A6]'
                        }`}
                      >
                        {subj.label}
                      </div>
                    ))}
                </>
              )}

              {/* Reference Video Stage FX: Warm Gold Glow, Sparkle Dust Particles, Radial Halo */}
              {activeClip?.stageFx?.warmGlow && (
                <div
                  className="absolute inset-0 pointer-events-none"
                  style={{
                    background:
                      'radial-gradient(circle at 50% 35%, rgba(245, 180, 81, 0.28) 0%, rgba(245, 180, 81, 0.06) 52%, transparent 80%)',
                    mixBlendMode: 'screen',
                  }}
                />
              )}
              {activeClip?.stageFx?.radialVignette && (
                <div
                  className="absolute inset-0 pointer-events-none"
                  style={{
                    background:
                      'radial-gradient(circle at 50% 48%, rgba(255,255,255,0.12) 40%, rgba(10,11,13,0.48) 100%)',
                  }}
                />
              )}
              {activeClip?.stageFx?.sparkleParticles && (
                <svg
                  className="absolute inset-0 w-full h-full pointer-events-none opacity-80"
                  viewBox="0 0 640 360"
                  fill="none"
                  aria-hidden="true"
                >
                  {[
                    [82, 54, 3],
                    [156, 118, 2],
                    [264, 46, 3.5],
                    [390, 92, 2.5],
                    [518, 62, 3],
                    [564, 168, 2.5],
                    [110, 240, 2],
                    [448, 250, 3],
                    [210, 290, 2],
                  ].map(([cx, cy, r], idx) => (
                    <circle
                      key={idx}
                      cx={cx}
                      cy={cy}
                      r={r}
                      fill={idx % 2 === 0 ? '#F5B451' : '#EDF4F6'}
                      opacity={0.75}
                    />
                  ))}
                </svg>
              )}
            </div>
          ) : (
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-6">
              <p className="text-xs font-semibold text-[#EDF4F6]">Blank Project Ready</p>
              <p className="text-[11px] text-[#7C93A6] mt-1">
                Open the Media tab to upload clips, folders, or full-day footage.
              </p>
            </div>
          )}

          {/* Customizable Motion Overlays Layer */}
          {activeOverlays.map((ov) => {
            const ovLogo = ov.logoUrl || activeChannel?.logoDataUrl;
            const ovHandle = ov.handleText || activeChannel?.channelName || '@VocalSnap';
            const ovCreator = ov.creatorName || activeChannel?.name || 'VocalSnap Creator';
            const ovAccent = ov.accentColor || '#F5B451';
            const isSelected = selectedOverlayId === ov.id;

            if (ov.kind === 'split-comparison-banner') {
              return (
                <button
                  key={ov.id}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectOverlay?.(ov.id);
                  }}
                  style={{ top: `${ov.yPct}%`, transform: `translateY(-50%) scale(${ov.scale})` }}
                  className={`absolute inset-x-0 z-30 ${
                    isPortraitOrSquare ? 'py-1.5 px-2.5' : 'py-2 px-4'
                  } bg-white/92 backdrop-blur-sm border-y-2 shadow-xl flex items-center justify-center cursor-pointer transition-transform ${
                    isSelected ? 'border-[#F5B451]' : 'border-[#252A34]/30'
                  }`}
                >
                  <span
                    className={`font-display ${
                      isPortraitOrSquare ? 'text-xs' : 'text-sm sm:text-base'
                    } font-extrabold tracking-wide uppercase text-[#14171D] truncate max-w-full`}
                  >
                    {ov.label}
                  </span>
                </button>
              );
            }

            return (
              <button
                key={ov.id}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectOverlay?.(ov.id);
                }}
                style={{
                  left: `${ov.xPct}%`,
                  top: `${ov.yPct}%`,
                  transform: `translate(-50%, -50%) scale(${ov.scale})`,
                }}
                className={`absolute z-30 max-w-[94%] cursor-pointer text-left transition-transform ${
                  isSelected ? 'ring-2 ring-[#7FE3F0] rounded-xl' : ''
                }`}
              >
                {ov.kind === 'subscribe-cta' && (
                  <div
                    className={`${
                      isPortraitOrSquare ? 'px-2 py-1 gap-1' : 'px-3 py-1.5 gap-2'
                    } max-w-full rounded-full bg-[#0A0B0D]/90 border border-[#252A34] text-white text-xs font-bold shadow-xl flex items-center`}
                  >
                    {ovLogo && (
                      <img
                        src={ovLogo}
                        alt={ovCreator}
                        className={`${isPortraitOrSquare ? 'w-4 h-4' : 'w-5 h-5'} rounded-full object-cover shrink-0`}
                      />
                    )}
                    <div className="leading-tight min-w-0 pr-0.5">
                      <div
                        className={`${
                          isPortraitOrSquare ? 'text-[9px] max-w-[74px]' : 'text-[11px] max-w-[140px]'
                        } font-semibold text-[#EDF4F6] truncate`}
                      >
                        {ovCreator}
                      </div>
                      {!isPortraitOrSquare && (
                        <div className="text-[9px] text-[#7C93A6] truncate max-w-[140px]">{ovHandle}</div>
                      )}
                    </div>
                    <span
                      style={{ backgroundColor: ovAccent }}
                      className={`${
                        isPortraitOrSquare ? 'px-1.5 py-0.5 text-[8px]' : 'px-2.5 py-1 text-[10px]'
                      } rounded-full font-extrabold text-white shrink-0`}
                    >
                      {ov.label}
                    </span>
                    <span
                      className={`bg-white/15 ${
                        isPortraitOrSquare ? 'px-1 py-0.5 text-[8px]' : 'px-1.5 py-0.5 text-[9px]'
                      } rounded text-[#F5B451] shrink-0`}
                    >
                      {ov.badgeText || 'BELL ON'}
                    </span>
                  </div>
                )}

                {ov.kind === 'like-bell' && (
                  <div
                    className={`${
                      isPortraitOrSquare ? 'px-2 py-1 gap-1' : 'px-3 py-1.5 gap-2'
                    } max-w-full rounded-full bg-[#14171D]/95 border border-[#252A34] text-xs font-bold shadow-xl flex items-center`}
                  >
                    {ovLogo && (
                      <img
                        src={ovLogo}
                        alt={ovCreator}
                        className={`${isPortraitOrSquare ? 'w-4 h-4' : 'w-5 h-5'} rounded-full object-cover shrink-0`}
                      />
                    )}
                    <span
                      style={{ color: ovAccent }}
                      className={`${isPortraitOrSquare ? 'text-[9px]' : 'text-xs'} font-extrabold truncate`}
                    >
                      👍 {ov.label}
                    </span>
                    {!isPortraitOrSquare && (
                      <span className="text-[10px] text-[#EDF4F6] truncate max-w-[110px]">{ovHandle}</span>
                    )}
                    <span
                      style={{ backgroundColor: ovAccent }}
                      className={`${
                        isPortraitOrSquare ? 'px-1 py-0.5 text-[8px]' : 'px-1.5 py-0.5 text-[9px]'
                      } rounded text-[#0A0B0D] font-extrabold shrink-0`}
                    >
                      {ov.badgeText || '+10K'}
                    </span>
                  </div>
                )}

                {ov.kind === 'follow-handle' && (
                  <div
                    className={`${
                      isPortraitOrSquare ? 'px-2 py-0.5 gap-1' : 'px-2.5 py-1 gap-1.5'
                    } max-w-full rounded-lg bg-[#0A0B0D]/75 border border-white/15 backdrop-blur-sm shadow-lg flex items-center`}
                  >
                    {ovLogo ? (
                      <img src={ovLogo} alt={ovHandle} className="w-4 h-4 rounded-full object-cover shrink-0" />
                    ) : (
                      <span
                        style={{ backgroundColor: ovAccent }}
                        className="w-4 h-4 rounded flex items-center justify-center text-[8px] font-black text-[#0A0B0D] shrink-0"
                      >
                        {ov.badgeText || 'IG'}
                      </span>
                    )}
                    <span
                      className={`${
                        isPortraitOrSquare ? 'text-[9px]' : 'text-[11px]'
                      } font-bold tracking-wide text-[#EDF4F6] truncate`}
                    >
                      {ovHandle}
                    </span>
                  </div>
                )}

                {ov.kind === 'lower-third' && (
                  <div
                    style={{ borderColor: ovAccent }}
                    className={`${
                      isPortraitOrSquare ? 'px-2.5 py-1 gap-1.5' : 'px-3.5 py-2 gap-2.5'
                    } max-w-full rounded-lg bg-[#0A0B0D]/88 border backdrop-blur-sm flex items-center shadow-xl`}
                  >
                    {ovLogo && (
                      <img
                        src={ovLogo}
                        alt={ovCreator}
                        className={`${isPortraitOrSquare ? 'w-5 h-5' : 'w-7 h-7'} rounded-full object-cover shrink-0`}
                      />
                    )}
                    <div className="min-w-0">
                      <div
                        className={`${
                          isPortraitOrSquare ? 'text-[10px]' : 'text-xs'
                        } font-bold text-[#EDF4F6] truncate`}
                      >
                        {ov.label || ovCreator}
                      </div>
                      <div
                        style={{ color: ovAccent }}
                        className={`${isPortraitOrSquare ? 'text-[8px]' : 'text-[10px]'} font-medium truncate`}
                      >
                        {ov.subtitle || ovHandle}
                      </div>
                    </div>
                  </div>
                )}

                {ov.kind === 'arrow-callout' && (
                  <div
                    style={{ backgroundColor: ovAccent }}
                    className={`${
                      isPortraitOrSquare ? 'px-2 py-0.5 text-[9px]' : 'px-2.5 py-1 text-[11px]'
                    } rounded text-[#0A0B0D] font-bold shadow-lg truncate max-w-full`}
                  >
                    ↗ {ov.label}
                  </div>
                )}

                {ov.kind === 'emoji-sticker' && (
                  <div className="flex flex-col items-center gap-0.5 select-none pointer-events-none">
                    <span
                      className={`${
                        isPortraitOrSquare ? 'text-4xl' : 'text-5xl'
                      } leading-none drop-shadow-[0_6px_14px_rgba(0,0,0,0.65)]`}
                    >
                      {ov.label}
                    </span>
                    {ov.subtitle && (
                      <span className="px-2 py-0.5 rounded bg-[#0A0B0D]/80 border border-[#252A34] text-[9px] font-semibold text-[#EDF4F6] whitespace-nowrap">
                        {ov.subtitle}
                      </span>
                    )}
                  </div>
                )}
              </button>
            );
          })}

          {/* Auto-Captions Overlay (Shorts Pop-Up Word vs YouTube Classic Subtitle) */}
          {activeCaption && (
            <div
              style={{
                top: `${
                  isPortraitOrSquare && activeOverlays.some((o) => o.kind === 'split-comparison-banner')
                    ? Math.max(82, project.captionStyle.positionY)
                    : project.captionStyle.positionY
                }%`,
              }}
              className={`absolute ${
                isPortraitOrSquare ? 'inset-x-2' : 'inset-x-4'
              } -translate-y-1/2 z-20 flex justify-center pointer-events-none`}
            >
              {project.captionStyle.mode === 'shorts-popup' ? (
                <div
                  className={`${
                    isPortraitOrSquare ? 'px-2 py-1 max-w-[95%]' : 'px-3.5 py-1.5 max-w-[88%]'
                  } rounded-lg bg-black/65 backdrop-blur-xs text-center`}
                >
                  <div
                    className={`flex flex-wrap justify-center ${
                      isPortraitOrSquare ? 'gap-x-1.5 gap-y-0.5 leading-snug' : 'gap-x-2.5 gap-y-1 leading-tight'
                    }`}
                  >
                    {activeCaption.words.map((w, wi) => {
                      const activeWord = playheadMs >= w.startMs && playheadMs <= w.endMs;
                      const fontSize = isPortraitOrSquare
                        ? Math.max(11, Math.round(project.captionStyle.fontSizePx * 0.44))
                        : Math.max(14, Math.round(project.captionStyle.fontSizePx * 0.6));
                      return (
                        <span
                          key={`${w.text}-${wi}`}
                          style={{
                            fontFamily: project.captionStyle.customFontName || project.captionStyle.fontFamily,
                            fontSize: `${fontSize}px`,
                            color: activeWord ? project.captionStyle.highlightColor : project.captionStyle.textColor,
                            transform: activeWord ? `scale(${project.captionStyle.popScale})` : 'scale(1)',
                            textShadow: `0 2px ${project.captionStyle.shadowBlur}px ${project.captionStyle.outlineColor}`,
                          }}
                          className="inline-block px-0.5 font-extrabold transition-transform duration-100"
                        >
                          {w.text}
                        </span>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div
                  className={`${
                    isPortraitOrSquare ? 'px-2.5 py-1 max-w-[95%]' : 'px-4 py-1.5 max-w-[88%]'
                  } rounded bg-black/80 text-center`}
                >
                  <span
                    style={{
                      fontFamily: project.captionStyle.customFontName || project.captionStyle.fontFamily,
                      fontSize: `${
                        isPortraitOrSquare
                          ? Math.max(10, Math.round(project.captionStyle.fontSizePx * 0.38))
                          : Math.max(13, Math.round(project.captionStyle.fontSizePx * 0.58))
                      }px`,
                      color: project.captionStyle.textColor,
                    }}
                    className="font-medium leading-snug"
                  >
                    {activeCaption.text}
                  </span>
                </div>
              )}
            </div>
          )}

          {/* Safe-Zone Guides Overlay */}
          {project.captionStyle.showSafeZones !== 'none' && (
            <div className="absolute inset-0 pointer-events-none z-20 border-2 border-dashed border-[#7FE3F0]/50">
              <div className="absolute right-2 top-16 bottom-20 w-11 rounded border border-[#FF4D57]/60 bg-[#FF4D57]/10 flex items-center justify-center text-[9px] text-[#FF4D57] [writing-mode:vertical-rl]">
                {project.captionStyle.showSafeZones.toUpperCase()} UI
              </div>
              <div className="absolute inset-x-3 bottom-3 h-12 rounded border border-[#FF4D57]/60 bg-[#FF4D57]/10 flex items-center justify-center text-[10px] text-[#FF4D57]">
                Bottom UI Safe-Zone Guard
              </div>
            </div>
          )}

          {/* Top-Corner Circular Channel Logo + Channel Name Badge (kept clear of bottom captions) */}
          {activeChannel &&
            project.clips.length > 0 &&
            !activeOverlays.some((o) => o.kind === 'follow-handle' || o.kind === 'subscribe-cta') && (
            <div
              className={`absolute top-3 z-20 flex items-center gap-2 px-2 py-1 rounded-full bg-[#0A0B0D]/80 border border-[#252A34] backdrop-blur-sm pointer-events-none ${
                activeChannel.badgeCorner === 'bottom-left' ? 'left-3' : 'right-3'
              }`}
            >
              <img
                src={activeChannel.logoDataUrl}
                alt={activeChannel.channelName}
                className="w-6 h-6 rounded-full object-cover"
              />
              <span className="text-[11px] font-semibold text-[#EDF4F6] pr-1">
                {activeChannel.channelName}
              </span>
            </div>
          )}

          {/* Interactive react-konva Spatial Canvas Stage (Double-Click #F5B451 Boxes, Composite Drag, Safe Zones) */}
          <SpatialKonvaOverlay
            width={490}
            height={276}
            pins={showStageGuides ? project.reviewPins.filter((p) => Math.abs(p.timestampMs - playheadMs) < 1800) : []}
            safeZone={project.captionStyle.showSafeZones}
            compositeScene={activeClip?.compositeScene}
            spatialBox={spatialBox}
            onUpdateCompositeLayerPos={(layerId, xPct, yPct) => {
              if (!activeClip?.compositeScene) return;
              onUpdateClip(activeClip.id, {
                compositeScene: {
                  ...activeClip.compositeScene,
                  layers: activeClip.compositeScene.layers.map((l) =>
                    l.id === layerId ? { ...l, xPct, yPct } : l
                  ),
                },
              });
            }}
            onDoubleClickStage={(xPct, yPct) => {
              setSpatialBox({
                xPct: Math.max(8, Math.min(76, xPct - 11)),
                yPct: Math.max(8, Math.min(74, yPct - 11)),
                wPct: 22,
                hPct: 22,
                instruction: 'not blended properly—feather cutout edges',
                previewApplied: false,
              });
            }}
          />

          {/* Bottom-Right Live Preview Corner VocalSnap Watermark Logo matching Screenshot 2 */}
          <div className="absolute bottom-2.5 right-2.5 z-20 pointer-events-none opacity-85">
            <VocalSnapLogo size={28} glow />
          </div>

          {/* Anchored Accept Fix / Undo Popover for Spatial Canvas Comment Box */}
          {spatialBox && (
            <div
              style={{
                left: `${Math.min(46, Math.max(4, spatialBox.xPct))}%`,
                top: `${
                  spatialBox.yPct > 35
                    ? Math.max(4, spatialBox.yPct - 42)
                    : Math.min(42, spatialBox.yPct + spatialBox.hPct + 2)
                }%`,
              }}
              onClick={(e) => e.stopPropagation()}
              className="absolute z-40 w-72 bg-[#14171D] border border-[#F5B451] rounded-lg p-2.5 shadow-2xl"
            >
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-semibold text-[#F5B451]">
                  Spatial Box @ {formatTimecode(playheadMs, project.fps)}
                </span>
                <button
                  type="button"
                  onClick={() => setSpatialBox(null)}
                  aria-label="Close Spatial Box"
                  className="text-[#7C93A6] hover:text-[#EDF4F6]"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="flex flex-wrap gap-1 mb-2">
                {['Feather cutout edges', 'Blur background crowd'].map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => applySpatialPreviewFix(chip, false)}
                    className="text-[10px] px-2 py-0.5 rounded bg-[#0A0B0D] border border-[#252A34] text-[#EDF4F6] hover:border-[#F5B451]"
                  >
                    {chip}
                  </button>
                ))}
              </div>
              <input
                type="text"
                value={spatialBox.instruction}
                onChange={(e) => setSpatialBox({ ...spatialBox, instruction: e.target.value })}
                className="w-full bg-[#0A0B0D] border border-[#252A34] rounded px-2 py-1 text-xs text-[#EDF4F6] mb-2"
              />
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setSpatialBox(null)}
                  className="px-2.5 py-1 rounded bg-[#0A0B0D] border border-[#252A34] text-[#7C93A6] hover:text-[#EDF4F6] text-[11px] font-medium"
                >
                  Undo
                </button>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => applySpatialPreviewFix(spatialBox.instruction, false)}
                    className="px-2.5 py-1 rounded bg-[#7FE3F0]/20 text-[#7FE3F0] text-[11px] font-semibold"
                  >
                    Preview
                  </button>
                  <button
                    type="button"
                    onClick={() => applySpatialPreviewFix(spatialBox.instruction, true)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#F5B451] text-[#0A0B0D] text-[11px] font-semibold"
                  >
                    <Check className="w-3 h-3" />
                    Accept Fix
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Pro Transport & Clip Isolation Bar (inspired by clean DAW/NLE controls) */}
      <div className="space-y-2 pt-1">
        <div className="flex flex-wrap items-center justify-between gap-2 bg-[#0A0B0D] border border-[#252A34] rounded-lg px-2.5 py-1.5">
          {/* Timecode Cluster */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onSeek(Math.max(0, playheadMs - 1000))}
              aria-label="Step Back 1 Second"
              className="p-1 rounded text-[#7C93A6] hover:text-[#EDF4F6]"
            >
              <ChevronsLeft className="w-3.5 h-3.5" />
            </button>
            <span className="font-timecode text-xs text-[#EDF4F6] px-1.5 py-0.5 rounded bg-[#14171D] border border-[#252A34]">
              {formatTimecode(playheadMs, project.fps)}
            </span>
            <button
              type="button"
              onClick={() => onSeek(playheadMs + 1000)}
              aria-label="Step Forward 1 Second"
              className="p-1 rounded text-[#7C93A6] hover:text-[#EDF4F6]"
            >
              <ChevronsRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Center Transport Controls */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onSeek(0)}
              aria-label="Jump to Start"
              className="p-1.5 rounded border border-[#252A34] bg-[#14171D] text-[#7C93A6] hover:text-[#EDF4F6]"
            >
              <SkipBack className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={onTogglePlay}
              aria-label={isPlaying ? 'Pause Playback' : 'Play Timeline'}
              className="inline-flex items-center gap-1.5 px-4 py-1 rounded-md bg-[#F5B451] text-[#0A0B0D] text-xs font-semibold hover:bg-[#f7c26d]"
            >
              {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 fill-current" />}
              <span>{isPlaying ? 'Pause' : 'Play'}</span>
            </button>
            <button
              type="button"
              onClick={() => onSeek(activeClip ? activeClip.endMs + 100 : playheadMs + 2000)}
              aria-label="Next Clip"
              className="p-1.5 rounded border border-[#252A34] bg-[#14171D] text-[#7C93A6] hover:text-[#EDF4F6]"
            >
              <SkipForward className="w-3.5 h-3.5" />
            </button>
            {shuttleSpeed !== 1 && isPlaying && (
              <span className="font-timecode text-[11px] text-[#7FE3F0] pl-1">{shuttleSpeed}x</span>
            )}
          </div>

          {/* Solo / Mute VO & Fit Screen */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() =>
                onToggleAudioMonitor(project.audio.monitorMode === 'solo-vo' ? 'all' : 'solo-vo')
              }
              className={`inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium border transition-colors ${
                project.audio.monitorMode === 'solo-vo'
                  ? 'bg-[#7FE3F0]/15 border-[#7FE3F0] text-[#7FE3F0]'
                  : 'bg-[#14171D] border-[#252A34] text-[#7C93A6] hover:text-[#EDF4F6]'
              }`}
            >
              <Volume2 className="w-3 h-3" />
              Solo VO
            </button>
            <button
              type="button"
              onClick={() =>
                onToggleAudioMonitor(project.audio.monitorMode === 'mute-vo' ? 'all' : 'mute-vo')
              }
              className={`inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium border transition-colors ${
                project.audio.monitorMode === 'mute-vo'
                  ? 'bg-[#FF4D57]/15 border-[#FF4D57] text-[#FF4D57]'
                  : 'bg-[#14171D] border-[#252A34] text-[#7C93A6] hover:text-[#EDF4F6]'
              }`}
            >
              <VolumeX className="w-3 h-3" />
              Mute VO
            </button>
          </div>
        </div>

        {/* Clip Isolation Quick-Actions Bar */}
        {activeClip && !activeClip.isGap && (
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <div className="flex flex-wrap items-center gap-1.5">
              {onOpenCutoutModal && (
                <button
                  type="button"
                  onClick={onOpenCutoutModal}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-[#F5B451]/60 bg-[#F5B451]/10 text-[#F5B451] font-medium hover:bg-[#F5B451] hover:text-[#0A0B0D] transition-colors"
                >
                  <Crop className="w-3 h-3" />
                  Crop &amp; BG Remove
                </button>
              )}
              {onQuickApplyIsolation && (
                <>
                  <button
                    type="button"
                    onClick={() => onQuickApplyIsolation('depth-blur')}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md border font-medium transition-colors ${
                      activeCutout?.enabled && activeCutout.isolationEffect === 'depth-blur'
                        ? 'border-[#7FE3F0] bg-[#7FE3F0]/15 text-[#7FE3F0]'
                        : 'border-[#252A34] bg-[#0A0B0D] text-[#7C93A6] hover:text-[#EDF4F6]'
                    }`}
                  >
                    <Focus className="w-3 h-3" />
                    Wolf Depth Blur
                  </button>
                  <button
                    type="button"
                    onClick={() => onQuickApplyIsolation('bw-color-pop')}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md border font-medium transition-colors ${
                      activeCutout?.enabled && activeCutout.isolationEffect === 'bw-color-pop'
                        ? 'border-[#F5B451] bg-[#F5B451]/15 text-[#F5B451]'
                        : 'border-[#252A34] bg-[#0A0B0D] text-[#7C93A6] hover:text-[#EDF4F6]'
                    }`}
                  >
                    <Palette className="w-3 h-3" />
                    FOCUS B&amp;W Pop
                  </button>
                </>
              )}
            </div>
            <button
              type="button"
              onClick={() => onSeek(activeClip.startMs + 100)}
              aria-label="Reset Playhead to Clip Start"
              className="inline-flex items-center gap-1 text-[#7C93A6] hover:text-[#EDF4F6]"
            >
              <RotateCcw className="w-3 h-3" />
              Clip Start
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
