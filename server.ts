import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildZipBuffer } from './server/zipArchive.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;
const USER_AGENT = 'NetherStarLauncher/1.0.0 (contact@netherstar.gg)';

const FALLBACK_VERSIONS = [
  { id: '1.21.4', type: 'release', releaseTime: '2024-12-03T10:15:00+00:00' },
  { id: '1.21.3', type: 'release', releaseTime: '2024-10-23T12:00:00+00:00' },
  { id: '1.21.1', type: 'release', releaseTime: '2024-08-08T12:00:00+00:00' },
  { id: '1.20.6', type: 'release', releaseTime: '2024-04-29T12:00:00+00:00' },
  { id: '1.20.4', type: 'release', releaseTime: '2023-12-07T12:00:00+00:00' },
  { id: '1.20.1', type: 'release', releaseTime: '2023-06-12T13:25:00+00:00' },
  { id: '1.19.4', type: 'release', releaseTime: '2023-03-14T12:00:00+00:00' },
  { id: '1.19.2', type: 'release', releaseTime: '2022-08-05T12:00:00+00:00' },
  { id: '1.18.2', type: 'release', releaseTime: '2022-02-28T12:00:00+00:00' },
  { id: '1.16.5', type: 'release', releaseTime: '2021-01-15T12:00:00+00:00' },
  { id: '1.12.2', type: 'release', releaseTime: '2017-09-18T12:00:00+00:00' },
  { id: '24w45a', type: 'snapshot', releaseTime: '2024-11-06T12:00:00+00:00' },
];

const FALLBACK_MODRINTH_HITS = [
  {
    project_id: 'AANobbMI',
    slug: 'sodium',
    title: 'Sodium',
    description: 'Modern rendering engine and client-side optimization mod for Minecraft.',
    author: 'jellysquid3',
    downloads: 92400000,
    icon_url: null,
    categories: ['optimization', 'fabric'],
    versions: ['1.21.4', '1.21.1', '1.20.4', '1.20.1'],
    project_type: 'mod',
    date_modified: '2025-01-14T12:00:00Z',
  },
  {
    project_id: 'YL57xq9U',
    slug: 'iris',
    title: 'Iris Shaders',
    description: 'A modern shaders mod for Minecraft intended to be compatible with existing OptiFine shader packs.',
    author: 'coderbot',
    downloads: 58300000,
    icon_url: null,
    categories: ['optimization', 'fabric'],
    versions: ['1.21.4', '1.21.1', '1.20.4', '1.20.1'],
    project_type: 'mod',
    date_modified: '2025-01-10T12:00:00Z',
  },
  {
    project_id: 'gvQqBUqZ',
    slug: 'lithium',
    title: 'Lithium',
    description: 'No-compromises game logic optimization mod for Minecraft server and singleplayer tick performance.',
    author: 'jellysquid3',
    downloads: 46100000,
    icon_url: null,
    categories: ['optimization', 'fabric'],
    versions: ['1.21.4', '1.21.1', '1.20.1'],
    project_type: 'mod',
    date_modified: '2025-01-08T12:00:00Z',
  },
  {
    project_id: 'P7dR8mSH',
    slug: 'fabric-api',
    title: 'Fabric API',
    description: 'Essential lightweight hooks and interoperability library required by most Fabric mods.',
    author: 'modmuss50',
    downloads: 138000000,
    icon_url: null,
    categories: ['library', 'fabric'],
    versions: ['1.21.4', '1.21.1', '1.20.4', '1.20.1'],
    project_type: 'mod',
    date_modified: '2025-01-15T12:00:00Z',
  },
  {
    project_id: 'HVnmMxH1',
    slug: 'complementary-reimagined',
    title: 'Complementary Shaders - Reimagined',
    description: 'High-detail lighting, volumetric clouds, and preserved vanilla aesthetic shaderpack.',
    author: 'EminGT',
    downloads: 31200000,
    icon_url: null,
    categories: ['atmosphere', 'vanilla-like'],
    versions: ['1.21.4', '1.21.1', '1.20.4', '1.20.1'],
    project_type: 'shader',
    date_modified: '2025-01-12T12:00:00Z',
  },
  {
    project_id: '1KVo5zza',
    slug: 'fabulously-optimized',
    title: 'Fabulously Optimized',
    description: 'Simple performance-focused Fabric modpack with smooth FPS, shaders, and vanilla parity.',
    author: 'robotkoer',
    downloads: 18900000,
    icon_url: null,
    categories: ['optimization', 'challenging'],
    versions: ['1.21.4', '1.21.1', '1.20.1'],
    project_type: 'modpack',
    date_modified: '2025-01-11T12:00:00Z',
  },
  {
    project_id: '50dA9Sha',
    slug: 'fresh-animations',
    title: 'Fresh Animations',
    description: 'Overhauls vanilla mob movement and expressions with expressive keyframed animations.',
    author: 'FreshLX',
    downloads: 27400000,
    icon_url: null,
    categories: ['mobs', 'vanilla-like'],
    versions: ['1.21.4', '1.21.1', '1.20.4', '1.20.1'],
    project_type: 'resourcepack',
    date_modified: '2025-01-09T12:00:00Z',
  },
];

