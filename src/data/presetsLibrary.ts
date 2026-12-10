import type {
  MediaAsset,
  OverlayKind,
  StudioTemplatePreset,
  TransitionType,
} from '../types/studio';

export interface TransitionPresetMeta {
  value: TransitionType;
  label: string;
  tag: 'Reference FX' | 'Motion' | 'Optical';
  defaultFrames: number;
  description: string;
}

export const ALL_TRANSITIONS: TransitionPresetMeta[] = [
  {
    value: 'flash-zoom-beat',
    label: 'Flash-Zoom Beat Cut',
    tag: 'Reference FX',
    defaultFrames: 10,
    description: 'White-gold exposure bloom + rapid zoom slam synced to beat cuts (00:00–00:06).',
  },
  {
    value: 'whip-orbit-3d',
    label: '3D Whip-Orbit Snap',
    tag: 'Reference FX',
    defaultFrames: 12,
    description: 'Perspective Y/Z tilt whip with directional blur (00:08–00:09 ATM orbit).',
  },
  {
    value: 'rgb-fan-cascade',
    label: 'RGB Chromatic Fan Slam',
    tag: 'Reference FX',
    defaultFrames: 12,
    description: 'Chromatic RGB edge split with kinetic bounce slam (00:11–00:12 banknotes fan).',
  },
  {
    value: 'swipe-up',
    label: 'Swipe Up',
    tag: 'Motion',
    defaultFrames: 10,
    description: 'Upward vertical slide push with smooth ease-out.',
  },
  {
    value: 'swipe-down',
    label: 'Swipe Down',
    tag: 'Motion',
    defaultFrames: 10,
    description: 'Downward vertical slide reveal.',
  },
  {
    value: 'cube-3d',
    label: '3D Cube / Flip',
    tag: 'Motion',
    defaultFrames: 14,
    description: 'Perspective 3D face rotation between scenes.',
  },
  {
    value: 'zoom-blur',
    label: 'Zoom-Blur',
    tag: 'Optical',
    defaultFrames: 12,
    description: 'Optical punch-in with radial speed blur.',
  },
  {
    value: 'focus-pull',
    label: 'Focus-Pull',
    tag: 'Optical',
    defaultFrames: 14,
    description: 'Cinema rack-focus blur reveal.',
  },
  {
    value: 'whip-pan',
    label: 'Whip Pan',
    tag: 'Motion',
    defaultFrames: 8,
    description: 'High-speed horizontal swish transition.',
  },
  {
    value: 'glitch',
    label: 'Glitch',
    tag: 'Optical',
    defaultFrames: 8,
    description: 'Digital jitter pulse cut.',
  },
  {
    value: 'luma-wipe',
    label: 'Luma Wipe',
    tag: 'Optical',
    defaultFrames: 14,
    description: 'Luminance-graded soft sweep.',
  },
  {
    value: 'cross-dissolve',
    label: 'Cross Dissolve',
    tag: 'Optical',
    defaultFrames: 16,
    description: 'Smooth optical dissolve blend.',
  },
  {
    value: 'fade',
    label: 'Fade-In / Out',
    tag: 'Optical',
    defaultFrames: 16,
    description: 'Clean fade through obsidian black.',
  },
];

export interface MotionLayoutPreset {
  kind: OverlayKind;
  title: string;
  subtitle: string;
  defaultLabel: string;
  defaultSubtitle: string;
  defaultBadgeText: string;
  defaultAccentColor: string;
  defaultX: number;
  defaultY: number;
  defaultPlatform: 'youtube' | 'instagram' | 'tiktok' | 'custom';
}

