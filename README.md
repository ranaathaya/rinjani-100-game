# RINJANI 100 — Mountain Trail Experience

Peta 3D dan tur jalur Bao Daya dengan MapLibre GL JS, AWS Terrain Tiles dan Vite.

## Run locally
```bash
npm install
npm run dev
```

## Tur pendakian
- "Mulai tur": pendaki berjalan dari start ke finish menyusuri jalur, kamera mengikuti arah jalan (150 detik pada 1×).
- Geser grafik elevasi untuk lompat ke titik mana pun. Sentuh peta untuk menjeda.
- "Layar penuh": hanya peta dan info analisis, dengan tombol tur dan keluar.
- Kamera: Dekat / Sedang / Tinggi. Tampilan: 2D, rute, warna asli, senja.

## Data
- Posisi pendaki dan semua angka dihitung dari seluruh 21.187 titik GPS; garis di layar hanya disederhanakan di bawah 1 piksel. Jarak sekitar 9,09 km, elevasi 1.178,7–1.578,3 mdpl.
- Total tanjakan dihitung dari elevasi GPS dengan ambang 2 m (sekitar 398 m).
- Ini rekaman pendakian, bukan rute resmi lomba.
- Warna "hijau hutan" adalah olahan warna citra satelit; tombol "Warna asli" menampilkan citra tanpa olahan.
- Relief diperbesar 1,2× (ubah `EXAGGERATION` di `src/main.js`; 1 = asli).

## Data credits
- Satellite imagery: Esri World Imagery (attribution displayed in map).
- Elevation: AWS Terrain Tiles / Terrarium.
- Map renderer: MapLibre GL JS.

## Deployment
The repository is configured for GitHub Pages. GitHub Actions builds the Vite app and publishes the `dist` directory.