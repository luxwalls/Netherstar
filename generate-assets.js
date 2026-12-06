/**
 * NetherStar Launcher — Programmatic Asset & Icon Generator
 * Zero native dependencies: writes valid RGBA PNGs, multi-resolution ICO,
 * 20 themed 64x64 Minecraft Skins, and 20 themed 64x32 Minecraft Capes.
 */

import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// ---------------------------------------------------------------------------
// Minimal Pure-Node PNG & ICO Encoder
// ---------------------------------------------------------------------------
const CRC_TABLE = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) {
    c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  CRC_TABLE[n] = c >>> 0;
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  const combined = Buffer.concat([typeBuf, data]);
  crcBuf.writeUInt32BE(crc32(combined), 0);
  return Buffer.concat([len, combined, crcBuf]);
}

function encodePNG(width, height, rgbaBuffer) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0; // compression
  ihdr[11] = 0; // filter
  ihdr[12] = 0; // interlace

  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    const rowStart = y * (stride + 1);
    raw[rowStart] = 0; // filter type 0 (None)
    rgbaBuffer.copy(raw, rowStart + 1, y * stride, (y + 1) * stride);
  }

  const compressed = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    signature,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', compressed),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

function encodeICO(pngEntries) {
  // ICO header (6 bytes) + 16 bytes per entry
  const headerSize = 6 + pngEntries.length * 16;
  const header = Buffer.alloc(headerSize);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // type 1 = ICO
  header.writeUInt16LE(pngEntries.length, 4);

  let offset = headerSize;
  const chunks = [header];

  pngEntries.forEach((entry, idx) => {
    const dirOffset = 6 + idx * 16;
    header[dirOffset] = entry.size >= 256 ? 0 : entry.size;
    header[dirOffset + 1] = entry.size >= 256 ? 0 : entry.size;
    header[dirOffset + 2] = 0; // color palette
    header[dirOffset + 3] = 0; // reserved
    header.writeUInt16LE(1, dirOffset + 4); // color planes
    header.writeUInt16LE(32, dirOffset + 6); // bpp
    header.writeUInt32LE(entry.png.length, dirOffset + 8);
    header.writeUInt32LE(offset, dirOffset + 12);
    offset += entry.png.length;
    chunks.push(entry.png);
  });

  return Buffer.concat(chunks);
}

// ---------------------------------------------------------------------------
// Pixel Canvas Helper
// ---------------------------------------------------------------------------
function hexToRgba(hex, alpha = 255) {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return [r, g, b, alpha];
}

function shadeColor([r, g, b, a], factor) {
  return [
    Math.max(0, Math.min(255, Math.round(r * factor))),
    Math.max(0, Math.min(255, Math.round(g * factor))),
    Math.max(0, Math.min(255, Math.round(b * factor))),
    a,
  ];
}

class PixelCanvas {
  constructor(width, height) {
    this.width = width;
    this.height = height;
    this.data = Buffer.alloc(width * height * 4, 0);
  }

  set(x, y, rgba) {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    if (ix < 0 || iy < 0 || ix >= this.width || iy >= this.height) return;
    const idx = (iy * this.width + ix) * 4;
    this.data[idx] = rgba[0];
    this.data[idx + 1] = rgba[1];
    this.data[idx + 2] = rgba[2];
    this.data[idx + 3] = rgba[3] ?? 255;
  }

  fillRect(x, y, w, h, rgba, noiseSeed = 0) {
    for (let dy = 0; dy < h; dy++) {
      for (let dx = 0; dx < w; dx++) {
        if (noiseSeed > 0) {
          const hash = ((dx * 37 + dy * 73 + noiseSeed * 19) % 11) - 5;
          const factor = 1 + hash * 0.015;
          this.set(x + dx, y + dy, shadeColor(rgba, factor));
        } else {
          this.set(x + dx, y + dy, rgba);
        }
      }
    }
  }

  toPNG() {
    return encodePNG(this.width, this.height, this.data);
  }
}

