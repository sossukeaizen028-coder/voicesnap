import type {
  ExternalSourceSite,
  SfxType,
  VaultBgmGenre,
  VaultBgmPreset,
  VaultEmojiCategory,
  VaultEmojiItem,
  VaultMotionCategory,
  VaultMotionGraphicPreset,
  VaultSfxCategory,
  VaultSfxPreset,
} from '../types/studio';

const MOTION_SEEDS: Array<{
  category: VaultMotionCategory;
  kind: VaultMotionGraphicPreset['kind'];
  platform: VaultMotionGraphicPreset['defaultPlatform'];
  x: number;
  y: number;
  variants: Array<[string, string, string, string, string]>; // [title, label, subtitle, badge, accent]
}> = [
  {
    category: 'Subscribe & CTAs',
    kind: 'subscribe-cta',
    platform: 'youtube',
    x: 50,
    y: 16,
    variants: [
      ['YouTube Amber Subscribe Pill', 'SUBSCRIBE', 'Creator Channel', 'BELL ON', '#F5B451'],
      ['Crimson Cinema Subscribe', 'SUBSCRIBE NOW', 'New Uploads Weekly', 'LIVE', '#FF4D57'],
      ['Neon Cyan Tech Sub Bar', 'JOIN CHANNEL', 'Pro Tutorials', 'FREE', '#7FE3F0'],
      ['Minimal Obsidian Sub Tag', 'SUBSCRIBE', 'Turn Notifications On', 'ALL', '#EDF4F6'],
      ['Emerald Creator Sub CTA', 'FOLLOW & SUB', 'Daily Breakdowns', 'NEW', '#34D399'],
      ['Documentary Gold CTA', 'SUBSCRIBE', 'Deep-Dive Series', 'HD 60', '#F5B451'],
      ['Podcast Highlight Subscribe', 'WATCH FULL EP', 'Full Episode Below', 'CC', '#A855F7'],
      ['Gaming HUD Sub Pop', 'SMASH SUB', 'Level Up Edits', '+1 XP', '#7FE3F0'],
      ['Shorts Clean Bottom Sub', 'SUBSCRIBE', 'Tap Before Swiping', 'SHORTS', '#FF4D57'],
      ['VIP Community CTA', 'JOIN MEMBERS', 'Behind The Scenes', 'VIP', '#F5B451'],
    ],
  },
  {
    category: 'Subscribe & CTAs',
    kind: 'like-bell',
    platform: 'youtube',
    x: 50,
    y: 22,
    variants: [
      ['Amber Like Counter Pop', 'LIKE THIS VIDEO', 'Hit Thumbs Up', '+10K', '#F5B451'],
      ['Cyan Engagement Burst', 'LIKE & SAVE', 'Bookmark For Later', 'SAVE', '#7FE3F0'],
      ['Viral Double-Tap Prompt', 'DOUBLE TAP', 'If You Learned One Tip', '100%', '#FF4D57'],
      ['Share With Editor CTA', 'SEND TO A FRIEND', 'Share This Cut', 'SHARE', '#34D399'],
      ['Milestone Goal Counter', 'GOAL: 50K LIKES', 'Help Unlock Part 2', '84%', '#F5B451'],
      ['Comment Question Prompt', 'DROP A COMMENT', 'What Transition Next?', 'ASK', '#A855F7'],
      ['Thumbs Up + Bell Pulse', 'LIKE + BELL', 'Never Miss An Edit', 'ON', '#F5B451'],
      ['Creator Boost Pill', 'SUPPORT CREATOR', 'Zero Sponsors', '100%', '#7FE3F0'],
      ['Reaction Vote Poll', 'TEAM A OR B?', 'Vote In Comments', 'POLL', '#FF4D57'],
      ['Save Template Reminder', 'SAVE THIS PRESET', 'Offline Ready', 'FREE', '#34D399'],
    ],
  },
  {
    category: 'Social & Handles',
    kind: 'follow-handle',
    platform: 'instagram',
    x: 74,
    y: 34,
    variants: [
      ['Instagram Glass Watermark', '@VOCALSNAP.STUDIO', 'Reels & Edits', 'IG', '#F5B451'],
      ['TikTok Kinetic Handle', '@CREATOR.CUTS', 'Daily Presets', 'TT', '#7FE3F0'],
      ['YouTube Creator Stamp', '@MAIN.CHANNEL', 'Original Series', 'YT', '#FF4D57'],
      ['Clean Top-Right Watermark', '@STUDIO.OFFICIAL', '4K Master', 'PRO', '#EDF4F6'],
      ['Editor Credit Watermark', 'EDITED IN VOCALSNAP', 'Offline Timeline', '60FPS', '#34D399'],
      ['X / Threads Social Tag', '@FOLLOW.NOTES', 'Thread Link', 'X', '#7FE3F0'],
      ['Discord Community Tag', 'DISCORD.GG/EDIT', 'Asset Drops', 'LIVE', '#A855F7'],
      ['Creator Collab Dual Tag', '@HOST × @GUEST', 'Split Feature', 'COLLAB', '#F5B451'],
      ['Minimal Corner Signature', '@YOUR.BRAND', 'Verified Creator', '✓', '#34D399'],
      ['Shorts Loop Credit', 'REPLAY FOR BEAT', 'Frame Synced', 'LOOP', '#FF4D57'],
    ],
  },
  {
    category: 'Lower Thirds',
    kind: 'lower-third',
    platform: 'custom',
    x: 28,
    y: 78,
    variants: [
      ['Host Name Lower Third', 'Alex Rivera', 'Lead Video Editor', 'HOST', '#F5B451'],
      ['Documentary Interview Card', 'Dr. Maya Chen', 'Sound Designer', 'GUEST', '#7FE3F0'],
      ['Chapter Opener Lower Third', 'PART 01 · HOOK', 'Why Pacing Matters', 'CH 01', '#F5B451'],
      ['Podcast Speaker Nameplate', 'Marcus Vance', 'Creative Director', 'MIC 1', '#34D399'],
      ['Case Study Metric Card', '+340% RETENTION', 'First 8 Seconds', 'DATA', '#7FE3F0'],
      ['Location Timestamp Slate', 'TOKYO · 04:22 AM', '4K 60fps Handheld', 'LOC', '#EDF4F6'],
      ['Gear & Spec Lower Third', 'SONY FX3 · 35MM', 'f/1.4 S-Log3 Profile', 'CAM A', '#F5B451'],
      ['Warning Disclaimer Bar', 'NO SPONSORSHIP', '100% Independent Test', 'NOTE', '#FF4D57'],
      ['Quote Attribution Plate', '“CUT ON MOTION”', 'Editing Rule #4', 'QUOTE', '#A855F7'],
      ['Outro Next Video Teaser', 'WATCH PART 2 NEXT', 'Full Breakdown', 'NEXT', '#F5B451'],
    ],
  },
  {
    category: 'Banners & Chapters',
    kind: 'split-comparison-banner',
    platform: 'custom',
    x: 50,
    y: 52,
    variants: [
      ['How We See It Banner', 'HOW WE SEE IT', 'Reference Comparison', 'P1', '#F5B451'],
      ['Reality Switch Banner', 'HOW IT ACTUALLY WORKS', 'Beat Drop Reveal', 'P2', '#FF4D57'],
      ['Before vs After Ribbon', 'BEFORE → AFTER', 'Color & Sound Polish', 'FX', '#7FE3F0'],
      ['Step 1 Hook Headline', 'STEP 1: HOOK FRAME', '3-Second Rule', '01', '#F5B451'],
      ['Step 2 Cutout Reveal', 'STEP 2: DEPTH CUTOUT', 'Subject Isolation', '02', '#7FE3F0'],
      ['Myth vs Fact Strip', 'COMMON MYTH VS FACT', 'Creator Breakdown', 'FACT', '#34D399'],
      ['Expectation vs Reality', 'EXPECTATION VS REALITY', 'Meme Transition', 'VS', '#FF4D57'],
      ['Top 3 Mistakes Banner', '3 MISTAKES TO AVOID', 'Timeline Fixes', 'TOP 3', '#F5B451'],
      ['Plot Twist Strip', 'WAIT FOR THE BEAT DROP', 'Frame 18 Shift', 'TWIST', '#A855F7'],
      ['Final Takeaway Ribbon', 'KEY TAKEAWAY', 'Save This Workflow', 'END', '#34D399'],
    ],
  },
  {
    category: 'Arrows & Highlights',
    kind: 'arrow-callout',
    platform: 'custom',
    x: 62,
    y: 36,
    variants: [
      ['Amber Target Arrow', 'Look Here', 'Detail Spot', 'FOCUS', '#F5B451'],
      ['Cyan UI Callout Pointer', 'Click This Button', 'Workflow Tip', 'TIP', '#7FE3F0'],
      ['Red Error Spotlight', 'Hidden Mistake', 'Catch Before Export', 'FIX', '#FF4D57'],
      ['Green Growth Pointer', '+180% Spike Here', 'Retention Peak', 'UP', '#34D399'],
      ['Violet Keyframe Pointer', 'Keyframe Curve', '0% → 100% Scale', 'KF', '#A855F7'],
      ['Sharp Hook Indicator', 'Frame 1 Hook', 'High Contrast', 'HOOK', '#F5B451'],
      ['Audio Sync Point', 'Beat Hits Here', '0dB Peak Frame', 'BEAT', '#7FE3F0'],
      ['Cutout Mask Edge', 'Clean Edge Matte', 'Zero Halo', 'MASK', '#34D399'],
      ['Subtle Proof Arrow', 'Verified Source', 'Primary Data', 'PROOF', '#EDF4F6'],
      ['Easter Egg Pointer', 'Did You Catch That?', 'Replay 0.5x', 'EGG', '#F5B451'],
    ],
  },
  {
    category: 'Metrics & Progress',
    kind: 'lower-third',
    platform: 'custom',
    x: 26,
    y: 20,
    variants: [
      ['Timer Countdown Pill', '00:05 REMAINING', 'Beat Drop Incoming', 'TIMER', '#FF4D57'],
      ['Progress Bar 25%', 'PROGRESS · 25%', 'Chapter 1 of 4', '25%', '#7FE3F0'],
      ['Progress Bar 50%', 'HALFWAY · 50%', 'Key Reveal Next', '50%', '#F5B451'],
      ['Progress Bar 75%', 'ALMOST THERE · 75%', 'Final Proof', '75%', '#34D399'],
      ['Scoreboard Badge A/B', 'SCORE: 9.8 / 10', 'Studio Benchmark', 'TOP', '#F5B451'],
      ['Price Tag Pop Card', '$0 OFFLINE FREE', 'Zero Subscription', 'FREE', '#34D399'],
      ['Speed Multiplier Tag', '2.0× FAST FORWARD', 'Timelapse Segment', '2X', '#7FE3F0'],
      ['Slow Motion Stamp', '0.25× SLOW MOTION', 'Optical Flow Frame', 'SLO', '#A855F7'],
      ['Budget Breakdown Card', 'BUDGET: UNDER $50', 'Creator Kit', 'COST', '#F5B451'],
      ['Year Timeline Stamp', '2026 EDITION', 'Updated Preset', '2026', '#EDF4F6'],
    ],
  },
  {
    category: 'Creator Alerts',
    kind: 'arrow-callout',
    platform: 'custom',
    x: 50,
    y: 22,
    variants: [
      ['Breaking News Pill', 'BREAKING UPDATE', 'Major Edit Change', 'NEW', '#FF4D57'],
      ['Pro Tip Amber Banner', 'PRO EDITOR TIP', 'Save 2 Hours', 'PRO', '#F5B451'],
      ['SFX Hit Marker Badge', 'WHOOSH + HIT', 'Transition Synced', 'SFX', '#7FE3F0'],
      ['Recap Checkpoint Pill', 'QUICK RECAP', '3 Steps Covered', 'RECAP', '#34D399'],
      ['Spoiler Alert Guard', 'SPOILER WARNING', 'Skip +10s Ahead', 'WARN', '#FF4D57'],
      ['Bonus Secret Tag', 'BONUS TRICK', 'Hidden Shortcut', 'BONUS', '#A855F7'],
      ['Offline Mode Verified', '100% OFFLINE', 'No Cloud Required', 'LOCAL', '#34D399'],
      ['Watch Time Boost Tag', 'KEEP WATCHING', 'Best Part Next', 'HOOK', '#F5B451'],
      ['Link In Bio Badge', 'LINK BELOW', 'Free Pack Download', 'LINK', '#7FE3F0'],
      ['Subscribe Reminder Chip', 'SUB FOR PART 2', 'Tap The Bell', 'SUB', '#FF4D57'],
    ],
  },
  {
    category: 'Lower Thirds',
    kind: 'subscribe-cta',
    platform: 'tiktok',
    x: 50,
    y: 82,
    variants: [
      ['Reels Dark Follow Bar', 'FOLLOW', 'Daily Creator Edits', 'REELS', '#7FE3F0'],
      ['Shorts High-Pop CTA', 'SUBSCRIBE', '1-Min Mastery', 'SHORTS', '#F5B451'],
      ['Cinema Minimal Sub Strip', 'SUBSCRIBE', 'Full Documentary', '4K', '#EDF4F6'],
      ['Tech Review Follow', 'FOLLOW TECH', 'Real Benchmarks', 'TEST', '#34D399'],
      ['Finance Explainer Sub', 'SUBSCRIBE', 'Smart Money Cuts', 'PRO', '#F5B451'],
      ['Anime Edit Credits Sub', 'FOLLOW EDITS', 'AMV & Transitions', '60FPS', '#A855F7'],
      ['Podcast Clips Follow', 'FULL PODCAST', 'New Clip Every Day', 'CLIP', '#7FE3F0'],
      ['Tutorial Series CTA', 'NEXT LESSON', 'Playlist Linked', 'PART 2', '#F5B451'],
      ['Sound Design Follow', 'SFX LIBRARY', '100 Free Sounds', 'WAV', '#34D399'],
      ['Channel Milestone CTA', 'ROAD TO 100K', 'Thanks For Watching', '100K', '#FF4D57'],
    ],
  },
  {
    category: 'Banners & Chapters',
    kind: 'lower-third',
    platform: 'custom',
    x: 30,
    y: 24,
    variants: [
      ['Chapter 01 Hook Slate', '01 · THE HOOK', 'Grab Attention Fast', 'CH 01', '#F5B451'],
      ['Chapter 02 Context Slate', '02 · THE PROBLEM', 'Why Standard Cuts Fail', 'CH 02', '#FF4D57'],
      ['Chapter 03 Fix Slate', '03 · THE SOLUTION', 'Dynamic VO Sync', 'CH 03', '#7FE3F0'],
      ['Chapter 04 Proof Slate', '04 · LIVE RESULT', 'Side-by-Side Test', 'CH 04', '#34D399'],
      ['Chapter 05 Pack Slate', '05 · ASSET VAULT', '400+ Starter Items', 'CH 05', '#A855F7'],
      ['Chapter 06 Export Slate', '06 · 4K EXPORT', 'EXE & APK Ready', 'CH 06', '#F5B451'],
      ['Title Card Minimal Dark', 'CASE STUDY #12', 'Real Creator Edit', '2026', '#EDF4F6'],
      ['Punchy Cold Open Card', '3 SECONDS LEFT', 'Watch Carefully', 'OPEN', '#FF4D57'],
      ['Audio Waveform Title', 'STUDIO VOICEOVER', 'Zero Dead Air', 'VO', '#34D399'],
      ['End Screen Card Slate', 'THANKS FOR WATCHING', 'Check Next Video', 'OUTRO', '#F5B451'],
    ],
  },
];

