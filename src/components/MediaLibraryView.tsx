import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  FolderUp,
  Layers,
  PackagePlus,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { analyzeImageMetricsInBrowser, categorizeMasterFile } from '../engines/mediaTagger';
import { MegaAssetVaultPanel } from './MegaAssetVaultPanel';
import { StoryCondenserPanel } from './StoryCondenserPanel';
import type {
  CustomAssetPack,
  MediaAsset,
  MediaCategory,
  OverlayKind,
  StudioProject,
  VaultBgmPreset,
  VaultEmojiItem,
  VaultMotionGraphicPreset,
  VaultSfxPreset,
} from '../types/studio';

interface MediaLibraryViewProps {
  project: StudioProject;
  onAddAssets: (newAssets: MediaAsset[], pack?: CustomAssetPack) => void;
  onRestoreAsset: (assetId: string) => void;
  onDeleteAsset: (assetId: string) => void;
  onOpenSmartInsert: (asset: MediaAsset) => void;
  onPromptGreenScreen: (asset: MediaAsset) => void;
  onInsertOverlayAsset: (kind: OverlayKind, label: string) => void;
  onInsertVaultMotion: (preset: VaultMotionGraphicPreset) => void;
  onInsertEmoji: (emoji: VaultEmojiItem) => void;
  onApplyVaultSfx: (sfx: VaultSfxPreset) => void;
  onSetActiveBgm: (bgm: VaultBgmPreset) => void;
  onApplyCondensedProject: (nextProject: StudioProject, summaryLabel: string) => void;
}

