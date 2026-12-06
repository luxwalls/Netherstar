import { execFile } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pipeline } from 'node:stream/promises';
import { Readable } from 'node:stream';

export interface JavaInstallation {
  path: string;
  version: string;
  major: number;
  vendor: string;
  arch: string;
}

function parseJavaVersionOutput(stderr: string): { version: string; major: number; vendor: string } {
  const versionMatch = stderr.match(/version "([^"]+)"/);
  const rawVersion = versionMatch ? versionMatch[1] : 'unknown';
  let major = 0;
  if (rawVersion.startsWith('1.')) {
    major = parseInt(rawVersion.split('.')[1] || '0', 10);
  } else {
    major = parseInt(rawVersion.split('.')[0] || '0', 10);
  }
  const vendor = /Temurin|Eclipse Adoptium/i.test(stderr)
    ? 'Eclipse Temurin'
    : /OpenJDK/i.test(stderr)
      ? 'OpenJDK'
      : 'Oracle / System';
  return { version: rawVersion, major, vendor };
}

function probeJavaBinary(javaExe: string): Promise<JavaInstallation | null> {
  return new Promise((resolve) => {
    if (!fs.existsSync(javaExe)) {
      resolve(null);
      return;
    }
    execFile(javaExe, ['-version'], { timeout: 5000 }, (err, _stdout, stderr) => {
      if (err && !stderr) {
        resolve(null);
        return;
      }
      const parsed = parseJavaVersionOutput(stderr || '');
      if (!parsed.major) {
        resolve(null);
        return;
      }
      resolve({
        path: javaExe,
        version: parsed.version,
        major: parsed.major,
        vendor: parsed.vendor,
        arch: os.arch(),
      });
    });
  });
}

export async function detectJavaInstallations(runtimeBaseDir: string): Promise<JavaInstallation[]> {
  const candidates = new Set<string>();
  const exeName = process.platform === 'win32' ? 'javaw.exe' : 'java';
  const fallbackExe = process.platform === 'win32' ? 'java.exe' : 'java';

  if (process.env.JAVA_HOME) {
    candidates.add(path.join(process.env.JAVA_HOME, 'bin', exeName));
  }

  // Managed NetherStar runtimes
  if (fs.existsSync(runtimeBaseDir)) {
    for (const entry of fs.readdirSync(runtimeBaseDir)) {
      const candidate = path.join(runtimeBaseDir, entry, 'bin', exeName);
      if (fs.existsSync(candidate)) candidates.add(candidate);
      // macOS bundle layout
      const macCandidate = path.join(runtimeBaseDir, entry, 'Contents', 'Home', 'bin', exeName);
      if (fs.existsSync(macCandidate)) candidates.add(macCandidate);
    }
  }

  if (process.platform === 'win32') {
    const roots = [
      'C:\\Program Files\\Eclipse Adoptium',
      'C:\\Program Files\\Java',
      'C:\\Program Files\\Microsoft',
      'C:\\Program Files\\Zulu',
    ];
    for (const root of roots) {
      if (!fs.existsSync(root)) continue;
      for (const sub of fs.readdirSync(root)) {
        candidates.add(path.join(root, sub, 'bin', exeName));
        candidates.add(path.join(root, sub, 'bin', fallbackExe));
      }
    }
  } else if (process.platform === 'darwin') {
    const macRoot = '/Library/Java/JavaVirtualMachines';
    if (fs.existsSync(macRoot)) {
      for (const sub of fs.readdirSync(macRoot)) {
        candidates.add(path.join(macRoot, sub, 'Contents', 'Home', 'bin', 'java'));
      }
    }
  } else {
    const linuxRoot = '/usr/lib/jvm';
    if (fs.existsSync(linuxRoot)) {
      for (const sub of fs.readdirSync(linuxRoot)) {
        candidates.add(path.join(linuxRoot, sub, 'bin', 'java'));
      }
    }
    candidates.add('/usr/bin/java');
  }

  const results = await Promise.all(Array.from(candidates).map((c) => probeJavaBinary(c)));
  const unique = new Map<string, JavaInstallation>();
  for (const item of results) {
    if (item && !unique.has(item.path)) {
      unique.set(item.path, item);
    }
  }
  return Array.from(unique.values()).sort((a, b) => b.major - a.major);
}

