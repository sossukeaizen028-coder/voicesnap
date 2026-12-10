import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Command,
  Download,
  Film,
  FolderOpen,
  Redo2,
  Sliders,
  Sparkles,
  Type,
  Undo2,
  UploadCloud,
} from 'lucide-react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { Toaster, toast } from 'sonner';
import { CaptionsAudioView } from './components/CaptionsAudioView';
import { CommandPalette, type PaletteCommand } from './components/CommandPalette';
import { ExportBridgeSyncView } from './components/ExportBridgeSyncView';
import { LaunchWizard } from './components/LaunchWizard';
import { MediaLibraryView } from './components/MediaLibraryView';
import { ScriptFixView } from './components/ScriptFixView';
import { SmartInsertModal } from './components/SmartInsertModal';
import { StudioDialog, StudioSelect } from './components/StudioPrimitives';
import { TimelineWorkspaceView } from './components/TimelineWorkspaceView';
import { VocalSnapLogo } from './components/VocalSnapLogo';
import { VAULT_SFX_LIBRARY } from './data/megaAssetVault';
import { createBlankProject } from './data/sampleProject';
import { studioAudio } from './engines/audioEngine';
import { loadProjectLocal, saveProjectLocal, usePWAInstall } from './engines/storageEngine';
import {
  applyGapFillToClip,
  applyTemplatePresetToProject,
  buildCaptionsFromScript,
  createMotionOverlayItem,
  formatTimecode,
  insertClipAfterSlot,
  rippleDeleteClip,
  runWholeVideoCommand,
  splitClipAtPlayhead,
  syncTimelineToScript,
  trimSilenceAndRipple,
} from './engines/timelineEngine';
import type {
  AspectRatio,
  DesignerPresetId,
  MediaAsset,
  StudioProject,
  StudioView,
  VaultBgmPreset,
  VaultEmojiItem,
  VaultMotionGraphicPreset,
  VaultSfxPreset,
} from './types/studio';

const MAX_HISTORY = 50;
const EXPO_OUT: [number, number, number, number] = [0.22, 1, 0.36, 1];

