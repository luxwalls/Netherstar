import React, { useCallback, useEffect, useState } from 'react';
import { Check, Download, RefreshCw, Search } from 'lucide-react';
import type {
  GameInstance,
  InstalledModItem,
  ModrinthCategory,
  ModrinthSearchHit,
} from '../types/launcher';
import { formatDownloadCount, getModrinthTargetFolder } from '../utils/launcherLogic';
import { NetherStarLogo } from './NetherStarLogo';

interface ModrinthViewProps {
  activeInstance: GameInstance;
  onInstallItem: (item: InstalledModItem) => void;
}

const CATEGORIES: Array<{ id: ModrinthCategory; label: string }> = [
  { id: 'mod', label: 'Mods' },
  { id: 'modpack', label: 'Modpacks' },
  { id: 'shader', label: 'Shaders' },
  { id: 'resourcepack', label: 'Resource Packs' },
];

const VERSION_FILTERS = ['all', '1.21.4', '1.21.1', '1.20.6', '1.20.4', '1.20.1', '1.19.2'];

export const ModrinthView: React.FC<ModrinthViewProps> = ({
  activeInstance,
  onInstallItem,
}) => {
  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [category, setCategory] = useState<ModrinthCategory>('mod');
  const [versionFilter, setVersionFilter] = useState<string>(activeInstance.mcVersion || 'all');
  const [sortBy, setSortBy] = useState<'downloads' | 'relevance' | 'updated'>('downloads');
  const [hits, setHits] = useState<ModrinthSearchHit[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [installingId, setInstallingId] = useState<string | null>(null);
  const [brokenIcons, setBrokenIcons] = useState<Record<string, boolean>>({});

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedQuery(query), 280);
    return () => window.clearTimeout(timer);
  }, [query]);

  const fetchCatalog = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      if (window.netherstar?.isDesktop) {
        const res = await window.netherstar.searchModrinth({
          query: debouncedQuery,
          projectType: category,
          gameVersion: versionFilter,
          loader: activeInstance.loader,
          index: sortBy,
        });
        setHits(res.hits || []);
      } else {
        const params = new URLSearchParams({
          q: debouncedQuery,
          type: category,
          version: versionFilter,
          loader: activeInstance.loader,
          index: sortBy,
        });
        const res = await fetch(`/api/modrinth/search?${params.toString()}`);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = (await res.json()) as { hits?: ModrinthSearchHit[] };
        setHits(data.hits || []);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach Modrinth');
    } finally {
      setLoading(false);
    }
  }, [debouncedQuery, category, versionFilter, activeInstance.loader, sortBy]);

  useEffect(() => {
    fetchCatalog();
  }, [fetchCatalog]);

  const installedIds = new Set(activeInstance.installedItems.map((i) => i.projectId));

  const handleInstall = async (hit: ModrinthSearchHit) => {
    setInstallingId(hit.project_id);
    try {
      let versionNumber = `${activeInstance.mcVersion}-latest`;
      let filename = `${hit.slug}-${activeInstance.mcVersion}.jar`;
      const folder = getModrinthTargetFolder(hit.project_type || category);

      if (window.netherstar?.isDesktop) {
        const result = await window.netherstar.installModrinth({
          projectId: hit.project_id,
          projectType: hit.project_type || category,
          gameVersion: activeInstance.mcVersion,
          loader: activeInstance.loader,
          instanceId: activeInstance.id,
        });
        versionNumber = result.versionNumber;
        filename = result.filename;
      } else {
        const params = new URLSearchParams({
          version: activeInstance.mcVersion,
          loader: activeInstance.loader,
        });
        const res = await fetch(
          `/api/modrinth/resolve/${encodeURIComponent(hit.project_id)}?${params.toString()}`
        );
        if (res.ok) {
          const resolved = (await res.json()) as { versionNumber: string; filename: string };
          versionNumber = resolved.versionNumber;
          filename = resolved.filename;
        }
      }

      onInstallItem({
        id: `${hit.project_id}-${Date.now()}`,
        projectId: hit.project_id,
        title: hit.title,
        versionNumber,
        filename,
        folder,
        category: hit.project_type || category,
        installedAt: new Date().toISOString(),
        iconUrl: hit.icon_url || undefined,
      });
    } finally {
      setInstallingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#F8FAFC]">
            Modrinth Browser
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Install directly to <span className="font-medium text-slate-200">{activeInstance.name}</span>
            <span className="mx-2 text-slate-600" aria-hidden="true">·</span>
            <span className="font-mono text-xs">{activeInstance.mcVersion} {activeInstance.loader}</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 rounded-lg border border-[#1E1E24] bg-[#121216] p-1">
          {CATEGORIES.map((cat) => {
            const active = category === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategory(cat.id)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  active ? 'bg-[#1E1E24] text-[#F8FAFC]' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {cat.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Search & Filters */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          fetchCatalog();
        }}
        className="flex flex-col gap-3 rounded-xl border border-[#1E1E24] bg-[#121216] p-4 sm:flex-row sm:items-center"
      >
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-500"
            aria-hidden="true"
          />
          <label htmlFor="modrinth-search" className="sr-only">
            Search Modrinth projects
          </label>
          <input
            id="modrinth-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={`Search ${category}s on Modrinth (e.g. Sodium, Iris, Lithium)...`}
            className="w-full rounded-lg border border-[#1E1E24] bg-[#09090B] py-2 pr-3 pl-9 text-sm text-white placeholder:text-slate-500 focus:border-slate-500 focus:outline-none"
          />
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <label htmlFor="modrinth-mc-version" className="sr-only">
            Filter by Minecraft version
          </label>
          <select
            id="modrinth-mc-version"
            value={versionFilter}
            onChange={(e) => setVersionFilter(e.target.value)}
            className="rounded-lg border border-[#1E1E24] bg-[#09090B] px-3 py-2 font-mono text-xs text-slate-200 focus:border-slate-500 focus:outline-none"
          >
            {VERSION_FILTERS.map((v) => (
              <option key={v} value={v}>
                {v === 'all' ? 'All Versions' : `MC ${v}`}
              </option>
            ))}
          </select>

          <label htmlFor="modrinth-sort" className="sr-only">
            Sort results
          </label>
          <select
            id="modrinth-sort"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'downloads' | 'relevance' | 'updated')}
            className="rounded-lg border border-[#1E1E24] bg-[#09090B] px-3 py-2 text-xs text-slate-200 focus:border-slate-500 focus:outline-none"
          >
            <option value="downloads">Most Downloaded</option>
            <option value="relevance">Relevance</option>
            <option value="updated">Recently Updated</option>
          </select>
        </div>
      </form>

      {/* Results State */}
      {loading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {[1, 2, 3, 4].map((skeleton) => (
            <div
              key={skeleton}
              className="h-32 animate-pulse rounded-xl border border-[#1E1E24] bg-[#121216] p-5"
            />
          ))}
        </div>
      ) : error ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-[#1E1E24] bg-[#121216] p-10 text-center">
          <p className="text-sm font-medium text-red-300">Could not load Modrinth results</p>
          <p className="mt-1 text-xs text-slate-400">{error}</p>
          <button
            type="button"
            onClick={fetchCatalog}
            className="mt-4 inline-flex items-center gap-1.5 rounded-lg border border-[#1E1E24] bg-[#09090B] px-4 py-2 text-xs font-medium text-white hover:border-slate-600"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Retry</span>
          </button>
        </div>
      ) : hits.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-[#1E1E24] bg-[#121216] p-10 text-center">
          <p className="text-sm font-medium text-slate-200">No matching projects found</p>
          <p className="mt-1 text-xs text-slate-400">
            Try clearing your search filter or switching Minecraft version to All Versions.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2" data-testid="modrinth-results">
          {hits.map((hit) => {
            const isInstalled = installedIds.has(hit.project_id);
            const isInstalling = installingId === hit.project_id;
            const showFallbackIcon = !hit.icon_url || brokenIcons[hit.project_id];

            return (
              <article
                key={hit.project_id}
                className="flex flex-col justify-between gap-4 rounded-xl border border-[#1E1E24] bg-[#121216] p-5 transition-colors hover:border-slate-700"
              >
                <div className="flex items-start gap-4">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-[#1E1E24] bg-[#09090B]">
                    {showFallbackIcon ? (
                      <NetherStarLogo size={24} glow={false} />
                    ) : (
                      <img
                        src={hit.icon_url || ''}
                        alt={`${hit.title} icon`}
                        referrerPolicy="no-referrer"
                        onError={() =>
                          setBrokenIcons((prev) => ({ ...prev, [hit.project_id]: true }))
                        }
                        className="h-12 w-12 object-cover"
                      />
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <h2 className="truncate font-display text-base font-semibold text-[#F8FAFC]">
                      {hit.title}
                    </h2>
                    <p className="mt-0.5 truncate text-xs text-slate-400">
                      <span>by {hit.author}</span>
                      <span className="mx-1.5 text-slate-600" aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        {formatDownloadCount(hit.downloads)} downloads
                      </span>
                      {hit.categories.length > 0 && (
                        <>
                          <span className="mx-1.5 text-slate-600" aria-hidden="true">·</span>
                          <span>{hit.categories.slice(0, 2).join(', ')}</span>
                        </>
                      )}
                    </p>
                    <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-slate-300">
                      {hit.description}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between border-t border-[#1E1E24] pt-3">
                  <span className="font-mono text-xs text-slate-500">
                    /{getModrinthTargetFolder(hit.project_type || category)}
                  </span>

                  <button
                    type="button"
                    onClick={() => handleInstall(hit)}
                    disabled={isInstalled || isInstalling}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                      isInstalled
                        ? 'border border-[#1E1E24] bg-[#09090B] text-slate-300 cursor-default'
                        : 'bg-[#F8FAFC] text-[#09090B] hover:bg-white disabled:opacity-60'
                    }`}
                  >
                    {isInstalled ? (
                      <>
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Installed</span>
                      </>
                    ) : (
                      <>
                        <Download className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{isInstalling ? 'Installing...' : 'Install'}</span>
                      </>
                    )}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