// ---------------------------------------------------------------------------
// 20 Cosmetic Themes
// ---------------------------------------------------------------------------
const COSMETIC_THEMES = [
  {
    id: 'nether-star',
    name: 'Nether Star',
    description: 'Obsidian armor infused with radiant white-silver beacon starlight.',
    primary: '#111116',
    secondary: '#1E202B',
    accent: '#F8FAFC',
    skinTone: '#D6D9E2',
    eyeColor: '#FFFFFF',
    emblem: 'star',
  },
  {
    id: 'obsidian-knight',
    name: 'Obsidian Knight',
    description: 'Heavy polished obsidian plate etched with silver filigree.',
    primary: '#14111B',
    secondary: '#261F36',
    accent: '#C4B5FD',
    skinTone: '#CBD5E1',
    eyeColor: '#E2E8F0',
    emblem: 'shield',
  },
  {
    id: 'wither-core',
    name: 'Wither Core',
    description: 'Charred basalt ribcage pulsing with pale ash-grey soul energy.',
    primary: '#121212',
    secondary: '#27272A',
    accent: '#E4E4E7',
    skinTone: '#3F3F46',
    eyeColor: '#F4F4F5',
    emblem: 'core',
  },
  {
    id: 'void-walker',
    name: 'Void Walker',
    description: 'Deep starless shroud woven from End dimension horizon silk.',
    primary: '#090910',
    secondary: '#181829',
    accent: '#A5B4FC',
    skinTone: '#1E1B4B',
    eyeColor: '#E0E7FF',
    emblem: 'diamond',
  },
  {
    id: 'soul-flame',
    name: 'Soul Flame',
    description: 'Valley of Souls spectral mantle burning with cold cyan embers.',
    primary: '#0F172A',
    secondary: '#164E63',
    accent: '#67E8F9',
    skinTone: '#94A3B8',
    eyeColor: '#A5F3FC',
    emblem: 'flame',
  },
  {
    id: 'crimson-warden',
    name: 'Crimson Warden',
    description: 'Nether fortress guard plated in deep ruby and dark iron.',
    primary: '#1F1115',
    secondary: '#45121B',
    accent: '#FCA5A5',
    skinTone: '#D6C7C7',
    eyeColor: '#FECACA',
    emblem: 'cross',
  },
  {
    id: 'end-sentinel',
    name: 'End Sentinel',
    description: 'Purpur-trimmed citadel guardian with violet ocular visor.',
    primary: '#191324',
    secondary: '#3B2854',
    accent: '#E9D5FF',
    skinTone: '#2E1065',
    eyeColor: '#F3E8FF',
    emblem: 'eye',
  },
  {
    id: 'silver-paladin',
    name: 'Silver Paladin',
    description: 'Burnished platinum mail crafted for high-altitude skybridges.',
    primary: '#334155',
    secondary: '#64748B',
    accent: '#F8FAFC',
    skinTone: '#E5C6B0',
    eyeColor: '#38BDF8',
    emblem: 'star',
  },
  {
    id: 'basalt-golem',
    name: 'Basalt Golem',
    description: 'Volcanic hexagonal stonework bound by glowing magma veins.',
    primary: '#1C1917',
    secondary: '#44403C',
    accent: '#FDBA74',
    skinTone: '#57534E',
    eyeColor: '#FED7AA',
    emblem: 'core',
  },
  {
    id: 'amethyst-sage',
    name: 'Amethyst Sage',
    description: 'Geode crystal vestments resonating with harmonic chime shards.',
    primary: '#1E162B',
    secondary: '#4C1D95',
    accent: '#DDD6FE',
    skinTone: '#DEC5B5',
    eyeColor: '#C4B5FD',
    emblem: 'diamond',
  },
  {
    id: 'netherite-vanguard',
    name: 'Netherite Vanguard',
    description: 'Ancient debris alloy forged in bastion remnant crucibles.',
    primary: '#1E1B1C',
    secondary: '#3B3234',
    accent: '#D4D4D8',
    skinTone: '#D6B8A6',
    eyeColor: '#F4F4F5',
    emblem: 'shield',
  },
  {
    id: 'prismarine-diver',
    name: 'Prismarine Diver',
    description: 'Ocean monument expedition suit with sea-lantern visor.',
    primary: '#0E2429',
    secondary: '#155E75',
    accent: '#99F6E4',
    skinTone: '#CBD5E1',
    eyeColor: '#CCFBF1',
    emblem: 'diamond',
  },
  {
    id: 'emerald-alchemist',
    name: 'Emerald Alchemist',
    description: 'Scholars robe trimmed with refined villager trade emerald.',
    primary: '#0F221A',
    secondary: '#14532D',
    accent: '#86EFAC',
    skinTone: '#E0C3A8',
    eyeColor: '#BBF7D0',
    emblem: 'cross',
  },
  {
    id: 'frost-revenant',
    name: 'Frost Revenant',
    description: 'Packed-ice citadel wanderer cloaked in glacial slate.',
    primary: '#131C26',
    secondary: '#1E3A5F',
    accent: '#BAE6FD',
    skinTone: '#CBD5E1',
    eyeColor: '#E0F2FE',
    emblem: 'star',
  },
  {
    id: 'gilded-piglin',
    name: 'Gilded Bastion',
    description: 'Blackstone brigand armor inlaid with polished gold trim.',
    primary: '#1C1917',
    secondary: '#422006',
    accent: '#FDE68A',
    skinTone: '#D9A78B',
    eyeColor: '#FEF3C7',
    emblem: 'shield',
  },
  {
    id: 'copper-artificer',
    name: 'Copper Artificer',
    description: 'Oxidized redstone engineer rig with brass-toned pauldrons.',
    primary: '#231712',
    secondary: '#7C2D12',
    accent: '#5EEAD4',
    skinTone: '#DFBEAA',
    eyeColor: '#99F6E4',
    emblem: 'core',
  },
  {
    id: 'sculk-stalker',
    name: 'Sculk Stalker',
    description: 'Deep Dark acoustic stealth suit echoing warden sensor veins.',
    primary: '#071318',
    secondary: '#0F2E36',
    accent: '#2DD4BF',
    skinTone: '#134E4A',
    eyeColor: '#5EEAD4',
    emblem: 'eye',
  },
  {
    id: 'phantom-ranger',
    name: 'Phantom Ranger',
    description: 'High-sky nocturnal cloak patterned after midnight membrane.',
    primary: '#0F1322',
    secondary: '#1E293B',
    accent: '#93C5FD',
    skinTone: '#CBD5E1',
    eyeColor: '#DBEAFE',
    emblem: 'flame',
  },
  {
    id: 'solar-archon',
    name: 'Solar Archon',
    description: 'Sunlit sandstone & alabaster robes with radiant gold crest.',
    primary: '#241D14',
    secondary: '#78350F',
    accent: '#FDE047',
    skinTone: '#E8CCB3',
    eyeColor: '#FEF08A',
    emblem: 'star',
  },
  {
    id: 'astral-monk',
    name: 'Astral Monk',
    description: 'Monochrome celestial vestments woven with white-silver thread.',
    primary: '#18181B',
    secondary: '#27272A',
    accent: '#F1F5F9',
    skinTone: '#E2E8F0',
    eyeColor: '#FFFFFF',
    emblem: 'diamond',
  },
];

