<#
.SYNOPSIS
  NetherStar Launcher — Automated Windows Setup & Build Script
  Installs dependencies, generates icons + 40 cosmetic PNGs, verifies TypeScript,
  and compiles NetherStar-Setup-1.0.0.exe into ./release
#>

$ErrorActionPreference = "Stop"

Write-Host "=== NetherStar Launcher Setup (Windows) ===" -ForegroundColor Cyan

if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
  Write-Error "Node.js 20+ is required. Install from https://nodejs.org/"
  exit 1
}

Write-Host "[1/5] Installing web and desktop dependencies..." -ForegroundColor Yellow
npm install
npm install --save-dev electron electron-builder
npm install minecraft-launcher-core msmc

Write-Host "[2/5] Generating Nether Star icons (.ico/.png) and 40 cosmetic PNGs..." -ForegroundColor Yellow
node generate-assets.js

Write-Host "[3/5] Type-checking React UI and Electron main process..." -ForegroundColor Yellow
npx tsc --noEmit
npx tsc -p electron/tsconfig.json

Write-Host "[4/5] Building production Vite bundle..." -ForegroundColor Yellow
npm run build

Write-Host "[5/5] Packaging NetherStar-Setup-1.0.0.exe & Portable executable..." -ForegroundColor Yellow
npx electron-builder --config electron-builder.yml --win

$setupExe = Join-Path (Get-Location) "release\NetherStar-Setup-1.0.0.exe"
if (Test-Path $setupExe) {
  $hash = (Get-FileHash $setupExe -Algorithm SHA256).Hash
  Write-Host "`nBuild complete!" -ForegroundColor Green
  Write-Host "Installer : $setupExe"
  Write-Host "SHA-256   : $hash"
}
