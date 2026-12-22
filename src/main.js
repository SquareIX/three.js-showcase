// three.js showcase — realistic horror environment animation.
// Not a game: no objectives, no dialog. A cinematic scene that stays alive
// (rain, fog, flickering lamp, rocking chair, TV static, lightning) while
// pushing realtime rendering on a phone: PBR + PMREM, soft shadows, bloom,
// grain/vignette/chromatic post, quality presets + auto scaler.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

/* ---------------- renderer / scene / camera ---------------- */
const app = document.getElementById('app');
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.35;
renderer.info.autoReset = false;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
app.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x070b12);
scene.fog = new THREE.FogExp2(0x0a1018, 0.028);

const camera = new THREE.PerspectiveCamera(55, 1, 0.1, 160);
camera.position.set(14, 4.2, 18);

const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.35;

/* ---------------- procedural PBR textures (canvas) ---------------- */
function canvasTexture(size, draw, repeat = 1) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat, repeat);
  t.anisotropy = 8; t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const rnd = (() => { let s = 1234567; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();

const woodTex = canvasTexture(512, (g, s) => {
  g.fillStyle = '#4a3826'; g.fillRect(0, 0, s, s);
  for (let p = 0; p < 6; p++) {
    const y = p * s / 6;
    g.fillStyle = `hsl(${26 + rnd() * 8},${28 + rnd() * 14}%,${16 + rnd() * 9}%)`;
    g.fillRect(0, y, s, s / 6 - 3);
    for (let i = 0; i < 90; i++) {
      g.strokeStyle = `rgba(20,12,6,${0.08 + rnd() * 0.22})`; g.lineWidth = 1 + rnd() * 2;
      g.beginPath(); const yy = y + rnd() * s / 6;
      g.moveTo(0, yy); g.bezierCurveTo(s * .3, yy + rnd() * 6 - 3, s * .7, yy + rnd() * 6 - 3, s, yy); g.stroke();
    }
    g.fillStyle = 'rgba(0,0,0,.65)'; g.fillRect(0, y + s / 6 - 3, s, 3);
  }
}, 2);
const wallTex = canvasTexture(512, (g, s) => {
  g.fillStyle = '#5d5a52'; g.fillRect(0, 0, s, s);
  for (let i = 0; i < 9000; i++) {
    g.fillStyle = `rgba(${30 + rnd() * 90},${30 + rnd() * 85},${25 + rnd() * 70},${0.12 + rnd() * 0.3})`;
    g.fillRect(rnd() * s, rnd() * s, 1 + rnd() * 5, 1 + rnd() * 5);
  }
  for (let i = 0; i < 26; i++) { // damp streaks running down
    const x = rnd() * s; const grad = g.createLinearGradient(x, 0, x, s);
    grad.addColorStop(0, 'rgba(18,22,18,.20)'); grad.addColorStop(1, 'rgba(18,22,18,0)');
    g.fillStyle = grad; g.fillRect(x, rnd() * s * .4, 2 + rnd() * 7, s);
  }
}, 3);
const groundTex = canvasTexture(512, (g, s) => {
  g.fillStyle = '#22271f'; g.fillRect(0, 0, s, s);
  for (let i = 0; i < 14000; i++) {
    g.fillStyle = `rgba(${18 + rnd() * 55},${28 + rnd() * 60},${16 + rnd() * 40},${0.15 + rnd() * 0.4})`;
    g.fillRect(rnd() * s, rnd() * s, 1 + rnd() * 4, 1 + rnd() * 7);
  }
  for (let i = 0; i < 40; i++) { // muddy patches
    g.fillStyle = `rgba(38,30,20,${0.15 + rnd() * 0.3})`;
    g.beginPath(); g.ellipse(rnd() * s, rnd() * s, 14 + rnd() * 60, 8 + rnd() * 30, rnd() * 3, 0, 7); g.fill();
  }
}, 14);
const stoneTex = canvasTexture(256, (g, s) => {
  g.fillStyle = '#6a6e6c'; g.fillRect(0, 0, s, s);
  for (let i = 0; i < 5000; i++) {
    const v = 70 + rnd() * 80;
    g.fillStyle = `rgba(${v},${v + 4},${v},${0.15 + rnd() * 0.35})`;
    g.fillRect(rnd() * s, rnd() * s, 1 + rnd() * 4, 1 + rnd() * 4);
  }
}, 1);

const MAT = {
  wood: new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.82, metalness: 0.02 }),
  woodDark: new THREE.MeshStandardMaterial({ map: woodTex, color: 0x8a7460, roughness: 0.9 }),
  wall: new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.94 }),
  roof: new THREE.MeshStandardMaterial({ color: 0x2c2f36, roughness: 0.65, metalness: 0.25 }),
  stone: new THREE.MeshStandardMaterial({ map: stoneTex, roughness: 0.95 }),
  iron: new THREE.MeshStandardMaterial({ color: 0x1c1f24, roughness: 0.45, metalness: 0.85 }),
  ground: new THREE.MeshStandardMaterial({ map: groundTex, roughness: 0.38, metalness: 0.05, envMapIntensity: 0.9 }),
  puddle: new THREE.MeshStandardMaterial({ color: 0x10161f, roughness: 0.03, metalness: 0.1, envMapIntensity: 2.2 }),
  curtain: new THREE.MeshStandardMaterial({ color: 0x9a938a, roughness: 0.95, side: THREE.DoubleSide }),
  bark: new THREE.MeshStandardMaterial({ color: 0x2e241b, roughness: 1 }),
};
function box(w, h, d, mat, x = 0, y = 0, z = 0, parent = scene) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
  parent.add(m); return m;
}
function cyl(rt, rb, h, mat, x = 0, y = 0, z = 0, parent = scene, seg = 10) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat);
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
  parent.add(m); return m;
}

