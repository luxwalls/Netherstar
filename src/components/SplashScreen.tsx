import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { NetherStarLogo } from './NetherStarLogo';

interface SplashScreenProps {
  onComplete: () => void;
  standaloneMode?: boolean;
}

const BOOT_STAGES = [
  { progress: 22, label: 'Awakening NetherStar Core...' },
  { progress: 48, label: 'Verifying Java Runtime...' },
  { progress: 76, label: 'Syncing Modrinth...' },
  { progress: 100, label: 'Loading Cosmetics...' },
];

export const SplashScreen: React.FC<SplashScreenProps> = ({
  onComplete,
  standaloneMode = false,
}) => {
  const [stageIndex, setStageIndex] = useState(0);

  useEffect(() => {
    const timers: number[] = [];

    BOOT_STAGES.forEach((_stage, idx) => {
      if (idx === 0) return;
      timers.push(
        window.setTimeout(() => {
          setStageIndex(idx);
        }, idx * 460)
      );
    });

    if (!standaloneMode) {
      timers.push(
        window.setTimeout(() => {
          onComplete();
        }, 2150)
      );
    }

    return () => timers.forEach((t) => window.clearTimeout(t));
  }, [onComplete, standaloneMode]);

  const current = BOOT_STAGES[stageIndex];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#09090B] p-6"
      data-testid="splash-screen"
    >
      <div className="relative flex w-full max-w-[420px] flex-col items-center rounded-2xl border border-[#1E1E24] bg-[#121216] px-8 py-10 nether-glow-card">
        <motion.div
          animate={{ rotate: 360, scale: [1, 1.06, 1] }}
          transition={{
            rotate: { duration: 10, repeat: Infinity, ease: 'linear' },
            scale: { duration: 2.2, repeat: Infinity, ease: 'easeInOut' },
          }}
          className="mb-6 flex h-20 w-20 items-center justify-center rounded-2xl border border-[#1E1E24] bg-[#09090B]"
        >
          <NetherStarLogo size={48} glow />
        </motion.div>

        <h1 className="font-display text-2xl font-semibold tracking-tight nether-shimmer-text">
          NetherStar Launcher
        </h1>

        <p className="mt-2 min-h-[20px] text-sm text-slate-400">
          {current.label}
        </p>

        <div className="mt-6 w-full">
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#1E1E24]">
            <motion.div
              className="h-full rounded-full bg-gradient-to-r from-slate-400 via-white to-slate-300"
              initial={{ width: '10%' }}
              animate={{ width: `${current.progress}%` }}
              transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
            />
          </div>
          <div className="mt-2 flex items-center justify-between text-xs text-slate-500">
            <span>Core Initialization</span>
            <span className="font-mono tabular-nums text-slate-300">{current.progress}%</span>
          </div>
        </div>

        {!standaloneMode && (
          <button
            type="button"
            onClick={onComplete}
            className="mt-6 text-xs font-medium text-slate-500 transition-colors hover:text-slate-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white/50"
          >
            Enter Launcher
          </button>
        )}
      </div>
    </div>
  );
};
