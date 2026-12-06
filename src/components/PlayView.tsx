import React, { useState } from 'react';
import { FolderOpen, Gauge, Layers, Play, Plus, Trash2, Zap } from 'lucide-react';
import type {
  AccountProfile,
  GameInstance,
  LaunchState,
  LoaderType,
  McVersionEntry,
  NavTab,
  PerformanceMode,
} from '../types/launcher';
import {
  POTATO_FPS_MOD_PACK,
  computeJvmArgs,
  getPerformancePreset,
  getRecommendedJavaMajor,
} from '../utils/launcherLogic';
import { NetherStarLogo } from './NetherStarLogo';

interface PlayViewProps {
  instances: GameInstance[];
  activeInstance: GameInstance;
  versions: McVersionEntry[];
  fabricSupported: string[];
  activeAccount: AccountProfile;
  equippedSkinName: string;
  equippedCapeName: string | null;
  launchState: LaunchState;
  launchProgress: number;
  launchStageLabel: string;
  installingPotatoPack: boolean;
  onSelectInstance: (id: string) => void;
  onCreateInstance: (name: string, mcVersion: string, loader: LoaderType) => void;
  onUpdateInstance: (patch: Partial<GameInstance>) => void;
  onInstallPotatoPack: () => void;
  onRemoveInstalledItem: (itemId: string) => void;
  onLaunch: () => void;
  onNavigate: (tab: NavTab) => void;
  onOpenConsole: () => void;
}

const LOADERS: Array<{ id: LoaderType; label: string }> = [
  { id: 'vanilla', label: 'Vanilla' },
  { id: 'fabric', label: 'Fabric' },
  { id: 'forge', label: 'Forge' },
];

const PERFORMANCE_MODES: Array<{ id: PerformanceMode; label: string }> = [
  { id: 'potato', label: 'Potato FPS Boost' },
  { id: 'balanced', label: 'Balanced' },
  { id: 'quality', label: 'Quality' },
];