export const VAULT_MOTION_GRAPHICS: VaultMotionGraphicPreset[] = MOTION_SEEDS.flatMap(
  (group, groupIdx) =>
    group.variants.map(([title, defaultLabel, defaultSubtitle, defaultBadgeText, defaultAccentColor], i) => {
      const idx = groupIdx * 10 + i + 1;
      return {
        id: `vmg-${String(idx).padStart(3, '0')}`,
        title,
        category: group.category,
        kind: group.kind,
        defaultLabel,
        defaultSubtitle,
        defaultBadgeText,
        defaultAccentColor,
        defaultX: group.x,
        defaultY: group.y,
        defaultPlatform: group.platform,
        tags: [
          group.category.toLowerCase(),
          title.toLowerCase(),
          defaultLabel.toLowerCase(),
          'motion-graphic',
        ],
      };
    })
);

const EMOJI_SEEDS: Record<VaultEmojiCategory, Array<[string, string]>> = {
  Reactions: [
    ['🔥', 'Fire Hype'],
    ['🤯', 'Mind Blown'],
    ['😱', 'Shocked Face'],
    ['😂', 'Laugh Tears'],
    ['😎', 'Cool Sunglasses'],
    ['🥳', 'Celebration'],
    ['🤔', 'Thinking Deep'],
    ['😤', 'Determined'],
    ['🤩', 'Star Struck'],
    ['👀', 'Side-Eye Look'],
    ['💀', 'Dead Funny'],
    ['🫡', 'Salute Respect'],
    ['🫠', 'Melting Mood'],
    ['🤫', 'Secret Hush'],
    ['🥶', 'Ice Cold'],
    ['😡', 'Rage Alert'],
    ['🥹', 'Emotional Win'],
    ['😮‍💨', 'Relieved Sigh'],
    ['🤓', 'Nerd Detail'],
    ['😈', 'Villain Arc'],
  ],
  'Money & Growth': [
    ['💰', 'Money Bag'],
    ['💵', 'Dollar Stack'],
    ['📈', 'Chart Up'],
    ['📉', 'Chart Crash'],
    ['💎', 'Diamond Value'],
    ['🏆', 'Trophy Win'],
    ['🥇', 'First Place'],
    ['🚀', 'Rocket Launch'],
    ['💳', 'Card Swipe'],
    ['🏦', 'Bank Vault'],
    ['📊', 'Bar Metrics'],
    ['🎯', 'Bullseye Goal'],
    ['👑', 'Crown King'],
    ['⚡', 'Growth Surge'],
    ['🔑', 'Key Secret'],
    ['🪙', 'Gold Coin'],
    ['📦', 'Product Drop'],
    ['🛒', 'Cart Checkout'],
    ['📣', 'Viral Megaphone'],
    ['🌟', 'Star Rating'],
  ],
  'Tech & Studio': [
    ['🎬', 'Clapperboard'],
    ['🎥', 'Cinema Camera'],
    ['🎙️', 'Studio Mic'],
    ['🎧', 'Headphones'],
    ['✂️', 'Timeline Cut'],
    ['🖥️', 'Studio Monitor'],
    ['📱', 'Mobile Reels'],
    ['⚙️', 'Engine Gears'],
    ['🎚️', 'Audio Faders'],
    ['🔊', 'Loud Speaker'],
    ['🔇', 'Muted Track'],
    ['🔍', 'Zoom Magnify'],
    ['💡', 'Bright Idea'],
    ['🧠', 'Smart Brain'],
    ['🤖', 'Local AI Bot'],
    ['🔋', 'Full Battery'],
    ['📡', 'Signal Dish'],
    ['🎞️', 'Film Frames'],
    ['🪄', 'Magic Cutout'],
    ['🖼️', 'Framed Shot'],
  ],
  'Alerts & VFX': [
    ['🚨', 'Siren Alert'],
    ['⚠️', 'Warning Sign'],
    ['❌', 'Wrong X'],
    ['✅', 'Check Verified'],
    ['💥', 'Boom Impact'],
    ['✨', 'Sparkle Glow'],
    ['💨', 'Whoosh Dash'],
    ['⏱️', 'Stopwatch'],
    ['🔔', 'Subscribe Bell'],
    ['🔒', 'Locked Vault'],
    ['🔓', 'Unlocked Now'],
    ['🛑', 'Stop Sign'],
    ['❓', 'Question Pop'],
    ['❗', 'Exclamation'],
    ['💯', '100 Percent'],
    ['🌀', 'Spiral Spin'],
    ['🌈', 'Color Pop'],
    ['🕶️', 'Focus Shades'],
    ['🧨', 'TNT Drop'],
    ['🎉', 'Confetti Pop'],
  ],
  'Hands & Symbols': [
    ['👆', 'Point Up'],
    ['👇', 'Point Down'],
    ['👈', 'Point Left'],
    ['👉', 'Point Right'],
    ['👍', 'Thumbs Up'],
    ['👎', 'Thumbs Down'],
    ['👏', 'Clap Hands'],
    ['🙌', 'Praise Hands'],
    ['🤝', 'Deal Handshake'],
    ['✌️', 'Peace V'],
    ['🫶', 'Heart Hands'],
    ['💪', 'Flex Power'],
    ['☝️', 'Number One'],
    ['✍️', 'Writing Note'],
    ['➡️', 'Next Arrow'],
    ['⬅️', 'Back Arrow'],
    ['⬆️', 'Up Arrow'],
    ['⬇️', 'Down Arrow'],
    ['🔁', 'Loop Repeat'],
    ['⭐', 'Gold Star'],
  ],
};

