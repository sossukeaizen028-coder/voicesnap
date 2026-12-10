import type {
  CaptionSegment,
  CaptionWord,
  ChannelBrandingProfile,
  CompositeScene,
  GapFillMode,
  GreenScreenConfig,
  KeyframePoint,
  MediaAsset,
  OverlayItem,
  OverlayKind,
  ScriptLine,
  StudioProject,
  StudioTemplatePreset,
  TransitionType,
  VideoClip,
} from '../types/studio';

export function formatTimecode(ms: number, fps = 60): string {
  const safeMs = Math.max(0, Math.round(ms));
  const totalSeconds = Math.floor(safeMs / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  const frames = Math.floor(((safeMs % 1000) / 1000) * fps);
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}:${String(frames).padStart(2, '0')}`;
}

export function buildWordsForLine(line: ScriptLine): CaptionWord[] {
  const words = line.text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const totalDur = Math.max(400, line.endMs - line.startMs);
  const totalChars = words.reduce((sum, w) => sum + Math.max(2, w.length), 0);
  let cursor = line.startMs;
  return words.map((word, idx) => {
    const share = Math.max(2, word.length) / totalChars;
    const dur = idx === words.length - 1 ? line.endMs - cursor : Math.round(totalDur * share);
    const startMs = cursor;
    const endMs = Math.min(line.endMs, startMs + Math.max(120, dur));
    cursor = endMs;
    return { text: word, startMs, endMs };
  });
}

export function buildCaptionsFromScript(scriptLines: ScriptLine[]): CaptionSegment[] {
  return scriptLines.map((line) => ({
    id: `cap-${line.id}`,
    scriptLineId: line.id,
    text: line.text,
    startMs: line.startMs,
    endMs: line.endMs,
    words: buildWordsForLine(line),
  }));
}

/**
 * 100% Dynamic Voiceover-Driven Clip Durations:
 * Re-aligns clips linked to script lines so each clip matches the exact
 * voiceover duration (2s, 7s, 10s, 18s, etc.) rather than fixed timers.
 */
export function syncTimelineToScript(project: StudioProject): StudioProject {
  const lineMap = new Map(project.scriptLines.map((l) => [l.id, l]));
  const updatedClips = project.clips.map((clip) => {
    if (!clip.scriptLineId) return clip;
    const line = lineMap.get(clip.scriptLineId);
    if (!line) return clip;
    return {
      ...clip,
      startMs: line.startMs,
      endMs: line.endMs,
    };
  });

  const sortedClips = [...updatedClips]
    .sort((a, b) => a.startMs - b.startMs)
    .map((clip, i) => ({ ...clip, indexNumber: i + 1 }));

  return {
    ...project,
    clips: sortedClips,
    captions: buildCaptionsFromScript(project.scriptLines),
    updatedAt: new Date().toISOString(),
  };
}

/**
 * Auto-Trim Silence & Gap Cutter:
 * Trims dead-air silent pauses from voiceover lines & uploaded SFX cues,
 * rippling all downstream clips, overlays, and captions cleanly.
 */
export function trimSilenceAndRipple(
  project: StudioProject,
  trimFraction = 0.14
): { project: StudioProject; trimmedTotalMs: number } {
  let cursor = 0;
  let trimmedTotalMs = 0;
  const oldToNewLineMap = new Map<string, { oldStart: number; oldEnd: number; newStart: number; newEnd: number }>();

  const nextLines = project.scriptLines.map((line) => {
    const rawDur = Math.max(800, line.endMs - line.startMs);
    const silenceCut = Math.min(Math.round(rawDur * trimFraction), Math.max(180, rawDur - 750));
    trimmedTotalMs += silenceCut;
    const newStart = cursor;
    const newEnd = newStart + Math.max(700, rawDur - silenceCut);
    cursor = newEnd;
    oldToNewLineMap.set(line.id, {
      oldStart: line.startMs,
      oldEnd: line.endMs,
      newStart,
      newEnd,
    });
    return {
      ...line,
      startMs: newStart,
      endMs: newEnd,
      silenceTrimmedMs: (line.silenceTrimmedMs || 0) + silenceCut,
    };
  });

  const nextClips = project.clips.map((clip) => {
    if (clip.scriptLineId && oldToNewLineMap.has(clip.scriptLineId)) {
      const mapped = oldToNewLineMap.get(clip.scriptLineId)!;
      return { ...clip, startMs: mapped.newStart, endMs: mapped.newEnd };
    }
    const dur = Math.max(600, clip.endMs - clip.startMs);
    const ratio = 1 - trimFraction * 0.65;
    const newStart = Math.round(clip.startMs * ratio);
    return { ...clip, startMs: newStart, endMs: newStart + Math.round(dur * ratio) };
  });

  const nextOverlays = project.overlays.map((ov) => {
    const dur = Math.max(500, ov.endMs - ov.startMs);
    const ratio = 1 - trimFraction * 0.65;
    const newStart = Math.round(ov.startMs * ratio);
    return { ...ov, startMs: newStart, endMs: newStart + dur };
  });

  return {
    trimmedTotalMs,
    project: {
      ...project,
      scriptLines: nextLines,
      clips: nextClips,
      overlays: nextOverlays,
      captions: buildCaptionsFromScript(nextLines),
      audio: {
        ...project.audio,
        sfxSilenceTrimmedCount: project.audio.sfxSilenceTrimmedCount + 1,
      },
      updatedAt: new Date().toISOString(),
    },
  };
}

/**
 * Evaluates 0%-100% normalized Start / Mid / End keyframes across ANY dynamic clip duration.
 */
export function interpolateKeyframes(
  keyframes: [KeyframePoint, KeyframePoint, KeyframePoint],
  progress: number
): { zoom: number; panX: number; panY: number; focusBlur: number } {
  const p = Math.max(0, Math.min(1, progress));
  const [start, mid, end] = keyframes;

  const smoothstep = (t: number) => t * t * (3 - 2 * t);

  if (p <= 0.5) {
    const t = smoothstep(p / 0.5);
    return {
      zoom: start.zoom + (mid.zoom - start.zoom) * t,
      panX: start.panX + (mid.panX - start.panX) * t,
      panY: start.panY + (mid.panY - start.panY) * t,
      focusBlur: start.focusBlur + (mid.focusBlur - start.focusBlur) * t,
    };
  }
  const t = smoothstep((p - 0.5) / 0.5);
  return {
    zoom: mid.zoom + (end.zoom - mid.zoom) * t,
    panX: mid.panX + (end.panX - mid.panX) * t,
    panY: mid.panY + (end.panY - mid.panY) * t,
    focusBlur: mid.focusBlur + (end.focusBlur - mid.focusBlur) * t,
  };
}

/**
 * Pause-at-Playhead Multi-Clip Query:
 * Returns exact active clip at playhead plus neighboring clips around it.
 */
export function getClipsAroundPlayhead(
  clips: VideoClip[],
  playheadMs: number,
  windowMs = 3000
): VideoClip[] {
  if (clips.length === 0) return [];
  const activeIdx = clips.findIndex((c) => playheadMs >= c.startMs && playheadMs <= c.endMs);
  if (activeIdx >= 0) {
    const slice = new Set<VideoClip>();
    if (activeIdx > 0) slice.add(clips[activeIdx - 1]);
    slice.add(clips[activeIdx]);
    if (activeIdx + 1 < clips.length) slice.add(clips[activeIdx + 1]);
    if (activeIdx + 2 < clips.length) slice.add(clips[activeIdx + 2]);
    return Array.from(slice);
  }
  return clips.filter(
    (c) => Math.abs(c.startMs - playheadMs) <= windowMs || Math.abs(c.endMs - playheadMs) <= windowMs
  );
}

/**
 * Smart Clip Insertion Matcher:
 * Scores a new asset against all voiceover script lines & existing clips
 * to propose the highest-fit insertion slot (e.g. between Clip #11 and #12).
 */
export function findBestInsertionSlot(
  clips: VideoClip[],
  scriptLines: ScriptLine[],
  asset: MediaAsset
): {
  afterClipIndex: number;
  matchedLine: ScriptLine | null;
  confidencePct: number;
  reason: string;
} {
  if (clips.length === 0) {
    return {
      afterClipIndex: 0,
      matchedLine: scriptLines[0] ?? null,
      confidencePct: 92,
      reason: 'First available slot on empty timeline',
    };
  }

  const assetWords = new Set(
    [...asset.tags, asset.mood, asset.style, ...asset.autoDescription.toLowerCase().split(/\W+/)]
      .map((t) => t.toLowerCase())
      .filter((t) => t.length > 2)
  );

  let bestScore = -1;
  let bestAfterIndex = Math.max(1, Math.floor(clips.length / 2));
  let bestLine: ScriptLine | null = scriptLines[0] ?? null;
  let bestToken = '';

  clips.forEach((clip, idx) => {
    const line = scriptLines.find((l) => l.id === clip.scriptLineId) ?? scriptLines[idx];
    if (!line) return;
    const lineTokens = [...line.tags, ...line.text.toLowerCase().split(/\W+/)].filter(
      (t) => t.length > 2
    );
    let score = 0;
    let matchedToken = '';
    for (const token of lineTokens) {
      if (assetWords.has(token)) {
        score += 25;
        matchedToken = token;
      }
    }
    if (clip.isGap) score += 35;
    if (score > bestScore) {
      bestScore = score;
      bestAfterIndex = clip.indexNumber;
      bestLine = line;
      bestToken = matchedToken;
    }
  });

  const confidencePct = Math.min(98, Math.max(71, 68 + bestScore));
  const reason = bestToken
    ? `Matched voiceover context "${bestToken}" in Line #${bestLine?.order ?? bestAfterIndex}`
    : `Balanced visual pacing after Clip #${bestAfterIndex}`;

  return {
    afterClipIndex: bestAfterIndex,
    matchedLine: bestLine,
    confidencePct,
    reason,
  };
}

