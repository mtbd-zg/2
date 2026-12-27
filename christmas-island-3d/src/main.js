import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createWalk, spawn } from './walk.js';
import { createHoliday } from './holiday.js';
import { createCharacter } from './character.js';

const obstacles = [];

const container = document.querySelector('#scene');
const loading = document.querySelector('#loading');
const scene = new THREE.Scene();
scene.background = new THREE.Color('#111d35');
scene.fog = new THREE.FogExp2('#111d35', 0.012);

const isPhoneLayout = () => innerWidth < 700;
const camera = new THREE.PerspectiveCamera(isPhoneLayout() ? 52 : 38, innerWidth / innerHeight, 0.1, 180);
camera.position.set(0, isPhoneLayout() ? 12.4 : 10.2, isPhoneLayout() ? 27 : 20.4);
const renderer = new THREE.WebGLRenderer({ antialias: !isPhoneLayout(), alpha: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, isPhoneLayout() ? 1.5 : 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
container.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 1.35, 0);
controls.enableDamping = true;
controls.dampingFactor = 0.045;
controls.minDistance = isPhoneLayout() ? 16 : 11;
controls.maxDistance = isPhoneLayout() ? 40 : 32;
controls.rotateSpeed = 0.72;
controls.zoomSpeed = 0.85;
controls.minPolarAngle = 0.28;
controls.maxPolarAngle = Math.PI * 0.49;
controls.autoRotate = true;
controls.autoRotateSpeed = 0.35;

scene.add(new THREE.HemisphereLight(0xc5dcff, 0x263047, 1.7));
const moonLight = new THREE.DirectionalLight(0xc9ddff, 3.2);
moonLight.position.set(-7, 13, 8);
moonLight.castShadow = true;
moonLight.shadow.mapSize.set(2048, 2048);
moonLight.shadow.camera.left = -13;
moonLight.shadow.camera.right = 13;
moonLight.shadow.camera.top = 13;
moonLight.shadow.camera.bottom = -13;
moonLight.shadow.bias = -0.00025;
scene.add(moonLight);
const warmFill = new THREE.PointLight(0xffbd72, 38, 22, 2);
warmFill.position.set(2, 5, 3);
scene.add(warmFill);

const mat = (color, roughness = 0.9, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...extra });
const snowMat = mat('#e8f1f4', 0.84);
const rockMat = mat('#34404c', 0.95);
const darkGreen = mat('#173d3c', 0.92);
const pineGreen = mat('#20524e', 0.9);
const woodMat = mat('#68463a', 0.9);
const roofMat = mat('#9b3e3d', 0.8);
const roofSnow = mat('#dce9e9', 0.88);

// A radial, hand-shaped island with a snowy highland.
const islandRadius = 7.35;
function edgeRadius(a) { return islandRadius * (1 + 0.045 * Math.sin(3 * a + 0.4) + 0.027 * Math.sin(5 * a - 0.8)); }
function surfaceHeight(x, z) {
  const a = Math.atan2(z, x);
  const r = Math.hypot(x, z) / edgeRadius(a);
  const mountain = Math.hypot(x + 1.05, z + 0.5);
  return -0.28 + 1.05 * Math.pow(Math.max(0, 1 - r), 1.28) + 2.35 * Math.exp(-(mountain * mountain) / 10.5) * (1 - 0.22 * r);
}
const rings = 44, sides = 112;
const positions = [], colors = [], indices = [];
const rockColor = new THREE.Color('#46535d');
const frostColor = new THREE.Color('#b9cbd0');
const snowColor = new THREE.Color('#edf4f3');
for (let ring = 0; ring <= rings; ring++) {
  const t = ring / rings;
  for (let j = 0; j < sides; j++) {
    const a = j / sides * Math.PI * 2;
    const r = t * edgeRadius(a);
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    const y = surfaceHeight(x, z);
    positions.push(x, y, z);
    const color = new THREE.Color();
    if (y < 0.18) color.copy(rockColor).lerp(frostColor, THREE.MathUtils.smoothstep(y, -0.28, 0.18));
    else color.copy(frostColor).lerp(snowColor, THREE.MathUtils.smoothstep(y, 0.18, 1.0));
    const variation = 0.97 + 0.03 * Math.sin(x * 3.7 + z * 1.2) * Math.cos(z * 4.4);
    colors.push(color.r * variation, color.g * variation, color.b * variation);
  }
}
for (let ring = 0; ring < rings; ring++) {
  for (let j = 0; j < sides; j++) {
    const a = ring * sides + j;
    const b = ring * sides + (j + 1) % sides;
    const c = (ring + 1) * sides + j;
    const d = (ring + 1) * sides + (j + 1) % sides;
    indices.push(a, b, c, b, d, c);
  }
}
const islandGeometry = new THREE.BufferGeometry();
islandGeometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
islandGeometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
islandGeometry.setIndex(indices);
islandGeometry.computeVertexNormals();
const island = new THREE.Mesh(islandGeometry, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.96 }));
island.receiveShadow = true;
island.castShadow = true;
scene.add(island);