export const VAULT_EMOJIS: VaultEmojiItem[] = (
  Object.entries(EMOJI_SEEDS) as Array<[VaultEmojiCategory, Array<[string, string]>]>
).flatMap(([category, list], catIdx) =>
  list.map(([glyph, name], i) => ({
    id: `ve-${String(catIdx * 20 + i + 1).padStart(3, '0')}`,
    glyph,
    name,
    category,
    tags: [category.toLowerCase(), name.toLowerCase(), 'emoji', 'sticker'],
  }))
);

const SFX_CATEGORIES: Array<{
  category: VaultSfxCategory;
  baseCoreSfx: SfxType;
  wave: VaultSfxPreset['wave'];
  names: string[];
  freqBase: [number, number];
  durBase: number;
  noiseMix: number;
  filterHz: number;
}> = [
  {
    category: 'Whooshes & Sweeps',
    baseCoreSfx: 'swoosh',
    wave: 'noise',
    freqBase: [260, 2100],
    durBase: 280,
    noiseMix: 0.9,
    filterHz: 1400,
    names: [
      'Air Whip Fast', 'Cinema Silk Whoosh', 'Low Wind Pass', 'Crisp Slide Left',
      'Crisp Slide Right', 'Deep Reverse Sweep', 'Subtle Breeze Cut', 'Fast Whip Pan',
      'Shutter Whoosh', 'High Air Swoosh', 'Jet Flyby Short', 'Smooth Ribbon Pass',
      'Card Flip Whoosh', 'Soft Curtain Sweep', 'Zoom Rush In', 'Zoom Rush Out',
      'Blade Slice Air', '3D Orbit Whoosh',
    ],
  },
  {
    category: 'Pops & Clicks',
    baseCoreSfx: 'soft-pop',
    wave: 'sine',
    freqBase: [620, 210],
    durBase: 95,
    noiseMix: 0.08,
    filterHz: 2400,
    names: [
      'Bubble Pop Soft', 'UI Switch Click', 'Mouth Pop Clean', 'Mouse Double Click',
      'Snap Finger Crisp', 'Glass Tap Light', 'Typewriter Key Hit', 'Water Drop Plink',
      'Card Snap Pop', 'Toggle On Click', 'Toggle Off Thud', 'Camera Shutter Tap',
      'Sticker Peel Pop', 'Emoji Bounce Pop', 'Knob Tick Brass', 'Tick Watch Beat',
      'Spark Pop High',
    ],
  },
  {
    category: 'Bass & Impacts',
    baseCoreSfx: 'bass-pulse',
    wave: 'triangle',
    freqBase: [135, 38],
    durBase: 360,
    noiseMix: 0.18,
    filterHz: 260,
    names: [
      'Cinema Sub Hit', '808 Beat Drop', 'Chest Thump Punch', 'Trailer Boom Low',
      'Door Slam Tight', 'Table Knock Heavy', 'Anvil Impact Short', 'Kick Sub Tight',
      'Bass Suck Back', 'Floor Stomp Deep', 'Flash Cut Impact', 'Title Slam Dark',
      'Heartbeat Double', 'Metal Thud Mute', 'Shockwave Pulse', 'Heavy Drop Tail',
      'Deep Sub Swell',
    ],
  },
  {
    category: 'Glitch & Tech',
    baseCoreSfx: 'ui-click',
    wave: 'sawtooth',
    freqBase: [1100, 320],
    durBase: 170,
    noiseMix: 0.45,
    filterHz: 3200,
    names: [
      'RGB Chromatic Rip', 'VHS Tape Jitter', 'Digital Static Zap', 'Cyber Data Chirp',
      'HUD Lock Beep', 'Scanner Sweep Tone', 'Pixel Break Glitch', 'Terminal Boot Blip',
      'Matrix Stutter', 'Modem Burst Short', 'Laser Tick Pulse', 'Bitcrush Drop',
      'Signal Lost Buzz', 'Codec Glitch Cut', 'Holo Reveal Hum', 'Telemetry Ping',
    ],
  },
  {
    category: 'Bells & Coins',
    baseCoreSfx: 'game-coin',
    wave: 'sine',
    freqBase: [880, 1480],
    durBase: 260,
    noiseMix: 0.02,
    filterHz: 4200,
    names: [
      'Arcade Coin Collect', 'Cash Register Ka-Ching', 'Bell Ding Bright', 'Notification Chime',
      'Level Up Sparkle', 'Correct Answer Ding', 'Trophy Shine Chord', 'Subscribe Bell Ring',
      'Gold Coin Clink', 'Diamond Spark Ping', 'Success Unlock Tone', 'Magic Wand Ting',
      'Timer Finish Chime', 'Xylophone Note C', 'Crystal Bowl Tap', 'Alert Ping Crisp',
    ],
  },
  {
    category: 'Risers & Transitions',
    baseCoreSfx: 'zoom-whoosh',
    wave: 'triangle',
    freqBase: [140, 1180],
    durBase: 520,
    noiseMix: 0.55,
    filterHz: 1800,
    names: [
      'Tension Riser 0.5s', 'Reverse Cymbal Swell', 'Synth Pitch Rise', 'White Noise Uplifter',
      'Drop Pre-Suck', 'Sub Glide Up', 'Dramatic Tension Build', 'Fast Beat Windup',
      'Choir Breath Swell', 'Laser Charge Up', 'Countdown Build', 'Reveal Spark Riser',
      'Whip Orbit Build', 'Focus Pull Hum', 'Intro Swoosh Rise', 'Outro Fade Whoosh',
    ],
  },
];

