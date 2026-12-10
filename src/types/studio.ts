export type StudioView = 'media' | 'script' | 'timeline' | 'captions' | 'export';

export type AspectRatio = '16:9' | '9:16' | '1:1' | '4:5' | 'custom';

export type DesignerPresetId =
  | 'storyteller-16-9'
  | 'viral-9-16'
  | 'greenscreen-pip'
  | 'minimalist-express';

export type TransitionType =
  | 'flash-zoom-beat'
  | 'whip-orbit-3d'
  | 'rgb-fan-cascade'
  | 'swipe-up'
  | 'swipe-down'
  | 'cube-3d'
  | 'fade'
  | 'zoom-blur'
  | 'focus-pull'
  | 'whip-pan'
  | 'glitch'
  | 'luma-wipe'
  | 'cross-dissolve';

export type SfxType =
  | 'none'
  | 'soft-pop'
  | 'swoosh'
  | 'zoom-whoosh'
  | 'bass-pulse'
  | 'ui-click'
  | 'game-coin';

export type EasingCurve = 'ease-out' | 'ease-in-out' | 'linear' | 'spring';

export type KenBurnsPreset =
  | 'subtle-in'
  | 'subtle-out'
  | 'breathe'
  | 'energy-sync'
  | 'pan-left'
  | 'pan-right';

export type GapFillMode = 'gemma-ai' | 'extend-neighbor' | 'broll-pull' | 'composite';

export interface KeyframePoint {
  pct: 0 | 50 | 100;
  zoom: number; // 1.0 to 1.6
  panX: number; // -50 to 50
  panY: number; // -50 to 50
  focusBlur: number; // 0 to 24 px
}

export interface SubjectTrackTarget {
  id: string;
  label: string;
  xPct: number;
  yPct: number;
  radiusPct: number;
  mentionedInVo: boolean;
}

export type MediaCategory =
  | 'video'
  | 'broll'
  | 'image'
  | 'overlay'
  | 'sfx'
  | 'vo'
  | 'bgm'
  | 'meme';

export interface MediaAsset {
  id: string;
  name: string;
  category: MediaCategory;
  packId?: string;
  folderPath?: string;
  durationMs: number;
  width: number;
  height: number;
  url: string;
  proxyUrl?: string;
  tags: string[];
  mood: string;
  lighting: string;
  style: string;
  blurScore: number; // 0-100, < 35 flagged blurry
  isBlurry: boolean;
  isDuplicateOf?: string;
  quarantined: boolean;
  isGreenScreen: boolean;
  keyColor?: 'green' | 'blue';
  autoDescription: string;
  createdAt: string;
}

export interface CustomAssetPack {
  id: string;
  name: string;
  description: string;
  assetIds: string[];
  createdAt: string;
}

export interface CompositeLayer {
  id: string;
  assetId: string;
  label: string;
  role: 'background' | 'prop' | 'subject';
  xPct: number;
  yPct: number;
  scale: number;
  rotationDeg: number;
  featherPx: number;
  shadowDrop: number;
  flipX: boolean;
  opacity: number;
}

export type CompositePreset = 'subject-over-scenic' | 'split-action' | 'depth-stack';

export interface CompositeScene {
  id: string;
  name: string;
  preset: CompositePreset;
  layers: CompositeLayer[];
}

export interface GreenScreenConfig {
  enabled: boolean;
  keyColor: 'green' | 'blue' | 'custom';
  customHex: string;
  similarity: number;
  spillSuppression: number;
  edgeFeather: number;
  pipMode: 'fullscreen' | 'corner-circle' | 'corner-box';
  corner: 'bottom-left' | 'bottom-right' | 'top-left' | 'top-right';
  obstacleAvoidance: boolean;
  flipX: boolean;
  freeX?: number;
  freeY?: number;
  /** Simulated or detected obstacle side on screen recordings */
  detectedObstacleSide?: 'none' | 'left' | 'right';
}

export interface StageFxConfig {
  warmGlow: boolean;
  sparkleParticles: boolean;
  radialVignette: boolean;
  rgbSplitIntensity: number; // 0 to 10
}