// Rocky skirt below the snowy land edge.
const skirt = new THREE.Mesh(new THREE.CylinderGeometry(7.2, 6.95, 1.15, 112, 1), rockMat);
skirt.position.y = -0.88;
skirt.castShadow = true;
skirt.receiveShadow = true;
scene.add(skirt);
for (let i = 0; i < 27; i++) {
  const a = i / 27 * Math.PI * 2;
  const r = edgeRadius(a) * 0.97;
  const pebble = new THREE.Mesh(new THREE.DodecahedronGeometry(0.25 + (i % 3) * 0.08, 0), i % 2 ? rockMat : snowMat);
  pebble.position.set(Math.cos(a) * r, -0.21, Math.sin(a) * r);
  pebble.scale.set(1.25, 0.68, 0.95);
  pebble.rotation.y = a;
  pebble.castShadow = true;
  scene.add(pebble);
}

// Endless, gently rippling midnight water.
const waterSegments = isPhoneLayout() ? 64 : 120;
const waterGeometry = new THREE.PlaneGeometry(150, 150, waterSegments, waterSegments);
waterGeometry.rotateX(-Math.PI / 2);
const waterPositions = waterGeometry.attributes.position;
const waterBase = new Float32Array(waterPositions.array);
const water = new THREE.Mesh(waterGeometry, new THREE.MeshStandardMaterial({ color: '#102b46', metalness: 0.26, roughness: 0.29, transparent: false }));
water.position.y = -1.13;
water.receiveShadow = true;
scene.add(water);

// Moon halo and crescent-like moon disc.
const moonHalo = new THREE.Mesh(new THREE.SphereGeometry(1.65, 32, 32), new THREE.MeshBasicMaterial({ color: '#d5e8f2', transparent: true, opacity: 0.065 }));
moonHalo.position.set(-8.2, 12.7, -15);
scene.add(moonHalo);
const moon = new THREE.Mesh(new THREE.SphereGeometry(0.72, 40, 40), new THREE.MeshStandardMaterial({ color: '#fff0cf', emissive: '#ffe3a5', emissiveIntensity: 1.15, roughness: 1 }));
moon.position.copy(moonHalo.position);
moon.position.x += 0.1;
scene.add(moon);

// Star dust scattered around the sky.
const starCount = 720;
const starPositions = new Float32Array(starCount * 3);
for (let i = 0; i < starCount; i++) {
  const a = Math.random() * Math.PI * 2;
  const y = 6 + Math.random() * 22;
  const r = 18 + Math.random() * 38;
  starPositions[i * 3] = Math.cos(a) * r;
  starPositions[i * 3 + 1] = y;
  starPositions[i * 3 + 2] = Math.sin(a) * r - 10;
}
const starGeometry = new THREE.BufferGeometry();
starGeometry.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
const stars = new THREE.Points(starGeometry, new THREE.PointsMaterial({ color: '#d9e8f5', size: 0.075, transparent: true, opacity: 0.78, sizeAttenuation: true }));
scene.add(stars);

