import React from 'react';
import { Minus, Square, Terminal, User, X } from 'lucide-react';
import type { AccountProfile } from '../types/launcher';
import { NetherStarLogo } from './NetherStarLogo';

interface TitleBarProps {
  activeAccount: AccountProfile;
  consoleOpen: boolean;
  isCompact: boolean;
  onToggleConsole: () => void;
  onOpenAccountModal: () => void;
  onMinimize: () => void;
  onMaximize: () => void;
  onClose: () => void;
}

export const TitleBar: React.FC<TitleBarProps> = ({
  activeAccount,
  consoleOpen,
  isCompact,
  onToggleConsole,
  onOpenAccountModal,
  onMinimize,
  onMaximize,
  onClose,
}) => {
  return (
    <header className="drag-region flex h-11 shrink-0 items-center justify-between gap-2 border-b border-[#1E1E24] bg-[#0B0B0E] px-3 sm:px-4 select-none">
      <div className="flex items-center gap-2 shrink-0">
        <NetherStarLogo size={20} glow />
        <span className="font-display text-sm font-semibold tracking-tight whitespace-nowrap nether-shimmer-text">
          NetherStar
        </span>
        <span className="hidden sm:inline font-display text-sm font-semibold tracking-tight whitespace-nowrap nether-shimmer-text">
          Launcher
        </span>
      </div>

      <div className="no-drag flex items-center gap-1.5 sm:gap-2 shrink-0">
        <button
          type="button"
          onClick={onToggleConsole}
          aria-expanded={consoleOpen}
          className={`flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
            consoleOpen
              ? 'border-white/25 bg-white/10 text-white'
              : 'border-[#1E1E24] bg-[#121216] text-slate-300 hover:border-slate-700 hover:text-white'
          }`}
        >
          <Terminal className="h-3.5 w-3.5" aria-hidden="true" />
          <span className="hidden sm:inline">Console</span>
        </button>

        <button
          type="button"
          onClick={onOpenAccountModal}
          className="flex max-w-[130px] items-center gap-1.5 rounded-md border border-[#1E1E24] bg-[#121216] px-2.5 py-1 text-xs font-medium text-slate-200 transition-colors hover:border-slate-700 hover:text-white whitespace-nowrap shrink-0"
        >
          <User className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
          <span className="truncate">{activeAccount.username}</span>
        </button>

        <div className="ml-1 hidden items-center gap-1 border-l border-[#1E1E24] pl-2 sm:flex">
          <button
            type="button"
            onClick={onMinimize}
            aria-label="Minimize window"
            title="Minimize window"
            className="flex h-7 w-7 items-center justify-center rounded text-slate-400 transition-colors hover:bg-[#1E1E24] hover:text-white"
          >
            <Minus className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={onMaximize}
            aria-label={isCompact ? 'Restore window' : 'Maximize window'}
            title={isCompact ? 'Restore window' : 'Maximize window'}
            className="flex h-7 w-7 items-center justify-center rounded text-slate-400 transition-colors hover:bg-[#1E1E24] hover:text-white"
          >
            <Square className="h-3 w-3" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close window"
            title="Close window"
            className="flex h-7 w-7 items-center justify-center rounded text-slate-400 transition-colors hover:bg-red-500/20 hover:text-red-300"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </header>
  );
};
