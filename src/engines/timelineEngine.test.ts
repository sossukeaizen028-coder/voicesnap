import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyGapFillToClip,
  applyTemplatePresetToProject,
  buildEdl,
  buildPremiereXml,
  buildSrt,
  buildVtt,
  computeGreenScreenCorner,
  createMotionOverlayItem,
  findBestInsertionSlot,
  formatTimecode,
  getClipsAroundPlayhead,
  insertClipAfterSlot,
  interpolateKeyframes,
  rippleDeleteClip,
  runWholeVideoCommand,
  splitClipAtPlayhead,
  syncTimelineToScript,
  trimSilenceAndRipple,
} from './timelineEngine';
import { categorizeMasterFile } from './mediaTagger';
import { STUDIO_TEMPLATES } from '../data/presetsLibrary';
import type { GreenScreenConfig, StudioProject, VideoClip } from '../types/studio';

function makeTestProject(): StudioProject {
  const baseKeyframes: VideoClip['keyframes'] = [
    { pct: 0, zoom: 1.0, panX: -4, panY: 0, focusBlur: 0 },
    { pct: 50, zoom: 1.12, panX: 0, panY: -2, focusBlur: 6 },
    { pct: 100, zoom: 1.24, panX: 4, panY: 0, focusBlur: 0 },
  ];
  return {
    id: 'test-proj',
    name: 'Test Creator Cut',
    aspectRatio: '16:9',
    customWidth: 1920,
    customHeight: 1080,
    fps: 60,
    updatedAt: '2026-01-01T00:00:00.000Z',
    activeChannelId: 'ch-1',
    channelProfiles: [],
    assets: [
      {
        id: 'asset-city',
        name: 'tokyo_night_broll.mp4',
        category: 'broll',
        durationMs: 6000,
        width: 1920,
        height: 1080,
        url: '',
        tags: ['tokyo', 'night', 'city', 'street'],
        mood: 'Moody',
        lighting: 'Low-Key',
        style: 'Editorial',
        blurScore: 88,
        isBlurry: false,
        quarantined: false,
        isGreenScreen: false,
        autoDescription: 'Night street broll',
        createdAt: '2026-01-01T00:00:00.000Z',
      },
      {
        id: 'asset-cliff',
        name: 'mountain_cliff.jpg',
        category: 'image',
        durationMs: 0,
        width: 1920,
        height: 1080,
        url: '',
        tags: ['mountain', 'cliff', 'landscape'],
        mood: 'Focused',
        lighting: 'Balanced',
        style: 'Editorial',
        blurScore: 92,
        isBlurry: false,
        quarantined: false,
        isGreenScreen: false,
        autoDescription: 'Scenic mountain cliff',
        createdAt: '2026-01-01T00:00:00.000Z',
      },
    ],
    customAssetPacks: [],
    savedCompositeTemplates: [],
    scriptLines: [
      {
        id: 'line-1',
        order: 1,
        text: 'Welcome back to Tokyo street cinematography.',
        startMs: 0,
        endMs: 2200,
        linkedClipId: 'clip-1',
        isRecorded: true,
        silenceTrimmedMs: 0,
        vocalEnergy: 0.85,
        tags: ['tokyo', 'street'],
      },
      {
        id: 'line-2',
        order: 2,
        text: 'Notice how dynamic voiceover timing stretches this clip.',
        startMs: 2200,
        endMs: 9200,
        linkedClipId: 'clip-2',
        isRecorded: true,
        silenceTrimmedMs: 0,
        vocalEnergy: 0.72,
        tags: ['dynamic', 'voiceover'],
      },
      {
        id: 'line-3',
        order: 3,
        text: 'Here is a missing visual gap awaiting smart fill.',
        startMs: 9200,
        endMs: 14200,
        linkedClipId: 'clip-3',
        isRecorded: true,
        silenceTrimmedMs: 0,
        vocalEnergy: 0.65,
        tags: ['missing', 'gap'],
      },
    ],
    clips: [
      {
        id: 'clip-1',
        indexNumber: 1,
        assetId: 'asset-city',
        title: 'Clip 1 Intro',
        startMs: 0,
        endMs: 5000,
        scriptLineId: 'line-1',
        transitionIn: 'fade',
        transitionInFrames: 12,
        transitionEasing: 'ease-out',
        transitionOverlapFrames: 6,
        pairedSfx: 'soft-pop',
        sfxOffsetMs: 0,
        sfxVolume: 0.6,
        kenBurnsPreset: 'subtle-in',
        keyframes: baseKeyframes,
        smartFocusEnabled: true,
        focusBlurStrength: 8,
        focalSubjects: [],
      },
      {
        id: 'clip-2',
        indexNumber: 2,
        assetId: 'asset-cliff',
        title: 'Clip 2 Mid',
        startMs: 5000,
        endMs: 10000,
        scriptLineId: 'line-2',
        transitionIn: 'swipe-up',
        transitionInFrames: 10,
        transitionEasing: 'spring',
        transitionOverlapFrames: 4,
        pairedSfx: 'swoosh',
        sfxOffsetMs: 0,
        sfxVolume: 0.6,
        kenBurnsPreset: 'energy-sync',
        keyframes: baseKeyframes,
        smartFocusEnabled: false,
        focusBlurStrength: 0,
        focalSubjects: [],
      },
      {
        id: 'clip-3',
        indexNumber: 3,
        title: 'Missing Visual Gap',
        startMs: 10000,
        endMs: 15000,
        scriptLineId: 'line-3',
        transitionIn: 'cube-3d',
        transitionInFrames: 14,
        transitionEasing: 'ease-in-out',
        transitionOverlapFrames: 6,
        pairedSfx: 'zoom-whoosh',
        sfxOffsetMs: 0,
        sfxVolume: 0.6,
        kenBurnsPreset: 'breathe',
        keyframes: baseKeyframes,
        smartFocusEnabled: true,
        focusBlurStrength: 10,
        focalSubjects: [],
        isGap: true,
      },
    ],
    overlays: [
      {
        id: 'ov-1',
        kind: 'subscribe-cta',
        label: 'Subscribe CTA',
        startMs: 3000,
        endMs: 6000,
        xPct: 80,
        yPct: 85,
        scale: 1,
        animated: true,
      },
    ],
    captions: [],
    captionStyle: {
      mode: 'shorts-popup',
      fontFamily: 'Plus Jakarta Sans',
      fontSizePx: 28,
      textColor: '#EDF4F6',
      highlightColor: '#F5B451',
      outlineColor: '#0A0B0D',
      shadowBlur: 8,
      positionY: 78,
      popScale: 1.2,
      showSafeZones: 'none',
    },
    audio: {
      voVolume: 1,
      bgmVolume: 0.3,
      sfxVolume: 0.55,
      autoDuckThreshold: 0.25,
      autoDuckDepth: 0.7,
      monitorMode: 'all',
      noiseSuppression: true,
      backgroundVoiceGate: true,
      vocalClarityEq: true,
      unwantedVoiceCleanupMode: 'builtin',
      sfxPack: 'core',
      bgmTitle: 'Obsidian Pulse',
      sfxSilenceTrimmedCount: 0,
    },
    reviewPins: [],
    fixCards: [],
    aiBridge: {
      gemmaTier: 'none',
      gemmaStatus: 'not-downloaded',
      gemmaProgressPct: 0,
      activeBridge: 'builtin',
      endpointUrl: 'http://localhost:11434',
      bearerToken: '',
      detectedModels: [],
      connectionStatus: 'idle',
      imageTaskEngine: 'builtin',
      textFixTaskEngine: 'builtin',
    },
    sync: {
      pinCode: '4821',
      qrPayload: 'framepulse://pair',
      mode: 'host',
      conflictPolicy: 'ask',
    },
    exportSettings: {
      resolution: '1080p',
      fps: 60,
      format: 'webm',
      bitrateMbps: 12,
    },
    shortcuts: [],
    workspace: {
      activePreset: 'storyteller-16-9',
      mirrored: false,
      previewScale: 1,
      previewQuality: 'half',
      panelOrder: ['script', 'preview', 'inspector'],
      magneticSnap: true,
      timelineZoom: 1,
      activeTool: 'select',
    },
  };
}