// Soft ribbons of northern light.
for (let band = 0; band < 3; band++) {
  const points = [];
  for (let i = 0; i <= 48; i++) {
    const x = -18 + i * 0.75;
    const y = 9.2 + band * 0.56 + Math.sin(i * 0.21 + band) * 0.56 + Math.sin(i * 0.07) * 0.6;
    points.push(new THREE.Vector3(x, y, -25 - band * 1.2));
  }
  const curve = new THREE.CatmullRomCurve3(points);
  const aurora = new THREE.Mesh(new THREE.TubeGeometry(curve, 100, 0.075 + band * 0.018, 7, false), new THREE.MeshBasicMaterial({ color: band === 1 ? '#8ee1cf' : '#91b9d8', transparent: true, opacity: 0.18 - band * 0.025 }));
  scene.add(aurora);
}

function addTree(x, z, scale = 1) {
  const y = surfaceHeight(x, z);
  if (y < -0.05) return;
  obstacles.push({ x, z, radius: 0.29 * scale, top: y + 2.12 * scale });
  const tree = new THREE.Group();
  tree.position.set(x, y, z);
  tree.scale.setScalar(scale);
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.11, 0.52, 7), woodMat);
  trunk.position.y = 0.25;
  trunk.castShadow = true;
  tree.add(trunk);
  const tiers = [
    { r: 0.49, h: 0.95, y: 0.74, color: darkGreen },
    { r: 0.39, h: 0.88, y: 1.25, color: pineGreen },
    { r: 0.28, h: 0.8, y: 1.72, color: darkGreen },
  ];
  for (const tier of tiers) {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(tier.r, tier.h, 8, 1), tier.color);
    cone.position.y = tier.y;
    cone.rotation.y = 0.2;
    cone.castShadow = true;
    tree.add(cone);
    const snowCap = new THREE.Mesh(new THREE.ConeGeometry(tier.r * 0.86, tier.h * 0.75, 8, 1), snowMat);
    snowCap.position.y = tier.y + tier.h * 0.14;
    snowCap.castShadow = true;
    tree.add(snowCap);
  }
  scene.add(tree);
}

function addCabin(x, z, scale = 1, rotation = 0) {
  const y = surfaceHeight(x, z) + 0.03;
  obstacles.push({ x, z, radius: 0.92 * scale, top: y + 1.36 * scale });
  const cabin = new THREE.Group();
  cabin.position.set(x, y, z);
  cabin.rotation.y = rotation;
  cabin.scale.setScalar(scale);
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.82, 1.02), woodMat);
  body.position.y = 0.42;
  body.castShadow = true;
  body.receiveShadow = true;
  cabin.add(body);
  const foundation = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.12, 1.16), rockMat);
  foundation.position.y = 0.07;
  cabin.add(foundation);
  const roofLength = 0.91;
  const roofAngle = Math.atan2(0.56, 0.66);
  for (const side of [-1, 1]) {
    const roof = new THREE.Mesh(new THREE.BoxGeometry(roofLength, 0.12, 1.18), roofMat);
    roof.position.set(side * 0.32, 0.98, 0);
    roof.rotation.z = -side * roofAngle;
    roof.castShadow = true;
    cabin.add(roof);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(roofLength * 0.95, 0.075, 1.19), roofSnow);
    cap.position.set(side * 0.32, 1.06, 0);
    cap.rotation.z = -side * roofAngle;
    cabin.add(cap);
  }
  const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.48, 0.2), mat('#6d5550'));
  chimney.position.set(0.37, 1.17, -0.22);
  cabin.add(chimney);
  const windowMaterial = new THREE.MeshStandardMaterial({ color: '#ffd78e', emissive: '#ffad52', emissiveIntensity: 2.8, roughness: 0.4 });
  for (const wx of [-0.38, 0.38]) {
    const window = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.25, 0.045), windowMaterial);
    window.position.set(wx, 0.51, 0.53);
    cabin.add(window);
    const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.26, 0.055), woodMat);
    mullion.position.set(wx, 0.51, 0.56);
    cabin.add(mullion);
  }
  const door = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.44, 0.06), mat('#3a312d'));
  door.position.set(0.03, 0.27, 0.54);
  cabin.add(door);
  const wreath = new THREE.Mesh(new THREE.TorusGeometry(0.105, 0.028, 7, 16), mat('#426d57'));
  wreath.position.set(0.03, 0.34, 0.59);
  cabin.add(wreath);
  const light = new THREE.PointLight(0xffa852, 4.4, 4.7, 2);
  light.position.set(x, y + 0.85, z + 0.8);
  scene.add(light);
  scene.add(cabin);
}

