import React, { useMemo, useState } from 'react';
import { Check, Film, Layers, Music, Sparkles, Type, X } from 'lucide-react';
import { findBestInsertionSlot, formatTimecode } from '../engines/timelineEngine';
import { ALL_TRANSITIONS } from '../data/presetsLibrary';
import type {
  MediaAsset,
  OverlayKind,
  SfxType,
  StudioProject,
  TransitionType,
} from '../types/studio';

interface SmartInsertModalProps {
  asset: MediaAsset | null;
  project: StudioProject;
  onClose: () => void;
  onConfirm: (payload: {
    asset: MediaAsset;
    afterClipIndex: number;
    transitionIn: TransitionType;
    transitionInFrames: number;
    pairedSfx: SfxType;
    sfxVolume: number;
    zoomEnd: number;
    focusBlur: number;
    overlayKind: 'none' | OverlayKind;
    captionText: string;
  }) => void;
}

const TRANSITIONS = ALL_TRANSITIONS;

export const SmartInsertModal: React.FC<SmartInsertModalProps> = ({
  asset,
  project,
  onClose,
  onConfirm,
}) => {
  const bestMatch = useMemo(() => {
    if (!asset) return null;
    return findBestInsertionSlot(project.clips, project.scriptLines, asset);
  }, [asset, project.clips, project.scriptLines]);

  const [afterClipIndex, setAfterClipIndex] = useState<number>(bestMatch?.afterClipIndex ?? 1);
  const [transitionIn, setTransitionIn] = useState<TransitionType>('zoom-blur');
  const [transitionInFrames, setTransitionInFrames] = useState<number>(12);
  const [pairedSfx, setPairedSfx] = useState<SfxType>('swoosh');
  const [sfxVolume, setSfxVolume] = useState<number>(0.65);
  const [zoomEnd, setZoomEnd] = useState<number>(1.18);
  const [focusBlur, setFocusBlur] = useState<number>(6);
  const [overlayKind, setOverlayKind] = useState<'none' | OverlayKind>('none');
  const [captionText, setCaptionText] = useState<string>(
    bestMatch?.matchedLine?.text ?? asset?.autoDescription ?? 'Inserted visual cutaway'
  );

  if (!asset || !bestMatch) return null;

  const prevClip = project.clips.find((c) => c.indexNumber === afterClipIndex);
  const nextClip = project.clips.find((c) => c.indexNumber === afterClipIndex + 1);
  const slotTimestamp = prevClip ? prevClip.endMs : 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
      role="dialog"
      aria-label="Smart Clip Insertion Preview"
    >
      <div className="w-full max-w-3xl bg-[#14171D] border border-[#252A34] rounded-xl overflow-hidden shadow-2xl max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#252A34]">
          <div>
            <h2 className="font-display text-base font-semibold text-[#EDF4F6]">
              Smart Clip Insertion Preview
            </h2>
            <p className="text-xs text-[#7C93A6] mt-0.5">
              {bestMatch.reason} · {bestMatch.confidencePct}% voiceover fit
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Smart Clip Insertion"
            className="p-2 rounded-lg text-[#7C93A6] hover:text-[#EDF4F6] hover:bg-[#252A34]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-5">
          {/* Before -> New Clip -> After Strip */}
          <div className="bg-[#0A0B0D] border border-[#252A34] rounded-lg p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div className="text-xs text-[#7FE3F0] font-medium">
                Voiceover Timestamp: <span className="font-timecode">{formatTimecode(slotTimestamp, project.fps)}</span>
              </div>
              <label className="flex items-center gap-2 text-xs text-[#7C93A6]">
                <span>Choose Another Slot:</span>
                <select
                  value={afterClipIndex}
                  onChange={(e) => setAfterClipIndex(Number(e.target.value))}
                  className="bg-[#14171D] border border-[#252A34] rounded px-2.5 py-1 text-xs text-[#EDF4F6]"
                >
                  <option value={0}>Before Clip #1 (Intro)</option>
                  {project.clips.map((c) => (
                    <option key={c.id} value={c.indexNumber}>
                      After Clip #{c.indexNumber} ({c.title})
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-center">
              <div className="p-3 rounded-lg bg-[#14171D] border border-[#252A34]">
                <div className="text-[11px] font-timecode text-[#7C93A6]">
                  {prevClip ? `Clip #${prevClip.indexNumber}` : 'Start'}
                </div>
                <div className="text-xs font-medium text-[#EDF4F6] truncate mt-1">
                  {prevClip ? prevClip.title : 'Timeline Start'}
                </div>
              </div>

              <div className="p-3 rounded-lg bg-[#14171D] border border-[#F5B451]">
                <div className="text-[11px] font-timecode text-[#F5B451]">New Clip Slot</div>
                <div className="text-xs font-semibold text-[#EDF4F6] truncate mt-1">{asset.name}</div>
              </div>

              <div className="p-3 rounded-lg bg-[#14171D] border border-[#252A34]">
                <div className="text-[11px] font-timecode text-[#7C93A6]">
                  {nextClip ? `Clip #${nextClip.indexNumber}` : 'End'}
                </div>
                <div className="text-xs font-medium text-[#EDF4F6] truncate mt-1">
                  {nextClip ? nextClip.title : 'Timeline End'}
                </div>
              </div>
            </div>
          </div>

          {/* Inline Layer Controls */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 rounded-lg bg-[#0A0B0D] border border-[#252A34] space-y-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#EDF4F6]">
                <Film className="w-3.5 h-3.5 text-[#F5B451]" />
                <span>Transitions &amp; Motion Keyframes</span>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <label className="block text-[11px] text-[#7C93A6]">
                  Incoming Transition
                  <select
                    value={transitionIn}
                    onChange={(e) => setTransitionIn(e.target.value as TransitionType)}
                    className="mt-1 w-full bg-[#14171D] border border-[#252A34] rounded px-2 py-1.5 text-xs text-[#EDF4F6]"
                  >
                    {TRANSITIONS.map((t) => (
                      <option key={t.value} value={t.value}>{t.label}</option>
                    ))}
                  </select>
                </label>
                <label className="block text-[11px] text-[#7C93A6]">
                  Frame Count
                  <input
                    type="number"
                    min={4}
                    max={48}
                    value={transitionInFrames}
                    onChange={(e) => setTransitionInFrames(Number(e.target.value))}
                    className="mt-1 w-full bg-[#14171D] border border-[#252A34] rounded px-2 py-1.5 text-xs font-timecode text-[#EDF4F6]"
                  />
                </label>
              </div>
              <label className="block text-[11px] text-[#7C93A6]">
                Ken Burns End Zoom ({zoomEnd.toFixed(2)}x)
                <input
                  type="range"
                  min={1}
                  max={1.45}
                  step={0.02}
                  value={zoomEnd}
                  onChange={(e) => setZoomEnd(Number(e.target.value))}
                  className="studio-range w-full mt-1.5"
                />
              </label>
              <label className="block text-[11px] text-[#7C93A6]">
                Subject Focus Blur ({focusBlur}px)
                <input
                  type="range"
                  min={0}
                  max={20}
                  step={1}
                  value={focusBlur}
                  onChange={(e) => setFocusBlur(Number(e.target.value))}
                  className="studio-range w-full mt-1.5"
                />
              </label>
            </div>

            <div className="p-4 rounded-lg bg-[#0A0B0D] border border-[#252A34] space-y-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#EDF4F6]">
                <Music className="w-3.5 h-3.5 text-[#7FE3F0]" />
                <span>Paired SFX &amp; Overlay Layer</span>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <label className="block text-[11px] text-[#7C93A6]">
                  Transition SFX
                  <select
                    value={pairedSfx}
                    onChange={(e) => setPairedSfx(e.target.value as SfxType)}
                    className="mt-1 w-full bg-[#14171D] border border-[#252A34] rounded px-2 py-1.5 text-xs text-[#EDF4F6]"
                  >
                    <option value="soft-pop">Soft Pop</option>
                    <option value="swoosh">Swoosh</option>
                    <option value="zoom-whoosh">Zoom Whoosh</option>
                    <option value="bass-pulse">Bass Pulse</option>
                    <option value="none">None</option>
                  </select>
                </label>
                <label className="block text-[11px] text-[#7C93A6]">
                  Overlay Graphic
                  <select
                    value={overlayKind}
                    onChange={(e) => setOverlayKind(e.target.value as typeof overlayKind)}
                    className="mt-1 w-full bg-[#14171D] border border-[#252A34] rounded px-2 py-1.5 text-xs text-[#EDF4F6]"
                  >
                    <option value="none">No Extra Overlay</option>
                    <option value="subscribe-cta">Subscribe CTA</option>
                    <option value="like-bell">Like + Share Burst</option>
                    <option value="follow-handle">Social @Handle Badge</option>
                    <option value="split-comparison-banner">Split Comparison Banner</option>
                    <option value="arrow-callout">Arrow Callout</option>
                    <option value="lower-third">Lower Third</option>
                  </select>
                </label>
              </div>
              <label className="block text-[11px] text-[#7C93A6]">
                SFX Volume ({Math.round(sfxVolume * 100)}%)
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={sfxVolume}
                  onChange={(e) => setSfxVolume(Number(e.target.value))}
                  className="studio-range w-full mt-1.5"
                />
              </label>
              <label className="block text-[11px] text-[#7C93A6]">
                <span className="inline-flex items-center gap-1.5 mb-1">
                  <Type className="w-3 h-3 text-[#F5B451]" />
                  Synced Caption Text
                </span>
                <input
                  type="text"
                  value={captionText}
                  onChange={(e) => setCaptionText(e.target.value)}
                  className="w-full bg-[#14171D] border border-[#252A34] rounded px-2.5 py-1.5 text-xs text-[#EDF4F6]"
                />
              </label>
            </div>
          </div>
        </div>

        <div className="px-5 py-3.5 border-t border-[#252A34] flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg border border-[#252A34] text-xs font-medium text-[#7C93A6] hover:text-[#EDF4F6]"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() =>
              onConfirm({
                asset,
                afterClipIndex,
                transitionIn,
                transitionInFrames,
                pairedSfx,
                sfxVolume,
                zoomEnd,
                focusBlur,
                overlayKind,
                captionText,
              })
            }
            className="inline-flex items-center gap-2 px-5 py-2 rounded-lg bg-[#F5B451] text-[#0A0B0D] text-xs font-semibold hover:bg-[#f7c26d] transition-colors"
          >
            <Check className="w-4 h-4" />
            Confirm Fit &amp; Insert Clip
          </button>
        </div>
      </div>
    </div>
  );
};