export const PlayView: React.FC<PlayViewProps> = ({
  instances,
  activeInstance,
  versions,
  fabricSupported,
  activeAccount,
  equippedSkinName,
  equippedCapeName,
  launchState,
  launchProgress,
  launchStageLabel,
  installingPotatoPack,
  onSelectInstance,
  onCreateInstance,
  onUpdateInstance,
  onInstallPotatoPack,
  onRemoveInstalledItem,
  onLaunch,
  onNavigate,
  onOpenConsole,
}) => {
  const [showSnapshots, setShowSnapshots] = useState(false);
  const [creatingInstance, setCreatingInstance] = useState(false);
  const [newName, setNewName] = useState('');
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  const filteredVersions = versions.filter((v) => {
    if (!showSnapshots && v.type !== 'release') return false;
    if (activeInstance.loader === 'fabric' && fabricSupported.length > 0) {
      return fabricSupported.includes(v.id);
    }
    return true;
  });

  const visibleVersions = filteredVersions.some((v) => v.id === activeInstance.mcVersion)
    ? filteredVersions
    : [
        { id: activeInstance.mcVersion, type: 'release', releaseTime: '' },
        ...filteredVersions,
      ];

  const perfMode: PerformanceMode = activeInstance.performanceMode || 'balanced';
  const perfPreset = getPerformancePreset(perfMode);
  const jvmArgs = computeJvmArgs(activeInstance.ramGb, activeInstance.loader, perfMode);
  const recommendedJava = getRecommendedJavaMajor(activeInstance.mcVersion);
  const isBusy = launchState !== 'idle' && launchState !== 'running';

  const installedIds = new Set(activeInstance.installedItems.map((i) => i.projectId));
  const potatoModsInstalledCount = POTATO_FPS_MOD_PACK.filter((m) =>
    installedIds.has(m.projectId)
  ).length;
  const allPotatoModsInstalled = potatoModsInstalledCount === POTATO_FPS_MOD_PACK.length;

  const handleSelectPerformanceMode = (mode: PerformanceMode) => {
    const preset = getPerformancePreset(mode);
    onUpdateInstance({
      performanceMode: mode,
      ramGb: mode === 'potato' ? Math.min(activeInstance.ramGb, preset.recommendedRamGb) : activeInstance.ramGb,
    });
  };

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newName.trim();
    if (!cleaned) return;
    onCreateInstance(cleaned, activeInstance.mcVersion, activeInstance.loader);
    setNewName('');
    setCreatingInstance(false);
  };

  return (
    <div className="space-y-6">
      {/* Hero Launchpad */}
      <section className="relative overflow-hidden rounded-xl border border-[#1E1E24] bg-[#121216]">
        {!heroImgFailed && (
          <img
            src="/src/assets/images/netherstar_obsidian_hero_1796403838872.jpg"
            alt="Obsidian chamber with glowing Nether Star monument"
            referrerPolicy="no-referrer"
            onError={() => setHeroImgFailed(true)}
            className="absolute inset-0 h-full w-full object-cover object-center opacity-80"
          />
        )}
        <div
          className="absolute inset-0 bg-gradient-to-r from-[#09090B]/95 via-[#09090B]/65 to-[#09090B]/30"
          aria-hidden="true"
        />

        <div className="relative z-10 flex flex-col justify-between gap-8 p-6 lg:flex-row lg:items-end lg:p-8">
          <div className="max-w-xl space-y-3">
            <div className="flex items-center gap-2.5 text-xs font-medium text-slate-300">
              <NetherStarLogo size={16} glow={false} />
              <span>Ready to Launch</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">Java {recommendedJava} Recommended</span>
            </div>

            <h1 className="font-display text-3xl font-bold tracking-tight text-[#F8FAFC] sm:text-4xl nether-shimmer-text">
              {activeInstance.name}
            </h1>

            <p className="text-sm text-slate-300">
              Playing as <span className="font-semibold text-white">{activeAccount.username}</span>
              <span className="mx-2 text-slate-500" aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">Minecraft {activeInstance.mcVersion}</span>
              <span className="mx-2 text-slate-500" aria-hidden="true">·</span>
              <span className="capitalize">{activeInstance.loader}</span>
              <span className="mx-2 text-slate-500" aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{activeInstance.ramGb} GB RAM</span>
              {perfMode === 'potato' && (
                <>
                  <span className="mx-2 text-slate-500" aria-hidden="true">·</span>
                  <span className="whitespace-nowrap font-medium text-emerald-300">Potato FPS Boost</span>
                </>
              )}
            </p>
          </div>

          <div className="flex flex-col items-stretch gap-3 sm:items-end">
            <button
              type="button"
              onClick={onLaunch}
              disabled={isBusy}
              data-testid="launch-game-btn"
              className="nether-cta-glint inline-flex items-center justify-center gap-2.5 rounded-lg bg-[#F8FAFC] px-8 py-3.5 text-sm font-bold text-[#09090B] transition-transform hover:bg-white active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              <Play className="h-4 w-4 fill-current" aria-hidden="true" />
              <span>
                {launchState === 'idle'
                  ? 'Launch Game'
                  : launchState === 'running'
                    ? 'Game Running — Relaunch'
                    : launchStageLabel}
              </span>
            </button>

            <div className="flex items-center gap-4 text-xs text-slate-300">
              <span>Skin: {equippedSkinName}</span>
              {equippedCapeName && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>Cape: {equippedCapeName}</span>
                </>
              )}
            </div>
          </div>
        </div>

        {(launchState !== 'idle' || launchProgress > 0) && (
          <div className="relative z-10 border-t border-[#1E1E24] bg-[#09090B]/90 px-6 py-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-slate-200">{launchStageLabel}</span>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={onOpenConsole}
                  className="text-slate-400 underline-offset-2 hover:text-white hover:underline"
                >
                  View Logs
                </button>
                <span className="font-mono tabular-nums text-slate-300">{launchProgress}%</span>
              </div>
            </div>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#1E1E24]">
              <div
                className="h-full rounded-full bg-gradient-to-r from-slate-400 via-white to-slate-200 transition-all duration-300"
                style={{ width: `${launchProgress}%` }}
              />
            </div>
          </div>
        )}
      </section>

      {/* Configuration Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Version & Modloader Card */}
        <section className="rounded-xl border border-[#1E1E24] bg-[#121216] p-6">
          <div className="flex items-center justify-between gap-4">
            <h2 className="font-display text-lg font-semibold text-[#F8FAFC]">
              Instance &amp; Version
            </h2>
            <button
              type="button"
              onClick={() => setCreatingInstance((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#1E1E24] bg-[#09090B] px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:border-slate-700 hover:text-white whitespace-nowrap shrink-0"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>New Instance</span>
            </button>
          </div>

          {creatingInstance && (
            <form onSubmit={handleCreateSubmit} className="mt-4 flex gap-2 border-b border-[#1E1E24] pb-4">
              <label htmlFor="new-instance-name" className="sr-only">
                New instance name
              </label>
              <input
                id="new-instance-name"
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="e.g. Obsidian SMP 1.21"
                className="flex-1 rounded-md border border-[#1E1E24] bg-[#09090B] px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-slate-500 focus:outline-none"
              />
              <button
                type="submit"
                className="rounded-md bg-[#F8FAFC] px-4 py-2 text-xs font-semibold text-[#09090B] hover:bg-white whitespace-nowrap shrink-0"
              >
                Create
              </button>
            </form>
          )}

          <div className="mt-5 space-y-4">
            <div>
              <label htmlFor="instance-select" className="block text-xs font-medium text-slate-400">
                Active Instance
              </label>
              <select
                id="instance-select"
                value={activeInstance.id}
                onChange={(e) => onSelectInstance(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-[#1E1E24] bg-[#09090B] px-3 py-2.5 text-sm text-slate-100 focus:border-slate-500 focus:outline-none"
              >
                {instances.map((inst) => (
                  <option key={inst.id} value={inst.id}>
                    {inst.name} ({inst.mcVersion} · {inst.loader})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <span className="block text-xs font-medium text-slate-400">Mod Loader</span>
              <div className="mt-1.5 grid grid-cols-3 gap-1.5 rounded-lg bg-[#09090B] p-1">
                {LOADERS.map((loader) => {
                  const selected = activeInstance.loader === loader.id;
                  return (
                    <button
                      key={loader.id}
                      type="button"
                      onClick={() => onUpdateInstance({ loader: loader.id })}
                      className={`rounded-md px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                        selected
                          ? 'bg-[#1E1E24] text-[#F8FAFC]'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {loader.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between">
                <label htmlFor="mc-version-select" className="text-xs font-medium text-slate-400">
                  Minecraft Version
                </label>
                <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-400">
                  <input
                    type="checkbox"
                    checked={showSnapshots}
                    onChange={(e) => setShowSnapshots(e.target.checked)}
                    className="h-3.5 w-3.5 rounded border-[#1E1E24] bg-[#09090B] accent-white"
                  />
                  <span>Show Snapshots</span>
                </label>
              </div>
              <select
                id="mc-version-select"
                value={activeInstance.mcVersion}
                onChange={(e) => onUpdateInstance({ mcVersion: e.target.value })}
                className="mt-1.5 w-full rounded-lg border border-[#1E1E24] bg-[#09090B] px-3 py-2.5 font-mono text-sm text-slate-100 focus:border-slate-500 focus:outline-none"
              >
                {visibleVersions.map((ver) => (
                  <option key={ver.id} value={ver.id}>
                    {ver.id} ({ver.type})
                  </option>
                ))}
              </select>
            </div>
          </div>
        </section>

        {/* RAM, Performance Profile & JVM Allocation Card */}
        <section className="rounded-xl border border-[#1E1E24] bg-[#121216] p-6">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-[#F8FAFC]">
              Performance &amp; JVM Tuning
            </h2>
            <span className="font-mono text-sm font-semibold tabular-nums text-[#F8FAFC]">
              {activeInstance.ramGb} GB ({activeInstance.ramGb * 1024} MB)
            </span>
          </div>

          <div className="mt-4">
            <span className="flex items-center gap-1.5 text-xs font-medium text-slate-400">
              <Gauge className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Performance Profile</span>
            </span>
            <div className="mt-1.5 grid grid-cols-3 gap-1.5 rounded-lg bg-[#09090B] p-1">
              {PERFORMANCE_MODES.map((mode) => {
                const selected = perfMode === mode.id;
                return (
                  <button
                    key={mode.id}
                    type="button"
                    data-testid={`perf-mode-${mode.id}`}
                    onClick={() => handleSelectPerformanceMode(mode.id)}
                    className={`rounded-md px-2.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      selected
                        ? 'bg-[#1E1E24] text-[#F8FAFC]'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {mode.label}
                  </button>
                );
              })}
            </div>
            <p className="mt-2 font-mono text-xs text-slate-400">{perfPreset.summary}</p>
          </div>

          {perfMode === 'potato' && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg bg-[#09090B] p-3">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-emerald-300">
                  Potato PC Optimization Pack ({potatoModsInstalledCount}/{POTATO_FPS_MOD_PACK.length})
                </p>
                <p className="mt-0.5 truncate text-xs text-slate-400">
                  Sodium, Lithium, FerriteCore, Entity Culling &amp; ImmediatelyFast
                </p>
              </div>
              <button
                type="button"
                data-testid="install-potato-pack-btn"
                disabled={installingPotatoPack || allPotatoModsInstalled}
                onClick={onInstallPotatoPack}
                className="inline-flex items-center gap-1.5 rounded-md bg-[#F8FAFC] px-3 py-1.5 text-xs font-bold text-[#09090B] hover:bg-white disabled:cursor-not-allowed disabled:opacity-60 whitespace-nowrap shrink-0"
              >
                <Zap className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {installingPotatoPack
                    ? 'Installing...'
                    : allPotatoModsInstalled
                      ? 'FPS Pack Installed'
                      : 'Install FPS Pack'}
                </span>
              </button>
            </div>
          )}

          <div className="mt-4">
            <label htmlFor="ram-slider" className="block text-xs font-medium text-slate-400">
              Maximum Heap Allocation (-Xmx)
            </label>
            <input
              id="ram-slider"
              type="range"
              min={2}
              max={16}
              step={1}
              value={activeInstance.ramGb}
              onChange={(e) => onUpdateInstance({ ramGb: Number(e.target.value) })}
              className="mt-2.5 w-full cursor-pointer accent-white"
            />
            <div className="mt-1 flex justify-between font-mono text-xs tabular-nums text-slate-500">
              <span>2 GB</span>
              <span>4 GB</span>
              <span>8 GB</span>
              <span>12 GB</span>
              <span>16 GB</span>
            </div>
          </div>

          <div className="mt-5 border-t border-[#1E1E24] pt-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-400">Active JVM Arguments</span>
              <button
                type="button"
                onClick={() => onNavigate('runtime')}
                className="text-xs font-medium text-slate-300 hover:text-white hover:underline"
              >
                Configure Java Runtime
              </button>
            </div>
            <p className="mt-2 rounded-lg bg-[#09090B] p-3 font-mono text-xs leading-relaxed text-slate-300">
              {jvmArgs.join(' ')}
            </p>
          </div>
        </section>
      </div>

      {/* Installed Content Table */}
      <section className="rounded-xl border border-[#1E1E24] bg-[#121216] p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#F8FAFC]">
              Installed Instance Content
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              <span className="font-mono tabular-nums">{activeInstance.installedItems.length}</span>{' '}
              packages installed in <span className="font-mono text-slate-300">instances/{activeInstance.id}/</span>
            </p>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('modrinth')}
            className="inline-flex items-center gap-2 rounded-lg border border-[#1E1E24] bg-[#09090B] px-4 py-2 text-xs font-medium text-slate-200 transition-colors hover:border-slate-700 hover:text-white whitespace-nowrap shrink-0"
          >
            <Layers className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Browse Modrinth</span>
          </button>
        </div>

        {activeInstance.installedItems.length === 0 ? (
          <div className="mt-5 flex flex-col items-center justify-center border-t border-[#1E1E24] px-6 pt-8 pb-4 text-center">
            <FolderOpen className="h-7 w-7 text-slate-500" aria-hidden="true" />
            <p className="mt-2 text-sm font-medium text-slate-200">No mods or shaders installed yet</p>
            <p className="mt-1 text-xs text-slate-400">
              Open Modrinth Browser to install Sodium, Iris Shaders, or resource packs in one click.
            </p>
          </div>
        ) : (
          <div className="mt-4 divide-y divide-[#1E1E24] border-t border-[#1E1E24]">
            {activeInstance.installedItems.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-4 py-3 text-sm"
              >
                <div className="min-w-0">
                  <p className="truncate font-medium text-slate-100">{item.title}</p>
                  <p className="mt-0.5 truncate font-mono text-xs text-slate-400">
                    {item.folder}/{item.filename} · v{item.versionNumber}
                  </p>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <span className="text-xs capitalize text-slate-500">{item.category}</span>
                  <button
                    type="button"
                    onClick={() => onRemoveInstalledItem(item.id)}
                    aria-label={`Remove ${item.title}`}
                    className="inline-flex items-center gap-1 rounded border border-[#1E1E24] bg-[#09090B] px-2.5 py-1 text-xs text-slate-400 transition-colors hover:border-red-500/40 hover:text-red-300"
                  >
                    <Trash2 className="h-3 w-3" aria-hidden="true" />
                    <span>Remove</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