// Little village tucked into the lower slope.
const cabins = [
  { x: 2.15, z: 2.7, scale: 0.88, rotation: -0.28 },
  { x: 3.55, z: 1.78, scale: 0.72, rotation: 0.45 },
  { x: 1.0, z: 4.0, scale: 0.68, rotation: -0.8 },
];
for (const cabin of cabins) addCabin(cabin.x, cabin.z, cabin.scale, cabin.rotation);

// Lighthouse at the edge: the warm beacon is a tiny promise to sailors.
const lighthouse = new THREE.Group();
const lighthouseX = -4.25, lighthouseZ = 2.1;
obstacles.push({ x: lighthouseX, z: lighthouseZ, radius: 0.53, top: surfaceHeight(lighthouseX, lighthouseZ) + 3.93 });
lighthouse.position.set(lighthouseX, surfaceHeight(lighthouseX, lighthouseZ) + 0.03, lighthouseZ);
lighthouse.rotation.y = -0.35;
const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.5, 2.65, 12), mat('#e5e8e5'));
tower.position.y = 1.32;
tower.castShadow = true;
lighthouse.add(tower);
for (const y of [0.5, 2.0]) {
  const stripe = new THREE.Mesh(new THREE.CylinderGeometry(0.42 - y * 0.04, 0.45 - y * 0.04, 0.25, 12), roofMat);
  stripe.position.y = y;
  lighthouse.add(stripe);
}
const lanternFrame = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.38, 0.72, 8), new THREE.MeshStandardMaterial({ color: '#8a98a1', emissive: '#2b323b', roughness: 0.3, metalness: 0.35 }));
lanternFrame.position.y = 2.93;
lighthouse.add(lanternFrame);
const lanternGlass = new THREE.Mesh(new THREE.SphereGeometry(0.3, 18, 12), new THREE.MeshBasicMaterial({ color: '#ffe6a7', transparent: true, opacity: 0.9 }));
lanternGlass.position.y = 2.95;
lighthouse.add(lanternGlass);
const lighthouseRoof = new THREE.Mesh(new THREE.ConeGeometry(0.57, 0.58, 8), roofMat);
lighthouseRoof.position.y = 3.58;
lighthouse.add(lighthouseRoof);
const beacon = new THREE.PointLight(0xffcf7f, 13, 12, 1.5);
beacon.position.y = 3.0;
lighthouse.add(beacon);
scene.add(lighthouse);

// A pale path from the village toward the snowline.
const pathPoints = [
  [2.0, 3.15], [1.25, 2.7], [0.8, 1.8], [0.35, 1.05], [-0.15, 0.2], [-0.65, -0.75], [-1.2, -1.35]
].map(([x, z]) => new THREE.Vector3(x, surfaceHeight(x, z) + 0.035, z));
const pathCurve = new THREE.CatmullRomCurve3(pathPoints);
const path = new THREE.Mesh(new THREE.TubeGeometry(pathCurve, 80, 0.075, 6, false), mat('#c5bda9', 1));
scene.add(path);

// The island's Christmas centerpiece: a giant tree, snowman, reindeer-drawn sleigh,
// presents, lanterns, candy canes and garlands of warm fairy lights.
const holiday = createHoliday({
  scene,
  surfaceHeight,
  obstacles,
  pathCurve,
  cabins,
  lighthouse: { x: lighthouseX, z: lighthouseZ, top: 3.88 },
  materials: { snowMat, woodMat, rockMat },
});

// The holiday props collide as low cylinders; give the follow camera a rough height for them.
for (const obstacle of obstacles) {
  if (obstacle.top === undefined) {
    obstacle.top = surfaceHeight(obstacle.x, obstacle.z) + (obstacle.radius > 1.5 ? 5.45 : 2.2);
  }
}