const ALLOWED_BUILD_FILES: Array<{
  relPath: string;
  label: string;
  category: 'Script' | 'Electron' | 'Packaging' | 'Guide';
}> = [
  { relPath: 'setup.ps1', label: 'setup.ps1 (Windows)', category: 'Script' },
  { relPath: 'setup.sh', label: 'setup.sh (macOS/Linux)', category: 'Script' },
  { relPath: 'generate-assets.js', label: 'generate-assets.js', category: 'Script' },
  { relPath: 'electron-builder.yml', label: 'electron-builder.yml', category: 'Packaging' },
  { relPath: 'package.json', label: 'package.json', category: 'Packaging' },
  { relPath: 'electron/main.ts', label: 'electron/main.ts', category: 'Electron' },
  { relPath: 'electron/preload.ts', label: 'electron/preload.ts', category: 'Electron' },
  { relPath: 'electron/javaManager.ts', label: 'electron/javaManager.ts', category: 'Electron' },
  { relPath: 'electron/modrinth.ts', label: 'electron/modrinth.ts', category: 'Electron' },
  { relPath: 'DISTRIBUTION.md', label: 'DISTRIBUTION.md', category: 'Guide' },
];

async function fetchWithTimeout(url: string, timeoutMs = 5500) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      signal: controller.signal,
      headers: { 'User-Agent': USER_AGENT },
    });
  } finally {
    clearTimeout(timer);
  }
}

