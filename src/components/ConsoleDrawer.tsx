import React, { useEffect, useRef, useState } from 'react';
import { Copy, Trash2, X } from 'lucide-react';
import type { LogEntry } from '../types/launcher';

interface ConsoleDrawerProps {
  open: boolean;
  logs: LogEntry[];
  onClear: () => void;
  onClose: () => void;
}

export const ConsoleDrawer: React.FC<ConsoleDrawerProps> = ({
  open,
  logs,
  onClear,
  onClose,
}) => {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (open && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [logs, open]);

  if (!open) return null;

  const handleCopy = async () => {
    const text = logs.map((l) => `[${l.timestamp}] [${l.level}] ${l.message}`).join('\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard fallback ignored
    }
  };

  return (
    <section
      aria-label="Game Console Logs"
      data-testid="console-drawer"
      className="flex h-52 shrink-0 flex-col border-t border-[#1E1E24] bg-[#0B0B0E]"
    >
      <div className="flex items-center justify-between border-b border-[#1E1E24] px-4 py-2">
        <div className="flex items-center gap-3">
          <h2 className="text-xs font-semibold text-slate-200">
            Live Console Output
          </h2>
          <span className="font-mono text-xs tabular-nums text-slate-500">
            {logs.length} lines
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleCopy}
            className="flex items-center gap-1 rounded border border-[#1E1E24] bg-[#121216] px-2.5 py-1 text-xs text-slate-300 hover:text-white whitespace-nowrap shrink-0"
          >
            <Copy className="h-3 w-3" aria-hidden="true" />
            <span>{copied ? 'Copied' : 'Copy'}</span>
          </button>
          <button
            type="button"
            onClick={onClear}
            className="flex items-center gap-1 rounded border border-[#1E1E24] bg-[#121216] px-2.5 py-1 text-xs text-slate-300 hover:text-white whitespace-nowrap shrink-0"
          >
            <Trash2 className="h-3 w-3" aria-hidden="true" />
            <span>Clear</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close console drawer"
            className="flex h-6 w-6 items-center justify-center rounded text-slate-400 hover:bg-[#1E1E24] hover:text-white"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      <div
        ref={scrollRef}
        className="flex-1 overflow-y-auto px-4 py-2 font-mono text-xs leading-5 text-slate-300"
      >
        {logs.length === 0 ? (
          <p className="text-slate-500">
            Waiting for launch events. Click Launch Game to stream MCLC and JVM logs.
          </p>
        ) : (
          logs.map((entry) => (
            <div key={entry.id} className="flex gap-3 py-0.5">
              <span className="shrink-0 text-slate-600">{entry.timestamp}</span>
              <span
                className={`w-11 shrink-0 ${
                  entry.level === 'WARN'
                    ? 'text-amber-300'
                    : entry.level === 'JVM'
                      ? 'text-sky-300'
                      : 'text-slate-400'
                }`}
              >
                {entry.level}
              </span>
              <span className="break-all text-slate-200">{entry.message}</span>
            </div>
          ))
        )}
      </div>
    </section>
  );
};
