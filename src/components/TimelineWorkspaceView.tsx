import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRightLeft,
  Crop,
  Focus,
  FolderOpen,
  Layers,
  Magnet,
  Maximize2,
  MoreVertical,
  Plus,
  Scissors,
  Sliders,
  Sparkles,
  Trash2,
  Volume2,
  Wand2,
} from 'lucide-react';
import { Group, Panel, Separator, useDefaultLayout } from 'react-resizable-panels';
import { studioAudio } from '../engines/audioEngine';
import {
  createDefaultCutoutConfig,
  extractSmartCutoutPng,
} from '../engines/subjectMatteEngine';
import {
  buildAutoCompositeScene,
  formatTimecode,
  getClipsAroundPlayhead,
} from '../engines/timelineEngine';
import {
  ALL_TRANSITIONS,
  type MotionLayoutPreset,
} from '../data/presetsLibrary';
import { VAULT_SFX_LIBRARY } from '../data/megaAssetVault';
import type {
  CompositePreset,
  CutoutIsolationEffect,
  EasingCurve,
  GapFillMode,
  MediaAsset,
  OverlayItem,
  SfxType,
  SpatialAnnotation,
  StudioProject,
  StudioTemplatePreset,
  TransitionType,
  VaultEmojiItem,
  VaultMotionGraphicPreset,
  VideoClip,
} from '../types/studio';
import { FilmoraResourceDock } from './FilmoraResourceDock';
import { OverlayCustomizerPanel } from './OverlayCustomizerPanel';
import { PreviewMonitor } from './PreviewMonitor';
import { SmartCutoutModal } from './SmartCutoutModal';
import { StudioDialog, StudioSelect, StudioSlider } from './StudioPrimitives';
import { WaveSurferTrack } from './WaveSurferTrack';

interface TimelineWorkspaceViewProps {
  project: StudioProject;
  playheadMs: number;
  isPlaying: boolean;
  shuttleSpeed: number;
  onTogglePlay: () => void;
  onSeek: (ms: number) => void;
  onUpdateWorkspace: (patch: Partial<StudioProject['workspace']>) => void;
  onUpdateClip: (clipId: string, patch: Partial<VideoClip>) => void;
  onSplitAtPlayhead: () => void;
  onRippleDeleteClip: (clipId: string) => void;
  onAddSpatialPin: (pin: SpatialAnnotation, applyImmediately: boolean) => void;
  onGapFill: (clipId: string, mode: GapFillMode) => void;
  onCaptureScreenshot: () => void;
  onToggleAudioMonitor: (mode: StudioProject['audio']['monitorMode']) => void;
  onSaveCompositeTemplate: (clipId: string) => void;
  onApplyTemplate: (template: StudioTemplatePreset) => void;
  onAddMotionOverlay: (preset: MotionLayoutPreset, startMs: number) => string;
  onAddVaultMotionOverlay?: (preset: VaultMotionGraphicPreset, startMs: number) => string;
  onAddEmojiOverlay?: (emoji: VaultEmojiItem, startMs: number) => string;
  onUpdateOverlay: (overlayId: string, patch: Partial<OverlayItem>) => void;
  onDeleteOverlay: (overlayId: string) => void;
  onInsertAssetAtPlayhead: (asset: MediaAsset) => void;
  onRunFixCommand?: (commandText: string, cardId: string) => void;
  onTrimSilence?: () => void;
  onOpenMedia?: () => void;
  onOpenScriptFix?: () => void;
}

const TRANSITIONS = ALL_TRANSITIONS;

