import React, { useState } from 'react';
import {
  Crop,
  Film,
  Focus,
  Laugh,
  LayoutTemplate,
  Palette,
  Plus,
  Search,
  Sparkles,
  Zap,
} from 'lucide-react';
import {
  VAULT_EMOJIS,
  VAULT_MOTION_GRAPHICS,
} from '../data/megaAssetVault';
import {
  ALL_TRANSITIONS,
  PREDEFINED_MEMES,
  PREDEFINED_MOTION_LAYOUTS,
  STUDIO_TEMPLATES,
  type MotionLayoutPreset,
} from '../data/presetsLibrary';
import type {
  CutoutIsolationEffect,
  MediaAsset,
  StudioProject,
  StudioTemplatePreset,
  TransitionType,
  VaultEmojiItem,
  VaultMotionGraphicPreset,
} from '../types/studio';

export type StudioDockTab =
  | 'templates'
  | 'motion'
  | 'transitions'
  | 'depth-fx'
  | 'memes'
  | 'media';

interface FilmoraResourceDockProps {
  project: StudioProject;
  activeClipTransition?: TransitionType;
  onApplyTemplate: (template: StudioTemplatePreset) => void;
  onAddMotionOverlay: (preset: MotionLayoutPreset) => void;
  onAddVaultMotionOverlay?: (preset: VaultMotionGraphicPreset) => void;
  onAddEmojiOverlay?: (emoji: VaultEmojiItem) => void;
  onApplyTransitionToSelected: (transition: TransitionType, frames: number) => void;
  onInsertAssetAtPlayhead: (asset: MediaAsset) => void;
  onOpenCutoutModal: () => void;
  onQuickApplyIsolation: (effect: CutoutIsolationEffect, withBehindText?: 'FOCUS' | 'aim high') => void;
}

