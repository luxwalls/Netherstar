import { app, BrowserWindow, ipcMain, shell } from 'electron';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { Client, Authenticator } from 'minecraft-launcher-core';
import { Auth } from 'msmc';
import { detectJavaInstallations, downloadAdoptiumTemurin } from './javaManager';
import { installModrinthProject, searchModrinthProjects, type ModrinthProjectType } from './modrinth';

let splashWindow: BrowserWindow | null = null;
let mainWindow: BrowserWindow | null = null;

const isDev = !app.isPackaged;
const APP_URL = process.env.VITE_DEV_SERVER_URL || 'http://localhost:3000';

function getDataRoot() {
  return path.join(app.getPath('appData'), '.netherstar-launcher');
}

function getCosmeticsDir() {
  const resPath = (process as NodeJS.Process & { resourcesPath?: string }).resourcesPath;
  return app.isPackaged && resPath
    ? path.join(resPath, 'cosmetics')
    : path.join(__dirname, '..', 'public', 'cosmetics');
}

function createSplashWindow() {
  splashWindow = new BrowserWindow({
    width: 460,
    height: 340,
    frame: false,
    transparent: true,
    resizable: false,
    center: true,
    alwaysOnTop: true,
    backgroundColor: '#00000000',
    icon: path.join(__dirname, '..', 'build', 'icon.png'),
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  if (isDev) {
    splashWindow.loadURL(`${APP_URL}?mode=splash`);
  } else {
    splashWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'), {
      query: { mode: 'splash' },
    });
  }
}

function createMainWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 1024,
    minHeight: 700,
    frame: false,
    show: false,
    backgroundColor: '#09090B',
    icon: path.join(__dirname, '..', 'build', 'icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://')) {
      shell.openExternal(url);
    }
    return { action: 'deny' };
  });

  if (isDev) {
    mainWindow.loadURL(`${APP_URL}?autostart=1`);
  } else {
    mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'), {
      query: { autostart: '1' },
    });
  }

  mainWindow.once('ready-to-show', () => {
    setTimeout(() => {
      if (splashWindow && !splashWindow.isDestroyed()) {
        splashWindow.close();
        splashWindow = null;
      }
      mainWindow?.show();
    }, 1800);
  });
}