test('syncTimelineToScript enforces dynamic voiceover-driven clip durations (2.2s and 7.0s)', () => {
  const synced = syncTimelineToScript(makeTestProject());
  assert.equal(synced.clips[0].endMs - synced.clips[0].startMs, 2200);
  assert.equal(synced.clips[1].startMs, 2200);
  assert.equal(synced.clips[1].endMs, 9200);
  assert.equal(synced.captions.length, 3);
  assert.ok(synced.captions[0].words.length >= 5);
});

test('trimSilenceAndRipple cuts dead air and ripples clips and overlays without desync', () => {
  const synced = syncTimelineToScript(makeTestProject());
  const { project: trimmed, trimmedTotalMs } = trimSilenceAndRipple(synced, 0.15);
  assert.ok(trimmedTotalMs > 500);
  assert.equal(trimmed.clips[0].startMs, 0);
  assert.equal(trimmed.clips[0].endMs, trimmed.clips[1].startMs);
  assert.equal(trimmed.clips[1].endMs, trimmed.clips[2].startMs);
  assert.equal(trimmed.audio.sfxSilenceTrimmedCount, 1);
});

test('interpolateKeyframes scales 0-100% smoothly for any clip duration', () => {
  const kf: VideoClip['keyframes'] = [
    { pct: 0, zoom: 1.0, panX: -10, panY: 0, focusBlur: 0 },
    { pct: 50, zoom: 1.2, panX: 0, panY: 10, focusBlur: 12 },
    { pct: 100, zoom: 1.4, panX: 10, panY: 0, focusBlur: 4 },
  ];
  const atStart = interpolateKeyframes(kf, 0);
  const atMid = interpolateKeyframes(kf, 0.5);
  const atEnd = interpolateKeyframes(kf, 1);
  assert.equal(atStart.zoom, 1.0);
  assert.equal(atMid.zoom, 1.2);
  assert.equal(atMid.focusBlur, 12);
  assert.equal(atEnd.zoom, 1.4);
  assert.equal(atEnd.panX, 10);
});

