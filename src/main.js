import maplibregl from 'maplibre-gl';
import * as THREE from 'three';
import './style.css';

const $ = (id) => document.getElementById(id);
const START = { lng: 116.5300, lat: -8.3650 }; // Sembalun foothills, Lombok
const map = new maplibregl.Map({
  container: 'map',
  center: [START.lng, START.lat],
  zoom: 12.8,
  pitch: 54,
  bearing: -12,
  maxPitch: 76,
  minZoom: 11,
  maxZoom: 18,
  attributionControl: false,
  canvasContextAttributes: { antialias: true },
  style: {
    version: 8,
    sources: {
      satellite: {
        type: 'raster',
        tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'],
        tileSize: 256,
        attribution: 'Tiles © Esri — Source: Esri, Maxar, Earthstar Geographics'
      },
      dem: {
        type: 'raster-dem',
        tiles: ['https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'],
        tileSize: 256,
        encoding: 'terrarium',
        maxzoom: 13,
        attribution: 'Elevation data © AWS Terrain Tiles'
      }
    },
    layers: [
      { id: 'satellite', type: 'raster', source: 'satellite', paint: { 'raster-brightness-max': 0.88, 'raster-saturation': -0.12 } },
      { id: 'hillshade', type: 'hillshade', source: 'dem', paint: { 'hillshade-exaggeration': 0.28, 'hillshade-shadow-color': '#26352a', 'hillshade-highlight-color': '#e2dfc8' } }
    ],
    terrain: { source: 'dem', exaggeration: 1.12 }
  }
});

map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'top-right');
map.addControl(new maplibregl.ScaleControl({ maxWidth: 90, unit: 'metric' }), 'bottom-left');

let started = false;
let mapReady = false;
let customRenderer;
let player;
let leftLeg, rightLeg, leftArm, rightArm;
let worldScene, worldCamera;
let lastMapUpdate = 0;
let lastFrame = performance.now();
let elapsed = 0;
let distance = 0;
let stamina = 100;
let verticalVelocity = 0;
let grounded = true;
let jumpOffset = 0;
let moveSpeed = 0;
const keys = Object.create(null);
const playerPosition = { x: 0, z: 0 };
const origin = { ...START };
const routeCoordinates = [];
const routeLine = { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: [] } };