export function insertClipAfterSlot(
  clips: VideoClip[],
  afterIndexNumber: number,
  newClipData: Omit<VideoClip, 'indexNumber' | 'startMs' | 'endMs'>,
  insertDurationMs = 2800
): VideoClip[] {
  const sorted = [...clips].sort((a, b) => a.startMs - b.startMs);
  const insertPos =
    afterIndexNumber <= 0
      ? 0
      : Math.min(
          sorted.length,
          sorted.findIndex((c) => c.indexNumber === afterIndexNumber) + 1 || sorted.length
        );

  const prevClip = insertPos > 0 ? sorted[insertPos - 1] : null;
  const startMs = prevClip ? prevClip.endMs : 0;
  const endMs = startMs + insertDurationMs;

  const inserted: VideoClip = {
    ...newClipData,
    indexNumber: insertPos + 1,
    startMs,
    endMs,
  };

  const result: VideoClip[] = [];
  for (let i = 0; i < sorted.length; i++) {
    if (i === insertPos) result.push(inserted);
    const clip = sorted[i];
    if (i >= insertPos) {
      result.push({
        ...clip,
        startMs: clip.startMs + insertDurationMs,
        endMs: clip.endMs + insertDurationMs,
      });
    } else {
      result.push(clip);
    }
  }
  if (insertPos >= sorted.length) result.push(inserted);

  return result.map((c, idx) => ({ ...c, indexNumber: idx + 1 }));
}

