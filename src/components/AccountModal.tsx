import React, { useState } from 'react';
import { Check, KeyRound, ShieldCheck, UserPlus, X } from 'lucide-react';
import type { AccountProfile } from '../types/launcher';
import { validateOfflineUsername } from '../utils/launcherLogic';

interface AccountModalProps {
  open: boolean;
  accounts: AccountProfile[];
  activeAccountId: string;
  onSelectAccount: (id: string) => void;
  onAddAccount: (account: AccountProfile) => void;
  onClose: () => void;
}

export const AccountModal: React.FC<AccountModalProps> = ({
  open,
  accounts,
  activeAccountId,
  onSelectAccount,
  onAddAccount,
  onClose,
}) => {
  const [offlineName, setOfflineName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [msLoading, setMsLoading] = useState(false);

  if (!open) return null;

  const handleMicrosoftLogin = async () => {
    setMsLoading(true);
    setError(null);
    try {
      if (window.netherstar?.isDesktop) {
        const result = await window.netherstar.loginMicrosoft();
        onAddAccount({
          id: `ms-${result.uuid || Date.now()}`,
          mode: 'microsoft',
          username: result.username,
          uuid: result.uuid,
          mcToken: result.mcToken,
        });
        onClose();
      } else {
        await new Promise((r) => setTimeout(r, 550));
        onAddAccount({
          id: `ms-demo-${Date.now()}`,
          mode: 'microsoft',
          username: 'NetherStarPro',
          uuid: '8c1e9f24-8f30-4f78-b6be-991a0a2a4c01',
        });
        onClose();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Microsoft authentication cancelled');
    } finally {
      setMsLoading(false);
    }
  };

  const handleOfflineSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const check = validateOfflineUsername(offlineName);
    if (!check.valid) {
      setError(check.error || 'Invalid username');
      return;
    }
    setError(null);

    if (window.netherstar?.isDesktop) {
      const result = await window.netherstar.loginOffline(check.cleaned);
      onAddAccount({
        id: `offline-${check.cleaned.toLowerCase()}`,
        mode: 'offline',
        username: result.username,
        uuid: result.uuid,
      });
    } else {
      onAddAccount({
        id: `offline-${check.cleaned.toLowerCase()}`,
        mode: 'offline',
        username: check.cleaned,
        uuid: `offline-${check.cleaned.toLowerCase()}`,
      });
    }
    setOfflineName('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="account-modal-title"
    >
      <div className="w-full max-w-md rounded-2xl border border-[#1E1E24] bg-[#121216] p-6 nether-glow-card">
        <div className="flex items-center justify-between border-b border-[#1E1E24] pb-4">
          <h2 id="account-modal-title" className="font-display text-lg font-bold text-[#F8FAFC]">
            Account Manager
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close account manager"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-[#1E1E24] hover:text-white"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Saved Profiles */}
        <div className="mt-4 space-y-2">
          <p className="text-xs font-medium text-slate-400">Saved Profiles</p>
          {accounts.map((acc) => {
            const active = acc.id === activeAccountId;
            return (
              <button
                key={acc.id}
                type="button"
                onClick={() => {
                  onSelectAccount(acc.id);
                  onClose();
                }}
                className={`flex w-full items-center justify-between rounded-lg border px-3.5 py-2.5 text-left transition-colors ${
                  active
                    ? 'border-white/35 bg-[#1B1B22]'
                    : 'border-[#1E1E24] bg-[#09090B] hover:border-slate-700'
                }`}
              >
                <div>
                  <p className="text-sm font-semibold text-white">{acc.username}</p>
                  <p className="text-xs text-slate-400">
                    {acc.mode === 'microsoft' ? 'Microsoft OAuth (MSMC)' : 'Offline Username Mode'}
                  </p>
                </div>
                {active && <Check className="h-4 w-4 text-white" aria-hidden="true" />}
              </button>
            );
          })}
        </div>

        {/* Microsoft OAuth */}
        <div className="mt-5 border-t border-[#1E1E24] pt-5">
          <button
            type="button"
            onClick={handleMicrosoftLogin}
            disabled={msLoading}
            className="nether-cta-glint flex w-full items-center justify-center gap-2 rounded-lg bg-[#F8FAFC] px-4 py-2.5 text-sm font-bold text-[#09090B] hover:bg-white disabled:opacity-60"
          >
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            <span>{msLoading ? 'Opening Microsoft Login...' : 'Sign in with Microsoft'}</span>
          </button>
        </div>

        {/* Offline Username Mode */}
        <form onSubmit={handleOfflineSubmit} className="mt-5 border-t border-[#1E1E24] pt-5">
          <label htmlFor="offline-username" className="flex items-center gap-1.5 text-xs font-medium text-slate-300">
            <KeyRound className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
            <span>Add Offline Username</span>
          </label>
          <div className="mt-2 flex gap-2">
            <input
              id="offline-username"
              type="text"
              value={offlineName}
              onChange={(e) => setOfflineName(e.target.value)}
              placeholder="e.g. ObsidianSteve"
              maxLength={16}
              className="flex-1 rounded-lg border border-[#1E1E24] bg-[#09090B] px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-slate-500 focus:outline-none"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#1E1E24] bg-[#09090B] px-4 py-2 text-xs font-semibold text-white hover:border-slate-600 whitespace-nowrap shrink-0"
            >
              <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Play Offline</span>
            </button>
          </div>
          {error && (
            <p className="mt-2 text-xs text-red-400" role="alert">
              {error}
            </p>
          )}
        </form>
      </div>
    </div>
  );
};
