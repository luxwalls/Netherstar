import fs from 'node:fs';
import path from 'node:path';
import { pipeline } from 'node:stream/promises';
import { Readable } from 'node:stream';

const MODRINTH_API = 'https://api.modrinth.com/v2';
const USER_AGENT = 'NetherStarLauncher/1.0.0 (contact@netherstar.gg)';

export type ModrinthProjectType = 'mod' | 'modpack' | 'shader' | 'resourcepack';

export interface ModrinthSearchParams {
  query: string;
  projectType: ModrinthProjectType;
  gameVersion?: string;
  loader?: string;
  index?: 'relevance' | 'downloads' | 'updated';
  limit?: number;
}

export async function searchModrinthProjects(params: ModrinthSearchParams) {
  const facets: string[][] = [[`project_type:${params.projectType}`]];
  if (params.gameVersion && params.gameVersion !== 'all') {
    facets.push([`versions:${params.gameVersion}`]);
  }
  if (params.loader && params.projectType === 'mod' && params.loader !== 'vanilla') {
    facets.push([`categories:${params.loader}`]);
  }

  const url = new URL(`${MODRINTH_API}/search`);
  url.searchParams.set('query', params.query || '');
  url.searchParams.set('facets', JSON.stringify(facets));
  url.searchParams.set('index', params.index || 'downloads');
  url.searchParams.set('limit', String(params.limit || 24));

  const res = await fetch(url.toString(), {
    headers: { 'User-Agent': USER_AGENT },
  });
  if (!res.ok) {
    throw new Error(`Modrinth search failed: HTTP ${res.status}`);
  }
  return res.json();
}

export function resolveFolderForType(projectType: ModrinthProjectType): string {
  switch (projectType) {
    case 'mod':
      return 'mods';
    case 'shader':
      return 'shaderpacks';
    case 'resourcepack':
      return 'resourcepacks';
    case 'modpack':
      return 'modpacks';
  }
}

export async function installModrinthProject(opts: {
  projectId: string;
  projectType: ModrinthProjectType;
  gameVersion: string;
  loader: string;
  instanceDir: string;
}) {
  const versionsUrl = new URL(`${MODRINTH_API}/project/${encodeURIComponent(opts.projectId)}/version`);
  if (opts.gameVersion) {
    versionsUrl.searchParams.set('game_versions', JSON.stringify([opts.gameVersion]));
  }
  if (opts.projectType === 'mod' && opts.loader && opts.loader !== 'vanilla') {
    versionsUrl.searchParams.set('loaders', JSON.stringify([opts.loader]));
  }

  let res = await fetch(versionsUrl.toString(), {
    headers: { 'User-Agent': USER_AGENT },
  });
  let versions = (res.ok ? await res.json() : []) as Array<{
    id: string;
    version_number: string;
    files: Array<{ url: string; filename: string; primary: boolean; size: number }>;
  }>;

  // Fallback to latest version if exact gameVersion/loader filter returned empty
  if (!versions.length) {
    res = await fetch(`${MODRINTH_API}/project/${encodeURIComponent(opts.projectId)}/version`, {
      headers: { 'User-Agent': USER_AGENT },
    });
    if (!res.ok) {
      throw new Error(`Modrinth version lookup failed: HTTP ${res.status}`);
    }
    versions = (await res.json()) as typeof versions;
  }

  if (!versions.length) {
    throw new Error('No downloadable release files found for this project.');
  }

  const latest = versions[0];
  const primaryFile = latest.files.find((f) => f.primary) || latest.files[0];
  if (!primaryFile) {
    throw new Error('No file payload found on Modrinth version.');
  }

  const subFolder = resolveFolderForType(opts.projectType);
  const targetDir = path.resolve(opts.instanceDir, subFolder);
  fs.mkdirSync(targetDir, { recursive: true });

  // Sanitize filename & enforce strict path confinement inside targetDir
  const safeName = path.basename(primaryFile.filename).replace(/[^a-zA-Z0-9._-]/g, '_');
  const destPath = path.resolve(targetDir, safeName);
  if (!destPath.startsWith(targetDir + path.sep)) {
    throw new Error('Invalid destination path.');
  }

  const fileRes = await fetch(primaryFile.url, {
    headers: { 'User-Agent': USER_AGENT },
  });
  if (!fileRes.ok || !fileRes.body) {
    throw new Error(`Download failed: HTTP ${fileRes.status}`);
  }

  const nodeStream = Readable.fromWeb(fileRes.body as unknown as import('node:stream/web').ReadableStream);
  await pipeline(nodeStream, fs.createWriteStream(destPath));

  return {
    projectId: opts.projectId,
    versionNumber: latest.version_number,
    filename: safeName,
    installedPath: destPath,
    folder: subFolder,
  };
}
