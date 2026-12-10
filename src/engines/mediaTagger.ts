import type { MediaAsset, MediaCategory } from '../types/studio';

export interface CategorizedFileInput {
  fileName: string;
  folderPath: string;
  mimeType: string;
  sizeBytes: number;
  width?: number;
  height?: number;
  durationMs?: number;
  blurScore?: number;
  isGreenScreen?: boolean;
  existingAssets?: MediaAsset[];
  url?: string;
}

/**
 * Offline Master Folder Auto-Sorter & Local Tagger:
 * Categorizes mixed files (videos, b-roll, images, overlays, memes, sfx, voiceover, bgm)
 * into studio tracks/bins and detects blurry or duplicate clips for the Review Bin.
 */
export function categorizeMasterFile(input: CategorizedFileInput): MediaAsset {
  const lowerName = input.fileName.toLowerCase();
  const lowerPath = input.folderPath.toLowerCase();
  const mime = input.mimeType.toLowerCase();

  let category: MediaCategory = 'image';

  if (mime.startsWith('audio/') || /\.(mp3|wav|m4a|ogg|aac)$/.test(lowerName)) {
    if (lowerPath.includes('sfx') || lowerName.includes('pop') || lowerName.includes('swoosh') || lowerName.includes('whoosh') || lowerName.includes('sfx')) {
      category = 'sfx';
    } else if (lowerPath.includes('bgm') || lowerPath.includes('music') || lowerName.includes('beat') || lowerName.includes('music') || lowerName.includes('ambient')) {
      category = 'bgm';
    } else {
      category = 'vo';
    }
  } else if (mime.startsWith('video/') || /\.(mp4|mov|webm|mkv)$/.test(lowerName)) {
    if (lowerPath.includes('meme') || lowerName.includes('meme')) {
      category = 'meme';
    } else if (lowerPath.includes('overlay') || lowerPath.includes('cta') || lowerName.includes('subscribe')) {
      category = 'overlay';
    } else if (lowerPath.includes('broll') || lowerPath.includes('b-roll') || lowerName.includes('broll')) {
      category = 'broll';
    } else {
      category = 'video';
    }
  } else {
    if (lowerPath.includes('meme') || lowerName.includes('meme') || lowerName.includes('reaction')) {
      category = 'meme';
    } else if (lowerPath.includes('overlay') || lowerPath.includes('graphic') || lowerName.includes('cta') || lowerName.includes('arrow') || lowerName.includes('subscribe')) {
      category = 'overlay';
    } else {
      category = 'image';
    }
  }

  const cleanTokens = input.fileName
    .replace(/\.[^.]+$/, '')
    .split(/[^a-zA-Z0-9]+/)
    .map((t) => t.toLowerCase())
    .filter((t) => t.length > 2);

  const inferredTags = new Set<string>(cleanTokens);
  if (lowerName.includes('city') || lowerName.includes('urban')) inferredTags.add('city');
  if (lowerName.includes('desk') || lowerName.includes('studio') || lowerName.includes('code')) inferredTags.add('studio');
  if (lowerName.includes('person') || lowerName.includes('presenter') || lowerName.includes('host')) inferredTags.add('presenter');
  if (lowerName.includes('green') || input.isGreenScreen) inferredTags.add('greenscreen');
  if (lowerName.includes('mountain') || lowerName.includes('cliff') || lowerName.includes('nature')) inferredTags.add('landscape');
  if (inferredTags.size === 0) inferredTags.add(category);

  const blurScore = input.blurScore ?? (lowerName.includes('blur') ? 22 : 84);
  const isBlurry = blurScore < 35;

  const dupMatch = input.existingAssets?.find(
    (a) => a.name.toLowerCase() === input.fileName.toLowerCase() && a.category === category
  );

  const isGreenScreen =
    input.isGreenScreen ?? (lowerName.includes('green') || lowerName.includes('chroma') || lowerPath.includes('greenscreen'));

  const mood = lowerName.includes('dark') || lowerName.includes('night')
    ? 'Moody'
    : lowerName.includes('bright') || lowerName.includes('sun')
    ? 'Energetic'
    : 'Focused';

  const lighting = lowerName.includes('neon')
    ? 'Studio Rim'
    : lowerName.includes('night')
    ? 'Low-Key'
    : 'Balanced';

  const style = category === 'meme' ? 'Cutaway' : category === 'overlay' ? 'Vector CTA' : 'Editorial';

  return {
    id: `asset-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name: input.fileName,
    category,
    folderPath: input.folderPath || 'Dropped Folder',
    durationMs: input.durationMs ?? (category === 'image' ? 0 : 4200),
    width: input.width ?? 1920,
    height: input.height ?? 1080,
    url: input.url ?? '',
    proxyUrl: input.url ?? '',
    tags: Array.from(inferredTags),
    mood,
    lighting,
    style,
    blurScore,
    isBlurry,
    isDuplicateOf: dupMatch?.id,
    quarantined: isBlurry || Boolean(dupMatch),
    isGreenScreen,
    keyColor: isGreenScreen ? 'green' : undefined,
    autoDescription: `${style} ${category} asset tagged [${Array.from(inferredTags).slice(0, 4).join(', ')}] · ${mood} ${lighting}`,
    createdAt: new Date().toISOString(),
  };
}

/**
 * Browser-side fast Laplacian variance & chroma-key pixel scanner for dropped image files.
 */
export async function analyzeImageMetricsInBrowser(
  url: string
): Promise<{ width: number; height: number; blurScore: number; isGreenScreen: boolean }> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const w = 96;
        const h = 96;
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve({ width: img.width, height: img.height, blurScore: 80, isGreenScreen: false });
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        const data = ctx.getImageData(0, 0, w, h).data;

        let greenPixels = 0;
        let edgeSum = 0;
        const total = w * h;

        for (let y = 1; y < h - 1; y++) {
          for (let x = 1; x < w - 1; x++) {
            const i = (y * w + x) * 4;
            const r = data[i];
            const g = data[i + 1];
            const b = data[i + 2];
            if (g > 110 && g > r * 1.35 && g > b * 1.35) {
              greenPixels++;
            }
            const right = data[(y * w + x + 1) * 4 + 1];
            const down = data[((y + 1) * w + x) * 4 + 1];
            edgeSum += Math.abs(g - right) + Math.abs(g - down);
          }
        }

        const avgEdge = edgeSum / total;
        const blurScore = Math.min(100, Math.max(12, Math.round(avgEdge * 2.4)));
        const isGreenScreen = greenPixels / total > 0.22;
        resolve({ width: img.width, height: img.height, blurScore, isGreenScreen });
      } catch {
        resolve({ width: img.width, height: img.height, blurScore: 80, isGreenScreen: false });
      }
    };
    img.onerror = () => resolve({ width: 1920, height: 1080, blurScore: 80, isGreenScreen: false });
    img.src = url;
  });
}