/* ---------------- lights ---------------- */
const moon = new THREE.DirectionalLight(0x9db8e8, 2.2);
moon.position.set(-18, 26, -12); moon.castShadow = true;
moon.shadow.mapSize.set(2048, 2048);
moon.shadow.camera.left = -26; moon.shadow.camera.right = 26;
moon.shadow.camera.top = 26; moon.shadow.camera.bottom = -26;
moon.shadow.camera.far = 80; moon.shadow.bias = -0.0004; moon.shadow.radius = 4;
scene.add(moon);
scene.add(new THREE.HemisphereLight(0x3d5575, 0x11150e, 0.85));
const lightning = new THREE.DirectionalLight(0xcfe0ff, 0);
lightning.position.set(20, 30, -30); scene.add(lightning);

// moon disc + glow sprite
const moonDisc = new THREE.Mesh(new THREE.CircleGeometry(2.4, 32),
  new THREE.MeshBasicMaterial({ color: 0xe8eef7, fog: false }));
moonDisc.position.set(-42, 34, -70); moonDisc.lookAt(0, 4, 0); scene.add(moonDisc);

/* ---------------- ground, path, puddles ---------------- */
const ground = new THREE.Mesh(new THREE.CircleGeometry(60, 48), MAT.ground);
ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
for (let i = 0; i < 9; i++) { // stone path to porch
  const s = cyl(0.55 + rnd() * 0.25, 0.65, 0.09, MAT.stone, (rnd() - .5) * .5, 0.045, 9.5 - i * 1.05, scene, 7);
  s.rotation.y = rnd() * 3;
}
const puddles = [];
for (let i = 0; i < 14; i++) {
  const p = new THREE.Mesh(new THREE.CircleGeometry(0.5 + rnd() * 1.3, 24), MAT.puddle);
  p.rotation.x = -Math.PI / 2; p.position.set((rnd() - .5) * 34, 0.012, (rnd() - .5) * 30 + 2);
  p.scale.y = 0.55 + rnd() * 0.5; p.receiveShadow = true; scene.add(p); puddles.push(p);
}