export const VAULT_SFX_LIBRARY: VaultSfxPreset[] = (() => {
  const list: VaultSfxPreset[] = [];
  let counter = 1;
  for (const group of SFX_CATEGORIES) {
    group.names.forEach((name, idx) => {
      const ratio = 0.8 + (idx % 7) * 0.07;
      list.push({
        id: `vsfx-${String(counter).padStart(3, '0')}`,
        name,
        category: group.category,
        baseCoreSfx: group.baseCoreSfx,
        wave: group.wave,
        freqStart: Math.round(group.freqBase[0] * ratio),
        freqEnd: Math.round(group.freqBase[1] * (1.15 - (idx % 5) * 0.06)),
        durationMs: Math.round(group.durBase * (0.82 + (idx % 6) * 0.08)),
        noiseMix: group.noiseMix,
        filterHz: Math.round(group.filterHz * ratio),
        tags: [group.category.toLowerCase(), name.toLowerCase(), 'sfx', 'wav'],
      });
      counter += 1;
    });
  }
  return list;
})();

const BGM_SEEDS: Array<{
  genre: VaultBgmGenre;
  bpmBase: number;
  wave: VaultBgmPreset['wave'];
  intervals: number[];
  titles: string[];
}> = [
  {
    genre: 'Lo-Fi Chill',
    bpmBase: 76,
    wave: 'sine',
    intervals: [0, 3, 7, 10, 7, 3, 5, 7],
    titles: [
      'Rainy Desk Study', 'Warm Tape Rhodes', 'Midnight Coffee Loop', 'Late Night Cut',
      'Dusty Vinyl Haze', 'Soft Window Glow', 'Sunday Sketchbook', 'Paperback Groove',
      'Amber Lamp Lo-Fi', 'Quiet Studio Drift', 'Subway Window', 'Tea Kettle Beats',
      'Analog Dream Bed', 'Mellow Focus Keys', 'Tokyo Alley Chill', 'Cloudy Morning',
      'Vintage Cassette',
    ],
  },
  {
    genre: 'Cinematic Pulse',
    bpmBase: 108,
    wave: 'triangle',
    intervals: [0, 7, 12, 7, 3, 7, 10, 7],
    titles: [
      'Obsidian Horizon', 'Deep Investigation', 'Founder Storyline', 'Rising Tension Strings',
      'Neon Alley Noir', 'Wolf On Wall Beat', 'Documentary Stakes', 'Midnight Reveal',
      'Golden Hour Drone', 'Velvet Suspense', 'Turning Point Pulse', 'Empire Skyline',
      'Cold Case File', 'Heroic Monologue', 'Chronicle Heartbeat', 'Final Chapter Swell',
      'Dramatic Epilogue',
    ],
  },
  {
    genre: 'Tech Explainer',
    bpmBase: 118,
    wave: 'triangle',
    intervals: [0, 4, 7, 11, 12, 7, 4, 2],
    titles: [
      'Clean Circuit Groove', 'Modular Workspace', 'Silicon Valley Spark', 'Minimal App Walkthrough',
      'Precision Keyframe', 'Future Blueprint', 'Bright Lab Pluck', 'Smart Grid Bed',
      'Code Compile Beat', 'Design System Bounce', 'Hardware Teardown', 'Vector Motion Bed',
      'Render Queue Flow', 'Studio Cyan Bed', 'Product Launch Pulse', 'Microchip Groove',
      'Zero Latency Loop',
    ],
  },
  {
    genre: 'Shorts High-Energy',
    bpmBase: 128,
    wave: 'sawtooth',
    intervals: [0, 0, 12, 7, 10, 7, 3, 5],
    titles: [
      'Phonk Drift Bounce', 'Hyper Reel Bass', 'Viral Hook Engine', 'Swipe Stopper 128',
      'Quick Cut Stomp', 'Beat Drop Whip', 'Arcade Turbo Run', '3-Second Hook',
      'Kinetic Font Slam', 'Meme Cutaway Pump', 'High Voltage Cut', 'Fast Montage Hit',
      'Streetwear Flash', 'Gaming Clutch Beat', 'Challenge Timer Jam', 'Overdrive Shorts',
      'Neon Rush Drop',
    ],
  },
  {
    genre: 'Corporate Clean',
    bpmBase: 112,
    wave: 'sine',
    intervals: [0, 4, 7, 9, 12, 9, 7, 4],
    titles: [
      'Upbeat Brand Story', 'Clear Morning Pitch', 'Minimal SaaS Demo', 'Founder Keynotes',
      'Positive Growth Arp', 'Bright Horizon Guitar', 'Modern Team Reel', 'Crisp Agency Intro',
      'Global Summit Bed', 'Clean Metrics Flow', 'Client Case Study', 'Fresh Start Chords',
      'Vision Board Loop', 'Trusted Craft Bed', 'Smooth Deck Audio', 'Spotlight Showcase',
    ],
  },
  {
    genre: 'Dark Synthwave',
    bpmBase: 102,
    wave: 'sawtooth',
    intervals: [0, 3, 7, 8, 7, 3, 2, 7],
    titles: [
      'Midnight VHS Run', 'Chrome Interceptor', '80s Cyber Grid', 'Obsidian Drive',
      'Shadow Protocol', 'Laser Arcade 1986', 'Neon Rain Highway', 'Sub Bass Mirage',
      'VHS Tracking Glitch', 'Retro Future Chase', 'Nightcall Analog', 'Plasma Skyline',
      'Dark Mode Overdrive', 'Infrared Pulse', 'Terminal Synth Bed', 'Steel Metropolis',
    ],
  },
];

