import type {
  LoaderType,
  McVersionEntry,
  ModrinthCategory,
  PerformanceMode,
} from '../types/launcher';

export interface PerformancePreset {
  id: PerformanceMode;
  label: string;
  recommendedRamGb: number;
  renderDistance: number;
  simulationDistance: number;
  windowWidth: number;
  windowHeight: number;
  graphicsMode: 0 | 1; // 0 = Fast, 1 = Fancy
  entityShadows: boolean;
  particles: 0 | 1 | 2; // 0 = All, 1 = Decreased, 2 = Minimal
  clouds: 'false' | 'fast' | 'true';
  mipmapLevels: number;
  biomeBlendRadius: number;
  summary: string;
}

export const POTATO_FPS_MOD_PACK = [
  { projectId: 'AANobbMI', title: 'Sodium', slug: 'sodium' },
  { projectId: 'gvQqBUqZ', title: 'Lithium', slug: 'lithium' },
  { projectId: 'uXXizFIs', title: 'FerriteCore', slug: 'ferritecore' },
  { projectId: 'NNAgCjsB', title: 'Entity Culling', slug: 'entityculling' },
  { projectId: '5ZwdcRci', title: 'ImmediatelyFast', slug: 'immediatelyfast' },
] as const;

export function getPerformancePreset(mode: PerformanceMode): PerformancePreset {
  switch (mode) {
    case 'potato':
      return {
        id: 'potato',
        label: 'Potato FPS Boost',
        recommendedRamGb: 3,
        renderDistance: 5,
        simulationDistance: 5,
        windowWidth: 854,
        windowHeight: 480,
        graphicsMode: 0,
        entityShadows: false,
        particles: 2,
        clouds: 'false',
        mipmapLevels: 0,
        biomeBlendRadius: 0,
        summary: '5-chunk render · 854x480 · Fast graphics · No clouds/shadows · Low-RAM GC',
      };
    case 'quality':
      return {
        id: 'quality',
        label: 'Quality',
        recommendedRamGb: 8,
        renderDistance: 16,
        simulationDistance: 12,
        windowWidth: 1920,
        windowHeight: 1080,
        graphicsMode: 1,
        entityShadows: true,
        particles: 0,
        clouds: 'true',
        mipmapLevels: 4,
        biomeBlendRadius: 5,
        summary: '16-chunk render · 1080p · Fancy graphics · Full particles & mipmaps',
      };
    case 'balanced':
    default:
      return {
        id: 'balanced',
        label: 'Balanced',
        recommendedRamGb: 6,
        renderDistance: 10,
        simulationDistance: 8,
        windowWidth: 1280,
        windowHeight: 720,
        graphicsMode: 1,
        entityShadows: true,
        particles: 1,
        clouds: 'fast',
        mipmapLevels: 2,
        biomeBlendRadius: 2,
        summary: '10-chunk render · 720p · Fast clouds · Balanced memory GC',
      };
  }
}

export function buildMinecraftOptionsPatch(mode: PerformanceMode): Record<string, string> {
  const preset = getPerformancePreset(mode);
  return {
    renderDistance: String(preset.renderDistance),
    simulationDistance: String(preset.simulationDistance),
    graphicsMode: String(preset.graphicsMode),
    entityShadows: String(preset.entityShadows),
    particles: String(preset.particles),
    renderClouds: preset.clouds,
    mipmapLevels: String(preset.mipmapLevels),
    biomeBlendRadius: String(preset.biomeBlendRadius),
    enableVsync: mode === 'potato' ? 'false' : 'true',
    maxFps: mode === 'potato' ? '260' : '144',
  };
}

export function formatDownloadCount(count: number): string {
  if (!Number.isFinite(count) || count < 0) return '0';
  if (count >= 1_000_000) {
    return `${(count / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  }
  if (count >= 1_000) {
    return `${(count / 1_000).toFixed(1).replace(/\.0$/, '')}K`;
  }
  return String(Math.round(count));
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes >= 1_073_741_824) return `${(bytes / 1_073_741_824).toFixed(2)} GB`;
  if (bytes >= 1_048_576) return `${(bytes / 1_048_576).toFixed(1)} MB`;
  if (bytes >= 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${bytes} B`;
}

export function computeJvmArgs(
  ramGb: number,
  loader: LoaderType,
  perfMode: PerformanceMode = 'balanced'
): string[] {
  const clampedRam = Math.max(2, Math.min(16, Math.round(ramGb)));
  const minRam = perfMode === 'potato' ? 2 : Math.max(2, Math.floor(clampedRam / 2));
  const args = [
    `-Xms${minRam}G`,
    `-Xmx${clampedRam}G`,
    '-XX:+UseG1GC',
    '-XX:+ParallelRefProcEnabled',
    '-XX:MaxGCPauseMillis=200',
    '-XX:+UnlockExperimentalVMOptions',
    '-XX:G1NewSizePercent=30',
    '-XX:G1MaxNewSizePercent=40',
    '-XX:G1HeapRegionSize=8M',
  ];

  if (perfMode === 'potato') {
    args.push(
      '-XX:InitiatingHeapOccupancyPercent=15',
      '-XX:G1ReservePercent=20',
      '-Dsun.java2d.noddraw=true'
    );
  }

  if (loader === 'fabric') {
    args.push('-Dfabric.log.level=info');
  } else if (loader === 'forge') {
    args.push('-Dfml.ignoreInvalidMinecraftCertificates=true');
  }
  return args;
}

export function getModrinthTargetFolder(category: ModrinthCategory): string {
  switch (category) {
    case 'mod':
      return 'mods';
    case 'modpack':
      return 'modpacks';
    case 'shader':
      return 'shaderpacks';
    case 'resourcepack':
      return 'resourcepacks';
  }
}

export function validateOfflineUsername(raw: string): { valid: boolean; cleaned: string; error?: string } {
  const cleaned = raw.trim();
  if (cleaned.length < 3 || cleaned.length > 16) {
    return {
      valid: false,
      cleaned,
      error: 'Username must be between 3 and 16 characters.',
    };
  }
  if (!/^[a-zA-Z0-9_]+$/.test(cleaned)) {
    return {
      valid: false,
      cleaned,
      error: 'Only letters, numbers, and underscores are allowed.',
    };
  }
  return { valid: true, cleaned };
}

export function filterMinecraftVersions(
  versions: McVersionEntry[],
  loader: LoaderType,
  fabricSupported: string[],
  showSnapshots: boolean
): McVersionEntry[] {
  const fabricSet = new Set(fabricSupported);
  return versions.filter((v) => {
    if (!showSnapshots && v.type !== 'release') return false;
    if (loader === 'fabric' && fabricSet.size > 0 && !fabricSet.has(v.id)) {
      return false;
    }
    return true;
  });
}

export function getRecommendedJavaMajor(mcVersion: string): 8 | 17 | 21 {
  const parts = mcVersion.split('.').map((n) => parseInt(n, 10));
  const minor = parts[1] || 20;
  const patch = parts[2] || 0;
  if (minor > 20 || (minor === 20 && patch >= 5)) return 21;
  if (minor >= 17) return 17;
  return 8;
}