test('getClipsAroundPlayhead returns active clip and neighbors when paused', () => {
  const synced = syncTimelineToScript(makeTestProject());
  const around = getClipsAroundPlayhead(synced.clips, 3500);
  assert.deepEqual(
    around.map((c) => c.indexNumber),
    [1, 2, 3]
  );
});

test('findBestInsertionSlot and insertClipAfterSlot place clip at matching voiceover context', () => {
  const synced = syncTimelineToScript(makeTestProject());
  const slot = findBestInsertionSlot(synced.clips, synced.scriptLines, synced.assets[0]);
  assert.equal(slot.afterClipIndex, 1);
  assert.ok(slot.confidencePct >= 70);

  const inserted = insertClipAfterSlot(synced.clips, slot.afterClipIndex, {
    id: 'clip-new',
    title: 'Inserted Tokyo Clip',
    transitionIn: 'whip-pan',
    transitionInFrames: 8,
    transitionEasing: 'ease-out',
    transitionOverlapFrames: 4,
    pairedSfx: 'swoosh',
    sfxOffsetMs: 0,
    sfxVolume: 0.5,
    kenBurnsPreset: 'breathe',
    keyframes: synced.clips[0].keyframes,
    smartFocusEnabled: false,
    focusBlurStrength: 0,
    focalSubjects: [],
  });
  assert.equal(inserted.length, 4);
  assert.equal(inserted[1].id, 'clip-new');
  assert.equal(inserted[2].indexNumber, 3);
});

test('splitClipAtPlayhead and rippleDeleteClip maintain sequential indices and gapless ripple', () => {
  const synced = syncTimelineToScript(makeTestProject());
  const split = splitClipAtPlayhead(synced.clips, 5000);
  assert.equal(split.length, 4);
  assert.equal(split[1].endMs, 5000);
  assert.equal(split[2].startMs, 5000);

  const deleted = rippleDeleteClip(split, split[1].id);
  assert.equal(deleted.length, 3);
  assert.equal(deleted[1].startMs, 2200);
});

test('computeGreenScreenCorner shifts presenter cleanly away from occupied screen side', () => {
  const baseGs: GreenScreenConfig = {
    enabled: true,
    keyColor: 'green',
    customHex: '#00FF00',
    similarity: 42,
    spillSuppression: 55,
    edgeFeather: 8,
    pipMode: 'corner-circle',
    corner: 'bottom-left',
    obstacleAvoidance: true,
    flipX: false,
    detectedObstacleSide: 'left',
  };
  const shiftedRight = computeGreenScreenCorner(baseGs);
  assert.equal(shiftedRight.corner, 'bottom-right');
  assert.ok(shiftedRight.xPct > 50);

  const shiftedLeft = computeGreenScreenCorner({ ...baseGs, detectedObstacleSide: 'right' });
  assert.equal(shiftedLeft.corner, 'bottom-left');
  assert.ok(shiftedLeft.xPct < 50);
});