/* ---------------- the house ---------------- */
const house = new THREE.Group(); house.position.set(0, 0, -6); scene.add(house);
box(11, 0.5, 8.4, MAT.stone, 0, 0.25, 0, house);                    // foundation
box(10.4, 3.4, 7.8, MAT.wall, 0, 2.2, 0, house);                    // ground floor
box(10.4, 3.0, 7.8, MAT.wall, 0, 5.4, 0, house);                    // upper floor
const roofL = box(6.4, 0.18, 8.6, MAT.roof, -2.62, 8.05, 0, house); roofL.rotation.z = 0.62;
const roofR = box(6.4, 0.18, 8.6, MAT.roof, 2.62, 8.05, 0, house); roofR.rotation.z = -0.62;
box(0.7, 2.2, 0.7, MAT.stone, 3.4, 8.6, -1.6, house);              // chimney
// porch
box(7.6, 0.24, 2.6, MAT.wood, 0, 0.62, 5.1, house);
const porchRoof = box(7.8, 0.14, 3.0, MAT.roof, 0, 3.55, 5.15, house); porchRoof.rotation.x = 0.16;
for (const x of [-3.55, -1.2, 1.2, 3.55]) cyl(0.09, 0.11, 2.85, MAT.woodDark, x, 2.05, 6.25, house, 8);
box(1.15, 2.5, 0.1, MAT.woodDark, 0, 1.95, 3.95, house);           // door
const knob = new THREE.Mesh(new THREE.SphereGeometry(0.055, 12, 10),
  new THREE.MeshStandardMaterial({ color: 0xb08d4f, roughness: 0.3, metalness: 0.9 }));
knob.position.set(0.42, 1.95, 4.03); house.add(knob);

// windows: frames + emissive panes (one TV-static, one warm, rest dark)
const tvPaneMat = new THREE.MeshStandardMaterial({ color: 0x0a0d10, emissive: 0xbfd4e6, emissiveIntensity: 0.6, roughness: 0.2 });
const warmPaneMat = new THREE.MeshStandardMaterial({ color: 0x140f08, emissive: 0xffa845, emissiveIntensity: 1.5, roughness: 0.2 });
const darkPaneMat = new THREE.MeshStandardMaterial({ color: 0x0b1016, roughness: 0.08, metalness: 0.4, envMapIntensity: 1.6 });
const curtains = [];
function window_(x, y, z, paneMat, curtain = false) {
  const g = new THREE.Group(); g.position.set(x, y, z); house.add(g);
  box(1.24, 1.64, 0.1, MAT.woodDark, 0, 0, 0, g);
  const pane = new THREE.Mesh(new THREE.PlaneGeometry(1.02, 1.42), paneMat);
  pane.position.z = 0.06; g.add(pane);
  box(0.05, 1.42, 0.04, MAT.woodDark, 0, 0, 0.08, g);
  box(1.02, 0.05, 0.04, MAT.woodDark, 0, 0, 0.08, g);
  if (curtain) {
    const geo = new THREE.PlaneGeometry(0.48, 1.4, 8, 1);
    const c = new THREE.Mesh(geo, MAT.curtain);
    c.position.set(-0.26, 0, 0.1); c.castShadow = true; g.add(c);
    curtains.push({ mesh: c, base: geo.attributes.position.array.slice(), phase: rnd() * 9 });
  }
  return g;
}
window_(-3.4, 2.35, 3.93, tvPaneMat, true);
window_(3.4, 2.35, 3.93, darkPaneMat, true);
window_(-3.4, 5.55, 3.93, warmPaneMat, true);
window_(0, 5.55, 3.93, darkPaneMat);
window_(3.4, 5.55, 3.93, darkPaneMat, true);
const tvLight = new THREE.PointLight(0xbfd4e6, 6, 9, 1.8); tvLight.position.set(-3.4, 2.4, 5.2); house.add(tvLight);
const warmLight = new THREE.PointLight(0xffa845, 7, 10, 1.8); warmLight.position.set(-3.4, 5.6, 5.0); house.add(warmLight);

// porch lamp: bulb + flickering point light + volumetric-ish cone
const lampBulb = new THREE.Mesh(new THREE.SphereGeometry(0.09, 14, 12),
  new THREE.MeshStandardMaterial({ color: 0x201608, emissive: 0xffc06a, emissiveIntensity: 4 }));
