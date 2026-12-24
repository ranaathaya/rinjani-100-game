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
- Esri World Imagery satellite basemap.
- AWS Terrain Tiles (Terrarium encoding) as elevation source.
- Three.js custom layer for a simple 3D runner and nearby environment props.
- Third-person high-pitch terrain view, trail overlay, stamina, pace, distance, altitude and elapsed-time HUD.
- GitHub Pages deployment through GitHub Actions.

## Important accuracy note
The current start area is the Sembalun foothills and the displayed trail is a generated demo path for gameplay testing. It is **not** an official RINJANI 100 GPX course, and the player character is a procedural placeholder rather than a scanned or rigged human model. Terrain fidelity depends on the public elevation and imagery tile services.

## Data credits
- Satellite imagery: Esri World Imagery (attribution displayed in map).
- Elevation: AWS Terrain Tiles / Terrarium.
- Map renderer: MapLibre GL JS.
- 3D scene and character: Three.js.

## Deployment
The repository is configured for GitHub Pages. GitHub Actions builds the Vite app and publishes the `dist` directory.
