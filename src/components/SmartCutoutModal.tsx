import React, { useEffect, useRef, useState } from 'react';
import {
  Brush,
  Crop,
  Eraser,
  Layers,
  RotateCcw,
  Scissors,
  Sparkles,
  Type,
  Wand2,
  X,
} from 'lucide-react';
import {
  clampCropBox,
  createDefaultCutoutConfig,
  extractSmartCutoutPng,
} from '../engines/subjectMatteEngine';
import { formatTimecode } from '../engines/timelineEngine';
import type {
  CutoutBrushStroke,
  CutoutIsolationEffect,
  SubjectCutoutConfig,
  VideoClip,
} from '../types/studio';

interface SmartCutoutModalProps {
  open: boolean;
  clip: VideoClip | undefined;
  imageUrl: string;
  fps: 30 | 60;
  onClose: () => void;
  onApply: (clipId: string, config: SubjectCutoutConfig) => void;
}

export const SmartCutoutModal: React.FC<SmartCutoutModalProps> = ({
  open,
  clip,
  imageUrl,
  fps,
  onClose,
  onApply,
}) => {
  const [step, setStep] = useState<'crop' | 'matte' | 'effects'>('crop');
  const [cfg, setCfg] = useState<SubjectCutoutConfig>(() =>
    clip?.subjectCutout ?? createDefaultCutoutConfig(clip?.startMs ?? 0, clip?.endMs ?? 4000)
  );
  const [brushMode, setBrushMode] = useState<'none' | 'keep' | 'erase'>('none');
  const [processing, setProcessing] = useState(false);

  const cropStageRef = useRef<HTMLDivElement | null>(null);
  const dragStartRef = useRef<{ xPct: number; yPct: number } | null>(null);

  useEffect(() => {
    if (!open || !clip) return;
    setCfg(clip.subjectCutout ?? createDefaultCutoutConfig(clip.startMs, clip.endMs));
    setStep('crop');
    setBrushMode('none');
  }, [open, clip?.id]);

  // Run true pixel-level crop + connected border background removal whenever parameters change
  const runExtraction = async (targetCfg: SubjectCutoutConfig) => {
    if (!imageUrl) return;
    setProcessing(true);
    const dataUrl = await extractSmartCutoutPng(imageUrl, targetCfg);
    setProcessing(false);
    if (dataUrl) {
      setCfg((prev) => ({
        ...prev,
        enabled: true,
        cutoutDataUrl: dataUrl,
      }));
    }
  };

  if (!open || !clip) return null;

  const handleCropPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!cropStageRef.current) return;
    const rect = cropStageRef.current.getBoundingClientRect();
    const xPct = Math.max(0, Math.min(96, ((e.clientX - rect.left) / rect.width) * 100));
    const yPct = Math.max(0, Math.min(96, ((e.clientY - rect.top) / rect.height) * 100));
    dragStartRef.current = { xPct, yPct };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleCropPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragStartRef.current || !cropStageRef.current) return;
    const rect = cropStageRef.current.getBoundingClientRect();
    const curX = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100));
    const curY = Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100));
    const x0 = Math.min(dragStartRef.current.xPct, curX);
    const y0 = Math.min(dragStartRef.current.yPct, curY);
    const w = Math.max(10, Math.abs(curX - dragStartRef.current.xPct));
    const h = Math.max(10, Math.abs(curY - dragStartRef.current.yPct));
    setCfg((prev) => ({
      ...prev,
      cropBox: clampCropBox({ xPct: x0, yPct: y0, wPct: w, hPct: h }),
    }));
  };

  const handleCropPointerUp = () => {
    dragStartRef.current = null;
  };

  const handleBrushClick = async (e: React.MouseEvent<HTMLDivElement>) => {
    if (brushMode === 'none') return;
    const rect = e.currentTarget.getBoundingClientRect();
    const xPct = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100));
    const yPct = Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100));
    const stroke: CutoutBrushStroke = {
      xPct: Math.round(xPct),
      yPct: Math.round(yPct),
      radiusPct: 5,
      mode: brushMode,
    };
    const nextCfg = {
      ...cfg,
      brushStrokes: [...(cfg.brushStrokes ?? []), stroke],
    };
    setCfg(nextCfg);
    await runExtraction(nextCfg);
  };

  const setPresetMode = async (mode: CutoutIsolationEffect, presetWord?: 'FOCUS' | 'aim high') => {
    const nextCfg: SubjectCutoutConfig = {
      ...cfg,
      enabled: mode !== 'none',
      isolationEffect: mode,
      blurStrength: mode === 'depth-blur' || mode === 'bw-depth-blur' ? Math.max(12, cfg.blurStrength) : 0,
      behindText: presetWord
        ? {
            ...cfg.behindText,
            enabled: true,
            text: presetWord,
            startMs: clip.startMs,
            endMs: clip.endMs,
            fontFamily: presetWord === 'FOCUS' ? 'Oswald' : 'Plus Jakarta Sans',
            color: presetWord === 'FOCUS' ? '#D81E1E' : '#FFFFFF',
            fontSizePct: presetWord === 'FOCUS' ? 38 : 24,
            xPct: Math.min(72, Math.max(28, Math.round(cfg.cropBox.xPct + cfg.cropBox.wPct / 2))),
            yPct: presetWord === 'FOCUS' ? 40 : 28,
            letterSpacingEm: presetWord === 'FOCUS' ? 0.03 : -0.02,
          }
        : cfg.behindText,
    };
    setCfg(nextCfg);
    if (!nextCfg.cutoutDataUrl) {
      await runExtraction(nextCfg);
    }
  };

  const bgFilterCss = (() => {
    const parts: string[] = [];
    if (cfg.isolationEffect === 'bw-color-pop' || cfg.isolationEffect === 'bw-depth-blur') {
      parts.push(`grayscale(100%) contrast(${cfg.bwContrast}%) brightness(0.88)`);
    }
    if (cfg.isolationEffect === 'depth-blur' || cfg.isolationEffect === 'bw-depth-blur') {
      parts.push(`blur(${cfg.blurStrength}px)`);
    }
    return parts.join(' ') || undefined;
  })();

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-3 md:p-6"
      role="dialog"
      aria-label="Smart Crop, Background Removal & Depth FX"
    >
      <div className="w-full max-w-5xl bg-[#14171D] border border-[#252A34] rounded-xl overflow-hidden flex flex-col max-h-[92vh] shadow-2xl">
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-[#252A34] flex items-center justify-between gap-4 bg-[#0A0B0D]">
          <div className="flex items-center gap-2.5">
            <Scissors className="w-4 h-4 text-[#F5B451]" />
            <div>
              <h2 className="font-display text-sm font-semibold text-[#EDF4F6]">
                Smart Crop → Background Remover → Depth &amp; B&amp;W Color-Pop
              </h2>
              <p className="text-[11px] text-[#7C93A6]">
                Clip #{clip.indexNumber} · {clip.title} ({formatTimecode(clip.startMs, fps)} – {formatTimecode(clip.endMs, fps)})
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Smart Cutout Studio"
            className="p-1.5 rounded-lg border border-[#252A34] text-[#7C93A6] hover:text-[#EDF4F6]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 3-Step Workflow Tabs */}
        <div className="px-5 py-2.5 border-b border-[#252A34] bg-[#0A0B0D]/60 flex flex-wrap items-center gap-2">
          {[
            { id: 'crop', label: '1. Crop Subject Area', Icon: Crop },
            { id: 'matte', label: '2. Remove Background (Alpha Cutout)', Icon: Layers },
            { id: 'effects', label: '3. Depth Blur, FOCUS B&W & Timestamp Text', Icon: Type },
          ].map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              onClick={async () => {
                const nextStep = id as typeof step;
                setStep(nextStep);
                if (nextStep !== 'crop' && !cfg.cutoutDataUrl) {
                  await runExtraction(cfg);
                }
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                step === id
                  ? 'bg-[#F5B451] text-[#0A0B0D] font-semibold'
                  : 'bg-[#14171D] border border-[#252A34] text-[#7C93A6] hover:text-[#EDF4F6]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {label}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="p-5 grid grid-cols-1 lg:grid-cols-12 gap-5 overflow-y-auto flex-1">
          {/* Left Stage Canvas */}
          <div className="lg:col-span-7 space-y-3">
            {step === 'crop' && (
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs text-[#7C93A6]">
                  <span>Drag a tight box around the person or subject you want cut out:</span>
                  <span className="font-timecode text-[#F5B451]">
                    {cfg.cropBox.wPct}% × {cfg.cropBox.hPct}%
                  </span>
                </div>
                <div
                  ref={cropStageRef}
                  onPointerDown={handleCropPointerDown}
                  onPointerMove={handleCropPointerMove}
                  onPointerUp={handleCropPointerUp}
                  className="relative aspect-video w-full rounded-lg overflow-hidden border border-[#252A34] bg-[#0A0B0D] select-none cursor-crosshair"
                >
                  <img
                    src={imageUrl}
                    alt="Original frame for cropping"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover pointer-events-none"
                  />
                  {/* Darkened exterior crop scrim */}
                  <div
                    style={{
                      left: `${cfg.cropBox.xPct}%`,
                      top: `${cfg.cropBox.yPct}%`,
                      width: `${cfg.cropBox.wPct}%`,
                      height: `${cfg.cropBox.hPct}%`,
                      boxShadow: '0 0 0 9999px rgba(10, 11, 13, 0.68)',
                    }}
                    className="absolute border-2 border-[#F5B451] pointer-events-none"
                  >
                    <span className="absolute -top-6 left-0 px-2 py-0.5 rounded bg-[#F5B451] text-[#0A0B0D] text-[10px] font-semibold">
                      Crop Area (ROI)
                    </span>
                  </div>
                </div>
              </div>
            )}

            {step === 'matte' && (
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs text-[#7C93A6]">
                  <span>Transparent Alpha Cutout (background removed inside crop):</span>
                  <span className="text-[#7FE3F0]">
                    {processing ? 'Extracting silhouette...' : 'Checkerboard = Transparent'}
                  </span>
                </div>
                <div
                  onClick={handleBrushClick}
                  className={`relative aspect-video w-full rounded-lg overflow-hidden border border-[#252A34] select-none ${
                    brushMode !== 'none' ? 'cursor-crosshair' : ''
                  }`}
                  style={{
                    backgroundImage:
                      'linear-gradient(45deg, #1B1F27 25%, transparent 25%), linear-gradient(-45deg, #1B1F27 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #1B1F27 75%), linear-gradient(-45deg, transparent 75%, #1B1F27 75%)',
                    backgroundSize: '20px 20px',
                    backgroundPosition: '0 0, 0 10px, 10px -10px, -10px 0px',
                    backgroundColor: '#0A0B0D',
                  }}
                >
                  {cfg.cutoutDataUrl ? (
                    <img
                      src={cfg.cutoutDataUrl}
                      alt="Extracted foreground alpha cutout"
                      className="absolute inset-0 w-full h-full object-cover pointer-events-none"
                    />
                  ) : (
                    <div className="absolute inset-0 flex items-center justify-center text-xs text-[#7C93A6]">
                      Click &quot;Remove Background Now&quot; on the right to isolate the subject
                    </div>
                  )}
                </div>
              </div>
            )}

            {step === 'effects' && (
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs text-[#7C93A6]">
                  <span>3-Layer Final Composite Preview (Background → Text → Cutout):</span>
                  <span className="font-timecode text-[#F5B451]">{cfg.isolationEffect}</span>
                </div>
                <div className="relative aspect-video w-full rounded-lg overflow-hidden border border-[#252A34] bg-[#0A0B0D]">
                  {/* Layer 1: Background Plate */}
                  <img
                    src={imageUrl}
                    alt="Processed background plate"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover scale-105"
                    style={{ filter: bgFilterCss }}
                  />
                  {/* Layer 2: Behind-Subject Display Text */}
                  {cfg.behindText.enabled && cfg.behindText.text.trim() && (
                    <div
                      style={{
                        left: `${cfg.behindText.xPct ?? 50}%`,
                        top: `${cfg.behindText.yPct}%`,
                        opacity: cfg.behindText.opacity,
                        transform: 'translate(-50%, -50%)',
                      }}
                      className="absolute flex items-center justify-center pointer-events-none select-none overflow-visible"
                    >
                      <span
                        style={{
                          fontFamily: `'${cfg.behindText.fontFamily}', sans-serif`,
                          color: cfg.behindText.color,
                          fontSize: `${Math.round(cfg.behindText.fontSizePct * 2.4)}px`,
                          letterSpacing: `${cfg.behindText.letterSpacingEm}em`,
                          lineHeight: 0.9,
                        }}
                        className="font-extrabold uppercase whitespace-nowrap drop-shadow-xl"
                      >
                        {cfg.behindText.text}
                      </span>
                    </div>
                  )}
                  {/* Layer 3: Foreground Pixel-Removed Subject */}
                  {cfg.cutoutDataUrl && (
                    <img
                      src={cfg.cutoutDataUrl}
                      alt="Crisp isolated subject cutout"
                      className="absolute inset-0 w-full h-full object-cover pointer-events-none"
                    />
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Right Controls Column */}
          <div className="lg:col-span-5 space-y-4">
            {step === 'crop' && (
              <div className="p-4 rounded-lg bg-[#0A0B0D] border border-[#252A34] space-y-3">
                <div className="text-xs font-semibold text-[#EDF4F6]">
                  Step 1: Fine-Tune Crop Region
                </div>
                <div className="grid grid-cols-2 gap-2.5 text-[11px] text-[#7C93A6]">
                  <label>
                    Left X ({cfg.cropBox.xPct}%)
                    <input
                      type="range"
                      min={0}
                      max={80}
                      value={cfg.cropBox.xPct}
                      onChange={(e) =>
                        setCfg((p) => ({
                          ...p,
                          cropBox: clampCropBox({ ...p.cropBox, xPct: Number(e.target.value) }),
                        }))
                      }
                      className="studio-range w-full mt-1"
                    />
                  </label>
                  <label>
                    Top Y ({cfg.cropBox.yPct}%)
                    <input
                      type="range"
                      min={0}
                      max={80}
                      value={cfg.cropBox.yPct}
                      onChange={(e) =>
                        setCfg((p) => ({
                          ...p,
                          cropBox: clampCropBox({ ...p.cropBox, yPct: Number(e.target.value) }),
                        }))
                      }
                      className="studio-range w-full mt-1"
                    />
                  </label>
                  <label>
                    Width ({cfg.cropBox.wPct}%)
                    <input
                      type="range"
                      min={12}
                      max={100}
                      value={cfg.cropBox.wPct}
                      onChange={(e) =>
                        setCfg((p) => ({
                          ...p,
                          cropBox: clampCropBox({ ...p.cropBox, wPct: Number(e.target.value) }),
                        }))
                      }
                      className="studio-range w-full mt-1"
                    />
                  </label>
                  <label>
                    Height ({cfg.cropBox.hPct}%)
                    <input
                      type="range"
                      min={12}
                      max={100}
                      value={cfg.cropBox.hPct}
                      onChange={(e) =>
                        setCfg((p) => ({
                          ...p,
                          cropBox: clampCropBox({ ...p.cropBox, hPct: Number(e.target.value) }),
                        }))
                      }
                      className="studio-range w-full mt-1"
                    />
                  </label>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    await runExtraction(cfg);
                    setStep('matte');
                  }}
                  className="w-full py-2 rounded-lg bg-[#F5B451] text-[#0A0B0D] text-xs font-semibold hover:bg-[#f7c26d] inline-flex items-center justify-center gap-1.5"
                >
                  <Wand2 className="w-3.5 h-3.5" />
                  Crop &amp; Remove Background →
                </button>
              </div>
            )}

            {step === 'matte' && (
              <div className="p-4 rounded-lg bg-[#0A0B0D] border border-[#252A34] space-y-3">
                <div className="text-xs font-semibold text-[#EDF4F6]">
                  Step 2: Smart Background Removal Controls
                </div>
                <label className="block text-[11px] text-[#7C93A6]">
                  Color Tolerance ({cfg.matteThreshold})
                  <input
                    type="range"
                    min={12}
                    max={80}
                    value={cfg.matteThreshold}
                    onChange={(e) =>
                      setCfg((p) => ({ ...p, matteThreshold: Number(e.target.value) }))
                    }
                    className="studio-range w-full mt-1"
                  />
                </label>
                <label className="block text-[11px] text-[#7C93A6]">
                  Silhouette Feather ({cfg.edgeFeatherPx}px)
                  <input
                    type="range"
                    min={0}
                    max={6}
                    value={cfg.edgeFeatherPx}
                    onChange={(e) =>
                      setCfg((p) => ({ ...p, edgeFeatherPx: Number(e.target.value) }))
                    }
                    className="studio-range w-full mt-1"
                  />
                </label>
                <button
                  type="button"
                  onClick={() => runExtraction(cfg)}
                  className="w-full py-2 rounded-lg bg-[#7FE3F0] text-[#0A0B0D] text-xs font-semibold hover:opacity-90"
                >
                  {processing ? 'Processing Alpha Matte...' : 'Re-Run Background Removal'}
                </button>

                <div className="pt-2 border-t border-[#252A34] space-y-2">
                  <div className="text-[11px] text-[#7C93A6]">
                    Touch-Up Brush (click on cutout preview to restore/erase):
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setBrushMode(brushMode === 'keep' ? 'none' : 'keep')}
                      className={`flex-1 py-1.5 px-2 rounded text-[11px] font-medium border inline-flex items-center justify-center gap-1 ${
                        brushMode === 'keep'
                          ? 'border-[#34D399] bg-[#34D399]/15 text-[#34D399]'
                          : 'border-[#252A34] bg-[#14171D] text-[#7C93A6]'
                      }`}
                    >
                      <Brush className="w-3 h-3" /> Keep Subject
                    </button>
                    <button
                      type="button"
                      onClick={() => setBrushMode(brushMode === 'erase' ? 'none' : 'erase')}
                      className={`flex-1 py-1.5 px-2 rounded text-[11px] font-medium border inline-flex items-center justify-center gap-1 ${
                        brushMode === 'erase'
                          ? 'border-[#FF4D57] bg-[#FF4D57]/15 text-[#FF4D57]'
                          : 'border-[#252A34] bg-[#14171D] text-[#7C93A6]'
                      }`}
                    >
                      <Eraser className="w-3 h-3" /> Erase BG
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        const reset = { ...cfg, brushStrokes: [] };
                        setCfg(reset);
                        await runExtraction(reset);
                      }}
                      title="Reset brush strokes"
                      className="p-1.5 rounded border border-[#252A34] bg-[#14171D] text-[#7C93A6] hover:text-[#EDF4F6]"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setStep('effects')}
                  className="w-full py-2 rounded-lg bg-[#F5B451] text-[#0A0B0D] text-xs font-semibold"
                >
                  Next: Depth Blur, FOCUS B&amp;W &amp; Text →
                </button>
              </div>
            )}

            {step === 'effects' && (
              <div className="space-y-3">
                {/* 1-Click Reference Isolation Style Presets */}
                <div className="p-3.5 rounded-lg bg-[#0A0B0D] border border-[#252A34] space-y-2.5">
                  <div className="text-xs font-semibold text-[#EDF4F6] flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-[#F5B451]" />
                    Subject Isolation Effect
                  </div>
                  <div className="grid grid-cols-1 gap-1.5">
                    <button
                      type="button"
                      onClick={() => setPresetMode('depth-blur', 'aim high')}
                      className={`text-left px-3 py-2 rounded-lg border text-xs ${
                        cfg.isolationEffect === 'depth-blur'
                          ? 'border-[#7FE3F0] bg-[#7FE3F0]/15 text-[#EDF4F6]'
                          : 'border-[#252A34] bg-[#14171D] text-[#7C93A6]'
                      }`}
                    >
                      <div className="font-semibold text-[#7FE3F0]">Wolf Crowd Depth Bokeh Blur</div>
                      <div className="text-[10px]">Smooth blurred crowd background + sharp silhouette</div>
                    </button>
                    <button
                      type="button"
                      onClick={() => setPresetMode('bw-color-pop', 'FOCUS')}
                      className={`text-left px-3 py-2 rounded-lg border text-xs ${
                        cfg.isolationEffect === 'bw-color-pop'
                          ? 'border-[#F5B451] bg-[#F5B451]/15 text-[#EDF4F6]'
                          : 'border-[#252A34] bg-[#14171D] text-[#7C93A6]'
                      }`}
                    >
                      <div className="font-semibold text-[#F5B451]">FOCUS Selective B&amp;W Color-Pop</div>
                      <div className="text-[10px]">Desaturated B&amp;W background + vivid color subject + text</div>
                    </button>
                    <button
                      type="button"
                      onClick={() => setPresetMode('bw-depth-blur')}
                      className={`text-left px-3 py-2 rounded-lg border text-xs ${
                        cfg.isolationEffect === 'bw-depth-blur'
                          ? 'border-[#F5B451] bg-[#F5B451]/15 text-[#EDF4F6]'
                          : 'border-[#252A34] bg-[#14171D] text-[#7C93A6]'
                      }`}
                    >
                      <div className="font-semibold text-[#EDF4F6]">B&amp;W + Depth Blur Combined</div>
                      <div className="text-[10px]">Monochrome bokeh background behind color subject</div>
                    </button>
                  </div>

                  {(cfg.isolationEffect === 'depth-blur' || cfg.isolationEffect === 'bw-depth-blur') && (
                    <label className="block text-[11px] text-[#7C93A6]">
                      Background Blur ({cfg.blurStrength}px)
                      <input
                        type="range"
                        min={2}
                        max={24}
                        value={cfg.blurStrength}
                        onChange={(e) =>
                          setCfg((p) => ({ ...p, blurStrength: Number(e.target.value) }))
                        }
                        className="studio-range w-full mt-1"
                      />
                    </label>
                  )}
                </div>

                {/* Timestamped Behind-Subject Typography */}
                <div className="p-3.5 rounded-lg bg-[#0A0B0D] border border-[#252A34] space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#EDF4F6]">
                      Behind-Subject Font &amp; Timestamps
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setCfg((p) => ({
                          ...p,
                          behindText: { ...p.behindText, enabled: !p.behindText.enabled },
                        }))
                      }
                      className={`px-2 py-0.5 rounded text-[11px] font-semibold ${
                        cfg.behindText.enabled
                          ? 'bg-[#F5B451] text-[#0A0B0D]'
                          : 'bg-[#14171D] border border-[#252A34] text-[#7C93A6]'
                      }`}
                    >
                      {cfg.behindText.enabled ? 'On' : 'Off'}
                    </button>
                  </div>

                  {cfg.behindText.enabled && (
                    <div className="space-y-2 text-[11px] text-[#7C93A6]">
                      <div className="grid grid-cols-2 gap-2">
                        <label>
                          Display Word
                          <input
                            type="text"
                            value={cfg.behindText.text}
                            onChange={(e) =>
                              setCfg((p) => ({
                                ...p,
                                behindText: { ...p.behindText, text: e.target.value },
                              }))
                            }
                            className="mt-1 w-full bg-[#14171D] border border-[#252A34] rounded px-2 py-1 text-xs text-[#EDF4F6]"
                          />
                        </label>
                        <label>
                          Font Family
                          <select
                            value={cfg.behindText.fontFamily}
                            onChange={(e) =>
                              setCfg((p) => ({
                                ...p,
                                behindText: {
                                  ...p.behindText,
                                  fontFamily: e.target.value,
                                },
                              }))
                            }
                            className="mt-1 w-full bg-[#14171D] border border-[#252A34] rounded px-2 py-1 text-xs text-[#EDF4F6]"
                          >
                            <option value="Oswald">Oswald (Tall Impact)</option>
                            <option value="Bebas Neue">Bebas Neue (Condensed Poster)</option>
                            <option value="Anton">Anton (Ultra Bold)</option>
                            <option value="Syne">Syne (Editorial Display)</option>
                            <option value="Bricolage Grotesque">Bricolage Grotesque</option>
                            <option value="Outfit">Outfit (Geometric Sans)</option>
                            <option value="Montserrat">Montserrat</option>
                            <option value="Poppins">Poppins</option>
                            <option value="Playfair Display">Playfair Display (Serif)</option>
                            <option value="Plus Jakarta Sans">Plus Jakarta Sans</option>
                            <option value="DM Sans">DM Sans</option>
                            <option value="JetBrains Mono">JetBrains Mono</option>
                          </select>
                        </label>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <label>
                          Start Time ({formatTimecode(cfg.behindText.startMs, fps)})
                          <input
                            type="range"
                            min={clip.startMs}
                            max={Math.max(clip.startMs, cfg.behindText.endMs - 200)}
                            step={100}
                            value={cfg.behindText.startMs}
                            onChange={(e) =>
                              setCfg((p) => ({
                                ...p,
                                behindText: { ...p.behindText, startMs: Number(e.target.value) },
                              }))
                            }
                            className="studio-range w-full mt-1"
                          />
                        </label>
                        <label>
                          End Time ({formatTimecode(cfg.behindText.endMs, fps)})
                          <input
                            type="range"
                            min={Math.min(clip.endMs, cfg.behindText.startMs + 200)}
                            max={clip.endMs}
                            step={100}
                            value={cfg.behindText.endMs}
                            onChange={(e) =>
                              setCfg((p) => ({
                                ...p,
                                behindText: { ...p.behindText, endMs: Number(e.target.value) },
                              }))
                            }
                            className="studio-range w-full mt-1"
                          />
                        </label>
                      </div>

                      <div className="flex items-center justify-between gap-2">
                        <span>Text Color</span>
                        <div className="flex items-center gap-1.5">
                          {['#D81E1E', '#FFFFFF', '#F5B451', '#7FE3F0'].map((hex) => (
                            <button
                              key={hex}
                              type="button"
                              aria-label={`Color ${hex}`}
                              onClick={() =>
                                setCfg((p) => ({
                                  ...p,
                                  behindText: { ...p.behindText, color: hex },
                                }))
                              }
                              style={{ backgroundColor: hex }}
                              className={`w-5 h-5 rounded-full border-2 ${
                                cfg.behindText.color === hex ? 'border-white scale-110' : 'border-transparent'
                              }`}
                            />
                          ))}
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <label>
                          Font Scale ({cfg.behindText.fontSizePct}%)
                          <input
                            type="range"
                            min={16}
                            max={50}
                            value={cfg.behindText.fontSizePct}
                            onChange={(e) =>
                              setCfg((p) => ({
                                ...p,
                                behindText: { ...p.behindText, fontSizePct: Number(e.target.value) },
                              }))
                            }
                            className="studio-range w-full mt-1"
                          />
                        </label>
                        <label>
                          Vertical Y ({cfg.behindText.yPct}%)
                          <input
                            type="range"
                            min={18}
                            max={80}
                            value={cfg.behindText.yPct}
                            onChange={(e) =>
                              setCfg((p) => ({
                                ...p,
                                behindText: { ...p.behindText, yPct: Number(e.target.value) },
                              }))
                            }
                            className="studio-range w-full mt-1"
                          />
                        </label>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-[#252A34] bg-[#0A0B0D] flex items-center justify-between gap-3">
          <span className="text-[11px] text-[#7C93A6]">
            100% offline pixel-alpha cutout — zero geometric boxes or circular halos.
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-1.5 rounded-lg border border-[#252A34] text-xs text-[#7C93A6] hover:text-[#EDF4F6]"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={async () => {
                let finalCfg = cfg;
                if (!finalCfg.cutoutDataUrl && imageUrl) {
                  const dataUrl = await extractSmartCutoutPng(imageUrl, finalCfg);
                  if (dataUrl) {
                    finalCfg = { ...finalCfg, enabled: true, cutoutDataUrl: dataUrl };
                  }
                } else {
                  finalCfg = { ...finalCfg, enabled: finalCfg.isolationEffect !== 'none' };
                }
                onApply(clip.id, finalCfg);
                onClose();
              }}
              className="px-4 py-1.5 rounded-lg bg-[#F5B451] text-[#0A0B0D] text-xs font-semibold hover:bg-[#f7c26d]"
            >
              Apply Cutout &amp; Effects to Clip
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