const ROOT_FREQS = [110, 123.47, 130.81, 146.83, 164.81, 174.61, 196];

export const VAULT_BGM_LIBRARY: VaultBgmPreset[] = (() => {
  const list: VaultBgmPreset[] = [];
  let counter = 1;
  for (const group of BGM_SEEDS) {
    group.titles.forEach((title, idx) => {
      list.push({
        id: `vbgm-${String(counter).padStart(3, '0')}`,
        title,
        genre: group.genre,
        bpm: group.bpmBase + ((idx * 3) % 14) - 4,
        rootHz: ROOT_FREQS[(counter + idx) % ROOT_FREQS.length],
        intervals: group.intervals,
        durationSec: 16 + (idx % 4) * 4,
        mood:
          group.genre === 'Lo-Fi Chill'
            ? 'Warm & Relaxed'
            : group.genre === 'Shorts High-Energy'
            ? 'Punchy & Fast'
            : group.genre === 'Dark Synthwave'
            ? 'Moody & Bold'
            : 'Clean & Focused',
        wave: group.wave,
      });
      counter += 1;
    });
  }
  return list;
})();

/**
 * Curated 4K Source Websites from User Prompt & Reference Screenshots.
 * External sites open cleanly in browser tabs and download straight into VocalSnap's local Drag-and-Drop Auto-Tagger.
 */
