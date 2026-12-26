import maplibregl from 'maplibre-gl';
import './style.css';

const $ = id => document.getElementById(id);
const START = [116.547267, -8.377812];
let coords = [[116.547267, -8.377812, 1178.8]];
let routeBounds = new maplibregl.LngLatBounds();
let flat = false, dusk = false, routeVisible = true, tourTimers = [], tourRunning = false;

const map = new maplibregl.Map({
  container: 'map',
  style: 'https://tiles.openfreemap.org/styles/liberty',
  center: START, zoom: 13.2, pitch: 70, bearing: -125,
  maxPitch: 80, minZoom: 8, maxZoom: 20, attributionControl: false
});
map.addControl(new maplibregl.NavigationControl({visualizePitch:true}), 'bottom-right');
map.addControl(new maplibregl.ScaleControl({maxWidth:110,unit:'metric'}), 'bottom-right');

const pad = () => innerWidth <= 720
  ? {top:100,right:18,bottom:70,left:18}
  : {top:100,right:90,bottom:70,left:90};

function makeMarker(kind,label) {
  const el = document.createElement('div');
  el.className = 'pin ' + kind;
  el.innerHTML = '<i></i><span>' + label + '</span>';
  return el;
}
function stopTour() {
  tourTimers.forEach(clearTimeout); tourTimers = [];
  tourRunning = false;
  $('tur').textContent = 'Tur udara';
  $('tur').classList.remove('selected');
  $('narasi').textContent = '';
}
function setSky() {
  try {
    map.setSky({
      'sky-color': dusk ? '#263b31' : '#91b6a0',
      'horizon-color': dusk ? '#52695d' : '#d9e6d9',
      'fog-color': dusk ? '#31463b' : '#dce8dd',
      'sky-horizon-blend': 0.62,
      'horizon-fog-blend': 0.48
    });
  } catch(e) {}
}

// Recolor the vector basemap into a natural forest-green palette.
function applyForestPalette() {
  const layers = map.getStyle()?.layers || [];
  for (const layer of layers) {
    const id = (layer.id || '').toLowerCase();
    const sourceLayer = (layer['source-layer'] || '').toLowerCase();
    const key = id + ' ' + sourceLayer;
    try {
      if (layer.type === 'background') {
        map.setPaintProperty(layer.id, 'background-color', '#e5ecdf');
      } else if (layer.type === 'fill') {
        if (/water|ocean|river|lake/.test(key)) {
          map.setPaintProperty(layer.id, 'fill-color', '#a9c9c2');
        } else if (/wood|forest|tree|orchard/.test(key)) {
          map.setPaintProperty(layer.id, 'fill-color', '#527b55');
          map.setPaintProperty(layer.id, 'fill-opacity', 0.88);
        } else if (/park|grass|meadow|green|garden|vegetation/.test(key)) {
          map.setPaintProperty(layer.id, 'fill-color', '#91ad83');
        } else if (/farmland|farm|scrub|heath/.test(key)) {
          map.setPaintProperty(layer.id, 'fill-color', '#b5c49a');
        } else if (/building/.test(key)) {
          map.setPaintProperty(layer.id, 'fill-color', '#c8c9b8');
          map.setPaintProperty(layer.id, 'fill-opacity', 0.72);
        }
      } else if (layer.type === 'line') {
        if (/waterway/.test(key)) {
          map.setPaintProperty(layer.id, 'line-color', '#91bcb5');
        } else if (/path|track|footway|steps/.test(key)) {
          map.setPaintProperty(layer.id, 'line-color', '#b8a98c');
        } else if (/road|street|highway|transportation/.test(key) && !/casing|outline/.test(id)) {
          map.setPaintProperty(layer.id, 'line-color', '#e8e4d5');
        }
      }
    } catch(e) {}
  }
}
function flyTour() {
  stopTour();
  tourRunning = true;
  $('tur').textContent = 'Hentikan';
  $('tur').classList.add('selected');
  const steps = [0,.12,.25,.39,.53,.68,.82,1].map(v => Math.round(v * (coords.length-1)));
  const bearings = [-125,-105,-85,-115,-145,-125,-95,-125];
  steps.forEach((idx,i) => {
    const timer = setTimeout(() => {
      if (!tourRunning) return;
      $('narasi').textContent = 'Tur udara · ' + (i+1) + ' / ' + steps.length;
      map.flyTo({
        center: coords[idx].slice(0,2),
        zoom: i===0 ? 15.2 : 15.8,
        pitch: i===steps.length-1 ? 68 : 72,
        bearing: bearings[i], duration: 5200, curve: 1.35, essential: true
      });
      if (i === steps.length-1) {
        const end = setTimeout(() => stopTour(), 5400);
        tourTimers.push(end);
      }
    }, i*5900);
    tourTimers.push(timer);
  });
}