export async function downloadAdoptiumTemurin(
  majorVersion: 8 | 17 | 21,
  runtimeBaseDir: string,
  onProgress: (percent: number, status: string) => void
): Promise<JavaInstallation> {
  const platformMap: Record<string, string> = {
    win32: 'windows',
    darwin: 'mac',
    linux: 'linux',
  };
  const archMap: Record<string, string> = {
    x64: 'x64',
    arm64: 'aarch64',
  };

  const osName = platformMap[process.platform] || 'linux';
  const archName = archMap[process.arch] || 'x64';
  const apiUrl = `https://api.adoptium.net/v3/assets/latest/${majorVersion}/hotspot?architecture=${archName}&image_type=jre&os=${osName}&vendor=eclipse`;

  onProgress(5, `Querying Eclipse Temurin ${majorVersion} release...`);
  const metaRes = await fetch(apiUrl, {
    headers: { 'User-Agent': 'NetherStarLauncher/1.0.0' },
  });
  if (!metaRes.ok) {
    throw new Error(`Adoptium API returned HTTP ${metaRes.status}`);
  }
  const assets = (await metaRes.json()) as Array<{
    binary: { package: { link: string; name: string; size: number } };
  }>;
  if (!assets.length) {
    throw new Error(`No Temurin ${majorVersion} JRE binary found for ${osName}/${archName}`);
  }

  const pkg = assets[0].binary.package;
  fs.mkdirSync(runtimeBaseDir, { recursive: true });
  const archivePath = path.join(runtimeBaseDir, pkg.name);
  const extractDir = path.join(runtimeBaseDir, `temurin-${majorVersion}`);

  onProgress(15, `Downloading ${pkg.name}...`);
  const downloadRes = await fetch(pkg.link, {
    headers: { 'User-Agent': 'NetherStarLauncher/1.0.0' },
  });
  if (!downloadRes.ok || !downloadRes.body) {
    throw new Error(`Failed to download Temurin archive: HTTP ${downloadRes.status}`);
  }

  const totalBytes = Number(downloadRes.headers.get('content-length') || pkg.size || 0);
  let downloaded = 0;

  const nodeStream = Readable.fromWeb(downloadRes.body as unknown as import('node:stream/web').ReadableStream);
  nodeStream.on('data', (chunk: Buffer) => {
    downloaded += chunk.length;
    if (totalBytes > 0) {
      const pct = 15 + Math.round((downloaded / totalBytes) * 65);
      onProgress(Math.min(80, pct), `Downloading Temurin ${majorVersion} (${Math.round(downloaded / 1048576)} MB)...`);
    }
  });

  await pipeline(nodeStream, fs.createWriteStream(archivePath));

  onProgress(85, `Extracting Temurin ${majorVersion} runtime...`);
  fs.rmSync(extractDir, { recursive: true, force: true });
  fs.mkdirSync(extractDir, { recursive: true });

  await new Promise<void>((resolve, reject) => {
    if (archivePath.endsWith('.zip') && process.platform === 'win32') {
      execFile(
        'powershell.exe',
        ['-NoProfile', '-Command', `Expand-Archive -Path '${archivePath}' -DestinationPath '${extractDir}' -Force`],
        (err) => (err ? reject(err) : resolve())
      );
    } else {
      execFile('tar', ['-xf', archivePath, '-C', extractDir, '--strip-components=1'], (err) =>
        err ? reject(err) : resolve()
      );
    }
  });

  // Flatten single nested folder on Windows zip extraction if present
  const entries = fs.readdirSync(extractDir);
  if (entries.length === 1) {
    const inner = path.join(extractDir, entries[0]);
    if (fs.statSync(inner).isDirectory() && fs.existsSync(path.join(inner, 'bin'))) {
      for (const child of fs.readdirSync(inner)) {
        fs.renameSync(path.join(inner, child), path.join(extractDir, child));
      }
      fs.rmdirSync(inner);
    }
  }

  fs.rmSync(archivePath, { force: true });
  onProgress(95, 'Verifying extracted Java binary...');

  const exeName = process.platform === 'win32' ? 'javaw.exe' : 'java';
  const javaBin =
    process.platform === 'darwin'
      ? path.join(extractDir, 'Contents', 'Home', 'bin', 'java')
      : path.join(extractDir, 'bin', exeName);

  const verified = await probeJavaBinary(javaBin);
  if (!verified) {
    throw new Error('Downloaded Java runtime failed verification');
  }
  onProgress(100, `Temurin ${verified.major} ready`);
  return verified;
}
