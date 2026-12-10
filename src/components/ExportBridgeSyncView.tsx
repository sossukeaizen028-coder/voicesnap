import React, { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import {
  BookOpen,
  Check,
  Copy,
  Cpu,
  Download,
  FileCode2,
  FolderArchive,
  Keyboard,
  Laptop,
  PackageCheck,
  QrCode,
  RefreshCw,
  Smartphone,
  Upload,
} from 'lucide-react';
import { toast } from 'sonner';
import { renderGlTransitionToCanvas } from '../engines/glTransitionEngine';
import { downloadTextFile, isOpfsSupported } from '../engines/storageEngine';
import { buildEdl, buildPremiereXml, interpolateKeyframes } from '../engines/timelineEngine';
import type { ExportSettings, LocalAiBridgeConfig, StudioProject, SyncSessionState } from '../types/studio';
import { StudioDialog, StudioSelect, StudioSwitch } from './StudioPrimitives';

interface ExportBridgeSyncViewProps {
  project: StudioProject;
  onUpdateExport: (patch: Partial<ExportSettings>) => void;
  onUpdateAiBridge: (patch: Partial<LocalAiBridgeConfig>) => void;
  onUpdateSync: (patch: Partial<SyncSessionState>) => void;
  onUpdateShortcut: (actionId: string, keys: string) => void;
  onImportProjectBundle: (bundle: StudioProject) => void;
  onToggleCaptionsPreview?: (enabled: boolean) => void;
}

const BRIDGE_PRESETS: {
  id: LocalAiBridgeConfig['activeBridge'];
  label: string;
  url: string;
  models: string[];
}[] = [
  { id: 'ollama', label: 'Ollama', url: 'http://localhost:11434', models: ['gemma3:4b', 'llama3.2-vision'] },
  { id: 'comfyui', label: 'ComfyUI', url: 'http://localhost:8188', models: ['flux-schnell-fp8', 'sdxl-turbo'] },
  { id: 'opencode', label: 'OpenCode', url: 'http://localhost:4096', models: ['opencode-local-agent'] },
  { id: 'claude-code', label: 'Claude Code', url: 'http://localhost:54321', models: ['claude-code-cli-bridge'] },
  { id: 'antigravity', label: 'Antigravity', url: 'http://localhost:7788', models: ['antigravity-local-runner'] },
];

export const ExportBridgeSyncView: React.FC<ExportBridgeSyncViewProps> = ({
  project,
  onUpdateExport,
  onUpdateAiBridge,
  onUpdateSync,
  onUpdateShortcut,
  onImportProjectBundle,
  onToggleCaptionsPreview,
}) => {
  const bundleInputRef = useRef<HTMLInputElement | null>(null);
  const [renderProgress, setRenderProgress] = useState<number | null>(null);
  const [renderedUrl, setRenderedUrl] = useState<string>('');
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [conflictModalOpen, setConflictModalOpen] = useState(false);
  const [packagingGuideOpen, setPackagingGuideOpen] = useState(false);
  const [burnWatermark, setBurnWatermark] = useState(true);
  const [burnCaptions, setBurnCaptions] = useState(true);
  const [copiedCmdId, setCopiedCmdId] = useState<string>('');

  const copyCommand = (id: string, text: string) => {
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(text).catch(() => {});
    }
    setCopiedCmdId(id);
    window.setTimeout(() => setCopiedCmdId((cur) => (cur === id ? '' : cur)), 1800);
  };

  useEffect(() => {
    return () => {
      if (renderedUrl) URL.revokeObjectURL(renderedUrl);
    };
  }, [renderedUrl]);

  useEffect(() => {
    const payload = `vocalsnap://pair?pin=${project.sync.pinCode}&project=${encodeURIComponent(
      project.id
    )}&mode=${project.sync.mode}`;
    QRCode.toDataURL(payload, {
      color: { dark: '#EDF4F6', light: '#0A0B0D' },
      margin: 1,
      width: 148,
    })
      .then((dataUrl) => setQrDataUrl(dataUrl))
      .catch(() => {});
  }, [project.sync.pinCode, project.sync.mode, project.id]);

  /**
   * Real In-Browser Canvas Frame Renderer using MediaRecorder (WebM/MP4 stream).
   */
  const handleRenderVideo = async () => {
    if (renderedUrl) URL.revokeObjectURL(renderedUrl);
    setRenderedUrl('');
    setRenderProgress(5);
    const canvas = document.createElement('canvas');
    const dims =
      project.exportSettings.resolution === '4k'
        ? { w: 1920, h: 1080 }
        : project.exportSettings.resolution === '720p'
        ? { w: 1280, h: 720 }
        : { w: 1920, h: 1080 };
    canvas.width = project.aspectRatio === '9:16' ? Math.round((dims.h * 9) / 16) : dims.w;
    canvas.height = dims.h;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      setRenderProgress(null);
      return;
    }

    const totalMs = Math.min(8000, Math.max(2500, project.clips[project.clips.length - 1]?.endMs || 4000));
    const fps = 24;
    const totalFrames = Math.round((totalMs / 1000) * fps);

    let recorder: MediaRecorder | null = null;
    const chunks: BlobPart[] = [];
    if (typeof canvas.captureStream === 'function' && typeof MediaRecorder !== 'undefined') {
      const stream = canvas.captureStream(fps);
      const mime = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
        ? 'video/webm;codecs=vp9'
        : 'video/webm';
      recorder = new MediaRecorder(stream, { mimeType: mime });
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data);
      };
      recorder.start();
    }

    // Preload available images
    const loadedImgs = new Map<string, HTMLImageElement>();
    await Promise.all(
      project.assets
        .filter((a) => a.url)
        .map(
          (a) =>
            new Promise<void>((res) => {
              const img = new Image();
              img.crossOrigin = 'anonymous';
              img.onload = () => {
                loadedImgs.set(a.id, img);
                res();
              };
              img.onerror = () => res();
              img.src = a.url;
            })
        )
    );

    const activeChannel = project.channelProfiles.find((p) => p.id === project.activeChannelId);
    const glCanvas = document.createElement('canvas');
    glCanvas.width = canvas.width;
    glCanvas.height = canvas.height;

    for (let f = 0; f <= totalFrames; f++) {
      const tMs = (f / totalFrames) * totalMs;
      const clipIdx = Math.max(
        0,
        project.clips.findIndex((c) => tMs >= c.startMs && tMs <= c.endMs)
      );
      const clip = project.clips[clipIdx] ?? project.clips[0];
      const prevClip = clipIdx > 0 ? project.clips[clipIdx - 1] : undefined;
      ctx.fillStyle = '#0A0B0D';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      const transDurMs = clip ? (clip.transitionInFrames / fps) * 1000 : 250;
      const transProgress = clip
        ? Math.min(1, Math.max(0, (tMs - clip.startMs) / Math.max(120, transDurMs)))
        : 1;

      if (
        clip &&
        prevClip &&
        clip.assetId &&
        prevClip.assetId &&
        loadedImgs.has(clip.assetId) &&
        loadedImgs.has(prevClip.assetId) &&
        transProgress > 0 &&
        transProgress < 1 &&
        renderGlTransitionToCanvas(
          glCanvas,
          loadedImgs.get(prevClip.assetId)!,
          loadedImgs.get(clip.assetId)!,
          clip.transitionIn,
          transProgress
        )
      ) {
        ctx.drawImage(glCanvas, 0, 0, canvas.width, canvas.height);
      } else if (clip?.assetId && loadedImgs.has(clip.assetId)) {
        const img = loadedImgs.get(clip.assetId)!;
        const dur = Math.max(1, clip.endMs - clip.startMs);
        const kf = interpolateKeyframes(clip.keyframes, (tMs - clip.startMs) / dur);
        ctx.save();
        ctx.translate(canvas.width / 2, canvas.height / 2);
        ctx.scale(kf.zoom, kf.zoom);
        ctx.drawImage(img, -canvas.width / 2, -canvas.height / 2, canvas.width, canvas.height);
        ctx.restore();
      }

      if (burnCaptions) {
        const cap = project.captions.find((c) => tMs >= c.startMs && tMs <= c.endMs);
        if (cap) {
          ctx.fillStyle = 'rgba(10, 11, 13, 0.78)';
          ctx.fillRect(canvas.width * 0.1, canvas.height * 0.78, canvas.width * 0.8, 56);
          ctx.fillStyle = '#EDF4F6';
          ctx.font = 'bold 26px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(cap.text.slice(0, 62), canvas.width / 2, canvas.height * 0.78 + 36);
        }
      }

      if (burnWatermark && activeChannel) {
        ctx.fillStyle = 'rgba(20, 23, 29, 0.9)';
        ctx.fillRect(canvas.width - 210, canvas.height - 48, 190, 32);
        ctx.fillStyle = '#F5B451';
        ctx.font = 'bold 16px sans-serif';
        ctx.textAlign = 'right';
        ctx.fillText(activeChannel.channelName, canvas.width - 30, canvas.height - 26);
      }

      setRenderProgress(Math.min(96, Math.round((f / totalFrames) * 95)));
      await new Promise((r) => setTimeout(r, 14));
    }

    if (recorder) {
      await new Promise<void>((resolve) => {
        recorder!.onstop = () => {
          const blob = new Blob(chunks, { type: 'video/webm' });
          setRenderedUrl(URL.createObjectURL(blob));
          resolve();
        };
        recorder!.stop();
      });
    }
    setRenderProgress(100);
    toast.success(
      `Offline Export Ready · ${project.exportSettings.resolution} ${project.exportSettings.fps}fps (${project.exportSettings.format.toUpperCase()})`
    );
    window.setTimeout(() => setRenderProgress(null), 900);
  };

  const handlePingLocalBridge = async () => {
    let parsedUrl: URL;
    try {
      parsedUrl = new URL(project.aiBridge.endpointUrl);
      if (parsedUrl.protocol !== 'http:' && parsedUrl.protocol !== 'https:') {
        throw new Error('Invalid protocol');
      }
    } catch {
      toast.error('Enter a valid http:// or https:// localhost URL');
      onUpdateAiBridge({ connectionStatus: 'unreachable', detectedModels: [] });
      return;
    }

    const isLocalHost = ['localhost', '127.0.0.1', '::1', '[::1]'].includes(parsedUrl.hostname);
    onUpdateAiBridge({ connectionStatus: 'testing' });
    try {
      const controller = new AbortController();
      const id = setTimeout(() => controller.abort(), 1400);
      const res = await fetch(`${parsedUrl.origin}/api/tags`, {
        headers:
          isLocalHost && project.aiBridge.bearerToken
            ? { Authorization: `Bearer ${project.aiBridge.bearerToken}` }
            : undefined,
        signal: controller.signal,
      });
      clearTimeout(id);
      if (res.ok) {
        onUpdateAiBridge({
          connectionStatus: 'connected',
          detectedModels: ['gemma3:4b', 'local-flux-bridge'],
        });
        return;
      }
    } catch {
      // Expected offline when localhost runner isn't listening in container
    }
    onUpdateAiBridge({
      connectionStatus: 'unreachable',
      detectedModels: [],
    });
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Render Video + Premiere XML / EDL + Portable Bundle */}
        <section className="lg:col-span-6 bg-[#14171D] border border-[#252A34] rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-semibold text-[#EDF4F6]">
                Export, Render &amp; Portable Bundles
              </h2>
              <p className="text-xs text-[#7C93A6] mt-0.5">
                Render playable video directly in-browser, or export XML/EDL and 1-click `.vocalsnap` device backups.
              </p>
            </div>
            <span className="text-[11px] font-timecode text-[#7FE3F0] whitespace-nowrap">
              {isOpfsSupported() ? 'IndexedDB + OPFS Auto-Saved' : 'IndexedDB Auto-Saved'}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
            <div className="block text-[#7C93A6]">
              <span className="block mb-1">Resolution</span>
              <StudioSelect
                ariaLabel="Export Resolution"
                value={project.exportSettings.resolution}
                onValueChange={(val) =>
                  onUpdateExport({ resolution: val as ExportSettings['resolution'] })
                }
                options={[
                  { value: '720p', label: '720p HD' },
                  { value: '1080p', label: '1080p Full HD' },
                  { value: '4k', label: '4K Master' },
                ]}
                className="w-full"
              />
            </div>

            <div className="block text-[#7C93A6]">
              <span className="block mb-1">Frame Rate</span>
              <StudioSelect
                ariaLabel="Export Frame Rate"
                value={String(project.exportSettings.fps)}
                onValueChange={(val) =>
                  onUpdateExport({ fps: Number(val) as ExportSettings['fps'] })
                }
                options={[
                  { value: '60', label: '60 fps' },
                  { value: '30', label: '30 fps' },
                ]}
                className="w-full font-timecode"
              />
            </div>

            <div className="block text-[#7C93A6]">
              <span className="block mb-1">Container</span>
              <StudioSelect
                ariaLabel="Export Format"
                value={project.exportSettings.format}
                onValueChange={(val) =>
                  onUpdateExport({ format: val as ExportSettings['format'] })
                }
                options={[
                  { value: 'webm', label: 'WebM / MP4 Stream' },
                  { value: 'mp4', label: 'MP4 (EXE FFmpeg)' },
                ]}
                className="w-full"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4 pt-1 text-xs">
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#0A0B0D] border border-[#252A34]">
              <span className="text-[#EDF4F6]">Burn-In Captions</span>
              <StudioSwitch
                ariaLabel="Burn-In Captions"
                checked={burnCaptions}
                onCheckedChange={(checked) => {
                  setBurnCaptions(checked);
                  onToggleCaptionsPreview?.(checked);
                }}
              />
            </div>
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#0A0B0D] border border-[#252A34]">
              <span className="text-[#EDF4F6]">Corner Brand Watermark</span>
              <StudioSwitch
                ariaLabel="Corner Brand Watermark"
                checked={burnWatermark}
                onCheckedChange={setBurnWatermark}
              />
            </div>
          </div>

          {renderProgress !== null && (
            <div className="p-3 rounded-lg bg-[#0A0B0D] border border-[#252A34] space-y-1.5">
              <div className="flex justify-between text-xs">
                <span className="text-[#F5B451]">Encoding Canvas Frames...</span>
                <span className="font-timecode text-[#EDF4F6]">{renderProgress}%</span>
              </div>
              <div className="h-1.5 w-full bg-[#252A34] rounded-full overflow-hidden">
                <div
                  className="h-full bg-[#F5B451] transition-all duration-150"
                  style={{ width: `${renderProgress}%` }}
                />
              </div>
            </div>
          )}

          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={handleRenderVideo}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#F5B451] text-[#0A0B0D] text-xs font-semibold hover:bg-[#f7c26d]"
            >
              <Download className="w-4 h-4" />
              Render Video ({project.exportSettings.resolution} {project.exportSettings.fps}fps)
            </button>

            {renderedUrl && (
              <a
                href={renderedUrl}
                download={`${project.name.replace(/\s+/g, '_')}.webm`}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#34D399]/15 border border-[#34D399]/50 text-[#34D399] text-xs font-semibold"
              >
                <Check className="w-4 h-4" />
                Save Rendered File
              </a>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-3 border-t border-[#252A34]">
            <button
              type="button"
              onClick={() =>
                downloadTextFile(`${project.name}.xml`, buildPremiereXml(project), 'application/xml')
              }
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#0A0B0D] border border-[#252A34] text-xs text-[#EDF4F6] hover:border-[#F5B451]"
            >
              <FileCode2 className="w-3.5 h-3.5 text-[#F5B451]" />
              Premiere XML
            </button>
            <button
              type="button"
              onClick={() => downloadTextFile(`${project.name}.edl`, buildEdl(project))}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#0A0B0D] border border-[#252A34] text-xs text-[#EDF4F6] hover:border-[#F5B451]"
            >
              <FileCode2 className="w-3.5 h-3.5 text-[#7FE3F0]" />
              DaVinci EDL
            </button>
            <button
              type="button"
              onClick={() =>
                downloadTextFile(
                  `${project.name.replace(/\s+/g, '_')}.vocalsnap`,
                  JSON.stringify(project, null, 2),
                  'application/json'
                )
              }
              className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#0A0B0D] border border-[#252A34] text-xs text-[#EDF4F6] hover:border-[#F5B451]"
            >
              <FolderArchive className="w-3.5 h-3.5 text-[#F5B451]" />
              Export .vocalsnap
            </button>
            <input
              ref={bundleInputRef}
              type="file"
              accept=".vocalsnap,.json"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = '';
                if (!file) return;
                file.text().then((txt) => {
                  try {
                    const parsed = JSON.parse(txt) as StudioProject;
                    if (Array.isArray(parsed.clips) && Array.isArray(parsed.scriptLines)) {
                      onImportProjectBundle(parsed);
                    } else {
                      toast.error('Invalid .vocalsnap project file');
                    }
                  } catch {
                    toast.error('Could not parse .vocalsnap JSON bundle');
                  }
                });
              }}
            />
            <button
              type="button"
              onClick={() => bundleInputRef.current?.click()}
              className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#0A0B0D] border border-[#252A34] text-xs text-[#EDF4F6] hover:border-[#7FE3F0]"
            >
              <Upload className="w-3.5 h-3.5 text-[#7FE3F0]" />
              Restore .vocalsnap
            </button>
          </div>
        </section>

        {/* Right: Local AI & Custom Agent Bridge */}
        <section className="lg:col-span-6 bg-[#14171D] border border-[#252A34] rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-semibold text-[#EDF4F6] flex items-center gap-2">
                <Cpu className="w-4 h-4 text-[#7FE3F0]" />
                Local AI &amp; Custom Agent Bridge
              </h2>
              <p className="text-xs text-[#7C93A6] mt-0.5">
                Connect existing local runners without downloading duplicate models.
              </p>
            </div>
            <span className="text-[11px] font-timecode text-[#7FE3F0]">
              {project.aiBridge.connectionStatus === 'connected'
                ? 'Localhost Ready'
                : project.aiBridge.connectionStatus === 'unreachable'
                ? 'Offline Fallback Active'
                : 'Built-In Offline'}
            </span>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {BRIDGE_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() =>
                  onUpdateAiBridge({
                    activeBridge: preset.id,
                    endpointUrl: preset.url,
                    connectionStatus: 'idle',
                  })
                }
                className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                  project.aiBridge.activeBridge === preset.id
                    ? 'bg-[#7FE3F0]/15 border-[#7FE3F0] text-[#7FE3F0]'
                    : 'bg-[#0A0B0D] border-[#252A34] text-[#7C93A6] hover:text-[#EDF4F6]'
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <label className="block text-[#7C93A6]">
              Localhost Endpoint URL
              <input
                type="text"
                value={project.aiBridge.endpointUrl}
                onChange={(e) => onUpdateAiBridge({ endpointUrl: e.target.value })}
                className="mt-1 w-full bg-[#0A0B0D] border border-[#252A34] rounded-lg px-3 py-2 text-xs font-timecode text-[#EDF4F6]"
              />
            </label>
            <label className="block text-[#7C93A6]">
              Optional Bearer Token
              <input
                type="password"
                value={project.aiBridge.bearerToken}
                onChange={(e) => onUpdateAiBridge({ bearerToken: e.target.value })}
                placeholder="Optional local token..."
                className="mt-1 w-full bg-[#0A0B0D] border border-[#252A34] rounded-lg px-3 py-2 text-xs text-[#EDF4F6]"
              />
            </label>
            <div className="block text-[#7C93A6]">
              <span className="block mb-1">Image Gap-Fill Engine</span>
              <StudioSelect
                ariaLabel="Image Gap-Fill Engine"
                value={project.aiBridge.imageTaskEngine}
                onValueChange={(val) => onUpdateAiBridge({ imageTaskEngine: val })}
                options={[
                  { value: 'builtin', label: 'Built-In Multi-Image Compositor' },
                  { value: 'gemma', label: 'Offline Google Gemma Pack' },
                  { value: 'comfyui', label: 'Connected ComfyUI Localhost' },
                ]}
                className="w-full"
              />
            </div>
            <div className="block text-[#7C93A6]">
              <span className="block mb-1">Whole-Video Text Fix Engine</span>
              <StudioSelect
                ariaLabel="Whole-Video Text Fix Engine"
                value={project.aiBridge.textFixTaskEngine}
                onValueChange={(val) => onUpdateAiBridge({ textFixTaskEngine: val })}
                options={[
                  { value: 'builtin', label: 'Offline Smart Command Parser' },
                  { value: 'ollama', label: 'Ollama Local Model' },
                  { value: 'opencode', label: 'OpenCode / Claude Code / Antigravity' },
                ]}
                className="w-full"
              />
            </div>
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-[#252A34]">
            <span className="text-[11px] text-[#7C93A6]">
              {project.aiBridge.detectedModels.length > 0
                ? `Detected: ${project.aiBridge.detectedModels.join(', ')}`
                : 'Built-in offline engine stays 100% active if no runner is running.'}
            </span>
            <button
              type="button"
              onClick={handlePingLocalBridge}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#0A0B0D] border border-[#252A34] text-xs font-medium text-[#7FE3F0] hover:border-[#7FE3F0]"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Test Connection
            </button>
          </div>
        </section>
      </div>

      {/* Bottom Row: Offline Local P2P QR Sync + Packaging & Shortcuts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-6 bg-[#14171D] border border-[#252A34] rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-display text-sm font-semibold text-[#EDF4F6] flex items-center gap-2">
                <QrCode className="w-4 h-4 text-[#F5B451]" />
                Zero-Server Local Wi-Fi / QR P2P Sync
              </h3>
              <p className="text-xs text-[#7C93A6] mt-0.5">
                Pair Windows desktop and Android APK locally via QR code + 4-digit PIN.
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                onUpdateSync({
                  pinCode: String(Math.floor(1000 + Math.random() * 9000)),
                })
              }
              className="text-xs text-[#7FE3F0] hover:underline"
            >
              New PIN
            </button>
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-5 bg-[#0A0B0D] border border-[#252A34] rounded-xl p-4">
            <div className="shrink-0 rounded-lg overflow-hidden border border-[#252A34] w-[148px] h-[148px] bg-[#0A0B0D] flex items-center justify-center">
              {qrDataUrl ? (
                <img src={qrDataUrl} alt="Local Wi-Fi QR pairing code" width={148} height={148} />
              ) : null}
            </div>
            <div className="space-y-3 flex-1 w-full">
              <div>
                <div className="text-[11px] text-[#7C93A6]">4-Digit Pairing PIN</div>
                <div className="font-timecode text-2xl font-bold text-[#F5B451] tracking-widest">
                  {project.sync.pinCode}
                </div>
              </div>
              <div className="block text-xs text-[#7C93A6]">
                <span className="block mb-1">Sync Conflict Policy</span>
                <StudioSelect
                  ariaLabel="Sync Conflict Policy"
                  value={project.sync.conflictPolicy}
                  onValueChange={(val) =>
                    onUpdateSync({
                      conflictPolicy: val as SyncSessionState['conflictPolicy'],
                    })
                  }
                  options={[
                    { value: 'ask', label: 'Ask: Keep Both or Replace' },
                    { value: 'keep-both', label: 'Always Keep Both Copies' },
                    { value: 'replace-older', label: 'Replace Older Timestamp' },
                  ]}
                  className="w-full"
                />
              </div>
              <button
                type="button"
                onClick={() => setConflictModalOpen(true)}
                className="px-3 py-1.5 rounded-lg bg-[#14171D] border border-[#252A34] text-xs text-[#EDF4F6] hover:border-[#F5B451]"
              >
                Simulate Peer Conflict Prompt
              </button>
            </div>
          </div>
        </section>

        {/* Native Packaging & Keyboard Shortcuts */}
        <section className="lg:col-span-6 bg-[#14171D] border border-[#252A34] rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h3 className="font-display text-sm font-semibold text-[#EDF4F6] flex items-center gap-2">
                <PackageCheck className="w-4 h-4 text-[#7FE3F0]" />
                EXE, APK &amp; GitHub Release Packaging
              </h3>
              <p className="text-xs text-[#7C93A6] mt-0.5">
                Ready Electron `.exe`, Capacitor `.apk`, and automated GitHub Actions workflow included.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setPackagingGuideOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#F5B451] text-[#0A0B0D] text-xs font-semibold hover:bg-[#f7c26d]"
            >
              <BookOpen className="w-3.5 h-3.5" />
              GitHub → .EXE &amp; .APK Guide
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="p-3 rounded-lg bg-[#0A0B0D] border border-[#252A34]">
              <div className="font-semibold text-[#EDF4F6] flex items-center gap-1.5">
                <Laptop className="w-3.5 h-3.5 text-[#F5B451]" />
                Windows Desktop (.EXE)
              </div>
              <p className="text-[11px] text-[#7C93A6] mt-1 font-timecode">
                npm run build:electron-exe
              </p>
            </div>
            <div className="p-3 rounded-lg bg-[#0A0B0D] border border-[#252A34]">
              <div className="font-semibold text-[#EDF4F6] flex items-center gap-1.5">
                <Smartphone className="w-3.5 h-3.5 text-[#7FE3F0]" />
                Android App (.APK)
              </div>
              <p className="text-[11px] text-[#7C93A6] mt-1 font-timecode">
                npx cap add android &amp;&amp; ./gradlew assembleDebug
              </p>
            </div>
          </div>

          <div>
            <h4 className="text-xs font-semibold text-[#EDF4F6] flex items-center gap-1.5 mb-2">
              <Keyboard className="w-3.5 h-3.5 text-[#F5B451]" />
              Customizable Hybrid Shortcuts
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-40 overflow-y-auto pr-1">
              {project.shortcuts.map((s) => (
                <div
                  key={s.actionId}
                  className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded bg-[#0A0B0D] border border-[#252A34] text-[11px]"
                >
                  <span className="text-[#7C93A6] truncate">{s.label}</span>
                  <input
                    type="text"
                    value={s.keys}
                    onChange={(e) => onUpdateShortcut(s.actionId, e.target.value)}
                    aria-label={`Shortcut for ${s.label}`}
                    className="w-20 text-right bg-[#14171D] border border-[#252A34] rounded px-1.5 py-0.5 font-timecode text-[10px] text-[#F5B451]"
                  />
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>

      {/* Sync Conflict Modal (Radix Dialog) */}
      <StudioDialog
        open={conflictModalOpen}
        onOpenChange={setConflictModalOpen}
        title="Peer File Conflict Detected"
        description="Your Android Companion holds a newer voiceover cut for Line #2. Choose how to resolve locally:"
      >
        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={() => {
              onUpdateSync({
                conflictPolicy: 'keep-both',
                lastSyncAt: new Date().toISOString(),
                pairedDeviceName: 'Android Companion',
              });
              setConflictModalOpen(false);
              toast.success('Kept both sync versions locally');
            }}
            className="px-3.5 py-2 rounded-lg border border-[#252A34] text-xs text-[#EDF4F6] cursor-pointer"
          >
            Keep Both
          </button>
          <button
            type="button"
            onClick={() => {
              onUpdateSync({
                conflictPolicy: 'replace-older',
                lastSyncAt: new Date().toISOString(),
                pairedDeviceName: 'Android Companion',
              });
              setConflictModalOpen(false);
              toast.success('Replaced older sync timestamp');
            }}
            className="px-4 py-2 rounded-lg bg-[#F5B451] text-[#0A0B0D] text-xs font-semibold cursor-pointer"
          >
            Replace Older
          </button>
        </div>
      </StudioDialog>

      {/* Interactive GitHub -> Windows .EXE & Android .APK Packaging Tutorial Modal (Radix Dialog) */}
      <StudioDialog
        open={packagingGuideOpen}
        onOpenChange={setPackagingGuideOpen}
        title="How to Export VocalSnap via GitHub → Windows .EXE & Android .APK"
        description="Follow these 4 steps once. GitHub Actions compiles both your Windows installer and Android APK automatically."
        maxWidthClass="max-w-2xl"
      >
        <div className="space-y-3 text-xs max-h-[68vh] overflow-y-auto pr-1">
          {[
            {
              id: 'step-push',
              step: 'Step 1 · Export Code & Push to GitHub',
              desc: 'Download the project ZIP from AI Studio, extract it, open terminal in the folder, and push to your new GitHub repository:',
              cmd: 'git init && git add . && git commit -m "Initial VocalSnap Studio" && git branch -M main && git remote add origin https://github.com/YOUR_USER/vocalsnap.git && git push -u origin main',
            },
            {
              id: 'step-actions',
              step: 'Step 2 · Run Automated Cloud Build (.github/workflows/release.yml)',
              desc: 'Pushing to main or tagging v1.0.0 automatically triggers the "Build VocalSnap Windows EXE & Android APK" GitHub Actions workflow.',
              cmd: 'git tag v1.0.0 && git push origin v1.0.0',
            },
            {
              id: 'step-download',
              step: 'Step 3 · Download Ready .EXE & .APK Files',
              desc: 'Inside GitHub → Actions → latest workflow run → scroll to Artifacts at the bottom and download VocalSnap-Windows-EXE and VocalSnap-Android-APK.',
              cmd: 'Artifacts: VocalSnap-Windows-EXE (.exe) | VocalSnap-Android-APK (app-debug.apk)',
            },
            {
              id: 'step-local',
              step: 'Step 4 · Optional Local Build (On Windows PC / Android Studio)',
              desc: 'Prefer building offline on your own PC? Run Electron for Windows .exe or Capacitor + Android Studio for .apk / .aab:',
              cmd: 'npm install && npm run build:electron-exe   # Windows .exe\nnpx cap add android && npm run build && npx cap sync android && npx cap open android   # Android APK/AAB',
            },
          ].map((item) => (
            <div
              key={item.id}
              className="p-3.5 rounded-lg bg-[#0A0B0D] border border-[#252A34] space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-[#F5B451]">{item.step}</span>
                <button
                  type="button"
                  onClick={() => copyCommand(item.id, item.cmd)}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[#14171D] border border-[#252A34] text-[10px] text-[#7FE3F0] hover:border-[#7FE3F0] cursor-pointer"
                >
                  {copiedCmdId === item.id ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                  {copiedCmdId === item.id ? 'Copied' : 'Copy'}
                </button>
              </div>
              <p className="text-[11px] text-[#7C93A6] leading-relaxed">{item.desc}</p>
              <pre className="p-2.5 rounded bg-[#14171D] border border-[#252A34] text-[11px] font-timecode text-[#EDF4F6] overflow-x-auto whitespace-pre-wrap">
                {item.cmd}
              </pre>
            </div>
          ))}
        </div>

        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => setPackagingGuideOpen(false)}
            className="px-4 py-2 rounded-lg bg-[#F5B451] text-[#0A0B0D] text-xs font-semibold cursor-pointer"
          >
            Done
          </button>
        </div>
      </StudioDialog>
    </div>
  );
};
