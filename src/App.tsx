import React, { useCallback, useEffect, useState } from 'react';
import { AccountModal } from './components/AccountModal';
import { ConsoleDrawer } from './components/ConsoleDrawer';
import { ModrinthView } from './components/ModrinthView';
import { PlayView } from './components/PlayView';
import { RuntimeBuildView } from './components/RuntimeBuildView';
import { MobileNavStrip, Sidebar } from './components/Sidebar';
import { SplashScreen } from './components/SplashScreen';
import { TitleBar } from './components/TitleBar';
import { WardrobeView } from './components/WardrobeView';
import type {
  AccountProfile,
  CosmeticItem,
  CosmeticsManifest,
  GameInstance,
  InstalledModItem,
  JavaRuntime,
  LaunchState,
  LoaderType,
  LogEntry,
  McVersionEntry,
  NavTab,
  PerformanceMode,
} from './types/launcher';
import {
  POTATO_FPS_MOD_PACK,
  buildMinecraftOptionsPatch,
  computeJvmArgs,
  getPerformancePreset,
  getRecommendedJavaMajor,
} from './utils/launcherLogic';

const DEFAULT_VERSIONS: McVersionEntry[] = [
  { id: '1.21.4', type: 'release', releaseTime: '2024-12-03T10:15:00+00:00' },
  { id: '1.21.1', type: 'release', releaseTime: '2024-08-08T12:00:00+00:00' },
  { id: '1.20.6', type: 'release', releaseTime: '2024-04-29T12:00:00+00:00' },
  { id: '1.20.4', type: 'release', releaseTime: '2023-12-07T12:00:00+00:00' },
  { id: '1.20.1', type: 'release', releaseTime: '2023-06-12T13:25:00+00:00' },
  { id: '1.19.4', type: 'release', releaseTime: '2023-03-14T12:00:00+00:00' },
  { id: '1.18.2', type: 'release', releaseTime: '2022-02-28T12:00:00+00:00' },
];

const INITIAL_INSTANCES: GameInstance[] = [
  {
    id: 'netherstar-core',
    name: 'NetherStar Survival',
    mcVersion: '1.21.4',
    loader: 'fabric',
    ramGb: 6,
    performanceMode: 'balanced',
    javaPath: 'C:\\Program Files\\Eclipse Adoptium\\jdk-21.0.5+11-jre\\bin\\javaw.exe',
    installedItems: [],
  },
  {
    id: 'obsidian-vanilla',
    name: 'Obsidian Vanilla 1.21',
    mcVersion: '1.21.4',
    loader: 'vanilla',
    ramGb: 4,
    performanceMode: 'balanced',
    javaPath: 'C:\\Program Files\\Eclipse Adoptium\\jdk-21.0.5+11-jre\\bin\\javaw.exe',
    installedItems: [],
  },
];

const INITIAL_ACCOUNTS: AccountProfile[] = [
  {
    id: 'offline-obsidianplayer',
    mode: 'offline',
    username: 'ObsidianPlayer',
    uuid: 'offline-obsidianplayer',
  },
];

const INITIAL_RUNTIMES: JavaRuntime[] = [
  {
    id: 'sys-java-21',
    path: 'C:\\Program Files\\Eclipse Adoptium\\jdk-21.0.5+11-jre\\bin\\javaw.exe',
    version: '21.0.5+11',
    major: 21,
    vendor: 'Eclipse Temurin',
    arch: 'x64',
    managed: true,
  },
  {
    id: 'sys-java-17',
    path: 'C:\\Program Files\\Eclipse Adoptium\\jdk-17.0.13+11-jre\\bin\\javaw.exe',
    version: '17.0.13+11',
    major: 17,
    vendor: 'Eclipse Temurin',
    arch: 'x64',
    managed: false,
  },
];

function nowTimestamp(): string {
  return new Date().toTimeString().slice(0, 8);
}