lampBulb.position.set(2.2, 3.15, 5.6); house.add(lampBulb);
cyl(0.02, 0.02, 0.45, MAT.iron, 2.2, 3.42, 5.6, house, 6);
const lamp = new THREE.PointLight(0xffb85c, 26, 17, 1.9);
lamp.position.copy(lampBulb.position); lamp.castShadow = true;
lamp.shadow.mapSize.set(1024, 1024); lamp.shadow.bias = -0.004;
house.add(lamp);
const coneMat = new THREE.MeshBasicMaterial({
  color: 0xffbe78, transparent: true, opacity: 0.10, blending: THREE.AdditiveBlending,
  depthWrite: false, side: THREE.DoubleSide, fog: false,
});
const lampCone = new THREE.Mesh(new THREE.ConeGeometry(2.5, 4.6, 32, 1, true), coneMat);
lampCone.position.set(2.2, 0.95, 5.6); house.add(lampCone);

// rocking chair on the porch (it rocks by itself, of course)
const chair = new THREE.Group(); chair.position.set(-2.5, 0.74, 5.3); chair.rotation.y = 0.5; house.add(chair);
const chairPivot = new THREE.Group(); chair.add(chairPivot);
box(0.62, 0.06, 0.55, MAT.woodDark, 0, 0.45, 0, chairPivot);
for (const [x, z] of [[-.27, .22], [.27, .22], [-.27, -.22], [.27, -.22]])
  cyl(0.03, 0.03, 0.45, MAT.woodDark, x, 0.22, z, chairPivot, 6);
const back = box(0.62, 0.85, 0.05, MAT.woodDark, 0, 0.92, -0.27, chairPivot); back.rotation.x = -0.14;
for (const x of [-0.3, 0.3]) {
  const runner = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.028, 8, 20, 1.5), MAT.woodDark);
  runner.position.set(x, 0.5, 0); runner.rotation.set(0, Math.PI / 2, Math.PI * 0.72);
  runner.castShadow = true; chairPivot.add(runner);
}

/* ---------------- graveyard, fence, dead trees ---------------- */
function gravestone(x, z, s = 1) {
  const g = new THREE.Group(); g.position.set(x, 0, z);
  g.rotation.y = (rnd() - .5) * 0.5; g.rotation.z = (rnd() - .5) * 0.09; scene.add(g);
  const mound = new THREE.Mesh(new THREE.SphereGeometry(0.75 * s, 14, 8), MAT.ground);
  mound.scale.set(1, 0.22, 1.7); mound.position.y = 0.02; mound.receiveShadow = true; g.add(mound);
  box(0.62 * s, 0.95 * s, 0.12, MAT.stone, 0, 0.48 * s, -0.85 * s, g);
  const cap = cyl(0.31 * s, 0.31 * s, 0.12, MAT.stone, 0, 0.95 * s, -0.85 * s, g, 16);
  cap.rotation.x = Math.PI / 2;
  if (rnd() > 0.45) { // dead flowers
    const f = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6),
      new THREE.MeshStandardMaterial({ color: 0x6e4a52, roughness: 1 }));
    f.scale.y = 0.6; f.position.set(0.2, 0.14, -0.45 * s); g.add(f);
  }
}
for (let i = 0; i < 16; i++)
  gravestone(-13 + (i % 4) * 2.6 + rnd(), -2 + Math.floor(i / 4) * 3.1 + rnd(), 0.85 + rnd() * 0.4);
gravestone(9.5, 6.5, 1.25); gravestone(12, 3.5, 1);

function fenceRun(x0, z0, x1, z1) {
  const len = Math.hypot(x1 - x0, z1 - z0), n = Math.floor(len / 0.42);
  const geo = new THREE.BoxGeometry(0.09, 1.05, 0.03);
  const inst = new THREE.InstancedMesh(geo, MAT.iron, n);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  const ang = Math.atan2(x1 - x0, z1 - z0);
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    e.set(0, ang, (rnd() - .5) * 0.05); q.setFromEuler(e);
    m4.compose(new THREE.Vector3(x0 + (x1 - x0) * t, 0.52, z0 + (z1 - z0) * t), q, new THREE.Vector3(1, 0.92 + rnd() * 0.16, 1));
    inst.setMatrixAt(i, m4);
  }
  inst.castShadow = true; scene.add(inst);
  const rail = box(0.05, 0.05, len, MAT.iron, (x0 + x1) / 2, 0.88, (z0 + z1) / 2);
  rail.rotation.y = ang;
}
fenceRun(-15, 10.5, -1.4, 10.5); fenceRun(1.4, 10.5, 15, 10.5);   // front, gate gap
fenceRun(-15, 10.5, -15, -11); fenceRun(15, 10.5, 15, -11);
for (const x of [-1.4, 1.4]) { cyl(0.14, 0.17, 1.7, MAT.stone, x, 0.85, 10.5, scene, 8); }
const gateLampMat = new THREE.MeshStandardMaterial({ color: 0x140f08, emissive: 0xffa845, emissiveIntensity: 2.6 });
for (const x of [-1.4, 1.4]) {
  const b = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 10), gateLampMat);
  b.position.set(x, 1.85, 10.5); scene.add(b);
}
const gateLight = new THREE.PointLight(0xffa845, 12, 13, 1.9); gateLight.position.set(0, 1.9, 10.5); scene.add(gateLight);

