import type {
  BehindSubjectTextConfig,
  CutoutBrushStroke,
  SubjectCropBox,
  SubjectCutoutConfig,
} from '../types/studio';

export function clampCropBox(box: SubjectCropBox): SubjectCropBox {
  const xPct = Math.max(0, Math.min(90, Math.round(box.xPct)));
  const yPct = Math.max(0, Math.min(90, Math.round(box.yPct)));
  const wPct = Math.max(8, Math.min(100 - xPct, Math.round(box.wPct)));
  const hPct = Math.max(8, Math.min(100 - yPct, Math.round(box.hPct)));
  return { xPct, yPct, wPct, hPct };
}

export function createDefaultCutoutConfig(clipStartMs: number, clipEndMs: number): SubjectCutoutConfig {
  return {
    enabled: false,
    cropBox: { xPct: 32, yPct: 12, wPct: 38, hPct: 84 },
    isolationEffect: 'depth-blur',
    blurStrength: 12,
    bwContrast: 122,
    matteThreshold: 40,
    edgeFeatherPx: 2,
    brushStrokes: [],
    behindText: {
      enabled: false,
      text: 'FOCUS',
      startMs: clipStartMs,
      endMs: clipEndMs,
      fontFamily: 'Oswald',
      color: '#D81E1E',
      fontSizePct: 34,
      yPct: 42,
      opacity: 0.92,
      letterSpacingEm: 0.04,
    },
  };
}

export function isBehindTextActiveAtTime(
  behindText: BehindSubjectTextConfig | undefined,
  playheadMs: number
): boolean {
  if (!behindText || !behindText.enabled || !behindText.text.trim()) return false;
  return playheadMs >= behindText.startMs && playheadMs <= behindText.endMs;
}

export interface RgbTriple {
  r: number;
  g: number;
  b: number;
}

export function rgbDistance(a: RgbTriple, b: RgbTriple): number {
  const dr = a.r - b.r;
  const dg = a.g - b.g;
  const db = a.b - b.b;
  return Math.sqrt(0.3 * dr * dr + 0.59 * dg * dg + 0.11 * db * db) * (100 / 255);
}

/**
 * Pure alpha-matte solver operating on raw RGBA pixels:
 * 1. Restricts extraction strictly inside cropBox (outside -> alpha = 0).
 * 2. Builds an adaptive Background Palette from the outer border ring of cropBox
 *    and a Foreground Core Palette from the central silhouette core.
 * 3. Combines border-seeded connected flood-fill with global crop-interior
 *    background rejection + center-connected foreground component filtering,
 *    so background pockets behind bars/windows are cleanly removed and there
 *    is NEVER a rectangular box edge around the cutout.
 * 4. Softens silhouette perimeter pixels using edgeFeatherPx and applies
 *    user keep/erase brush strokes.
 */