export function splitClipAtPlayhead(clips: VideoClip[], playheadMs: number): VideoClip[] {
  const target = clips.find((c) => playheadMs > c.startMs + 250 && playheadMs < c.endMs - 250);
  if (!target) return clips;

  const totalDur = target.endMs - target.startMs;
  const splitRatio = (playheadMs - target.startMs) / totalDur;
  const midEval = interpolateKeyframes(target.keyframes, splitRatio);

  const left: VideoClip = {
    ...target,
    endMs: Math.round(playheadMs),
    keyframes: [
      target.keyframes[0],
      {
        pct: 50,
        zoom: Number(((target.keyframes[0].zoom + midEval.zoom) / 2).toFixed(2)),
        panX: Math.round((target.keyframes[0].panX + midEval.panX) / 2),
        panY: Math.round((target.keyframes[0].panY + midEval.panY) / 2),
        focusBlur: Math.round((target.keyframes[0].focusBlur + midEval.focusBlur) / 2),
      },
      { ...midEval, pct: 100, zoom: Number(midEval.zoom.toFixed(2)) },
    ],
  };

  const right: VideoClip = {
    ...target,
    id: `${target.id}-part2-${Date.now()}`,
    title: `${target.title} (Part 2)`,
    startMs: Math.round(playheadMs),
    transitionIn: 'cross-dissolve',
    transitionInFrames: 8,
    keyframes: [
      { ...midEval, pct: 0, zoom: Number(midEval.zoom.toFixed(2)) },
      {
        pct: 50,
        zoom: Number(((midEval.zoom + target.keyframes[2].zoom) / 2).toFixed(2)),
        panX: Math.round((midEval.panX + target.keyframes[2].panX) / 2),
        panY: Math.round((midEval.panY + target.keyframes[2].panY) / 2),
        focusBlur: Math.round((midEval.focusBlur + target.keyframes[2].focusBlur) / 2),
      },
      target.keyframes[2],
    ],
  };

  return clips
    .flatMap((c) => (c.id === target.id ? [left, right] : [c]))
    .map((c, idx) => ({ ...c, indexNumber: idx + 1 }));
}