// ---------------------------------------------------------------------------
// 64x64 Minecraft Skin Generator
// ---------------------------------------------------------------------------
function drawEmblemOnRegion(canvas, ox, oy, w, h, emblem, accent, secondary) {
  const cx = ox + Math.floor(w / 2);
  const cy = oy + Math.floor(h / 2);

  if (emblem === 'star') {
    canvas.set(cx, cy - 3, accent);
    canvas.set(cx - 1, cy - 3, accent);
    canvas.set(cx, cy + 2, accent);
    canvas.set(cx - 1, cy + 2, accent);
    for (let dx = -3; dx <= 2; dx++) canvas.set(cx + dx, cy - 1, accent);
    for (let dx = -3; dx <= 2; dx++) canvas.set(cx + dx, cy, accent);
    canvas.set(cx - 1, cy - 2, accent);
    canvas.set(cx, cy - 2, accent);
    canvas.set(cx - 1, cy + 1, accent);
    canvas.set(cx, cy + 1, accent);
  } else if (emblem === 'shield') {
    canvas.fillRect(ox + 2, oy + 2, 4, 4, secondary);
    canvas.fillRect(ox + 3, oy + 3, 2, 3, accent);
    canvas.set(ox + 3, oy + 6, accent);
    canvas.set(ox + 4, oy + 6, accent);
  } else if (emblem === 'core') {
    canvas.fillRect(ox + 2, oy + 2, 4, 4, accent);
    canvas.fillRect(ox + 3, oy + 3, 2, 2, [255, 255, 255, 255]);
  } else if (emblem === 'diamond') {
    canvas.set(cx - 1, cy - 2, accent);
    canvas.set(cx, cy - 2, accent);
    canvas.fillRect(cx - 2, cy - 1, 4, 2, accent);
    canvas.set(cx - 1, cy + 1, accent);
    canvas.set(cx, cy + 1, accent);
  } else if (emblem === 'flame') {
    canvas.set(cx, cy - 3, accent);
    canvas.fillRect(cx - 1, cy - 2, 2, 2, accent);
    canvas.fillRect(cx - 2, cy, 4, 2, accent);
    canvas.fillRect(cx - 1, cy + 2, 2, 1, secondary);
  } else if (emblem === 'eye') {
    canvas.fillRect(ox + 1, cy - 1, 6, 2, secondary);
    canvas.fillRect(ox + 3, cy - 1, 2, 2, accent);
  } else {
    // cross
    canvas.fillRect(cx - 1, oy + 2, 2, 6, accent);
    canvas.fillRect(ox + 1, cy - 1, 6, 2, accent);
  }
}