// A sparse grove, seeded so the island is laid out consistently on every visit.
let seed = 20261224;
function random() { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }
const pathSamples = pathCurve.getPoints(40);
let placed = 0, tries = 0;
while (placed < 40 && tries < 1600) {
  tries++;
  const x = (random() * 2 - 1) * 6.45;
  const z = (random() * 2 - 1) * 6.45;
  const radial = Math.hypot(x, z) / edgeRadius(Math.atan2(z, x));
  const blocked = [[2.15, 2.7], [3.55, 1.78], [1, 4], [lighthouseX, lighthouseZ]].some(([hx, hz]) => Math.hypot(x - hx, z - hz) < 1.35)
    || holiday.reserved.some(([hx, hz, hr]) => Math.hypot(x - hx, z - hz) < hr)
    || pathSamples.some(point => Math.hypot(x - point.x, z - point.z) < 0.72);
  if (radial > 0.88 || blocked || Math.hypot(x - spawn.x, z - spawn.z) < 1.15 || surfaceHeight(x, z) < 0.12) continue;
  addTree(x, z, 0.72 + random() * 0.48);
  placed++;
}

// Falling snow, with a slight crosswind and natural drift.
const snowCount = isPhoneLayout() ? 950 : 1750;
const snowData = new Float32Array(snowCount * 3);
const snowVelocity = new Float32Array(snowCount);
for (let i = 0; i < snowCount; i++) {
  snowData[i * 3] = (Math.random() - 0.5) * 34;
  snowData[i * 3 + 1] = Math.random() * 23 - 1;
  snowData[i * 3 + 2] = (Math.random() - 0.5) * 31;
  snowVelocity[i] = 0.65 + Math.random() * 1.3;
}
const snowGeometry = new THREE.BufferGeometry();
snowGeometry.setAttribute('position', new THREE.BufferAttribute(snowData, 3));
const snowMaterial = new THREE.PointsMaterial({ color: '#e7f4ff', size: 0.085, transparent: true, opacity: 0.82, depthWrite: false, sizeAttenuation: true });
const snowfall = new THREE.Points(snowGeometry, snowMaterial);
scene.add(snowfall);

// Small floating glints above the warm windows.
const glints = [];
for (const [x, z] of [[2.15, 2.7], [3.55, 1.78], [1, 4]]) {
  for (let i = 0; i < 3; i++) {
    const mote = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 8), new THREE.MeshBasicMaterial({ color: '#ffe0a0', transparent: true, opacity: 0.75 }));
    mote.position.set(x + (random() - 0.5) * 1.5, surfaceHeight(x, z) + 1.2 + random() * 1.8, z + (random() - 0.5) * 1.5);
    glints.push({ mesh: mote, phase: random() * Math.PI * 2, y: mote.position.y });
    scene.add(mote);
  }
}

const gestureHint = document.querySelector('#gesture-hint');
if (gestureHint && matchMedia('(pointer: coarse)').matches) gestureHint.textContent = '单指拖动 · 双指缩放';

const storyPanel = document.querySelector('.story-panel');
const storyToggle = document.querySelector('#story-toggle');
const storyAction = document.querySelector('#story-toggle-action');
const storyContent = document.querySelector('#story-content');
let storyOpen = innerWidth >= 700;
function setStoryOpen(open) {
  storyOpen = open;
  storyPanel.classList.toggle('is-open', open);
  storyContent.hidden = !open;
  storyToggle.setAttribute('aria-expanded', String(open));
  storyAction.textContent = open ? '收起文字' : '展开文字';
}
storyToggle.addEventListener('click', () => setStoryOpen(!storyOpen));
document.querySelector('.brand').addEventListener('click', event => {
  event.preventDefault();
  if (!storyOpen) setStoryOpen(true);
});
setStoryOpen(storyOpen);

const snowButton = document.querySelector('#snow-toggle');
const spinButton = document.querySelector('#spin-toggle');
snowButton.addEventListener('click', () => {
  snowfall.visible = !snowfall.visible;
  snowButton.classList.toggle('active', snowfall.visible);
  snowButton.setAttribute('aria-pressed', String(snowfall.visible));
});
spinButton.addEventListener('click', () => {
  controls.autoRotate = !controls.autoRotate;
  spinButton.classList.toggle('active', controls.autoRotate);
  spinButton.setAttribute('aria-pressed', String(controls.autoRotate));
});
const treeLightButton = document.querySelector('#tree-light-toggle');
let treeLightsOn = true;
treeLightButton.addEventListener('click', () => {
  treeLightsOn = !treeLightsOn;
  holiday.setLights(treeLightsOn);
  treeLightButton.classList.toggle('active', treeLightsOn);
  treeLightButton.setAttribute('aria-pressed', String(treeLightsOn));
});
const experience = document.querySelector('.experience');
const walkUI = document.querySelector('.walk-ui');
const walkButton = document.querySelector('#walk-toggle');
const walkGuide = document.querySelector('#walk-guide');
let walking = false;
const character = createCharacter();
character.group.visible = false;
scene.add(character.group);
const walk = createWalk({ camera, canvas: renderer.domElement, terrain: surfaceHeight, coast: edgeRadius, obstacles, character, onExit: () => setWalking(false) });
if (matchMedia('(any-pointer: coarse)').matches) walkGuide.textContent = '左手摇杆移动 · 右手滑动转视角';