export const EXTERNAL_ASSET_SOURCES: ExternalSourceSite[] = [
  {
    id: 'src-mixkit-video',
    name: 'Mixkit — 4K Free Stock Video & Templates',
    url: 'https://mixkit.co/free-stock-video/',
    category: '4K B-Roll & VFX',
    licenseNote: '100% Free Commercial License · Up to 4K',
    highlights: '4K B-roll footage, transitions, Premiere/DaVinci motion templates, SFX & background music.',
    isPrimaryFree: true,
  },
  {
    id: 'src-mixkit-templates',
    name: 'Mixkit — Free Motion Graphic Templates',
    url: 'https://mixkit.co/free-premiere-pro-templates/',
    category: 'Motion Graphics & Textures',
    licenseNote: '100% Free · Zero Sign-Up Required',
    highlights: 'Titles, subscribe CTAs, lower-thirds, and transitions ready for your asset library.',
    isPrimaryFree: true,
  },
  {
    id: 'src-mixkit-audio',
    name: 'Mixkit — Free Sound Effects & Background Music',
    url: 'https://mixkit.co/free-sound-effects/',
    category: 'SFX & Background Music',
    licenseNote: '100% Royalty-Free WAV / MP3',
    highlights: 'Whooshes, impacts, UI pops, cinematic risers, and royalty-free music beds.',
    isPrimaryFree: true,
  },
  {
    id: 'src-velosofy',
    name: 'Velosofy — Motion Graphics Templates',
    url: 'https://www.velosofy.com/',
    category: 'Motion Graphics & Textures',
    licenseNote: 'Community Free Templates',
    highlights: 'Intros, outro cards, kinetic typography templates, and creator motion packs.',
    isPrimaryFree: true,
  },
  {
    id: 'src-ineedfx',
    name: 'ineedfx.com',
    url: 'https://ineedfx.com/',
    category: 'Motion Graphics & Textures',
    licenseNote: 'Free & Creator FX Packs',
    highlights: 'Motion overlays, animated badges, lens flares, and graphic elements.',
  },
  {
    id: 'src-texturelabs',
    name: 'Texturelabs.org (Texturelabs)',
    url: 'https://texturelabs.org/',
    category: 'Motion Graphics & Textures',
    licenseNote: 'Free High-Res Textures & Gradients',
    highlights: '4K film grain, paper textures, grunge overlays, halftone & ink mattes.',
    isPrimaryFree: true,
  },
  {
    id: 'src-vecteezy',
    name: 'Vecteezy.com',
    url: 'https://www.vecteezy.com/',
    category: 'Motion Graphics & Textures',
    licenseNote: 'Free Tier & Pro Assets',
    highlights: 'Vector stickers, 4K motion loops, icons, and social badges.',
  },
  {
    id: 'src-shareae',
    name: 'Shareae.com',
    url: 'https://www.shareae.com/',
    category: 'Motion Graphics & Textures',
    licenseNote: 'Template Directory',
    highlights: 'After Effects & Premiere motion templates, transitions, and title reveals.',
  },
  {
    id: 'src-premiumbeat',
    name: 'Premiumbeat.com',
    url: 'https://www.premiumbeat.com/',
    category: 'SFX & Background Music',
    licenseNote: 'Curated Commercial Music & SFX',
    highlights: 'Broadcast-quality stems, background music tracks, and cinematic SFX.',
  },
  {
    id: 'src-vfxdownload',
    name: 'VFX download.net',
    url: 'https://vfxdownload.net/',
    category: '4K B-Roll & VFX',
    licenseNote: 'VFX Asset Directory',
    highlights: '4K particles, light leaks, LUT packs, and transition mattes.',
  },
  {
    id: 'src-videoeffects',
    name: 'Videoeffects.com',
    url: 'https://videoeffects.com/',
    category: '4K B-Roll & VFX',
    licenseNote: 'VFX & Stock Footage',
    highlights: 'Stock video effects, smoke, fire, glitch clips, and background plates.',
  },
  {
    id: 'src-pond5',
    name: 'Pond5.com',
    url: 'https://www.pond5.com/',
    category: '4K B-Roll & VFX',
    licenseNote: 'Public Domain + Licensed 4K Stock',
    highlights: 'Huge 4K B-roll catalog, archival public-domain clips, and sound effects.',
  },
  {
    id: 'src-gfxdownload',
    name: 'Gfxdownload.com',
    url: 'https://gfxdownload.com/',
    category: '4K B-Roll & VFX',
    licenseNote: 'GFX & Video Pack Directory',
    highlights: 'Graphic overlays, LUTs, motion backgrounds, and sound bundles.',
  },
];