test('applyGapFillToClip falls back to offline Multi-Image Composite when Gemma is not downloaded', () => {
  const synced = syncTimelineToScript(makeTestProject());
  const { project: filled, summary } = applyGapFillToClip(synced, 'clip-3', 'gemma-ai');
  assert.equal(filled.clips[2].isGap, false);
  assert.equal(filled.clips[2].gapFillMode, 'composite');
  assert.ok(filled.clips[2].compositeScene?.layers.length === 3);
  assert.match(summary, /Composite/i);
});

test('runWholeVideoCommand parses natural problem fix commands deterministically', () => {
  const synced = syncTimelineToScript(makeTestProject());
  const { project: fixed, summary } = runWholeVideoCommand(
    synced,
    'Blend cutout edges, trim audio gaps, and balance VO with music ducking'
  );
  assert.ok(fixed.audio.bgmVolume <= 0.25);
  assert.ok(fixed.audio.sfxSilenceTrimmedCount >= 1);
  assert.match(summary, /feathered/i);
});

test('categorizeMasterFile sorts master folder files and quarantines blurry or duplicate assets', () => {
  const sfx = categorizeMasterFile({
    fileName: 'Transition_Soft_Pop.wav',
    folderPath: 'MasterPack/SFX',
    mimeType: 'audio/wav',
    sizeBytes: 4096,
  });
  assert.equal(sfx.category, 'sfx');

  const blurry = categorizeMasterFile({
    fileName: 'shaky_blur_shot.jpg',
    folderPath: 'MasterPack/Images',
    mimeType: 'image/jpeg',
    sizeBytes: 120000,
    blurScore: 20,
  });
  assert.equal(blurry.isBlurry, true);
  assert.equal(blurry.quarantined, true);

  const dup = categorizeMasterFile({
    fileName: 'Transition_Soft_Pop.wav',
    folderPath: 'MasterPack/SFX',
    mimeType: 'audio/wav',
    sizeBytes: 4096,
    existingAssets: [sfx],
  });
  assert.ok(dup.isDuplicateOf);
  assert.equal(dup.quarantined, true);
});

test('export formatters generate valid timecode, SRT, VTT, EDL, and Premiere XML', () => {
  const synced = syncTimelineToScript(makeTestProject());
  assert.equal(formatTimecode(65500, 60), '01:05:30');
  assert.match(buildSrt(synced.captions), /00:00:00,000 --> 00:00:02,200/);
  assert.match(buildVtt(synced.captions), /^WEBVTT/);
  assert.match(buildEdl(synced), /TITLE: TEST CREATOR CUT/);
  assert.match(buildPremiereXml(synced), /<xmeml version="4">/);
});

test('applyTemplatePresetToProject clones reference-video transitions, stage FX, and split-comparison banners', () => {
  const synced = syncTimelineToScript(makeTestProject());
  const refTemplate = STUDIO_TEMPLATES[0];
  const applied = applyTemplatePresetToProject(synced, refTemplate);

  assert.equal(applied.aspectRatio, '9:16');
  assert.equal(applied.clips[0].transitionIn, 'flash-zoom-beat');
  assert.equal(applied.clips[2].transitionIn, 'whip-orbit-3d');
  assert.equal(applied.clips[0].stageFx?.warmGlow, true);
  assert.equal(applied.clips[0].stageFx?.sparkleParticles, true);
  assert.ok(applied.overlays.some((o) => o.kind === 'split-comparison-banner'));
  assert.ok(applied.overlays.some((o) => o.kind === 'follow-handle'));
});

test('createMotionOverlayItem populates personal logo, creator name, handle, and custom accent color', () => {
  const profile = {
    id: 'ch-test',
    name: 'VocalSnap Studio',
    channelName: '@VocalSnapOfficial',
    logoDataUrl: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg"/>',
    badgeCorner: 'bottom-right' as const,
    captionFont: 'Plus Jakarta Sans',
    primaryAccent: '#F5B451',
    highlightAccent: '#7FE3F0',
    defaultCtaKind: 'subscribe-cta' as const,
    signatureSfx: 'soft-pop' as const,
  };
  const overlay = createMotionOverlayItem({
    kind: 'subscribe-cta',
    startMs: 1200,
    profile,
    label: 'SUBSCRIBE NOW',
    accentColor: '#7FE3F0',
  });

  assert.equal(overlay.kind, 'subscribe-cta');
  assert.equal(overlay.creatorName, profile.name);
  assert.equal(overlay.handleText, profile.channelName);
  assert.equal(overlay.logoUrl, profile.logoDataUrl);
  assert.equal(overlay.accentColor, '#7FE3F0');
  assert.equal(overlay.startMs, 1200);
});

