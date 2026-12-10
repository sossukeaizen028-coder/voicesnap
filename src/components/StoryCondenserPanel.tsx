import React, { useMemo, useRef, useState } from 'react';
import {
  Clock,
  Film,
  FolderUp,
  Music,
  Play,
  Scissors,
  Sparkles,
  Sun,
  Sunrise,
  Sunset,
} from 'lucide-react';
import { VAULT_BGM_LIBRARY } from '../data/megaAssetVault';
import {
  buildRawSegmentsFromFiles,
  condenseStorySegmentsToProject,
  createSampleFullDayRawSegments,
} from '../engines/storyCondenserEngine';
import type { RawStorySegment, StudioProject } from '../types/studio';

interface StoryCondenserPanelProps {
  project: StudioProject;
  onApplyCondensedProject: (nextProject: StudioProject, summaryLabel: string) => void;
}

const TARGET_PRESETS = [8, 10, 20] as const;

export const StoryCondenserPanel: React.FC<StoryCondenserPanelProps> = ({
  project,
  onApplyCondensedProject,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const createdUrlsRef = useRef<string[]>([]);
  const appliedUrlsRef = useRef<Set<string>>(new Set());
  const [rawSegments, setRawSegments] = useState<RawStorySegment[]>([]);
  const [targetMinutes, setTargetMinutes] = useState<number>(10);
  const [customMinutes, setCustomMinutes] = useState<string>('12');
  const [useCustom, setUseCustom] = useState<boolean>(false);
  const [selectedBgmId, setSelectedBgmId] = useState<string>(VAULT_BGM_LIBRARY[0].id);

  const effectiveTargetMinutes = useMemo(() => {
    if (!useCustom) return targetMinutes;
    const parsed = Number(customMinutes);
    return Number.isFinite(parsed) && parsed >= 1 ? Math.min(180, Math.round(parsed)) : 10;
  }, [useCustom, targetMinutes, customMinutes]);

  const selectedBgm = useMemo(
    () => VAULT_BGM_LIBRARY.find((b) => b.id === selectedBgmId) ?? VAULT_BGM_LIBRARY[0],
    [selectedBgmId]
  );

  const previewResult = useMemo(
    () =>
      rawSegments.length > 0
        ? condenseStorySegmentsToProject(project, rawSegments, effectiveTargetMinutes, {
            bgmTitle: `${selectedBgm.title} (${selectedBgm.bpm} BPM)`,
          })
        : null,
    [project, rawSegments, effectiveTargetMinutes, selectedBgm]
  );

  const handleUploadRawClips = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    for (const oldUrl of createdUrlsRef.current) {
      if (!appliedUrlsRef.current.has(oldUrl)) URL.revokeObjectURL(oldUrl);
    }
    const nextUrls: string[] = [];
    const mapped = Array.from(files).map((f) => {
      const assetUrl = URL.createObjectURL(f);
      nextUrls.push(assetUrl);
      return {
        name: f.name,
        sizeBytes: f.size,
        assetUrl,
      };
    });
    createdUrlsRef.current = nextUrls;
    setRawSegments(buildRawSegmentsFromFiles(mapped));
  };

  const rawMinutes = previewResult ? Math.round(previewResult.summary.totalRawDurationMs / 60000) : 0;
  const removedMinutes = previewResult ? Math.round(previewResult.summary.deadAirRemovedMs / 60000) : 0;

  return (
    <section
      aria-label="Full-Day Story and Long Footage Auto-Condenser"
      className="bg-[#14171D] border border-[#252A34] rounded-xl p-5 space-y-4"
    >
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-base font-semibold text-[#EDF4F6] flex items-center gap-2">
            <Clock className="w-4 h-4 text-[#F5B451]" />
            Full-Day Story &amp; Long Footage Auto-Condenser
          </h2>
          <p className="text-xs text-[#7C93A6] mt-0.5">
            Upload 1–8+ hours of morning-to-night recordings and condense dead air into an 8, 10, 20-minute, or custom narrative cut with chronological Morning → Afternoon → Evening pacing.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept="video/*,audio/*"
            className="hidden"
            onChange={(e) => {
              handleUploadRawClips(e.target.files);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            onClick={() => setRawSegments(createSampleFullDayRawSegments())}
            className="min-h-[44px] px-3 py-2 rounded-lg bg-[#0A0B0D] border border-[#252A34] text-xs font-medium text-[#7FE3F0] hover:border-[#7FE3F0] whitespace-nowrap"
          >
            Load 4.5h Sample Day
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="min-h-[44px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0A0B0D] border border-[#252A34] text-xs font-medium text-[#EDF4F6] hover:border-[#F5B451] whitespace-nowrap"
          >
            <FolderUp className="w-4 h-4 text-[#F5B451]" />
            Upload Long Footage
          </button>
        </div>
      </div>

      {/* Target Duration Controls + Music Match + Assemble CTA */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center p-3.5 rounded-lg bg-[#0A0B0D] border border-[#252A34]">
        <div className="lg:col-span-5 space-y-2">
          <div className="text-[11px] font-medium text-[#7C93A6]">Target Output Runtime</div>
          <div className="flex flex-wrap items-center gap-1.5">
            {TARGET_PRESETS.map((mins) => {
              const active = !useCustom && targetMinutes === mins;
              return (
                <button
                  key={mins}
                  type="button"
                  onClick={() => {
                    setUseCustom(false);
                    setTargetMinutes(mins);
                  }}
                  className={`min-h-[44px] px-3.5 py-2 rounded-lg text-xs font-timecode font-semibold border transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-[#F5B451] border-[#F5B451] text-[#0A0B0D]'
                      : 'bg-[#14171D] border-[#252A34] text-[#EDF4F6] hover:border-[#F5B451]'
                  }`}
                >
                  {mins} min
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => setUseCustom(true)}
              className={`min-h-[44px] px-3 py-2 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap ${
                useCustom
                  ? 'bg-[#7FE3F0]/15 border-[#7FE3F0] text-[#7FE3F0]'
                  : 'bg-[#14171D] border-[#252A34] text-[#7C93A6] hover:text-[#EDF4F6]'
              }`}
            >
              Custom
            </button>
            {useCustom && (
              <label className="inline-flex items-center gap-1.5 text-xs text-[#7C93A6]">
                <input
                  type="number"
                  min={1}
                  max={180}
                  value={customMinutes}
                  onChange={(e) => setCustomMinutes(e.target.value)}
                  aria-label="Custom Target Minutes"
                  className="w-16 min-h-[44px] bg-[#14171D] border border-[#7FE3F0] rounded-lg px-2.5 py-1.5 text-xs font-timecode text-[#EDF4F6] text-center"
                />
                <span>min</span>
              </label>
            )}
          </div>
        </div>

        <div className="lg:col-span-4 space-y-1.5">
          <label className="block text-[11px] font-medium text-[#7C93A6]">
            <span className="inline-flex items-center gap-1.5 mb-1">
              <Music className="w-3.5 h-3.5 text-[#7FE3F0]" />
              Matched Background Music Bed
            </span>
            <select
              value={selectedBgmId}
              onChange={(e) => setSelectedBgmId(e.target.value)}
              aria-label="Condenser Background Music"
              className="w-full min-h-[44px] bg-[#14171D] border border-[#252A34] rounded-lg px-3 py-2 text-xs text-[#EDF4F6]"
            >
              {VAULT_BGM_LIBRARY.slice(0, 20).map((bgm) => (
                <option key={bgm.id} value={bgm.id}>
                  {bgm.title} · {bgm.genre} ({bgm.bpm} BPM)
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="lg:col-span-3 flex lg:justify-end">
          <button
            type="button"
            disabled={!previewResult || rawSegments.length === 0}
            onClick={() => {
              if (!previewResult) return;
              rawSegments.forEach((s) => {
                if (s.assetUrl) appliedUrlsRef.current.add(s.assetUrl);
              });
              onApplyCondensedProject(
                previewResult.project,
                `Assembled ${effectiveTargetMinutes}-min Morning → Evening cut from ${rawMinutes} min of raw footage`
              );
            }}
            className="min-h-[44px] w-full lg:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#F5B451] text-[#0A0B0D] text-xs font-semibold hover:bg-[#f7c26d] disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            Assemble {effectiveTargetMinutes}-Min Story Cut
          </button>
        </div>
      </div>

      {/* Narrative Pacing & Compression Summary Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
        <div className="p-3 rounded-lg bg-[#0A0B0D] border border-[#252A34]">
          <div className="text-[11px] text-[#7C93A6]">Raw Footage Input</div>
          <div className="font-timecode text-sm font-semibold text-[#EDF4F6] mt-0.5 tabular-nums">
            {rawMinutes} min ({rawSegments.length} clips)
          </div>
        </div>
        <div className="p-3 rounded-lg bg-[#0A0B0D] border border-[#252A34]">
          <div className="text-[11px] text-[#7C93A6] flex items-center gap-1">
            <Scissors className="w-3 h-3 text-[#FF4D57]" />
            Dead Air Stripped
          </div>
          <div className="font-timecode text-sm font-semibold text-[#F5B451] mt-0.5 tabular-nums">
            {previewResult ? `-${removedMinutes} min (${previewResult.summary.compressionRatio}× tight)` : '0 min'}
          </div>
        </div>
        <div className="p-3 rounded-lg bg-[#0A0B0D] border border-[#252A34]">
          <div className="text-[11px] text-[#7C93A6] flex items-center gap-1">
            <Sparkles className="w-3 h-3 text-[#7FE3F0]" />
            Chronological Arc
          </div>
          <div className="font-timecode text-xs font-semibold text-[#7FE3F0] mt-1 tabular-nums">
            AM {previewResult?.summary.chapterCounts.Morning ?? 0} · PM {previewResult?.summary.chapterCounts.Afternoon ?? 0} · Eve {previewResult?.summary.chapterCounts.Evening ?? 0}
          </div>
        </div>
        <div className="p-3 rounded-lg bg-[#0A0B0D] border border-[#252A34]">
          <div className="text-[11px] text-[#7C93A6] flex items-center gap-1">
            <Film className="w-3 h-3 text-[#34D399]" />
            Exact Output Length
          </div>
          <div className="font-timecode text-sm font-semibold text-[#34D399] mt-0.5 tabular-nums">
            {effectiveTargetMinutes}:00.00
          </div>
        </div>
      </div>

      {/* Chronological Morning -> Afternoon -> Evening Beat Preview */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 text-xs">
        {(
          [
            { chapter: 'Morning', Icon: Sunrise, color: '#7FE3F0' },
            { chapter: 'Afternoon', Icon: Sun, color: '#F5B451' },
            { chapter: 'Evening', Icon: Sunset, color: '#FF4D57' },
          ] as const
        ).map(({ chapter, Icon, color }) => {
          const chapterClips = (previewResult?.project.clips ?? []).filter((c) => {
            const seg = rawSegments.find((r) => r.title === c.title);
            return seg?.chapter === chapter;
          });
          const totalSec = Math.round(
            chapterClips.reduce((sum, c) => sum + (c.endMs - c.startMs), 0) / 1000
          );
          return (
            <div
              key={chapter}
              className="p-3 rounded-lg bg-[#0A0B0D] border border-[#252A34] space-y-1.5"
            >
              <div className="flex items-center justify-between">
                <span className="font-semibold text-[#EDF4F6] inline-flex items-center gap-1.5">
                  <Icon className="w-3.5 h-3.5" style={{ color }} />
                  {chapter} Act
                </span>
                <span className="font-timecode text-[11px] text-[#7C93A6] tabular-nums">
                  {chapterClips.length} beats · {Math.floor(totalSec / 60)}m {totalSec % 60}s
                </span>
              </div>
              <div className="space-y-1">
                {chapterClips.slice(0, 2).map((c) => (
                  <div key={c.id} className="text-[11px] text-[#7C93A6] truncate">
                    {c.title}
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};