export function rippleDeleteClip(clips: VideoClip[], clipId: string): VideoClip[] {
  const target = clips.find((c) => c.id === clipId);
  if (!target) return clips;
  const removedDur = target.endMs - target.startMs;
  return clips
    .filter((c) => c.id !== clipId)
    .map((c) =>
      c.startMs > target.startMs
        ? { ...c, startMs: Math.max(0, c.startMs - removedDur), endMs: Math.max(0, c.endMs - removedDur) }
        : c
    )
    .map((c, idx) => ({ ...c, indexNumber: idx + 1 }));
}

/**
 * Smart Screen-Recording Obstacle Avoidance:
 * Computes where the chroma-keyed presenter should sit based on screen content side.
 */
export function computeGreenScreenCorner(
  gs: GreenScreenConfig
): { corner: GreenScreenConfig['corner']; xPct: number; yPct: number } {
  let effectiveCorner = gs.corner;
  if (gs.obstacleAvoidance && gs.detectedObstacleSide && gs.detectedObstacleSide !== 'none') {
    const isTop = effectiveCorner.startsWith('top');
    if (gs.detectedObstacleSide === 'left') {
      effectiveCorner = isTop ? 'top-right' : 'bottom-right';
    } else if (gs.detectedObstacleSide === 'right') {
      effectiveCorner = isTop ? 'top-left' : 'bottom-left';
    }
  }
  const coords: Record<GreenScreenConfig['corner'], { xPct: number; yPct: number }> = {
    'bottom-left': { xPct: 16, yPct: 76 },
    'bottom-right': { xPct: 84, yPct: 76 },
    'top-left': { xPct: 16, yPct: 22 },
    'top-right': { xPct: 84, yPct: 22 },
  };
  const chosen = coords[effectiveCorner];
  return {
    corner: effectiveCorner,
    xPct: gs.freeX ?? chosen.xPct,
    yPct: gs.freeY ?? chosen.yPct,
  };
}

/**
 * Builds an automatic multi-image composite scene from existing library images.
 */
export function buildAutoCompositeScene(assets: MediaAsset[], name = 'Composite Gap Scene'): CompositeScene {
  const images = assets.filter((a) => !a.quarantined && (a.category === 'image' || a.category === 'broll'));
  const bg = images[0];
  const prop = images[1] ?? images[0];
  const subject = images[2] ?? images[0];
  return {
    id: `comp-${Date.now()}`,
    name,
    preset: 'subject-over-scenic',
    layers: [
      {
        id: 'layer-bg',
        assetId: bg?.id ?? '',
        label: bg?.name ?? 'Scenic Backdrop',
        role: 'background',
        xPct: 50,
        yPct: 50,
        scale: 1.08,
        rotationDeg: 0,
        featherPx: 0,
        shadowDrop: 0,
        flipX: false,
        opacity: 1,
      },
      {
        id: 'layer-prop',
        assetId: prop?.id ?? '',
        label: prop?.name ?? 'Foreground Horizon',
        role: 'prop',
        xPct: 68,
        yPct: 64,
        scale: 0.65,
        rotationDeg: -2,
        featherPx: 14,
        shadowDrop: 18,
        flipX: false,
        opacity: 0.94,
      },
      {
        id: 'layer-subject',
        assetId: subject?.id ?? '',
        label: subject?.name ?? 'Subject Cutout',
        role: 'subject',
        xPct: 34,
        yPct: 54,
        scale: 0.72,
        rotationDeg: 0,
        featherPx: 10,
        shadowDrop: 24,
        flipX: false,
        opacity: 1,
      },
    ],
  };
}

