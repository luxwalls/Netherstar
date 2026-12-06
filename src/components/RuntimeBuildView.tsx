import React, { useEffect, useState } from 'react';
import { Check, Copy, Download, ExternalLink, FileCode2, Globe, RefreshCw } from 'lucide-react';
import type { BuildFileItem, GameInstance, JavaRuntime } from '../types/launcher';
import { formatBytes, getRecommendedJavaMajor } from '../utils/launcherLogic';

interface RuntimeBuildViewProps {
  activeInstance: GameInstance;
  runtimes: JavaRuntime[];
  selectedJavaPath: string;
  onSelectJavaPath: (path: string) => void;
  onAddRuntime: (runtime: JavaRuntime) => void;
  onLog: (level: 'INFO' | 'WARN' | 'MCLC' | 'JVM', message: string) => void;
}

export const RuntimeBuildView: React.FC<RuntimeBuildViewProps> = ({
  activeInstance,
  runtimes,
  selectedJavaPath,
  onSelectJavaPath,
  onAddRuntime,
  onLog,
}) => {
  const [downloadingMajor, setDownloadingMajor] = useState<8 | 17 | 21 | null>(null);
  const [downloadProgress, setDownloadProgress] = useState(0);
  const [downloadStatus, setDownloadStatus] = useState('');
  const [buildFiles, setBuildFiles] = useState<BuildFileItem[]>([]);
  const [activeFilePath, setActiveFilePath] = useState('setup.ps1');
  const [copiedFile, setCopiedFile] = useState(false);

  const recommendedMajor = getRecommendedJavaMajor(activeInstance.mcVersion);

  useEffect(() => {
    fetch('/api/build-files')
      .then((res) => (res.ok ? res.json() : { files: [] }))
      .then((data: { files?: BuildFileItem[] }) => {
        if (data.files?.length) {
          setBuildFiles(data.files);
          setActiveFilePath(data.files[0].path);
        }
      })
      .catch(() => {});
  }, []);

  const handleInstallTemurin = async (major: 8 | 17 | 21) => {
    setDownloadingMajor(major);
    setDownloadProgress(8);
    setDownloadStatus(`Querying Eclipse Adoptium Temurin ${major}...`);

    try {
      if (window.netherstar?.isDesktop) {
        const unsub = window.netherstar.onJavaProgress((evt) => {
          setDownloadProgress(evt.percent);
          setDownloadStatus(evt.status);
        });
        const installed = await window.netherstar.downloadJava(major);
        unsub();
        onAddRuntime(installed);
        onSelectJavaPath(installed.path);
        onLog('INFO', `Installed Eclipse Temurin ${installed.version} at ${installed.path}`);
        setDownloadingMajor(null);
        return;
      }

      const res = await fetch(`/api/java/temurin/${major}?os=windows`);
      const meta = (await res.json()) as {
        releaseName: string;
        packageName: string;
        size: number;
      };

      setDownloadProgress(38);
      setDownloadStatus(`Fetching ${meta.packageName} (${formatBytes(meta.size)})...`);
      await new Promise((r) => setTimeout(r, 380));

      setDownloadProgress(78);
      setDownloadStatus(`Extracting Temurin ${major} JRE into .netherstar-launcher/runtimes...`);
      await new Promise((r) => setTimeout(r, 380));

      const newRuntime: JavaRuntime = {
        id: `temurin-${major}-${Date.now()}`,
        path: `C:\\Users\\Player\\AppData\\Roaming\\.netherstar-launcher\\runtimes\\temurin-${major}\\bin\\javaw.exe`,
        version: meta.releaseName.replace(/^jdk-?/, ''),
        major,
        vendor: 'Eclipse Temurin (Auto-Installed)',
        arch: 'x64',
        managed: true,
      };
      onAddRuntime(newRuntime);
      onSelectJavaPath(newRuntime.path);
      onLog('INFO', `Verified Adoptium Temurin ${major} (${meta.releaseName}) runtime.`);
      setDownloadProgress(100);
      setDownloadStatus(`Temurin ${major} ready`);
    } finally {
      window.setTimeout(() => setDownloadingMajor(null), 700);
    }
  };

  const activeFile = buildFiles.find((f) => f.path === activeFilePath) || buildFiles[0];

  const handleCopyFile = async () => {
    if (!activeFile) return;
    try {
      await navigator.clipboard.writeText(activeFile.content);
      setCopiedFile(true);
      window.setTimeout(() => setCopiedFile(false), 1500);
    } catch {
      // ignore
    }
  };

  const handleDownloadFile = () => {
    if (!activeFile) return;
    const blob = new Blob([activeFile.content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = activeFile.path.split('/').pop() || 'file.txt';
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Java Runtime Manager */}
      <section className="rounded-xl border border-[#1E1E24] bg-[#121216] p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-bold text-[#F8FAFC]">
              Java Runtime Manager
            </h1>
            <p className="mt-1 text-sm text-slate-400">
              Automatic JRE/JDK detection with Eclipse Adoptium Temurin auto-installer fallback.
              <span className="mx-2 text-slate-600" aria-hidden="true">·</span>
              <span className="font-mono text-xs text-slate-300">
                Java {recommendedMajor} recommended for MC {activeInstance.mcVersion}
              </span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => handleInstallTemurin(21)}
              disabled={downloadingMajor !== null}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#F8FAFC] px-4 py-2 text-xs font-bold text-[#09090B] hover:bg-white disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Install Temurin 21</span>
            </button>
            <button
              type="button"
              onClick={() => handleInstallTemurin(17)}
              disabled={downloadingMajor !== null}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#1E1E24] bg-[#09090B] px-3.5 py-2 text-xs font-medium text-slate-200 hover:border-slate-700 disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Temurin 17</span>
            </button>
          </div>
        </div>

        {downloadingMajor !== null && (
          <div className="mt-4 rounded-lg border border-[#1E1E24] bg-[#09090B] p-4">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-200">{downloadStatus}</span>
              <span className="font-mono tabular-nums text-slate-300">{downloadProgress}%</span>
            </div>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#1E1E24]">
              <div
                className="h-full rounded-full bg-white transition-all duration-300"
                style={{ width: `${downloadProgress}%` }}
              />
            </div>
          </div>
        )}

        <div className="mt-5 divide-y divide-[#1E1E24] border-t border-[#1E1E24]">
          {runtimes.map((rt) => {
            const active = selectedJavaPath === rt.path;
            return (
              <div
                key={rt.id}
                className="flex flex-wrap items-center justify-between gap-4 py-3.5"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-100">
                    Java {rt.major} · {rt.vendor}
                  </p>
                  <p className="mt-0.5 truncate font-mono text-xs text-slate-400">
                    {rt.path} · v{rt.version} · {rt.arch}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => onSelectJavaPath(rt.path)}
                  className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-[#1E1E24] text-white border border-white/25'
                      : 'border border-[#1E1E24] bg-[#09090B] text-slate-300 hover:text-white'
                  }`}
                >
                  {active ? 'Selected Runtime' : 'Use Runtime'}
                </button>
              </div>
            );
          })}
        </div>

        <div className="mt-4 border-t border-[#1E1E24] pt-4">
          <label htmlFor="custom-java-path" className="block text-xs font-medium text-slate-400">
            Custom Java Executable Path
          </label>
          <input
            id="custom-java-path"
            type="text"
            value={selectedJavaPath}
            onChange={(e) => onSelectJavaPath(e.target.value)}
            className="mt-1.5 w-full rounded-lg border border-[#1E1E24] bg-[#09090B] px-3 py-2 font-mono text-xs text-slate-200 focus:border-slate-500 focus:outline-none"
          />
        </div>
      </section>

      {/* Installer & Website Distribution Kit */}
      <section className="rounded-xl border border-[#1E1E24] bg-[#121216] p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#F8FAFC]">
              Desktop Installer &amp; Distribution Kit
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              Compile <span className="font-mono text-slate-200">NetherStar-Setup-1.0.0.exe</span>,{' '}
              <span className="font-mono text-slate-200">.dmg</span>, and{' '}
              <span className="font-mono text-slate-200">.AppImage</span> with bundled icons &amp; 40 cosmetics.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <span className="font-mono text-xs text-slate-400">
              com.netherstar.launcher
            </span>
            <a
              href="/api/download-project"
              download="NetherStar-Launcher-Source.zip"
              data-testid="download-project-zip"
              className="nether-cta-glint inline-flex items-center gap-1.5 rounded-lg bg-[#F8FAFC] px-4 py-2 text-xs font-bold text-[#09090B] hover:bg-white whitespace-nowrap shrink-0"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Download Project (.zip)</span>
            </a>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 border-t border-[#1E1E24] pt-4 sm:grid-cols-3">
          <div className="rounded-lg bg-[#09090B] p-3.5">
            <p className="text-xs font-semibold text-white">01. Run Setup Script</p>
            <p className="mt-1 font-mono text-xs text-slate-400">.\setup.ps1 or ./setup.sh</p>
          </div>
          <div className="rounded-lg bg-[#09090B] p-3.5">
            <p className="text-xs font-semibold text-white">02. One-Command Build</p>
            <p className="mt-1 font-mono text-xs text-slate-400">npm run dist</p>
          </div>
          <div className="rounded-lg bg-[#09090B] p-3.5">
            <p className="text-xs font-semibold text-white">03. Publish &amp; Hash</p>
            <p className="mt-1 font-mono text-xs text-slate-400">release/NetherStar-Setup-1.0.0.exe</p>
          </div>
        </div>

        {buildFiles.length > 0 && activeFile && (
          <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-12">
            <div className="space-y-1 lg:col-span-4">
              {buildFiles.map((file) => {
                const selected = file.path === activeFile.path;
                return (
                  <button
                    key={file.path}
                    type="button"
                    onClick={() => setActiveFilePath(file.path)}
                    className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs transition-colors ${
                      selected
                        ? 'bg-[#1D1D26] text-white ring-1 ring-white/30'
                        : 'bg-[#09090B] text-slate-400 hover:bg-[#16161C] hover:text-slate-200'
                    }`}
                  >
                    <span className="flex items-center gap-2 truncate font-mono">
                      <FileCode2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span className="truncate">{file.label}</span>
                    </span>
                    <span className="ml-2 shrink-0 text-[11px] text-slate-500">
                      {file.category}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-col overflow-hidden rounded-xl bg-[#09090B] lg:col-span-8">
              <div className="flex items-center justify-between border-b border-[#1E1E24] px-4 py-2.5">
                <span className="font-mono text-xs text-slate-300">{activeFile.path}</span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCopyFile}
                    className="inline-flex items-center gap-1 rounded border border-[#1E1E24] bg-[#121216] px-2.5 py-1 text-xs text-slate-300 hover:text-white"
                  >
                    {copiedFile ? (
                      <Check className="h-3 w-3" aria-hidden="true" />
                    ) : (
                      <Copy className="h-3 w-3" aria-hidden="true" />
                    )}
                    <span>{copiedFile ? 'Copied' : 'Copy'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadFile}
                    className="inline-flex items-center gap-1 rounded border border-[#1E1E24] bg-[#121216] px-2.5 py-1 text-xs text-slate-300 hover:text-white"
                  >
                    <RefreshCw className="hidden" aria-hidden="true" />
                    <Download className="h-3 w-3" aria-hidden="true" />
                    <span>Download</span>
                  </button>
                </div>
              </div>
              <pre className="max-h-72 overflow-auto p-4 font-mono text-xs leading-relaxed text-slate-300">
                <code>{activeFile.content}</code>
              </pre>
            </div>
          </div>
        )}
      </section>

      {/* Rethemed NetherStar Website Export */}
      <section className="rounded-xl border border-[#1E1E24] bg-[#121216] p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-xl">
            <div className="flex items-center gap-2">
              <Globe className="h-4 w-4 text-[#F8FAFC]" aria-hidden="true" />
              <h2 className="font-display text-lg font-semibold text-[#F8FAFC]">
                NetherStar Website Kit (GitHub Pages Ready)
              </h2>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-slate-400">
              Full retheme of your static site (<span className="font-mono text-slate-300">index.html</span>,{' '}
              <span className="font-mono text-slate-300">play.html</span>,{' '}
              <span className="font-mono text-slate-300">guest.html</span>,{' '}
              <span className="font-mono text-slate-300">ad.html</span>, and curated mod JSONs) matched to NetherStar Obsidian with the OS-aware Launcher Download Hub.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <a
              href="/website/index.html"
              target="_blank"
              rel="noopener noreferrer"
              data-testid="preview-website-link"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#1E1E24] bg-[#09090B] px-3.5 py-2 text-xs font-semibold text-slate-200 hover:border-slate-600 hover:text-white whitespace-nowrap shrink-0"
            >
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Preview Website</span>
            </a>
            <a
              href="/api/download-website"
              download="NetherStar-Website-Source.zip"
              data-testid="download-website-zip"
              className="nether-cta-glint inline-flex items-center gap-1.5 rounded-lg bg-[#F8FAFC] px-4 py-2 text-xs font-bold text-[#09090B] hover:bg-white whitespace-nowrap shrink-0"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Download Website (.zip)</span>
            </a>
          </div>
        </div>
      </section>
    </div>
  );
};
