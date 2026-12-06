# NetherStar Website — Engineering Notes

- [x] Package manifest (`package.json`) configured for `netherstar-website`
- [x] ESLint (flat config) + Prettier configured (`npm run lint`, `npm run format`)
- [x] Full NetherStar Obsidian retheme across `index.html`, `play.html`, `guest.html`, and `ad.html`
- [x] NetherStar Launcher OS download & SHA-256 verification hub integrated

## Local Linting & Formatting

```bash
npm install
npm run lint
npm run format:check
```

## GitHub Releases Configuration

Update `REPO_URL` inside `index.html` if publishing launcher binaries under a different GitHub repository slug.