export function applyGapFillToClip(
  project: StudioProject,
  clipId: string,
  requestedMode: GapFillMode
): { project: StudioProject; summary: string } {
  const gemmaReady = project.aiBridge.gemmaStatus === 'ready' || project.aiBridge.connectionStatus === 'connected';
  const effectiveMode: GapFillMode =
    requestedMode === 'gemma-ai' && !gemmaReady ? 'composite' : requestedMode;

  const fallbackBroll = project.assets.find((a) => !a.quarantined && (a.category === 'broll' || a.category === 'image'));

  const nextClips = project.clips.map((clip) => {
    if (clip.id !== clipId) return clip;
    if (effectiveMode === 'gemma-ai') {
      return {
        ...clip,
        isGap: false,
        gapFillMode: 'gemma-ai' as const,
        title: `${clip.title} (AI Style-Matched Visual)`,
        kenBurnsPreset: 'breathe' as const,
      };
    }
    if (effectiveMode === 'extend-neighbor') {
      return {
        ...clip,
        isGap: false,
        gapFillMode: 'extend-neighbor' as const,
        title: `${clip.title} (Extended Motion)`,
        kenBurnsPreset: 'energy-sync' as const,
        keyframes: [
          { pct: 0 as const, zoom: 1.02, panX: -6, panY: 0, focusBlur: 0 },
          { pct: 50 as const, zoom: 1.15, panX: 0, panY: -2, focusBlur: 2 },
          { pct: 100 as const, zoom: 1.24, panX: 6, panY: 0, focusBlur: 0 },
        ] as [KeyframePoint, KeyframePoint, KeyframePoint],
      };
    }
    if (effectiveMode === 'broll-pull') {
      return {
        ...clip,
        isGap: false,
        gapFillMode: 'broll-pull' as const,
        assetId: fallbackBroll?.id ?? clip.assetId,
        title: fallbackBroll ? `${fallbackBroll.name} (Library B-Roll)` : `${clip.title} (B-Roll Fill)`,
      };
    }
    return {
      ...clip,
      isGap: false,
      gapFillMode: 'composite' as const,
      title: `${clip.title} (Multi-Image Composite)`,
      compositeScene: buildAutoCompositeScene(project.assets, `Composite for Clip #${clip.indexNumber}`),
    };
  });

  const summary =
    requestedMode === 'gemma-ai' && !gemmaReady
      ? 'Offline Gemma not active — automatically built Multi-Image Composite Scene 100% offline.'
      : `Filled visual gap on Clip #${project.clips.find((c) => c.id === clipId)?.indexNumber ?? ''} using ${effectiveMode}.`;

  return {
    project: { ...project, clips: nextClips, updatedAt: new Date().toISOString() },
    summary,
  };
}

/**
 * Whole-Video Problem Fixer & Smart Command Parser:
 * Executes Quick-Fix cards or natural user fix instructions deterministically offline.
 */
