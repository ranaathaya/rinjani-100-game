import maplibregl from 'maplibre-gl';
import './style.css';
import { BAO_DAYA_ROUTE } from './data/bao-daya-route.js';

const $ = id => document.getElementById(id);
function decode(s, precision=1e6) {
  let i=0, lat=0, lng=0, out=[];
  while(i<s.length) {
    let result=0, shift=0, b;
    do { b=s.charCodeAt(i++)-63; result|=(b&31)<<shift; shift+=5; } while(b>=32);
    lat+=(result&1)?~(result>>1):(result>>1);
    result=0; shift=0;
    do { b=s.charCodeAt(i++)-63; result|=(b&31)<<shift; shift+=5; } while(b>=32);
    lng+=(result&1)?~(result>>1):(result>>1);
    out.push([lng/precision,lat/precision]);
  }
  return out;
}
const coords=decode(BAO_DAYA_ROUTE.encodedPolyline,BAO_DAYA_ROUTE.precision);
const bounds=new maplibregl.LngLatBounds();
coords.forEach(p=>bounds.extend(p));
let flat=false, dusk=false, routeVisible=true, tourTimers=[], tourRunning=false, tourIndex=0;

const map=new maplibregl.Map({
  container:'map',
  style:'https://tiles.openfreemap.org/styles/liberty',
  center:coords[0], zoom:13.2, pitch:70, bearing:-125,
  maxPitch:80, minZoom:8, maxZoom:20, attributionControl:false
});
map.addControl(new maplibregl.NavigationControl({visualizePitch:true}),'bottom-right');
map.addControl(new maplibregl.ScaleControl({maxWidth:110,unit:'metric'}),'bottom-right');

const pad=()=>innerWidth<=720
  ? {top:100,right:18,bottom:70,left:18}
  : {top:100,right:90,bottom:70,left:90};

function makeMarker(kind,label) {
  const el=document.createElement('div');
  el.className='pin '+kind;
  el.innerHTML='<i></i><span>'+label+'</span>';
  return el;
}
function stopTour() {
  tourTimers.forEach(clearTimeout); tourTimers=[];
  tourRunning=false; $('tur').textContent='Tur udara'; $('tur').classList.remove('selected');
  $('narasi').textContent='';
}
function setSky() {
  try {
    map.setSky({
      'sky-color':dusk?'#29324f':'#8ec5ea',
      'horizon-color':dusk?'#56617c':'#eaf4f8',
      'fog-color':dusk?'#34465a':'#dfe9ec',
      'sky-horizon-blend':0.6,'horizon-fog-blend':0.5
    });
  } catch(e) {}
}
function flyTour() {
  stopTour(); tourRunning=true; $('tur').textContent='Hentikan'; $('tur').classList.add('selected');
  const steps=[0,.12,.25,.39,.53,.68,.82,1].map(v=>Math.round(v*(coords.length-1)));
  const bearings=[-125,-105,-85,-115,-145,-125,-95,-125];
  steps.forEach((idx,i)=>{
    const timer=setTimeout(()=>{
      if(!tourRunning)return;
      tourIndex=i;
      $('narasi').textContent='Tur udara · '+(i+1)+' / '+steps.length;
      map.flyTo({
        center:coords[idx],zoom:i===0?15.2:15.8,
        pitch:i===steps.length-1?68:72,bearing:bearings[i],
        duration:5200,curve:1.35,essential:true
      });
      if(i===steps.length-1) {
        const end=setTimeout(()=>stopTour(),5400); tourTimers.push(end);
      }
    },i*5900);
    tourTimers.push(timer);
  });
}
map.on('load',()=>{
  map.addSource('terrain-dem',{
    type:'raster-dem',
    tiles:['https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'],
    tileSize:256,encoding:'terrarium',maxzoom:14,
    attribution:'Terrain Tiles · AWS'
  });
  map.setTerrain({source:'terrain-dem',exaggeration:1.6});
  setSky();
  map.addSource('bao-daya-route',{
    type:'geojson',
    data:{type:'Feature',properties:{name:BAO_DAYA_ROUTE.name},
      geometry:{type:'LineString',coordinates:coords}},
    lineMetrics:true
  });
  map.addLayer({
    id:'bao-daya-route-casing',type:'line',source:'bao-daya-route',
    layout:{'line-cap':'round','line-join':'round'},
    paint:{'line-color':'#ffffff','line-width':8,'line-opacity':0.92}
  });
  map.addLayer({
    id:'bao-daya-route-line',type:'line',source:'bao-daya-route',
    layout:{'line-cap':'round','line-join':'round'},
    paint:{'line-color':'#7b4527','line-width':4.5,'line-opacity':0.98}
  });
  new maplibregl.Marker({element:makeMarker('start','START'),anchor:'bottom'})
    .setLngLat(coords[0]).setPopup(new maplibregl.Popup({offset:18}).setText('Titik awal Bao Daya')).addTo(map);
  new maplibregl.Marker({element:makeMarker('finish','FINISH'),anchor:'bottom'})
    .setLngLat(coords[coords.length-1]).setPopup(new maplibregl.Popup({offset:18}).setText('Titik akhir Bao Daya')).addTo(map);
  map.fitBounds(bounds,{padding:pad(),maxZoom:15.4,pitch:70,bearing:-125,duration:1200});
  $('status').textContent='BAO DAYA HIKE · '+coords.length.toLocaleString('id-ID')+' TITIK RUTE';
  setTimeout(()=>$('loading').classList.add('hide'),500);
  setTimeout(()=>$('loading').remove(),1200);
});

$('home').onclick=()=>{
  stopTour();
  map.flyTo({center:coords[0],zoom:16,pitch:70,bearing:-125,duration:1800,essential:true});
};
$('tur').onclick=()=>tourRunning?stopTour():flyTour();
$('tilt').onclick=()=>{
  stopTour(); flat=!flat;
  map.easeTo({pitch:flat?0:70,duration:750});
  $('tilt').textContent=flat?'Lihat 3D':'Lihat 2D';
};
$('dusk').onclick=()=>{
  dusk=!dusk; document.body.classList.toggle('night',dusk);
  setSky(); $('dusk').classList.toggle('selected',dusk);
};
$('rute').onclick=()=>{
  routeVisible=!routeVisible;
  ['bao-daya-route-casing','bao-daya-route-line'].forEach(id=>
    map.setLayoutProperty(id,'visibility',routeVisible?'visible':'none'));
  $('rute').classList.toggle('selected',routeVisible);
};
window.addEventListener('resize',()=>map.resize());
map.on('error',e=>{if(e.error)console.warn('Map tile warning:',e.error.message)});