export const PREDEFINED_MOTION_LAYOUTS: MotionLayoutPreset[] = [
  {
    kind: 'subscribe-cta',
    title: 'Subscribe + Bell Pulse',
    subtitle: 'Customizable logo, channel name, @handle & button color',
    defaultLabel: 'SUBSCRIBE',
    defaultSubtitle: 'Turn on notifications',
    defaultBadgeText: 'BELL ON',
    defaultAccentColor: '#FF4D57',
    defaultX: 50,
    defaultY: 16,
    defaultPlatform: 'youtube',
  },
  {
    kind: 'like-bell',
    title: 'Like + Share + Bell Burst',
    subtitle: 'Interactive engagement pill with custom handle & accent',
    defaultLabel: 'LIKE & SHARE',
    defaultSubtitle: 'Drop a like if this helped',
    defaultBadgeText: '+10K',
    defaultAccentColor: '#F5B451',
    defaultX: 50,
    defaultY: 16,
    defaultPlatform: 'youtube',
  },
  {
    kind: 'follow-handle',
    title: 'Social @Handle Watermark',
    subtitle: 'Floating IG / TikTok / YT handle badge (like Reference Video)',
    defaultLabel: 'Follow Creator',
    defaultSubtitle: 'Daily Edits',
    defaultBadgeText: 'IG',
    defaultAccentColor: '#7FE3F0',
    defaultX: 74,
    defaultY: 38,
    defaultPlatform: 'instagram',
  },
  {
    kind: 'split-comparison-banner',
    title: 'Split Comparison Banner',
    subtitle: 'Frosted horizontal bar ("HOW WE SEE ..." / "HOW ... SEES ...")',
    defaultLabel: 'HOW WE SEE AUDREY',
    defaultSubtitle: 'Beat-Synced Reference Banner',
    defaultBadgeText: 'COMPARE',
    defaultAccentColor: '#EDF4F6',
    defaultX: 50,
    defaultY: 58,
    defaultPlatform: 'custom',
  },
  {
    kind: 'lower-third',
    title: 'Creator Lower-Third Card',
    subtitle: 'Personal logo avatar + creator name + title bar',
    defaultLabel: 'Creator Name',
    defaultSubtitle: 'Director & Editor',
    defaultBadgeText: 'PRO',
    defaultAccentColor: '#F5B451',
    defaultX: 28,
    defaultY: 18,
    defaultPlatform: 'custom',
  },
  {
    kind: 'arrow-callout',
    title: 'Kinetic Pointer Callout',
    subtitle: 'Spotlight tag with custom label & accent color',
    defaultLabel: 'Look Right Here',
    defaultSubtitle: 'Key Detail',
    defaultBadgeText: 'NEW',
    defaultAccentColor: '#F5B451',
    defaultX: 62,
    defaultY: 36,
    defaultPlatform: 'custom',
  },
];