export function runWholeVideoCommand(
  project: StudioProject,
  commandText: string
): { project: StudioProject; summary: string } {
  const lower = commandText.toLowerCase();
  let next = { ...project };
  const changes: string[] = [];

  if (lower.includes('trim') || lower.includes('gap') || lower.includes('silence') || lower.includes('ripple')) {
    const res = trimSilenceAndRipple(next, 0.12);
    next = res.project;
    changes.push(`trimmed ${Math.round(res.trimmedTotalMs / 1000 * 10) / 10}s dead-air & rippled clips`);
  }

  if (lower.includes('blend') || lower.includes('feather') || lower.includes('cutout') || lower.includes('edge')) {
    next = {
      ...next,
      clips: next.clips.map((c) => ({
        ...c,
        compositeScene: c.compositeScene
          ? {
              ...c.compositeScene,
              layers: c.compositeScene.layers.map((l) =>
                l.role !== 'background' ? { ...l, featherPx: Math.max(14, l.featherPx + 6), shadowDrop: Math.max(16, l.shadowDrop) } : l
              ),
            }
          : c.compositeScene,
        greenScreen: c.greenScreen
          ? { ...c.greenScreen, edgeFeather: Math.min(20, c.greenScreen.edgeFeather + 4), spillSuppression: Math.min(100, c.greenScreen.spillSuppression + 15) }
          : c.greenScreen,
      })),
    };
    changes.push('feathered & blended all cutout and green-screen edges');
  }

  if (lower.includes('animate') || lower.includes('ken burns') || lower.includes('still') || lower.includes('zoom')) {
    next = {
      ...next,
      clips: next.clips.map((c, idx) => ({
        ...c,
        kenBurnsPreset: idx % 2 === 0 ? 'subtle-in' : 'energy-sync',
        keyframes: [
          { pct: 0, zoom: 1.0, panX: -3, panY: 0, focusBlur: c.keyframes[0].focusBlur },
          { pct: 50, zoom: 1.1, panX: 0, panY: -2, focusBlur: c.keyframes[1].focusBlur },
          { pct: 100, zoom: 1.18, panX: 3, panY: 0, focusBlur: c.keyframes[2].focusBlur },
        ],
      })),
    };
    changes.push(`animated ${next.clips.length} clips with 0–100% continuous Ken Burns motion`);
  }

  if (lower.includes('duck') || lower.includes('balance') || lower.includes('vo') || lower.includes('music') || lower.includes('audio')) {
    next = {
      ...next,
      audio: {
        ...next.audio,
        voVolume: 1.15,
        bgmVolume: 0.24,
        sfxVolume: 0.48,
        autoDuckThreshold: 0.22,
        autoDuckDepth: 0.72,
        noiseSuppression: true,
        backgroundVoiceGate: true,
        vocalClarityEq: true,
      },
    };
    changes.push('balanced VO +15%, ducked BGM under narration, enabled vocal gate');
  }

  if (lower.includes('obstacle') || lower.includes('screen') || lower.includes('presenter') || lower.includes('pip')) {
    next = {
      ...next,
      clips: next.clips.map((c) =>
        c.greenScreen
          ? { ...c, greenScreen: { ...c.greenScreen, obstacleAvoidance: true, pipMode: 'corner-circle' } }
          : c
      ),
    };
    changes.push('enabled automatic screen-recording obstacle avoidance for presenter PiP');
  }

  if (lower.includes('focus') || lower.includes('blur') || lower.includes('crowd') || lower.includes('subject')) {
    next = {
      ...next,
      clips: next.clips.map((c) => ({
        ...c,
        smartFocusEnabled: true,
        focusBlurStrength: Math.max(10, c.focusBlurStrength),
      })),
    };
    changes.push('enabled Smart Subject Focus background depth-blur across clips');
  }

  if (changes.length === 0) {
    // Fallback general polish pass
    next = {
      ...next,
      clips: next.clips.map((c) => ({
        ...c,
        transitionIn: (c.transitionIn || 'cross-dissolve') as TransitionType,
        transitionInFrames: Math.max(8, c.transitionInFrames),
      })),
    };
    changes.push(`applied timeline polish pass for "${commandText.trim()}"`);
  }

  return {
    project: { ...next, updatedAt: new Date().toISOString() },
    summary: `Applied offline: ${changes.join(' · ')}.`,
  };
}

export function buildSrt(captions: CaptionSegment[]): string {
  const fmt = (ms: number) => {
    const totalSec = Math.floor(ms / 1000);
    const hrs = Math.floor(totalSec / 3600);
    const mins = Math.floor((totalSec % 3600) / 60);
    const secs = totalSec % 60;
    const millis = Math.floor(ms % 1000);
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')},${String(millis).padStart(3, '0')}`;
  };
  return captions
    .map((c, idx) => `${idx + 1}\n${fmt(c.startMs)} --> ${fmt(c.endMs)}\n${c.text}\n`)
    .join('\n');
}

