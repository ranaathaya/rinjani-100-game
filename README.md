# RINJANI 100 — 3D Trail Running Prototype

A browser-based third-person trail-running prototype built with Vite and Three.js.

## Requirements
- Node.js 18+ (recommended)

## Run locally
```bash
npm install
npm run dev
```
Open the local URL printed by Vite.

## Controls
- **W / A / S / D** — move
- **Shift** — sprint
- **Mouse drag** — look around

## Prototype scope
Stage 1 includes a procedural highland landscape, a winding trail, rocks and shrubs, a placeholder runner, a third-person follow camera, and a basic HUD.

The terrain and route are illustrative procedural geometry; they are not an accurate geographic reconstruction of Mount Rinjani or the official RINJANI 100 race course. The runner is also a placeholder and can later be replaced with a rigged 3D character.

## Next development steps
1. Replace the placeholder runner with an animated GLB character.
2. Build terrain and route geometry from verified elevation and GPX data.
3. Add trail boundaries, collision, checkpoints, stamina, and race timing.
4. Add mobile controls and performance optimizations.
5. Deploy with GitHub Pages or another static hosting provider.