/**
 * Pure PCM-16 Mono WAV encoder (44-byte RIFF/WAVE header + signed 16-bit samples).
 * Works in Node.js unit tests and browser Blob exports 100% offline.
 */
export function encodePcm16Wav(samples: Float32Array, sampleRate = 22050): Uint8Array {
  const numSamples = samples.length;
  const byteRate = sampleRate * 2;
  const dataSize = numSamples * 2;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, 2, true); // block align
  view.setUint16(34, 16, true); // bits per sample
  writeStr(36, 'data');
  view.setUint32(40, dataSize, true);

  for (let i = 0; i < numSamples; i++) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(44 + i * 2, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true);
  }

  return new Uint8Array(buffer);
}

/**
 * Deterministic 100% offline sample synthesizer for any Vault SFX preset.
 */
export function synthesizeSfxSamples(preset: VaultSfxPreset, sampleRate = 22050): Float32Array {
  const total = Math.max(800, Math.round((preset.durationMs / 1000) * sampleRate));
  const out = new Float32Array(total);
  let phase = 0;
  let noiseState = 1337;

  for (let i = 0; i < total; i++) {
    const t = i / total;
    const freq = preset.freqStart + (preset.freqEnd - preset.freqStart) * t;
    phase += (2 * Math.PI * freq) / sampleRate;

    noiseState = (noiseState * 1664525 + 1013904223) >>> 0;
    const noise = (noiseState / 0xffffffff) * 2 - 1;

    let tone = Math.sin(phase);
    if (preset.wave === 'triangle') {
      tone = 2 * Math.abs(2 * ((phase / (2 * Math.PI)) % 1) - 1) - 1;
    } else if (preset.wave === 'sawtooth') {
      tone = 2 * ((phase / (2 * Math.PI)) % 1) - 1;
    } else if (preset.wave === 'square') {
      tone = Math.sin(phase) >= 0 ? 0.65 : -0.65;
    }

    const attack = Math.min(1, t / 0.08);
    const decay = Math.pow(1 - t, preset.category === 'Pops & Clicks' ? 2.4 : 1.4);
    const env = attack * decay;
    out[i] = (tone * (1 - preset.noiseMix) + noise * preset.noiseMix) * env * 0.72;
  }
  return out;
}

