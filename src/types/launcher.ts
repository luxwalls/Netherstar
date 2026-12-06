export type LoaderType = 'vanilla' | 'fabric' | 'forge';

export type PerformanceMode = 'potato' | 'balanced' | 'quality';

export type ModrinthCategory = 'mod' | 'modpack' | 'shader' | 'resourcepack';

export type NavTab = 'play' | 'modrinth' | 'wardrobe' | 'runtime';

export interface AccountProfile {
  id: string;
  mode: 'microsoft' | 'offline';
  username: string;
  uuid: string;
  mcToken?: string;
}

export interface McVersionEntry {
  id: string;
  type: 'release' | 'snapshot' | string;
  releaseTime: string;
}

export interface InstalledModItem {
  id: string;
  projectId: string;
  title: string;
  versionNumber: string;
  filename: string;
  folder: string;
  category: ModrinthCategory;
  installedAt: string;
  iconUrl?: string;
}

export interface GameInstance {
  id: string;
  name: string;
  mcVersion: string;
  loader: LoaderType;
  ramGb: number;
  performanceMode?: PerformanceMode;
  javaPath: string;
  installedItems: InstalledModItem[];
  lastPlayed?: string;
}

export interface ModrinthSearchHit {
  project_id: string;
  slug: string;
  title: string;
  description: string;
  author: string;
  downloads: number;
  icon_url: string | null;
  categories: string[];
  versions: string[];
  project_type: ModrinthCategory;
  date_modified: string;
}

export interface CosmeticItem {
  id: string;
  name: string;
  description: string;
  accent: string;
  primary: string;
  url: string;
  isCustom?: boolean;
}

export interface CosmeticsManifest {
  generatedAt?: string;
  skins: CosmeticItem[];
  capes: CosmeticItem[];
}

export interface JavaRuntime {
  id: string;
  path: string;
  version: string;
  major: number;
  vendor: string;
  arch: string;
  managed?: boolean;
}

export type LaunchState = 'idle' | 'preparing' | 'downloading' | 'launching' | 'running';

export interface LogEntry {
  id: string;
  timestamp: string;
  level: 'INFO' | 'WARN' | 'MCLC' | 'JVM';
  message: string;
}

export interface BuildFileItem {
  path: string;
  label: string;
  category: 'Script' | 'Electron' | 'Packaging' | 'Guide';
  content: string;
}

export interface NetherStarDesktopBridge {
  isDesktop: boolean;
  platform: string;
  minimize: () => Promise<void>;
  maximize: () => Promise<void>;
  close: () => Promise<void>;
  loginMicrosoft: () => Promise<AccountProfile & { mclcAuth?: unknown }>;
  loginOffline: (username: string) => Promise<AccountProfile & { mclcAuth?: unknown }>;
  detectJava: () => Promise<JavaRuntime[]>;
  downloadJava: (majorVersion: 8 | 17 | 21) => Promise<JavaRuntime>;
  onJavaProgress: (cb: (data: { percent: number; status: string }) => void) => () => void;
  fetchVersions: () => Promise<{
    latest: { release: string; snapshot: string };
    versions: McVersionEntry[];
    fabricSupported: string[];
  }>;
  launchGame: (opts: unknown) => Promise<{ launched: boolean; instanceDir: string }>;
  onLaunchProgress: (
    cb: (data: { type: string; task: number; total: number; percent: number }) => void
  ) => () => void;
  onLaunchLog: (cb: (line: string) => void) => () => void;
  searchModrinth: (params: Record<string, unknown>) => Promise<{ hits: ModrinthSearchHit[]; total_hits: number }>;
  installModrinth: (params: Record<string, unknown>) => Promise<{
    projectId: string;
    versionNumber: string;
    filename: string;
    folder: string;
  }>;
  listInstalledMods: (instanceId: string) => Promise<Array<{ folder: string; filename: string; sizeBytes: number }>>;
  getCosmeticsManifest: () => Promise<CosmeticsManifest>;
  equipCosmetic: (payload: { skinUrl: string; capeUrl: string | null }) => Promise<{ saved: boolean }>;
}

declare global {
  interface Window {
    netherstar?: NetherStarDesktopBridge;
  }
}
