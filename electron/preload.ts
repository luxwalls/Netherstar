import { contextBridge, ipcRenderer } from 'electron';

export interface LaunchOptions {
  instanceId: string;
  mcVersion: string;
  loader: 'vanilla' | 'fabric' | 'forge';
  ramGb: number;
  performanceMode?: 'potato' | 'balanced' | 'quality';
  javaPath?: string;
  account: {
    mode: 'microsoft' | 'offline';
    username: string;
    uuid?: string;
    mcToken?: string;
  };
}

contextBridge.exposeInMainWorld('netherstar', {
  isDesktop: true,
  platform: process.platform,
  minimize: () => ipcRenderer.invoke('window:minimize'),
  maximize: () => ipcRenderer.invoke('window:maximize'),
  close: () => ipcRenderer.invoke('window:close'),

  loginMicrosoft: () => ipcRenderer.invoke('auth:microsoft'),
  loginOffline: (username: string) => ipcRenderer.invoke('auth:offline', username),

  detectJava: () => ipcRenderer.invoke('java:detect'),
  downloadJava: (majorVersion: 8 | 17 | 21) => ipcRenderer.invoke('java:download', majorVersion),
  onJavaProgress: (cb: (data: { percent: number; status: string }) => void) => {
    const listener = (_: unknown, payload: { percent: number; status: string }) => cb(payload);
    ipcRenderer.on('java:progress', listener);
    return () => ipcRenderer.removeListener('java:progress', listener);
  },

  fetchVersions: () => ipcRenderer.invoke('versions:list'),
  launchGame: (opts: LaunchOptions) => ipcRenderer.invoke('game:launch', opts),
  onLaunchProgress: (cb: (data: { type: string; task: number; total: number; percent: number }) => void) => {
    const listener = (_: unknown, payload: { type: string; task: number; total: number; percent: number }) =>
      cb(payload);
    ipcRenderer.on('game:progress', listener);
    return () => ipcRenderer.removeListener('game:progress', listener);
  },
  onLaunchLog: (cb: (line: string) => void) => {
    const listener = (_: unknown, line: string) => cb(line);
    ipcRenderer.on('game:log', listener);
    return () => ipcRenderer.removeListener('game:log', listener);
  },

  searchModrinth: (params: Record<string, unknown>) => ipcRenderer.invoke('modrinth:search', params),
  installModrinth: (params: Record<string, unknown>) => ipcRenderer.invoke('modrinth:install', params),
  listInstalledMods: (instanceId: string) => ipcRenderer.invoke('instance:list-mods', instanceId),

  getCosmeticsManifest: () => ipcRenderer.invoke('cosmetics:manifest'),
  equipCosmetic: (payload: { skinUrl: string; capeUrl: string | null }) =>
    ipcRenderer.invoke('cosmetics:equip', payload),
});
