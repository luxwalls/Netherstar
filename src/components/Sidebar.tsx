import React from 'react';
import { Compass, Cpu, Play, Shirt, UserCheck } from 'lucide-react';
import type { AccountProfile, GameInstance, NavTab } from '../types/launcher';

interface SidebarProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  activeInstance: GameInstance;
  activeAccount: AccountProfile;
  equippedSkinName: string;
  onOpenAccountModal: () => void;
}

const NAV_ITEMS: Array<{
  id: NavTab;
  label: string;
  mobileLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'play', label: 'Play', mobileLabel: 'Play', icon: Play },
  { id: 'modrinth', label: 'Modrinth', mobileLabel: 'Modrinth', icon: Compass },
  { id: 'wardrobe', label: 'Wardrobe', mobileLabel: 'Wardrobe', icon: Shirt },
  { id: 'runtime', label: 'Runtime & Build', mobileLabel: 'Build', icon: Cpu },
];

export const MobileNavStrip: React.FC<{
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
}> = ({ activeTab, onSelectTab }) => (
  <nav
    aria-label="Mobile launcher navigation"
    className="grid grid-cols-4 gap-1 border-b border-[#1E1E24] bg-[#0C0C10] p-1.5 md:hidden shrink-0"
  >
    {NAV_ITEMS.map((item) => {
      const Icon = item.icon;
      const active = activeTab === item.id;
      return (
        <button
          key={item.id}
          type="button"
          onClick={() => onSelectTab(item.id)}
          className={`flex items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
            active
              ? 'bg-[#17171D] text-[#F8FAFC] border border-[#2A2A34]'
              : 'text-slate-400 border border-transparent hover:text-slate-200'
          }`}
        >
          <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{item.mobileLabel}</span>
        </button>
      );
    })}
  </nav>
);

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  onSelectTab,
  activeInstance,
  activeAccount,
  equippedSkinName,
  onOpenAccountModal,
}) => {
  return (
    <aside className="hidden w-56 shrink-0 flex-col justify-between border-r border-[#1E1E24] bg-[#0C0C10] p-4 md:flex">
      <div className="space-y-6">
        <nav aria-label="Launcher navigation" className="space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#17171D] text-[#F8FAFC] border border-[#2A2A34]'
                    : 'text-slate-400 border border-transparent hover:bg-[#121216] hover:text-slate-200'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="border-t border-[#1E1E24] pt-4">
          <p className="text-xs font-medium text-slate-500">Active Profile</p>
          <p className="mt-1 truncate text-sm font-semibold text-slate-100">
            {activeInstance.name}
          </p>
          <p className="mt-0.5 text-xs text-slate-400 font-mono tabular-nums">
            {activeInstance.mcVersion} · {activeInstance.loader}
          </p>
          <p className="mt-1 truncate text-xs text-slate-500">
            Skin: {equippedSkinName}
          </p>
        </div>
      </div>

      <div className="border-t border-[#1E1E24] pt-4">
        <button
          type="button"
          onClick={onOpenAccountModal}
          className="flex w-full items-center justify-between rounded-lg border border-[#1E1E24] bg-[#121216] px-3 py-2.5 text-left transition-colors hover:border-slate-700"
        >
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-slate-100">
              {activeAccount.username}
            </p>
            <p className="text-xs text-slate-400">
              {activeAccount.mode === 'microsoft' ? 'Microsoft Account' : 'Offline Mode'}
            </p>
          </div>
          <UserCheck className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
        </button>
      </div>
    </aside>
  );
};
