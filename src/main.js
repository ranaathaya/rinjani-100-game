import * as THREE from 'three';
import './style.css';

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9db7b3);
scene.fog = new THREE.FogExp2(0xa6b9ad, 0.0018);

const camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.1, 1800);
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.8));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
document.body.appendChild(renderer.domElement);

// Natural light and atmosphere
scene.add(new THREE.HemisphereLight(0xddebf0, 0x596044, 1.7));
const sun = new THREE.DirectionalLight(0xffe6c2, 3.0);
sun.position.set(-180, 260, 120);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -180; sun.shadow.camera.right = 180;
sun.shadow.camera.top = 180; sun.shadow.camera.bottom = -180;
scene.add(sun);

// Seeded random for stable terrain details
let seed = 128;
function rand(){ seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; }
function heightAt(x,z){
  const rolling = Math.sin(x*.018)*5 + Math.cos(z*.021)*6 + Math.sin((x+z)*.012)*8;
  const ridge = Math.max(0, 1-Math.abs(x+z*.45-90)/150)*42;
  const hills = Math.sin(x*.006+1.2)*Math.cos(z*.008)*17;
  return rolling + ridge + hills;
}

// Large terrain mesh
const terrainGeo = new THREE.PlaneGeometry(1000, 1000, 180, 180);
terrainGeo.rotateX(-Math.PI/2);
const pos = terrainGeo.attributes.position;
for(let i=0;i<pos.count;i++){
  const x=pos.getX(i), z=pos.getZ(i);
  pos.setY(i,heightAt(x,z));
}
terrainGeo.computeVertexNormals();
const terrainMat = new THREE.MeshStandardMaterial({color:0x78835b, roughness:1, metalness:0});
const terrain = new THREE.Mesh(terrainGeo,terrainMat);
terrain.receiveShadow=true; scene.add(terrain);

// Distant mountain silhouettes
function mountain(x,z,sx,sy,sz,color){
  const geo=new THREE.ConeGeometry(1,1,7,3);
  const p=geo.attributes.position;
  for(let i=0;i<p.count;i++){
    const y=p.getY(i);
    if(y>0) p.setY(i,y + Math.sin(p.getX(i)*13+p.getZ(i)*7)*.08);
  }
  geo.computeVertexNormals();
  const m=new THREE.MeshStandardMaterial({color,roughness:1,flatShading:true});
  const mesh=new THREE.Mesh(geo,m);
  mesh.position.set(x,sy*.45+heightAt(x,z),z);mesh.scale.set(sx,sy,sz);mesh.castShadow=true;scene.add(mesh);
}
for(let i=0;i<20;i++){
  const x=(rand()-.5)*900,z=-220-rand()*380;
  mountain(x,z,35+rand()*65,80+rand()*150,35+rand()*65, i%3===0?0x66766b:0x7c8b7c);
}

// Trail ribbon, winding through the highland
const trailPoints=[];
for(let i=0;i<=100;i++){
  const z=180-i*5.4;
  const x=Math.sin(i*.075)*25 + Math.sin(i*.021)*22;
  trailPoints.push(new THREE.Vector3(x,heightAt(x,z)+.35,z));
}
const trailCurve=new THREE.CatmullRomCurve3(trailPoints);
const trailGeo=new THREE.TubeGeometry(trailCurve,500,2.8,8,false);
const trail=new THREE.Mesh(trailGeo,new THREE.MeshStandardMaterial({color:0x9a8767,roughness:1}));
trail.receiveShadow=true;scene.add(trail);

// Scattered rocks and highland shrubs
const rockMat=new THREE.MeshStandardMaterial({color:0x77766b,roughness:1});
const shrubMats=[0x59694b,0x68774e,0x7b8050].map(c=>new THREE.MeshStandardMaterial({color:c,roughness:1}));
for(let i=0;i<950;i++){
  const x=(rand()-.5)*430,z=(rand()-.5)*600;
  const y=heightAt(x,z);
  const nearTrail=Math.abs(x-(Math.sin((-z/5.4)*.075)*25+Math.sin((-z/5.4)*.021)*22))<7;
  if(nearTrail) continue;
  if(rand()<.48){
    const r=.5+rand()*2.8;
    const rock=new THREE.Mesh(new THREE.DodecahedronGeometry(r,0),rockMat);
    rock.position.set(x,y+r*.45,z);rock.rotation.set(rand(),rand()*3,rand());rock.scale.y=.5+rand()*.7;rock.castShadow=true;rock.receiveShadow=true;scene.add(rock);
  } else {
    const shrub=new THREE.Mesh(new THREE.IcosahedronGeometry(1.8+rand()*2.5,1),shrubMats[Math.floor(rand()*3)]);
    shrub.position.set(x,y+1,z);shrub.scale.set(1.3,.7,1);shrub.castShadow=true;scene.add(shrub);
  }
}

