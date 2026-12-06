import test from 'node:test';
import assert from 'node:assert/strict';
import zlib from 'node:zlib';
import { buildZipBuffer, crc32Buffer } from './zipArchive';

test('crc32Buffer computes standard IEEE CRC-32', () => {
  assert.equal(crc32Buffer(Buffer.from('123456789', 'utf8')), 0xcbf43926);
});

test('buildZipBuffer produces valid PKZIP structure with deflate payload', () => {
  const payload = Buffer.from('console.log("NetherStar");', 'utf8');
  const zip = buildZipBuffer([
    { name: 'src/index.ts', data: payload },
    { name: 'README.txt', data: Buffer.from('hello', 'utf8') },
  ]);

  // Verify local file header magic PK\x03\x04
  assert.equal(zip.readUInt32LE(0), 0x04034b50);

  // Verify EOCD magic PK\x05\x06 at end
  const eocdOffset = zip.length - 22;
  assert.equal(zip.readUInt32LE(eocdOffset), 0x06054b50);
  assert.equal(zip.readUInt16LE(eocdOffset + 10), 2);

  // Verify first compressed entry inflates back to original bytes
  const nameLen = zip.readUInt16LE(26);
  const compSize = zip.readUInt32LE(18);
  const dataStart = 30 + nameLen;
  const inflated = zlib.inflateRawSync(zip.subarray(dataStart, dataStart + compSize));
  assert.deepEqual(inflated, payload);
});