export const STUDIO_TEMPLATES: StudioTemplatePreset[] = [
  {
    id: 'tpl-reference-beatdrop',
    name: 'Audrey / ATM Beat-Drop (Reference Style)',
    category: 'Reference Style',
    description:
      'Clones your reference video: Flash-Zoom Beat Cuts, 3D Whip-Orbit, RGB Fan Slam, frosted comparison banner, warm gold glow & floating @handle.',
    aspectRatio: '9:16',
    transitionSequence: [
      'flash-zoom-beat',
      'flash-zoom-beat',
      'whip-orbit-3d',
      'rgb-fan-cascade',
      'flash-zoom-beat',
    ],
    captionMode: 'shorts-popup',
    stageFx: {
      warmGlow: true,
      sparkleParticles: true,
      radialVignette: true,
      rgbSplitIntensity: 3,
    },
    defaultOverlayKinds: ['split-comparison-banner', 'follow-handle'],
    bannerPrimaryText: 'HOW WE SEE IT',
    bannerSwitchText: 'HOW REALITY HITS',
  },
  {
    id: 'tpl-yt-explainer',
    name: 'YouTube Explainer Pro',
    category: 'YouTube',
    description:
      '16:9 dynamic Ken Burns motion, Focus-Pull & Zoom-Blur cuts, Creator Lower-Third + Subscribe Bell CTA.',
    aspectRatio: '16:9',
    transitionSequence: ['zoom-blur', 'focus-pull', 'cube-3d', 'luma-wipe', 'cross-dissolve'],
    captionMode: 'youtube-classic',
    stageFx: {
      warmGlow: false,
      sparkleParticles: false,
      radialVignette: false,
      rgbSplitIntensity: 0,
    },
    defaultOverlayKinds: ['lower-third', 'subscribe-cta'],
  },
  {
    id: 'tpl-shorts-hook',
    name: '9:16 Kinetic Shorts Hook',
    category: 'Shorts / Reels',
    description:
      'High-retention vertical Shorts pacing with Swipe-Up, Whip-Pan, Shorts word pop-up captions, and Like + Bell burst.',
    aspectRatio: '9:16',
    transitionSequence: ['swipe-up', 'whip-pan', 'flash-zoom-beat', 'zoom-blur', 'swipe-down'],
    captionMode: 'shorts-popup',
    stageFx: {
      warmGlow: true,
      sparkleParticles: false,
      radialVignette: true,
      rgbSplitIntensity: 1,
    },
    defaultOverlayKinds: ['like-bell', 'follow-handle'],
  },
  {
    id: 'tpl-reaction-meme',
    name: 'Meme & Reaction Twist Cut',
    category: 'Commentary',
    description:
      'Fast punchline pacing with Glitch, RGB Fan Slam, comparison banner, and reaction cutaway timing.',
    aspectRatio: '16:9',
    transitionSequence: ['glitch', 'rgb-fan-cascade', 'whip-orbit-3d', 'flash-zoom-beat', 'fade'],
    captionMode: 'shorts-popup',
    stageFx: {
      warmGlow: false,
      sparkleParticles: true,
      radialVignette: false,
      rgbSplitIntensity: 4,
    },
    defaultOverlayKinds: ['split-comparison-banner', 'subscribe-cta'],
    bannerPrimaryText: 'EXPECTATION',
    bannerSwitchText: 'ACTUAL RESULT',
  },
  {
    id: 'tpl-brand-showcase',
    name: 'Clean Brand & Logo Reel',
    category: 'Brand',
    description:
      'Square 1:1 editorial pacing with gentle Cross-Dissolves, Focus-Pull, and persistent Creator Lower-Third.',
    aspectRatio: '1:1',
    transitionSequence: ['fade', 'cross-dissolve', 'focus-pull', 'luma-wipe', 'cross-dissolve'],
    captionMode: 'youtube-classic',
    stageFx: {
      warmGlow: true,
      sparkleParticles: false,
      radialVignette: false,
      rgbSplitIntensity: 0,
    },
    defaultOverlayKinds: ['lower-third', 'follow-handle'],
  },
];