export type CutoutIsolationEffect = 'none' | 'depth-blur' | 'bw-color-pop' | 'bw-depth-blur';

export interface SubjectCropBox {
  xPct: number; // 0..95
  yPct: number; // 0..95
  wPct: number; // 5..100
  hPct: number; // 5..100
}

export interface BehindSubjectTextConfig {
  enabled: boolean;
  text: string;
  startMs: number;
  endMs: number;
  fontFamily: string;
  color: string;
  fontSizePct: number; // 18..48 (% of stage height)
  xPct?: number; // 15..85 (default 50 centered)
  yPct: number; // 15..85
  opacity: number; // 0.3..1.0
  letterSpacingEm: number;
}

export interface CutoutBrushStroke {
  xPct: number; // relative to full frame 0..100
  yPct: number;
  radiusPct: number;
  mode: 'keep' | 'erase';
}

export interface SubjectCutoutConfig {
  enabled: boolean;
  cropBox: SubjectCropBox;
  isolationEffect: CutoutIsolationEffect;
  blurStrength: number; // 0..24 px
  bwContrast: number; // 100..150 %
  matteThreshold: number; // 12..85 color distance tolerance
  edgeFeatherPx: number; // 0..8
  brushStrokes?: CutoutBrushStroke[];
  cutoutDataUrl?: string; // Full-frame-registered transparent RGBA PNG cutout
  behindText: BehindSubjectTextConfig;
}

export interface VideoClip {
  id: string;
  indexNumber: number;
  assetId?: string;
  title: string;
  startMs: number;
  endMs: number;
  scriptLineId?: string;
  transitionIn: TransitionType;
  transitionInFrames: number;
  transitionEasing: EasingCurve;
  transitionOverlapFrames: number;
  pairedSfx: SfxType;
  sfxPresetId?: string;
  sfxPresetName?: string;
  sfxOffsetMs: number;
  sfxVolume: number;
  kenBurnsPreset: KenBurnsPreset;
  keyframes: [KeyframePoint, KeyframePoint, KeyframePoint];
  smartFocusEnabled: boolean;
  focusBlurStrength: number;
  focalSubjects: SubjectTrackTarget[];
  subjectCutout?: SubjectCutoutConfig;
  stageFx?: StageFxConfig;
  isGap?: boolean;
  gapFillMode?: GapFillMode;
  compositeScene?: CompositeScene;
  greenScreen?: GreenScreenConfig;
}

export type OverlayKind =
  | 'subscribe-cta'
  | 'like-bell'
  | 'follow-handle'
  | 'split-comparison-banner'
  | 'arrow-callout'
  | 'lower-third'
  | 'meme'
  | 'emoji-sticker'
  | 'custom-asset';

export interface OverlayItem {
  id: string;
  assetId?: string;
  kind: OverlayKind;
  label: string;
  subtitle?: string;
  creatorName?: string;
  handleText?: string;
  logoUrl?: string;
  accentColor?: string;
  bgColor?: string;
  badgeText?: string;
  platformIcon?: 'youtube' | 'instagram' | 'tiktok' | 'custom';
  startMs: number;
  endMs: number;
  xPct: number;
  yPct: number;
  scale: number;
  animated: boolean;
}

export interface StudioTemplatePreset {
  id: string;
  name: string;
  category: 'Reference Style' | 'YouTube' | 'Shorts / Reels' | 'Commentary' | 'Brand';
  description: string;
  aspectRatio: AspectRatio;
  transitionSequence: TransitionType[];
  captionMode: 'shorts-popup' | 'youtube-classic';
  stageFx: StageFxConfig;
  defaultOverlayKinds: OverlayKind[];
  bannerPrimaryText?: string;
  bannerSwitchText?: string;
}

export interface ScriptLine {
  id: string;
  order: number;
  text: string;
  startMs: number;
  endMs: number;
  linkedClipId?: string;
  isRecorded: boolean;
  silenceTrimmedMs: number;
  vocalEnergy: number; // 0.1 - 1.0
  tags: string[];
}

export interface CaptionWord {
  text: string;
  startMs: number;
  endMs: number;
}