export const MediaLibraryView: React.FC<MediaLibraryViewProps> = ({
  project,
  onAddAssets,
  onRestoreAsset,
  onDeleteAsset,
  onOpenSmartInsert,
  onPromptGreenScreen,
  onInsertOverlayAsset,
  onInsertVaultMotion,
  onInsertEmoji,
  onApplyVaultSfx,
  onSetActiveBgm,
  onApplyCondensedProject,
}) => {
  const folderInputRef = useRef<HTMLInputElement | null>(null);
  const [search, setSearch] = useState('');
  const [filterTab, setFilterTab] = useState<'all' | MediaCategory | 'review-bin' | 'packs'>('all');
  const [memeConfirmAsset, setMemeConfirmAsset] = useState<MediaAsset | null>(null);
  const [packNameInput, setPackNameInput] = useState('');
  const [importNotice, setImportNotice] = useState('');

  const handleFilesSelected = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const files = Array.from(fileList);
    const created: MediaAsset[] = [];

    for (const file of files) {
      const url = URL.createObjectURL(file);
      let metrics = { width: 1920, height: 1080, blurScore: 86, isGreenScreen: false };
      if (file.type.startsWith('image/')) {
        metrics = await analyzeImageMetricsInBrowser(url);
      }
      const folderPath = (file as File & { webkitRelativePath?: string }).webkitRelativePath || 'MasterFolder';
      const asset = categorizeMasterFile({
        fileName: file.name,
        folderPath,
        mimeType: file.type,
        sizeBytes: file.size,
        width: metrics.width,
        height: metrics.height,
        blurScore: metrics.blurScore,
        isGreenScreen: metrics.isGreenScreen,
        existingAssets: [...project.assets, ...created],
        url,
      });
      created.push(asset);
    }

    const pack: CustomAssetPack | undefined = packNameInput.trim()
      ? {
          id: `pack-${Date.now()}`,
          name: packNameInput.trim(),
          description: `Custom folder pack (${created.length} auto-tagged files)`,
          assetIds: created.map((a) => a.id),
          createdAt: new Date().toISOString(),
        }
      : undefined;

    onAddAssets(created, pack);
    setPackNameInput('');
    const quarantinedCount = created.filter((a) => a.quarantined).length;
    setImportNotice(
      `Imported ${created.length} files offline (${quarantinedCount} routed to Review Bin).`
    );

    const firstGs = created.find((a) => a.isGreenScreen);
    if (firstGs) onPromptGreenScreen(firstGs);
  };

  const reviewBinAssets = project.assets.filter((a) => a.quarantined);
  const visibleAssets = project.assets.filter((a) => {
    if (filterTab === 'review-bin') return a.quarantined;
    if (a.quarantined) return false;
    if (filterTab !== 'all' && filterTab !== 'packs' && a.category !== filterTab) return false;
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      a.name.toLowerCase().includes(q) ||
      a.tags.some((t) => t.toLowerCase().includes(q)) ||
      a.mood.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-5">
      {/* Full-Day Story & Long Footage Auto-Condenser (8 / 10 / 20 / Custom min) */}
      <StoryCondenserPanel
        project={project}
        onApplyCondensedProject={onApplyCondensedProject}
      />

      {/* Master Folder Dropzone & Custom Pack Importer */}
      <section
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          handleFilesSelected(e.dataTransfer.files);
        }}
        className="bg-[#14171D] border border-dashed border-[#252A34] hover:border-[#F5B451] rounded-xl p-5 transition-colors"
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-lg bg-[#0A0B0D] border border-[#252A34] flex items-center justify-center shrink-0">
              <FolderUp className="w-5 h-5 text-[#F5B451]" />
            </div>
            <div>
              <h2 className="font-display text-base font-semibold text-[#EDF4F6]">
                Master Folder Upload &amp; Local Auto-Tagger
              </h2>
              <p className="text-xs text-[#7C93A6] mt-0.5 max-w-xl">
                Drop 50–500+ mixed videos, B-roll, images, overlays, memes, and SFX. VocalSnap scans, auto-tags subject/mood/lighting, detects green screens, and isolates blurry or duplicate shots 100% offline.
              </p>
              {importNotice && (
                <p className="text-xs text-[#7FE3F0] mt-1.5 font-medium">{importNotice}</p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <input
              type="text"
              value={packNameInput}
              onChange={(e) => setPackNameInput(e.target.value)}
              placeholder="Optional Custom Pack name..."
              className="bg-[#0A0B0D] border border-[#252A34] rounded-lg px-3 py-2 text-xs text-[#EDF4F6] placeholder-[#7C93A6] w-48"
            />
            <input
              ref={folderInputRef}
              type="file"
              multiple
              webkitdirectory=""
              className="hidden"
              onChange={(e) => {
                handleFilesSelected(e.target.files);
                e.target.value = '';
              }}
            />
            <button
              type="button"
              onClick={() => folderInputRef.current?.click()}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#F5B451] text-[#0A0B0D] text-xs font-semibold hover:bg-[#f7c26d] whitespace-nowrap"
            >
              <PackagePlus className="w-4 h-4" />
              Select Master Folder
            </button>
          </div>
        </div>
      </section>

      {/* Search & Filter Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[#14171D] border border-[#252A34]">
          {(
            [
              ['all', `All (${project.assets.filter((a) => !a.quarantined).length})`],
              ['video', 'Video'],
              ['broll', 'B-Roll'],
              ['image', 'Images'],
              ['meme', 'Memes'],
              ['overlay', 'Graphics'],
              ['packs', `Custom Packs (${project.customAssetPacks.length})`],
              ['review-bin', `Review Bin (${reviewBinAssets.length})`],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setFilterTab(id)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                filterTab === id
                  ? id === 'review-bin'
                    ? 'bg-[#FF4D57]/20 text-[#FF4D57]'
                    : 'bg-[#0A0B0D] text-[#F5B451]'
                  : 'text-[#7C93A6] hover:text-[#EDF4F6]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-3.5 h-3.5 text-[#7C93A6] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter tags, mood, lighting..."
            className="w-full bg-[#14171D] border border-[#252A34] rounded-lg pl-8 pr-3 py-1.5 text-xs text-[#EDF4F6] placeholder-[#7C93A6]"
          />
        </div>
      </div>

      {/* Custom Packs View */}
      {filterTab === 'packs' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {project.customAssetPacks.map((pack) => (
            <div key={pack.id} className="bg-[#14171D] border border-[#252A34] rounded-xl p-4">
              <div className="flex items-center justify-between mb-1">
                <h3 className="text-sm font-semibold text-[#EDF4F6]">{pack.name}</h3>
                <span className="font-timecode text-xs text-[#7FE3F0]">{pack.assetIds.length} items</span>
              </div>
              <p className="text-xs text-[#7C93A6] mb-3">{pack.description}</p>
              <div className="flex flex-wrap gap-2">
                {pack.assetIds.map((aid) => {
                  const a = project.assets.find((item) => item.id === aid);
                  if (!a) return null;
                  return (
                    <button
                      key={aid}
                      type="button"
                      onClick={() => onOpenSmartInsert(a)}
                      className="text-xs px-2.5 py-1 rounded bg-[#0A0B0D] border border-[#252A34] text-[#EDF4F6] hover:border-[#F5B451]"
                    >
                      + Insert {a.name}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      ) : visibleAssets.length === 0 ? (
        <div className="bg-[#14171D] border border-dashed border-[#252A34] rounded-xl p-8 text-center">
          <p className="text-sm font-semibold text-[#EDF4F6]">No media uploaded yet</p>
          <p className="text-xs text-[#7C93A6] mt-1">
            Drop files or a folder above, or load raw footage into the Full-Day Story Condenser.
          </p>
        </div>
      ) : (
        /* Asset Grid */
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {visibleAssets.map((asset) => (
            <div
              key={asset.id}
              className="bg-[#14171D] border border-[#252A34] rounded-xl overflow-hidden flex flex-col justify-between"
            >
              <div>
                <div className="relative aspect-video bg-[#0A0B0D] overflow-hidden">
                  {asset.url ? (
                    asset.url.endsWith('.mp4') ? (
                      <video
                        src={asset.url}
                        muted
                        playsInline
                        className="w-full h-full object-cover bg-black"
                      />
                    ) : (
                      <img
                        src={asset.url}
                        alt={asset.name}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    )
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-xs text-[#7FE3F0]">
                      <Layers className="w-6 h-6" />
                    </div>
                  )}
                  {asset.isGreenScreen && (
                    <span className="absolute top-2 left-2 px-2 py-0.5 rounded bg-[#0A0B0D]/85 border border-[#34D399]/60 text-[10px] text-[#34D399] font-medium">
                      Green Screen
                    </span>
                  )}
                  {asset.quarantined && (
                    <span className="absolute top-2 left-2 px-2 py-0.5 rounded bg-[#0A0B0D]/85 border border-[#FF4D57] text-[10px] text-[#FF4D57] font-medium flex items-center gap-1">
                      <AlertTriangle className="w-3 h-3" />
                      {asset.isBlurry ? `Blur ${asset.blurScore}/100` : 'Duplicate'}
                    </span>
                  )}
                </div>

                <div className="p-3.5">
                  <div className="text-xs font-semibold text-[#EDF4F6] truncate">{asset.name}</div>
                  {/* Zero-pill unboxed metadata per frontend-design */}
                  <div className="text-[11px] text-[#7C93A6] mt-1 flex flex-wrap items-center gap-1.5">
                    <span className="capitalize">{asset.category}</span>
                    <span aria-hidden="true">·</span>
                    <span>{asset.mood}</span>
                    <span aria-hidden="true">·</span>
                    <span>{asset.lighting}</span>
                  </div>
                  <p className="text-[11px] text-[#7C93A6]/90 mt-1.5 line-clamp-2">
                    {asset.tags.slice(0, 4).join(' · ')}
                  </p>
                </div>
              </div>

              <div className="px-3.5 pb-3.5 pt-2 border-t border-[#252A34] flex items-center justify-between gap-2">
                {asset.quarantined ? (
                  <>
                    <button
                      type="button"
                      onClick={() => onRestoreAsset(asset.id)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#7FE3F0] hover:underline"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      1-Click Restore
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteAsset(asset.id)}
                      aria-label={`Delete ${asset.name}`}
                      className="p-1 text-[#7C93A6] hover:text-[#FF4D57]"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        if (asset.category === 'meme') {
                          setMemeConfirmAsset(asset);
                        } else if (asset.isGreenScreen) {
                          onPromptGreenScreen(asset);
                        } else {
                          onOpenSmartInsert(asset);
                        }
                      }}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#F5B451] hover:text-[#f7c26d]"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      Smart Insert
                    </button>
                    <span className="font-timecode text-[11px] text-[#7C93A6]">
                      {asset.width}×{asset.height}
                    </span>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* 400+ Built-In Offline Starter Vault & 4K Free Source Websites */}
      <MegaAssetVaultPanel
        audioState={project.audio}
        activeClipTitle={project.clips[0]?.title}
        onInsertMotionGraphic={onInsertVaultMotion}
        onInsertEmoji={onInsertEmoji}
        onApplySfxToClip={onApplyVaultSfx}
        onSetActiveBgm={onSetActiveBgm}
      />

      {/* Default Graphics & Overlays Quick Bar */}
      <section className="bg-[#14171D] border border-[#252A34] rounded-xl p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-[#EDF4F6]">Default Graphics &amp; Motion Overlays</h3>
            <p className="text-xs text-[#7C93A6]">
              Insert Subscribe, Like &amp; Bell CTAs, pointer callouts, and lower-third cards onto the Overlay track offline.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                ['subscribe-cta', 'Subscribe + Bell CTA'],
                ['like-bell', 'Like + Share Burst'],
                ['follow-handle', 'Social @Handle Badge'],
                ['split-comparison-banner', 'Split Comparison Banner'],
                ['arrow-callout', 'Pointer Arrow Callout'],
                ['lower-third', 'Lower-Third Card'],
              ] as const
            ).map(([kind, label]) => (
              <button
                key={kind}
                type="button"
                onClick={() => onInsertOverlayAsset(kind, label)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0A0B0D] border border-[#252A34] text-xs font-medium text-[#EDF4F6] hover:border-[#F5B451]"
              >
                <Plus className="w-3.5 h-3.5 text-[#F5B451]" />
                {label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Predefined Meme Sync Confirmation Modal */}
      {memeConfirmAsset && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
          role="dialog"
          aria-label="Confirm Predefined Meme Inclusion"
        >
          <div className="w-full max-w-md bg-[#14171D] border border-[#252A34] rounded-xl p-5 shadow-2xl">
            <h3 className="font-display text-base font-semibold text-[#EDF4F6]">
              Include Predefined Meme in Timeline?
            </h3>
            <p className="text-xs text-[#7C93A6] mt-2 leading-relaxed">
              VocalSnap always asks before syncing reaction memes ({memeConfirmAsset.name}) so comedic cutaways never appear unexpectedly in serious explainers.
            </p>
            <div className="mt-5 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setMemeConfirmAsset(null)}
                className="px-3.5 py-2 rounded-lg border border-[#252A34] text-xs text-[#7C93A6] hover:text-[#EDF4F6]"
              >
                Skip Meme
              </button>
              <button
                type="button"
                onClick={() => {
                  onOpenSmartInsert(memeConfirmAsset);
                  setMemeConfirmAsset(null);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#F5B451] text-[#0A0B0D] text-xs font-semibold"
              >
                <Check className="w-3.5 h-3.5" />
                Include &amp; Choose Slot
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