function generateSkinPNG(theme, index) {
  const c = new PixelCanvas(64, 64);
  const p = hexToRgba(theme.primary);
  const s = hexToRgba(theme.secondary);
  const a = hexToRgba(theme.accent);
  const skin = hexToRgba(theme.skinTone);
  const eye = hexToRgba(theme.eyeColor);
  const dark = shadeColor(p, 0.7);
  const lightS = shadeColor(s, 1.15);

  // HEAD (8x8x8)
  c.fillRect(8, 0, 8, 8, s, index + 1); // Top
  c.fillRect(16, 0, 8, 8, dark, index + 2); // Bottom
  c.fillRect(0, 8, 8, 8, s, index + 3); // Right
  c.fillRect(8, 8, 8, 8, skin, index + 4); // Face
  c.fillRect(16, 8, 8, 8, s, index + 5); // Left
  c.fillRect(24, 8, 8, 8, s, index + 6); // Back

  // Eyes & Helmet Visor Trim on Face (8,8..15,15)
  c.fillRect(8, 8, 8, 2, s); // Crown/Hairline
  c.fillRect(8, 10, 1, 5, dark);
  c.fillRect(15, 10, 1, 5, dark);
  // Eyes
  c.fillRect(9, 11, 2, 1, eye);
  c.fillRect(13, 11, 2, 1, eye);
  // Mouth/Mask
  c.fillRect(10, 14, 4, 2, dark);
  c.fillRect(11, 14, 2, 1, a);

  // Head Overlay (Crown / Hood / Visor Trim - true 3D second layer)
  c.fillRect(40, 0, 8, 8, p); // Hat top
  c.fillRect(40, 8, 8, 2, p); // Hat brow
  c.fillRect(43, 8, 2, 1, a); // Forehead gem
  c.fillRect(40, 14, 8, 2, dark); // Chin guard / respirator
  c.fillRect(42, 14, 4, 1, s);
  c.fillRect(32, 8, 8, 4, p);
  c.fillRect(48, 8, 8, 4, p);
  c.fillRect(56, 8, 8, 6, p);

  // TORSO (8x12x4)
  c.fillRect(20, 16, 8, 4, s); // Top
  c.fillRect(28, 16, 8, 4, dark); // Bottom
  c.fillRect(16, 20, 4, 12, dark, index + 7); // Right
  c.fillRect(20, 20, 8, 12, p, index + 8); // Front
  c.fillRect(28, 20, 4, 12, dark, index + 9); // Left
  c.fillRect(32, 20, 8, 12, s, index + 10); // Back

  // Belt & Chest Emblem
  c.fillRect(20, 29, 8, 2, dark);
  c.fillRect(23, 29, 2, 2, a);
  drawEmblemOnRegion(c, 20, 20, 8, 9, theme.emblem, a, lightS);

  // Torso Overlay (3D Chestplate / Collar / Belt Buckle)
  c.fillRect(20, 36, 8, 3, lightS);
  c.fillRect(21, 39, 6, 4, s);
  c.fillRect(23, 40, 2, 2, a);
  c.fillRect(20, 45, 8, 2, dark);
  c.fillRect(23, 45, 2, 2, a);
  c.fillRect(32, 36, 8, 4, s);
  c.fillRect(34, 40, 4, 4, p);

  // RIGHT LEG
  c.fillRect(4, 16, 4, 4, dark);
  c.fillRect(8, 16, 4, 4, dark);
  c.fillRect(0, 20, 4, 12, dark, index + 11);
  c.fillRect(4, 20, 4, 12, p, index + 12);
  c.fillRect(8, 20, 4, 12, dark, index + 13);
  c.fillRect(12, 20, 4, 12, dark, index + 14);
  c.fillRect(4, 28, 4, 4, s);
  c.fillRect(4, 28, 4, 1, a);

  // Right Leg Overlay (3D Greaves / Boot Cuff at y:36..47)
  c.fillRect(4, 36, 4, 3, s);
  c.fillRect(0, 44, 16, 4, dark);
  c.fillRect(4, 44, 4, 1, a);

  // LEFT LEG
  c.fillRect(20, 48, 4, 4, dark);
  c.fillRect(24, 48, 4, 4, dark);
  c.fillRect(16, 52, 4, 12, dark, index + 15);
  c.fillRect(20, 52, 4, 12, p, index + 16);
  c.fillRect(24, 52, 4, 12, dark, index + 17);
  c.fillRect(28, 52, 4, 12, dark, index + 18);
  c.fillRect(20, 60, 4, 4, s);
  c.fillRect(20, 60, 4, 1, a);

  // Left Leg Overlay (3D Greaves / Boot Cuff at x:0..15, y:52..63)
  c.fillRect(4, 52, 4, 3, s);
  c.fillRect(0, 60, 16, 4, dark);
  c.fillRect(4, 60, 4, 1, a);

  // RIGHT ARM
  c.fillRect(44, 16, 4, 4, s);
  c.fillRect(48, 16, 4, 4, dark);
  c.fillRect(40, 20, 4, 12, dark, index + 19);
  c.fillRect(44, 20, 4, 12, s, index + 20);
  c.fillRect(48, 20, 4, 12, dark, index + 21);
  c.fillRect(52, 20, 4, 12, dark, index + 22);
  c.fillRect(44, 29, 4, 3, skin);
  c.fillRect(44, 28, 4, 1, a);

  // Right Arm Overlay (3D Pauldron + Gauntlet at y:36..47)
  c.fillRect(40, 36, 16, 4, lightS);
  c.fillRect(44, 36, 4, 1, a);
  c.fillRect(40, 43, 16, 2, dark);
  c.fillRect(44, 43, 4, 1, a);

  // LEFT ARM
  c.fillRect(36, 48, 4, 4, s);
  c.fillRect(40, 48, 4, 4, dark);
  c.fillRect(32, 52, 4, 12, dark, index + 23);
  c.fillRect(36, 52, 4, 12, s, index + 24);
  c.fillRect(40, 52, 4, 12, dark, index + 25);
  c.fillRect(44, 52, 4, 12, dark, index + 26);
  c.fillRect(36, 61, 4, 3, skin);
  c.fillRect(36, 60, 4, 1, a);

  // Left Arm Overlay (3D Pauldron + Gauntlet at x:48..63, y:52..63)
  c.fillRect(48, 52, 16, 4, lightS);
  c.fillRect(52, 52, 4, 1, a);
  c.fillRect(48, 59, 16, 2, dark);
  c.fillRect(52, 59, 4, 1, a);

  return c.toPNG();
}

