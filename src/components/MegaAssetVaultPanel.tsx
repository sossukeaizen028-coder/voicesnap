import React, { useMemo, useState } from 'react';
import {
  Check,
  Download,
  ExternalLink,
  Music,
  Play,
  Plus,
  Search,
  Smile,
  Sparkles,
  Square,
  Volume2,
} from 'lucide-react';
import {
  EXTERNAL_ASSET_SOURCES,
  VAULT_BGM_LIBRARY,
  VAULT_EMOJIS,
  VAULT_MOTION_GRAPHICS,
  VAULT_SFX_LIBRARY,
} from '../data/megaAssetVault';
import { studioAudio } from '../engines/audioEngine';
import type {
  AudioTrackState,
  VaultBgmPreset,
  VaultEmojiItem,
  VaultMotionGraphicPreset,
  VaultSfxPreset,
} from '../types/studio';

export type VaultTabId = 'motion' | 'emojis' | 'sfx' | 'bgm' | 'sources';

interface MegaAssetVaultPanelProps {
  audioState: AudioTrackState;
  activeClipTitle?: string;
  onInsertMotionGraphic: (preset: VaultMotionGraphicPreset) => void;
  onInsertEmoji: (emoji: VaultEmojiItem) => void;
  onApplySfxToClip: (sfx: VaultSfxPreset) => void;
  onSetActiveBgm: (bgm: VaultBgmPreset) => void;
  initialTab?: VaultTabId;
}

