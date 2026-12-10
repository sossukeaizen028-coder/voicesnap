import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clampCropBox,
  computeCropBorderBackgroundMatte,
  createDefaultCutoutConfig,
  isBehindTextActiveAtTime,
} from './subjectMatteEngine';

test('clampCropBox constrains ROI bounds cleanly within 0-100%', () => {
  const clamped = clampCropBox({ xPct: -12, yPct: 88, wPct: 80, hPct: 40 });
  assert.equal(clamped.xPct, 0);
  assert.equal(clamped.yPct, 88);
  assert.equal(clamped.wPct, 80);
  assert.equal(clamped.hPct, 12);
});

test('isBehindTextActiveAtTime activates behind-subject typography strictly within configured timestamps', () => {
  const cfg = createDefaultCutoutConfig(2600, 7400);
  cfg.behindText.enabled = true;
  cfg.behindText.text = 'FOCUS';
  cfg.behindText.startMs = 3000;
  cfg.behindText.endMs = 6200;

  assert.equal(isBehindTextActiveAtTime(cfg.behindText, 2900), false);
  assert.equal(isBehindTextActiveAtTime(cfg.behindText, 3000), true);
  assert.equal(isBehindTextActiveAtTime(cfg.behindText, 4800), true);
  assert.equal(isBehindTextActiveAtTime(cfg.behindText, 6200), true);
  assert.equal(isBehindTextActiveAtTime(cfg.behindText, 6250), false);
});

test('computeCropBorderBackgroundMatte removes crop-connected background while keeping center subject solid', () => {
  const width = 20;
  const height = 20;
  const rgba = new Uint8ClampedArray(width * height * 4);

  // Paint uniform gray background (180,180,180) everywhere
  for (let i = 0; i < width * height; i++) {
    rgba[i * 4] = 180;
    rgba[i * 4 + 1] = 180;
    rgba[i * 4 + 2] = 180;
    rgba[i * 4 + 3] = 255;
  }

  // Paint distinct warm subject silhouette in the center (x: 7..12, y: 6..15)
  for (let y = 6; y <= 15; y++) {
    for (let x = 7; x <= 12; x++) {
      const idx = (y * width + x) * 4;
      rgba[idx] = 220;
      rgba[idx + 1] = 75;
      rgba[idx + 2] = 60;
      rgba[idx + 3] = 255;
    }
  }

  // Enclosed white shirt pixel inside subject center (10, 11) — close to bright neutral
  const innerIdx = (11 * width + 10) * 4;
  rgba[innerIdx] = 240;
  rgba[innerIdx + 1] = 240;
  rgba[innerIdx + 2] = 240;

  const out = computeCropBorderBackgroundMatte({
    rgba,
    width,
    height,
    cropBox: { xPct: 20, yPct: 10, wPct: 60, hPct: 80 }, // x:4..15, y:2..17
    matteThreshold: 24,
    edgeFeatherPx: 0,
  });

  // Outside crop should be transparent
  assert.equal(out[(0 * width + 0) * 4 + 3], 0);
  // Gray background inside crop connected to crop border should be removed
  assert.equal(out[(3 * width + 5) * 4 + 3], 0);
  // Center subject pixel must remain fully opaque
  assert.equal(out[(10 * width + 10) * 4 + 3], 255);
  // Enclosed bright interior detail must NOT be punched out by connected flood-fill
  assert.equal(out[(11 * width + 10) * 4 + 3], 255);
});

test('computeCropBorderBackgroundMatte applies interactive keep and erase brush strokes', () => {
  const width = 16;
  const height = 16;
  const rgba = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    rgba[i * 4] = 160;
    rgba[i * 4 + 1] = 160;
    rgba[i * 4 + 2] = 160;
    rgba[i * 4 + 3] = 255;
  }

  const out = computeCropBorderBackgroundMatte({
    rgba,
    width,
    height,
    cropBox: { xPct: 0, yPct: 0, wPct: 100, hPct: 100 },
    matteThreshold: 20,
    edgeFeatherPx: 0,
    brushStrokes: [{ xPct: 50, yPct: 50, radiusPct: 15, mode: 'keep' }],
  });

  // Center brushed pixel should be kept (255) despite matching background gray
  assert.equal(out[(8 * width + 8) * 4 + 3], 255);
  // Corner outside brush should remain transparent (0)
  assert.equal(out[(1 * width + 1) * 4 + 3], 0);
});

test('computeCropBorderBackgroundMatte preserves dark-suited center subject when crop edge has stray dark speck', () => {
  const width = 24;
  const height = 24;
  const rgba = new Uint8ClampedArray(width * height * 4);

  // Light gray wall background (210,210,210)
  for (let i = 0; i < width * height; i++) {
    rgba[i * 4] = 210;
    rgba[i * 4 + 1] = 210;
    rgba[i * 4 + 2] = 210;
    rgba[i * 4 + 3] = 255;
  }

  // Dark charcoal suit silhouette in center (x: 9..14, y: 6..19)
  for (let y = 6; y <= 19; y++) {
    for (let x = 9; x <= 14; x++) {
      const idx = (y * width + x) * 4;
      rgba[idx] = 28;
      rgba[idx + 1] = 30;
      rgba[idx + 2] = 34;
      rgba[idx + 3] = 255;
    }
  }

  // Stray dark speck at crop edge (x: 4, y: 4)
  const speckIdx = (4 * width + 4) * 4;
  rgba[speckIdx] = 24;
  rgba[speckIdx + 1] = 24;
  rgba[speckIdx + 2] = 26;

  const out = computeCropBorderBackgroundMatte({
    rgba,
    width,
    height,
    cropBox: { xPct: 16, yPct: 12, wPct: 68, hPct: 78 },
    matteThreshold: 34,
    edgeFeatherPx: 0,
  });

  // Wall near border removed
  assert.equal(out[(5 * width + 6) * 4 + 3], 0);
  // Dark-suited center silhouette must remain solid 255
  assert.equal(out[(12 * width + 12) * 4 + 3], 255);
});

