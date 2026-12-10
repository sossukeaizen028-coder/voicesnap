import test from 'node:test';
import assert from 'node:assert/strict';
import { createSampleProject } from '../data/sampleProject';
import {
  buildRawSegmentsFromFiles,
  condenseStorySegmentsToProject,
  createSampleFullDayRawSegments,
} from './storyCondenserEngine';

test('condenseStorySegmentsToProject matches exact 8, 10, 20, and custom minute targets chronologically', () => {
  const base = createSampleProject();
  const raw = createSampleFullDayRawSegments();

  for (const targetMin of [8, 10, 20, 14]) {
    const res = condenseStorySegmentsToProject(base, raw, targetMin);
    const lastClip = res.project.clips[res.project.clips.length - 1];
    assert.equal(lastClip.endMs, targetMin * 60 * 1000, `Expected ${targetMin} min total endMs`);
    assert.equal(res.summary.targetDurationMs, targetMin * 60 * 1000);
    assert.ok(res.summary.chapterCounts.Morning >= 1, 'Preserves Morning arc');
    assert.ok(res.summary.chapterCounts.Afternoon >= 1, 'Preserves Afternoon arc');
    assert.ok(res.summary.chapterCounts.Evening >= 1, 'Preserves Evening arc');
    assert.ok(res.summary.deadAirRemovedMs > 0, 'Removes raw dead air');

    // Verify chronological order Morning -> Afternoon -> Evening
    const chapters = res.project.clips.map((c) =>
      c.title.includes('AM') || c.title.startsWith('Morning')
        ? 0
        : c.title.includes('PM') && !c.title.startsWith('06:') && !c.title.startsWith('09:')
        ? 1
        : 2
    );
    for (let i = 1; i < chapters.length; i++) {
      assert.ok(chapters[i] >= chapters[i - 1], 'Clips stay strictly chronological');
    }
  }
});

test('buildRawSegmentsFromFiles assigns Morning, Afternoon, Evening chapters from uploaded recordings', () => {
  const segs = buildRawSegmentsFromFiles([
    { name: 'morning_coffee_0700am.mp4', sizeBytes: 420_000_000 },
    { name: 'afternoon_workshop.mp4', sizeBytes: 510_000_000 },
    { name: 'evening_sunset_outro.mp4', sizeBytes: 380_000_000 },
  ]);
  assert.equal(segs.length, 3);
  assert.equal(segs[0].chapter, 'Morning');
  assert.equal(segs[1].chapter, 'Afternoon');
  assert.equal(segs[2].chapter, 'Evening');
});