export const FilmoraResourceDock: React.FC<FilmoraResourceDockProps> = ({
  project,
  activeClipTransition,
  onApplyTemplate,
  onAddMotionOverlay,
  onAddVaultMotionOverlay,
  onAddEmojiOverlay,
  onApplyTransitionToSelected,
  onInsertAssetAtPlayhead,
  onOpenCutoutModal,
  onQuickApplyIsolation,
}) => {
  const [activeTab, setActiveTab] = useState<StudioDockTab>('templates');
  const [mediaQuery, setMediaQuery] = useState('');
  const [motionQuery, setMotionQuery] = useState('');
  const [emojiQuery, setEmojiQuery] = useState('');

  const tabs: { id: StudioDockTab; label: string; Icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'templates', label: 'Templates', Icon: LayoutTemplate },
    { id: 'motion', label: 'Motion', Icon: Sparkles },
    { id: 'transitions', label: 'Transitions', Icon: Zap },
    { id: 'depth-fx', label: 'Depth & FX', Icon: Focus },
    { id: 'memes', label: 'Memes', Icon: Laugh },
    { id: 'media', label: 'Media', Icon: Film },
  ];

  const filteredMedia = project.assets
    .filter((a) => !a.quarantined && a.url)
    .filter((a) =>
      mediaQuery.trim()
        ? a.name.toLowerCase().includes(mediaQuery.toLowerCase()) ||
          a.tags.some((t) => t.toLowerCase().includes(mediaQuery.toLowerCase()))
        : true
    );

  return (
    <aside className="bg-[#14171D] border border-[#252A34] rounded-xl overflow-hidden flex flex-col">
      {/* Category Rail */}
      <div
        role="tablist"
        aria-label="Studio Resource & FX Tabs"
        className="grid grid-cols-3 sm:grid-cols-6 lg:grid-cols-3 gap-1 p-2 border-b border-[#252A34] bg-[#0A0B0D]/70"
      >
        {tabs.map(({ id, label, Icon }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(id)}
              className={`min-h-[42px] px-2 py-1.5 rounded-lg flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors whitespace-nowrap ${
                active
                  ? 'bg-[#F5B451]/15 border border-[#F5B451] text-[#F5B451]'
                  : 'bg-[#14171D] border border-[#252A34] text-[#7C93A6] hover:text-[#EDF4F6]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{label}</span>
            </button>
          );
        })}
      </div>

      {/* Resource Body */}
      <div className="p-3 space-y-2.5 max-h-[310px] overflow-y-auto">
        {activeTab === 'templates' && (
          <div className="space-y-2">
            <div className="text-[11px] text-[#7C93A6]">
              1-click pre-customized edits with beat transitions, banners &amp; lighting.
            </div>
            {STUDIO_TEMPLATES.map((tpl) => (
              <div
                key={tpl.id}
                className="p-2.5 rounded-lg bg-[#0A0B0D] border border-[#252A34] hover:border-[#F5B451]/70 transition-colors space-y-1.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-[10px] font-timecode text-[#7FE3F0] uppercase">
                      {tpl.category} · {tpl.aspectRatio}
                    </div>
                    <div className="text-xs font-semibold text-[#EDF4F6] mt-0.5">{tpl.name}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onApplyTemplate(tpl)}
                    aria-label={`Apply ${tpl.name}`}
                    className="shrink-0 px-2.5 py-1 rounded bg-[#F5B451] text-[#0A0B0D] text-[11px] font-semibold hover:bg-[#f7c26d]"
                  >
                    Apply
                  </button>
                </div>
                <p className="text-[11px] text-[#7C93A6] leading-snug">{tpl.description}</p>
              </div>
            ))}
          </div>
        )}

        {activeTab === 'motion' && (
          <div className="space-y-2">
            <div className="text-[11px] text-[#7C93A6]">
              Quick presets + 100 built-in motion templates (customize Logo &amp; @Handle on right).
            </div>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#7C93A6] absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={motionQuery}
                onChange={(e) => setMotionQuery(e.target.value)}
                placeholder="Filter 100 motion templates..."
                className="w-full bg-[#0A0B0D] border border-[#252A34] rounded-lg pl-8 pr-2.5 py-1.5 text-[11px] text-[#EDF4F6]"
              />
            </div>
            {!motionQuery.trim() &&
              PREDEFINED_MOTION_LAYOUTS.map((preset) => (
                <div
                  key={preset.kind}
                  className="p-2.5 rounded-lg bg-[#0A0B0D] border border-[#252A34] hover:border-[#7FE3F0]/60 transition-colors flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-[#EDF4F6] truncate">
                      {preset.title}
                    </div>
                    <div className="text-[10px] text-[#7C93A6] line-clamp-2 mt-0.5">
                      {preset.subtitle}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onAddMotionOverlay(preset)}
                    aria-label={`Add ${preset.title}`}
                    className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-[#7FE3F0]/15 border border-[#7FE3F0]/50 text-[#7FE3F0] text-[11px] font-semibold hover:bg-[#7FE3F0]/25"
                  >
                    <Plus className="w-3 h-3" />
                    Add
                  </button>
                </div>
              ))}

            {VAULT_MOTION_GRAPHICS.filter((m) =>
              motionQuery.trim()
                ? m.title.toLowerCase().includes(motionQuery.toLowerCase()) ||
                  m.category.toLowerCase().includes(motionQuery.toLowerCase()) ||
                  m.defaultLabel.toLowerCase().includes(motionQuery.toLowerCase())
                : true
            )
              .slice(0, motionQuery.trim() ? 30 : 12)
              .map((vm) => (
                <div
                  key={vm.id}
                  className="p-2 rounded-lg bg-[#0A0B0D] border border-[#252A34] flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="text-[11px] font-semibold text-[#EDF4F6] truncate">{vm.title}</div>
                    <div className="text-[10px] text-[#7C93A6] truncate">
                      {vm.category} · {vm.defaultLabel}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onAddVaultMotionOverlay?.(vm)}
                    aria-label={`Add ${vm.title}`}
                    className="shrink-0 px-2 py-1 rounded bg-[#F5B451]/15 border border-[#F5B451]/50 text-[#F5B451] text-[10px] font-semibold"
                  >
                    + Add
                  </button>
                </div>
              ))}
          </div>
        )}

        {activeTab === 'transitions' && (
          <div className="space-y-2">
            <div className="text-[11px] text-[#7C93A6]">
              Click any transition to apply to the active clip boundary.
            </div>
            <div className="grid grid-cols-1 gap-1.5">
              {ALL_TRANSITIONS.map((tr) => {
                const isSelected = activeClipTransition === tr.value;
                return (
                  <button
                    key={tr.value}
                    type="button"
                    onClick={() => onApplyTransitionToSelected(tr.value, tr.defaultFrames)}
                    className={`w-full text-left p-2.5 rounded-lg border transition-colors ${
                      isSelected
                        ? 'bg-[#F5B451]/15 border-[#F5B451]'
                        : 'bg-[#0A0B0D] border-[#252A34] hover:border-[#7C93A6]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[#EDF4F6]">{tr.label}</span>
                      <span
                        className={`text-[10px] font-timecode ${
                          tr.tag === 'Reference FX' ? 'text-[#F5B451]' : 'text-[#7FE3F0]'
                        }`}
                      >
                        {tr.tag} · {tr.defaultFrames}f
                      </span>
                    </div>
                    <div className="text-[10px] text-[#7C93A6] mt-0.5 leading-snug">
                      {tr.description}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {activeTab === 'depth-fx' && (
          <div className="space-y-2.5">
            <div className="text-[11px] text-[#7C93A6]">
              True crop + background removal subject isolation &amp; timestamped behind-subject text.
            </div>

            <button
              type="button"
              onClick={onOpenCutoutModal}
              className="w-full p-3 rounded-lg bg-[#F5B451]/15 border border-[#F5B451] text-left hover:bg-[#F5B451]/25 transition-colors space-y-1"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#F5B451] flex items-center gap-1.5">
                  <Crop className="w-3.5 h-3.5" />
                  Smart Crop &amp; Background Remover
                </span>
                <span className="text-[10px] font-timecode text-[#EDF4F6]">2-Step</span>
              </div>
              <p className="text-[11px] text-[#EDF4F6]/80 leading-snug">
                Crop around your subject, erase the background cleanly with brush touch-ups, and place typography behind them.
              </p>
            </button>

            <button
              type="button"
              onClick={() => onQuickApplyIsolation('depth-blur', 'aim high')}
              className="w-full p-2.5 rounded-lg bg-[#0A0B0D] border border-[#252A34] hover:border-[#7FE3F0] text-left space-y-1 transition-colors"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#7FE3F0] flex items-center gap-1.5">
                  <Focus className="w-3.5 h-3.5" />
                  Wolf Crowd Depth Bokeh Blur
                </span>
                <span className="text-[10px] font-timecode text-[#7C93A6]">aim high</span>
              </div>
              <p className="text-[11px] text-[#7C93A6] leading-snug">
                Blurs crowd/background smoothly around the pixel-isolated subject silhouette + depth title.
              </p>
            </button>

            <button
              type="button"
              onClick={() => onQuickApplyIsolation('bw-color-pop', 'FOCUS')}
              className="w-full p-2.5 rounded-lg bg-[#0A0B0D] border border-[#252A34] hover:border-[#F5B451] text-left space-y-1 transition-colors"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#EDF4F6] flex items-center gap-1.5">
                  <Palette className="w-3.5 h-3.5 text-[#FF4D57]" />
                  FOCUS Selective B&amp;W Color-Pop
                </span>
                <span className="text-[10px] font-timecode text-[#FF4D57]">B&amp;W BG</span>
              </div>
              <p className="text-[11px] text-[#7C93A6] leading-snug">
                Turns background Black &amp; White while keeping the main subject in vivid color with bold timestamped font behind.
              </p>
            </button>
          </div>
        )}

        {activeTab === 'memes' && (
          <div className="space-y-2.5">
            <div className="text-[11px] text-[#7C93A6]">
              100 offline reaction emojis + meme cutaways ready for V2 Overlay.
            </div>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#7C93A6] absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={emojiQuery}
                onChange={(e) => setEmojiQuery(e.target.value)}
                placeholder="Search 100 reaction emojis..."
                className="w-full bg-[#0A0B0D] border border-[#252A34] rounded-lg pl-8 pr-2.5 py-1.5 text-[11px] text-[#EDF4F6]"
              />
            </div>
            <div className="grid grid-cols-5 gap-1.5">
              {VAULT_EMOJIS.filter((em) =>
                emojiQuery.trim()
                  ? em.name.toLowerCase().includes(emojiQuery.toLowerCase()) ||
                    em.category.toLowerCase().includes(emojiQuery.toLowerCase())
                  : true
              )
                .slice(0, emojiQuery.trim() ? 35 : 20)
                .map((em) => (
                  <button
                    key={em.id}
                    type="button"
                    onClick={() => onAddEmojiOverlay?.(em)}
                    title={`Insert ${em.name}`}
                    aria-label={`Insert ${em.name} emoji`}
                    className="p-1.5 rounded bg-[#0A0B0D] border border-[#252A34] hover:border-[#F5B451] text-lg flex items-center justify-center"
                  >
                    {em.glyph}
                  </button>
                ))}
            </div>
            <div className="grid grid-cols-2 gap-2 pt-1">
              {PREDEFINED_MEMES.map((meme) => (
                <div
                  key={meme.id}
                  className="rounded-lg bg-[#0A0B0D] border border-[#252A34] overflow-hidden flex flex-col justify-between"
                >
                  <img
                    src={meme.url}
                    alt={meme.name}
                    className="w-full aspect-video object-cover"
                  />
                  <div className="p-2 space-y-1.5">
                    <div className="text-[11px] font-medium text-[#EDF4F6] truncate">
                      {meme.name}
                    </div>
                    <button
                      type="button"
                      onClick={() => onInsertAssetAtPlayhead(meme)}
                      className="w-full py-1 rounded bg-[#F5B451]/15 border border-[#F5B451]/50 text-[#F5B451] text-[10px] font-semibold hover:bg-[#F5B451] hover:text-[#0A0B0D] transition-colors"
                    >
                      + Insert Cutaway
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'media' && (
          <div className="space-y-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#7C93A6] absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={mediaQuery}
                onChange={(e) => setMediaQuery(e.target.value)}
                placeholder="Search project clips & images..."
                className="w-full bg-[#0A0B0D] border border-[#252A34] rounded-lg pl-8 pr-2.5 py-1.5 text-[11px] text-[#EDF4F6]"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              {filteredMedia.map((asset) => (
                <div
                  key={asset.id}
                  className="rounded-lg bg-[#0A0B0D] border border-[#252A34] overflow-hidden"
                >
                  {asset.url.endsWith('.mp4') ? (
                    <video
                      src={asset.url}
                      muted
                      className="w-full aspect-video object-cover bg-black"
                    />
                  ) : (
                    <img
                      src={asset.url}
                      alt={asset.name}
                      referrerPolicy="no-referrer"
                      className="w-full aspect-video object-cover"
                    />
                  )}
                  <div className="p-2 space-y-1">
                    <div className="text-[10px] font-medium text-[#EDF4F6] truncate">
                      {asset.name}
                    </div>
                    <button
                      type="button"
                      onClick={() => onInsertAssetAtPlayhead(asset)}
                      className="w-full py-1 rounded bg-[#14171D] border border-[#252A34] hover:border-[#F5B451] text-[10px] text-[#7FE3F0] font-semibold"
                    >
                      + Add to V1
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </aside>
  );
};
