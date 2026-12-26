# RINJANI 100 — Mountain Trail Experience

A browser-based third-person trail-running prototype using MapLibre GL JS, AWS Terrain Tiles, Three.js and Vite.

## Run locally
```bash
npm install
npm run dev
```

## Controls
- W / A / S / D or arrow keys: move
- Shift: sprint (uses stamina)
- Space: jump
- Drag the map: look around / change view
- Mobile: use the on-screen directional controls

## Current Stage 2 features
- MapLibre GL JS map with 3D terrain enabled.
- Bao Daya Hike GPS route imported from a user-provided GPX file.
- 21,187 original GPS samples represented by a 588-vertex map line simplified within approximately 2 m for browser rendering.
- Esri World Imagery satellite basemap.
- AWS Terrain Tiles (Terrarium encoding) as elevation source.
- Three.js custom layer for a simple 3D runner and nearby environment props.
- Third-person high-pitch terrain view, trail overlay, stamina, pace, distance, altitude and elapsed-time HUD.
- GitHub Pages deployment through GitHub Actions.

## Important accuracy note
The displayed Bao Daya Hike line is derived from the user-provided GPX recorded on 26 December 2026. Its original 21,187 GPS samples are simplified to 588 vertices with an approximately 2 m tolerance for efficient browser rendering. It is a recorded hiking track, **not** an official RINJANI 100 race course. The player character is a procedural placeholder rather than a scanned or rigged human model. Terrain fidelity depends on the public elevation and imagery tile services.

## Data credits
- Satellite imagery: Esri World Imagery (attribution displayed in map).
- Elevation: AWS Terrain Tiles / Terrarium.
- Map renderer: MapLibre GL JS.
- 3D scene and character: Three.js.

## Deployment
The repository is configured for GitHub Pages. GitHub Actions builds the Vite app and publishes the `dist` directory.
