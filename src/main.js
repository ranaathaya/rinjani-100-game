import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import './style.css';
import { buildTrack } from './track.js';
import { loadForestTile } from './forest-tiles.js';

const $ = id => document.getElementById(id);
const START = [116.547267, -8.377812];
const SAT = 'server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
const DEM = {
  type: 'raster-dem',
  tiles: ['https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'],
  tileSize: 256, encoding: 'terrarium', maxzoom: 14
};
const EXAGGERATION = 1.2;           // 1 = proporsi asli
const TOUR_SECONDS = 150;           // lama tur penuh pada kecepatan 1×
const VIEWS = {                     // ketinggian kamera tur
  dekat: { zoom: 16.9, pitch: 62 },
  sedang: { zoom: 16.1, pitch: 55 },
  tinggi: { zoom: 15.3, pitch: 48 }
};

let track, hiker, routeBounds;
let s = 0, playing = false, following = false, speed = 1, view = 'tinggi';
let frame = 0, last = 0, lastPaint = 0, cam = null;
let flat = false, routeVisible = true;
let overview = true;                // true selama peta menampilkan seluruh rute

// Di HP landscape panel ada di kiri, selain itu di bawah.
function mapPadding(top) {
  const panel = $('panel');
  const side = matchMedia('(orientation:landscape) and (max-height:520px)').matches
    && !document.body.classList.contains('full');
  return side
    ? { top, bottom: 24, left: panel.offsetWidth + 24, right: 24 }
    : { top, bottom: panel.offsetHeight + 20, left: 40, right: 40 };
}

maplibregl.addProtocol('forest', loadForestTile);

const sat = protocol => ({
  type: 'raster', tiles: [protocol + SAT], tileSize: 256, maxzoom: 18,
  attribution: 'Citra © Esri, Maxar, Earthstar Geographics'
});

const map = new maplibregl.Map({
  container: 'map',
  style: {
    version: 8,
    sources: {
      forest: sat('forest://'),
      asli: sat('https://'),
      terrain: { ...DEM, attribution: 'Terrain Tiles · AWS' },
      shade: DEM
    },
    layers: [
      { id: 'bg', type: 'background', paint: { 'background-color': '#2f4a2c' } },
      { id: 'sat-forest', type: 'raster', source: 'forest', paint: { 'raster-saturation': 0.08, 'raster-contrast': 0.08 } },
      { id: 'sat-asli', type: 'raster', source: 'asli', layout: { visibility: 'none' } },
      { id: 'hillshade', type: 'hillshade', source: 'shade', paint: {
        'hillshade-exaggeration': 0.32, 'hillshade-shadow-color': '#0c2214',
        'hillshade-highlight-color': '#f1f4cf', 'hillshade-illumination-direction': 315
      } }
    ],
    terrain: { source: 'terrain', exaggeration: EXAGGERATION }
  },
  center: START, zoom: 14, pitch: 62, bearing: -125,
  maxPitch: 75, minZoom: 9, maxZoom: 18.5,
  pixelRatio: Math.min(devicePixelRatio, 1.5),   // jauh lebih ringan di HP
  fadeDuration: 0,
  attributionControl: { compact: true }
});
map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'top-left');

function setSky(dusk) {
  map.setSky({
    'sky-color': dusk ? '#2b3550' : '#7fb0d8',
    'horizon-color': dusk ? '#c98a5e' : '#d5e5e4',
    'fog-color': dusk ? '#4a5148' : '#c3d5c6',
    'sky-horizon-blend': 0.6, 'horizon-fog-blend': 0.6, 'fog-ground-blend': 0.75
  });
}

function marker(kind, label, p, anchor = 'bottom') {
  const el = document.createElement('div');
  el.className = 'pin ' + kind;
  el.innerHTML = '<span>' + label + '</span><i></i>';
  return new maplibregl.Marker({ element: el, anchor }).setLngLat([p[0], p[1]]).addTo(map);
}