map.on('load', async () => {
  try {
    const response = await fetch('/data/bao-daya-full.geojson', {cache:'no-cache'});
    if (!response.ok) throw new Error('File GPS tidak ditemukan (' + response.status + ')');
    const track = await response.json();
    const feature = track.features?.find(f => f.geometry?.type === 'LineString');
    if (!feature || !feature.geometry.coordinates?.length) throw new Error('Geometri GPX kosong');

    coords = feature.geometry.coordinates;
    routeBounds = new maplibregl.LngLatBounds();
    coords.forEach(p => routeBounds.extend([p[0],p[1]]));

    map.addSource('terrain-dem', {
      type:'raster-dem',
      tiles:['https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'],
      tileSize:256, encoding:'terrarium', maxzoom:14,
      attribution:'Terrain Tiles · AWS'
    });
    map.setTerrain({source:'terrain-dem',exaggeration:1.65});
    applyForestPalette();
    setSky();

    map.addSource('bao-daya-route', {
      type:'geojson',
      data:feature,
      lineMetrics:true
    });
    map.addLayer({
      id:'bao-daya-route-casing', type:'line', source:'bao-daya-route',
      layout:{'line-cap':'round','line-join':'round'},
      paint:{'line-color':'#173d2b','line-width':8,'line-opacity':0.9}
    });
    map.addLayer({
      id:'bao-daya-route-line', type:'line', source:'bao-daya-route',
      layout:{'line-cap':'round','line-join':'round'},
      paint:{'line-color':'#d7f28a','line-width':4.5,'line-opacity':1}
    });

    new maplibregl.Marker({element:makeMarker('start','START'),anchor:'bottom'})
      .setLngLat(coords[0].slice(0,2))
      .setPopup(new maplibregl.Popup({offset:18}).setText('Titik awal Bao Daya')).addTo(map);
    new maplibregl.Marker({element:makeMarker('finish','FINISH'),anchor:'bottom'})
      .setLngLat(coords[coords.length-1].slice(0,2))
      .setPopup(new maplibregl.Popup({offset:18}).setText('Titik akhir Bao Daya')).addTo(map);

    map.fitBounds(routeBounds,{padding:pad(),maxZoom:15.4,pitch:70,bearing:-125,duration:1400});
    $('status').textContent = 'BAO DAYA HIKE · ' + coords.length.toLocaleString('id-ID') + ' TITIK GPS ASLI';
    setTimeout(()=>$('loading').classList.add('hide'),500);
    setTimeout(()=>$('loading').remove(),1200);
  } catch(error) {
    console.error(error);
    $('status').textContent = 'GAGAL MEMUAT DATA GPS · ' + error.message;
    $('loading').querySelector('small').textContent = 'Periksa koneksi lalu muat ulang halaman';
  }
});

$('home').onclick = () => {
  stopTour();
  map.flyTo({center:coords[0].slice(0,2),zoom:16,pitch:70,bearing:-125,duration:1800,essential:true});
};
$('tur').onclick = () => tourRunning ? stopTour() : flyTour();
$('tilt').onclick = () => {
  stopTour(); flat = !flat;
  map.easeTo({pitch:flat?0:70,duration:750});
  $('tilt').textContent = flat ? 'Lihat 3D' : 'Lihat 2D';
};
$('dusk').onclick = () => {
  dusk = !dusk; document.body.classList.toggle('night',dusk);
  setSky(); $('dusk').classList.toggle('selected',dusk);
};
$('rute').onclick = () => {
  routeVisible = !routeVisible;
  if (map.getLayer('bao-daya-route-casing')) {
    ['bao-daya-route-casing','bao-daya-route-line'].forEach(id =>
      map.setLayoutProperty(id,'visibility',routeVisible?'visible':'none'));
  }
  $('rute').classList.toggle('selected',routeVisible);
};
window.addEventListener('resize',()=>map.resize());
map.on('error',e=>{if(e.error)console.warn('Map tile warning:',e.error.message)});