export const MegaAssetVaultPanel: React.FC<MegaAssetVaultPanelProps> = ({
  audioState,
  activeClipTitle,
  onInsertMotionGraphic,
  onInsertEmoji,
  onApplySfxToClip,
  onSetActiveBgm,
  initialTab = 'motion',
}) => {
  const [tab, setTab] = useState<VaultTabId>(initialTab);
  const [query, setQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [playingBgmId, setPlayingBgmId] = useState<string | null>(null);

  const switchTab = (next: VaultTabId) => {
    setTab(next);
    setCategoryFilter('All');
    setQuery('');
  };

  const categoriesForTab = useMemo(() => {
    if (tab === 'motion') {
      return ['All', ...Array.from(new Set(VAULT_MOTION_GRAPHICS.map((m) => m.category)))];
    }
    if (tab === 'emojis') {
      return ['All', ...Array.from(new Set(VAULT_EMOJIS.map((e) => e.category)))];
    }
    if (tab === 'sfx') {
      return ['All', ...Array.from(new Set(VAULT_SFX_LIBRARY.map((s) => s.category)))];
    }
    if (tab === 'bgm') {
      return ['All', ...Array.from(new Set(VAULT_BGM_LIBRARY.map((b) => b.genre)))];
    }
    return ['All', 'Motion Graphics & Textures', '4K B-Roll & VFX', 'SFX & Background Music'];
  }, [tab]);

  const q = query.trim().toLowerCase();

  const filteredMotion = useMemo(
    () =>
      VAULT_MOTION_GRAPHICS.filter(
        (m) =>
          (categoryFilter === 'All' || m.category === categoryFilter) &&
          (!q ||
            m.title.toLowerCase().includes(q) ||
            m.defaultLabel.toLowerCase().includes(q) ||
            m.category.toLowerCase().includes(q))
      ),
    [categoryFilter, q]
  );

  const filteredEmojis = useMemo(
    () =>
      VAULT_EMOJIS.filter(
        (e) =>
          (categoryFilter === 'All' || e.category === categoryFilter) &&
          (!q || e.name.toLowerCase().includes(q) || e.category.toLowerCase().includes(q) || e.glyph.includes(q))
      ),
    [categoryFilter, q]
  );

  const filteredSfx = useMemo(
    () =>
      VAULT_SFX_LIBRARY.filter(
        (s) =>
          (categoryFilter === 'All' || s.category === categoryFilter) &&
          (!q || s.name.toLowerCase().includes(q) || s.category.toLowerCase().includes(q))
      ),
    [categoryFilter, q]
  );

  const filteredBgm = useMemo(
    () =>
      VAULT_BGM_LIBRARY.filter(
        (b) =>
          (categoryFilter === 'All' || b.genre === categoryFilter) &&
          (!q ||
            b.title.toLowerCase().includes(q) ||
            b.genre.toLowerCase().includes(q) ||
            b.mood.toLowerCase().includes(q))
      ),
    [categoryFilter, q]
  );

  const filteredSources = useMemo(
    () =>
      EXTERNAL_ASSET_SOURCES.filter(
        (site) =>
          (categoryFilter === 'All' || site.category === categoryFilter) &&
          (!q ||
            site.name.toLowerCase().includes(q) ||
            site.highlights.toLowerCase().includes(q) ||
            site.url.toLowerCase().includes(q))
      ),
    [categoryFilter, q]
  );

  const tabs: Array<{ id: VaultTabId; label: string; Icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'motion', label: 'Motion Graphics (100)', Icon: Sparkles },
    { id: 'emojis', label: 'Emojis (100)', Icon: Smile },
    { id: 'sfx', label: 'Sound Effects (100)', Icon: Volume2 },
    { id: 'bgm', label: 'Music BGM (100)', Icon: Music },
    { id: 'sources', label: '4K Free Websites (Mixkit / More)', Icon: ExternalLink },
  ];

  return (
    <section
      aria-label="400+ Offline Starter Vault and 4K External Sources"
      className="bg-[#14171D] border border-[#252A34] rounded-xl p-4 sm:p-5 space-y-4"
    >
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h3 className="font-display text-base font-semibold text-[#EDF4F6] flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#F5B451]" />
            400+ Built-In Offline Starter Vault &amp; 4K Asset Hub
          </h3>
          <p className="text-xs text-[#7C93A6] mt-0.5">
            100 customizable motion templates, 100 emojis, 100 synthesized SFX (.WAV export), 100 procedural BGM beds (.WAV export), plus direct links to Mixkit, Velosofy &amp; 4K portals.
          </p>
        </div>

        <div className="relative w-full lg:w-64 shrink-0">
          <Search className="w-3.5 h-3.5 text-[#7C93A6] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search 400+ built-in assets..."
            aria-label="Search Offline Starter Vault"
            className="w-full bg-[#0A0B0D] border border-[#252A34] rounded-lg pl-8 pr-3 py-1.5 text-xs text-[#EDF4F6] placeholder-[#7C93A6]"
          />
        </div>
      </div>

      {/* Primary Vault Tabs */}
      <div
        role="tablist"
        aria-label="Starter Asset Vault Categories"
        className="flex flex-wrap items-center gap-1.5 p-1 rounded-lg bg-[#0A0B0D] border border-[#252A34]"
      >
        {tabs.map(({ id, label, Icon }) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            onClick={() => switchTab(id)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
              tab === id
                ? id === 'sources'
                  ? 'bg-[#7FE3F0] text-[#0A0B0D] font-semibold'
                  : 'bg-[#F5B451] text-[#0A0B0D] font-semibold'
                : 'text-[#7C93A6] hover:text-[#EDF4F6]'
            }`}
          >
            <Icon className="w-3.5 h-3.5" />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {/* Category Filter Strip */}
      <div className="flex flex-wrap items-center gap-1.5">
        {categoriesForTab.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategoryFilter(cat)}
            className={`px-2.5 py-1 rounded-md text-[11px] border transition-colors whitespace-nowrap ${
              categoryFilter === cat
                ? 'border-[#7FE3F0] bg-[#7FE3F0]/15 text-[#7FE3F0] font-semibold'
                : 'border-[#252A34] bg-[#0A0B0D] text-[#7C93A6] hover:text-[#EDF4F6]'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Tab 1: 100 Motion Graphics Templates */}
      {tab === 'motion' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 max-h-[380px] overflow-y-auto pr-1">
          {filteredMotion.map((preset) => (
            <div
              key={preset.id}
              className="p-3 rounded-lg bg-[#0A0B0D] border border-[#252A34] hover:border-[#F5B451]/60 flex flex-col justify-between gap-2.5"
            >
              <div>
                <div className="flex items-center justify-between gap-1 text-[10px] font-timecode">
                  <span className="text-[#7C93A6] truncate">{preset.category}</span>
                  <span style={{ color: preset.defaultAccentColor }}>{preset.defaultBadgeText}</span>
                </div>
                <div className="text-xs font-semibold text-[#EDF4F6] mt-1 truncate">
                  {preset.title}
                </div>
                <div className="text-[11px] text-[#7C93A6] truncate mt-0.5">
                  {preset.defaultLabel} · {preset.defaultSubtitle}
                </div>
              </div>
              <button
                type="button"
                onClick={() => onInsertMotionGraphic(preset)}
                className="w-full inline-flex items-center justify-center gap-1 py-1.5 rounded bg-[#14171D] border border-[#252A34] hover:border-[#F5B451] text-[11px] font-semibold text-[#F5B451]"
              >
                <Plus className="w-3 h-3" />
                Add to Timeline
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Tab 2: 100 Emojis & Stickers */}
      {tab === 'emojis' && (
        <div className="grid grid-cols-2 sm:grid-cols-5 lg:grid-cols-10 gap-2 max-h-[380px] overflow-y-auto pr-1">
          {filteredEmojis.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onInsertEmoji(item)}
              title={`Insert ${item.name} sticker onto Overlay track`}
              className="p-2.5 rounded-lg bg-[#0A0B0D] border border-[#252A34] hover:border-[#F5B451] flex flex-col items-center justify-center gap-1 text-center transition-colors"
            >
              <span className="text-2xl leading-none" role="img" aria-label={item.name}>
                {item.glyph}
              </span>
              <span className="text-[10px] text-[#EDF4F6] truncate w-full">{item.name}</span>
            </button>
          ))}
        </div>
      )}

      {/* Tab 3: 100 Offline Sound Effects + WAV Download */}
      {tab === 'sfx' && (
        <div className="space-y-2">
          <div className="text-[11px] text-[#7C93A6] flex flex-wrap items-center justify-between gap-2">
            <span>
              Click Play to audition offline, Apply to pair with {activeClipTitle || 'active clip'}, or export crisp PCM .WAV.
            </span>
            <span className="font-timecode text-[#7FE3F0]">{filteredSfx.length} / 100 SFX</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-[360px] overflow-y-auto pr-1">
            {filteredSfx.map((sfx) => (
              <div
                key={sfx.id}
                className="p-2.5 rounded-lg bg-[#0A0B0D] border border-[#252A34] flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-[#EDF4F6] truncate">{sfx.name}</div>
                  <div className="text-[10px] font-timecode text-[#7C93A6] truncate">
                    {sfx.category} · {sfx.durationMs}ms
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    aria-label={`Play ${sfx.name}`}
                    onClick={() => studioAudio.playVaultSfx(sfx, audioState)}
                    className="p-1.5 rounded bg-[#14171D] border border-[#252A34] text-[#7FE3F0] hover:border-[#7FE3F0]"
                  >
                    <Play className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      studioAudio.playVaultSfx(sfx, audioState);
                      onApplySfxToClip(sfx);
                    }}
                    className="px-2 py-1 rounded bg-[#F5B451]/15 border border-[#F5B451]/60 text-[10px] font-semibold text-[#F5B451] hover:bg-[#F5B451] hover:text-[#0A0B0D]"
                  >
                    Use
                  </button>
                  <button
                    type="button"
                    aria-label={`Download ${sfx.name} WAV`}
                    onClick={() => studioAudio.downloadVaultSfxWav(sfx)}
                    className="p-1.5 rounded bg-[#14171D] border border-[#252A34] text-[#7C93A6] hover:text-[#EDF4F6]"
                    title="Download offline .WAV"
                  >
                    <Download className="w-3 h-3" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tab 4: 100 Offline Background Music Tracks + WAV Download */}
      {tab === 'bgm' && (
        <div className="space-y-2">
          <div className="text-[11px] text-[#7C93A6] flex flex-wrap items-center justify-between gap-2">
            <span>
              Active Track on A3 · BGM: <strong className="text-[#F5B451]">{audioState.bgmTitle}</strong>
            </span>
            <span className="font-timecode text-[#7FE3F0]">{filteredBgm.length} / 100 Tracks</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-[360px] overflow-y-auto pr-1">
            {filteredBgm.map((bgm) => {
              const isPlayingThis = playingBgmId === bgm.id;
              const isSelected = audioState.bgmTitle.startsWith(bgm.title);
              return (
                <div
                  key={bgm.id}
                  className={`p-2.5 rounded-lg bg-[#0A0B0D] border flex items-center justify-between gap-2 ${
                    isSelected ? 'border-[#F5B451]' : 'border-[#252A34]'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-[#EDF4F6] truncate">{bgm.title}</div>
                    <div className="text-[10px] font-timecode text-[#7C93A6] truncate">
                      {bgm.genre} · {bgm.bpm} BPM
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      aria-label={isPlayingThis ? `Stop ${bgm.title}` : `Preview ${bgm.title}`}
                      onClick={() => {
                        if (isPlayingThis) {
                          studioAudio.stopBgmPreview();
                          setPlayingBgmId(null);
                        } else {
                          studioAudio.playVaultBgmPreview(bgm, audioState);
                          setPlayingBgmId(bgm.id);
                        }
                      }}
                      className={`p-1.5 rounded border ${
                        isPlayingThis
                          ? 'bg-[#FF4D57]/20 border-[#FF4D57] text-[#FF4D57]'
                          : 'bg-[#14171D] border-[#252A34] text-[#7FE3F0]'
                      }`}
                    >
                      {isPlayingThis ? <Square className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => onSetActiveBgm(bgm)}
                      className={`px-2 py-1 rounded text-[10px] font-semibold inline-flex items-center gap-1 ${
                        isSelected
                          ? 'bg-[#34D399]/20 border border-[#34D399]/60 text-[#34D399]'
                          : 'bg-[#F5B451]/15 border border-[#F5B451]/60 text-[#F5B451] hover:bg-[#F5B451] hover:text-[#0A0B0D]'
                      }`}
                    >
                      {isSelected && <Check className="w-2.5 h-2.5" />}
                      {isSelected ? 'Active' : 'Use'}
                    </button>
                    <button
                      type="button"
                      aria-label={`Download ${bgm.title} WAV`}
                      onClick={() => studioAudio.downloadVaultBgmWav(bgm)}
                      className="p-1.5 rounded bg-[#14171D] border border-[#252A34] text-[#7C93A6] hover:text-[#EDF4F6]"
                      title="Download offline .WAV"
                    >
                      <Download className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Tab 5: Curated 4K Free & Pro Asset Websites */}
      {tab === 'sources' && (
        <div className="space-y-3">
          <div className="p-3 rounded-lg bg-[#0A0B0D] border border-[#7FE3F0]/40 text-xs text-[#EDF4F6]/90">
            <strong className="text-[#7FE3F0]">How external 4K portals work with VocalSnap:</strong> Third-party stock sites are never scraped behind the scenes. Click any trusted site below (like{' '}
            <span className="text-[#F5B451] font-semibold">Mixkit.co</span> for 100% free 4K B-roll/SFX/music or{' '}
            <span className="text-[#F5B451] font-semibold">Velosofy.com</span> for motion templates), download the files you like, and drop them into the{' '}
            <span className="text-[#7FE3F0] font-semibold">Master Folder Dropzone</span> above for instant offline auto-tagging.
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {filteredSources.map((site) => (
              <a
                key={site.id}
                href={site.url}
                target="_blank"
                rel="noopener noreferrer"
                className="p-3.5 rounded-lg bg-[#0A0B0D] border border-[#252A34] hover:border-[#F5B451] transition-colors flex flex-col justify-between gap-2 group"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-timecode text-[#7FE3F0]">{site.category}</span>
                    <ExternalLink className="w-3.5 h-3.5 text-[#7C93A6] group-hover:text-[#F5B451] shrink-0" />
                  </div>
                  <div className="text-xs font-semibold text-[#EDF4F6] mt-1 group-hover:text-[#F5B451]">
                    {site.name}
                  </div>
                  <p className="text-[11px] text-[#7C93A6] mt-1 leading-snug">{site.highlights}</p>
                </div>
                <div className="text-[10px] font-medium text-[#34D399] pt-2 border-t border-[#252A34]">
                  {site.licenseNote}
                </div>
              </a>
            ))}
          </div>
        </div>
      )}
    </section>
  );
};