export interface CaptionSegment {
  id: string;
  scriptLineId: string;
  text: string;
  startMs: number;
  endMs: number;
  words: CaptionWord[];
}

export interface CaptionStyleConfig {
  mode: 'shorts-popup' | 'youtube-classic';
  fontFamily: string;
  customFontName?: string;
  customFontDataUrl?: string;
  fontSizePx: number;
  textColor: string;
  highlightColor: string;
  outlineColor: string;
  shadowBlur: number;
  positionY: number; // % from top
  popScale: number; // 1.0 to 1.45
  showSafeZones: 'none' | 'tiktok' | 'reels' | 'shorts' | 'youtube';
}

export interface AudioTrackState {
  voVolume: number; // 0..1.5
  bgmVolume: number; // 0..1
  sfxVolume: number; // 0..1
  autoDuckThreshold: number; // 0..1
  autoDuckDepth: number; // 0..1
  monitorMode: 'all' | 'solo-vo' | 'mute-vo';
  noiseSuppression: boolean;
  backgroundVoiceGate: boolean;
  vocalClarityEq: boolean;
  unwantedVoiceCleanupMode: 'builtin' | 'gemma' | 'agent';
  sfxPack: 'core' | 'game-style' | 'creator';
  bgmTitle: string;
  sfxSilenceTrimmedCount: number;
}

export interface ChannelBrandingProfile {
  id: string;
  name: string;
  channelName: string;
  logoDataUrl: string;
  badgeCorner: 'bottom-right' | 'bottom-left';
  captionFont: string;
  primaryAccent: string;
  highlightAccent: string;
  defaultCtaKind: 'subscribe-cta' | 'like-bell';
  signatureSfx: SfxType;
}

export interface SpatialAnnotation {
  id: string;
  timestampMs: number;
  xPct: number;
  yPct: number;
  wPct: number;
  hPct: number;
  instruction: string;
  category: 'Framing' | 'Audio' | 'Visual' | 'Ready';
  appliedFixType?: string;
  accepted: boolean;
  createdAt: string;
}

export interface VisualFixCard {
  id: string;
  title: string;
  description: string;
  category: 'Cutout' | 'Audio' | 'Motion' | 'Mix' | 'Presenter' | 'Custom';
  iconKey: string;
  commandText: string;
  applied: boolean;
  lastRunSummary?: string;
}

export interface LocalAiBridgeConfig {
  gemmaTier: 'none' | 'lightweight-2b' | 'quality-4b';
  gemmaStatus: 'not-downloaded' | 'downloading' | 'paused' | 'ready';
  gemmaProgressPct: number;
  activeBridge:
    | 'builtin'
    | 'gemma'
    | 'ollama'
    | 'comfyui'
    | 'opencode'
    | 'claude-code'
    | 'antigravity'
    | 'custom';
  endpointUrl: string;
  bearerToken: string;
  detectedModels: string[];
  connectionStatus: 'idle' | 'testing' | 'connected' | 'unreachable';
  imageTaskEngine: string;
  textFixTaskEngine: string;
}

export interface SyncSessionState {
  pinCode: string;
  qrPayload: string;
  mode: 'host' | 'companion';
  conflictPolicy: 'ask' | 'keep-both' | 'replace-older';
  lastSyncAt?: string;
  pairedDeviceName?: string;
}

export interface ExportSettings {
  resolution: '720p' | '1080p' | '4k';
  fps: 30 | 60;
  format: 'webm' | 'mp4';
  bitrateMbps: number;
}

export interface ShortcutBinding {
  actionId: string;
  label: string;
  keys: string;
}

export interface WorkspaceConfig {
  activePreset: DesignerPresetId;
  mirrored: boolean;
  previewScale: number; // 0.7 to 1.35
  previewQuality: 'half' | 'full';
  panelOrder: ('script' | 'preview' | 'inspector')[];
  magneticSnap: boolean;
  timelineZoom: number; // 0.5 to 3.0
  activeTool: 'select' | 'razor';
}