// ---------------------------------------------------------------------------
// 64x32 Minecraft Cape Generator
// ---------------------------------------------------------------------------
function generateCapePNG(theme, index) {
  const c = new PixelCanvas(64, 32);
  const p = hexToRgba(theme.primary);
  const s = hexToRgba(theme.secondary);
  const a = hexToRgba(theme.accent);
  const dark = shadeColor(p, 0.72);

  // Top & Bottom edges
  c.fillRect(1, 0, 10, 1, s);
  c.fillRect(11, 0, 10, 1, dark);

  // Left & Right thickness strips
  c.fillRect(0, 1, 1, 16, dark);
  c.fillRect(11, 1, 1, 16, dark);

  // Front face (1,1, 10x16) - visible back of cape
  c.fillRect(1, 1, 10, 16, p, index + 50);
  // Subtle border frame
  c.fillRect(1, 1, 10, 1, s);
  c.fillRect(1, 16, 10, 1, s);
  c.fillRect(1, 1, 1, 16, s);
  c.fillRect(10, 1, 1, 16, s);

  // Vertical gradient chevron / stripe accent
  c.fillRect(2, 14, 8, 1, a);
  c.fillRect(3, 15, 6, 1, s);

  // Emblem centered on cape (x: 2..9, y: 3..12)
  drawEmblemOnRegion(c, 2, 4, 8, 8, theme.emblem, a, s);

  // Inner back face (12,1, 10x16)
  c.fillRect(12, 1, 10, 16, dark, index + 90);
  c.fillRect(12, 1, 10, 1, s);
  c.fillRect(12, 16, 10, 1, s);

  return c.toPNG();
}