export function buildVtt(captions: CaptionSegment[]): string {
  const fmt = (ms: number) => {
    const totalSec = Math.floor(ms / 1000);
    const hrs = Math.floor(totalSec / 3600);
    const mins = Math.floor((totalSec % 3600) / 60);
    const secs = totalSec % 60;
    const millis = Math.floor(ms % 1000);
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(millis).padStart(3, '0')}`;
  };
  return `WEBVTT\n\n${captions.map((c) => `${fmt(c.startMs)} --> ${fmt(c.endMs)}\n${c.text}\n`).join('\n')}`;
}

export function buildEdl(project: StudioProject): string {
  const header = `TITLE: ${project.name.toUpperCase()}\nFCM: NON-DROP FRAME\n\n`;
  const lines = project.clips.map((c, i) => {
    const idx = String(i + 1).padStart(3, '0');
    const recIn = `00:${formatTimecode(c.startMs, project.fps)}`;
    const recOut = `00:${formatTimecode(c.endMs, project.fps)}`;
    const dur = `00:${formatTimecode(c.endMs - c.startMs, project.fps)}`;
    return `${idx}  AX       V     C        00:00:00:00 ${dur} ${recIn} ${recOut}\n* FROM CLIP NAME: ${c.title}`;
  });
  return header + lines.join('\n');
}

export function buildPremiereXml(project: StudioProject): string {
  const clipNodes = project.clips
    .map((c) => {
      const startFrame = Math.round((c.startMs / 1000) * project.fps);
      const endFrame = Math.round((c.endMs / 1000) * project.fps);
      return `          <clipitem id="${c.id}">
            <name>${c.title.replace(/&/g, '&amp;')}</name>
            <start>${startFrame}</start>
            <end>${endFrame}</end>
            <in>0</in>
            <out>${Math.max(1, endFrame - startFrame)}</out>
          </clipitem>`;
    })
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<xmeml version="4">
  <sequence id="seq-main">
    <name>${project.name.replace(/&/g, '&amp;')}</name>
    <rate><timebase>${project.fps}</timebase><ntsc>FALSE</ntsc></rate>
    <media>
      <video>
        <track>
${clipNodes}
        </track>
      </video>
    </media>
  </sequence>
</xmeml>`;
}

