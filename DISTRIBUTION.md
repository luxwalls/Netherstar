# NetherStar Launcher — Build & Website Distribution Guide

## 1. One-Command Build Pipeline

On a clean Windows, macOS, or Linux machine with **Node.js 20+** installed:

```powershell
# Windows (PowerShell)
.\setup.ps1
```

```bash
# macOS / Linux
chmod +x setup.sh && ./setup.sh
```

Or manually via npm:

```bash
npm install
npm install --save-dev electron electron-builder
npm install minecraft-launcher-core msmc
npm run dist
```

Output installers are written to `/release`:
- `NetherStar-Setup-1.0.0.exe` (Windows NSIS Installer with desktop shortcut & uninstaller)
- `NetherStar-Portable-1.0.0.exe` (Windows zero-install portable executable)
- `NetherStar-1.0.0-arm64.dmg` / `.dmg` (macOS disk image)
- `NetherStar-1.0.0-x86_64.AppImage` (Linux universal AppImage)

---

## 2. Hosting on Your Website

1. Upload `NetherStar-Setup-1.0.0.exe` to a direct CDN or object storage bucket (Cloudflare R2, AWS S3 + CloudFront, or GitHub Releases) with `Content-Disposition: attachment; filename="NetherStar-Setup-1.0.0.exe"`.
2. Serve over **HTTPS** from your primary domain (e.g., `https://downloads.yourdomain.com/NetherStar-Setup-1.0.0.exe`).

---

## 3. Generating SHA-256 Checksums for User Trust

Publish the SHA-256 digest next to your download button so players can verify file integrity:

**Windows (PowerShell):**
```powershell
Get-FileHash .\release\NetherStar-Setup-1.0.0.exe -Algorithm SHA256
```

**macOS / Linux:**
```bash
sha256sum release/NetherStar-Setup-1.0.0.exe
```

Save the hash into `NetherStar-Setup-1.0.0.exe.sha256` alongside your installer download link.

---

## 4. Avoiding Windows SmartScreen Warnings

Unsigned Windows executables trigger the *"Windows protected your PC"* SmartScreen prompt until they build download reputation or carry a valid Authenticode signature:

1. **Recommended (Lowest Cost for Indie Launchers): Azure Trusted Signing** (~$9.99/mo):
   - Register your publisher identity in Azure Portal (`Trusted Signing`).
   - Sign both the app binary and `NetherStar-Setup-1.0.0.exe` via `signtool.exe` or `electron-builder`'s `win.signtoolOptions`.
2. **Traditional EV / OV Code Signing Certificate**:
   - Export or connect your hardware token (DigiCert / Sectigo / SSL.com) and set `CSC_LINK` + `CSC_KEY_PASSWORD` environment variables before running `npm run dist`.
3. **Microsoft Security Intelligence Submission**:
   - After signing, submit the installer URL/binary at `https://www.microsoft.com/en-us/wdsi/filesubmission` under *"Software developer"* so SmartScreen clears the file faster for early adopters.