// ---------------------------------------------------------------------------
// Nether Star App Icon Generator (PNG + Multi-Size Windows ICO)
// ---------------------------------------------------------------------------
function renderNetherStarIcon(size) {
  const c = new PixelCanvas(size, size);
  const center = (size - 1) / 2;
  const cornerRadius = size * 0.22;
  const half = size / 2;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      // Rounded square SDF
      const qx = Math.abs(x - center) - (half - cornerRadius - 1);
      const qy = Math.abs(y - center) - (half - cornerRadius - 1);
      const dist =
        Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) +
        Math.min(Math.max(qx, qy), 0) -
        cornerRadius;

      if (dist > 0.8) {
        c.set(x, y, [0, 0, 0, 0]);
        continue;
      }

      const edgeAlpha = dist > -0.8 ? Math.round(((0.8 - dist) / 1.6) * 255) : 255;

      // Obsidian gradient background
      const nx = (x - center) / half;
      const ny = (y - center) / half;
      const radial = Math.hypot(nx, ny);

      let r = 10 + Math.max(0, 1 - radial) * 14;
      let g = 10 + Math.max(0, 1 - radial) * 15;
      let b = 14 + Math.max(0, 1 - radial) * 20;

      // Subtle slate border ring
      if (dist > -size * 0.045) {
        r += 26;
        g += 28;
        b += 36;
      }

      // 4-point Nether Star geometry + diagonal secondary spikes
      const ax = Math.abs(nx);
      const ay = Math.abs(ny);

      // Primary 4-point star (narrow diamond arms)
      const primaryStar =
        (ax / 0.16 + ay / 0.72 < 1.0) || (ay / 0.16 + ax / 0.72 < 1.0);

      // Secondary 4 diagonal points
      const rx = (nx + ny) * 0.7071;
      const ry = (-nx + ny) * 0.7071;
      const arx = Math.abs(rx);
      const ary = Math.abs(ry);
      const secondaryStar =
        (arx / 0.09 + ary / 0.42 < 1.0) || (ary / 0.09 + arx / 0.42 < 1.0);

      // Soft ambient glow halo
      const halo = Math.exp(-radial * radial * 5.2);
      r += halo * 65;
      g += halo * 70;
      b += halo * 85;

      if (primaryStar || secondaryStar) {
        // Faceted metallic crystal shading
        const facet = (nx * ny >= 0 ? 1.0 : 0.86);
        const coreBoost = Math.max(0, 1 - radial * 1.4) * 35;
        r = Math.min(255, 226 * facet + coreBoost);
        g = Math.min(255, 234 * facet + coreBoost);
        b = Math.min(255, 248 * facet + coreBoost);
      }

      c.set(x, y, [
        Math.min(255, Math.round(r)),
        Math.min(255, Math.round(g)),
        Math.min(255, Math.round(b)),
        edgeAlpha,
      ]);
    }
  }

  return c.toPNG();
}

