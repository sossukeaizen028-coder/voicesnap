import {
  encodePcm16Wav,
  synthesizeBgmSamples,
  synthesizeSfxSamples,
} from '../data/megaAssetVault';
import type {
  AudioTrackState,
  SfxType,
  VaultBgmPreset,
  VaultSfxPreset,
} from '../types/studio';

class OfflineStudioAudioEngine {
  private ctx: AudioContext | null = null;
  private activeBgmSource: AudioBufferSourceNode | null = null;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  /**
   * 100% offline synthesized transition SFX (Soft Pop, Swoosh, Zoom Whoosh, Bass Pulse, Game Coin)
   * Respects Solo Voiceover / Mute Voiceover monitoring modes and SFX fader gain.
   */
  playTransitionSfx(sfx: SfxType, audioState: AudioTrackState) {
    if (sfx === 'none') return;
    if (audioState.monitorMode === 'solo-vo') return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const vol = Math.max(0.02, Math.min(1, audioState.sfxVolume * 0.45));
    const gain = ctx.createGain();
    gain.connect(ctx.destination);

    if (sfx === 'soft-pop' || sfx === 'ui-click') {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(sfx === 'soft-pop' ? 520 : 760, now);
      osc.frequency.exponentialRampToValueAtTime(sfx === 'soft-pop' ? 190 : 320, now + 0.08);
      gain.gain.setValueAtTime(vol, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
      osc.connect(gain);
      osc.start(now);
      osc.stop(now + 0.1);
      return;
    }

    if (sfx === 'bass-pulse') {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(115, now);
      osc.frequency.exponentialRampToValueAtTime(42, now + 0.24);
      gain.gain.setValueAtTime(vol * 1.1, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
      osc.connect(gain);
      osc.start(now);
      osc.stop(now + 0.27);
      return;
    }

    if (sfx === 'game-coin') {
      const osc = ctx.createOscillator();
      osc.type = 'square';
      osc.frequency.setValueAtTime(987, now);
      osc.frequency.setValueAtTime(1318, now + 0.07);
      gain.gain.setValueAtTime(vol * 0.35, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      osc.connect(gain);
      osc.start(now);
      osc.stop(now + 0.23);
      return;
    }

    // Swoosh / Zoom Whoosh filtered noise burst
    const bufferSize = Math.floor(ctx.sampleRate * 0.28);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const channel = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      channel[i] = (Math.random() * 2 - 1) * Math.sin((i / bufferSize) * Math.PI);
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = sfx === 'zoom-whoosh' ? 2.8 : 1.6;
    filter.frequency.setValueAtTime(sfx === 'zoom-whoosh' ? 220 : 480, now);
    filter.frequency.exponentialRampToValueAtTime(sfx === 'zoom-whoosh' ? 1650 : 2100, now + 0.22);

    gain.gain.setValueAtTime(vol * 0.75, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.27);

    noise.connect(filter);
    filter.connect(gain);
    noise.start(now);
  }

  playVaultSfx(preset: VaultSfxPreset, audioState: AudioTrackState) {
    if (audioState.monitorMode === 'solo-vo') return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const sampleRate = 22050;
    const samples = synthesizeSfxSamples(preset, sampleRate);
    const buffer = ctx.createBuffer(1, samples.length, sampleRate);
    buffer.getChannelData(0).set(samples);

    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = Math.max(200, Math.min(8000, preset.filterHz));

    const gain = ctx.createGain();
    gain.gain.value = Math.max(0.05, Math.min(1, audioState.sfxVolume * 0.75));

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start();
  }

  stopBgmPreview() {
    if (this.activeBgmSource) {
      try {
        this.activeBgmSource.stop();
      } catch {
        // already stopped
      }
      this.activeBgmSource = null;
    }
  }

  playVaultBgmPreview(preset: VaultBgmPreset, audioState: AudioTrackState) {
    this.stopBgmPreview();
    if (audioState.monitorMode === 'solo-vo') return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const sampleRate = 22050;
    const samples = synthesizeBgmSamples(preset, 4, sampleRate);
    const buffer = ctx.createBuffer(1, samples.length, sampleRate);
    buffer.getChannelData(0).set(samples);

    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;

    const gain = ctx.createGain();
    gain.gain.value = Math.max(0.04, Math.min(0.65, audioState.bgmVolume * 0.5));

    src.connect(gain);
    gain.connect(ctx.destination);
    src.start();
    this.activeBgmSource = src;
  }

  renderVaultSfxWavBytes(preset: VaultSfxPreset): Uint8Array {
    const samples = synthesizeSfxSamples(preset, 22050);
    return encodePcm16Wav(samples, 22050);
  }

  renderVaultBgmWavBytes(preset: VaultBgmPreset): Uint8Array {
    const samples = synthesizeBgmSamples(preset, preset.durationSec, 22050);
    return encodePcm16Wav(samples, 22050);
  }

  downloadVaultSfxWav(preset: VaultSfxPreset) {
    if (typeof document === 'undefined') return;
    const wavBytes = this.renderVaultSfxWavBytes(preset);
    const blob = new Blob([wavBytes.buffer as ArrayBuffer], { type: 'audio/wav' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${preset.id}-${preset.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.wav`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  downloadVaultBgmWav(preset: VaultBgmPreset) {
    if (typeof document === 'undefined') return;
    const wavBytes = this.renderVaultBgmWavBytes(preset);
    const blob = new Blob([wavBytes.buffer as ArrayBuffer], { type: 'audio/wav' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${preset.id}-${preset.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.wav`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  /**
   * Plays a gentle offline vocal cadence cue when previewing a Voiceover line without an external mic file.
   */
  playVoCadenceCue(audioState: AudioTrackState) {
    if (audioState.monitorMode === 'mute-vo') return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.exponentialRampToValueAtTime(290, now + 0.12);
    gain.gain.setValueAtTime(Math.min(0.14, audioState.voVolume * 0.08), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.15);
  }
}

export const studioAudio = new OfflineStudioAudioEngine();