/**
 * Deterministic 100% offline loopable sample synthesizer for any Vault BGM preset.
 */
export function synthesizeBgmSamples(
  preset: VaultBgmPreset,
  durationSec = 4,
  sampleRate = 22050
): Float32Array {
  const total = Math.max(sampleRate, Math.round(durationSec * sampleRate));
  const out = new Float32Array(total);
  const stepSec = 60 / preset.bpm / 2; // 8th-note steps
  let leadPhase = 0;
  let bassPhase = 0;

  for (let i = 0; i < total; i++) {
    const sec = i / sampleRate;
    const stepIdx = Math.floor(sec / stepSec);
    const stepLocal = (sec % stepSec) / stepSec;
    const interval = preset.intervals[stepIdx % preset.intervals.length];
    const leadFreq = preset.rootHz * 2 * Math.pow(2, interval / 12);
    const bassFreq = preset.rootHz * (stepIdx % 4 === 0 ? 1 : 0.75);

    leadPhase += (2 * Math.PI * leadFreq) / sampleRate;
    bassPhase += (2 * Math.PI * bassFreq) / sampleRate;

    const leadEnv = Math.exp(-stepLocal * 4.2) * Math.min(1, stepLocal * 18);
    const bassEnv = stepIdx % 2 === 0 ? Math.exp(-stepLocal * 3) : 0.25;

    let lead = Math.sin(leadPhase);
    if (preset.wave === 'triangle') {
      lead = 2 * Math.abs(2 * ((leadPhase / (2 * Math.PI)) % 1) - 1) - 1;
    } else if (preset.wave === 'sawtooth') {
      lead = (2 * ((leadPhase / (2 * Math.PI)) % 1) - 1) * 0.6;
    }
    const bass = Math.sin(bassPhase);

    // Smooth loop fade in/out over 40ms so loops never click
    const fadeSamples = Math.round(sampleRate * 0.04);
    const loopEnv =
      i < fadeSamples
        ? i / fadeSamples
        : i > total - fadeSamples
        ? (total - i) / fadeSamples
        : 1;

    out[i] = (lead * leadEnv * 0.35 + bass * bassEnv * 0.38) * loopEnv;
  }
  return out;
}
