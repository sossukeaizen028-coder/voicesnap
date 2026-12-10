import React, { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import {
  Check,
  Film,
  Mic,
  Pause,
  Play,
  Sparkles,
  Wand2,
} from 'lucide-react';
import { MotionConfig, motion } from 'motion/react';
import type { LocalAiBridgeConfig } from '../types/studio';
import { RiveEmblemCanvas } from './RiveEmblemCanvas';
import { VocalSnapLogo } from './VocalSnapLogo';

interface LaunchWizardProps {
  aiBridge: LocalAiBridgeConfig;
  onUpdateAiBridge: (patch: Partial<LocalAiBridgeConfig>) => void;
  onLaunch: (loadSample: boolean) => void;
}

const EXPO_OUT: [number, number, number, number] = [0.22, 1, 0.36, 1];

export const LaunchWizard: React.FC<LaunchWizardProps> = ({
  aiBridge,
  onUpdateAiBridge,
  onLaunch,
}) => {
  const [selectedTier, setSelectedTier] = useState<'lightweight-2b' | 'quality-4b'>('quality-4b');
  const [isLaunching, setIsLaunching] = useState(false);
  const cardRef = useRef<HTMLElement | null>(null);
  const brandRef = useRef<HTMLDivElement | null>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    const tl = gsap.timeline({ defaults: { ease: 'power3.out' } });
    if (brandRef.current) {
      tl.fromTo(brandRef.current, { y: 14, opacity: 0 }, { y: 0, opacity: 1, duration: 0.42 });
    }
    if (cardRef.current) {
      tl.fromTo(
        cardRef.current,
        { y: 18, opacity: 0, scale: 0.98 },
        { y: 0, opacity: 1, scale: 1, duration: 0.46 },
        '-=0.28'
      );
    }
    return () => {
      tl.kill();
    };
  }, []);

  useEffect(() => {
    if (aiBridge.gemmaStatus === 'downloading') {
      timerRef.current = window.setInterval(() => {
        const nextPct = Math.min(100, aiBridge.gemmaProgressPct + 18);
        const done = nextPct >= 100;
        onUpdateAiBridge({
          gemmaProgressPct: nextPct,
          gemmaStatus: done ? 'ready' : 'downloading',
          activeBridge: done ? 'gemma' : aiBridge.activeBridge,
        });
        if (done) {
          setIsLaunching(true);
          window.setTimeout(() => onLaunch(false), 220);
        }
      }, 220);
    }
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
    };
  }, [aiBridge.gemmaStatus, aiBridge.gemmaProgressPct, aiBridge.activeBridge, onUpdateAiBridge, onLaunch]);

  const triggerLaunch = () => {
    setIsLaunching(true);
    window.setTimeout(() => {
      onLaunch(false);
    }, 240);
  };

  const handleDownloadAndLaunch = () => {
    if (aiBridge.gemmaStatus === 'ready') {
      triggerLaunch();
      return;
    }
    onUpdateAiBridge({
      gemmaTier: selectedTier,
      gemmaStatus: 'downloading',
      gemmaProgressPct: 16,
    });
  };

  return (
    <MotionConfig reducedMotion="user" transition={{ duration: 0.24, ease: EXPO_OUT }}>
      <div className="relative h-screen w-full overflow-hidden bg-[#0A0B0D] text-[#EDF4F6] flex flex-col items-center justify-center px-4">
        {/* Ambient Dual-Tone Left Amber-Gold & Right Studio Cyan Glows matching reference */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'radial-gradient(circle at 22% 48%, rgba(245,180,81,0.19), transparent 42%), radial-gradient(circle at 78% 48%, rgba(127,227,240,0.18), transparent 44%), radial-gradient(circle at 50% 24%, rgba(127,227,240,0.08), transparent 36%)',
          }}
        />

        {/* Single-Viewport Entry Composition */}
        <motion.div
          animate={{ opacity: isLaunching ? 0 : 1, y: isLaunching ? -12 : 0, scale: isLaunching ? 0.98 : 1 }}
          transition={{ duration: 0.22, ease: EXPO_OUT }}
          className="relative z-10 w-full max-w-[590px] flex flex-col items-center"
        >
          {/* Top-Center Horizontal Logo + VocalSnap Wordmark */}
          <div ref={brandRef} className="flex items-center justify-center gap-3.5 mb-7">
            <VocalSnapLogo size={58} glow />
            <span className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#EDF4F6]">
              VocalSnap
            </span>
          </div>

          {/* Carbon Slate Card matching Screenshot 1 */}
          <section
            ref={cardRef}
            className="w-full bg-[#14171D]/95 backdrop-blur-md border border-[#252A34] rounded-2xl p-6 sm:p-7 shadow-[0_24px_80px_rgba(0,0,0,0.65)] space-y-5"
          >
            <div className="text-center">
              <h1 className="font-display text-lg sm:text-xl font-bold text-[#EDF4F6]">
                Offline AI Engine (Google Gemma)
              </h1>
              <p className="text-xs text-[#7C93A6] mt-1">
                Optional — all core editing works 100% offline without downloading
              </p>
            </div>

            {/* Side-by-Side Gemma Tiers */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <motion.button
                type="button"
                whileTap={{ scale: 0.98 }}
                onClick={() => setSelectedTier('lightweight-2b')}
                className={`min-h-[44px] p-4 rounded-xl border text-left transition-colors cursor-pointer flex flex-col justify-between gap-3 ${
                  selectedTier === 'lightweight-2b'
                    ? 'bg-[#0A0B0D]/80 border-[#F5B451] shadow-[0_0_20px_rgba(245,180,81,0.14)]'
                    : 'bg-[#0A0B0D]/45 border-[#252A34] hover:border-[#7C93A6]'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#EDF4F6]">Lightweight Fast</span>
                    <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-[#252A34] text-[#EDF4F6]">
                      Fast
                    </span>
                  </div>
                  <p className="text-[11px] text-[#7C93A6] mt-1.5">
                    Fast CPU/Android &amp; Windows
                  </p>
                </div>
                <span className="font-timecode text-xs text-[#7C93A6]">~1.8 GB</span>
              </motion.button>

              <motion.button
                type="button"
                whileTap={{ scale: 0.98 }}
                onClick={() => setSelectedTier('quality-4b')}
                className={`min-h-[44px] p-4 rounded-xl border text-left transition-colors cursor-pointer flex flex-col justify-between gap-3 ${
                  selectedTier === 'quality-4b'
                    ? 'bg-[#0A0B0D]/80 border-[#F5B451] shadow-[0_0_20px_rgba(245,180,81,0.14)]'
                    : 'bg-[#0A0B0D]/45 border-[#252A34] hover:border-[#7C93A6]'
                }`}
              >
                <div>
                  <div className="text-xs font-semibold text-[#F5B451]">High-Quality Studio</div>
                  <p className="text-[11px] text-[#7C93A6] mt-1.5 leading-snug">
                    Deep GPU image generation &amp; vocal isolation
                  </p>
                </div>
                <span className="font-timecode text-xs text-[#7C93A6]">~4.5 GB</span>
              </motion.button>
            </div>

            {/* 4 Concise Capability Chips */}
            <div className="flex flex-wrap sm:flex-nowrap items-center justify-center gap-2 text-[11px] text-[#EDF4F6]">
              {[
                { Icon: Sparkles, title: 'Gap Image Gen' },
                { Icon: Film, title: 'Smart Story Match' },
                { Icon: Mic, title: 'Voice Isolation' },
                { Icon: Wand2, title: 'Auto-Fix Chat' },
              ].map(({ Icon, title }) => (
                <div
                  key={title}
                  className="px-2.5 py-1.5 rounded-full bg-[#0A0B0D]/80 border border-[#252A34] flex items-center justify-center gap-1.5 whitespace-nowrap"
                >
                  <Icon className="w-3 h-3 text-[#7FE3F0] shrink-0" />
                  <span>{title}</span>
                </div>
              ))}
            </div>

            {/* Live Download Progress if triggered */}
            {(aiBridge.gemmaStatus === 'downloading' || aiBridge.gemmaStatus === 'paused') && (
              <div className="p-3 rounded-xl bg-[#0A0B0D] border border-[#252A34] space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#7FE3F0] font-medium">
                    {aiBridge.gemmaStatus === 'paused' ? 'Paused' : 'Preparing Offline Gemma...'}
                  </span>
                  <span className="font-timecode text-[#EDF4F6]">{aiBridge.gemmaProgressPct}%</span>
                </div>
                <div className="h-1.5 w-full bg-[#252A34] rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[#7FE3F0] transition-all duration-200"
                    style={{ width: `${aiBridge.gemmaProgressPct}%` }}
                  />
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateAiBridge({
                        gemmaStatus: aiBridge.gemmaStatus === 'paused' ? 'downloading' : 'paused',
                      })
                    }
                    className="text-[11px] px-2.5 py-1 rounded bg-[#14171D] border border-[#252A34] text-[#EDF4F6] inline-flex items-center gap-1"
                  >
                    {aiBridge.gemmaStatus === 'paused' ? (
                      <Play className="w-3 h-3" />
                    ) : (
                      <Pause className="w-3 h-3" />
                    )}
                    {aiBridge.gemmaStatus === 'paused' ? 'Resume' : 'Pause'}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateAiBridge({
                        gemmaStatus: 'not-downloaded',
                        gemmaProgressPct: 0,
                        gemmaTier: 'none',
                      })
                    }
                    className="text-[11px] px-2 py-1 text-[#7C93A6] hover:text-[#EDF4F6]"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}

            {aiBridge.gemmaStatus === 'ready' && (
              <div className="p-2.5 rounded-lg bg-[#0A0B0D] border border-[#34D399]/50 text-xs text-[#34D399] flex items-center justify-center gap-2">
                <Check className="w-4 h-4" />
                <span>Offline Gemma ready locally</span>
              </div>
            )}

            {/* Primary CTA Row matching Screenshot 1 */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-1">
              <motion.button
                type="button"
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.97 }}
                onClick={handleDownloadAndLaunch}
                className="min-h-[44px] w-full sm:w-auto px-7 py-2.5 rounded-full bg-[#F5B451] text-[#0A0B0D] text-xs font-semibold hover:bg-[#f7c26d] shadow-[0_0_24px_rgba(245,180,81,0.28)] whitespace-nowrap cursor-pointer"
              >
                {aiBridge.gemmaStatus === 'ready' ? 'Launch Studio' : 'Download & Launch'}
              </motion.button>

              <button
                type="button"
                onClick={triggerLaunch}
                className="min-h-[44px] px-4 py-2 text-xs font-medium text-[#EDF4F6] hover:text-[#7FE3F0] transition-colors whitespace-nowrap cursor-pointer"
              >
                Skip &amp; Continue Offline
              </button>
            </div>
          </section>
        </motion.div>

        {/* Bottom-Right Magnetic Interactive Launch Emblem */}
        <div className="absolute bottom-6 right-6 z-20">
          <RiveEmblemCanvas
            size={54}
            onActivate={triggerLaunch}
            ariaLabel="Launch Studio Quick Emblem"
          />
        </div>
      </div>
    </MotionConfig>
  );
};