export default function App() {
  const autostart =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('autostart') === '1';

  const [launched, setLaunched] = useState<boolean>(autostart);
  const [activeView, setActiveView] = useState<StudioView>('timeline');
  const [project, setProject] = useState<StudioProject>(() => createBlankProject());
  const [historyPast, setHistoryPast] = useState<StudioProject[]>([]);
  const [historyFuture, setHistoryFuture] = useState<StudioProject[]>([]);

  const [playheadMs, setPlayheadMs] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [shuttleSpeed, setShuttleSpeed] = useState<number>(1);
  const [paletteOpen, setPaletteOpen] = useState<boolean>(false);
  const [smartInsertAsset, setSmartInsertAsset] = useState<MediaAsset | null>(null);
  const [greenScreenPromptAsset, setGreenScreenPromptAsset] = useState<MediaAsset | null>(null);
  const lastClipTriggeredRef = useRef<string | null>(null);
  const handleUndoRef = useRef<() => void>(() => {});

  const { isInstallable, isInstalled, install } = usePWAInstall();

  const showToast = useCallback((msg: string, withUndo = false) => {
    toast(msg, {
      action: withUndo
        ? {
            label: 'Undo',
            onClick: () => handleUndoRef.current(),
          }
        : undefined,
    });
  }, []);

  // Load saved IndexedDB user project if available (never restore old preloaded sample project)
  useEffect(() => {
    loadProjectLocal().then((saved) => {
      if (
        saved &&
        saved.id !== 'sample-creator-project' &&
        (saved.clips?.length > 0 || saved.assets?.length > 0 || saved.scriptLines?.length > 0)
      ) {
        setProject(saved);
      }
    });
  }, []);

  // Continuous auto-save to IndexedDB
  useEffect(() => {
    if (!launched) return;
    const t = window.setTimeout(() => {
      saveProjectLocal(project);
    }, 350);
    return () => window.clearTimeout(t);
  }, [project, launched]);

  const commitProject = useCallback((updater: (prev: StudioProject) => StudioProject) => {
    setProject((prev) => {
      const next = updater(prev);
      setHistoryPast((past) => [...past.slice(-(MAX_HISTORY - 1)), prev]);
      setHistoryFuture([]);
      return next;
    });
  }, []);

  const handleUndo = useCallback(() => {
    setHistoryPast((past) => {
      if (past.length === 0) return past;
      const previous = past[past.length - 1];
      setHistoryFuture((f) => [project, ...f.slice(0, MAX_HISTORY - 1)]);
      setProject(previous);
      showToast('Undid last studio action');
      return past.slice(0, -1);
    });
  }, [project, showToast]);
  handleUndoRef.current = handleUndo;

  const handleRedo = useCallback(() => {
    setHistoryFuture((future) => {
      if (future.length === 0) return future;
      const [next, ...rest] = future;
      setHistoryPast((p) => [...p.slice(-(MAX_HISTORY - 1)), project]);
      setProject(next);
      showToast('Redid studio action');
      return rest;
    });
  }, [project, showToast]);

  const totalDurationMs = useMemo(
    () => Math.max(4000, ...project.clips.map((c) => c.endMs)),
    [project.clips]
  );

  // Playback loop + automatic paired transition SFX triggers
  useEffect(() => {
    if (!isPlaying) return;
    let lastTs = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const dt = (now - lastTs) * shuttleSpeed;
      lastTs = now;
      setPlayheadMs((prev) => {
        let next = prev + dt;
        if (next >= totalDurationMs) next = 0;
        if (next < 0) next = totalDurationMs - 100;

        const currentClip = project.clips.find((c) => next >= c.startMs && next <= c.endMs);
        if (currentClip && lastClipTriggeredRef.current !== currentClip.id) {
          lastClipTriggeredRef.current = currentClip.id;
          const presetSfx = currentClip.sfxPresetId
            ? VAULT_SFX_LIBRARY.find((s) => s.id === currentClip.sfxPresetId)
            : undefined;
          if (presetSfx) {
            studioAudio.playVaultSfx(presetSfx, project.audio);
          } else {
            studioAudio.playTransitionSfx(currentClip.pairedSfx, project.audio);
          }
          studioAudio.playVoCadenceCue(project.audio);
        }
        return Math.round(next);
      });
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, shuttleSpeed, totalDurationMs, project.clips, project.audio]);

  const handleSplitAtPlayhead = useCallback(() => {
    commitProject((prev) => ({
      ...prev,
      clips: splitClipAtPlayhead(prev.clips, playheadMs),
    }));
    showToast(`Split clip at ${formatTimecode(playheadMs, project.fps)}`);
  }, [commitProject, playheadMs, project.fps, showToast]);

  // Global Keyboard Shortcuts (Space, J-K-L, C, Ctrl+K, Ctrl+Z, Ctrl+Shift+Z)
  useEffect(() => {
    if (!launched) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isEditingText =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.tagName === 'SELECT' ||
        target?.isContentEditable;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((v) => !v);
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
        return;
      }
      if (isEditingText) return;

      if (e.code === 'Space') {
        e.preventDefault();
        setShuttleSpeed(1);
        setIsPlaying((p) => !p);
      } else if (e.key.toLowerCase() === 'j') {
        e.preventDefault();
        setShuttleSpeed(-2);
        setIsPlaying(true);
      } else if (e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsPlaying(false);
        setShuttleSpeed(1);
      } else if (e.key.toLowerCase() === 'l') {
        e.preventDefault();
        setShuttleSpeed(2);
        setIsPlaying(true);
      } else if (e.key.toLowerCase() === 'c') {
        e.preventDefault();
        handleSplitAtPlayhead();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [launched, handleUndo, handleRedo, handleSplitAtPlayhead]);

  const applyDesignerPreset = (preset: DesignerPresetId) => {
    commitProject((prev) => {
      if (preset === 'viral-9-16') {
        return {
          ...prev,
          aspectRatio: '9:16',
          captionStyle: { ...prev.captionStyle, mode: 'shorts-popup', showSafeZones: 'shorts' },
          workspace: { ...prev.workspace, activePreset: preset, previewScale: 0.9 },
        };
      }
      if (preset === 'greenscreen-pip') {
        return {
          ...prev,
          aspectRatio: '16:9',
          workspace: { ...prev.workspace, activePreset: preset, previewScale: 1 },
        };
      }
      if (preset === 'minimalist-express') {
        return {
          ...prev,
          workspace: { ...prev.workspace, activePreset: preset, previewScale: 1.1 },
        };
      }
      return {
        ...prev,
        aspectRatio: '16:9',
        captionStyle: { ...prev.captionStyle, mode: 'youtube-classic', showSafeZones: 'none' },
        workspace: { ...prev.workspace, activePreset: preset, previewScale: 1 },
      };
    });
    setActiveView('timeline');
    showToast(`Applied ${preset} workspace template`);
  };

  const insertVaultMotionAt = useCallback(
    (preset: VaultMotionGraphicPreset, startMs = playheadMs) => {
      const activeProfile =
        project.channelProfiles.find((c) => c.id === project.activeChannelId) ??
        project.channelProfiles[0];
      const item = createMotionOverlayItem({
        kind: preset.kind,
        startMs,
        endMs: startMs + 3600,
        profile: activeProfile,
        label: preset.defaultLabel,
        subtitle: preset.defaultSubtitle,
        badgeText: preset.defaultBadgeText,
        accentColor: preset.defaultAccentColor,
        xPct: preset.defaultX,
        yPct: preset.defaultY,
        platformIcon: preset.defaultPlatform,
      });
      commitProject((prev) => ({
        ...prev,
        overlays: [...prev.overlays, item],
      }));
      showToast(`Added "${preset.title}" at ${formatTimecode(startMs, project.fps)}`);
      return item.id;
    },
    [commitProject, playheadMs, project.activeChannelId, project.channelProfiles, project.fps, showToast]
  );

  const insertEmojiAt = useCallback(
    (emoji: VaultEmojiItem, startMs = playheadMs) => {
      const activeProfile =
        project.channelProfiles.find((c) => c.id === project.activeChannelId) ??
        project.channelProfiles[0];
      const item = createMotionOverlayItem({
        kind: 'emoji-sticker',
        startMs,
        endMs: startMs + 2800,
        profile: activeProfile,
        label: emoji.glyph,
        subtitle: emoji.name,
        badgeText: 'EMOJI',
        xPct: 50,
        yPct: 36,
      });
      commitProject((prev) => ({
        ...prev,
        overlays: [...prev.overlays, item],
      }));
      showToast(`Added ${emoji.glyph} ${emoji.name} sticker to V2 Overlay`);
      return item.id;
    },
    [commitProject, playheadMs, project.activeChannelId, project.channelProfiles, showToast]
  );

  const applyVaultSfxToClip = useCallback(
    (sfx: VaultSfxPreset) => {
      commitProject((prev) => {
        const target =
          prev.clips.find((c) => playheadMs >= c.startMs && playheadMs <= c.endMs) ?? prev.clips[0];
        if (!target) return prev;
        return {
          ...prev,
          clips: prev.clips.map((c) =>
            c.id === target.id
              ? {
                  ...c,
                  pairedSfx: sfx.baseCoreSfx,
                  sfxPresetId: sfx.id,
                  sfxPresetName: sfx.name,
                }
              : c
          ),
        };
      });
      showToast(`Paired SFX "${sfx.name}" to clip at playhead`);
    },
    [commitProject, playheadMs, showToast]
  );

  const setActiveBgmTrack = useCallback(
    (bgm: VaultBgmPreset) => {
      commitProject((prev) => ({
        ...prev,
        audio: {
          ...prev.audio,
          bgmTitle: `${bgm.title} (${bgm.bpm} BPM · ${bgm.genre})`,
        },
      }));
      showToast(`Active BGM set to ${bgm.title}`);
    },
    [commitProject, showToast]
  );

  const paletteCommands: PaletteCommand[] = [
    { id: 'cmd-play', label: isPlaying ? 'Pause Playback' : 'Play Timeline', shortcut: 'Space', category: 'Transport', run: () => setIsPlaying((p) => !p) },
    { id: 'cmd-split', label: 'Razor Split Clip at Playhead', shortcut: 'C', category: 'Timeline', run: handleSplitAtPlayhead },
    { id: 'cmd-trim', label: 'Auto-Trim Audio Silence & Ripple All Tracks', category: 'Audio', run: () => {
      commitProject((prev) => trimSilenceAndRipple(prev, 0.14).project);
      showToast('Trimmed silence & rippled all tracks');
    } },
    { id: 'cmd-mirror', label: 'Mirror Workspace Layout Left ↔ Right', category: 'Workspace', run: () => {
      commitProject((prev) => ({ ...prev, workspace: { ...prev.workspace, mirrored: !prev.workspace.mirrored } }));
    } },
    { id: 'cmd-undo', label: 'Undo Last Action', shortcut: 'Ctrl+Z', category: 'History', run: handleUndo },
    { id: 'cmd-view-media', label: 'Open Media Library & Auto-Tagger', category: 'Views', run: () => setActiveView('media') },
    { id: 'cmd-story-condense', label: 'Open Full-Day Story Condenser (8 / 10 / 20 min)', category: 'Story', run: () => setActiveView('media') },
    { id: 'cmd-view-script', label: 'Open Script & Whole-Video Problem Fixer', category: 'Views', run: () => setActiveView('script') },
    { id: 'cmd-view-captions', label: 'Open Auto-Captions & Audio Mixer', category: 'Views', run: () => setActiveView('captions') },
    { id: 'cmd-view-export', label: 'Open Export, Local AI Bridge & QR Sync', category: 'Views', run: () => setActiveView('export') },
  ];

  if (!launched) {
    return (
      <LaunchWizard
        aiBridge={project.aiBridge}
        onUpdateAiBridge={(patch) =>
          setProject((prev) => ({ ...prev, aiBridge: { ...prev.aiBridge, ...patch } }))
        }
        onLaunch={() => {
          setProject((prev) => ({ ...createBlankProject(), aiBridge: prev.aiBridge }));
          setPlayheadMs(0);
          setLaunched(true);
        }}
      />
    );
  }

  return (
    <MotionConfig reducedMotion="user" transition={{ duration: 0.2, ease: EXPO_OUT }}>
      <Toaster
        theme="dark"
        position="bottom-right"
        toastOptions={{
          style: {
            background: '#14171D',
            border: '1px solid #252A34',
            color: '#EDF4F6',
            fontSize: '12px',
          },
          actionButtonStyle: {
            background: '#F5B451',
            color: '#0A0B0D',
            fontWeight: 700,
          },
        }}
      />

      <div className="h-screen overflow-hidden bg-[#0A0B0D] text-[#EDF4F6] flex flex-col pb-16 md:pb-0">
        {/* Three-Zone Header matching Screenshot 2 */}
        <header className="shrink-0 z-30 bg-[#0A0B0D] border-b border-[#252A34] px-3 md:px-5 h-[52px] flex items-center justify-between gap-4">
          {/* Zone 1: Logo + VocalSnap + Subtle Aspect/Undo Controls */}
          <div className="flex items-center gap-3 min-w-0 shrink-0">
            <button
              type="button"
              onClick={() => setActiveView('timeline')}
              className="min-h-[40px] flex items-center gap-2 text-left whitespace-nowrap shrink-0 cursor-pointer"
            >
              <VocalSnapLogo size={26} />
              <span className="font-display text-base font-bold tracking-tight text-[#EDF4F6]">
                VocalSnap
              </span>
            </button>

            <div className="hidden xl:flex items-center gap-1.5 pl-2 border-l border-[#252A34]">
              <StudioSelect
                ariaLabel="Designer Layout Template"
                value={project.workspace.activePreset}
                onValueChange={(val) => applyDesignerPreset(val as DesignerPresetId)}
                options={[
                  { value: 'storyteller-16-9', label: 'Storyteller 16:9' },
                  { value: 'viral-9-16', label: 'Viral 9:16' },
                  { value: 'greenscreen-pip', label: 'Green-Screen PiP' },
                  { value: 'minimalist-express', label: 'Minimalist' },
                ]}
                className="min-h-[30px] py-1 text-[11px]"
              />
              <StudioSelect
                ariaLabel="Project Aspect Ratio"
                value={project.aspectRatio}
                onValueChange={(val) =>
                  commitProject((prev) => ({
                    ...prev,
                    aspectRatio: val as AspectRatio,
                  }))
                }
                options={[
                  { value: '16:9', label: '16:9' },
                  { value: '9:16', label: '9:16' },
                  { value: '1:1', label: '1:1' },
                  { value: '4:5', label: '4:5' },
                  { value: 'custom', label: 'Custom' },
                ]}
                className="min-h-[30px] py-1 text-[11px] font-timecode text-[#F5B451]"
              />
            </div>
          </div>

          {/* Zone 2: Centered 5-Tab Studio Pill Bar matching Screenshot 2 */}
          <nav
            className="hidden md:flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#14171D] border border-[#252A34] text-xs font-medium"
            aria-label="Studio Views"
          >
            {(
              [
                ['media', 'Media'],
                ['script', 'Script & Fix'],
                ['timeline', 'Timeline'],
                ['captions', 'Captions'],
                ['export', 'Export'],
              ] as [StudioView, string][]
            ).map(([view, label]) => (
              <button
                key={view}
                type="button"
                onClick={() => setActiveView(view)}
                className={`relative min-h-[36px] px-3 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  activeView === view
                    ? 'text-[#F5B451]'
                    : 'text-[#7C93A6] hover:text-[#EDF4F6]'
                }`}
              >
                {label}
                {activeView === view && (
                  <motion.span
                    layoutId="nav-active-underline"
                    transition={{ duration: 0.2, ease: EXPO_OUT }}
                    className="absolute left-1.5 right-1.5 bottom-0 h-0.5 bg-[#F5B451] rounded-full"
                  />
                )}
              </button>
            ))}
          </nav>

          {/* Zone 3: Quick Undo/Palette + Gemma Offline Pill + Render Export CTA */}
          <div className="flex items-center gap-2 shrink-0">
            <div className="hidden sm:flex items-center gap-1">
              <button
                type="button"
                onClick={handleUndo}
                disabled={historyPast.length === 0}
                aria-label="Undo"
                title="Undo (Ctrl+Z)"
                className="p-1.5 rounded-md border border-[#252A34] bg-[#14171D] text-[#EDF4F6] disabled:opacity-35 cursor-pointer"
              >
                <Undo2 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={handleRedo}
                disabled={historyFuture.length === 0}
                aria-label="Redo"
                title="Redo (Ctrl+Shift+Z)"
                className="p-1.5 rounded-md border border-[#252A34] bg-[#14171D] text-[#EDF4F6] disabled:opacity-35 cursor-pointer"
              >
                <Redo2 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setPaletteOpen(true)}
                aria-label="Open Command Palette"
                className="hidden lg:inline-flex items-center gap-1 px-2 py-1 rounded-md border border-[#252A34] bg-[#14171D] text-[11px] text-[#7FE3F0] hover:border-[#7FE3F0] cursor-pointer"
              >
                <Command className="w-3 h-3" />
                <span>Ctrl+K</span>
              </button>
              {!isInstalled && isInstallable && (
                <button
                  type="button"
                  onClick={install}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-[#7FE3F0]/15 border border-[#7FE3F0]/50 text-[11px] text-[#7FE3F0] font-medium cursor-pointer"
                >
                  <Download className="w-3 h-3" />
                  Install
                </button>
              )}
            </div>

            <span className="hidden lg:inline-flex items-center px-3 py-1.5 rounded-full bg-[#14171D] border border-[#252A34] text-[11px] font-medium text-[#7FE3F0] whitespace-nowrap">
              {project.aiBridge.gemmaStatus === 'ready'
                ? 'Gemma Offline Ready'
                : '100% Offline Ready'}
            </span>

            <button
              type="button"
              onClick={() => setActiveView('export')}
              className="min-h-[34px] inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-[#F5B451] text-[#0A0B0D] text-xs font-semibold hover:bg-[#f7c26d] transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-[0_0_20px_rgba(245,180,81,0.22)]"
            >
              <UploadCloud className="w-3.5 h-3.5" />
              Render Export
            </button>
          </div>
        </header>

      {/* Active Studio View Container: Timeline fits 100vh zero page scroll; subviews scroll cleanly */}
      <main
        className={`flex-1 min-h-0 w-full ${
          activeView === 'timeline'
            ? 'overflow-hidden'
            : 'overflow-y-auto'
        }`}
      >
        <AnimatePresence mode="wait">
          <motion.div
            key={activeView}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.18, ease: EXPO_OUT }}
            className={
              activeView === 'timeline'
                ? 'h-full'
                : 'max-w-[1520px] mx-auto px-4 md:px-6 py-4'
            }
          >
        {activeView === 'media' && (
          <MediaLibraryView
            project={project}
            onAddAssets={(newAssets, pack) => {
              commitProject((prev) => ({
                ...prev,
                assets: [...newAssets, ...prev.assets],
                customAssetPacks: pack ? [pack, ...prev.customAssetPacks] : prev.customAssetPacks,
              }));
              showToast(`Auto-tagged ${newAssets.length} files offline`);
            }}
            onRestoreAsset={(assetId) => {
              commitProject((prev) => ({
                ...prev,
                assets: prev.assets.map((a) =>
                  a.id === assetId ? { ...a, quarantined: false } : a
                ),
              }));
              showToast('Restored clip from Review Bin');
            }}
            onDeleteAsset={(assetId) => {
              commitProject((prev) => ({
                ...prev,
                assets: prev.assets.filter((a) => a.id !== assetId),
              }));
            }}
            onOpenSmartInsert={(asset) => setSmartInsertAsset(asset)}
            onPromptGreenScreen={(asset) => setGreenScreenPromptAsset(asset)}
            onInsertOverlayAsset={(kind, label) => {
              const activeProfile =
                project.channelProfiles.find((c) => c.id === project.activeChannelId) ??
                project.channelProfiles[0];
              commitProject((prev) => ({
                ...prev,
                overlays: [
                  ...prev.overlays,
                  createMotionOverlayItem({
                    kind,
                    startMs: playheadMs,
                    endMs: playheadMs + 3400,
                    profile: activeProfile,
                    label: kind === 'subscribe-cta' ? 'SUBSCRIBE' : label,
                  }),
                ],
              }));
              setActiveView('timeline');
              showToast(`Added ${label} at ${formatTimecode(playheadMs, project.fps)}`);
            }}
            onInsertVaultMotion={(preset) => {
              insertVaultMotionAt(preset, playheadMs);
              setActiveView('timeline');
            }}
            onInsertEmoji={(emoji) => {
              insertEmojiAt(emoji, playheadMs);
              setActiveView('timeline');
            }}
            onApplyVaultSfx={applyVaultSfxToClip}
            onSetActiveBgm={setActiveBgmTrack}
            onApplyCondensedProject={(nextProject, summaryLabel) => {
              commitProject(() => nextProject);
              setPlayheadMs(0);
              setActiveView('timeline');
              showToast(summaryLabel);
            }}
          />
        )}

        {activeView === 'script' && (
          <ScriptFixView
            project={project}
            onUpdateScriptLine={(lineId, text) => {
              commitProject((prev) => {
                const nextLines = prev.scriptLines.map((l) =>
                  l.id === lineId ? { ...l, text } : l
                );
                return syncTimelineToScript({
                  ...prev,
                  scriptLines: nextLines,
                  captions: buildCaptionsFromScript(nextLines),
                });
              });
            }}
            onAddScriptLine={() => {
              commitProject((prev) => {
                const lastEnd = prev.scriptLines[prev.scriptLines.length - 1]?.endMs ?? 0;
                const newId = `line-${Date.now()}`;
                const nextLine = {
                  id: newId,
                  order: prev.scriptLines.length + 1,
                  text: 'New voiceover sentence synced dynamically to timeline.',
                  startMs: lastEnd,
                  endMs: lastEnd + 3600,
                  isRecorded: false,
                  silenceTrimmedMs: 0,
                  vocalEnergy: 0.78,
                  tags: ['new'],
                };
                const nextLines = [...prev.scriptLines, nextLine];
                return syncTimelineToScript({
                  ...prev,
                  scriptLines: nextLines,
                });
              });
            }}
            onSeekToMs={(ms) => {
              setPlayheadMs(ms);
              setActiveView('timeline');
            }}
            onRunFixCommand={(commandText, cardId) => {
              let summary = '';
              commitProject((prev) => {
                const res = runWholeVideoCommand(prev, commandText);
                summary = res.summary;
                return {
                  ...res.project,
                  fixCards: res.project.fixCards.map((c) =>
                    c.id === cardId ? { ...c, applied: true, lastRunSummary: res.summary } : c
                  ),
                };
              });
              showToast(summary || 'Whole-video fix applied offline', true);
              return summary;
            }}
            onAddCustomFixCard={(card) => {
              commitProject((prev) => ({
                ...prev,
                fixCards: [card, ...prev.fixCards],
              }));
            }}
            onSwitchChannelProfile={(profileId) => {
              const prof = project.channelProfiles.find((p) => p.id === profileId);
              commitProject((prev) => ({
                ...prev,
                activeChannelId: profileId,
                captionStyle: prof
                  ? { ...prev.captionStyle, fontFamily: prof.captionFont, highlightColor: prof.primaryAccent }
                  : prev.captionStyle,
              }));
            }}
            onUpdateChannelProfile={(profileId, patch) => {
              commitProject((prev) => ({
                ...prev,
                channelProfiles: prev.channelProfiles.map((p) =>
                  p.id === profileId ? { ...p, ...patch } : p
                ),
              }));
            }}
            onToggleReviewPinAccepted={(pinId) => {
              commitProject((prev) => ({
                ...prev,
                reviewPins: prev.reviewPins.map((p) =>
                  p.id === pinId ? { ...p, accepted: !p.accepted } : p
                ),
              }));
            }}
          />
        )}

        {activeView === 'timeline' && (
          <TimelineWorkspaceView
            project={project}
            playheadMs={playheadMs}
            isPlaying={isPlaying}
            shuttleSpeed={shuttleSpeed}
            onTogglePlay={() => {
              setShuttleSpeed(1);
              setIsPlaying((p) => !p);
            }}
            onSeek={(ms) => {
              setIsPlaying(false);
              setPlayheadMs(Math.max(0, Math.min(totalDurationMs, ms)));
            }}
            onUpdateWorkspace={(patch) =>
              setProject((prev) => ({
                ...prev,
                workspace: { ...prev.workspace, ...patch },
              }))
            }
            onUpdateClip={(clipId, patch) => {
              commitProject((prev) => ({
                ...prev,
                clips: prev.clips.map((c) => (c.id === clipId ? { ...c, ...patch } : c)),
              }));
            }}
            onSplitAtPlayhead={handleSplitAtPlayhead}
            onRippleDeleteClip={(clipId) => {
              commitProject((prev) => ({
                ...prev,
                clips: rippleDeleteClip(prev.clips, clipId),
              }));
              showToast('Clip ripple-deleted');
            }}
            onAddSpatialPin={(pin) => {
              commitProject((prev) => ({
                ...prev,
                reviewPins: [pin, ...prev.reviewPins],
              }));
              showToast('Saved spatial region fix & pin');
            }}
            onGapFill={(clipId, mode) => {
              let msg = '';
              commitProject((prev) => {
                const res = applyGapFillToClip(prev, clipId, mode);
                msg = res.summary;
                return res.project;
              });
              showToast(msg || 'Visual gap filled offline');
            }}
            onCaptureScreenshot={() => {
              commitProject((prev) => ({
                ...prev,
                reviewPins: [
                  {
                    id: `snap-${Date.now()}`,
                    timestampMs: playheadMs,
                    xPct: 12,
                    yPct: 12,
                    wPct: 76,
                    hPct: 76,
                    instruction: `Captured Frame-Gap Reference @ ${formatTimecode(playheadMs, prev.fps)}`,
                    category: 'Framing',
                    accepted: false,
                    createdAt: new Date().toISOString(),
                  },
                  ...prev.reviewPins,
                ],
              }));
              showToast(`Captured frame @ ${formatTimecode(playheadMs, project.fps)}`);
            }}
            onToggleAudioMonitor={(mode) => {
              setProject((prev) => ({
                ...prev,
                audio: { ...prev.audio, monitorMode: mode },
              }));
            }}
            onSaveCompositeTemplate={(clipId) => {
              const clip = project.clips.find((c) => c.id === clipId);
              if (!clip?.compositeScene) return;
              commitProject((prev) => ({
                ...prev,
                savedCompositeTemplates: [clip.compositeScene!, ...prev.savedCompositeTemplates],
              }));
              showToast('Saved Multi-Image Composite as reusable template');
            }}
            onApplyTemplate={(template) => {
              commitProject((prev) => applyTemplatePresetToProject(prev, template));
              setPlayheadMs(150);
              showToast(`Applied template: ${template.name}`);
            }}
            onAddMotionOverlay={(preset, startMs) => {
              const activeProfile =
                project.channelProfiles.find((c) => c.id === project.activeChannelId) ??
                project.channelProfiles[0];
              const item = createMotionOverlayItem({
                kind: preset.kind,
                startMs,
                endMs: startMs + 3600,
                profile: activeProfile,
                label: preset.defaultLabel,
                subtitle: preset.defaultSubtitle,
                badgeText: preset.defaultBadgeText,
                accentColor: preset.defaultAccentColor,
                xPct: preset.defaultX,
                yPct: preset.defaultY,
                platformIcon: preset.defaultPlatform,
              });
              commitProject((prev) => ({
                ...prev,
                overlays: [...prev.overlays, item],
              }));
              showToast(`Added ${preset.title} — customize logo & handle on right`);
              return item.id;
            }}
            onAddVaultMotionOverlay={(preset, startMs) => insertVaultMotionAt(preset, startMs)}
            onAddEmojiOverlay={(emoji, startMs) => insertEmojiAt(emoji, startMs)}
            onUpdateOverlay={(overlayId, patch) => {
              commitProject((prev) => ({
                ...prev,
                overlays: prev.overlays.map((o) =>
                  o.id === overlayId ? { ...o, ...patch } : o
                ),
              }));
            }}
            onDeleteOverlay={(overlayId) => {
              commitProject((prev) => ({
                ...prev,
                overlays: prev.overlays.filter((o) => o.id !== overlayId),
              }));
              showToast('Removed overlay from V2');
            }}
            onInsertAssetAtPlayhead={(asset) => {
              setSmartInsertAsset(asset);
            }}
            onRunFixCommand={(commandText, cardId) => {
              let summary = '';
              commitProject((prev) => {
                const res = runWholeVideoCommand(prev, commandText);
                summary = res.summary;
                return {
                  ...res.project,
                  fixCards: res.project.fixCards.map((c) =>
                    c.id === cardId ? { ...c, applied: true, lastRunSummary: res.summary } : c
                  ),
                };
              });
              showToast(summary || 'Whole-Video Fix Applied · Offline', true);
            }}
            onTrimSilence={() => {
              let trimmedMs = 0;
              commitProject((prev) => {
                const res = trimSilenceAndRipple(prev, 0.14);
                trimmedMs = res.trimmedTotalMs;
                return res.project;
              });
              showToast(
                `Silence Rippler: ${(trimmedMs / 1000).toFixed(1)}s dead air trimmed & synced`,
                true
              );
            }}
            onOpenMedia={() => setActiveView('media')}
            onOpenScriptFix={() => setActiveView('script')}
          />
        )}

        {activeView === 'captions' && (
          <CaptionsAudioView
            project={project}
            onUpdateCaptionStyle={(patch) => {
              commitProject((prev) => ({
                ...prev,
                captionStyle: { ...prev.captionStyle, ...patch },
              }));
            }}
            onUpdateAudio={(patch) => {
              setProject((prev) => ({
                ...prev,
                audio: { ...prev.audio, ...patch },
              }));
            }}
            onTrimSilenceAndRipple={() => {
              let trimmedMs = 0;
              commitProject((prev) => {
                const res = trimSilenceAndRipple(prev, 0.14);
                trimmedMs = res.trimmedTotalMs;
                return res.project;
              });
              const msg = `Trimmed ${(trimmedMs / 1000).toFixed(1)}s silence & rippled all tracks`;
              showToast(msg, true);
              return msg;
            }}
            onRecordLineCompleted={(lineId) => {
              commitProject((prev) => ({
                ...prev,
                scriptLines: prev.scriptLines.map((l) =>
                  l.id === lineId ? { ...l, isRecorded: true } : l
                ),
              }));
            }}
            onApplyVaultSfx={applyVaultSfxToClip}
            onSetActiveBgm={setActiveBgmTrack}
          />
        )}

        {activeView === 'export' && (
          <ExportBridgeSyncView
            project={project}
            onUpdateExport={(patch) =>
              setProject((prev) => ({ ...prev, exportSettings: { ...prev.exportSettings, ...patch } }))
            }
            onUpdateAiBridge={(patch) =>
              setProject((prev) => ({ ...prev, aiBridge: { ...prev.aiBridge, ...patch } }))
            }
            onUpdateSync={(patch) =>
              setProject((prev) => ({ ...prev, sync: { ...prev.sync, ...patch } }))
            }
            onUpdateShortcut={(actionId, keys) =>
              commitProject((prev) => ({
                ...prev,
                shortcuts: prev.shortcuts.map((s) =>
                  s.actionId === actionId ? { ...s, keys } : s
                ),
              }))
            }
            onImportProjectBundle={(bundle) => {
              commitProject(() => bundle);
              setActiveView('timeline');
              showToast(`Restored portable bundle: ${bundle.name}`);
            }}
          />
        )}
          </motion.div>
        </AnimatePresence>
      </main>

      {/* Mobile Touch Thumb Navigation Bar (Android APK / <= 768px) */}
      <nav
        aria-label="Mobile Studio Navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-30 h-16 bg-[#14171D]/95 backdrop-blur-md border-t border-[#252A34] grid grid-cols-5 items-center"
      >
        {(
          [
            ['media', 'Media', FolderOpen],
            ['script', 'Fix', Sparkles],
            ['timeline', 'Timeline', Film],
            ['captions', 'Audio', Type],
            ['export', 'Sync', Sliders],
          ] as const
        ).map(([view, label, Icon]) => (
          <button
            key={view}
            type="button"
            onClick={() => setActiveView(view)}
            className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium ${
              activeView === view ? 'text-[#F5B451]' : 'text-[#7C93A6]'
            }`}
          >
            <Icon className="w-4 h-4" />
            <span>{label}</span>
          </button>
        ))}
      </nav>

      {/* Smart Clip Insertion Preview Modal */}
      <SmartInsertModal
        asset={smartInsertAsset}
        project={project}
        onClose={() => setSmartInsertAsset(null)}
        onConfirm={(payload) => {
          commitProject((prev) => {
            const newClipId = `clip-ins-${Date.now()}`;
            const nextClips = insertClipAfterSlot(
              prev.clips,
              payload.afterClipIndex,
              {
                id: newClipId,
                assetId: payload.asset.id,
                title: payload.asset.name,
                transitionIn: payload.transitionIn,
                transitionInFrames: payload.transitionInFrames,
                transitionEasing: 'ease-out',
                transitionOverlapFrames: 4,
                pairedSfx: payload.pairedSfx,
                sfxOffsetMs: 0,
                sfxVolume: payload.sfxVolume,
                kenBurnsPreset: 'subtle-in',
                keyframes: [
                  { pct: 0, zoom: 1.0, panX: -2, panY: 0, focusBlur: 0 },
                  { pct: 50, zoom: Number(((1 + payload.zoomEnd) / 2).toFixed(2)), panX: 0, panY: 0, focusBlur: payload.focusBlur },
                  { pct: 100, zoom: payload.zoomEnd, panX: 2, panY: 0, focusBlur: 0 },
                ],
                smartFocusEnabled: payload.focusBlur > 0,
                focusBlurStrength: payload.focusBlur,
                focalSubjects: [],
              },
              2800
            );
            const inserted = nextClips.find((c) => c.id === newClipId);
            const activeProfile =
              prev.channelProfiles.find((c) => c.id === prev.activeChannelId) ??
              prev.channelProfiles[0];
            const nextOverlays =
              payload.overlayKind !== 'none' && inserted
                ? [
                    ...prev.overlays,
                    createMotionOverlayItem({
                      kind: payload.overlayKind,
                      startMs: inserted.startMs,
                      endMs: inserted.endMs,
                      profile: activeProfile,
                    }),
                  ]
                : prev.overlays;

            return {
              ...prev,
              clips: nextClips,
              overlays: nextOverlays,
            };
          });
          setSmartInsertAsset(null);
          setActiveView('timeline');
          showToast(`Inserted ${payload.asset.name} after Clip #${payload.afterClipIndex}`);
        }}
      />

      {/* Green Screen Chroma-Key Prompt Modal (Radix Dialog) */}
      <StudioDialog
        open={Boolean(greenScreenPromptAsset)}
        onOpenChange={(open) => {
          if (!open) setGreenScreenPromptAsset(null);
        }}
        title="Green-Screen Footage Detected"
      >
        {greenScreenPromptAsset && (
          <div className="space-y-4">
            <p className="text-xs text-[#7C93A6] leading-relaxed">
              Would you like to enable automatic offline chroma-key removal for{' '}
              <span className="text-[#EDF4F6] font-medium">{greenScreenPromptAsset.name}</span>{' '}
              with dynamic Fullscreen ↔ Corner PiP transitions and screen obstacle avoidance?
            </p>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  const target = greenScreenPromptAsset;
                  setGreenScreenPromptAsset(null);
                  setSmartInsertAsset(target);
                }}
                className="px-3.5 py-2 rounded-lg border border-[#252A34] text-xs text-[#7C93A6] hover:text-[#EDF4F6] cursor-pointer"
              >
                Keep Standard Background
              </button>
              <button
                type="button"
                onClick={() => {
                  const target = greenScreenPromptAsset;
                  commitProject((prev) => ({
                    ...prev,
                    clips: insertClipAfterSlot(
                      prev.clips,
                      prev.clips.length,
                      {
                        id: `clip-gs-${Date.now()}`,
                        assetId: target.id,
                        title: `${target.name} (Chroma-Key PiP)`,
                        transitionIn: 'cube-3d',
                        transitionInFrames: 12,
                        transitionEasing: 'spring',
                        transitionOverlapFrames: 4,
                        pairedSfx: 'soft-pop',
                        sfxOffsetMs: 0,
                        sfxVolume: 0.65,
                        kenBurnsPreset: 'subtle-out',
                        keyframes: [
                          { pct: 0, zoom: 1.05, panX: 0, panY: 0, focusBlur: 0 },
                          { pct: 50, zoom: 1.02, panX: 0, panY: 0, focusBlur: 0 },
                          { pct: 100, zoom: 1.0, panX: 0, panY: 0, focusBlur: 0 },
                        ],
                        smartFocusEnabled: false,
                        focusBlurStrength: 0,
                        focalSubjects: [],
                        greenScreen: {
                          enabled: true,
                          keyColor: target.keyColor || 'green',
                          customHex: '#1EC855',
                          similarity: 44,
                          spillSuppression: 60,
                          edgeFeather: 8,
                          pipMode: 'corner-circle',
                          corner: 'bottom-left',
                          obstacleAvoidance: true,
                          flipX: false,
                          detectedObstacleSide: 'left',
                        },
                      },
                      3600
                    ),
                  }));
                  setGreenScreenPromptAsset(null);
                  setActiveView('timeline');
                  showToast('Enabled Chroma-Key & Obstacle-Avoiding PiP', true);
                }}
                className="px-4 py-2 rounded-lg bg-[#F5B451] text-[#0A0B0D] text-xs font-semibold cursor-pointer"
              >
                Enable Chroma-Key &amp; PiP
              </button>
            </div>
          </div>
        )}
      </StudioDialog>

      <CommandPalette
        open={paletteOpen}
        commands={paletteCommands}
        onClose={() => setPaletteOpen(false)}
      />
      </div>
    </MotionConfig>
  );
}
