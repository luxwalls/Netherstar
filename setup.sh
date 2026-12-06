#!/usr/bin/env bash
set -euo pipefail

echo "=== NetherStar Launcher Setup (macOS / Linux) ==="

if ! command -v node >/dev/null 2>&1; then
  echo "Error: Node.js 20+ is required. Install from https://nodejs.org/"
  exit 1
fi

echo "[1/5] Installing web and desktop dependencies..."
npm install
npm install --save-dev electron electron-builder
npm install minecraft-launcher-core msmc

echo "[2/5] Generating Nether Star icons and 40 cosmetic PNGs..."
node generate-assets.js

echo "[3/5] Type-checking React UI and Electron main process..."
npx tsc --noEmit
npx tsc -p electron/tsconfig.json

echo "[4/5] Building production Vite bundle..."
npm run build

echo "[5/5] Packaging NetherStar Launcher installer..."
npx electron-builder --config electron-builder.yml

echo ""
echo "Build complete! Output artifacts in ./release:"
ls -lh release/
if command -v sha256sum >/dev/null 2>&1; then
  sha256sum release/* 2>/dev/null || true
elif command -v shasum >/dev/null 2>&1; then
  shasum -a 256 release/* 2>/dev/null || true
fi