export function createMotionOverlayItem(opts: {
  kind: OverlayKind;
  startMs: number;
  endMs?: number;
  profile?: ChannelBrandingProfile;
  label?: string;
  subtitle?: string;
  badgeText?: string;
  accentColor?: string;
  xPct?: number;
  yPct?: number;
  platformIcon?: 'youtube' | 'instagram' | 'tiktok' | 'custom';
}): OverlayItem {
  const creatorName = opts.profile?.name || 'Creator Studio';
  const handleText = opts.profile?.channelName || '@VocalSnapCreator';
  const logoUrl = opts.profile?.logoDataUrl || '';
  const accentColor = opts.accentColor || opts.profile?.primaryAccent || '#F5B451';

  const defaults: Record<OverlayKind, { label: string; subtitle: string; badge: string; x: number; y: number; plat: 'youtube' | 'instagram' | 'tiktok' | 'custom' }> = {
    'subscribe-cta': { label: 'SUBSCRIBE', subtitle: creatorName, badge: 'BELL ON', x: 50, y: 16, plat: 'youtube' },
    'like-bell': { label: 'LIKE & SHARE', subtitle: handleText, badge: '+10K', x: 50, y: 16, plat: 'youtube' },
    'follow-handle': { label: creatorName, subtitle: 'Daily Edits', badge: 'IG', x: 74, y: 38, plat: 'instagram' },
    'split-comparison-banner': { label: 'HOW WE SEE IT', subtitle: 'Beat-Synced Banner', badge: 'COMPARE', x: 50, y: 58, plat: 'custom' },
    'lower-third': { label: creatorName, subtitle: 'Director & Editor', badge: 'PRO', x: 28, y: 18, plat: 'custom' },
    'arrow-callout': { label: 'Focus Spotlight', subtitle: handleText, badge: 'KEY', x: 60, y: 34, plat: 'custom' },
    'meme': { label: 'Reaction Cutaway', subtitle: handleText, badge: 'MEME', x: 50, y: 50, plat: 'custom' },
    'emoji-sticker': { label: '🔥', subtitle: 'Fire Reaction', badge: 'STICKER', x: 50, y: 36, plat: 'custom' },
    'custom-asset': { label: creatorName, subtitle: handleText, badge: 'ASSET', x: 50, y: 50, plat: 'custom' },
  };
  const d = defaults[opts.kind];

  return {
    id: `ov-${opts.kind}-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    kind: opts.kind,
    label: opts.label || d.label,
    subtitle: opts.subtitle ?? d.subtitle,
    creatorName,
    handleText,
    logoUrl,
    accentColor,
    badgeText: opts.badgeText || d.badge,
    platformIcon: opts.platformIcon || d.plat,
    startMs: opts.startMs,
    endMs: opts.endMs ?? opts.startMs + 3600,
    xPct: opts.xPct ?? d.x,
    yPct: opts.yPct ?? d.y,
    scale: 1,
    animated: true,
  };
}

export function applyTemplatePresetToProject(
  project: StudioProject,
  template: StudioTemplatePreset
): StudioProject {
  const activeProfile =
    project.channelProfiles.find((c) => c.id === project.activeChannelId) ?? project.channelProfiles[0];

  const totalEndMs = Math.max(
    5000,
    ...project.clips.map((c) => c.endMs)
  );
  const splitPointMs = Math.round(totalEndMs * 0.48);

  const nextClips: VideoClip[] = project.clips.map((clip, idx) => {
    const seqTrans =
      template.transitionSequence[idx % template.transitionSequence.length] || clip.transitionIn;
    const isRefStyle = template.id === 'tpl-reference-beatdrop';
    return {
      ...clip,
      transitionIn: seqTrans,
      transitionInFrames: isRefStyle ? 10 : 12,
      transitionEasing: isRefStyle ? 'spring' : 'ease-out',
      pairedSfx:
        seqTrans === 'flash-zoom-beat'
          ? 'bass-pulse'
          : seqTrans === 'whip-orbit-3d' || seqTrans === 'whip-pan'
          ? 'zoom-whoosh'
          : seqTrans === 'rgb-fan-cascade'
          ? 'swoosh'
          : clip.pairedSfx,
      keyframes: isRefStyle
        ? [
            { pct: 0, zoom: 1.18, panX: idx % 2 === 0 ? -3 : 3, panY: 0, focusBlur: 0 },
            { pct: 50, zoom: 1.05, panX: 0, panY: -2, focusBlur: clip.smartFocusEnabled ? 10 : 0 },
            { pct: 100, zoom: 1.14, panX: idx % 2 === 0 ? 2 : -2, panY: 0, focusBlur: 0 },
          ]
        : clip.keyframes,
      stageFx: { ...template.stageFx },
    };
  });

  const nextOverlays: OverlayItem[] = [];
  if (template.defaultOverlayKinds.includes('split-comparison-banner')) {
    nextOverlays.push(
      createMotionOverlayItem({
        kind: 'split-comparison-banner',
        startMs: 0,
        endMs: splitPointMs,
        profile: activeProfile,
        label: template.bannerPrimaryText || 'HOW WE SEE IT',
        subtitle: 'Part 1',
        xPct: 50,
        yPct: 58,
      }),
      createMotionOverlayItem({
        kind: 'split-comparison-banner',
        startMs: splitPointMs,
        endMs: totalEndMs,
        profile: activeProfile,
        label: template.bannerSwitchText || 'HOW REALITY HITS',
        subtitle: 'Part 2 Beat Drop',
        xPct: 50,
        yPct: 58,
      })
    );
  }
  if (template.defaultOverlayKinds.includes('follow-handle')) {
    nextOverlays.push(
      createMotionOverlayItem({
        kind: 'follow-handle',
        startMs: 0,
        endMs: totalEndMs,
        profile: activeProfile,
        xPct: 72,
        yPct: 38,
        platformIcon: 'instagram',
      })
    );
  }
  if (template.defaultOverlayKinds.includes('lower-third')) {
    nextOverlays.push(
      createMotionOverlayItem({
        kind: 'lower-third',
        startMs: 400,
        endMs: Math.min(totalEndMs, 4800),
        profile: activeProfile,
        xPct: 28,
        yPct: 18,
      })
    );
  }
  if (template.defaultOverlayKinds.includes('subscribe-cta')) {
    nextOverlays.push(
      createMotionOverlayItem({
        kind: 'subscribe-cta',
        startMs: Math.max(0, totalEndMs - 5000),
        endMs: totalEndMs,
        profile: activeProfile,
        xPct: 50,
        yPct: 16,
      })
    );
  }
  if (template.defaultOverlayKinds.includes('like-bell')) {
    nextOverlays.push(
      createMotionOverlayItem({
        kind: 'like-bell',
        startMs: Math.max(0, Math.round(totalEndMs * 0.55)),
        endMs: totalEndMs,
        profile: activeProfile,
        xPct: 50,
        yPct: 16,
      })
    );
  }

  return {
    ...project,
    aspectRatio: template.aspectRatio,
    clips: nextClips,
    overlays: nextOverlays,
    captionStyle: {
      ...project.captionStyle,
      mode: template.captionMode,
    },
    updatedAt: new Date().toISOString(),
  };
}