const trees = [];
function deadTree(x, z, s = 1) {
  const g = new THREE.Group(); g.position.set(x, 0, z); scene.add(g);
  const trunk = cyl(0.14 * s, 0.34 * s, 3.6 * s, MAT.bark, 0, 1.8 * s, 0, g, 8);
  trunk.rotation.z = (rnd() - .5) * 0.14;
  const branches = new THREE.Group(); branches.position.y = 3.2 * s; g.add(branches);
  for (let i = 0; i < 7; i++) {
    const b = cyl(0.02, 0.07 * s, (1.6 + rnd() * 1.6) * s, MAT.bark, 0, 0, 0, branches, 6);
    b.position.y = 0.7 * s;
    b.rotation.set((rnd() - .5) * 1.7, rnd() * Math.PI * 2, 0.7 + rnd() * 0.8);
    b.translateY(0.7 * s);
  }
  trees.push({ branches, phase: rnd() * 9 });
}
deadTree(-9, 4, 1.25); deadTree(10.5, -3, 1.1); deadTree(-16, -8, 1.5);
deadTree(17, 7, 1.3); deadTree(7, -13, 1.6); deadTree(-6, -15, 1.4);

// background silhouettes: far houses + tree line swallowed by fog
for (let i = 0; i < 10; i++) {
  const a = i / 10 * Math.PI * 2 + 0.4, r = 38 + rnd() * 14;
  const h = box(7 + rnd() * 5, 5 + rnd() * 4, 7, new THREE.MeshStandardMaterial({ color: 0x11151c, roughness: 1 }),
    Math.cos(a) * r, 2.6, Math.sin(a) * r - 6);
  h.rotation.y = rnd() * 3; h.castShadow = false;
}

/* ---------------- rain + dust/fireflies ---------------- */
const RAIN_MAX = 9000;
const rainGeo = new THREE.BufferGeometry();
{
  const pos = new Float32Array(RAIN_MAX * 3);
  for (let i = 0; i < RAIN_MAX; i++) {
    pos[i * 3] = (rnd() - .5) * 70; pos[i * 3 + 1] = rnd() * 26; pos[i * 3 + 2] = (rnd() - .5) * 70;
  }
  rainGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
}
const rain = new THREE.Points(rainGeo, new THREE.PointsMaterial({
  color: 0xaec6dd, size: 0.035, transparent: true, opacity: 0.38, depthWrite: false,
}));
scene.add(rain);

const MOTES = 260;
const moteGeo = new THREE.BufferGeometry();
{
  const pos = new Float32Array(MOTES * 3);
  for (let i = 0; i < MOTES; i++) {
    pos[i * 3] = (rnd() - .5) * 36; pos[i * 3 + 1] = 0.3 + rnd() * 4.5; pos[i * 3 + 2] = (rnd() - .5) * 32;
  }
  moteGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
}
const motes = new THREE.Points(moteGeo, new THREE.PointsMaterial({
  color: 0xd8e6c8, size: 0.07, transparent: true, opacity: 0.7,
  blending: THREE.AdditiveBlending, depthWrite: false,
}));
scene.add(motes);