function resetOrbit() {
  const phone = isPhoneLayout();
  camera.position.set(0, phone ? 12.4 : 10.2, phone ? 27 : 20.4);
  controls.target.set(0, 1.35, 0);
  controls.update();
}
function resizeCamera() {
  camera.aspect = innerWidth / innerHeight;
  camera.fov = walking ? (isPhoneLayout() ? 68 : 60) : (isPhoneLayout() ? 52 : 38);
  camera.updateProjectionMatrix();
}
function setWalking(value) {
  walking = value;
  controls.enabled = !value;
  experience.classList.toggle('walking', value);
  walkUI.hidden = !value;
  walkButton.textContent = value ? '返回全景' : '登岛漫游';
  walkButton.setAttribute('aria-pressed', String(value));
  if (value) walk.start();
  else { walk.stop(); resetOrbit(); }
  resizeCamera();
}
walkButton.addEventListener('click', () => setWalking(!walking));
document.querySelector('#reset-view').addEventListener('click', () => walking ? walk.reset() : resetOrbit());

let lastPhoneLayout = isPhoneLayout();
const clock = new THREE.Clock();
function animate() {
  const dt = Math.min(clock.getDelta(), 0.05);
  const t = clock.elapsedTime;
  if (walking) walk.update(dt);
  else controls.update(dt);
  const p = waterGeometry.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = waterBase[i * 3];
    const z = waterBase[i * 3 + 2];
    p.array[i * 3 + 1] = Math.sin(x * 0.16 + t * 0.75) * 0.045 + Math.cos(z * 0.19 - t * 0.56) * 0.035;
  }
  p.needsUpdate = true;
  waterGeometry.computeVertexNormals();
  const sp = snowGeometry.attributes.position;
  for (let i = 0; i < snowCount; i++) {
    const j = i * 3;
    sp.array[j + 1] -= snowVelocity[i] * 0.018;
    sp.array[j] += Math.sin(t * 0.55 + i) * 0.002 + 0.006;
    sp.array[j + 2] += Math.cos(t * 0.36 + i * 0.1) * 0.002;
    if (sp.array[j + 1] < -1.6) {
      sp.array[j + 1] = 20 + Math.random() * 3;
      sp.array[j] = (Math.random() - 0.5) * 34;
      sp.array[j + 2] = (Math.random() - 0.5) * 31;
    }
  }
  sp.needsUpdate = true;
  for (const glint of glints) {
    glint.mesh.position.y = glint.y + Math.sin(t * 0.8 + glint.phase) * 0.11;
    glint.mesh.material.opacity = 0.42 + (Math.sin(t * 1.5 + glint.phase) + 1) * 0.23;
  }
  stars.material.opacity = 0.65 + Math.sin(t * 0.35) * 0.08;
  holiday.update(t);
  renderer.render(scene, camera);
  requestAnimationFrame(animate);
}

addEventListener('resize', () => {
  const phoneLayout = isPhoneLayout();
  resizeCamera();
  renderer.setPixelRatio(Math.min(devicePixelRatio, phoneLayout ? 1.5 : 2));
  renderer.setSize(innerWidth, innerHeight);
  if (phoneLayout !== lastPhoneLayout) {
    controls.minDistance = phoneLayout ? 16 : 11;
    controls.maxDistance = phoneLayout ? 40 : 32;
    if (!walking) resetOrbit();
    lastPhoneLayout = phoneLayout;
  }
});

animate();
loading.hidden = true;