// Simple low-detail runner placeholder, designed to be replaced with a rigged GLB
const runner=new THREE.Group();scene.add(runner);
const dark=new THREE.MeshStandardMaterial({color:0x263a36,roughness:.8});
const jacket=new THREE.MeshStandardMaterial({color:0xc56b3d,roughness:.75});
const skin=new THREE.MeshStandardMaterial({color:0x9b6d4d,roughness:.9});
const shorts=new THREE.MeshStandardMaterial({color:0x252c2b,roughness:1});
function capsule(parent,mat,r,len,x,y,z){
  const m=new THREE.Mesh(new THREE.CapsuleGeometry(r,len,4,8),mat);m.position.set(x,y,z);m.castShadow=true;parent.add(m);return m;
}
capsule(runner,dark,.22,.7,0,1.25,0);
capsule(runner,jacket,.29,.55,0,1.35,0);
const head=new THREE.Mesh(new THREE.SphereGeometry(.19,16,12),skin);head.position.set(0,1.95,0);head.castShadow=true;runner.add(head);
const pack=new THREE.Mesh(new THREE.BoxGeometry(.48,.55,.18),dark);pack.position.set(0,1.42,.27);runner.add(pack);
const legL=capsule(runner,shorts,.105,.48,-.14,.55,0);
const legR=capsule(runner,shorts,.105,.48,.14,.55,0);
const armL=capsule(runner,jacket,.085,.43,-.37,1.35,0);
const armR=capsule(runner,jacket,.085,.43,.37,1.35,0);
runner.position.set(0,heightAt(0,140),140);

// Ground-level chase camera
camera.position.set(0,runner.position.y+4,151);
const keys={};
addEventListener('keydown',e=>{keys[e.code]=true;});
addEventListener('keyup',e=>{keys[e.code]=false;});
let yaw=0, pitch=.08, dragging=false, lastX=0,lastY=0;
renderer.domElement.addEventListener('pointerdown',e=>{dragging=true;lastX=e.clientX;lastY=e.clientY;renderer.domElement.setPointerCapture(e.pointerId);});
renderer.domElement.addEventListener('pointerup',()=>dragging=false);
renderer.domElement.addEventListener('pointermove',e=>{if(!dragging)return;yaw-=(e.clientX-lastX)*.003;pitch=THREE.MathUtils.clamp(pitch+(e.clientY-lastY)*.002,-.15,.35);lastX=e.clientX;lastY=e.clientY;});
let distance=0, elapsed=0;
const clock=new THREE.Clock();
function animate(){
  requestAnimationFrame(animate);
  const dt=Math.min(clock.getDelta(),.04); elapsed+=dt;
  const sprint=keys.ShiftLeft||keys.ShiftRight;
  const speed=sprint?15:8;
  let forward=(keys.KeyW?1:0)-(keys.KeyS?1:0);
  let side=(keys.KeyD?1:0)-(keys.KeyA?1:0);
  const moving=forward!==0||side!==0;
  if(moving){
    const dir=new THREE.Vector3(Math.sin(yaw),0,-Math.cos(yaw));
    const right=new THREE.Vector3(Math.cos(yaw),0,Math.sin(yaw));
    runner.position.addScaledVector(dir,forward*speed*dt);
    runner.position.addScaledVector(right,side*speed*dt);
    distance+=Math.sqrt(forward*forward+side*side)*speed*dt/1000;
    runner.rotation.y=yaw;
  }
  runner.position.y=heightAt(runner.position.x,runner.position.z);
  const runCycle=elapsed*(sprint?13:9);
  legL.rotation.x=moving?Math.sin(runCycle)*.65:0;
  legR.rotation.x=moving?Math.sin(runCycle+Math.PI)*.65:0;
  armL.rotation.x=moving?Math.sin(runCycle+Math.PI)*.35:0;
  armR.rotation.x=moving?Math.sin(runCycle)*.35:0;
  runner.position.y+=moving?Math.abs(Math.sin(runCycle*2))*.045:0;
  const target=new THREE.Vector3(runner.position.x,runner.position.y+1.2,runner.position.z);
  const camOffset=new THREE.Vector3(Math.sin(yaw)*7,3.3+pitch*5,Math.cos(yaw)*7);
  const desired=target.clone().add(camOffset);
  camera.position.lerp(desired,1-Math.pow(.001,dt));
  camera.lookAt(target.x,target.y+.15,target.z-5);
  document.getElementById('distance').innerHTML=distance.toFixed(2)+' <span>KM</span>';
  document.getElementById('altitude').innerHTML=Math.round(1245+runner.position.y*2)+' <span>MASL</span>';
  document.getElementById('loading').style.display='none';
  document.querySelector('.status').textContent=moving?(sprint?'SPRINTING':'RUNNING'):'READY';
  renderer.render(scene,camera);
}
animate();
addEventListener('resize',()=>{
  camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();
  renderer.setSize(innerWidth,innerHeight);renderer.setPixelRatio(Math.min(devicePixelRatio,1.8));
});