export function computeCropBorderBackgroundMatte(params: {
  rgba: Uint8ClampedArray;
  width: number;
  height: number;
  cropBox: SubjectCropBox;
  matteThreshold: number;
  edgeFeatherPx: number;
  brushStrokes?: CutoutBrushStroke[];
}): Uint8ClampedArray {
  const { rgba, width, height, matteThreshold, edgeFeatherPx, brushStrokes = [] } = params;
  const crop = clampCropBox(params.cropBox);
  const out = new Uint8ClampedArray(rgba.length);
  out.set(rgba);

  const minX = Math.max(0, Math.floor((crop.xPct / 100) * width));
  const minY = Math.max(0, Math.floor((crop.yPct / 100) * height));
  const maxX = Math.min(width - 1, Math.ceil(((crop.xPct + crop.wPct) / 100) * width) - 1);
  const maxY = Math.min(height - 1, Math.ceil(((crop.yPct + crop.hPct) / 100) * height) - 1);

  const cropW = maxX - minX + 1;
  const cropH = maxY - minY + 1;
  if (cropW <= 2 || cropH <= 2) return out;

  // 1. Cluster perimeter background colors so dominant wall/sky tones win and rare edge specks cannot wipe the subject
  interface BgCluster extends RgbTriple {
    count: number;
  }
  const borderClusters: BgCluster[] = [];
  let totalBorderSamples = 0;

  const pushBg = (x: number, y: number) => {
    const idx = (y * width + x) * 4;
    const r = rgba[idx];
    const g = rgba[idx + 1];
    const b = rgba[idx + 2];
    totalBorderSamples++;
    for (let i = 0; i < borderClusters.length; i++) {
      const cl = borderClusters[i];
      if (rgbDistance(cl, { r, g, b }) < 13) {
        const n = cl.count + 1;
        cl.r = Math.round((cl.r * cl.count + r) / n);
        cl.g = Math.round((cl.g * cl.count + g) / n);
        cl.b = Math.round((cl.b * cl.count + b) / n);
        cl.count = n;
        return;
      }
    }
    if (borderClusters.length < 32) {
      borderClusters.push({ r, g, b, count: 1 });
    }
  };

  const stepX = Math.max(1, Math.floor(cropW / 20));
  const stepY = Math.max(1, Math.floor(cropH / 20));
  const insetX = Math.max(1, Math.floor(cropW * 0.04));
  const insetY = Math.max(1, Math.floor(cropH * 0.04));

  for (let x = minX; x <= maxX; x += stepX) {
    pushBg(x, minY);
    pushBg(x, Math.min(maxY, minY + insetY));
  }
  for (let y = minY; y <= maxY; y += stepY) {
    pushBg(minX, y);
    pushBg(Math.min(maxX, minX + insetX), y);
    pushBg(maxX, y);
    pushBg(Math.max(minX, maxX - insetX), y);
  }
  // Bottom corners (outside feet/legs)
  for (let x = minX; x <= minX + Math.floor(cropW * 0.16); x += Math.max(1, Math.floor(stepX / 2))) {
    pushBg(x, maxY);
  }
  for (let x = maxX - Math.floor(cropW * 0.16); x <= maxX; x += Math.max(1, Math.floor(stepX / 2))) {
    pushBg(x, maxY);
  }

  borderClusters.sort((a, b) => b.count - a.count);
  const minClusterVotes = Math.max(2, Math.floor(totalBorderSamples * 0.08));

  const coreMinX = minX + Math.floor(cropW * 0.32);
  const coreMaxX = maxX - Math.floor(cropW * 0.32);
  const coreMinY = minY + Math.floor(cropH * 0.18);
  const coreMaxY = maxY - Math.floor(cropH * 0.22);

  // Count how often each border cluster appears inside the center silhouette core
  const coreCounts = new Int32Array(borderClusters.length);
  let totalCoreSamples = 0;
  for (let y = coreMinY; y <= coreMaxY; y += Math.max(1, Math.floor(cropH / 16))) {
    for (let x = coreMinX; x <= coreMaxX; x += Math.max(1, Math.floor(cropW / 16))) {
      const idx = (y * width + x) * 4;
      const c: RgbTriple = { r: rgba[idx], g: rgba[idx + 1], b: rgba[idx + 2] };
      totalCoreSamples++;
      for (let i = 0; i < borderClusters.length; i++) {
        if (rgbDistance(c, borderClusters[i]) < 15) {
          coreCounts[i]++;
        }
      }
    }
  }

  const dominantClusters = borderClusters
    .filter((cl, idx) => {
      if (cl.count < minClusterVotes) return false;
      const borderFreq = cl.count / Math.max(1, totalBorderSamples);
      const coreFreq = coreCounts[idx] / Math.max(1, totalCoreSamples);
      return borderFreq >= 0.55 || coreFreq <= borderFreq * 1.15;
    })
    .slice(0, 6);

  const bgPalette: RgbTriple[] =
    dominantClusters.length > 0 ? dominantClusters : borderClusters.slice(0, 1);

  // 2. Sample central core foreground colors that are distinct from dominant perimeter background
  const fgCorePalette: RgbTriple[] = [];

  const minDistTo = (px: RgbTriple, pal: RgbTriple[]): number => {
    let best = 100;
    for (let i = 0; i < pal.length; i++) {
      const d = rgbDistance(px, pal[i]);
      if (d < best) best = d;
    }
    return best;
  };

  for (let y = coreMinY; y <= coreMaxY; y += Math.max(1, Math.floor(cropH / 16))) {
    for (let x = coreMinX; x <= coreMaxX; x += Math.max(1, Math.floor(cropW / 16))) {
      const idx = (y * width + x) * 4;
      const c: RgbTriple = { r: rgba[idx], g: rgba[idx + 1], b: rgba[idx + 2] };
      if (
        minDistTo(c, bgPalette) > Math.max(10, matteThreshold * 0.45) &&
        !fgCorePalette.some((p) => rgbDistance(p, c) < 11) &&
        fgCorePalette.length < 16
      ) {
        fgCorePalette.push(c);
      }
    }
  }

  const totalPixels = width * height;
  const bgVisited = new Uint8Array(totalPixels);
  const alphaMask = new Uint8ClampedArray(totalPixels);
  for (let y = minY; y <= maxY; y++) {
    const rowOff = y * width;
    for (let x = minX; x <= maxX; x++) {
      alphaMask[rowOff + x] = 255;
    }
  }

  const readRgb = (x: number, y: number): RgbTriple => {
    const idx = (y * width + x) * 4;
    return { r: rgba[idx], g: rgba[idx + 1], b: rgba[idx + 2] };
  };

  const evaluateBg = (px: RgbTriple, neighborRef?: RgbTriple): { isBg: boolean; softAlpha: number } => {
    const dBg = minDistTo(px, bgPalette);
    const dFg = fgCorePalette.length > 0 ? minDistTo(px, fgCorePalette) : 100;
    const closerToBg = fgCorePalette.length === 0 || dBg < dFg * 0.92;

    if (dBg <= matteThreshold * 0.9 && closerToBg) {
      return { isBg: true, softAlpha: 0 };
    }
    if (
      neighborRef &&
      rgbDistance(px, neighborRef) <= Math.max(7, matteThreshold * 0.25) &&
      dBg <= matteThreshold * 1.15 &&
      closerToBg
    ) {
      return { isBg: true, softAlpha: 0 };
    }
    if (dBg <= matteThreshold + 8 && dBg < dFg) {
      return {
        isBg: false,
        softAlpha: Math.round(((dBg - matteThreshold * 0.9) / Math.max(4, matteThreshold * 0.1 + 8)) * 255),
      };
    }
    return { isBg: false, softAlpha: 255 };
  };

  // 3. Border-seeded BFS flood fill inside cropBox
  const queue = new Int32Array(totalPixels);
  let qHead = 0;
  let qTail = 0;

  const trySeed = (x: number, y: number) => {
    if (x < minX || x > maxX || y < minY || y > maxY) return;
    const pIdx = y * width + x;
    if (bgVisited[pIdx]) return;
    const res = evaluateBg(readRgb(x, y));
    if (res.isBg) {
      bgVisited[pIdx] = 1;
      alphaMask[pIdx] = 0;
      queue[qTail++] = pIdx;
    }
  };

  for (let x = minX; x <= maxX; x++) trySeed(x, minY);
  for (let y = minY; y <= maxY; y++) {
    trySeed(minX, y);
    trySeed(maxX, y);
  }
  const bottomEdgeSpan = Math.max(2, Math.floor(cropW * 0.16));
  for (let x = minX; x <= minX + bottomEdgeSpan; x++) trySeed(x, maxY);
  for (let x = maxX - bottomEdgeSpan; x <= maxX; x++) trySeed(x, maxY);

  while (qHead < qTail) {
    const cur = queue[qHead++];
    const cx = cur % width;
    const cy = Math.floor(cur / width);
    const curRgb = readRgb(cx, cy);

    const neighbors = [
      cx > minX ? cur - 1 : -1,
      cx < maxX ? cur + 1 : -1,
      cy > minY ? cur - width : -1,
      cy < maxY ? cur + width : -1,
    ];

    for (let n = 0; n < 4; n++) {
      const nIdx = neighbors[n];
      if (nIdx < 0 || bgVisited[nIdx]) continue;
      const nx = nIdx % width;
      const ny = Math.floor(nIdx / width);
      const res = evaluateBg(readRgb(nx, ny), curRgb);
      if (res.isBg) {
        bgVisited[nIdx] = 1;
        alphaMask[nIdx] = 0;
        queue[qTail++] = nIdx;
      } else if (res.softAlpha < alphaMask[nIdx]) {
        alphaMask[nIdx] = res.softAlpha;
      }
    }
  }

  // 4. Eliminate outer perimeter background islands & clear unambiguous inner wall/sky gaps
  const centerX = minX + cropW * 0.5;
  const centerY = minY + cropH * 0.52;
  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      const pIdx = y * width + x;
      if (alphaMask[pIdx] === 0) continue;
      const px = readRgb(x, y);
      const dBg = minDistTo(px, bgPalette);
      const dFg = fgCorePalette.length > 0 ? minDistTo(px, fgCorePalette) : 100;
      const nx = (x - centerX) / (cropW * 0.5);
      const ny = (y - centerY) / (cropH * 0.5);
      const radial = Math.sqrt(nx * nx + ny * ny);
      if (radial > 0.72 && dBg <= matteThreshold * 0.8 && (fgCorePalette.length === 0 || dBg < dFg * 0.85)) {
        alphaMask[pIdx] = 0;
      } else if (dBg <= matteThreshold * 0.42 && dFg > matteThreshold * 0.85) {
        alphaMask[pIdx] = 0;
      }
    }
  }

  // 5. Apply interactive user keep/erase refine brush strokes
  if (brushStrokes.length > 0) {
    for (const stroke of brushStrokes) {
      const sx = (stroke.xPct / 100) * width;
      const sy = (stroke.yPct / 100) * height;
      const radPx = Math.max(2, (stroke.radiusPct / 100) * Math.min(width, height));
      const rSq = radPx * radPx;
      const bMinX = Math.max(minX, Math.floor(sx - radPx));
      const bMaxX = Math.min(maxX, Math.ceil(sx + radPx));
      const bMinY = Math.max(minY, Math.floor(sy - radPx));
      const bMaxY = Math.min(maxY, Math.ceil(sy + radPx));
      for (let y = bMinY; y <= bMaxY; y++) {
        for (let x = bMinX; x <= bMaxX; x++) {
          const dx = x - sx;
          const dy = y - sy;
          if (dx * dx + dy * dy <= rSq) {
            alphaMask[y * width + x] = stroke.mode === 'keep' ? 255 : 0;
          }
        }
      }
    }
  }

  // 6. Soft silhouette feather pass on boundary pixels
  if (edgeFeatherPx > 0) {
    const feathered = new Uint8ClampedArray(alphaMask);
    const radius = Math.min(4, Math.max(1, Math.round(edgeFeatherPx)));
    for (let y = minY + radius; y <= maxY - radius; y++) {
      for (let x = minX + radius; x <= maxX - radius; x++) {
        const centerA = alphaMask[y * width + x];
        const leftA = alphaMask[y * width + (x - 1)];
        const rightA = alphaMask[y * width + (x + 1)];
        const upA = alphaMask[(y - 1) * width + x];
        const downA = alphaMask[(y + 1) * width + x];
        if (centerA !== leftA || centerA !== rightA || centerA !== upA || centerA !== downA) {
          let sum = 0;
          let cnt = 0;
          for (let oy = -radius; oy <= radius; oy++) {
            for (let ox = -radius; ox <= radius; ox++) {
              sum += alphaMask[(y + oy) * width + (x + ox)];
              cnt++;
            }
          }
          feathered[y * width + x] = Math.round(sum / cnt);
        }
      }
    }
    for (let i = 0; i < totalPixels; i++) {
      out[i * 4 + 3] = feathered[i];
    }
  } else {
    for (let i = 0; i < totalPixels; i++) {
      out[i * 4 + 3] = alphaMask[i];
    }
  }

  return out;
}