function loadStored<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export default function App() {
  const searchParams = new URLSearchParams(window.location.search);
  const isStandaloneSplash = searchParams.get('mode') === 'splash';
  const skipSplash = searchParams.get('autostart') === '1';

  const [showSplash, setShowSplash] = useState<boolean>(isStandaloneSplash || !skipSplash);
  const [activeTab, setActiveTab] = useState<NavTab>('play');
  const [isCompact, setIsCompact] = useState(false);
  const [consoleOpen, setConsoleOpen] = useState(false);
  const [accountModalOpen, setAccountModalOpen] = useState(false);

  const [instances, setInstances] = useState<GameInstance[]>(() =>
    loadStored('ns_instances_v1', INITIAL_INSTANCES)
  );
  const [activeInstanceId, setActiveInstanceId] = useState<string>(() =>
    loadStored('ns_active_instance_v1', INITIAL_INSTANCES[0].id)
  );

  const [accounts, setAccounts] = useState<AccountProfile[]>(() =>
    loadStored('ns_accounts_v1', INITIAL_ACCOUNTS)
  );
  const [activeAccountId, setActiveAccountId] = useState<string>(() =>
    loadStored('ns_active_account_v1', INITIAL_ACCOUNTS[0].id)
  );

  const [versions, setVersions] = useState<McVersionEntry[]>(DEFAULT_VERSIONS);
  const [fabricSupported, setFabricSupported] = useState<string[]>([
    '1.21.4',
    '1.21.1',
    '1.20.6',
    '1.20.4',
    '1.20.1',
    '1.19.4',
  ]);

  const [skins, setSkins] = useState<CosmeticItem[]>([]);
  const [capes, setCapes] = useState<CosmeticItem[]>([]);
  const [equippedSkinId, setEquippedSkinId] = useState<string>(() =>
    loadStored('ns_equipped_skin_v1', 'nether-star')
  );
  const [equippedCapeId, setEquippedCapeId] = useState<string | null>(() =>
    loadStored('ns_equipped_cape_v1', 'nether-star-cape')
  );

  const [runtimes, setRuntimes] = useState<JavaRuntime[]>(INITIAL_RUNTIMES);
  const [launchState, setLaunchState] = useState<LaunchState>('idle');
  const [launchProgress, setLaunchProgress] = useState(0);
  const [launchStageLabel, setLaunchStageLabel] = useState('');
  const [installingPotatoPack, setInstallingPotatoPack] = useState(false);
  const [logs, setLogs] = useState<LogEntry[]>([
    {
      id: 'boot-1',
      timestamp: nowTimestamp(),
      level: 'INFO',
      message: 'NetherStar Launcher core initialized (com.netherstar.launcher v1.0.0).',
    },
  ]);

  const appendLog = useCallback((level: LogEntry['level'], message: string) => {
    setLogs((prev) => [
      ...prev.slice(-240),
      {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        timestamp: nowTimestamp(),
        level,
        message,
      },
    ]);
  }, []);

  // Persist user state
  useEffect(() => {
    try {
      localStorage.setItem('ns_instances_v1', JSON.stringify(instances));
      localStorage.setItem('ns_active_instance_v1', JSON.stringify(activeInstanceId));
      localStorage.setItem('ns_accounts_v1', JSON.stringify(accounts));
      localStorage.setItem('ns_active_account_v1', JSON.stringify(activeAccountId));
      localStorage.setItem('ns_equipped_skin_v1', JSON.stringify(equippedSkinId));
      localStorage.setItem('ns_equipped_cape_v1', JSON.stringify(equippedCapeId));
    } catch {
      // ignore storage quota errors
    }
  }, [instances, activeInstanceId, accounts, activeAccountId, equippedSkinId, equippedCapeId]);

  // Fetch Mojang/Fabric versions & offline cosmetics manifest
  useEffect(() => {
    if (isStandaloneSplash) return;

    const loadInitialData = async () => {
      try {
        const cosmeticsRes = await fetch('/cosmetics/manifest.json');
        if (cosmeticsRes.ok) {
          const manifest = (await cosmeticsRes.json()) as CosmeticsManifest;
          setSkins(manifest.skins || []);
          setCapes(manifest.capes || []);
        }
      } catch {
        // ignore
      }

      try {
        if (window.netherstar?.isDesktop) {
          const data = await window.netherstar.fetchVersions();
          if (data.versions?.length) setVersions(data.versions);
          if (data.fabricSupported?.length) setFabricSupported(data.fabricSupported);

          const detected = await window.netherstar.detectJava();
          if (detected.length) {
            setRuntimes(detected.map((d, idx) => ({ ...d, id: `detected-${idx}` })));
          }
        } else {
          const verRes = await fetch('/api/versions');
          if (verRes.ok) {
            const data = (await verRes.json()) as {
              versions?: McVersionEntry[];
              fabricSupported?: string[];
            };
            if (data.versions?.length) setVersions(data.versions);
            if (data.fabricSupported?.length) setFabricSupported(data.fabricSupported);
          }
        }
      } catch {
        // Retain defaults
      }
    };

    loadInitialData();
  }, [isStandaloneSplash]);

  const activeInstance =
    instances.find((i) => i.id === activeInstanceId) || instances[0];
  const activeAccount =
    accounts.find((a) => a.id === activeAccountId) || accounts[0];
  const equippedSkin = skins.find((s) => s.id === equippedSkinId) || skins[0];
  const equippedCape = capes.find((c) => c.id === equippedCapeId) || null;

  const updateActiveInstance = (patch: Partial<GameInstance>) => {
    setInstances((prev) =>
      prev.map((inst) => (inst.id === activeInstance.id ? { ...inst, ...patch } : inst))
    );
  };

  const handleCreateInstance = (name: string, mcVersion: string, loader: LoaderType) => {
    const newInst: GameInstance = {
      id: `${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${Date.now()}`,
      name,
      mcVersion,
      loader,
      ramGb: 6,
      performanceMode: 'balanced',
      javaPath: activeInstance.javaPath,
      installedItems: [],
    };
    setInstances((prev) => [...prev, newInst]);
    setActiveInstanceId(newInst.id);
    appendLog('INFO', `Created instance "${name}" (${mcVersion} · ${loader}).`);
  };

  const handleInstallModItem = (item: InstalledModItem) => {
    setInstances((prev) =>
      prev.map((inst) =>
        inst.id === activeInstance.id
          ? { ...inst, installedItems: [...inst.installedItems, item] }
          : inst
      )
    );
    appendLog('INFO', `Installed ${item.title} (${item.filename}) into ${activeInstance.name}/${item.folder}.`);
  };

  const handleInstallPotatoPack = async () => {
    if (installingPotatoPack) return;
    setInstallingPotatoPack(true);
    setConsoleOpen(true);

    const targetLoader: LoaderType = activeInstance.loader === 'vanilla' ? 'fabric' : activeInstance.loader;
    if (activeInstance.loader === 'vanilla') {
      updateActiveInstance({ loader: 'fabric', performanceMode: 'potato' });
      appendLog('INFO', 'Switched instance loader to Fabric for Potato FPS optimization mods.');
    }

    const existingIds = new Set(activeInstance.installedItems.map((i) => i.projectId));
    const missing = POTATO_FPS_MOD_PACK.filter((m) => !existingIds.has(m.projectId));

    try {
      for (const mod of missing) {
        if (window.netherstar?.isDesktop) {
          const result = await window.netherstar.installModrinth({
            projectId: mod.projectId,
            projectType: 'mod',
            gameVersion: activeInstance.mcVersion,
            loader: targetLoader,
            instanceId: activeInstance.id,
          });
          handleInstallModItem({
            id: `${mod.projectId}-${Date.now()}`,
            projectId: mod.projectId,
            title: mod.title,
            versionNumber: result.versionNumber,
            filename: result.filename,
            folder: result.folder,
            category: 'mod',
            installedAt: new Date().toISOString(),
          });
        } else {
          const res = await fetch(
            `/api/modrinth/resolve/${encodeURIComponent(mod.projectId)}?version=${encodeURIComponent(activeInstance.mcVersion)}&loader=${encodeURIComponent(targetLoader)}`
          );
          const resolved = (await res.json()) as { versionNumber: string; filename: string };
          handleInstallModItem({
            id: `${mod.projectId}-${Date.now()}`,
            projectId: mod.projectId,
            title: mod.title,
            versionNumber: resolved.versionNumber,
            filename: resolved.filename,
            folder: 'mods',
            category: 'mod',
            installedAt: new Date().toISOString(),
          });
        }
      }
      appendLog('INFO', `Potato FPS Boost pack ready (${POTATO_FPS_MOD_PACK.length} optimization mods).`);
    } catch (err) {
      appendLog('WARN', err instanceof Error ? err.message : 'Failed installing Potato FPS pack.');
    } finally {
      setInstallingPotatoPack(false);
    }
  };

  const handleRemoveInstalledItem = (itemId: string) => {
    setInstances((prev) =>
      prev.map((inst) =>
        inst.id === activeInstance.id
          ? {
              ...inst,
              installedItems: inst.installedItems.filter((i) => i.id !== itemId),
            }
          : inst
      )
    );
  };

  const handleEquipCosmetics = (skin: CosmeticItem, cape: CosmeticItem | null) => {
    setEquippedSkinId(skin.id);
    setEquippedCapeId(cape ? cape.id : null);
    window.netherstar?.equipCosmetic({ skinUrl: skin.url, capeUrl: cape ? cape.url : null });
    appendLog(
      'INFO',
      `Equipped skin "${skin.name}"${cape ? ` and cape "${cape.name}"` : ''}.`
    );
  };

  const handleAddCustomCosmetic = (type: 'skin' | 'cape', item: CosmeticItem) => {
    if (type === 'skin') {
      setSkins((prev) => [item, ...prev]);
    } else {
      setCapes((prev) => [item, ...prev]);
    }
    appendLog('INFO', `Imported custom ${type} PNG: ${item.name}`);
  };

  const handleLaunchGame = async () => {
    setConsoleOpen(true);
    const reqJava = getRecommendedJavaMajor(activeInstance.mcVersion);
    const perfMode: PerformanceMode = activeInstance.performanceMode || 'balanced';
    const perfPreset = getPerformancePreset(perfMode);
    const jvmFlags = computeJvmArgs(activeInstance.ramGb, activeInstance.loader, perfMode);
    const optionsPatch = buildMinecraftOptionsPatch(perfMode);

    if (window.netherstar?.isDesktop) {
      setLaunchState('preparing');
      setLaunchProgress(10);
      setLaunchStageLabel('Preparing MCLC core...');

      const unsubProgress = window.netherstar.onLaunchProgress((evt) => {
        setLaunchState('downloading');
        setLaunchProgress(evt.percent);
        setLaunchStageLabel(`${evt.type} (${evt.task}/${evt.total})`);
      });
      const unsubLog = window.netherstar.onLaunchLog((line) => {
        appendLog('JVM', line);
      });

      try {
        await window.netherstar.launchGame({
          instanceId: activeInstance.id,
          mcVersion: activeInstance.mcVersion,
          loader: activeInstance.loader,
          ramGb: activeInstance.ramGb,
          performanceMode: perfMode,
          javaPath: activeInstance.javaPath,
          account: activeAccount,
        });
        setLaunchState('running');
        setLaunchProgress(100);
        setLaunchStageLabel('Minecraft process active');
      } catch (err) {
        appendLog('WARN', err instanceof Error ? err.message : 'Launch failed');
        setLaunchState('idle');
        setLaunchProgress(0);
      } finally {
        unsubProgress();
        unsubLog();
      }
      return;
    }

    // Web preview interactive launch sequence
    setLaunchState('preparing');
    setLaunchProgress(18);
    setLaunchStageLabel('Verifying Java Runtime...');
    appendLog('MCLC', `Target instance: ${activeInstance.name} (${activeInstance.mcVersion} ${activeInstance.loader})`);
    appendLog('MCLC', `Performance profile: ${perfPreset.label} (${perfPreset.windowWidth}x${perfPreset.windowHeight}, renderDistance=${optionsPatch.renderDistance})`);
    appendLog('MCLC', `Java ${reqJava} verified at ${activeInstance.javaPath}`);

    await new Promise((r) => setTimeout(r, 380));
    setLaunchState('downloading');
    setLaunchProgress(52);
    setLaunchStageLabel('Checking game assets & libraries...');
    appendLog('MCLC', `Account authenticated: ${activeAccount.username} (${activeAccount.mode})`);
    appendLog('JVM', `Flags: ${jvmFlags.join(' ')}`);

    await new Promise((r) => setTimeout(r, 420));
    setLaunchState('launching');
    setLaunchProgress(86);
    setLaunchStageLabel('Starting Minecraft client...');
    appendLog(
      'JVM',
      `[main/INFO]: Loading Minecraft ${activeInstance.mcVersion} with ${activeInstance.loader} (${activeInstance.installedItems.length} mods/packs)`
    );

    await new Promise((r) => setTimeout(r, 380));
    setLaunchState('running');
    setLaunchProgress(100);
    setLaunchStageLabel('Client running');
    appendLog(
      'JVM',
      `[Render thread/INFO]: Applied cosmetic skin "${equippedSkin?.name || 'Nether Star'}"${equippedCape ? ` + cape "${equippedCape.name}"` : ''}.`
    );
  };

  if (showSplash) {
    return (
      <SplashScreen
        standaloneMode={isStandaloneSplash}
        onComplete={() => setShowSplash(false)}
      />
    );
  }

  return (
    <div
      className="flex min-h-screen w-full items-center justify-center bg-[#050507]"
      data-state={launchState}
    >
      <div
        className={`flex flex-col overflow-hidden bg-[#09090B] text-[#F8FAFC] transition-all duration-200 ${
          isCompact
            ? 'h-[760px] w-full max-w-[1160px] rounded-2xl border border-[#1E1E24] shadow-2xl'
            : 'h-screen w-full'
        }`}
      >
        <TitleBar
          activeAccount={activeAccount}
          consoleOpen={consoleOpen}
          isCompact={isCompact}
          onToggleConsole={() => setConsoleOpen((v) => !v)}
          onOpenAccountModal={() => setAccountModalOpen(true)}
          onMinimize={() => {
            if (window.netherstar?.isDesktop) window.netherstar.minimize();
            else setIsCompact(true);
          }}
          onMaximize={() => {
            if (window.netherstar?.isDesktop) window.netherstar.maximize();
            else setIsCompact((v) => !v);
          }}
          onClose={() => {
            if (window.netherstar?.isDesktop) window.netherstar.close();
            else setShowSplash(true);
          }}
        />

        <MobileNavStrip activeTab={activeTab} onSelectTab={setActiveTab} />

        <div className="flex min-h-0 flex-1 overflow-hidden">
          <Sidebar
            activeTab={activeTab}
            onSelectTab={setActiveTab}
            activeInstance={activeInstance}
            activeAccount={activeAccount}
            equippedSkinName={equippedSkin?.name || 'Nether Star'}
            onOpenAccountModal={() => setAccountModalOpen(true)}
          />

          <main className="flex-1 overflow-y-auto bg-[#09090B] p-4 sm:p-6 lg:p-8">
            <div className="mx-auto max-w-6xl">
              {activeTab === 'play' && (
                <PlayView
                  instances={instances}
                  activeInstance={activeInstance}
                  versions={versions}
                  fabricSupported={fabricSupported}
                  activeAccount={activeAccount}
                  equippedSkinName={equippedSkin?.name || 'Nether Star'}
                  equippedCapeName={equippedCape?.name || null}
                  launchState={launchState}
                  launchProgress={launchProgress}
                  launchStageLabel={launchStageLabel}
                  installingPotatoPack={installingPotatoPack}
                  onSelectInstance={setActiveInstanceId}
                  onCreateInstance={handleCreateInstance}
                  onUpdateInstance={updateActiveInstance}
                  onInstallPotatoPack={handleInstallPotatoPack}
                  onRemoveInstalledItem={handleRemoveInstalledItem}
                  onLaunch={handleLaunchGame}
                  onNavigate={setActiveTab}
                  onOpenConsole={() => setConsoleOpen(true)}
                />
              )}

              {activeTab === 'modrinth' && (
                <ModrinthView
                  activeInstance={activeInstance}
                  onInstallItem={handleInstallModItem}
                />
              )}

              {activeTab === 'wardrobe' && (
                <WardrobeView
                  skins={skins}
                  capes={capes}
                  equippedSkinId={equippedSkinId}
                  equippedCapeId={equippedCapeId}
                  onEquip={handleEquipCosmetics}
                  onAddCustomCosmetic={handleAddCustomCosmetic}
                />
              )}

              {activeTab === 'runtime' && (
                <RuntimeBuildView
                  activeInstance={activeInstance}
                  runtimes={runtimes}
                  selectedJavaPath={activeInstance.javaPath}
                  onSelectJavaPath={(javaPath) => updateActiveInstance({ javaPath })}
                  onAddRuntime={(rt) => setRuntimes((prev) => [rt, ...prev])}
                  onLog={appendLog}
                />
              )}
            </div>
          </main>
        </div>

        <ConsoleDrawer
          open={consoleOpen}
          logs={logs}
          onClear={() => setLogs([])}
          onClose={() => setConsoleOpen(false)}
        />
      </div>

      <AccountModal
        open={accountModalOpen}
        accounts={accounts}
        activeAccountId={activeAccount.id}
        onSelectAccount={setActiveAccountId}
        onAddAccount={(acc) => {
          setAccounts((prev) => {
            const exists = prev.some((p) => p.id === acc.id);
            return exists ? prev.map((p) => (p.id === acc.id ? acc : p)) : [...prev, acc];
          });
          setActiveAccountId(acc.id);
          appendLog('INFO', `Switched active profile to ${acc.username} (${acc.mode}).`);
        }}
        onClose={() => setAccountModalOpen(false)}
      />
    </div>
  );
}