app.whenReady().then(() => {
  createSplashWindow();
  createMainWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createMainWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

// ---------------------------------------------------------------------------
// Window Controls
// ---------------------------------------------------------------------------
ipcMain.handle('window:minimize', () => mainWindow?.minimize());
ipcMain.handle('window:maximize', () => {
  if (!mainWindow) return;
  if (mainWindow.isMaximized()) mainWindow.unmaximize();
  else mainWindow.maximize();
});
ipcMain.handle('window:close', () => mainWindow?.close());

// ---------------------------------------------------------------------------
// Authentication (Microsoft OAuth via MSMC + Offline Mode)
// ---------------------------------------------------------------------------
ipcMain.handle('auth:microsoft', async () => {
  const authManager = new Auth('select_account');
  const xboxManager = await authManager.launch('electron');
  const token = await xboxManager.getMinecraft();
  return {
    mode: 'microsoft',
    username: token.profile?.name || 'Player',
    uuid: token.profile?.id || '',
    mcToken: token.mcToken,
    mclcAuth: token.mclc(),
  };
});

ipcMain.handle('auth:offline', async (_event, username: string) => {
  const clean = (username || '').trim();
  if (!/^[a-zA-Z0-9_]{3,16}$/.test(clean)) {
    throw new Error('Username must be 3-16 alphanumeric or underscore characters.');
  }
  const offlineAuth = Authenticator.getAuth(clean);
  return {
    mode: 'offline',
    username: clean,
    uuid: offlineAuth.uuid || crypto.createHash('md5').update(`OfflinePlayer:${clean}`).digest('hex'),
    mclcAuth: offlineAuth,
  };
});

// ---------------------------------------------------------------------------
// Java Runtime Manager
// ---------------------------------------------------------------------------
ipcMain.handle('java:detect', async () => {
  const runtimeDir = path.join(getDataRoot(), 'runtimes');
  return detectJavaInstallations(runtimeDir);
});

ipcMain.handle('java:download', async (_event, majorVersion: 8 | 17 | 21) => {
  const runtimeDir = path.join(getDataRoot(), 'runtimes');
  return downloadAdoptiumTemurin(majorVersion, runtimeDir, (percent, status) => {
    mainWindow?.webContents.send('java:progress', { percent, status });
  });
});

// ---------------------------------------------------------------------------
// Version Manifest Fetcher (Mojang + Fabric + Forge)
// ---------------------------------------------------------------------------
ipcMain.handle('versions:list', async () => {
  const [mojangRes, fabricRes] = await Promise.all([
    fetch('https://piston-meta.mojang.com/mc/game/version_manifest_v2.json'),
    fetch('https://meta.fabricmc.net/v2/versions/game'),
  ]);
  const mojang = (await mojangRes.json()) as {
    latest: { release: string; snapshot: string };
    versions: Array<{ id: string; type: string; releaseTime: string }>;
  };
  const fabric = (await fabricRes.json()) as Array<{ version: string; stable: boolean }>;
  return {
    latest: mojang.latest,
    versions: mojang.versions.slice(0, 60),
    fabricSupported: fabric.filter((v) => v.stable).map((v) => v.version),
  };
});

function applyMinecraftOptionsTxt(
  instanceDir: string,
  mode: 'potato' | 'balanced' | 'quality'
) {
  const optionsPath = path.join(instanceDir, 'options.txt');
  const existingLines = fs.existsSync(optionsPath)
    ? fs.readFileSync(optionsPath, 'utf8').split(/\r?\n/)
    : [];

  const patches: Record<string, Record<string, string>> = {
    potato: {
      renderDistance: '5',
      simulationDistance: '5',
      graphicsMode: '0',
      entityShadows: 'false',
      particles: '2',
      renderClouds: 'false',
      mipmapLevels: '0',
      biomeBlendRadius: '0',
      enableVsync: 'false',
      maxFps: '260',
    },
    balanced: {
      renderDistance: '10',
      simulationDistance: '8',
      graphicsMode: '1',
      entityShadows: 'true',
      particles: '1',
      renderClouds: 'fast',
      mipmapLevels: '2',
      biomeBlendRadius: '2',
      enableVsync: 'true',
      maxFps: '144',
    },
    quality: {
      renderDistance: '16',
      simulationDistance: '12',
      graphicsMode: '1',
      entityShadows: 'true',
      particles: '0',
      renderClouds: 'true',
      mipmapLevels: '4',
      biomeBlendRadius: '5',
      enableVsync: 'true',
      maxFps: '144',
    },
  };

  const patchMap = patches[mode] || patches.balanced;
  const merged = new Map<string, string>();
  for (const line of existingLines) {
    const idx = line.indexOf(':');
    if (idx > 0) {
      merged.set(line.slice(0, idx), line.slice(idx + 1));
    }
  }
  for (const [k, v] of Object.entries(patchMap)) {
    merged.set(k, v);
  }

  const output = Array.from(merged.entries())
    .map(([k, v]) => `${k}:${v}`)
    .join('\n');
  fs.writeFileSync(optionsPath, output + '\n', 'utf8');
}

async function resolveFabricCustomVersion(instanceDir: string, mcVersion: string): Promise<string | undefined> {
  try {
    const res = await fetch(`https://meta.fabricmc.net/v2/versions/loader/${encodeURIComponent(mcVersion)}`);
    if (!res.ok) return undefined;
    const loaders = (await res.json()) as Array<{ loader?: { version: string; stable?: boolean } }>;
    const chosen = loaders.find((l) => l.loader?.stable)?.loader || loaders[0]?.loader;
    if (!chosen?.version) return undefined;

    const customId = `fabric-loader-${chosen.version}-${mcVersion}`;
    const versionDir = path.join(instanceDir, 'versions', customId);
    const jsonPath = path.join(versionDir, `${customId}.json`);
    if (!fs.existsSync(jsonPath)) {
      const profileRes = await fetch(
        `https://meta.fabricmc.net/v2/versions/loader/${encodeURIComponent(mcVersion)}/${encodeURIComponent(chosen.version)}/profile/json`
      );
      if (!profileRes.ok) return undefined;
      const profileJson = await profileRes.text();
      fs.mkdirSync(versionDir, { recursive: true });
      fs.writeFileSync(jsonPath, profileJson, 'utf8');
    }
    return customId;
  } catch {
    return undefined;
  }
}

// ---------------------------------------------------------------------------
// Game Launch Engine (minecraft-launcher-core)
// ---------------------------------------------------------------------------
ipcMain.handle('game:launch', async (_event, opts: {
  instanceId: string;
  mcVersion: string;
  loader: 'vanilla' | 'fabric' | 'forge';
  ramGb: number;
  performanceMode?: 'potato' | 'balanced' | 'quality';
  javaPath?: string;
  account: { mode: 'microsoft' | 'offline'; username: string; mclcAuth?: unknown };
}) => {
  const launcher = new Client();
  const instanceDir = path.join(getDataRoot(), 'instances', opts.instanceId || 'default');
  fs.mkdirSync(instanceDir, { recursive: true });

  const perfMode = opts.performanceMode || 'balanced';
  applyMinecraftOptionsTxt(instanceDir, perfMode);

  let customVersionId: string | undefined;
  if (opts.loader === 'fabric') {
    mainWindow?.webContents.send('game:log', `[MCLC] Resolving Fabric profile for ${opts.mcVersion}...`);
    customVersionId = await resolveFabricCustomVersion(instanceDir, opts.mcVersion);
  }

  const auth =
    opts.account.mclcAuth ||
    Authenticator.getAuth(opts.account.username || 'NetherPlayer');

  launcher.on('debug', (e) => mainWindow?.webContents.send('game:log', `[DEBUG] ${e}`));
  launcher.on('data', (e) => mainWindow?.webContents.send('game:log', String(e).trim()));
  launcher.on('progress', (e: { type: string; task: number; total: number }) => {
    const percent = e.total > 0 ? Math.round((e.task / e.total) * 100) : 0;
    mainWindow?.webContents.send('game:progress', { ...e, percent });
  });

  const customArgs = [
    '-XX:+UseG1GC',
    '-XX:+ParallelRefProcEnabled',
    '-XX:MaxGCPauseMillis=200',
    ...(perfMode === 'potato'
      ? ['-XX:InitiatingHeapOccupancyPercent=15', '-XX:G1ReservePercent=20', '-Dsun.java2d.noddraw=true']
      : []),
  ];

  const windowDims =
    perfMode === 'potato'
      ? { width: 854, height: 480 }
      : perfMode === 'quality'
        ? { width: 1920, height: 1080 }
        : { width: 1280, height: 720 };

  await launcher.launch({
    authorization: auth as ReturnType<typeof Authenticator.getAuth>,
    root: instanceDir,
    javaPath: opts.javaPath || undefined,
    customArgs,
    window: windowDims,
    version: {
      number: opts.mcVersion,
      type: 'release',
      ...(customVersionId ? { custom: customVersionId } : {}),
    },
    memory: {
      max: `${opts.ramGb}G`,
      min: perfMode === 'potato' ? '2G' : `${Math.max(2, Math.floor(opts.ramGb / 2))}G`,
    },
  });

  return { launched: true, instanceDir, perfMode };
});

// ---------------------------------------------------------------------------
// Modrinth Integration
// ---------------------------------------------------------------------------
ipcMain.handle('modrinth:search', async (_event, params) => {
  return searchModrinthProjects(params);
});

ipcMain.handle('modrinth:install', async (_event, params: {
  projectId: string;
  projectType: ModrinthProjectType;
  gameVersion: string;
  loader: string;
  instanceId: string;
}) => {
  const instanceDir = path.join(getDataRoot(), 'instances', params.instanceId || 'default');
  return installModrinthProject({
    ...params,
    instanceDir,
  });
});

ipcMain.handle('instance:list-mods', async (_event, instanceId: string) => {
  const instanceDir = path.join(getDataRoot(), 'instances', instanceId || 'default');
  const folders = ['mods', 'shaderpacks', 'resourcepacks', 'modpacks'];
  const installed: Array<{ folder: string; filename: string; sizeBytes: number }> = [];

  for (const folder of folders) {
    const dir = path.join(instanceDir, folder);
    if (!fs.existsSync(dir)) continue;
    for (const file of fs.readdirSync(dir)) {
      const stat = fs.statSync(path.join(dir, file));
      if (stat.isFile()) {
        installed.push({ folder, filename: file, sizeBytes: stat.size });
      }
    }
  }
  return installed;
});

// ---------------------------------------------------------------------------
// Cosmetics Wardrobe (Offline-First ExtraResources)
// ---------------------------------------------------------------------------
ipcMain.handle('cosmetics:manifest', async () => {
  const manifestPath = path.join(getCosmeticsDir(), 'manifest.json');
  if (!fs.existsSync(manifestPath)) {
    return { skins: [], capes: [] };
  }
  return JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
});

ipcMain.handle('cosmetics:equip', async (_event, payload: { skinUrl: string; capeUrl: string | null }) => {
  const configPath = path.join(getDataRoot(), 'equipped-cosmetics.json');
  fs.mkdirSync(getDataRoot(), { recursive: true });
  fs.writeFileSync(configPath, JSON.stringify(payload, null, 2));
  return { saved: true, ...payload };
});