/**
 * Browser Canvas runner: loads an image, scales to crisp working buffer, extracts
 * the crop-first border-removed transparent PNG cutout, and returns a Data URL.
 */
export async function extractSmartCutoutPng(
  imageUrl: string,
  config: Pick<SubjectCutoutConfig, 'cropBox' | 'matteThreshold' | 'edgeFeatherPx' | 'brushStrokes'>
): Promise<string> {
  if (typeof document === 'undefined' || !imageUrl) return '';

  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const maxSide = 640;
        const scale = Math.min(1, maxSide / Math.max(img.naturalWidth || 640, img.naturalHeight || 360));
        const w = Math.max(120, Math.round((img.naturalWidth || 640) * scale));
        const h = Math.max(120, Math.round((img.naturalHeight || 360) * scale));

        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) {
          resolve('');
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        const frame = ctx.getImageData(0, 0, w, h);
        const matteRgba = computeCropBorderBackgroundMatte({
          rgba: frame.data,
          width: w,
          height: h,
          cropBox: config.cropBox,
          matteThreshold: config.matteThreshold,
          edgeFeatherPx: config.edgeFeatherPx,
          brushStrokes: config.brushStrokes,
        });
        frame.data.set(matteRgba);
        ctx.putImageData(frame, 0, 0);
        resolve(canvas.toDataURL('image/png'));
      } catch {
        resolve('');
      }
    };
    img.onerror = () => resolve('');
    img.src = imageUrl;
  });
}
