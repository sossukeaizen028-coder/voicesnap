import React, { useEffect, useRef } from 'react';
import WaveSurfer from 'wavesurfer.js';
import RegionsPlugin from 'wavesurfer.js/dist/plugins/regions.esm.js';
import { studioAudio } from '../engines/audioEngine';
import type { VaultBgmPreset, VaultSfxPreset } from '../types/studio';

interface WaveSurferTrackProps {
  trackKind: 'vo' | 'sfx' | 'bgm';
  durationMs: number;
  playheadMs: number;
  pxPerSec: number;
  hasContent: boolean;
  silenceTrimmedGaps?: { startMs: number; endMs: number }[];
  onSeekMs: (ms: number) => void;
  audioSeed?: number;
}

function createProceduralWavBlob(trackKind: 'vo' | 'sfx' | 'bgm', durationMs: number): Blob {
  if (trackKind === 'sfx') {
    const mockSfx: VaultSfxPreset = {
      id: 'ws-sfx',
      name: 'SFX Bed',
      category: 'Whooshes & Sweeps',
      baseCoreSfx: 'swoosh',
      wave: 'triangle',
      durationMs: Math.min(2000, Math.max(400, durationMs)),
      freqStart: 420,
      freqEnd: 1180,
      noiseMix: 0.25,
      filterHz: 1800,
      tags: ['swoosh'],
    };
    const bytes = studioAudio.renderVaultSfxWavBytes(mockSfx);
    return new Blob([bytes.buffer as ArrayBuffer], { type: 'audio/wav' });
  }
  const mockBgm: VaultBgmPreset = {
    id: 'ws-bgm',
    title: trackKind === 'vo' ? 'Voiceover Cadence' : 'Studio BGM',
    genre: trackKind === 'vo' ? 'Tech Explainer' : 'Lo-Fi Chill',
    bpm: trackKind === 'vo' ? 124 : 92,
    durationSec: Math.min(8, Math.max(2, durationMs / 1000)),
    rootHz: trackKind === 'vo' ? 210 : 148,
    intervals: trackKind === 'vo' ? [0, 3, 7, 10] : [0, 2, 5, 7],
    mood: 'Focused',
    wave: 'triangle',
  };
  const bytes = studioAudio.renderVaultBgmWavBytes(mockBgm);
  return new Blob([bytes.buffer as ArrayBuffer], { type: 'audio/wav' });
}

export const WaveSurferTrack: React.FC<WaveSurferTrackProps> = ({
  trackKind,
  durationMs,
  playheadMs,
  pxPerSec,
  hasContent,
  silenceTrimmedGaps = [],
  onSeekMs,
  audioSeed = 0,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const wsRef = useRef<WaveSurfer | null>(null);
  const regionsRef = useRef<ReturnType<typeof RegionsPlugin.create> | null>(null);
  const durationRef = useRef(durationMs);
  durationRef.current = durationMs;

  useEffect(() => {
    const container = containerRef.current;
    if (!container || !hasContent) return;

    const regions = RegionsPlugin.create();
    regionsRef.current = regions;

    const ws = WaveSurfer.create({
      container,
      height: 30,
      waveColor: trackKind === 'vo' ? '#7FE3F0' : trackKind === 'bgm' ? '#3CA8B8' : '#F5B451',
      progressColor: '#F5B451',
      cursorColor: 'transparent',
      cursorWidth: 0,
      barWidth: 2,
      barGap: 1.5,
      barRadius: 2,
      normalize: true,
      interact: true,
      plugins: [regions],
    });

    wsRef.current = ws;

    const blob = createProceduralWavBlob(trackKind, durationMs);
    ws.loadBlob(blob).catch(() => {});

    ws.on('ready', () => {
      try {
        regions.clearRegions();
        const totalSec = Math.max(1, ws.getDuration());
        silenceTrimmedGaps.forEach((gap) => {
          const s = (gap.startMs / Math.max(1, durationRef.current)) * totalSec;
          const e = (gap.endMs / Math.max(1, durationRef.current)) * totalSec;
          if (e > s) {
            regions.addRegion({
              start: s,
              end: e,
              color: 'rgba(255, 77, 87, 0.25)',
              drag: false,
              resize: false,
            });
          }
        });
      } catch {
        // Ignore region errors if component unmounts quickly
      }
    });

    ws.on('interaction', (newTimeSec) => {
      const wsDur = Math.max(0.1, ws.getDuration());
      const pct = newTimeSec / wsDur;
      onSeekMs(Math.round(pct * durationRef.current));
    });

    return () => {
      ws.destroy();
      wsRef.current = null;
      regionsRef.current = null;
    };
  }, [trackKind, hasContent, audioSeed, pxPerSec]);

  useEffect(() => {
    const ws = wsRef.current;
    if (!ws || !hasContent) return;
    const totalDur = Math.max(1, durationMs);
    const pct = Math.max(0, Math.min(1, playheadMs / totalDur));
    try {
      if (ws.getDuration() > 0) {
        ws.seekTo(pct);
      }
    } catch {
      // ignore if still decoding
    }
  }, [playheadMs, durationMs, hasContent]);

  if (!hasContent) {
    return (
      <div className="h-[30px] w-full flex items-center px-3 text-[10px] text-[#7C93A6]/60 font-timecode">
        {trackKind === 'vo'
          ? 'No voiceover audio yet'
          : trackKind === 'sfx'
          ? 'No transition SFX cues yet'
          : 'No background music bed active'}
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      data-testid={`wavesurfer-${trackKind}`}
      className="w-full h-[30px] overflow-hidden cursor-pointer"
    />
  );
};