export interface StudioProject {
  id: string;
  name: string;
  aspectRatio: AspectRatio;
  customWidth: number;
  customHeight: number;
  fps: 30 | 60;
  updatedAt: string;
  activeChannelId: string;
  channelProfiles: ChannelBrandingProfile[];
  assets: MediaAsset[];
  customAssetPacks: CustomAssetPack[];
  savedCompositeTemplates: CompositeScene[];
  scriptLines: ScriptLine[];
  clips: VideoClip[];
  overlays: OverlayItem[];
  captions: CaptionSegment[];
  captionStyle: CaptionStyleConfig;
  audio: AudioTrackState;
  reviewPins: SpatialAnnotation[];
  fixCards: VisualFixCard[];
  aiBridge: LocalAiBridgeConfig;
  sync: SyncSessionState;
  exportSettings: ExportSettings;
  shortcuts: ShortcutBinding[];
  workspace: WorkspaceConfig;
}

export type VaultMotionCategory =
  | 'Subscribe & CTAs'
  | 'Social & Handles'
  | 'Lower Thirds'
  | 'Banners & Chapters'
  | 'Arrows & Highlights'
  | 'Metrics & Progress'
  | 'Creator Alerts';

export interface VaultMotionGraphicPreset {
  id: string;
  title: string;
  category: VaultMotionCategory;
  kind: OverlayKind;
  defaultLabel: string;
  defaultSubtitle: string;
  defaultBadgeText: string;
  defaultAccentColor: string;
  defaultX: number;
  defaultY: number;
  defaultPlatform: 'youtube' | 'instagram' | 'tiktok' | 'custom';
  tags: string[];
}

export type VaultEmojiCategory =
  | 'Reactions'
  | 'Money & Growth'
  | 'Tech & Studio'
  | 'Alerts & VFX'
  | 'Hands & Symbols';

export interface VaultEmojiItem {
  id: string;
  glyph: string;
  name: string;
  category: VaultEmojiCategory;
  tags: string[];
}

export type VaultSfxCategory =
  | 'Whooshes & Sweeps'
  | 'Pops & Clicks'
  | 'Bass & Impacts'
  | 'Glitch & Tech'
  | 'Bells & Coins'
  | 'Risers & Transitions';

export interface VaultSfxPreset {
  id: string;
  name: string;
  category: VaultSfxCategory;
  baseCoreSfx: SfxType;
  wave: 'sine' | 'triangle' | 'square' | 'sawtooth' | 'noise';
  freqStart: number;
  freqEnd: number;
  durationMs: number;
  noiseMix: number; // 0..1
  filterHz: number;
  tags: string[];
}

export type VaultBgmGenre =
  | 'Lo-Fi Chill'
  | 'Cinematic Pulse'
  | 'Tech Explainer'
  | 'Shorts High-Energy'
  | 'Corporate Clean'
  | 'Dark Synthwave';

export interface VaultBgmPreset {
  id: string;
  title: string;
  genre: VaultBgmGenre;
  bpm: number;
  rootHz: number;
  intervals: number[]; // semitone offsets
  durationSec: number;
  mood: string;
  wave: 'sine' | 'triangle' | 'sawtooth';
}

export interface ExternalSourceSite {
  id: string;
  name: string;
  url: string;
  category: 'Motion Graphics & Textures' | '4K B-Roll & VFX' | 'SFX & Background Music';
  licenseNote: string;
  highlights: string;
  isPrimaryFree?: boolean;
}

export type StoryChapter = 'Morning' | 'Afternoon' | 'Evening';

export interface RawStorySegment {
  id: string;
  title: string;
  chapter: StoryChapter;
  rawDurationMs: number;
  speechDensity: number; // 0..1
  emotionalPeak: number; // 0..1
  sceneChangeScore: number; // 0..1
  silenceRatio: number; // 0..1
  transcript: string;
  assetUrl?: string;
  assetId?: string;
  tags: string[];
}

export interface StoryCondenseSummary {
  targetMinutes: number;
  targetDurationMs: number;
  totalRawDurationMs: number;
  deadAirRemovedMs: number;
  keptSegmentCount: number;
  totalSegmentCount: number;
  chapterCounts: Record<StoryChapter, number>;
  compressionRatio: number;
}