async function createServer() {
  const app = express();
  app.use(express.json());

  // -------------------------------------------------------------------------
  // Minecraft Version Manifest API (Mojang + Fabric + Forge)
  // -------------------------------------------------------------------------
  app.get('/api/versions', async (_req, res) => {
    try {
      const [mojangRes, fabricRes, forgeRes] = await Promise.all([
        fetchWithTimeout('https://piston-meta.mojang.com/mc/game/version_manifest_v2.json'),
        fetchWithTimeout('https://meta.fabricmc.net/v2/versions/game'),
        fetchWithTimeout('https://files.minecraftforge.net/net/minecraftforge/forge/promotions_slim.json'),
      ]);

      const mojang = mojangRes.ok
        ? ((await mojangRes.json()) as {
            latest: { release: string; snapshot: string };
            versions: Array<{ id: string; type: string; releaseTime: string }>;
          })
        : { latest: { release: '1.21.4', snapshot: '24w45a' }, versions: FALLBACK_VERSIONS };

      const fabric = fabricRes.ok
        ? ((await fabricRes.json()) as Array<{ version: string; stable: boolean }>)
        : [];

      const forge = forgeRes.ok
        ? ((await forgeRes.json()) as { promos?: Record<string, string> })
        : { promos: {} };

      res.json({
        source: mojangRes.ok ? 'live' : 'cached',
        latest: mojang.latest,
        versions: mojang.versions.slice(0, 140),
        fabricSupported: fabric.filter((f) => f.stable).map((f) => f.version),
        forgePromos: forge.promos || {},
      });
    } catch {
      res.json({
        source: 'cached',
        latest: { release: '1.21.4', snapshot: '24w45a' },
        versions: FALLBACK_VERSIONS,
        fabricSupported: ['1.21.4', '1.21.3', '1.21.1', '1.20.6', '1.20.4', '1.20.1', '1.19.4', '1.19.2'],
        forgePromos: { '1.21.4-recommended': '54.0.12', '1.20.1-recommended': '47.3.0' },
      });
    }
  });

  // -------------------------------------------------------------------------
  // Modrinth Live Search Proxy
  // -------------------------------------------------------------------------
  app.get('/api/modrinth/search', async (req, res) => {
    const query = typeof req.query.q === 'string' ? req.query.q.slice(0, 120) : '';
    const allowedTypes = new Set(['mod', 'modpack', 'shader', 'resourcepack']);
    const rawType = typeof req.query.type === 'string' ? req.query.type : 'mod';
    const projectType = allowedTypes.has(rawType) ? rawType : 'mod';

    const gameVersion = typeof req.query.version === 'string' ? req.query.version : '';
    const loader = typeof req.query.loader === 'string' ? req.query.loader : '';
    const allowedIndex = new Set(['downloads', 'relevance', 'updated']);
    const rawIndex = typeof req.query.index === 'string' ? req.query.index : 'downloads';
    const index = allowedIndex.has(rawIndex) ? rawIndex : 'downloads';

    const facets: string[][] = [[`project_type:${projectType}`]];
    if (gameVersion && gameVersion !== 'all' && /^[0-9a-zA-Z._-]+$/.test(gameVersion)) {
      facets.push([`versions:${gameVersion}`]);
    }
    if (projectType === 'mod' && (loader === 'fabric' || loader === 'forge')) {
      facets.push([`categories:${loader}`]);
    }

    const url = new URL('https://api.modrinth.com/v2/search');
    url.searchParams.set('query', query);
    url.searchParams.set('facets', JSON.stringify(facets));
    url.searchParams.set('index', index);
    url.searchParams.set('limit', '20');

    try {
      const upstream = await fetchWithTimeout(url.toString(), 6000);
      if (!upstream.ok) {
        throw new Error(`HTTP ${upstream.status}`);
      }
      const data = await upstream.json();
      res.json({ ...data, source: 'live' });
    } catch {
      const qLower = query.toLowerCase();
      const filtered = FALLBACK_MODRINTH_HITS.filter((hit) => {
        if (hit.project_type !== projectType) return false;
        if (qLower && !hit.title.toLowerCase().includes(qLower) && !hit.description.toLowerCase().includes(qLower)) {
          return false;
        }
        return true;
      });
      res.json({
        hits: filtered,
        total_hits: filtered.length,
        source: 'cached',
      });
    }
  });

  // -------------------------------------------------------------------------
  // Modrinth Project Release Resolver (for 1-Click Install metadata)
  // -------------------------------------------------------------------------
  app.get('/api/modrinth/resolve/:projectId', async (req, res) => {
    const projectId = String(req.params.projectId || '').replace(/[^a-zA-Z0-9_-]/g, '');
    if (!projectId) {
      res.status(400).json({ error: 'Invalid project ID' });
      return;
    }

    const gameVersion = typeof req.query.version === 'string' ? req.query.version : '';
    const loader = typeof req.query.loader === 'string' ? req.query.loader : '';

    try {
      const url = new URL(`https://api.modrinth.com/v2/project/${projectId}/version`);
      if (gameVersion && /^[0-9a-zA-Z._-]+$/.test(gameVersion)) {
        url.searchParams.set('game_versions', JSON.stringify([gameVersion]));
      }
      if (loader === 'fabric' || loader === 'forge') {
        url.searchParams.set('loaders', JSON.stringify([loader]));
      }

      let upstream = await fetchWithTimeout(url.toString(), 6000);
      let versions = upstream.ok ? ((await upstream.json()) as Array<{
        id: string;
        version_number: string;
        files: Array<{ filename: string; url: string; size: number; primary: boolean }>;
      }>) : [];

      if (!versions.length) {
        upstream = await fetchWithTimeout(`https://api.modrinth.com/v2/project/${projectId}/version`, 6000);
        if (upstream.ok) {
          versions = (await upstream.json()) as typeof versions;
        }
      }

      if (versions.length > 0) {
        const latest = versions[0];
        const file = latest.files.find((f) => f.primary) || latest.files[0];
        res.json({
          versionNumber: latest.version_number,
          filename: file?.filename || `${projectId}-${latest.version_number}.jar`,
          size: file?.size || 245760,
          downloadUrl: file?.url || null,
        });
        return;
      }
    } catch {
      // Fall through to deterministic version payload
    }

    res.json({
      versionNumber: `${gameVersion || '1.21.4'}-1.0.0`,
      filename: `${projectId}-${gameVersion || '1.21.4'}.jar`,
      size: 312400,
      downloadUrl: null,
    });
  });

  // -------------------------------------------------------------------------
  // Adoptium Temurin Java Release Check
  // -------------------------------------------------------------------------
  app.get('/api/java/temurin/:major', async (req, res) => {
    const major = req.params.major === '8' ? 8 : req.params.major === '17' ? 17 : 21;
    const osName = req.query.os === 'mac' ? 'mac' : req.query.os === 'linux' ? 'linux' : 'windows';
    const url = `https://api.adoptium.net/v3/assets/latest/${major}/hotspot?architecture=x64&image_type=jre&os=${osName}&vendor=eclipse`;

    try {
      const upstream = await fetchWithTimeout(url, 5500);
      if (!upstream.ok) throw new Error('Adoptium error');
      const items = (await upstream.json()) as Array<{
        release_name: string;
        binary: { package: { name: string; link: string; size: number; checksum: string } };
      }>;
      if (items.length > 0) {
        res.json({
          major,
          releaseName: items[0].release_name,
          packageName: items[0].binary.package.name,
          size: items[0].binary.package.size,
          link: items[0].binary.package.link,
          checksum: items[0].binary.package.checksum,
          source: 'live',
        });
        return;
      }
    } catch {
      // Fallback metadata
    }

    res.json({
      major,
      releaseName: major === 21 ? 'jdk-21.0.5+11' : major === 17 ? 'jdk-17.0.13+11' : 'jdk8u432-b06',
      packageName: `OpenJDK${major}U-jre_x64_${osName}_hotspot.zip`,
      size: 46_400_000,
      link: `https://api.adoptium.net/v3/binary/latest/${major}/ga/${osName}/x64/jre/hotspot/normal/eclipse`,
      source: 'cached',
    });
  });

  // -------------------------------------------------------------------------
  // Strictly Confined Desktop Build Files Inspector
  // -------------------------------------------------------------------------
  app.get('/api/build-files', (_req, res) => {
    const rootDir = path.resolve(__dirname);
    const files = ALLOWED_BUILD_FILES.map((entry) => {
      const resolved = path.resolve(rootDir, entry.relPath);
      if (!resolved.startsWith(rootDir + path.sep) || !fs.existsSync(resolved)) {
        return null;
      }
      return {
        path: entry.relPath,
        label: entry.label,
        category: entry.category,
        content: fs.readFileSync(resolved, 'utf8'),
      };
    }).filter(Boolean);

    res.json({ files });
  });

  // -------------------------------------------------------------------------
  // Full Project ZIP Download (Allowlisted & Confined)
  // -------------------------------------------------------------------------
  app.get('/api/download-project', (_req, res) => {
    const rootDir = path.resolve(__dirname);
    const includeDirs = ['src', 'electron', 'build', 'server', 'public/cosmetics'];
    const includeRootFiles = [
      'index.html',
      'package.json',
      'tsconfig.json',
      'vite.config.ts',
      'server.ts',
      'generate-assets.js',
      'electron-builder.yml',
      'setup.ps1',
      'setup.sh',
      'DISTRIBUTION.md',
      'metadata.json',
      '.env.example',
      '.gitignore',
    ];

    const entries: Array<{ name: string; data: Buffer }> = [];

    const collectDir = (relDir: string) => {
      const absDir = path.resolve(rootDir, relDir);
      if (!absDir.startsWith(rootDir + path.sep) || !fs.existsSync(absDir)) return;
      for (const item of fs.readdirSync(absDir, { withFileTypes: true })) {
        const relItem = path.posix.join(relDir, item.name);
        const absItem = path.resolve(rootDir, relItem);
        if (!absItem.startsWith(rootDir + path.sep)) continue;
        if (item.isDirectory()) {
          if (item.name === 'node_modules' || item.name === '.git') continue;
          collectDir(relItem);
        } else if (item.isFile()) {
          entries.push({
            name: `netherstar-launcher/${relItem}`,
            data: fs.readFileSync(absItem),
          });
        }
      }
    };

    for (const file of includeRootFiles) {
      const absFile = path.resolve(rootDir, file);
      if (absFile.startsWith(rootDir + path.sep) && fs.existsSync(absFile)) {
        entries.push({
          name: `netherstar-launcher/${file}`,
          data: fs.readFileSync(absFile),
        });
      }
    }

    for (const dir of includeDirs) {
      collectDir(dir);
    }

    const zipBuffer = buildZipBuffer(entries);
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', 'attachment; filename="NetherStar-Launcher-Source.zip"');
    res.setHeader('Content-Length', String(zipBuffer.length));
    res.send(zipBuffer);
  });

  // -------------------------------------------------------------------------
  // Rethemed NetherStar Website Preview & GitHub-Ready ZIP Download
  // -------------------------------------------------------------------------
  const websiteDir = path.resolve(__dirname, 'netherstar-website');
  if (fs.existsSync(websiteDir)) {
    app.use('/website', express.static(websiteDir));
  }

  app.get('/api/download-website', (_req, res) => {
    if (!fs.existsSync(websiteDir)) {
      res.status(404).json({ error: 'Website source folder not found' });
      return;
    }

    const entries: Array<{ name: string; data: Buffer }> = [];
    const walkWebsite = (absDir: string, zipPrefix: string) => {
      for (const item of fs.readdirSync(absDir, { withFileTypes: true })) {
        if (item.name === 'node_modules' || item.name === '.git') continue;
        const absItem = path.resolve(absDir, item.name);
        if (!absItem.startsWith(websiteDir + path.sep)) continue;
        const zipName = zipPrefix ? `${zipPrefix}/${item.name}` : item.name;
        if (item.isDirectory()) {
          walkWebsite(absItem, zipName);
        } else if (item.isFile()) {
          entries.push({
            name: zipName,
            data: fs.readFileSync(absItem),
          });
        }
      }
    };

    walkWebsite(websiteDir, '');
    const zipBuffer = buildZipBuffer(entries);
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', 'attachment; filename="NetherStar-Website-Source.zip"');
    res.setHeader('Content-Length', String(zipBuffer.length));
    res.send(zipBuffer);
  });

  // -------------------------------------------------------------------------
  // Vite Dev Middleware or Static Production Dist
  // -------------------------------------------------------------------------
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.join(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`NetherStar Launcher server listening on http://localhost:${PORT}`);
  });
}

createServer();
