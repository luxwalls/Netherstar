import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildMinecraftOptionsPatch,
  computeJvmArgs,
  filterMinecraftVersions,
  formatBytes,
  formatDownloadCount,
  getModrinthTargetFolder,
  getPerformancePreset,
  getRecommendedJavaMajor,
  validateOfflineUsername,
} from './launcherLogic';

test('formatDownloadCount formats millions, thousands, and small numbers cleanly', () => {
  assert.equal(formatDownloadCount(14_230_000), '14.2M');
  assert.equal(formatDownloadCount(2_000_000), '2M');
  assert.equal(formatDownloadCount(84_500), '84.5K');
  assert.equal(formatDownloadCount(950), '950');
  assert.equal(formatDownloadCount(-5), '0');
});

test('formatBytes formats byte sizes cleanly', () => {
  assert.equal(formatBytes(0), '0 B');
  assert.equal(formatBytes(2048), '2 KB');
  assert.equal(formatBytes(5_242_880), '5.0 MB');
  assert.equal(formatBytes(2_147_483_648), '2.00 GB');
});

test('computeJvmArgs clamps memory and appends potato + loader flags', () => {
  const fabricArgs = computeJvmArgs(8, 'fabric');
  assert.ok(fabricArgs.includes('-Xms4G'));
  assert.ok(fabricArgs.includes('-Xmx8G'));
  assert.ok(fabricArgs.includes('-Dfabric.log.level=info'));

  const potatoArgs = computeJvmArgs(3, 'fabric', 'potato');
  assert.ok(potatoArgs.includes('-Xms2G'));
  assert.ok(potatoArgs.includes('-Xmx3G'));
  assert.ok(potatoArgs.includes('-XX:InitiatingHeapOccupancyPercent=15'));
  assert.ok(potatoArgs.includes('-Dsun.java2d.noddraw=true'));

  const clampedArgs = computeJvmArgs(64, 'forge');
  assert.ok(clampedArgs.includes('-Xmx16G'));
  assert.ok(clampedArgs.includes('-Dfml.ignoreInvalidMinecraftCertificates=true'));
});

test('getPerformancePreset and buildMinecraftOptionsPatch configure Potato PC FPS optimizations', () => {
  const potato = getPerformancePreset('potato');
  assert.equal(potato.renderDistance, 5);
  assert.equal(potato.windowWidth, 854);
  assert.equal(potato.entityShadows, false);

  const opts = buildMinecraftOptionsPatch('potato');
  assert.equal(opts.renderDistance, '5');
  assert.equal(opts.graphicsMode, '0');
  assert.equal(opts.renderClouds, 'false');
  assert.equal(opts.enableVsync, 'false');
  assert.equal(opts.mipmapLevels, '0');
});

test('getModrinthTargetFolder maps categories to instance directories', () => {
  assert.equal(getModrinthTargetFolder('mod'), 'mods');
  assert.equal(getModrinthTargetFolder('shader'), 'shaderpacks');
  assert.equal(getModrinthTargetFolder('resourcepack'), 'resourcepacks');
  assert.equal(getModrinthTargetFolder('modpack'), 'modpacks');
});

test('validateOfflineUsername enforces Mojang 3-16 alphanumeric rules', () => {
  assert.deepEqual(validateOfflineUsername('  Nether_Hero99 '), {
    valid: true,
    cleaned: 'Nether_Hero99',
  });
  assert.equal(validateOfflineUsername('ab').valid, false);
  assert.equal(validateOfflineUsername('player with spaces').valid, false);
  assert.equal(validateOfflineUsername('this_name_is_far_too_long').valid, false);
});

test('filterMinecraftVersions respects snapshot toggle and Fabric support', () => {
  const versions = [
    { id: '1.21.4', type: 'release', releaseTime: '2024-12-03T00:00:00Z' },
    { id: '24w45a', type: 'snapshot', releaseTime: '2024-11-06T00:00:00Z' },
    { id: '1.20.1', type: 'release', releaseTime: '2023-06-12T00:00:00Z' },
    { id: '1.12.2', type: 'release', releaseTime: '2017-09-18T00:00:00Z' },
  ];
  const releasesOnly = filterMinecraftVersions(versions, 'vanilla', [], false);
  assert.equal(releasesOnly.length, 3);

  const fabricOnly = filterMinecraftVersions(versions, 'fabric', ['1.21.4', '1.20.1'], false);
  assert.deepEqual(
    fabricOnly.map((v) => v.id),
    ['1.21.4', '1.20.1']
  );
});

test('getRecommendedJavaMajor picks Java 21 for 1.20.5+, Java 17 for 1.17-1.20.4, Java 8 older', () => {
  assert.equal(getRecommendedJavaMajor('1.21.4'), 21);
  assert.equal(getRecommendedJavaMajor('1.20.5'), 21);
  assert.equal(getRecommendedJavaMajor('1.20.1'), 17);
  assert.equal(getRecommendedJavaMajor('1.12.2'), 8);
});