// Jalur yang sudah dilewati diwarnai, sisanya tetap putih.
function paintProgress() {
  const t = Math.min(Math.max(s / track.total, 0.00001), 0.99999);
  map.setPaintProperty('route-done', 'line-gradient',
    ['step', ['line-progress'], '#ffb02e', t, 'rgba(0,0,0,0)']);
}

const km = m => (m / 1000).toLocaleString('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const num = v => Math.round(v).toLocaleString('id-ID');

function drawProfile() {
  const c = $('profile'), dpr = Math.min(devicePixelRatio, 2);
  const w = c.clientWidth, h = c.clientHeight;
  if (c.width !== Math.round(w * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
  const g = c.getContext('2d');
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, w, h);
  const min = 1170, max = 1590;
  const y = e => h - 2 - (e - min) / (max - min) * (h - 6);
  const shape = () => {
    g.beginPath(); g.moveTo(0, h);
    for (let x = 0; x <= w; x += 2) g.lineTo(x, y(track.at(x / w * track.total).ele));
    g.lineTo(w, h); g.closePath();
  };
  const x = s / track.total * w;
  shape(); g.fillStyle = '#ffffff2e'; g.fill();
  g.save(); g.beginPath(); g.rect(0, 0, x, h); g.clip();
  shape(); g.fillStyle = '#ffb02e'; g.fill(); g.restore();
  g.fillStyle = '#fff'; g.fillRect(x - 1, 0, 2, h);
}

function updateHud() {
  const p = track.at(s), slope = Math.round(track.slope(s));
  $('s-km').textContent = km(s);
  $('s-ele').textContent = num(p.ele);
  $('s-gain').textContent = num(p.gain);
  $('s-slope').textContent = (slope > 0 ? '+' : '') + slope;
  $('seek').value = Math.round(s / track.total * 10000);
  $('seek').setAttribute('aria-valuetext', 'Kilometer ' + km(s));
  hiker.setLngLat([p.lng, p.lat]);
  drawProfile();
}

// Kamera mengejar pendaki dengan halus, menghadap arah jalan.
function follow(dt) {
  const center = track.smooth(s), bearing = track.heading(s), v = VIEWS[view];
  if (!cam) cam = { center, bearing };
  const k = 1 - Math.exp(-dt * 2.2);
  cam.center = [cam.center[0] + (center[0] - cam.center[0]) * k, cam.center[1] + (center[1] - cam.center[1]) * k];
  cam.bearing += (((bearing - cam.bearing + 540) % 360) - 180) * (1 - Math.exp(-dt * 1.1));
  map.jumpTo({
    center: cam.center, bearing: cam.bearing, zoom: v.zoom, pitch: flat ? 0 : v.pitch,
    padding: mapPadding(90)
  });
}

function tick(now) {
  if (!playing) return;
  const dt = Math.min((now - last) / 1000, 0.1);
  last = now;
  s = Math.min(track.total, s + track.total / TOUR_SECONDS * speed * dt);
  follow(dt);
  updateHud();
  if (now - lastPaint > 100) { paintProgress(); lastPaint = now; }
  if (s >= track.total) { pause(); showAll(); return; }
  frame = requestAnimationFrame(tick);
}

function setPlayLabel() {
  $('tur').textContent = playing ? 'Jeda' : s >= track.total ? 'Ulangi tur' : s > 0 ? 'Lanjutkan' : 'Mulai tur';
}

function play() {
  if (s >= track.total) s = 0;
  map.stop();
  overview = false;
  const c = map.getCenter();
  cam = { center: [c.lng, c.lat], bearing: map.getBearing() };
  playing = following = true;
  last = performance.now();
  frame = requestAnimationFrame(tick);
  setPlayLabel();
}

function pause() {
  playing = false;
  cancelAnimationFrame(frame);
  if (track) { paintProgress(); setPlayLabel(); }
}

function showAll(duration = 1800) {
  following = false;
  overview = true;
  map.setPadding({ top: 0, bottom: 0, left: 0, right: 0 });  // buang sisa padding dari mode ikuti
  const narrow = innerWidth <= 720;
  map.fitBounds(routeBounds, {
    padding: mapPadding(narrow ? 130 : 110),
    pitch: flat ? 0 : 50, bearing: -100, duration
  });
}

map.on('load', async () => {
  try {
    const res = await fetch(import.meta.env.BASE_URL + 'data/bao-daya-full.geojson');
    if (!res.ok) throw new Error('File GPS tidak ditemukan (' + res.status + ')');
    const feature = (await res.json()).features?.find(f => f.geometry?.type === 'LineString');
    if (!feature?.geometry.coordinates?.length) throw new Error('Geometri GPX kosong');
    const coords = feature.geometry.coordinates;
    track = buildTrack(coords);
    routeBounds = new maplibregl.LngLatBounds();
    coords.forEach(p => routeBounds.extend([p[0], p[1]]));

    // Semua titik dipakai untuk posisi pendaki dan angka. Khusus gambar garis, penyederhanaan
    // di bawah 1 piksel dibiarkan agar tidak melewati batas vertex WebGL (garis bisa putus).
    map.addSource('route', { type: 'geojson', data: feature, lineMetrics: true, tolerance: 0.375, maxzoom: 18 });
    const layout = { 'line-cap': 'round', 'line-join': 'round' };
    map.addLayer({ id: 'route-casing', type: 'line', source: 'route', layout,
      paint: { 'line-color': '#10251a', 'line-width': ['interpolate', ['linear'], ['zoom'], 13, 5, 17, 10], 'line-opacity': 0.85 } });
    map.addLayer({ id: 'route-line', type: 'line', source: 'route', layout,
      paint: { 'line-width': ['interpolate', ['linear'], ['zoom'], 13, 2.5, 17, 5.5], 'line-color': '#f7fbe9' } });
    map.addLayer({ id: 'route-done', type: 'line', source: 'route', layout,
      paint: { 'line-width': ['interpolate', ['linear'], ['zoom'], 13, 2.5, 17, 5.5], 'line-gradient': ['step', ['line-progress'], '#ffb02e', 0.00001, 'rgba(0,0,0,0)'] } });

    marker('start', 'Start', coords[0]);
    marker('finish', 'Finish', coords[coords.length - 1], 'top');
    hiker = marker('hiker', '', coords[0], 'center');

    let high = 0;
    coords.forEach((p, i) => { if (p[2] > coords[high][2]) high = i; });
    marker('summit', num(coords[high][2]) + ' mdpl', coords[high]);

    $('info').textContent = km(track.total) + ' km, ' + num(coords.length) + ' titik GPS';
    document.querySelectorAll('#panel button, #panel input, #tools button').forEach(b => b.disabled = false);
    setSky(false);
    setPlayLabel();
    updateHud();
    showAll(0);
    $('loading').classList.add('hide');
    setTimeout(() => $('loading').remove(), 700);
  } catch (error) {
    console.error(error);
    $('loading').querySelector('small').textContent = 'Gagal memuat: ' + error.message + '. Periksa koneksi lalu muat ulang.';
  }
});

function seek(value) {
  s = value;
  following = true;
  overview = false;
  cam = null;
  follow(0);
  updateHud();
  paintProgress();
  setPlayLabel();
}

$('tur').onclick = () => playing ? pause() : play();
$('seek').oninput = e => { pause(); seek(e.target.value / 10000 * track.total); };
$('home').onclick = () => { pause(); s = 0; paintProgress(); updateHud(); setPlayLabel(); showAll(); };
const SPEEDS = [0.5, 1, 2, 3, 4];
let speedIndex = 1;
$('speed').onclick = () => {
  speedIndex = (speedIndex + 1) % SPEEDS.length;
  speed = SPEEDS[speedIndex];
  $('speed').textContent = 'Kecepatan ' + String(speed).replace('.', ',') + '×';
  $('speed').setAttribute('aria-pressed', speedIndex !== 1);
};
document.querySelectorAll('[data-view]').forEach(button => button.onclick = () => {
  view = button.dataset.view;
  document.querySelectorAll('[data-view]').forEach(b => b.setAttribute('aria-pressed', b === button));
  if (!playing) seek(s);
});

function toggle(id, on) { $(id).setAttribute('aria-pressed', on); }
$('tilt').onclick = () => {
  flat = !flat;
  toggle('tilt', flat);
  if (!playing) map.easeTo({ pitch: flat ? 0 : following ? VIEWS[view].pitch : 50, duration: 600 });
};
// Satu kontrol tampilan: alami, warna asli, lalu suasana senja.
const DISPLAY_MODES = [
  { label: 'Alami', original: false, dusk: false },
  { label: 'Warna asli', original: true, dusk: false },
  { label: 'Senja', original: false, dusk: true }
];
let displayMode = 0;
function setDisplayMode(index) {
  displayMode = index;
  const mode = DISPLAY_MODES[index];
  map.setLayoutProperty('sat-asli', 'visibility', mode.original ? 'visible' : 'none');
  map.setLayoutProperty('sat-forest', 'visibility', mode.original ? 'none' : 'visible');
  document.body.classList.toggle('night', mode.dusk);
  setSky(mode.dusk);
  $('tampilan').textContent = mode.label;
  toggle('tampilan', index !== 0);
}
$('tampilan').onclick = () => setDisplayMode((displayMode + 1) % DISPLAY_MODES.length);
$('rute').onclick = () => {
  routeVisible = !routeVisible;
  ['route-casing', 'route-line', 'route-done'].forEach(id => map.setLayoutProperty(id, 'visibility', routeVisible ? 'visible' : 'none'));
  toggle('rute', routeVisible);
};


// Layar penuh berbasis CSS selalu aktif; fullscreen native hanya peningkatan opsional.
let nativeFullscreenActive = false;
function setFull(on) {
  document.body.classList.toggle('full', on);
  toggle('full', on);
  map.resize();
  drawProfile();
  if (!playing) following ? seek(s) : showAll(0);
}
$('full').onclick = async () => {
  if (document.body.classList.contains('full')) return;
  setFull(true);
  const shell = $('map-shell');
  if (document.fullscreenEnabled && shell.requestFullscreen) {
    try {
      await shell.requestFullscreen();
      nativeFullscreenActive = true;
    } catch (error) {
      nativeFullscreenActive = false;
      console.warn('Fullscreen native tidak tersedia; memakai mode layar penuh CSS.', error);
    }
  }
};
$('exit').onclick = async () => {
  const wasNative = !!document.fullscreenElement;
  nativeFullscreenActive = false;
  setFull(false);
  if (wasNative) {
    try { await document.exitFullscreen(); } catch (error) {
      console.warn('Tidak dapat keluar dari fullscreen native:', error);
    }
  }
};
document.addEventListener('fullscreenchange', () => {
  if (nativeFullscreenActive && !document.fullscreenElement) {
    nativeFullscreenActive = false;
    setFull(false);
  }
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && document.body.classList.contains('full') && !document.fullscreenElement) setFull(false);
});

// Interaksi pengguna pada peta (sentuh, scroll, tombol zoom, keyboard) menjeda tur.
for (const type of ['mousedown', 'touchstart', 'wheel', 'keydown']) {
  map.getContainer().addEventListener(type, () => {
    overview = false;
    if (playing) pause();
  }, { passive: true, capture: true });
}
function refreshViewport() {
  map.resize();
  if (!track) return;
  drawProfile();
  if (overview && !playing) showAll(0);
}
window.addEventListener('resize', refreshViewport, { passive: true });
window.addEventListener('orientationchange', () => setTimeout(refreshViewport, 180), { passive: true });
window.visualViewport?.addEventListener('resize', refreshViewport, { passive: true });
map.on('error', e => e.error && console.warn('Map tile warning:', e.error.message));