function localToLngLat(x, z) {
  const lat = origin.lat + z / 111320;
  const lng = origin.lng + x / (111320 * Math.cos(origin.lat * Math.PI / 180));
  return [lng, lat];
}
function makeRoute() {
  const coords = [];
  for (let i = 0; i <= 180; i++) {
    const z = i * 4.2;
    const x = Math.sin(i * 0.055) * 22 + Math.sin(i * 0.018) * 34;
    coords.push(localToLngLat(x, z));
  }
  return coords;
}
function capsule(parent, material, radius, length, x, y, z) {
  const mesh = new THREE.Mesh(new THREE.CapsuleGeometry(radius, length, 5, 10), material);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  parent.add(mesh);
  return mesh;
}
function buildRunner() {
  player = new THREE.Group();
  const jacket = new THREE.MeshStandardMaterial({ color: 0xc56e43, roughness: 0.82 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x202b29, roughness: 0.95 });
  const skin = new THREE.MeshStandardMaterial({ color: 0x9a7055, roughness: 0.9 });
  const packMat = new THREE.MeshStandardMaterial({ color: 0x34483d, roughness: 1 });
  capsule(player, jacket, 0.23, 0.55, 0, 1.22, 0);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.17, 16, 12), skin);
  head.position.set(0, 1.78, 0); head.castShadow = true; player.add(head);
  const pack = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.48, 0.2), packMat);
  pack.position.set(0, 1.3, 0.24); pack.castShadow = true; player.add(pack);
  leftLeg = capsule(player, dark, 0.095, 0.48, -0.13, 0.52, 0);
  rightLeg = capsule(player, dark, 0.095, 0.48, 0.13, 0.52, 0);
  leftArm = capsule(player, jacket, 0.075, 0.4, -0.31, 1.25, 0);
  rightArm = capsule(player, jacket, 0.075, 0.4, 0.31, 1.25, 0);
  worldScene.add(player);
  player.position.set(0, 1180, 0);
}
function addEnvironment() {
  const rockMaterial = new THREE.MeshStandardMaterial({ color: 0x77796b, roughness: 1 });
  const greenMaterials = [0x405a3e, 0x536b46, 0x68764d].map(color => new THREE.MeshStandardMaterial({ color, roughness: 1 }));
  let seed = 771;
  const random = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  for (let i = 0; i < 56; i++) {
    const side = random() > 0.5 ? 1 : -1;
    const x = side * (12 + random() * 42);
    const z = 15 + random() * 330;
    const lnglat = localToLngLat(x, z);
    const terrainHeight = map.queryTerrainElevation(lnglat) ?? 1180;
    if (random() > 0.48) {
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.22, 2.4, 6), rockMaterial);
      trunk.position.set(x, terrainHeight + 1.2, z); trunk.castShadow = true; worldScene.add(trunk);
      const crown = new THREE.Mesh(new THREE.ConeGeometry(1.8 + random() * 1.5, 4.5 + random() * 2, 7), greenMaterials[Math.floor(random() * greenMaterials.length)]);
      crown.position.set(x, terrainHeight + 4.2, z); crown.castShadow = true; worldScene.add(crown);
    } else {
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.8 + random() * 1.8, 0), rockMaterial);
      rock.position.set(x, terrainHeight + 0.7, z); rock.rotation.set(random(), random() * 2, random()); rock.castShadow = true; worldScene.add(rock);
    }
  }
}
function setupThree(gl) {
  worldScene = new THREE.Scene();
  worldScene.add(new THREE.HemisphereLight(0xe4f0f2, 0x5d6046, 1.8));
  const sun = new THREE.DirectionalLight(0xffe2b7, 2.1);
  sun.position.set(-100, 240, 120);
  worldScene.add(sun);
  worldCamera = new THREE.Camera();
  buildRunner();
  addEnvironment();
  customRenderer = new THREE.WebGLRenderer({ canvas: map.getCanvas(), context: gl, antialias: true });
  customRenderer.autoClear = false;
  customRenderer.outputColorSpace = THREE.SRGBColorSpace;
  customRenderer.toneMapping = THREE.ACESFilmicToneMapping;
}
const runnerLayer = {
  id: 'rinjani-runner-3d',
  type: 'custom',
  renderingMode: '3d',
  onAdd(_map, gl) { setupThree(gl); },
  render(gl, matrix) {
    if (!customRenderer || !worldScene || !worldCamera) return;
    const anchor = maplibregl.MercatorCoordinate.fromLngLat(origin, 0);
    const scale = anchor.meterInMercatorCoordinateUnits();
    const model = new THREE.Matrix4()
      .makeTranslation(anchor.x, anchor.y, anchor.z)
      .multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2))
      .multiply(new THREE.Matrix4().makeScale(scale, -scale, scale));
    worldCamera.projectionMatrix = new THREE.Matrix4().fromArray(matrix).multiply(model);
    worldCamera.matrixWorld.identity();
    customRenderer.resetState();
    customRenderer.render(worldScene, worldCamera);
    map.triggerRepaint();
  }
};

map.on('load', () => {
  mapReady = true;
  map.setTerrain({ source: 'dem', exaggeration: 1.12 });
  try {
    map.setFog({ range: [0.7, 10], color: '#c8d2c3', 'horizon-blend': 0.12, 'high-color': '#8fa9ad', 'space-color': '#101915', 'star-intensity': 0 });
  } catch (error) { console.warn('Atmospheric fog unavailable:', error); }
  routeCoordinates.push(...makeRoute());
  routeLine.geometry.coordinates = routeCoordinates;
  map.addSource('demo-trail', { type: 'geojson', data: routeLine, lineMetrics: true });
  map.addLayer({
    id: 'demo-trail-line', type: 'line', source: 'demo-trail',
    layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: { 'line-color': '#e8c78d', 'line-width': 4, 'line-opacity': 0.92, 'line-dasharray': [1.2, 1.1] }
  });
  map.addLayer(runnerLayer);
  $('worldStatus').textContent = '3D TERRAIN ONLINE';
  setTimeout(() => $('loadingScreen').classList.add('done'), 900);
  setTimeout(() => $('loadingScreen').style.display = 'none', 1700);
});

map.on('error', (event) => {
  if (event?.error) {
    console.warn('Map tile warning:', event.error.message);
    const toast = $('errorToast');
    if (toast && !mapReady) {
      toast.textContent = 'Sebagian tile peta lambat dimuat. Game tetap mencoba menampilkan area.';
      toast.style.display = 'block';
    }
  }
});

// Never leave the intro loader covering the game forever if a public tile server stalls.
setTimeout(() => {
  const loader = $('loadingScreen');
  if (loader && !loader.classList.contains('done')) {
    loader.classList.add('done');
    setTimeout(() => { loader.style.display = 'none'; }, 750);
    $('worldStatus').textContent = mapReady ? 'TERRAIN LOADED' : 'MAP CONNECTING';
    const toast = $('errorToast');
    if (toast && !mapReady) {
      toast.textContent = 'Peta masih terhubung. Coba refresh jika citra belum muncul.';
      toast.style.display = 'block';
    }
  }
}, 12000);