/* ---------------- postprocessing ---------------- */
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.55, 0.75, 0.82);
composer.addPass(bloom);
const gradePass = new ShaderPass({
  uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uGrain: { value: 0.05 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float uTime; uniform float uGrain; varying vec2 vUv;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
    void main(){
      vec2 d = vUv - 0.5; float r2 = dot(d, d);
      vec3 col;
      col.r = texture2D(tDiffuse, vUv + d * r2 * 0.014).r;   // chromatic aberration
      col.g = texture2D(tDiffuse, vUv).g;
      col.b = texture2D(tDiffuse, vUv - d * r2 * 0.014).b;
      col *= 1.0 - r2 * 0.85;                                 // vignette
      col += (hash(gl_FragCoord.xy + mod(uTime, 10.0) * 137.0) - 0.5) * uGrain; // film grain
      gl_FragColor = vec4(col, 1.0);
    }`,
});
composer.addPass(gradePass);
composer.addPass(new OutputPass());

/* ---------------- quality presets + auto scaler ---------------- */
const PRESETS = {
  low:   { pr: 1.0, shadow: 512,  bloom: false, rain: 1800, grain: 0.02 },
  med:   { pr: 1.5, shadow: 1024, bloom: true,  rain: 4000, grain: 0.024 },
  high:  { pr: 2.0, shadow: 2048, bloom: true,  rain: 6500, grain: 0.028 },
  ultra: { pr: 3.0, shadow: 4096, bloom: true,  rain: 9000, grain: 0.0285 },
};
const ORDER = ['low', 'med', 'high', 'ultra'];
let quality = 'high', autoMode = false, autoTier = 2;
function applyQuality(name) {
  quality = name;
  const p = PRESETS[name];
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, p.pr));
  composer.setPixelRatio(Math.min(devicePixelRatio || 1, p.pr));
  bloom.enabled = p.bloom;
  rainGeo.setDrawRange(0, p.rain);
  gradePass.uniforms.uGrain.value = p.grain;
  if (moon.shadow.mapSize.x !== p.shadow) {
    moon.shadow.mapSize.set(p.shadow, p.shadow);
    if (moon.shadow.map) { moon.shadow.map.dispose(); moon.shadow.map = null; }
  }
  resize();
  document.querySelectorAll('#quality button').forEach(b =>
    b.classList.toggle('active', autoMode ? b.dataset.q === 'auto' : b.dataset.q === name));
}
document.querySelectorAll('#quality button').forEach(b => b.addEventListener('click', () => {
  if (b.dataset.q === 'auto') { autoMode = true; applyQuality(ORDER[autoTier]); }
  else { autoMode = false; applyQuality(b.dataset.q); }
}));

/* ---------------- camera: tour + shots + touch orbit ---------------- */
const SHOTS = {
  wide:  { pos: new THREE.Vector3(15, 4.5, 19), look: new THREE.Vector3(0, 3.4, -4) },
  porch: { pos: new THREE.Vector3(4.6, 2.0, 6.5), look: new THREE.Vector3(-1.6, 2.0, -0.6) },
  grave: { pos: new THREE.Vector3(-6.5, 1.5, 8.5), look: new THREE.Vector3(-10.5, 1.1, -1) },
  low:   { pos: new THREE.Vector3(0.6, 0.55, 13.5), look: new THREE.Vector3(0, 4.6, -6) },
};
const tourCurve = new THREE.CatmullRomCurve3([
  new THREE.Vector3(17, 5.5, 21), new THREE.Vector3(9, 2.6, 14),
  new THREE.Vector3(-3, 2.2, 13), new THREE.Vector3(-13, 3.2, 6),
  new THREE.Vector3(-13, 5, -10), new THREE.Vector3(4, 4.2, -17),
  new THREE.Vector3(15, 3, -4), new THREE.Vector3(13, 6.5, 13),
], true, 'catmullrom', 0.6);
let shot = 'tour', shotBlend = 1;
const camPos = camera.position.clone(), camLook = new THREE.Vector3(0, 3, -4);
let orbit = { theta: 0.65, phi: 1.12, radius: 24, target: new THREE.Vector3(0, 3, -3) };
let userOrbitUntil = 0;
document.querySelectorAll('#shots button').forEach(b => b.addEventListener('click', () => {
  shot = b.dataset.shot; shotBlend = 0;
  document.querySelectorAll('#shots button').forEach(x => x.classList.toggle('active', x === b));
}));
const pointers = new Map(); let pinchDist = 0;
renderer.domElement.style.touchAction = 'none';
renderer.domElement.addEventListener('pointerdown', e => {
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  renderer.domElement.setPointerCapture(e.pointerId);
});
renderer.domElement.addEventListener('pointermove', e => {
  const prev = pointers.get(e.pointerId); if (!prev) return;
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pointers.size === 1) {
    orbit.theta -= (e.clientX - prev.x) * 0.005;
    orbit.phi = THREE.MathUtils.clamp(orbit.phi - (e.clientY - prev.y) * 0.005, 0.25, 1.52);
    userOrbitUntil = performance.now() + 4000;
  } else if (pointers.size === 2) {
    const [a, b] = [...pointers.values()];
    const d = Math.hypot(a.x - b.x, a.y - b.y);
    if (pinchDist) orbit.radius = THREE.MathUtils.clamp(orbit.radius * pinchDist / d, 5, 42);
    pinchDist = d; userOrbitUntil = performance.now() + 4000;
  }
});
const endPointer = e => { pointers.delete(e.pointerId); pinchDist = 0; };
renderer.domElement.addEventListener('pointerup', endPointer);
renderer.domElement.addEventListener('pointercancel', endPointer);
addEventListener('wheel', e => {
  orbit.radius = THREE.MathUtils.clamp(orbit.radius * (1 + Math.sign(e.deltaY) * 0.08), 5, 42);
  userOrbitUntil = performance.now() + 4000;
}, { passive: true });

/* ---------------- resize / HUD ---------------- */
function resize() {
  const w = innerWidth, h = innerHeight;
  camera.aspect = w / h; camera.updateProjectionMatrix();
  renderer.setSize(w, h); composer.setSize(w, h);
}
addEventListener('resize', resize);
const statline = document.getElementById('statline');
const graph = document.getElementById('graph').getContext('2d');
const frameTimes = [];

/* ---------------- animation ---------------- */
const clock = new THREE.Clock();
let fpsAcc = 0, fpsN = 0, fpsShown = 0, statTimer = 0, autoTimer = 0;
let nextBolt = 6 + rnd() * 10, boltT = -1;
applyQuality('high');

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  const t = clock.elapsedTime;
  gradePass.uniforms.uTime.value = t;

  // rain falls + wind slant; wrap in a cylinder around origin
  const rp = rainGeo.attributes.position;
  const fall = dt * 17;
  for (let i = 0; i < RAIN_MAX; i++) {
    let y = rp.getY(i) - fall * (0.8 + (i % 7) * 0.06);
    if (y < 0) y += 26;
    rp.setY(i, y);
    rp.setX(i, rp.getX(i) + dt * 1.6 * Math.sin(t * 0.4 + i));
  }
  rp.needsUpdate = true;
  motes.rotation.y = t * 0.016;
  motes.position.y = Math.sin(t * 0.5) * 0.18;

  // lamp flicker: mostly steady, occasional dropouts
  const flick = Math.random() < 0.035 ? 0.25 + Math.random() * 0.4
    : 0.92 + Math.sin(t * 47) * 0.03 + Math.sin(t * 13.7) * 0.05;
  lamp.intensity = 26 * flick;
  lampBulb.material.emissiveIntensity = 4 * flick;
  coneMat.opacity = 0.10 * flick;
  gateLight.intensity = 12 * (0.94 + Math.sin(t * 31) * 0.06);

  // TV static glow stutters; warm window breathes
  tvPaneMat.emissiveIntensity = 0.35 + Math.random() * 0.75;
  tvLight.intensity = 3 + Math.random() * 5;
  warmPaneMat.emissiveIntensity = 1.4 + Math.sin(t * 2.3) * 0.18;

  // rocking chair, curtains, trees
  chairPivot.rotation.x = Math.sin(t * 1.55) * 0.085;
  for (const c of curtains) {
    const p = c.mesh.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = c.base[i * 3], y = c.base[i * 3 + 1];
      const hang = (0.7 - y) / 1.4;
      p.setZ(i, Math.sin(t * 2.1 + c.phase + x * 6) * 0.07 * hang);
    }
    p.needsUpdate = true;
  }
  for (const tr of trees) tr.branches.rotation.z = Math.sin(t * 0.9 + tr.phase) * 0.02;
  scene.fog.density = 0.028 + Math.sin(t * 0.11) * 0.005; // fog breathing

  // lightning: double-strike flash
  if (t > nextBolt) { boltT = 0; nextBolt = t + 7 + rnd() * 14; }
  if (boltT >= 0) {
    boltT += dt;
    const k = boltT;
    lightning.intensity = (k < 0.07 || (k > 0.16 && k < 0.3)) ? 3.2 : 0;
    if (k > 0.45) { boltT = -1; lightning.intensity = 0; }
  }

  // camera
  shotBlend = Math.min(1, shotBlend + dt * 0.45);
  const ease = shotBlend * shotBlend * (3 - 2 * shotBlend);
  const desiredPos = new THREE.Vector3(), desiredLook = new THREE.Vector3();
  if (performance.now() < userOrbitUntil) {
    desiredPos.set(
      orbit.target.x + orbit.radius * Math.sin(orbit.phi) * Math.sin(orbit.theta),
      orbit.target.y + orbit.radius * Math.cos(orbit.phi),
      orbit.target.z + orbit.radius * Math.sin(orbit.phi) * Math.cos(orbit.theta));
    desiredLook.copy(orbit.target);
    camPos.lerp(desiredPos, 1 - Math.pow(0.001, dt));
    camLook.lerp(desiredLook, 1 - Math.pow(0.001, dt));
  } else if (shot === 'tour') {
    const u = (t * 0.011) % 1;
    tourCurve.getPointAt(u, desiredPos);
    desiredPos.y += Math.sin(t * 0.6) * 0.25;
    desiredLook.set(Math.sin(t * 0.07) * 3, 3.1, -4);
    camPos.lerp(desiredPos, Math.min(1, ease + dt * 0.8));
    camLook.lerp(desiredLook, Math.min(1, ease + dt * 0.8));
  } else {
    const s = SHOTS[shot];
    desiredPos.copy(s.pos); desiredPos.x += Math.sin(t * 0.23) * 0.35; desiredPos.y += Math.sin(t * 0.31) * 0.12;
    camPos.lerp(desiredPos, Math.min(1, ease * 0.06 + dt * 2.6));
    camLook.lerp(s.look, Math.min(1, ease * 0.06 + dt * 2.6));
  }
  camera.position.copy(camPos);
  camera.lookAt(camLook);

  renderer.info.reset();
  composer.render();

  // HUD + auto quality
  fpsAcc += dt; fpsN++; frameTimes.push(dt * 1000);
  if (frameTimes.length > 90) frameTimes.shift();
  statTimer += dt; autoTimer += dt;
  if (statTimer > 0.5) {
    fpsShown = Math.round(fpsN / fpsAcc); fpsAcc = 0; fpsN = 0; statTimer = 0;
    const info = renderer.info.render;
    statline.textContent = `${fpsShown} fps · ${quality.toUpperCase()}${autoMode ? ' (auto)' : ''} · ${info.calls} calls · ${(info.triangles / 1000).toFixed(1)}k tris`;
    graph.clearRect(0, 0, 120, 34);
    graph.strokeStyle = 'rgba(255,255,255,.25)'; graph.beginPath();
    graph.moveTo(0, 34 - 16.7 * 0.9); graph.lineTo(120, 34 - 16.7 * 0.9); graph.stroke();
    graph.strokeStyle = '#a5d6a7'; graph.beginPath();
    frameTimes.forEach((ms, i) => {
      const x = i / 89 * 120, y = 34 - Math.min(ms, 36) * 0.9;
      i ? graph.lineTo(x, y) : graph.moveTo(x, y);
    });
    graph.stroke();
  }
  if (autoMode && autoTimer > 2.5) {
    autoTimer = 0;
    if (fpsShown && fpsShown < 42 && autoTier > 0) applyQuality(ORDER[--autoTier]);
    else if (fpsShown > 57 && autoTier < 3) applyQuality(ORDER[++autoTier]);
  }
}
animate();

// headless verification hooks
window.__showcase = {
  state: () => ({
    fps: fpsShown, quality, autoMode,
    calls: renderer.info.render.calls, triangles: renderer.info.render.triangles,
    shot, camera: camera.position.toArray().map(v => +v.toFixed(2)),
  }),
  setShot: name => document.querySelector(`#shots button[data-shot="${name}"]`)?.click(),
  setQuality: name => document.querySelector(`#quality button[data-q="${name}"]`)?.click(),
};
