import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createWalk, spawn } from './walk.js';
import { createHoliday } from './holiday.js';
import { createCharacter } from './character.js';
import { createPineBatch } from './nature.js';
import { createExpansion } from './expansion.js';
import { createTrain } from './train.js';
import { createMusic } from './music.js';
import { createPhase2 } from './phase2.js';
import { createAnimals } from './animals.js';
import { createInteriors } from './interiors.js';
import { createWinterEffects } from './winter-effects.js';
import { HILL, HUT, CREEK, CREEK_DEPTH, DOORS, polylineDistance } from './phase2-config.js';
import { createArchipelago } from './archipelago.js';
import { createArchipelagoLayout, DOCKS, POOLS, poolRadius } from './archipelago-layout.js';
import { createAchievements } from './achievements.js';
import { createSantaNight } from './santa-night.js';
import { createSnowmanBuild, SNOW_SPOT } from './snowman-build.js';

const obstacles = [];

const container = document.querySelector('#scene');
const loading = document.querySelector('#loading');
const scene = new THREE.Scene();
scene.background = new THREE.Color('#111d35');
scene.fog = new THREE.FogExp2('#111d35', 0.0072);

const isPhoneLayout = () => innerWidth < 700;
// The overview fits the whole expanded island whatever the window shape is: phone,
// tablet, tall workbench pane or a wide desktop window.
function overviewConfig() {
  const aspect = innerWidth / innerHeight;
  const phone = isPhoneLayout();
  const pitch = 0.414;
  // On a tall phone screen the three islands form a wide band; swinging the
  // camera round to look along the harbor -> spring axis turns that band into a
  // triangle that fills the portrait frame much better (and keeps every islet
  // in view). Landscape and desktop screens keep the classic side-on view.
  const portrait = aspect < 0.85;
  let fov, azimuth, distance, target;
  if (portrait) {
    fov = phone ? 56 : aspect < 0.9 ? 52 : 38;
    const tanHalf = Math.tan(fov * Math.PI / 360);
    azimuth = 102 * Math.PI / 180;
    target = { x: 3.3, y: 1.2, z: 2.5 };
    distance = Math.max(
      phone ? 24 : 22,
      (aspect < 0.65 ? 17.0 : 18.4) / (tanHalf * aspect),
      12.6 / tanHalf,
    );
  } else {
    fov = aspect < 0.9 ? 52 : 38;
    const tanHalf = Math.tan(fov * Math.PI / 360);
    // On wider screens the open story panel sits on the left; share the frame
    // so the whole archipelago still shows to its right.
    let panelFraction = 0;
    const panel = document.querySelector('.story-panel');
    if (!phone && panel && panel.classList.contains('is-open')) {
      const rect = panel.getBoundingClientRect();
      panelFraction = Math.min(0.45, (rect.right + 18) / innerWidth);
    }
    const halfWidthFit = 30.5 / (1 - panelFraction);
    target = { x: 3.35 - halfWidthFit * panelFraction, y: 1.2, z: 2.5 };
    azimuth = 0;
    distance = Math.max(22, halfWidthFit / (tanHalf * aspect), 12.6 / tanHalf);
  }
  const horizontal = distance * Math.cos(pitch);
  return {
    fov,
    distance,
    azimuth,
    minDistance: Math.max(10, distance * 0.42),
    maxDistance: Math.max(38, distance * 1.35),
    target,
    position: {
      x: target.x + horizontal * Math.sin(azimuth),
      y: target.y + distance * Math.sin(pitch),
      z: target.z + horizontal * Math.cos(azimuth),
    },
  };
}
const initialOverview = overviewConfig();
const camera = new THREE.PerspectiveCamera(initialOverview.fov, innerWidth / innerHeight, 0.1, 220);
camera.position.set(initialOverview.position.x, initialOverview.position.y, initialOverview.position.z);
const renderer = new THREE.WebGLRenderer({ antialias: !isPhoneLayout(), alpha: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, isPhoneLayout() ? 1.35 : 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = isPhoneLayout() ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
// The moon's shadow map only needs to keep up with the few moving characters;
// refreshing it every other frame (every third on phones) halves that draw pass.
renderer.shadowMap.autoUpdate = false;
renderer.shadowMap.needsUpdate = true;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
container.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(initialOverview.target.x, initialOverview.target.y, initialOverview.target.z);
controls.enableDamping = true;
controls.dampingFactor = 0.045;
controls.minDistance = initialOverview.minDistance;
controls.maxDistance = initialOverview.maxDistance;
controls.rotateSpeed = 0.72;
controls.zoomSpeed = 0.85;
controls.minPolarAngle = 0.28;
controls.maxPolarAngle = Math.PI * 0.49;
controls.autoRotate = true;
controls.autoRotateSpeed = 0.35;

scene.add(new THREE.HemisphereLight(0xc5dcff, 0x263047, 1.7));
const moonLight = new THREE.DirectionalLight(0xc9ddff, 3.2);
moonLight.position.set(-9, 16, 10);
moonLight.castShadow = true;
const shadowSize = isPhoneLayout() ? 1024 : 2048;
moonLight.shadow.mapSize.set(shadowSize, shadowSize);
moonLight.shadow.camera.left = -15.5;
moonLight.shadow.camera.right = 15.5;
moonLight.shadow.camera.top = 15.5;
moonLight.shadow.camera.bottom = -15.5;
moonLight.shadow.camera.near = 1;
moonLight.shadow.camera.far = 60;
moonLight.shadow.bias = -0.00025;
scene.add(moonLight);
const warmFill = new THREE.PointLight(0xffbd72, 38, 26, 2);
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

// A radial, hand-shaped island with a snowy highland. The expansion stretches the
// coastline out to 10.4 and carves a shallow basin for the moonlit frozen lake.
const islandRadius = 10.4;
const lake = { cx: 6.2, cz: 0.55, rx: 1.95, rz: 1.42, rot: -0.18, y: -0.16 };
function lakeDistance(x, z) {
  const dx = x - lake.cx, dz = z - lake.cz;
  const c = Math.cos(lake.rot), s = Math.sin(lake.rot);
  const lx = dx * c - dz * s;
  const lz = dx * s + dz * c;
  return Math.hypot(lx / lake.rx, lz / lake.rz);
}
function edgeRadius(a) { return islandRadius * (1 + 0.045 * Math.sin(3 * a + 0.4) + 0.027 * Math.sin(5 * a - 0.8)); }
function surfaceHeight(x, z) {
  const a = Math.atan2(z, x);
  const r = Math.hypot(x, z) / edgeRadius(a);
  const mountain = Math.hypot(x + 1.05, z + 0.5);
  let y = -0.28 + 1.05 * Math.pow(Math.max(0, 1 - r), 1.28) + 2.35 * Math.exp(-(mountain * mountain) / 10.5) * (1 - 0.22 * r);
  // Phase two: a compact snow hill in the west with a small flat pad for the hill hut.
  const hillD = Math.hypot((x - HILL.x) / HILL.rx, (z - HILL.z) / HILL.rz);
  if (hillD < 1) {
    const q = 1 - hillD * hillD;
    y += HILL.height * q * q;
  }
  const padD = Math.hypot(x - HUT.x, z - HUT.z);
  if (padD < HUT.padBlend) {
    const padBlend = 1 - THREE.MathUtils.smoothstep(padD, HUT.padFlat, HUT.padBlend);
    y += (HUT.pad - y) * padBlend;
  }
  // A narrow frozen creek cuts a shallow ravine from the hill foot down to the coast.
  const creekD = polylineDistance(x, z, CREEK);
  if (creekD < 1.12) {
    const cut = 1 - THREE.MathUtils.smoothstep(creekD, 0.22, 1.08);
    y -= CREEK_DEPTH * cut;
  }
  const lakeD = lakeDistance(x, z);
  if (lakeD < 1.26) {
    const blend = 1 - THREE.MathUtils.smoothstep(lakeD, 0.98, 1.26);
    return y + (lake.y - y) * blend;
  }
  return y;
}
const isIce = (x, z) => lakeDistance(x, z) < 1.04;
const rings = 60, sides = 136;
const positions = [], colors = [], indices = [];
const rockColor = new THREE.Color('#46535d');
const frostColor = new THREE.Color('#b9cbd0');
const snowColor = new THREE.Color('#edf4f3');
const creekIceColor = new THREE.Color('#86c4df');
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
    const lakeD = lakeDistance(x, z);
    if (lakeD < 1.38) {
      const blend = 1 - THREE.MathUtils.smoothstep(lakeD, 1.0, 1.38);
      color.copy(frostColor).lerp(snowColor, 0.45 + 0.55 * blend);
    }
    const creekD = polylineDistance(x, z, CREEK);
    if (creekD < 1.75) {
      if (creekD < 0.64) {
        // icy channel at the bottom of the creek bed
        color.copy(creekIceColor).lerp(snowColor, THREE.MathUtils.smoothstep(creekD, 0.28, 0.64));
      } else {
        // snowy banks fading back into the frosty island rim
        const snowBlend = 1 - THREE.MathUtils.smoothstep(creekD, 0.64, 1.75);
        color.copy(frostColor).lerp(snowColor, 0.55 + 0.45 * snowBlend);
      }
    }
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
const skirt = new THREE.Mesh(new THREE.CylinderGeometry(10.15, 9.85, 1.35, 128, 1), rockMat);
skirt.position.y = -1.0;
skirt.castShadow = true;
skirt.receiveShadow = true;
scene.add(skirt);
for (let i = 0; i < 38; i++) {
  const a = i / 38 * Math.PI * 2;
  const r = edgeRadius(a) * 0.975;
  const px = Math.cos(a) * r, pz = Math.sin(a) * r;
  // Leave the shoreline clear where the ferry dock and the sea bridge cross the rim.
  if (px > DOCKS[0].minX - 0.6 && px < DOCKS[0].maxX + 0.6 && pz > DOCKS[0].minZ - 0.8) continue;
  if (px > 8.9 && px < 11.6 && Math.abs(pz - (-3.35)) < 1.5) continue;
  const pebble = new THREE.Mesh(new THREE.DodecahedronGeometry(0.25 + (i % 3) * 0.08, 0), i % 2 ? rockMat : snowMat);
  pebble.position.set(px, -0.21, pz);
  pebble.scale.set(1.25, 0.68, 0.95);
  pebble.rotation.y = a;
  pebble.castShadow = true;
  scene.add(pebble);
}

// Endless, gently rippling midnight water.
const waterSegments = isPhoneLayout() ? 40 : 80;
const waterGeometry = new THREE.PlaneGeometry(170, 170, waterSegments, waterSegments);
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

// Trees in the village and the new forest share one instanced batch.
const pines = createPineBatch(scene, { woodMat, snowMat, darkGreen, pineGreen });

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

// North: snow forest postal road. East: moonlit frozen lake.
const expansion = createExpansion({
  scene,
  surfaceHeight,
  obstacles,
  materials: { snowMat, woodMat, rockMat },
  pineBatch: pines,
  pathCurve,
  coast: edgeRadius,
  lake,
  isSmallScreen: isPhoneLayout(),
});

// West: Aurora Snow Hill, sled run, trails and trail lanterns (phase two).
const phase2 = createPhase2({
  scene,
  surfaceHeight,
  coast: edgeRadius,
  obstacles,
  materials: { snowMat, woodMat, rockMat },
  pineBatch: pines,
  isSmallScreen: isPhoneLayout(),
});

// Small animal easter eggs: lake penguins, a forest fox and a post-office owl.
const animals = createAnimals({
  scene,
  surfaceHeight,
  obstacles,
  lake,
  materials: { snowMat, woodMat, rockMat },
});

// The ring railway, its station and the rideable little train (with tunnel and trestle).
const train = createTrain({
  scene,
  terrain: surfaceHeight,
  coast: edgeRadius,
  obstacles,
  materials: { snowMat, woodMat, rockMat },
  isSmallScreen: isPhoneLayout(),
  canvas: renderer.domElement,
  onCue: type => { if (musicOn) music.whistle(type); },
});

// The archipelago: Harbor Lantern Town to the east, Aurora Hot Spring Island to
// the south-west, linked by the sea bridge, docks and a round-trip ferry.
const layout = createArchipelagoLayout(surfaceHeight, edgeRadius);
const archipelago = createArchipelago({
  scene,
  layout,
  obstacles,
  pineBatch: pines,
  isSmallScreen: isPhoneLayout(),
  materials: { snowMat, woodMat, rockMat },
  canvas: renderer.domElement,
});

// Winter keepsakes: a tiny localStorage log of the little things done on the
// island (train, hot spring, Santa's flight, a snowman). Nothing leaves the browser.
const achievements = createAchievements();

// A loose pile of snow by the village path where the messenger can build a snowman.
const snowmanBuild = createSnowmanBuild({
  scene,
  terrain: layout.terrain,
  obstacles,
  achievements,
});

// A sparse grove, seeded so the island is laid out consistently on every visit.
let seed = 20261224;
function random() { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }
const pathSamples = [
  ...pathCurve.getPoints(48).map(point => ({ x: point.x, z: point.z })),
  ...expansion.pathSamples,
  ...phase2.pathSamples,
];
const reserved = [...holiday.reserved, ...expansion.reserved, ...phase2.reserved, ...train.reserved, ...archipelago.reserved, ...snowmanBuild.reserved];
const treeTarget = isPhoneLayout() ? 30 : 44;
const scatterPoints = [];
let placed = 0, tries = 0;
while (placed < treeTarget && tries < 2400) {
  tries++;
  const a = random() * Math.PI * 2;
  const coastR = edgeRadius(a);
  const r = Math.sqrt(random()) * coastR * 0.9;
  const x = Math.cos(a) * r;
  const z = Math.sin(a) * r;
  const radialToCoast = r / coastR;
  const trackR = coastR - 1.32;
  const y = surfaceHeight(x, z);
  const blocked = radialToCoast > 0.9
    || Math.abs(r - trackR) < 1.25
    || y < 0.08
    || Math.hypot(x - spawn.x, z - spawn.z) < 1.3
    || Math.hypot(x - lighthouseX, z - lighthouseZ) < 1.4
    || cabins.some(cabin => Math.hypot(x - cabin.x, z - cabin.z) < 1.4)
    || reserved.some(([hx, hz, hr]) => Math.hypot(x - hx, z - hz) < hr)
    || scatterPoints.some(point => Math.hypot(x - point.x, z - point.z) < 1.35)
    || pathSamples.some(point => Math.hypot(x - point.x, z - point.z) < 0.8);
  if (blocked) continue;
  const scale = 0.72 + random() * 0.48;
  pines.add(x, y, z, scale, random() * Math.PI * 2, 1);
  obstacles.push({ x, z, radius: 0.29 * scale, top: y + 2.12 * scale });
  scatterPoints.push({ x, z });
  placed++;
}
pines.finalize();

// The holiday props collide as low cylinders; give the follow camera a rough height for them.
for (const obstacle of obstacles) {
  if (obstacle.top === undefined) {
    obstacle.top = surfaceHeight(obstacle.x, obstacle.z) + (obstacle.radius > 1.5 ? 5.45 : 2.2);
  }
}

// Falling snow, with a slight crosswind and natural drift. The volume covers the bigger island.
const snowCount = isPhoneLayout() ? 1100 : 1900;
const snowData = new Float32Array(snowCount * 3);
const snowVelocity = new Float32Array(snowCount);
for (let i = 0; i < snowCount; i++) {
  snowData[i * 3] = 3 + (Math.random() - 0.5) * 50;
  snowData[i * 3 + 1] = Math.random() * 25 - 1;
  snowData[i * 3 + 2] = 4 + (Math.random() - 0.5) * 40;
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
let storyOpen = innerWidth >= 900;
function setStoryOpen(open) {
  storyOpen = open;
  storyPanel.classList.toggle('is-open', open);
  storyContent.hidden = !open;
  storyToggle.setAttribute('aria-expanded', String(open));
  storyAction.textContent = open ? '收起文字' : '展开文字';
  if (!walking) resetOrbit();
}
storyToggle.addEventListener('click', () => setStoryOpen(!storyOpen));
document.querySelector('.brand').addEventListener('click', event => {
  event.preventDefault();
  if (!storyOpen) setStoryOpen(true);
});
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

// ---- Christmas music: synthesized in the browser, starts on the first tap or key -----------------
const music = createMusic();
const musicButton = document.querySelector('#music-toggle');
let musicOn = true;
function paintMusicButton() {
  musicButton.classList.toggle('active', musicOn);
  musicButton.setAttribute('aria-pressed', String(musicOn));
  musicButton.title = musicOn ? '关闭圣诞音乐' : '开启圣诞音乐';
}
paintMusicButton();
function armMusic() {
  const onGesture = event => {
    if (!musicOn) return;
    const target = event.target;
    if (target instanceof Element && target.closest('#music-toggle')) return;
    music.start();
  };
  // Kept armed: start() is idempotent, and the music button can stop/restart it at any time.
  window.addEventListener('pointerdown', onGesture, { capture: true });
  window.addEventListener('keydown', onGesture, { capture: true });
}
armMusic();
musicButton.addEventListener('click', () => {
  musicOn = !musicOn;
  music.setOn(musicOn);
  paintMusicButton();
});

// Every so often a sleigh slips across the night sky, dragging stardust and a
// little sleigh-bell tinkle behind it.
const santaNight = createSantaNight({
  scene,
  terrain: layout.terrain,
  isSmallScreen: isPhoneLayout(),
  onSighting: () => {
    achievements.unlock('santa');
    if (musicOn) music.whistle('santa');
  },
});

const experience = document.querySelector('.experience');
const walkUI = document.querySelector('.walk-ui');
const walkButton = document.querySelector('#walk-toggle');
const walkGuide = document.querySelector('#walk-guide');
const walkModeLabel = document.querySelector('#walk-mode-label');
const rideButton = document.querySelector('#ride-toggle');
const sceneFade = document.querySelector('#scene-fade');
let walking = false;
let riding = false;
let ferryRiding = false;
let canBoard = false;
let canBoardFerry = false;
let nearDockIndex = -1;
let nearSnow = false;
let rideTransition = false;
let rideToken = 0;
let inside = null;
let nearDoor = null;
let currentDoor = null;
let currentRegion = 'main';
let lastRideKey = '';
setStoryOpen(storyOpen);
const REGION_LABELS = {
  main: '小邮差漫游中',
  harbor: '海港彩灯镇',
  spring: '极光温泉岛',
  bridge: '跨海木桥',
  'main-dock': '渡轮码头',
  'spring-dock': '极光温泉码头',
};
const findDoorAt = (x, z) => DOORS.find(door => Math.hypot(x - door.x, z - door.z) < door.radius) || null;
const character = createCharacter();
character.group.visible = false;
scene.add(character.group);
const touchControls = matchMedia('(any-pointer: coarse)').matches;
const walkGuideDefault = touchControls ? '左手摇杆移动 · 右手滑动转视角' : 'WASD 移动 · 拖动看四周';
if (touchControls) walkGuide.textContent = walkGuideDefault;
const walk = createWalk({
  camera, canvas: renderer.domElement, terrain: layout.terrain, coast: edgeRadius,
  canWalkAt: layout.canWalk, obstacles, character, onExit: () => setWalking(false),
});
const interiors = createInteriors({ camera, canvas: renderer.domElement, character, onExit: () => exitInterior() });
const winterFx = createWinterEffects({ scene, terrain: layout.terrain, isIce });

function resetOrbit() {
  const overview = overviewConfig();
  controls.minDistance = overview.minDistance;
  controls.maxDistance = overview.maxDistance;
  camera.position.set(overview.position.x, overview.position.y, overview.position.z);
  controls.target.set(overview.target.x, overview.target.y, overview.target.z);
  controls.update();
}
function resizeCamera() {
  camera.aspect = innerWidth / innerHeight;
  const narrowView = isPhoneLayout() || camera.aspect < 0.8;
  camera.fov = inside ? (narrowView ? 64 : 56)
    : (riding || ferryRiding) ? (narrowView ? 64 : 58)
      : walking ? (narrowView ? 68 : 60)
        : overviewConfig().fov;
  camera.updateProjectionMatrix();
}
function paintRideButton(loading = false) {
  if (inside) {
    rideButton.hidden = false;
    rideButton.textContent = loading ? '出门中…' : '出门';
  } else if (riding) {
    rideButton.hidden = false;
    rideButton.textContent = loading ? '下车中…' : '下车';
  } else if (ferryRiding) {
    rideButton.hidden = false;
    rideButton.textContent = loading ? '下船中…' : (archipelago.dockedAt >= 0 ? '下船' : '渡轮航行中…');
  } else if (walking && nearDoor) {
    rideButton.hidden = false;
    rideButton.textContent = loading ? '进入中…' : `推门进入 · ${nearDoor.short}`;
  } else if (walking && nearSnow) {
    rideButton.hidden = false;
    rideButton.textContent = loading ? '滚雪球中…' : '滚雪球堆雪人';
  } else if (walking && canBoardFerry) {
    rideButton.hidden = false;
    rideButton.textContent = loading ? '上船中…' : '登上渡轮';
  } else if (walking && nearDockIndex >= 0) {
    rideButton.hidden = false;
    rideButton.textContent = '等渡轮靠岸…';
  } else if (walking && canBoard) {
    rideButton.hidden = false;
    rideButton.textContent = loading ? '上车中…' : '乘坐小火车';
  } else {
    rideButton.hidden = true;
  }
}
function runFade(swap) {
  if (rideTransition) return;
  rideTransition = true;
  const token = ++rideToken;
  walkButton.disabled = true;
  rideButton.disabled = true;
  paintRideButton(true);
  sceneFade.classList.add('is-visible');
  setTimeout(() => {
    if (token !== rideToken) return;
    swap();
    rideTransition = false;
    walkButton.disabled = false;
    rideButton.disabled = false;
    paintRideButton(false);
    requestAnimationFrame(() => sceneFade.classList.remove('is-visible'));
  }, 190);
}
function cancelRideTransition() {
  rideToken++;
  rideTransition = false;
  walkButton.disabled = false;
  rideButton.disabled = false;
  sceneFade.classList.remove('is-visible');
}
function boardTrain() {
  runFade(() => {
    riding = true;
    canBoard = false;
    achievements.unlock('train');
    train.setRiding(true);
    walk.setRiding(true);
    experience.classList.add('riding');
    walkModeLabel.textContent = '环岛小火车';
    walkGuide.textContent = touchControls ? '单指拖动转视角 · 双指缩放' : '拖动画面转视角 · 滚轮缩放';
    train.snapRideCamera(camera);
    resizeCamera();
  });
}
function enterInterior(door) {
  if (!door) return;
  runFade(() => {
    currentDoor = door;
    nearDoor = null;
    canBoard = false;
    inside = door.id;
    walk.stop();
    interiors.enter(door.id);
    experience.classList.add('inside');
    walkModeLabel.textContent = door.name;
    walkGuide.textContent = touchControls ? '摇杆走动 · 拖动转视角' : 'WASD 走动 · 拖动转视角';
    resizeCamera();
  });
}
function exitInterior() {
  if (!inside) return;
  runFade(() => {
    const door = currentDoor;
    interiors.leave();
    scene.add(character.group);
    inside = null;
    currentDoor = null;
    nearDoor = null;
    experience.classList.remove('inside');
    walk.start();
    if (door) walk.teleport(door.x, door.z, door.exitYaw);
    walkModeLabel.textContent = '小邮差漫游中';
    walkGuide.textContent = walkGuideDefault;
    resizeCamera();
  });
}
function boardFerry() {
  if (rideTransition || !walking || nearDockIndex < 0 || nearDockIndex !== archipelago.dockedAt) return;
  runFade(() => {
    ferryRiding = true;
    canBoardFerry = false;
    nearDockIndex = -1;
    nearDoor = null;
    walk.setRiding(true);
    archipelago.setRiding(true);
    experience.classList.add('riding');
    walkModeLabel.textContent = '海上渡轮';
    walkGuide.textContent = touchControls ? '单指拖动转视角 · 双指缩放' : '拖动画面转视角 · 滚轮缩放';
    archipelago.snapRideCamera(camera);
    resizeCamera();
  });
}
function leaveFerry() {
  const dockIndex = archipelago.dockedAt;
  if (dockIndex < 0 || rideTransition || !walking) return;
  runFade(() => {
    ferryRiding = false;
    archipelago.setRiding(false);
    experience.classList.remove('riding');
    walk.setRiding(false);
    const dock = DOCKS[dockIndex];
    walk.teleport(dock.x, dock.z, archipelago.dockExitYaw[dockIndex]);
    currentRegion = null;
    nearDockIndex = dockIndex;
    canBoardFerry = false;
    lastRideKey = '';
    walkGuide.textContent = walkGuideDefault;
    resizeCamera();
  });
}
function leaveTrain() {
  runFade(() => {
    riding = false;
    train.setRiding(false);
    walk.setRiding(false);
    experience.classList.remove('riding');
    walk.teleport(train.station.ground.x, train.station.ground.z, train.station.yaw);
    walkModeLabel.textContent = '小邮差漫游中';
    walkGuide.textContent = walkGuideDefault;
    resizeCamera();
  });
}
function clearRiding() {
  riding = false;
  ferryRiding = false;
  canBoard = false;
  canBoardFerry = false;
  nearDockIndex = -1;
  train.setRiding(false);
  archipelago.setRiding(false);
  if (walk) walk.setRiding(false);
  experience.classList.remove('riding');
  walkModeLabel.textContent = '小邮差漫游中';
  walkGuide.textContent = walkGuideDefault;
}
function setWalking(value) {
  walking = value;
  if (value) {
    currentRegion = 'main';
    lastRideKey = '';
    nearDockIndex = -1;
    nearSnow = false;
    canBoardFerry = false;
    walkModeLabel.textContent = '小邮差漫游中';
    walkGuide.textContent = walkGuideDefault;
  }
  if (!value) {
    cancelRideTransition();
    if (inside) {
      interiors.leave();
      scene.add(character.group);
      inside = null;
      currentDoor = null;
      nearDoor = null;
      experience.classList.remove('inside');
    }
    clearRiding();
  }
  controls.enabled = !value;
  experience.classList.toggle('walking', value);
  walkUI.hidden = !value;
  walkButton.textContent = value ? '返回全景' : '登岛漫游';
  walkButton.setAttribute('aria-pressed', String(value));
  if (value) walk.start();
  else { walk.stop(); resetOrbit(); }
  resizeCamera();
  paintRideButton();
}
walkButton.addEventListener('click', () => setWalking(!walking));
rideButton.addEventListener('click', () => {
  if (rideTransition || !walking) return;
  if (inside) exitInterior();
  else if (riding) leaveTrain();
  else if (ferryRiding) { if (archipelago.dockedAt >= 0) leaveFerry(); }
  else if (nearDoor) enterInterior(nearDoor);
  else if (nearSnow) {
    snowmanBuild.start();
    nearSnow = false;
    paintRideButton();
  }
  else if (canBoardFerry) boardFerry();
  else if (nearDockIndex >= 0) { /* ferry is still on its way */ }
  else if (canBoard) boardTrain();
});
document.querySelector('#reset-view').addEventListener('click', () => {
  if (riding) return;
  if (inside) interiors.reset();
  else if (walking) walk.reset();
  else resetOrbit();
});

resizeCamera();

let lastPhoneLayout = isPhoneLayout();
let waterTick = 0;
let shadowTick = 0;
const clock = new THREE.Clock();
function frame(dt, t) {
  if (inside) {
    interiors.update(dt, t);
    renderer.render(interiors.scene, camera);
    return;
  }
  expansion.update(t);
  archipelago.update(dt, t);
  animals.update(t);
  train.update(dt, t);
  santaNight.update(dt, t);
  snowmanBuild.update(dt, t);
  if (walking) {
    if (riding) {
      train.updateRideCamera(camera, dt);
    } else if (ferryRiding) {
      archipelago.updateRideCamera(camera, dt);
      const ferryKey = `ferry|${archipelago.dockedAt}`;
      if (ferryKey !== lastRideKey) {
        lastRideKey = ferryKey;
        if (!rideTransition) paintRideButton(false);
      }
    } else {
      walk.update(dt);
      const px = character.group.position.x;
      const pz = character.group.position.z;
      const region = layout.region(px, pz);
      if (region !== currentRegion) {
        currentRegion = region;
        walkModeLabel.textContent = REGION_LABELS[region] || '小邮差漫游中';
      }
      const door = findDoorAt(px, pz);
      const s = train.station;
      const nextCanBoard = Math.hypot(px - s.ground.x, pz - s.ground.z) < s.boardRadius;
      const nextDock = layout.nearDock(px, pz);
      const nextFerry = nextDock >= 0 && nextDock === archipelago.dockedAt;
      const nextSnow = !snowmanBuild.done && !snowmanBuild.building
        && Math.hypot(px - SNOW_SPOT.x, pz - SNOW_SPOT.z) < 1.4;
      // You cannot step into the water, so standing right at the rim counts as soaking.
      if (region === 'spring' && POOLS.some(p => poolRadius(p, px, pz) < 1.2)) {
        achievements.unlock('spring');
      }
      const rideKey = `${door ? door.id : ''}|${nextCanBoard}|${nextDock}|${archipelago.dockedAt}|${nextSnow}`;
      if (rideKey !== lastRideKey) {
        lastRideKey = rideKey;
        nearDoor = door;
        canBoard = nextCanBoard;
        nearDockIndex = nextDock;
        canBoardFerry = nextFerry;
        nearSnow = nextSnow;
        if (!rideTransition) paintRideButton(false);
      }
    }
  } else {
    controls.update(dt);
  }
  winterFx.update(dt, character, walking && !riding && !ferryRiding);
  // Phones get the water at half rate; it still reads as a slow swell and saves
  // a few thousand vertex uploads every second while roaming the islets.
  waterTick++;
  if (!isPhoneLayout() || (waterTick & 1) === 0) {
    const p = waterGeometry.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = waterBase[i * 3];
      const z = waterBase[i * 3 + 2];
      p.array[i * 3 + 1] = Math.sin(x * 0.16 + t * 0.75) * 0.045 + Math.cos(z * 0.19 - t * 0.56) * 0.035;
    }
    p.needsUpdate = true;
  }
  const sp = snowGeometry.attributes.position;
  for (let i = 0; i < snowCount; i++) {
    const j = i * 3;
    sp.array[j + 1] -= snowVelocity[i] * 1.05 * dt;
    sp.array[j] += (Math.sin(t * 0.55 + i) * 0.12 + 0.42) * dt;
    sp.array[j + 2] += Math.cos(t * 0.36 + i * 0.1) * 0.12 * dt;
    if (sp.array[j + 1] < -1.6) {
      sp.array[j + 1] = 22 + Math.random() * 3;
      sp.array[j] = 3 + (Math.random() - 0.5) * 50;
      sp.array[j + 2] = 4 + (Math.random() - 0.5) * 40;
    }
  }
  sp.needsUpdate = true;
  for (const glint of glints) {
    glint.mesh.position.y = glint.y + Math.sin(t * 0.8 + glint.phase) * 0.11;
    glint.mesh.material.opacity = 0.42 + (Math.sin(t * 1.5 + glint.phase) + 1) * 0.23;
  }
  stars.material.opacity = 0.65 + Math.sin(t * 0.35) * 0.08;
  holiday.update(t);
  phase2.update(t);
  shadowTick++;
  if (shadowTick % (isPhoneLayout() ? 3 : 2) === 0) renderer.shadowMap.needsUpdate = true;
  renderer.render(scene, camera);
}
function animate() {
  const dt = Math.min(clock.getDelta(), 0.05);
  const t = clock.elapsedTime;
  frame(dt, t);
  requestAnimationFrame(animate);
}

addEventListener('resize', () => {
  const phoneLayout = isPhoneLayout();
  resizeCamera();
  renderer.setPixelRatio(Math.min(devicePixelRatio, phoneLayout ? 1.35 : 2));
  renderer.setSize(innerWidth, innerHeight);
  const overview = overviewConfig();
  controls.minDistance = overview.minDistance;
  controls.maxDistance = overview.maxDistance;
  if (phoneLayout !== lastPhoneLayout) {
    if (!walking) resetOrbit();
    lastPhoneLayout = phoneLayout;
  }
});

animate();
loading.hidden = true;