function setKey(code, value) { keys[code] = value; }
window.addEventListener('keydown', (event) => {
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.code)) event.preventDefault();
  setKey(event.code, true);
});
window.addEventListener('keyup', (event) => setKey(event.code, false));
window.addEventListener('blur', () => Object.keys(keys).forEach(key => keys[key] = false));

document.querySelectorAll('[data-key]').forEach(button => {
  const code = button.dataset.key;
  const down = (event) => { event.preventDefault(); setKey(code, true); };
  const up = (event) => { event.preventDefault(); setKey(code, false); };
  button.addEventListener('pointerdown', down);
  button.addEventListener('pointerup', up);
  button.addEventListener('pointerleave', up);
  button.addEventListener('pointercancel', up);
});

$('startButton').addEventListener('click', () => {
  started = true;
  $('introPanel').classList.add('hidden');
  $('hud-top')?.classList.add('active');
  document.querySelector('.hud-top').classList.add('active');
  document.querySelector('.stamina-panel').classList.add('active');
  map.easeTo({ pitch: 62, zoom: 14.1, duration: 1400 });
});
$('mapToggle').addEventListener('click', () => {
  const controls = document.querySelector('.maplibregl-ctrl-top-right');
  if (controls) controls.style.display = controls.style.display === 'none' ? '' : 'none';
});

function updateHud(dt, moving, sprinting, altitude) {
  const totalSeconds = Math.floor(elapsed);
  const minutes = String(Math.floor(totalSeconds / 60)).padStart(2, '0');
  const seconds = String(totalSeconds % 60).padStart(2, '0');
  $('distance').innerHTML = distance.toFixed(2) + ' <i>KM</i>';
  $('altitude').innerHTML = Math.round(altitude).toLocaleString('en-US') + ' <i>MASL</i>';
  $('timer').textContent = minutes + ':' + seconds;
  const pace = moveSpeed > 0.4 ? Math.floor(1000 / moveSpeed) : 0;
  $('pace').innerHTML = pace ? Math.floor(pace / 60) + ':' + String(pace % 60).padStart(2, '0') + ' <i>/KM</i>' : '— <i>/KM</i>';
  $('staminaValue').textContent = Math.round(stamina) + '%';
  $('staminaBar').style.width = stamina + '%';
  $('condition').innerHTML = '<i></i> ' + (stamina < 20 ? 'LOW STAMINA' : sprinting ? 'PUSHING PACE' : moving ? 'ON THE TRAIL' : 'RECOVERING');
  $('condition').style.color = stamina < 20 ? '#f0a28d' : '#aebca5';
}
function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min((now - lastFrame) / 1000, 0.05);
  lastFrame = now;
  if (!started || !mapReady || !player) return;
  elapsed += dt;
  const forward = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0);
  const sideways = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0);
  const sprinting = (keys.ShiftLeft || keys.ShiftRight) && stamina > 1 && (forward || sideways);
  const moving = !!(forward || sideways);
  const targetSpeed = sprinting ? 7.2 : 3.8;
  moveSpeed += ((moving ? targetSpeed : 0) - moveSpeed) * Math.min(1, dt * 4.5);
  if (moving) {
    const length = Math.hypot(forward, sideways) || 1;
    playerPosition.z += (forward / length) * moveSpeed * dt;
    playerPosition.x += (sideways / length) * moveSpeed * dt;
    distance += moveSpeed * dt / 1000;
    player.rotation.y = Math.atan2(sideways, forward);
  }
  if (sprinting) stamina = Math.max(0, stamina - 17 * dt);
  else stamina = Math.min(100, stamina + (moving ? 5 : 11) * dt);
  if (keys.Space && grounded) { verticalVelocity = 5.2; grounded = false; }
  verticalVelocity -= 13.5 * dt;
  jumpOffset += verticalVelocity * dt;
  if (jumpOffset <= 0) { jumpOffset = 0; verticalVelocity = 0; grounded = true; }
  const lnglat = localToLngLat(playerPosition.x, playerPosition.z);
  const terrainHeight = map.queryTerrainElevation(lnglat) ?? 1180;
  player.position.set(playerPosition.x, terrainHeight + jumpOffset, playerPosition.z);
  const stride = elapsed * (sprinting ? 13 : 8);
  const swing = moving ? Math.sin(stride) * 0.58 : 0;
  leftLeg.rotation.x = swing; rightLeg.rotation.x = -swing;
  leftArm.rotation.x = -swing * 0.55; rightArm.rotation.x = swing * 0.55;
  if (now - lastMapUpdate > 100) {
    map.setCenter(lnglat, { animate: false });
    lastMapUpdate = now;
  }
  updateHud(dt, moving, sprinting, terrainHeight);
}
requestAnimationFrame(animate);

window.addEventListener('resize', () => map.resize());