export const TimelineWorkspaceView: React.FC<TimelineWorkspaceViewProps> = ({
  project,
  playheadMs,
  isPlaying,
  shuttleSpeed,
  onTogglePlay,
  onSeek,
  onUpdateWorkspace,
  onUpdateClip,
  onSplitAtPlayhead,
  onRippleDeleteClip,
  onAddSpatialPin,
  onGapFill,
  onCaptureScreenshot,
  onToggleAudioMonitor,
  onSaveCompositeTemplate,
  onApplyTemplate,
  onAddMotionOverlay,
  onAddVaultMotionOverlay,
  onAddEmojiOverlay,
  onUpdateOverlay,
  onDeleteOverlay,
  onInsertAssetAtPlayhead,
  onRunFixCommand,
  onTrimSilence,
  onOpenMedia,
  onOpenScriptFix,
}) => {
  const { defaultLayout: vDefaultLayout, onLayoutChanged: onVLayoutChanged } = useDefaultLayout({
    id: 'vocalsnap-vertical-split-v1',
    storage: typeof window !== 'undefined' ? window.localStorage : undefined,
  });

  const { defaultLayout: hDefaultLayout, onLayoutChanged: onHLayoutChanged } = useDefaultLayout({
    id: 'vocalsnap-horizontal-split-v1',
    storage: typeof window !== 'undefined' ? window.localStorage : undefined,
  });

  const totalDurationMs = useMemo(
    () =>
      Math.max(
        10000,
        ...project.clips.map((c) => c.endMs),
        ...project.scriptLines.map((l) => l.endMs)
      ),
    [project.clips, project.scriptLines]
  );

  const clipsAroundPlayhead = useMemo(
    () => getClipsAroundPlayhead(project.clips, playheadMs),
    [project.clips, playheadMs]
  );

  const activeClip = useMemo(
    () => project.clips.find((c) => playheadMs >= c.startMs && playheadMs <= c.endMs) ?? project.clips[0],
    [project.clips, playheadMs]
  );

  const [selectedInspectorClipId, setSelectedInspectorClipId] = useState<string>(activeClip?.id ?? '');
  const [selectedBoundaryClipId, setSelectedBoundaryClipId] = useState<string | null>(null);
  const [gapFillTargetId, setGapFillTargetId] = useState<string | null>(null);
  const [activeKeyframeTab, setActiveKeyframeTab] = useState<0 | 1 | 2>(1);
  const [leftTab, setLeftTab] = useState<'script' | 'dock'>('script');
  const [inspectorTab, setInspectorTab] = useState<'clip' | 'overlay'>('clip');
  const [selectedOverlayId, setSelectedOverlayId] = useState<string | null>(project.overlays[0]?.id ?? null);
  const [cutoutModalOpen, setCutoutModalOpen] = useState(false);

  useEffect(() => {
    if (!isPlaying && activeClip) {
      setSelectedInspectorClipId(activeClip.id);
    }
  }, [isPlaying, activeClip?.id]);

  const inspectedClip =
    project.clips.find((c) => c.id === selectedInspectorClipId) ?? activeClip;

  const inspectedAsset = project.assets.find((a) => a.id === inspectedClip?.assetId);

  const handleQuickApplyIsolation = async (
    effect: CutoutIsolationEffect,
    withBehindText?: 'FOCUS' | 'aim high'
  ) => {
    const target = inspectedClip ?? activeClip;
    if (!target || target.isGap) return;
    const targetAsset = project.assets.find((a) => a.id === target.assetId);
    const base = target.subjectCutout ?? createDefaultCutoutConfig(target.startMs, target.endMs);
    const nextCfg = {
      ...base,
      enabled: effect !== 'none',
      isolationEffect: effect,
      blurStrength:
        effect === 'depth-blur' || effect === 'bw-depth-blur'
          ? Math.max(12, base.blurStrength || target.focusBlurStrength || 12)
          : 0,
      behindText: withBehindText
        ? {
            ...base.behindText,
            enabled: true,
            text: withBehindText,
            startMs: target.startMs,
            endMs: target.endMs,
            fontFamily: (withBehindText === 'FOCUS' ? 'Oswald' : 'Plus Jakarta Sans') as
              | 'Oswald'
              | 'Plus Jakarta Sans',
            color: withBehindText === 'FOCUS' ? '#D81E1E' : '#FFFFFF',
            fontSizePct: withBehindText === 'FOCUS' ? 38 : 25,
            xPct: Math.min(
              72,
              Math.max(
                28,
                Math.round(target.focalSubjects[0]?.xPct ?? base.cropBox.xPct + base.cropBox.wPct / 2)
              )
            ),
            yPct: withBehindText === 'FOCUS' ? 40 : 28,
            letterSpacingEm: withBehindText === 'FOCUS' ? 0.03 : -0.02,
          }
        : base.behindText,
    };

    const png = targetAsset?.url ? await extractSmartCutoutPng(targetAsset.url, nextCfg) : '';
    onUpdateClip(target.id, {
      smartFocusEnabled: effect !== 'none',
      focusBlurStrength: nextCfg.blurStrength,
      subjectCutout: png ? { ...nextCfg, cutoutDataUrl: png } : nextCfg,
    });
  };

  const boundaryClip = selectedBoundaryClipId
    ? project.clips.find((c) => c.id === selectedBoundaryClipId)
    : null;

  const pxPerSec = 44 * project.workspace.timelineZoom;
  const timelineWidthPx = Math.max(1220, Math.round((totalDurationMs / 1000) * pxPerSec));

  const activeChannelLogo =
    project.channelProfiles.find((c) => c.id === project.activeChannelId)?.logoDataUrl ??
    project.channelProfiles[0]?.logoDataUrl;

  const silenceGaps = useMemo(
    () =>
      project.scriptLines
        .filter((l) => l.silenceTrimmedMs > 0)
        .map((l) => ({
          startMs: Math.max(0, l.endMs - l.silenceTrimmedMs),
          endMs: l.endMs,
        })),
    [project.scriptLines]
  );

  /* ── LEFT COLUMN: Voiceover Script & Whole-Video Problem Fixer (or Resource Dock) ── */
  const leftColumnNode = (
    <section
      aria-label="Voiceover Script and Whole-Video Problem Fixer"
      className="h-full bg-[#14171D] border border-[#252A34] rounded-xl flex flex-col overflow-hidden"
    >
      {/* Compact Header matching Screenshot 2 */}
      <div className="px-3.5 py-2 border-b border-[#252A34] flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <h2 className="font-display text-xs font-semibold text-[#EDF4F6] truncate">
            {leftTab === 'script' ? 'Voiceover Script' : 'Templates & Effects Vault'}
          </h2>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <div className="flex items-center p-0.5 rounded-md bg-[#0A0B0D] border border-[#252A34] text-[10px]">
            <button
              type="button"
              onClick={() => setLeftTab('script')}
              className={`px-2 py-0.5 rounded font-medium cursor-pointer transition-colors ${
                leftTab === 'script'
                  ? 'bg-[#252A34] text-[#EDF4F6]'
                  : 'text-[#7C93A6] hover:text-[#EDF4F6]'
              }`}
            >
              Script
            </button>
            <button
              type="button"
              onClick={() => setLeftTab('dock')}
              className={`px-2 py-0.5 rounded font-medium cursor-pointer transition-colors ${
                leftTab === 'dock'
                  ? 'bg-[#F5B451] text-[#0A0B0D]'
                  : 'text-[#7C93A6] hover:text-[#EDF4F6]'
              }`}
            >
              Vault
            </button>
          </div>
          {onOpenScriptFix && (
            <button
              type="button"
              onClick={onOpenScriptFix}
              aria-label="Open Full Script & Problem Fixer View"
              className="p-1 rounded text-[#7C93A6] hover:text-[#EDF4F6] cursor-pointer"
              title="Open full Script & Fix workspace"
            >
              <MoreVertical className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {leftTab === 'dock' ? (
        <div className="flex-1 min-h-0 overflow-y-auto">
          <FilmoraResourceDock
            project={project}
            activeClipTransition={inspectedClip?.transitionIn}
            onApplyTemplate={onApplyTemplate}
            onAddMotionOverlay={(preset) => {
              const newId = onAddMotionOverlay(preset, playheadMs);
              setSelectedOverlayId(newId);
              setInspectorTab('overlay');
            }}
            onAddVaultMotionOverlay={(preset) => {
              if (onAddVaultMotionOverlay) {
                const newId = onAddVaultMotionOverlay(preset, playheadMs);
                setSelectedOverlayId(newId);
                setInspectorTab('overlay');
              }
            }}
            onAddEmojiOverlay={(emoji) => {
              if (onAddEmojiOverlay) {
                const newId = onAddEmojiOverlay(emoji, playheadMs);
                setSelectedOverlayId(newId);
                setInspectorTab('overlay');
              }
            }}
            onApplyTransitionToSelected={(transition, frames) => {
              if (!inspectedClip) return;
              onUpdateClip(inspectedClip.id, {
                transitionIn: transition,
                transitionInFrames: frames,
                pairedSfx:
                  transition === 'flash-zoom-beat'
                    ? 'bass-pulse'
                    : transition === 'whip-orbit-3d' || transition === 'whip-pan'
                    ? 'zoom-whoosh'
                    : transition === 'rgb-fan-cascade'
                    ? 'swoosh'
                    : inspectedClip.pairedSfx,
              });
            }}
            onInsertAssetAtPlayhead={onInsertAssetAtPlayhead}
            onOpenCutoutModal={() => setCutoutModalOpen(true)}
            onQuickApplyIsolation={handleQuickApplyIsolation}
          />
        </div>
      ) : (
        <>
          {/* Voiceover Timestamped Script List */}
          <div className="flex-1 min-h-0 overflow-y-auto px-3.5 py-2.5 space-y-2">
            {project.scriptLines.length === 0 ? (
              <div className="h-full flex flex-col justify-center items-start text-left py-3 space-y-2">
                <p className="text-[11px] font-timecode text-[#7C93A6]">
                  00:00:00 — Blank project active
                </p>
                <p className="text-xs text-[#7C93A6] leading-relaxed">
                  Import voiceover audio, script lines, or full-day footage in{' '}
                  <button
                    type="button"
                    onClick={onOpenMedia}
                    className="text-[#F5B451] hover:underline font-medium cursor-pointer"
                  >
                    Media
                  </button>{' '}
                  or apply a style in{' '}
                  <button
                    type="button"
                    onClick={() => setLeftTab('dock')}
                    className="text-[#7FE3F0] hover:underline font-medium cursor-pointer"
                  >
                    Vault
                  </button>
                  .
                </p>
              </div>
            ) : (
              project.scriptLines.map((line) => {
                const isActive = playheadMs >= line.startMs && playheadMs <= line.endMs;
                return (
                  <button
                    key={line.id}
                    type="button"
                    onClick={() => onSeek(line.startMs + 20)}
                    className={`w-full text-left px-2 py-1.5 rounded-lg transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-[#252A34]/70 border border-[#F5B451]/40'
                        : 'hover:bg-[#0A0B0D]/60 border border-transparent'
                    }`}
                  >
                    <div className="flex items-start gap-2 text-[11px] leading-snug">
                      <span className="font-timecode text-[#7C93A6] shrink-0 pt-0.5">
                        {formatTimecode(line.startMs, project.fps).slice(0, 8)} -
                      </span>
                      <span
                        className={
                          isActive
                            ? 'text-[#EDF4F6] font-semibold'
                            : 'text-[#EDF4F6]/85'
                        }
                      >
                        {line.text}
                      </span>
                    </div>
                  </button>
                );
              })
            )}
          </div>

          {/* Bottom Docked Card: Whole-Video Problem Fixer matching Screenshot 2 */}
          <div className="shrink-0 border-t border-[#252A34] bg-[#101318] p-2.5 space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-xs font-semibold text-[#EDF4F6]">
                Whole-Video Problem Fixer
              </h3>
              <button
                type="button"
                onClick={() =>
                  onRunFixCommand?.(
                    'Animate still images cleanly & remove audio gaps across the whole project',
                    'fix-all'
                  )
                }
                className="text-[10px] text-[#7FE3F0] hover:underline cursor-pointer"
              >
                Fix All
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() =>
                  onRunFixCommand?.('Blend cutout edges & animate still images', 'fix-edges')
                }
                className="text-left p-2.5 rounded-lg bg-[#14171D] border border-[#F5B451]/65 hover:border-[#F5B451] transition-colors cursor-pointer flex flex-col justify-between gap-1"
              >
                <div className="text-[11px] font-semibold text-[#F5B451] leading-tight">
                  Blend Cutout Edges
                </div>
                <div className="text-[10px] text-[#7C93A6] leading-tight">
                  Feather edges &amp; smooth motion
                </div>
                <div className="text-[9px] font-timecode text-[#7C93A6]">~1.2 ms offline</div>
              </button>

              <button
                type="button"
                onClick={() => {
                  if (onTrimSilence) onTrimSilence();
                  else onRunFixCommand?.('Trim silence gaps & ripple tracks', 'fix-gaps');
                }}
                className="text-left p-2.5 rounded-lg bg-[#14171D] border border-[#252A34] hover:border-[#7FE3F0]/70 transition-colors cursor-pointer flex flex-col justify-between gap-1"
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[11px] font-semibold text-[#F5B451] leading-tight">
                    Trim Audio Gaps
                  </span>
                  <span className="px-1 py-0.5 rounded bg-[#252A34] text-[9px] font-timecode text-[#7FE3F0]">
                    HQ
                  </span>
                </div>
                <div className="text-[10px] text-[#7C93A6] leading-tight">
                  Animate Still Images
                </div>
                <div className="text-[9px] font-timecode text-[#7C93A6]">~100% synced</div>
              </button>
            </div>
          </div>
        </>
      )}
    </section>
  );

  /* ── CENTER COLUMN: 16:9 Live Video Preview Monitor ── */
  const monitorNode = (
    <PreviewMonitor
      project={project}
      playheadMs={playheadMs}
      isPlaying={isPlaying}
      shuttleSpeed={shuttleSpeed}
      onTogglePlay={onTogglePlay}
      onSeek={onSeek}
      onUpdateWorkspace={onUpdateWorkspace}
      onUpdateClip={onUpdateClip}
      onAddSpatialPin={onAddSpatialPin}
      onTriggerGapFill={(clipId) => setGapFillTargetId(clipId)}
      onCaptureScreenshot={onCaptureScreenshot}
      onToggleAudioMonitor={onToggleAudioMonitor}
      selectedOverlayId={selectedOverlayId}
      onSelectOverlay={(overlayId) => {
        setSelectedOverlayId(overlayId);
        setInspectorTab('overlay');
      }}
      onOpenCutoutModal={() => setCutoutModalOpen(true)}
      onQuickApplyIsolation={(effect) =>
        handleQuickApplyIsolation(
          effect,
          effect === 'bw-color-pop' ? 'FOCUS' : effect === 'depth-blur' ? 'aim high' : undefined
        )
      }
    />
  );

  /* ── RIGHT COLUMN: Pause-at-Playhead Multi-Clip Inspector ── */
  const activeKfPoint = inspectedClip?.keyframes[activeKeyframeTab];
  const updateActiveKf = (patch: Partial<{ zoom: number; panX: number; panY: number; focusBlur: number }>) => {
    if (!inspectedClip) return;
    const next = [...inspectedClip.keyframes] as VideoClip['keyframes'];
    next[activeKeyframeTab] = { ...next[activeKeyframeTab], ...patch };
    onUpdateClip(inspectedClip.id, { keyframes: next });
  };

  const inspectorNode = (
    <aside
      aria-label="Pause-at-Playhead Multi-Clip Inspector"
      className="h-full bg-[#14171D] border border-[#252A34] rounded-xl p-3 flex flex-col gap-2.5 overflow-hidden"
    >
      {/* Header + Compact Switcher */}
      <div className="flex items-center justify-between gap-2 shrink-0">
        <h2 className="font-display text-[11.5px] font-semibold text-[#EDF4F6] whitespace-nowrap">
          {isPlaying ? 'Active Clip Inspector' : 'Pause-at-Playhead Inspector'}
        </h2>
        <div className="flex items-center p-0.5 rounded-md bg-[#0A0B0D] border border-[#252A34] text-[10px] shrink-0">
          <button
            type="button"
            onClick={() => setInspectorTab('clip')}
            className={`px-2 py-0.5 rounded font-semibold cursor-pointer transition-colors ${
              inspectorTab === 'clip'
                ? 'bg-[#F5B451] text-[#0A0B0D]'
                : 'text-[#7C93A6] hover:text-[#EDF4F6]'
            }`}
          >
            Clips &amp; FX
          </button>
          <button
            type="button"
            onClick={() => setInspectorTab('overlay')}
            className={`px-2 py-0.5 rounded font-semibold cursor-pointer transition-colors ${
              inspectorTab === 'overlay'
                ? 'bg-[#7FE3F0] text-[#0A0B0D]'
                : 'text-[#7C93A6] hover:text-[#EDF4F6]'
            }`}
          >
            Overlay ({project.overlays.length})
          </button>
        </div>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto space-y-2.5 pr-0.5">
        {inspectorTab === 'overlay' ? (
          <OverlayCustomizerPanel
            overlays={project.overlays}
            selectedOverlayId={selectedOverlayId}
            defaultChannelLogo={activeChannelLogo}
            onSelectOverlay={(id) => setSelectedOverlayId(id)}
            onUpdateOverlay={onUpdateOverlay}
            onDeleteOverlay={(id) => {
              onDeleteOverlay(id);
              setSelectedOverlayId(null);
            }}
          />
        ) : (
          <>
            {/* Side-by-Side Neighboring Clip Strip */}
            {clipsAroundPlayhead.length === 0 ? (
              <div className="p-3 rounded-lg bg-[#0A0B0D] border border-[#252A34] text-center space-y-1.5">
                <div className="text-xs font-medium text-[#EDF4F6]">No clips in timeline yet</div>
                <p className="text-[11px] text-[#7C93A6]">
                  Upload clips in Media or pick a Template from Vault to inspect transitions &amp; keyframes.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-3 gap-1.5">
                {clipsAroundPlayhead.slice(0, 3).map((clip) => {
                  const asset = project.assets.find((a) => a.id === clip.assetId);
                  const isSelected = inspectedClip?.id === clip.id;
                  return (
                    <button
                      key={clip.id}
                      type="button"
                      onClick={() => {
                        setSelectedInspectorClipId(clip.id);
                        onSeek(clip.startMs + 80);
                      }}
                      className={`p-1.5 rounded-lg border text-left transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-[#0A0B0D] border-[#F5B451]'
                          : 'bg-[#0A0B0D]/65 border-[#252A34] hover:border-[#7C93A6]'
                      }`}
                    >
                      {asset?.url ? (
                        <img
                          src={asset.url}
                          alt={clip.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-11 object-cover rounded mb-1"
                        />
                      ) : (
                        <div className="w-full h-11 rounded bg-[#14171D] border border-dashed border-[#FF4D57]/60 flex items-center justify-center text-[10px] text-[#FF4D57] mb-1">
                          {clip.isGap ? 'Gap' : 'Clip'}
                        </div>
                      )}
                      <div className="text-[10px] font-timecode text-[#EDF4F6] truncate">
                        #{clip.indexNumber} {clip.title}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Quick Transition Pills matching Screenshot 2 ([Swipe Up] [3D Cube] + Dropdown) */}
            {inspectedClip && (
              <div className="flex items-center justify-center gap-1.5 flex-wrap">
                {(
                  [
                    ['swipe-up', 'Swipe Up'],
                    ['cube-3d', '3D Cube'],
                  ] as [TransitionType, string][]
                ).map(([tr, label]) => (
                  <button
                    key={tr}
                    type="button"
                    onClick={() => onUpdateClip(inspectedClip.id, { transitionIn: tr })}
                    className={`px-2.5 py-1 rounded-md text-[11px] border font-medium transition-colors cursor-pointer ${
                      inspectedClip.transitionIn === tr
                        ? 'bg-[#252A34] border-[#F5B451] text-[#F5B451]'
                        : 'bg-[#0A0B0D] border-[#252A34] text-[#EDF4F6] hover:border-[#7FE3F0]/60'
                    }`}
                  >
                    {label}
                  </button>
                ))}
                <StudioSelect
                  ariaLabel="Boundary GL Transition"
                  value={inspectedClip.transitionIn}
                  onValueChange={(val) =>
                    onUpdateClip(inspectedClip.id, { transitionIn: val as TransitionType })
                  }
                  options={TRANSITIONS.map((t) => ({ value: t.value, label: t.label }))}
                  className="min-h-[28px] py-1 text-[11px]"
                />
                {clipsAroundPlayhead.length > 1 && (
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedBoundaryClipId(
                        selectedBoundaryClipId === inspectedClip.id ? null : inspectedClip.id
                      )
                    }
                    className="p-1.5 rounded-md bg-[#0A0B0D] border border-[#252A34] text-[#7FE3F0] hover:border-[#F5B451] cursor-pointer"
                    title="Open advanced boundary overlap & SFX controls"
                  >
                    <ArrowRightLeft className="w-3 h-3" />
                  </button>
                )}
              </div>
            )}

            {/* Boundary Advanced Editor (when toggled) */}
            {boundaryClip && (
              <div className="p-2.5 rounded-lg bg-[#0A0B0D] border border-[#F5B451]/60 space-y-2">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-semibold text-[#F5B451]">
                    Boundary #{boundaryClip.indexNumber}
                  </span>
                  <button
                    type="button"
                    onClick={() => setSelectedBoundaryClipId(null)}
                    className="text-[#7C93A6] hover:text-[#EDF4F6] cursor-pointer"
                  >
                    Done
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-2 text-[10px] text-[#7C93A6]">
                  <div>
                    <span>Easing Curve</span>
                    <StudioSelect
                      ariaLabel="Transition Easing Curve"
                      value={boundaryClip.transitionEasing}
                      onValueChange={(v) =>
                        onUpdateClip(boundaryClip.id, { transitionEasing: v as EasingCurve })
                      }
                      options={[
                        { value: 'ease-out', label: 'Ease Out' },
                        { value: 'ease-in-out', label: 'Ease In-Out' },
                        { value: 'spring', label: 'Spring Bounce' },
                        { value: 'linear', label: 'Linear' },
                      ]}
                      className="w-full mt-1"
                    />
                  </div>
                  <div>
                    <span>Paired SFX</span>
                    <StudioSelect
                      ariaLabel="Paired Boundary SFX"
                      value={boundaryClip.pairedSfx}
                      onValueChange={(v) => {
                        const sfx = v as SfxType;
                        onUpdateClip(boundaryClip.id, { pairedSfx: sfx });
                        studioAudio.playTransitionSfx(sfx, project.audio);
                      }}
                      options={[
                        { value: 'soft-pop', label: 'Soft Pop' },
                        { value: 'swoosh', label: 'Swoosh' },
                        { value: 'zoom-whoosh', label: 'Zoom Whoosh' },
                        { value: 'bass-pulse', label: 'Bass Pulse' },
                        { value: 'game-coin', label: 'Game Coin' },
                        { value: 'none', label: 'None' },
                      ]}
                      className="w-full mt-1"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2 text-[10px] text-[#7C93A6]">
                  <div>
                    <div className="flex justify-between">
                      <span>Frames</span>
                      <span className="font-timecode text-[#EDF4F6]">
                        {boundaryClip.transitionInFrames}f
                      </span>
                    </div>
                    <StudioSlider
                      ariaLabel="Transition Frames"
                      min={4}
                      max={48}
                      step={1}
                      value={boundaryClip.transitionInFrames}
                      onValueChange={(v) =>
                        onUpdateClip(boundaryClip.id, { transitionInFrames: v })
                      }
                    />
                  </div>
                  <div>
                    <div className="flex justify-between">
                      <span>Overlap</span>
                      <span className="font-timecode text-[#EDF4F6]">
                        {boundaryClip.transitionOverlapFrames}f
                      </span>
                    </div>
                    <StudioSlider
                      ariaLabel="Overlap Frames"
                      min={0}
                      max={24}
                      step={1}
                      value={boundaryClip.transitionOverlapFrames}
                      onValueChange={(v) =>
                        onUpdateClip(boundaryClip.id, { transitionOverlapFrames: v })
                      }
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Primary Pro Studio Radix Sliders matching Screenshot 2 (Keyframe + Focus-blur) */}
            {inspectedClip && activeKfPoint && (
              <div className="p-2.5 rounded-lg bg-[#0A0B0D] border border-[#252A34] space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-medium text-[#EDF4F6] flex items-center gap-1.5">
                    <Sliders className="w-3 h-3 text-[#7FE3F0]" />
                    Keyframe
                  </span>
                  <div className="flex items-center gap-1">
                    {(['0%', '50%', '100%'] as const).map((label, idx) => (
                      <button
                        key={label}
                        type="button"
                        onClick={() => setActiveKeyframeTab(idx as 0 | 1 | 2)}
                        className={`px-1.5 py-0.5 rounded text-[10px] font-timecode cursor-pointer ${
                          activeKeyframeTab === idx
                            ? 'bg-[#F5B451] text-[#0A0B0D] font-semibold'
                            : 'bg-[#14171D] text-[#7C93A6]'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="flex justify-between text-[10px] text-[#7C93A6] mb-0.5">
                    <span>Zoom Scale</span>
                    <span className="font-timecode text-[#7FE3F0]">
                      {activeKfPoint.zoom.toFixed(2)}x
                    </span>
                  </div>
                  <StudioSlider
                    ariaLabel="Keyframe Zoom Scale"
                    min={1}
                    max={1.55}
                    step={0.02}
                    value={activeKfPoint.zoom}
                    onValueChange={(v) => updateActiveKf({ zoom: v })}
                  />
                </div>

                <div>
                  <div className="flex justify-between text-[10px] text-[#7C93A6] mb-0.5">
                    <span>Focus-blur</span>
                    <span className="font-timecode text-[#7FE3F0]">
                      {inspectedClip.subjectCutout?.blurStrength ?? activeKfPoint.focusBlur}px
                    </span>
                  </div>
                  <StudioSlider
                    ariaLabel="Focus-blur"
                    min={0}
                    max={24}
                    step={1}
                    value={inspectedClip.subjectCutout?.blurStrength ?? activeKfPoint.focusBlur}
                    onValueChange={(val) => {
                      updateActiveKf({ focusBlur: val });
                      onUpdateClip(inspectedClip.id, {
                        smartFocusEnabled: val > 0,
                        focusBlurStrength: val,
                        subjectCutout: inspectedClip.subjectCutout
                          ? { ...inspectedClip.subjectCutout, blurStrength: val }
                          : undefined,
                      });
                    }}
                  />
                  {/* Reference tick dots beneath Focus-blur track */}
                  <div className="flex justify-between px-1 mt-0.5" aria-hidden="true">
                    {[0, 1, 2, 3, 4].map((dot) => (
                      <span key={dot} className="w-1 h-1 rounded-full bg-[#7FE3F0]/50" />
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* Quick Cutout, Stage FX & Multi-Image Compositor */}
            {inspectedClip && (
              <div className="p-2.5 rounded-lg bg-[#0A0B0D] border border-[#252A34] space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold text-[#EDF4F6] flex items-center gap-1.5">
                    <Focus className="w-3.5 h-3.5 text-[#7FE3F0]" />
                    Subject Cutout &amp; Stage FX
                  </span>
                  <button
                    type="button"
                    onClick={() => setCutoutModalOpen(true)}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#F5B451] text-[#0A0B0D] text-[10px] font-semibold hover:bg-[#f7c26d] cursor-pointer"
                  >
                    <Crop className="w-3 h-3" />
                    Cutout Studio
                  </button>
                </div>

                <div className="grid grid-cols-3 gap-1 text-[10px]">
                  <button
                    type="button"
                    onClick={() => handleQuickApplyIsolation('depth-blur', 'aim high')}
                    className={`py-1 px-1.5 rounded border font-medium cursor-pointer ${
                      inspectedClip.subjectCutout?.enabled &&
                      inspectedClip.subjectCutout.isolationEffect === 'depth-blur'
                        ? 'border-[#7FE3F0] bg-[#7FE3F0]/15 text-[#7FE3F0]'
                        : 'border-[#252A34] bg-[#14171D] text-[#7C93A6]'
                    }`}
                  >
                    Depth Blur
                  </button>
                  <button
                    type="button"
                    onClick={() => handleQuickApplyIsolation('bw-color-pop', 'FOCUS')}
                    className={`py-1 px-1.5 rounded border font-medium cursor-pointer ${
                      inspectedClip.subjectCutout?.enabled &&
                      inspectedClip.subjectCutout.isolationEffect === 'bw-color-pop'
                        ? 'border-[#F5B451] bg-[#F5B451]/15 text-[#F5B451]'
                        : 'border-[#252A34] bg-[#14171D] text-[#7C93A6]'
                    }`}
                  >
                    B&amp;W Pop
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateClip(inspectedClip.id, {
                        compositeScene:
                          inspectedClip.compositeScene ??
                          buildAutoCompositeScene(
                            project.assets,
                            `Composite #${inspectedClip.indexNumber}`
                          ),
                      })
                    }
                    className="py-1 px-1.5 rounded border border-[#252A34] bg-[#14171D] text-[#EDF4F6] hover:border-[#F5B451] cursor-pointer flex items-center justify-center gap-1"
                  >
                    <Layers className="w-3 h-3 text-[#F5B451]" />
                    Composite
                  </button>
                </div>

                {inspectedClip.compositeScene && (
                  <div className="space-y-1.5 pt-1 border-t border-[#252A34]">
                    <div className="flex items-center justify-between text-[10px]">
                      <div className="flex gap-1">
                        {(
                          [
                            ['subject-over-scenic', 'Scenic'],
                            ['split-action', 'Split'],
                            ['depth-stack', 'Depth'],
                          ] as [CompositePreset, string][]
                        ).map(([preset, lbl]) => (
                          <button
                            key={preset}
                            type="button"
                            onClick={() =>
                              onUpdateClip(inspectedClip.id, {
                                compositeScene: { ...inspectedClip.compositeScene!, preset },
                              })
                            }
                            className={`px-1.5 py-0.5 rounded border cursor-pointer ${
                              inspectedClip.compositeScene?.preset === preset
                                ? 'border-[#F5B451] text-[#F5B451] bg-[#F5B451]/10'
                                : 'border-[#252A34] text-[#7C93A6]'
                            }`}
                          >
                            {lbl}
                          </button>
                        ))}
                      </div>
                      <button
                        type="button"
                        onClick={() => onSaveCompositeTemplate(inspectedClip.id)}
                        className="text-[#7FE3F0] hover:underline cursor-pointer"
                      >
                        Save Preset
                      </button>
                    </div>
                    {inspectedClip.compositeScene.layers.slice(0, 2).map((layer) => (
                      <div key={layer.id} className="grid grid-cols-2 gap-2 text-[10px] text-[#7C93A6]">
                        <div>
                          <span>
                            {layer.role} Scale ({layer.scale.toFixed(2)})
                          </span>
                          <StudioSlider
                            ariaLabel={`${layer.role} scale`}
                            min={0.35}
                            max={1.4}
                            step={0.05}
                            value={layer.scale}
                            onValueChange={(val) =>
                              onUpdateClip(inspectedClip.id, {
                                compositeScene: {
                                  ...inspectedClip.compositeScene!,
                                  layers: inspectedClip.compositeScene!.layers.map((l) =>
                                    l.id === layer.id ? { ...l, scale: val } : l
                                  ),
                                },
                              })
                            }
                          />
                        </div>
                        <div>
                          <span>Feather ({layer.featherPx}px)</span>
                          <StudioSlider
                            ariaLabel={`${layer.role} feather`}
                            min={0}
                            max={28}
                            step={1}
                            value={layer.featherPx}
                            onValueChange={(val) =>
                              onUpdateClip(inspectedClip.id, {
                                compositeScene: {
                                  ...inspectedClip.compositeScene!,
                                  layers: inspectedClip.compositeScene!.layers.map((l) =>
                                    l.id === layer.id ? { ...l, featherPx: val } : l
                                  ),
                                },
                              })
                            }
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {inspectedClip.greenScreen && (
                  <div className="pt-1.5 border-t border-[#252A34] space-y-1.5">
                    <div className="flex items-center justify-between text-[10px]">
                      <span className="text-[#34D399] font-semibold">Green Screen PiP</span>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateClip(inspectedClip.id, {
                            greenScreen: {
                              ...inspectedClip.greenScreen!,
                              flipX: !inspectedClip.greenScreen!.flipX,
                            },
                          })
                        }
                        className="px-1.5 py-0.5 rounded bg-[#14171D] border border-[#252A34] text-[#EDF4F6] cursor-pointer"
                      >
                        Flip L/R
                      </button>
                    </div>
                    <StudioSelect
                      ariaLabel="Green Screen PiP Mode"
                      value={inspectedClip.greenScreen.pipMode}
                      onValueChange={(val) =>
                        onUpdateClip(inspectedClip.id, {
                          greenScreen: {
                            ...inspectedClip.greenScreen!,
                            pipMode: val as 'fullscreen' | 'corner-circle' | 'corner-box',
                          },
                        })
                      }
                      options={[
                        { value: 'fullscreen', label: 'Fullscreen Commentary' },
                        { value: 'corner-circle', label: 'Corner Circle Avatar' },
                        { value: 'corner-box', label: 'Corner Rounded Box' },
                      ]}
                      className="w-full"
                    />
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </aside>
  );

  /* ── BOTTOM PANEL: Fixed 6-Track Timeline with WaveSurfer.js & Stereo VU ── */
  const trackOrderPanels = project.workspace.mirrored
    ? [
        { id: 'right', node: inspectorNode, defaultSize: '29%', minSize: '20%' },
        { id: 'center', node: monitorNode, defaultSize: '44%', minSize: '26%' },
        { id: 'left', node: leftColumnNode, defaultSize: '27%', minSize: '18%' },
      ]
    : [
        { id: 'left', node: leftColumnNode, defaultSize: '27%', minSize: '18%' },
        { id: 'center', node: monitorNode, defaultSize: '44%', minSize: '26%' },
        { id: 'right', node: inspectorNode, defaultSize: '29%', minSize: '20%' },
      ];

  const hasVoAudio = project.scriptLines.length > 0 || project.clips.length > 0;
  const hasSfxAudio = project.clips.some((c) => c.pairedSfx !== 'none');
  const hasBgmAudio = Boolean(project.audio.bgmTitle) && project.clips.length > 0;

  return (
    <div className="h-full flex flex-col min-h-0 p-2.5 gap-2 overflow-hidden">
      <Group
        orientation="vertical"
        defaultLayout={vDefaultLayout}
        onLayoutChanged={onVLayoutChanged}
        className="flex-1 min-h-0"
      >
        {/* TOP RESIZABLE WORKSPACE: 3 Columns */}
        <Panel id="studio-top-row" defaultSize="57%" minSize="34%">
          <Group
            orientation="horizontal"
            defaultLayout={hDefaultLayout}
            onLayoutChanged={onHLayoutChanged}
            className="h-full"
          >
            {trackOrderPanels.map((pane, idx) => (
              <React.Fragment key={pane.id}>
                {idx > 0 && (
                  <Separator className="w-1.5 mx-0.5 rounded-full bg-transparent hover:bg-[#F5B451]/60 active:bg-[#F5B451] transition-colors cursor-col-resize" />
                )}
                <Panel
                  id={`studio-col-${pane.id}`}
                  defaultSize={pane.defaultSize}
                  minSize={pane.minSize}
                  collapsible
                >
                  {pane.node}
                </Panel>
              </React.Fragment>
            ))}
          </Group>
        </Panel>

        <Separator className="h-1.5 my-0.5 rounded-full bg-transparent hover:bg-[#F5B451]/60 active:bg-[#F5B451] transition-colors cursor-row-resize" />

        {/* BOTTOM RESIZABLE TIMELINE: Fixed 6-Track Voiceover-Driven Studio */}
        <Panel id="studio-timeline-panel" defaultSize="43%" minSize="26%" collapsible>
          <section
            aria-label="Fixed 6-Track Timeline"
            className="h-full bg-[#14171D] border border-[#252A34] rounded-xl p-2.5 flex flex-col gap-2 overflow-hidden"
          >
            {/* Timeline Toolbar matching Screenshot 2 */}
            <div className="h-7 shrink-0 flex items-center justify-between gap-2 relative">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={onOpenMedia}
                  aria-label="Open Media Folder"
                  className="p-1.5 rounded bg-[#0A0B0D] border border-[#252A34] text-[#7C93A6] hover:text-[#EDF4F6] cursor-pointer"
                  title="Import Media / Folder"
                >
                  <FolderOpen className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setLeftTab('dock')}
                  aria-label="Add Overlay or Template"
                  className="p-1.5 rounded bg-[#0A0B0D] border border-[#252A34] text-[#7C93A6] hover:text-[#F5B451] cursor-pointer"
                  title="Add Motion Graphics / Clips"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  disabled={!inspectedClip || project.clips.length <= 1}
                  onClick={() => inspectedClip && onRippleDeleteClip(inspectedClip.id)}
                  aria-label="Ripple Delete Selected Clip"
                  className="p-1.5 rounded bg-[#0A0B0D] border border-[#252A34] text-[#7C93A6] hover:text-[#FF4D57] disabled:opacity-40 cursor-pointer"
                  title="Ripple Delete Selected Clip"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Centered Amber-Gold Playhead Timecode Pill matching Screenshot 2 */}
              <div className="px-3 py-0.5 rounded-md bg-[#F5B451] text-[#0A0B0D] font-timecode text-xs font-bold shadow-lg select-none">
                {formatTimecode(playheadMs, project.fps)}
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    onUpdateWorkspace({ magneticSnap: !project.workspace.magneticSnap })
                  }
                  aria-label="Toggle Magnetic Snap"
                  className={`inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] border cursor-pointer ${
                    project.workspace.magneticSnap
                      ? 'border-[#7FE3F0] bg-[#7FE3F0]/15 text-[#7FE3F0]'
                      : 'border-[#252A34] bg-[#0A0B0D] text-[#7C93A6]'
                  }`}
                >
                  <Magnet className="w-3 h-3" />
                  <span className="hidden sm:inline">Snap</span>
                </button>
                <button
                  type="button"
                  onClick={onSplitAtPlayhead}
                  aria-label="Razor Split at Playhead"
                  className="inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] border border-[#252A34] bg-[#0A0B0D] text-[#EDF4F6] hover:border-[#F5B451] cursor-pointer"
                >
                  <Scissors className="w-3 h-3 text-[#F5B451]" />
                  <span className="hidden sm:inline">Split</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onToggleAudioMonitor(
                      project.audio.monitorMode === 'solo-vo' ? 'all' : 'solo-vo'
                    )
                  }
                  aria-label="Toggle Voiceover Monitor"
                  className={`p-1.5 rounded border cursor-pointer ${
                    project.audio.monitorMode === 'solo-vo'
                      ? 'border-[#7FE3F0] bg-[#7FE3F0]/15 text-[#7FE3F0]'
                      : 'border-[#252A34] bg-[#0A0B0D] text-[#7C93A6]'
                  }`}
                  title="Solo Voiceover Monitor"
                >
                  <Volume2 className="w-3.5 h-3.5" />
                </button>
                <div className="w-24 hidden sm:flex items-center">
                  <StudioSlider
                    ariaLabel="Timeline Zoom"
                    min={0.6}
                    max={2.6}
                    step={0.1}
                    value={project.workspace.timelineZoom}
                    onValueChange={(val) => onUpdateWorkspace({ timelineZoom: val })}
                  />
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateWorkspace({
                      timelineZoom: project.workspace.timelineZoom > 1.2 ? 0.9 : 1.6,
                    })
                  }
                  aria-label="Toggle Timeline Fit Zoom"
                  className="p-1.5 rounded border border-[#252A34] bg-[#0A0B0D] text-[#7C93A6] hover:text-[#EDF4F6] cursor-pointer"
                >
                  <Maximize2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* 6-Track Multi-Track Grid + Right Stereo dB VU Meter */}
            <div className="flex-1 min-h-0 flex items-stretch gap-2 overflow-hidden">
              <div
                className="flex-1 overflow-x-auto overflow-y-auto bg-[#0A0B0D] border border-[#252A34] rounded-lg"
                onWheel={(e) => {
                  if (e.ctrlKey) {
                    e.preventDefault();
                    const delta = e.deltaY > 0 ? -0.15 : 0.15;
                    onUpdateWorkspace({
                      timelineZoom: Math.max(
                        0.6,
                        Math.min(2.6, project.workspace.timelineZoom + delta)
                      ),
                    });
                  }
                }}
              >
                <div style={{ width: `${timelineWidthPx + 118}px` }} className="relative min-h-full min-w-full">
                  {/* Clickable Time Ruler */}
                  <div className="flex border-b border-[#252A34] bg-[#14171D]/70 h-6 sticky top-0 z-10">
                    <div className="w-[118px] shrink-0 px-2.5 flex items-center text-[10px] font-timecode text-[#7C93A6] border-r border-[#252A34]">
                      6 Tracks
                    </div>
                    <div
                      onClick={(e) => {
                        const rect = e.currentTarget.getBoundingClientRect();
                        const pct = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
                        onSeek(Math.round(pct * totalDurationMs));
                      }}
                      className="relative flex-1 h-6 cursor-pointer select-none"
                    >
                      {Array.from({
                        length: Math.max(14, Math.ceil(totalDurationMs / 2000) + 1),
                      }).map((_, idx) => {
                        const ms = idx * 2000;
                        const leftPx = (ms / 1000) * pxPerSec;
                        return (
                          <span
                            key={ms}
                            style={{ left: `${leftPx}px` }}
                            className="absolute top-1 text-[9px] font-timecode text-[#7C93A6] border-l border-[#252A34] pl-1"
                          >
                            {formatTimecode(ms, project.fps)}
                          </span>
                        );
                      })}
                    </div>
                  </div>

                  {/* Continuous Amber-Gold Playhead Needle */}
                  <div
                    style={{ left: `${118 + (playheadMs / 1000) * pxPerSec}px` }}
                    className="absolute top-0 bottom-0 w-0.5 bg-[#F5B451] z-20 pointer-events-none"
                  >
                    <div className="w-2.5 h-2.5 -ml-[4px] bg-[#F5B451] rotate-45 rounded-[1px]" />
                  </div>

                  {/* Track 1: Video */}
                  <div className="flex border-b border-[#252A34]/70 h-[46px]">
                    <div className="w-[118px] shrink-0 px-2.5 flex items-center text-[11px] font-medium text-[#EDF4F6] border-r border-[#252A34] bg-[#14171D]/45">
                      Video
                    </div>
                    <div className="relative flex-1 py-1">
                      {project.clips.map((clip) => {
                        const left = (clip.startMs / 1000) * pxPerSec;
                        const width = Math.max(46, ((clip.endMs - clip.startMs) / 1000) * pxPerSec - 2);
                        const isSel = inspectedClip?.id === clip.id;
                        return (
                          <button
                            key={clip.id}
                            type="button"
                            onClick={() => {
                              setSelectedInspectorClipId(clip.id);
                              onSeek(clip.startMs + 80);
                              if (clip.isGap) setGapFillTargetId(clip.id);
                            }}
                            style={{ left: `${left}px`, width: `${width}px` }}
                            className={`absolute top-1 bottom-1 rounded px-2 text-left overflow-hidden border transition-colors cursor-pointer ${
                              clip.isGap
                                ? 'bg-[#FF4D57]/15 border-[#FF4D57] text-[#FF4D57]'
                                : isSel
                                ? 'bg-[#1B2230] border-[#F5B451] text-[#EDF4F6]'
                                : 'bg-[#14171D] border-[#252A34] text-[#EDF4F6] hover:border-[#7C93A6]'
                            }`}
                          >
                            {isSel && !clip.isGap && (
                              <>
                                <span className="absolute left-0 inset-y-0 w-1 bg-[#F5B451]" />
                                <span className="absolute right-0 inset-y-0 w-1 bg-[#F5B451]" />
                              </>
                            )}
                            <div className="flex items-center justify-between text-[9px] font-timecode text-[#7C93A6]">
                              <span>#{clip.indexNumber}</span>
                              <span>{((clip.endMs - clip.startMs) / 1000).toFixed(1)}s</span>
                            </div>
                            <div className="text-[10px] font-medium truncate">
                              {clip.isGap ? 'Gap · Click Fill' : clip.title}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Track 2: Overlay */}
                  <div className="flex border-b border-[#252A34]/70 h-[34px]">
                    <div className="w-[118px] shrink-0 px-2.5 flex items-center text-[11px] text-[#7C93A6] border-r border-[#252A34] bg-[#14171D]/45">
                      Overlay
                    </div>
                    <div className="relative flex-1 py-1">
                      {project.overlays.map((ov) => (
                        <button
                          key={ov.id}
                          type="button"
                          onClick={() => {
                            setSelectedOverlayId(ov.id);
                            setInspectorTab('overlay');
                            onSeek(ov.startMs + 40);
                          }}
                          style={{
                            left: `${(ov.startMs / 1000) * pxPerSec}px`,
                            width: `${Math.max(58, ((ov.endMs - ov.startMs) / 1000) * pxPerSec - 2)}px`,
                          }}
                          className={`absolute top-1 bottom-1 rounded px-2 text-[10px] truncate flex items-center border transition-colors cursor-pointer ${
                            selectedOverlayId === ov.id
                              ? 'bg-[#7FE3F0]/20 border-[#7FE3F0] text-[#7FE3F0]'
                              : 'bg-[#F5B451]/15 border-[#F5B451]/50 text-[#F5B451]'
                          }`}
                        >
                          {ov.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Track 3: Captions */}
                  <div className="flex border-b border-[#252A34]/70 h-[30px]">
                    <div className="w-[118px] shrink-0 px-2.5 flex items-center text-[11px] text-[#7C93A6] border-r border-[#252A34] bg-[#14171D]/45">
                      Captions
                    </div>
                    <div className="relative flex-1 py-1">
                      {project.captions.map((cap) => (
                        <button
                          key={cap.id}
                          type="button"
                          onClick={() => onSeek(cap.startMs)}
                          style={{
                            left: `${(cap.startMs / 1000) * pxPerSec}px`,
                            width: `${Math.max(46, ((cap.endMs - cap.startMs) / 1000) * pxPerSec - 2)}px`,
                          }}
                          className="absolute top-1 bottom-1 rounded px-2 bg-[#14171D] border border-[#252A34] text-[10px] text-[#EDF4F6] truncate text-left cursor-pointer"
                        >
                          {cap.text}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Track 4: VO (Voiceover) — Real WaveSurfer.js Waveform */}
                  <div className="flex border-b border-[#252A34]/70 h-[38px]">
                    <div className="w-[118px] shrink-0 px-2.5 flex items-center text-[11px] text-[#7FE3F0] border-r border-[#252A34] bg-[#14171D]/45">
                      VO (Voiceover)
                    </div>
                    <div className="relative flex-1 flex items-center px-1">
                      <WaveSurferTrack
                        trackKind="vo"
                        durationMs={totalDurationMs}
                        playheadMs={playheadMs}
                        pxPerSec={pxPerSec}
                        hasContent={hasVoAudio}
                        silenceTrimmedGaps={silenceGaps}
                        onSeekMs={onSeek}
                        audioSeed={project.scriptLines.length}
                      />
                    </div>
                  </div>

                  {/* Track 5: SFX (Sound FX) — Real WaveSurfer.js + Paired SFX Chips */}
                  <div className="flex border-b border-[#252A34]/70 h-[34px]">
                    <div className="w-[118px] shrink-0 px-2.5 flex items-center text-[11px] text-[#7C93A6] border-r border-[#252A34] bg-[#14171D]/45">
                      SFX (Sound FX)
                    </div>
                    <div className="relative flex-1 flex items-center px-1">
                      <WaveSurferTrack
                        trackKind="sfx"
                        durationMs={totalDurationMs}
                        playheadMs={playheadMs}
                        pxPerSec={pxPerSec}
                        hasContent={hasSfxAudio}
                        onSeekMs={onSeek}
                        audioSeed={project.clips.length}
                      />
                      {project.clips
                        .filter((c) => c.pairedSfx !== 'none')
                        .map((clip) => {
                          const presetObj = clip.sfxPresetId
                            ? VAULT_SFX_LIBRARY.find((s) => s.id === clip.sfxPresetId)
                            : undefined;
                          return (
                            <button
                              key={`sfx-${clip.id}`}
                              type="button"
                              onClick={() => {
                                if (presetObj) {
                                  studioAudio.playVaultSfx(presetObj, project.audio);
                                } else {
                                  studioAudio.playTransitionSfx(clip.pairedSfx, project.audio);
                                }
                              }}
                              style={{ left: `${(clip.startMs / 1000) * pxPerSec}px` }}
                              className="absolute top-1 bottom-1 px-2 rounded bg-[#14171D]/90 border border-[#F5B451]/60 text-[10px] text-[#F5B451] whitespace-nowrap cursor-pointer z-10"
                            >
                              {clip.sfxPresetName || clip.pairedSfx}
                            </button>
                          );
                        })}
                    </div>
                  </div>

                  {/* Track 6: BGM (Music) — Real WaveSurfer.js Waveform */}
                  <div className="flex h-[36px]">
                    <div className="w-[118px] shrink-0 px-2.5 flex items-center text-[11px] text-[#7C93A6] border-r border-[#252A34] bg-[#14171D]/45">
                      BGM (Music)
                    </div>
                    <div className="relative flex-1 flex items-center px-1">
                      <WaveSurferTrack
                        trackKind="bgm"
                        durationMs={totalDurationMs}
                        playheadMs={playheadMs}
                        pxPerSec={pxPerSec}
                        hasContent={hasBgmAudio}
                        onSeekMs={onSeek}
                        audioSeed={project.audio.bgmVolume}
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Compact Stereo L/R dB Audio VU Meter */}
              <div
                aria-label="Stereo Master Output VU Meter"
                className="hidden sm:flex w-8 shrink-0 bg-[#0A0B0D] border border-[#252A34] rounded-lg p-1 flex-col justify-between items-center select-none"
              >
                <span className="text-[8px] font-timecode text-[#7C93A6]">dB</span>
                <div className="flex-1 w-full flex items-end justify-center gap-0.5 py-0.5">
                  {[0, 1].map((ch) => (
                    <div key={ch} className="w-1.5 h-full flex flex-col justify-end gap-[1.5px]">
                      {Array.from({ length: 12 }).map((_, seg) => {
                        const level = isPlaying ? 8 + ((Math.floor(playheadMs / 120) + ch * 2) % 4) : 6;
                        const active = 12 - seg <= level;
                        const color =
                          seg < 2
                            ? 'bg-[#FF4D57]'
                            : seg < 4
                            ? 'bg-[#F5B451]'
                            : 'bg-[#7FE3F0]';
                        return (
                          <span
                            key={seg}
                            className={`w-full flex-1 rounded-[1px] ${active ? color : 'bg-[#1B1F27]'}`}
                          />
                        );
                      })}
                    </div>
                  ))}
                </div>
                <span className="text-[8px] font-timecode text-[#7C93A6]">L·R</span>
              </div>
            </div>
          </section>
        </Panel>
      </Group>

      {/* Interactive 3-Step Smart Crop -> Pixel Background Remover -> Depth/B&W Studio */}
      <SmartCutoutModal
        open={cutoutModalOpen}
        clip={inspectedClip}
        imageUrl={inspectedAsset?.url ?? ''}
        fps={project.fps}
        onClose={() => setCutoutModalOpen(false)}
        onApply={(clipId, config) => {
          onUpdateClip(clipId, {
            smartFocusEnabled: config.enabled && config.isolationEffect !== 'none',
            focusBlurStrength: config.blurStrength,
            subjectCutout: config,
          });
        }}
      />

      {/* Smart Gap-Filling Choice Modal (Radix Dialog) */}
      <StudioDialog
        open={Boolean(gapFillTargetId)}
        onOpenChange={(open) => {
          if (!open) setGapFillTargetId(null);
        }}
        title="Smart Offline Gap-Filling"
        description="Voiceover narration extends past visuals here. Pick how to fill this slot 100% offline."
        maxWidthClass="max-w-lg"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {(
            [
              [
                'composite',
                'Multi-Image Scene Compositing',
                'Combine subject cutout, foreground prop & scenic background 100% offline.',
              ],
              [
                'extend-neighbor',
                'Extend Neighboring Clip Motion',
                'Stretch smooth 0–100% Ken Burns Zoom-In/Zoom-Out motion cleanly.',
              ],
              [
                'broll-pull',
                'Auto-Pull Tagged B-Roll',
                'Match B-roll from your tagged library or Custom Asset Packs.',
              ],
              [
                'gemma-ai',
                project.aiBridge.gemmaStatus === 'ready'
                  ? 'Offline Google Gemma Image'
                  : 'Gemma AI (Falls back to Composite offline)',
                'Generate style-matched visual locally when Gemma or agent is active.',
              ],
            ] as const
          ).map(([mode, title, desc]) => (
            <button
              key={mode}
              type="button"
              onClick={() => {
                if (gapFillTargetId) onGapFill(gapFillTargetId, mode);
                setGapFillTargetId(null);
              }}
              className="text-left p-3.5 rounded-lg bg-[#0A0B0D] border border-[#252A34] hover:border-[#F5B451] transition-colors cursor-pointer"
            >
              <div className="text-xs font-semibold text-[#EDF4F6] flex items-center gap-1.5">
                <Wand2 className="w-3.5 h-3.5 text-[#F5B451]" />
                {title}
              </div>
              <p className="text-[11px] text-[#7C93A6] mt-1 leading-snug">{desc}</p>
            </button>
          ))}
        </div>
      </StudioDialog>
    </div>
  );
};