// ---------------------------------------------------------------------------
// Main Execution
// ---------------------------------------------------------------------------
export function generateAllAssets() {
  const buildDir = path.join(__dirname, 'build');
  const skinsDir = path.join(__dirname, 'public', 'cosmetics', 'skins');
  const capesDir = path.join(__dirname, 'public', 'cosmetics', 'capes');

  fs.mkdirSync(buildDir, { recursive: true });
  fs.mkdirSync(skinsDir, { recursive: true });
  fs.mkdirSync(capesDir, { recursive: true });

  // 1. Icons
  const icon256 = renderNetherStarIcon(256);
  const icon64 = renderNetherStarIcon(64);
  const icon32 = renderNetherStarIcon(32);
  const icon16 = renderNetherStarIcon(16);

  fs.writeFileSync(path.join(buildDir, 'icon.png'), icon256);
  fs.writeFileSync(
    path.join(buildDir, 'icon.ico'),
    encodeICO([
      { size: 256, png: icon256 },
      { size: 64, png: icon64 },
      { size: 32, png: icon32 },
      { size: 16, png: icon16 },
    ])
  );

  // 2. 20 Skins + 20 Capes
  const manifest = {
    generatedAt: new Date().toISOString(),
    skins: [],
    capes: [],
  };

  COSMETIC_THEMES.forEach((theme, idx) => {
    const skinFile = `${theme.id}.png`;
    const capeFile = `${theme.id}-cape.png`;

    fs.writeFileSync(path.join(skinsDir, skinFile), generateSkinPNG(theme, idx));
    fs.writeFileSync(path.join(capesDir, capeFile), generateCapePNG(theme, idx));

    manifest.skins.push({
      id: theme.id,
      name: theme.name,
      description: theme.description,
      accent: theme.accent,
      primary: theme.primary,
      url: `/cosmetics/skins/${skinFile}`,
    });

    manifest.capes.push({
      id: `${theme.id}-cape`,
      name: `${theme.name} Mantle`,
      description: `Matching ${theme.name} obsidian cape sigil.`,
      accent: theme.accent,
      primary: theme.primary,
      url: `/cosmetics/capes/${capeFile}`,
    });
  });

  fs.writeFileSync(
    path.join(__dirname, 'public', 'cosmetics', 'manifest.json'),
    JSON.stringify(manifest, null, 2)
  );

  console.log(
    `[NetherStar Assets] Generated build/icon.png, build/icon.ico, ${manifest.skins.length} skins (64x64), and ${manifest.capes.length} capes (64x32).`
  );
}

generateAllAssets();