function makeMemeSvg(title: string, subtitle: string, bg: string, accent: string, badge: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360">
    <defs>
      <radialGradient id="g" cx="50%" cy="45%" r="65%">
        <stop offset="0%" stop-color="${accent}" stop-opacity="0.28"/>
        <stop offset="100%" stop-color="${bg}" stop-opacity="1"/>
      </radialGradient>
    </defs>
    <rect width="640" height="360" fill="${bg}"/>
    <rect width="640" height="360" fill="url(#g)"/>
    <rect x="24" y="24" width="592" height="312" rx="18" fill="none" stroke="${accent}" stroke-width="4" stroke-dasharray="10 8"/>
    <rect x="44" y="42" width="140" height="32" rx="8" fill="${accent}"/>
    <text x="114" y="63" text-anchor="middle" font-family="sans-serif" font-size="16" font-weight="800" fill="#0A0B0D">${badge}</text>
    <text x="320" y="176" text-anchor="middle" font-family="sans-serif" font-size="42" font-weight="900" fill="#EDF4F6">${title}</text>
    <text x="320" y="228" text-anchor="middle" font-family="sans-serif" font-size="22" font-weight="700" fill="${accent}">${subtitle}</text>
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export const PREDEFINED_MEMES: MediaAsset[] = [
  {
    id: 'asset-meme-atm',
    name: 'ATM "$0.00" Twist Cutaway',
    category: 'meme',
    folderPath: 'Bundled/Memes',
    durationMs: 2200,
    width: 1280,
    height: 720,
    url: makeMemeSvg('ATM: $0.00', 'HOW KLEIN SEES IT', '#0B1324', '#7FE3F0', 'TWIST'),
    tags: ['meme', 'atm', 'money', 'comparison', 'twist', 'reference'],
    mood: 'Comedic',
    lighting: 'Screen Glow',
    style: 'Reference Meme',
    blurScore: 95,
    isBlurry: false,
    quarantined: false,
    isGreenScreen: false,
    autoDescription: 'ATM balance $0.00 punchline cutaway inspired by the reference video',
    createdAt: '2026-12-06T00:00:00.000Z',
  },
  {
    id: 'asset-meme-mindblown',
    name: 'Mind-Blown Neon Burst',
    category: 'meme',
    folderPath: 'Bundled/Memes',
    durationMs: 1800,
    width: 1280,
    height: 720,
    url: makeMemeSvg('MIND BLOWN', 'INSTANT REVEAL', '#160B1D', '#F5B451', 'REACTION'),
    tags: ['meme', 'reaction', 'mindblown', 'cutaway', 'surprise'],
    mood: 'Playful',
    lighting: 'Neon Burst',
    style: 'Reaction Meme',
    blurScore: 94,
    isBlurry: false,
    quarantined: false,
    isGreenScreen: false,
    autoDescription: 'Predefined reaction meme cutaway for punchline emphasis',
    createdAt: '2026-12-06T00:00:00.000Z',
  },
  {
    id: 'asset-meme-stonks',
    name: 'Stonks Surge Arrow',
    category: 'meme',
    folderPath: 'Bundled/Memes',
    durationMs: 2000,
    width: 1280,
    height: 720,
    url: makeMemeSvg('STONKS +400%', 'GROWTH SPIKE', '#091815', '#34D399', 'VIRAL'),
    tags: ['meme', 'growth', 'money', 'chart', 'arrow'],
    mood: 'Upbeat',
    lighting: 'Studio',
    style: 'Reaction Meme',
    blurScore: 94,
    isBlurry: false,
    quarantined: false,
    isGreenScreen: false,
    autoDescription: 'Upward chart meme card for metrics and cashflow beats',
    createdAt: '2026-12-06T00:00:00.000Z',
  },
  {
    id: 'asset-meme-plottwist',
    name: 'Plot Twist Glitch Alert',
    category: 'meme',
    folderPath: 'Bundled/Memes',
    durationMs: 1800,
    width: 1280,
    height: 720,
    url: makeMemeSvg('PLOT TWIST', 'WAIT FOR IT...', '#1F0B10', '#FF4D57', 'ALERT'),
    tags: ['meme', 'twist', 'glitch', 'drama', 'switch'],
    mood: 'Dramatic',
    lighting: 'High Contrast',
    style: 'Reaction Meme',
    blurScore: 93,
    isBlurry: false,
    quarantined: false,
    isGreenScreen: false,
    autoDescription: 'Sudden plot-twist cutaway card with RGB alert styling',
    createdAt: '2026-12-06T00:00:00.000Z',
  },
  {
    id: 'asset-meme-approved',
    name: '100% Approved Stamp Slam',
    category: 'meme',
    folderPath: 'Bundled/Memes',
    durationMs: 1600,
    width: 1280,
    height: 720,
    url: makeMemeSvg('APPROVED 100%', 'CERTIFIED CLEAN', '#0E151B', '#F5B451', 'STAMP'),
    tags: ['meme', 'approved', 'stamp', 'success', 'win'],
    mood: 'Confident',
    lighting: 'Crisp',
    style: 'Reaction Meme',
    blurScore: 96,
    isBlurry: false,
    quarantined: false,
    isGreenScreen: false,
    autoDescription: 'Stamp-slam cutaway confirming winning workflows or results',
    createdAt: '2026-12-06T00:00:00.000Z',
  },
  {
    id: 'asset-meme-waitwhat',
    name: 'Wait What?! Record Scratch',
    category: 'meme',
    folderPath: 'Bundled/Memes',
    durationMs: 1700,
    width: 1280,
    height: 720,
    url: makeMemeSvg('WAIT WHAT?!', 'RECORD SCRATCH', '#12131A', '#7FE3F0', 'HOLD ON'),
    tags: ['meme', 'confused', 'pause', 'comedy', 'cutaway'],
    mood: 'Comedic',
    lighting: 'Studio',
    style: 'Reaction Meme',
    blurScore: 93,
    isBlurry: false,
    quarantined: false,
    isGreenScreen: false,
    autoDescription: 'Pause-and-react comedy beat cutaway',
    createdAt: '2026-12-06T00:00:00.000Z',
  },
];
