import React, { useState } from 'react';
import {
  CheckCircle2,
  Layers,
  MapPin,
  Move,
  Plus,
  Scissors,
  Sliders,
  Sparkles,
  Wand2,
} from 'lucide-react';
import { formatTimecode } from '../engines/timelineEngine';
import type { ChannelBrandingProfile, ScriptLine, StudioProject, VisualFixCard } from '../types/studio';

interface ScriptFixViewProps {
  project: StudioProject;
  onUpdateScriptLine: (lineId: string, text: string) => void;
  onAddScriptLine: () => void;
  onSeekToMs: (ms: number) => void;
  onRunFixCommand: (commandText: string, cardId?: string) => string;
  onAddCustomFixCard: (card: VisualFixCard) => void;
  onSwitchChannelProfile: (profileId: string) => void;
  onUpdateChannelProfile: (profileId: string, patch: Partial<ChannelBrandingProfile>) => void;
  onToggleReviewPinAccepted: (pinId: string) => void;
}

export const ScriptFixView: React.FC<ScriptFixViewProps> = ({
  project,
  onUpdateScriptLine,
  onAddScriptLine,
  onSeekToMs,
  onRunFixCommand,
  onAddCustomFixCard,
  onSwitchChannelProfile,
  onUpdateChannelProfile,
  onToggleReviewPinAccepted,
}) => {
  const [customIssue, setCustomIssue] = useState('');
  const [lastFixSummary, setLastFixSummary] = useState('');

  const activeChannel =
    project.channelProfiles.find((p) => p.id === project.activeChannelId) ??
    project.channelProfiles[0];

  const gapCount = project.clips.filter((c) => c.isGap).length;
  const openPinsCount = project.reviewPins.filter((p) => !p.accepted).length;

  const renderCardIcon = (iconKey: string) => {
    switch (iconKey) {
      case 'layers':
        return <Layers className="w-5 h-5 text-[#F5B451]" />;
      case 'scissors':
        return <Scissors className="w-5 h-5 text-[#7FE3F0]" />;
      case 'sparkles':
        return <Sparkles className="w-5 h-5 text-[#F5B451]" />;
      case 'sliders':
        return <Sliders className="w-5 h-5 text-[#7FE3F0]" />;
      default:
        return <Move className="w-5 h-5 text-[#F5B451]" />;
    }
  };

  const handleSubmitCustomProblem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customIssue.trim()) return;
    const card: VisualFixCard = {
      id: `fix-custom-${Date.now()}`,
      title: customIssue.trim().slice(0, 46),
      description: customIssue.trim(),
      category: 'Custom',
      iconKey: 'sparkles',
      commandText: customIssue.trim(),
      applied: false,
    };
    onAddCustomFixCard(card);
    const summary = onRunFixCommand(customIssue.trim(), card.id);
    setLastFixSummary(summary);
    setCustomIssue('');
  };

  return (
    <div className="space-y-6">
      {/* Smart Project Checklist & Channel Branding Readiness Bar */}
      <section className="bg-[#14171D] border border-[#252A34] rounded-xl p-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-base font-semibold text-[#EDF4F6]">
              Project Readiness &amp; Channel Branding Profile
            </h2>
            <div className="mt-1.5 flex flex-wrap items-center gap-3 text-xs text-[#7C93A6]">
              <span className={gapCount === 0 ? 'text-[#34D399]' : 'text-[#FF4D57]'}>
                {gapCount === 0 ? 'All visual slots filled' : `${gapCount} visual gap awaiting Smart Fill`}
              </span>
              <span aria-hidden="true">·</span>
              <span>{project.scriptLines.length} VO-synced lines</span>
              <span aria-hidden="true">·</span>
              <span>{openPinsCount} open review pins</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {activeChannel && (
              <div className="flex items-center gap-2.5 bg-[#0A0B0D] border border-[#252A34] rounded-lg px-3 py-1.5">
                <img
                  src={activeChannel.logoDataUrl}
                  alt={activeChannel.channelName}
                  className="w-7 h-7 rounded-full object-cover"
                />
                <input
                  type="text"
                  value={activeChannel.channelName}
                  onChange={(e) =>
                    onUpdateChannelProfile(activeChannel.id, { channelName: e.target.value })
                  }
                  aria-label="Channel Name"
                  className="bg-transparent text-xs font-semibold text-[#EDF4F6] w-28 focus:outline-none"
                />
              </div>
            )}

            <select
              value={project.activeChannelId}
              onChange={(e) => onSwitchChannelProfile(e.target.value)}
              aria-label="Select Channel Branding Template"
              className="bg-[#0A0B0D] border border-[#252A34] rounded-lg px-3 py-2 text-xs text-[#EDF4F6]"
            >
              {project.channelProfiles.map((prof) => (
                <option key={prof.id} value={prof.id}>
                  Brand: {prof.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      {/* Main Split: Two-Way Synced Script Editor + Whole-Video Problem Fixer */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Two-Way Synced Script Editor */}
        <section className="lg:col-span-6 bg-[#14171D] border border-[#252A34] rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-display text-sm font-semibold text-[#EDF4F6]">
                Two-Way Synced Voiceover Script
              </h3>
              <p className="text-xs text-[#7C93A6]">
                Editing any sentence immediately updates timeline captions and clip alignment.
              </p>
            </div>
            <button
              type="button"
              onClick={onAddScriptLine}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#0A0B0D] border border-[#252A34] text-xs font-medium text-[#EDF4F6] hover:border-[#F5B451]"
            >
              <Plus className="w-3.5 h-3.5 text-[#F5B451]" />
              Add Line
            </button>
          </div>

          <div className="space-y-3">
            {project.scriptLines.map((line: ScriptLine) => (
              <div
                key={line.id}
                className="p-3.5 rounded-lg bg-[#0A0B0D] border border-[#252A34] space-y-2"
              >
                <div className="flex items-center justify-between text-[11px] text-[#7C93A6]">
                  <button
                    type="button"
                    onClick={() => onSeekToMs(line.startMs)}
                    className="font-timecode text-[#F5B451] hover:underline"
                  >
                    Line #{line.order} · {formatTimecode(line.startMs, project.fps)} → {formatTimecode(line.endMs, project.fps)}
                  </button>
                  <span className="font-timecode">
                    {((line.endMs - line.startMs) / 1000).toFixed(1)}s · Trimmed {line.silenceTrimmedMs}ms
                  </span>
                </div>
                <textarea
                  rows={2}
                  value={line.text}
                  onChange={(e) => onUpdateScriptLine(line.id, e.target.value)}
                  className="w-full bg-[#14171D] border border-[#252A34] rounded-md px-3 py-2 text-xs text-[#EDF4F6] leading-relaxed focus:outline-none focus:border-[#F5B451]"
                />
              </div>
            ))}
          </div>
        </section>

        {/* Whole-Video Problem Fixer & Global Notes Board */}
        <section className="lg:col-span-6 bg-[#14171D] border border-[#252A34] rounded-xl p-5 space-y-4">
          <div>
            <h3 className="font-display text-sm font-semibold text-[#EDF4F6]">
              Whole-Video Problem Fixer &amp; Global Notes Board
            </h3>
            <p className="text-xs text-[#7C93A6] mt-0.5">
              One-tap graphical quick-fix cards or describe any issue to resolve it across all clips 100% offline.
            </p>
          </div>

          {lastFixSummary && (
            <div className="p-3 rounded-lg bg-[#0A0B0D] border border-[#7FE3F0]/50 text-xs text-[#7FE3F0] flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{lastFixSummary}</span>
            </div>
          )}

          {/* Graphical Custom Problem Input */}
          <form
            onSubmit={handleSubmitCustomProblem}
            className="p-3.5 rounded-xl bg-[#0A0B0D] border border-[#252A34] space-y-2.5"
          >
            <label className="block text-xs font-medium text-[#EDF4F6]">
              Describe a Whole-Video Fix
              <input
                type="text"
                value={customIssue}
                onChange={(e) => setCustomIssue(e.target.value)}
                placeholder="e.g. Blend all cutout edges, trim pauses, and duck background music"
                className="mt-1.5 w-full bg-[#14171D] border border-[#252A34] rounded-lg px-3 py-2 text-xs text-[#EDF4F6] placeholder-[#7C93A6] focus:outline-none focus:border-[#F5B451]"
              />
            </label>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] text-[#7C93A6]">
                Engine: {project.aiBridge.activeBridge === 'builtin' ? 'Offline Smart Command Parser' : project.aiBridge.activeBridge}
              </span>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#F5B451] text-[#0A0B0D] text-xs font-semibold hover:bg-[#f7c26d]"
              >
                <Wand2 className="w-3.5 h-3.5" />
                Fix Whole Video
              </button>
            </div>
          </form>

          {/* Illustrated Quick-Fix Problem Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {project.fixCards.map((card) => (
              <div
                key={card.id}
                className="p-3.5 rounded-xl bg-[#0A0B0D] border border-[#252A34] flex flex-col justify-between gap-3"
              >
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-lg bg-[#14171D] border border-[#252A34] flex items-center justify-center shrink-0">
                    {renderCardIcon(card.iconKey)}
                  </div>
                  <div>
                    <div className="text-xs font-semibold text-[#EDF4F6]">{card.title}</div>
                    <p className="text-[11px] text-[#7C93A6] mt-0.5 leading-snug">
                      {card.description}
                    </p>
                  </div>
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-[#252A34]">
                  <span className="text-[11px] text-[#7C93A6]">{card.category}</span>
                  <button
                    type="button"
                    aria-label={`Apply ${card.title}`}
                    onClick={() => {
                      const summary = onRunFixCommand(card.commandText, card.id);
                      setLastFixSummary(summary);
                    }}
                    className={`px-3 py-1 rounded text-[11px] font-semibold transition-colors ${
                      card.applied
                        ? 'bg-[#34D399]/15 text-[#34D399]'
                        : 'bg-[#F5B451] text-[#0A0B0D] hover:bg-[#f7c26d]'
                    }`}
                  >
                    {card.applied ? 'Applied · Re-Run' : 'Apply Fix'}
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Timestamped Review Pins List */}
          <div className="pt-2 border-t border-[#252A34]">
            <h4 className="text-xs font-semibold text-[#EDF4F6] mb-2.5">
              Timestamped Review Notes &amp; Spatial Pins ({project.reviewPins.length})
            </h4>
            <div className="space-y-2">
              {project.reviewPins.map((pin) => (
                <div
                  key={pin.id}
                  className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-[#0A0B0D] border border-[#252A34] text-xs"
                >
                  <button
                    type="button"
                    onClick={() => onSeekToMs(pin.timestampMs)}
                    className="flex items-center gap-2 text-left min-w-0"
                  >
                    <MapPin className="w-3.5 h-3.5 text-[#F5B451] shrink-0" />
                    <span className="font-timecode text-[#F5B451] shrink-0">
                      {formatTimecode(pin.timestampMs, project.fps)}
                    </span>
                    <span className="text-[#EDF4F6] truncate">{pin.instruction}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleReviewPinAccepted(pin.id)}
                    className={`px-2 py-0.5 rounded text-[11px] font-medium shrink-0 ${
                      pin.accepted ? 'text-[#34D399]' : 'text-[#FF4D57]'
                    }`}
                  >
                    {pin.accepted ? 'Resolved' : 'Mark Fixed'}
                  </button>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
