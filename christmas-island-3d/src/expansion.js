import * as THREE from 'three';
import { FOX } from './phase2-config.js';

// The two new districts from the expansion blueprint:
//   B · Snow Forest Postal Road (north): pine forest, lantern path, post office, letter box.
//   C · Moonlit Frozen Lake (east): frozen lake, little rink, skater, benches and shore lights.
export function createExpansion({ scene, surfaceHeight, obstacles, materials, pineBatch, pathCurve, coast, lake, isSmallScreen = false }) {
  const { snowMat, woodMat, rockMat } = materials;

  let seed = 20261226;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  const BULB_COLORS = ['#ffd38a', '#ffb46d', '#ff766d', '#9fe7d5', '#a8cdff', '#fff1d6'];
  const bulbPositions = [];
  const bulbColors = [];
  const tint = new THREE.Color();
  function addBulb(x, y, z, color) {
    bulbPositions.push(x, y, z);
    tint.set(color);
    bulbColors.push(tint.r, tint.g, tint.b);
  }

  const glow = (() => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 128;
    const context = canvas.getContext('2d');
    const gradient = context.createRadialGradient(64, 64, 0, 64, 64, 64);
    gradient.addColorStop(0, 'rgba(255,255,255,1)');
    gradient.addColorStop(0.25, 'rgba(255,255,255,0.62)');
    gradient.addColorStop(0.62, 'rgba(255,255,255,0.16)');
    gradient.addColorStop(1, 'rgba(255,255,255,0)');
    context.fillStyle = gradient;
    context.fillRect(0, 0, 128, 128);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  })();

  const halos = [];
  function addHalo(parent, color, scale, opacity, x = 0, y = 0, z = 0) {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glow, color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    sprite.position.set(x, y, z);
    sprite.scale.setScalar(scale);
    sprite.userData.baseOpacity = opacity;
    parent.add(sprite);
    halos.push(sprite);
    return sprite;
  }

  function mat(color, roughness = 0.9, extra = {}) {
    return new THREE.MeshStandardMaterial({ color, roughness, ...extra });
  }
  const pathMat = mat('#c5bda9', 1);
  const cream = mat('#efe2c8', 0.82);
  const roofRed = mat('#8f3339', 0.74);
  const houseGreen = mat('#285043', 0.86);
  const roofSnow = snowMat;
  const doorMat = mat('#2b2624', 0.86);
  const gold = new THREE.MeshStandardMaterial({ color: '#e7be72', roughness: 0.3, metalness: 0.62, emissive: '#4a2f10', emissiveIntensity: 0.18 });
  const windowGlow = new THREE.MeshStandardMaterial({ color: '#ffd997', emissive: '#ffb357', emissiveIntensity: 2.7, roughness: 0.28 });
  const lanternGlass = new THREE.MeshBasicMaterial({ color: '#ffd794' });
  const hatMat = mat('#1c202a', 0.9);
  const redFelt = mat('#b12f39', 0.75);
  const greenFelt = mat('#2f5f4d', 0.82);
  const skin = mat('#efc7a4', 0.82);

  function box(parent, w, h, d, material, x, y, z, cast = true) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
    mesh.position.set(x, y, z);
    mesh.castShadow = cast;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }
  function cylinder(parent, rTop, rBottom, height, material, x, y, z, cast = true, segments = 8) {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBottom, height, segments), material);
    mesh.position.set(x, y, z);
    mesh.castShadow = cast;
    parent.add(mesh);
    return mesh;
  }
  function sphere(parent, radius, material, x, y, z, cast = true) {
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 12, 9), material);
    mesh.position.set(x, y, z);
    mesh.castShadow = cast;
    parent.add(mesh);
    return mesh;
  }

  // ---- Paths -----------------------------------------------------------------------------------
  function makePath(points, closed = false) {
    const curve = new THREE.CatmullRomCurve3(
      points.map(([x, z]) => new THREE.Vector3(x, surfaceHeight(x, z) + 0.035, z)),
      closed, 'centripetal', 0.5,
    );
    const mesh = new THREE.Mesh(
      new THREE.TubeGeometry(curve, closed ? 130 : 100, 0.075, 6, closed),
      pathMat,
    );
    mesh.receiveShadow = true;
    scene.add(mesh);
    return curve;
  }

  const northApproach = makePath([
    [-1.2, -1.35], [-1.8, -2.65], [-2.3, -3.55], [-2.7, -4.5], [-2.8, -5.3],
  ]);
  const northLoop = makePath([
    [-2.8, -5.3], [-2.35, -5.0], [-1.65, -4.95], [-0.85, -5.05], [-0.1, -5.45],
    [0.5, -5.9], [0.78, -6.5], [0.45, -7.05], [-0.35, -7.25], [-1.15, -7.35],
    [-1.95, -7.35], [-2.7, -7.1], [-3.1, -6.3], [-3.05, -5.75],
  ], true);
  const eastPath = makePath([
    [2.0, 3.15], [2.8, 3.25], [3.6, 3.05], [4.4, 2.75], [5.1, 2.48], [5.75, 2.17],
  ]);

  const pathSamples = [];
  for (const curve of [pathCurve, northApproach, northLoop, eastPath]) {
    for (const point of curve.getPoints(curve === northLoop ? 64 : 44)) {
      pathSamples.push({ x: point.x, z: point.z });
    }
  }
  const nearPath = (x, z, distance = 0.8) => pathSamples.some(point => Math.hypot(x - point.x, z - point.z) < distance);

  const reserved = [];
  const north = { x: -1.9, z: -6.25, yaw: 0.12 };
  const mailbox = { x: -0.98, z: -5.72, yaw: 0.18 };
  const forest = { x: -1.6, z: -6.3, rx: 4.25, rz: 2.7, rot: 0.12 };

  // ---- Lamps and light strings ------------------------------------------------------------------
  function lampOnPath(curve, t, side, offset = 0.55) {
    const point = curve.getPointAt(t);
    const tangent = curve.getTangentAt(t);
    const length = Math.hypot(tangent.x, tangent.z) || 1;
    return {
      x: point.x - tangent.z / length * offset * side,
      z: point.z + tangent.x / length * offset * side,
    };
  }

  function addPathLamp(x, z) {
    if (nearPath(x, z, 0.09)) return;
    const baseY = surfaceHeight(x, z);
    const group = new THREE.Group();
    group.position.set(x, baseY, z);
    scene.add(group);
    cylinder(group, 0.11, 0.16, 0.1, rockMat, 0, 0.05, 0, true, 8);
    cylinder(group, 0.035, 0.055, 1.38, woodMat, 0, 0.77, 0, true, 7);
    box(group, 0.24, 0.03, 0.03, woodMat, 0.09, 1.43, 0);
    box(group, 0.15, 0.18, 0.15, lanternGlass, 0.19, 1.29, 0, false);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.12, 4), hatMat);
    cap.position.set(0.19, 1.45, 0);
    cap.rotation.y = Math.PI / 4;
    cap.castShadow = true;
    group.add(cap);
    const snowCap = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), snowMat);
    snowCap.scale.y = 0.3;
    snowCap.position.set(0.19, 1.5, 0);
    group.add(snowCap);
    addHalo(group, '#ffbc6d', 0.9, 0.3, 0.19, 1.29, 0);
    addBulb(x + 0.13, baseY + 1.3, z - 0.1, BULB_COLORS[Math.floor(rand() * BULB_COLORS.length)]);
    addBulb(x + 0.25, baseY + 1.29, z + 0.09, BULB_COLORS[Math.floor(rand() * BULB_COLORS.length)]);
    obstacles.push({ x, z, radius: 0.2, top: baseY + 1.65 });
    reserved.push([x, z, 0.75]);
  }

  const lampPoints = [];
  for (const [t, side] of [[0.2, 1], [0.46, -1], [0.72, 1], [0.93, -1]]) {
    const spot = lampOnPath(northApproach, t, side);
    addPathLamp(spot.x, spot.z);
    lampPoints.push(spot);
  }
  for (const [t, side] of [[0.07, 1], [0.28, -1], [0.52, 1], [0.74, -1], [0.93, 1]]) {
    const spot = lampOnPath(northLoop, t, side);
    addPathLamp(spot.x, spot.z);
    lampPoints.push(spot);
  }
  for (const [t, side] of [[0.28, 1], [0.6, -1], [0.88, 1]]) {
    const spot = lampOnPath(eastPath, t, side);
    addPathLamp(spot.x, spot.z);
    lampPoints.push(spot);
  }

  function addString(from, to, sag, step = 0.26) {
    const midX = (from.x + to.x) / 2;
    const midZ = (from.z + to.z) / 2;
    const maxSag = (from.y + to.y) / 2 - surfaceHeight(midX, midZ) - 0.5;
    const drop = Math.max(0.06, Math.min(sag, maxSag));
    const points = [];
    for (let i = 0; i <= 18; i++) {
      const t = i / 18;
      const point = from.clone().lerp(to, t);
      point.y -= 4 * drop * t * (1 - t);
      points.push(point);
    }
    const cable = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(points),
      new THREE.LineBasicMaterial({ color: '#243246', transparent: true, opacity: 0.72 }),
    );
    scene.add(cable);
    const count = Math.max(5, Math.round(from.distanceTo(to) / step));
    for (let i = 0; i < count; i++) {
      const t = (i + 0.5) / count;
      const point = from.clone().lerp(to, t);
      point.y -= 4 * drop * t * (1 - t) + 0.03;
      addBulb(point.x, point.y, point.z, BULB_COLORS[Math.floor(rand() * BULB_COLORS.length)]);
    }
  }

  // ---- B · Post office and letter box -----------------------------------------------------------
  function makePostOfficeSignTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 760;
    canvas.height = 220;
    const context = canvas.getContext('2d');
    context.fillStyle = '#17342f';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.strokeStyle = '#e6bf7a';
    context.lineWidth = 8;
    context.strokeRect(10, 10, canvas.width - 20, canvas.height - 20);
    context.strokeStyle = 'rgba(230,191,122,0.35)';
    context.lineWidth = 2;
    context.strokeRect(24, 24, canvas.width - 48, canvas.height - 48);
    context.fillStyle = '#f4d18c';
    let star = new Path2D();
    for (let i = 0; i < 10; i++) {
      const radius = i % 2 === 0 ? 27 : 12;
      const angle = -Math.PI / 2 + i * Math.PI / 5;
      const px = 86 + Math.cos(angle) * radius;
      const py = 110 + Math.sin(angle) * radius;
      if (i === 0) star.moveTo(px, py);
      else star.lineTo(px, py);
    }
    star.closePath();
    context.fill(star);
    context.textAlign = 'center';
    context.fillStyle = '#f8ebd1';
    context.font = '700 68px Georgia, "Times New Roman", serif';
    context.fillText('POLAR POST', 425, 116);
    context.fillStyle = '#d6b071';
    context.font = '600 30px Georgia, "Noto Serif SC", serif';
    context.fillText('SNOW FOREST · 雪林邮局', 425, 168);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    return texture;
  }

  function addPostOffice() {
    const { x, z, yaw } = north;
    const baseY = surfaceHeight(x, z) + 0.03;
    const group = new THREE.Group();
    group.position.set(x, baseY, z);
    group.rotation.y = yaw;
    scene.add(group);

    box(group, 1.56, 0.16, 1.24, rockMat, 0, 0.06, 0);
    box(group, 1.38, 0.88, 1.04, houseGreen, 0, 0.62, 0);
    box(group, 1.42, 0.055, 1.08, cream, 0, 0.22, 0, false);
    box(group, 1.42, 0.04, 1.08, cream, 0, 1.04, 0, false);
    const roofLength = 0.94;
    const roofAngle = Math.atan2(0.5, 0.72);
    for (const side of [-1, 1]) {
      const roof = box(group, roofLength, 0.1, 1.24, roofRed, side * 0.36, 1.27, 0);
      roof.rotation.z = -side * roofAngle;
      const snow = box(group, roofLength * 0.96, 0.06, 1.25, roofSnow, side * 0.36, 1.34, 0, false);
      snow.rotation.z = -side * roofAngle;
    }
    box(group, 0.12, 0.07, 1.28, cream, 0, 1.51, 0, false);
    box(group, 0.19, 0.46, 0.2, mat('#665850', 0.92), 0.36, 1.38, -0.2);
    box(group, 0.25, 0.07, 0.26, snowMat, 0.36, 1.64, -0.2, false);

    // Door, wreath, windows and their little mullions.
    box(group, 0.28, 0.52, 0.055, doorMat, 0, 0.48, 0.535);
    const wreath = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.025, 6, 14), greenFelt);
    wreath.position.set(0, 0.55, 0.573);
    group.add(wreath);
    sphere(group, 0.02, gold, 0, 0.55, 0.595, false);
    for (const wx of [-0.42, 0.42]) {
      box(group, 0.2, 0.23, 0.045, windowGlow, wx, 0.64, 0.535, false);
      box(group, 0.03, 0.25, 0.06, woodMat, wx, 0.64, 0.55, false);
      box(group, 0.24, 0.03, 0.06, woodMat, wx, 0.64, 0.55, false);
    }
    // Sign over the door.
    box(group, 0.98, 0.27, 0.06, woodMat, 0, 0.95, 0.555);
    const signTexture = makePostOfficeSignTexture();
    const signFace = new THREE.Mesh(
      new THREE.PlaneGeometry(0.94, 0.23),
      new THREE.MeshStandardMaterial({
        map: signTexture, roughness: 0.78, emissive: '#ffffff', emissiveMap: signTexture, emissiveIntensity: 0.34,
      }),
    );
    signFace.position.set(0, 0.95, 0.59);
    group.add(signFace);
    // Porch step and a warm lantern by the door.
    box(group, 0.52, 0.08, 0.3, rockMat, 0, 0.045, 0.7);
    box(group, 0.1, 0.14, 0.1, lanternGlass, -0.56, 0.86, 0.57, false);
    box(group, 0.13, 0.035, 0.13, hatMat, -0.56, 0.95, 0.57, false);
    addHalo(group, '#ffbc6d', 0.85, 0.3, -0.56, 0.86, 0.62);
    // Snow drifts tucked around the walls.
    for (let i = 0; i < 3; i++) {
      const drift = new THREE.Mesh(new THREE.DodecahedronGeometry(0.22 + i * 0.06, 0), snowMat);
      drift.position.set(-0.55 + i * 0.55, 0.09, 0.62 - (i % 2) * 0.12);
      drift.scale.y = 0.28;
      drift.rotation.y = i * 1.1;
      group.add(drift);
    }

    obstacles.push({ x, z, radius: 0.88, top: baseY + 1.72 });
    reserved.push([x, z, 2.0]);
  }

  function addMailbox() {
    const { x, z, yaw } = mailbox;
    const baseY = surfaceHeight(x, z);
    const group = new THREE.Group();
    group.position.set(x, baseY, z);
    group.rotation.y = yaw;
    scene.add(group);
    cylinder(group, 0.04, 0.06, 0.66, woodMat, 0, 0.33, 0, true, 7);
    box(group, 0.31, 0.31, 0.27, redFelt, 0, 0.78, 0);
    const arch = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.27, 14), redFelt);
    arch.rotation.x = Math.PI / 2;
    arch.position.set(0, 0.93, 0);
    arch.castShadow = true;
    group.add(arch);
    box(group, 0.17, 0.11, 0.02, cream, 0, 0.8, 0.142, false);
    box(group, 0.11, 0.015, 0.025, redFelt, 0, 0.8, 0.152, false);
    box(group, 0.11, 0.015, 0.025, redFelt, 0, 0.8, 0.152, false).rotation.z = Math.PI / 2;
    // Little red flag.
    cylinder(group, 0.012, 0.012, 0.26, gold, 0.17, 0.96, 0, false, 5);
    box(group, 0.12, 0.08, 0.02, redFelt, 0.23, 1.04, 0, false);
    const topSnow = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 6), snowMat);
    topSnow.scale.set(1, 0.24, 0.82);
    topSnow.position.set(0, 1.09, 0);
    group.add(topSnow);
    obstacles.push({ x, z, radius: 0.27, top: baseY + 1.25 });
    reserved.push([x, z, 0.8]);
  }

  addPostOffice();
  addMailbox();

  // ---- C · Frozen lake --------------------------------------------------------------------------
  const lakeGroup = new THREE.Group();
  lakeGroup.position.set(lake.cx, lake.y + 0.012, lake.cz);
  lakeGroup.rotation.y = lake.rot;
  scene.add(lakeGroup);

  const iceTexture = (() => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 512;
    const context = canvas.getContext('2d');
    const gradient = context.createRadialGradient(200, 210, 30, 256, 256, 330);
    gradient.addColorStop(0, '#76b0c2');
    gradient.addColorStop(0.38, '#4c8ba4');
    gradient.addColorStop(0.78, '#2f6682');
    gradient.addColorStop(1, '#254f68');
    context.fillStyle = gradient;
    context.fillRect(0, 0, canvas.width, canvas.height);
    // Moonlight streaks and skate marks.
    context.lineCap = 'round';
    for (let i = 0; i < 14; i++) {
      context.strokeStyle = `rgba(213,240,248,${0.05 + rand() * 0.1})`;
      context.lineWidth = 1 + rand() * 5;
      context.beginPath();
      const y = 40 + rand() * 440;
      context.moveTo(20 + rand() * 160, y);
      context.bezierCurveTo(170, y - 40 + rand() * 80, 330, y - 40 + rand() * 80, 500, y - 20 + rand() * 60);
      context.stroke();
    }
    for (let i = 0; i < 30; i++) {
      context.fillStyle = `rgba(240,252,255,${0.18 + rand() * 0.3})`;
      context.beginPath();
      context.arc(30 + rand() * 452, 30 + rand() * 452, 0.8 + rand() * 2.4, 0, Math.PI * 2);
      context.fill();
    }
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    return texture;
  })();

  const iceGeometry = new THREE.CircleGeometry(1, 64);
  iceGeometry.rotateX(-Math.PI / 2);
  const ice = new THREE.Mesh(iceGeometry, new THREE.MeshStandardMaterial({
    map: iceTexture, roughness: 0.2, metalness: 0.34, emissive: '#124252', emissiveIntensity: 0.28,
  }));
  ice.scale.set(lake.rx, 1, lake.rz);
  ice.receiveShadow = true;
  lakeGroup.add(ice);

  // A soft moonlit patch lying flat on the ice.
  const iceGlow = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({
      map: glow, color: '#bfe6ff', transparent: true, opacity: 0.2, blending: THREE.AdditiveBlending, depthWrite: false,
    }),
  );
  iceGlow.rotation.x = -Math.PI / 2;
  iceGlow.scale.set(lake.rx * 2.3, lake.rz * 2.3, 1);
  iceGlow.position.y = 0.025;
  lakeGroup.add(iceGlow);

  // Painted skating rings.
  const ringMat = new THREE.MeshBasicMaterial({ color: '#e3f1f6', transparent: true, opacity: 0.42, depthWrite: false });
  function iceRing(scaleX, scaleZ, tube, opacity) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1, tube, 4, 56), ringMat.clone());
    ring.material.opacity = opacity;
    ring.rotation.x = Math.PI / 2;
    ring.scale.set(scaleX, scaleZ, 1);
    ring.position.y = 0.03;
    lakeGroup.add(ring);
    return ring;
  }
  iceRing(lake.rx * 0.63, lake.rz * 0.63, 0.014, 0.5);
  iceRing(lake.rx * 0.35, lake.rz * 0.35, 0.01, 0.33);

  // Snow banks along the shore of the lake.
  for (let i = 0; i < 18; i++) {
    const angle = i / 18 * Math.PI * 2 + rand() * 0.2;
    const localX = Math.cos(angle) * lake.rx * 1.06;
    const localZ = Math.sin(angle) * lake.rz * 1.06;
    const x = lake.cx + localX * Math.cos(lake.rot) + localZ * Math.sin(lake.rot);
    const z = lake.cz - localX * Math.sin(lake.rot) + localZ * Math.cos(lake.rot);
    const lump = new THREE.Mesh(new THREE.DodecahedronGeometry(0.16 + rand() * 0.14, 0), snowMat);
    lump.position.set(x, surfaceHeight(x, z) + 0.04, z);
    lump.scale.y = 0.32;
    lump.rotation.y = rand() * Math.PI * 2;
    lump.receiveShadow = true;
    scene.add(lump);
  }

  // Two benches looking out over the ice.
  const benches = [];
  const benchSpots = [{ x: 4.72, z: 1.95 }, { x: 5.22, z: -1.12 }];
  function addBench(spot) {
    const baseY = surfaceHeight(spot.x, spot.z);
    const yaw = Math.atan2(lake.cx - spot.x, lake.cz - spot.z);
    const group = new THREE.Group();
    group.position.set(spot.x, baseY, spot.z);
    group.rotation.y = yaw;
    scene.add(group);
    box(group, 0.92, 0.065, 0.34, woodMat, 0, 0.42, 0);
    box(group, 0.92, 0.28, 0.06, woodMat, 0, 0.67, -0.17);
    box(group, 0.86, 0.035, 0.3, snowMat, 0, 0.465, 0, false);
    box(group, 0.86, 0.04, 0.07, snowMat, 0, 0.82, -0.17, false);
    for (const side of [-1, 1]) {
      box(group, 0.065, 0.42, 0.3, hatMat, side * 0.37, 0.23, 0);
      box(group, 0.065, 0.48, 0.06, hatMat, side * 0.37, 0.62, -0.17);
    }
    obstacles.push({ x: spot.x, z: spot.z, radius: 0.5, top: baseY + 1.0 });
    reserved.push([spot.x, spot.z, 1.0]);
    benches.push(spot);
  }
  benchSpots.forEach(addBench);

  // Shore posts with lanterns and strings of bulbs between them.
  function addShorePost(spot) {
    const baseY = surfaceHeight(spot.x, spot.z);
    const group = new THREE.Group();
    group.position.set(spot.x, baseY, spot.z);
    scene.add(group);
    cylinder(group, 0.035, 0.05, 1.15, woodMat, 0, 0.58, 0, true, 7);
    box(group, 0.14, 0.16, 0.14, lanternGlass, 0, 1.22, 0, false);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.11, 4), hatMat);
    cap.position.set(0, 1.36, 0);
    cap.rotation.y = Math.PI / 4;
    group.add(cap);
    const snowCap = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), snowMat);
    snowCap.scale.y = 0.28;
    snowCap.position.set(0, 1.41, 0);
    group.add(snowCap);
    addHalo(group, '#ffbc6d', 0.85, 0.3, 0, 1.22, 0);
    addBulb(spot.x, baseY + 1.22, spot.z, '#fff1d6');
    obstacles.push({ x: spot.x, z: spot.z, radius: 0.18, top: baseY + 1.5 });
    reserved.push([spot.x, spot.z, 0.65]);
  }

  const eastPathEnd = { x: 5.75, z: 2.17 };
  const shorePosts = [];
  const shoreAngles = [0.34, 0.97, 1.6, 2.23, 2.86, 3.49, 4.12, 4.75, 5.38, 6.01];
  for (const angle of shoreAngles) {
    const localX = Math.cos(angle) * (lake.rx + 0.47);
    const localZ = Math.sin(angle) * (lake.rz + 0.4);
    const x = lake.cx + localX * Math.cos(lake.rot) + localZ * Math.sin(lake.rot);
    const z = lake.cz - localX * Math.sin(lake.rot) + localZ * Math.cos(lake.rot);
    if (Math.hypot(x - eastPathEnd.x, z - eastPathEnd.z) < 1.0) continue;
    if (benches.some(bench => Math.hypot(x - bench.x, z - bench.z) < 0.95)) continue;
    if (Math.hypot(x, z) > coast(Math.atan2(z, x)) - 1.75) continue;
    addShorePost({ x, z });
    shorePosts.push({ x, z, top: surfaceHeight(x, z) + 1.28, angle });
  }
  for (let i = 0; i < shorePosts.length; i++) {
    const a = shorePosts[i];
    const b = shorePosts[(i + 1) % shorePosts.length];
    let gap = b.angle - a.angle;
    if (gap <= 0) gap += Math.PI * 2;
    if (gap > 0.85) continue;
    const mid = { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 };
    if (Math.hypot(mid.x - eastPathEnd.x, mid.z - eastPathEnd.z) < 0.85) continue;
    addString(new THREE.Vector3(a.x, a.top, a.z), new THREE.Vector3(b.x, b.top, b.z), 0.2);
  }

  // ---- Skater on the ice -----------------------------------------------------------------------
  const skater = new THREE.Group();
  const skaterBody = new THREE.Group();
  skater.add(skaterBody);
  scene.add(skater);
  skater.scale.setScalar(0.68);
  // Skates and legs.
  for (const side of [-1, 1]) {
    box(skaterBody, 0.075, 0.035, 0.2, hatMat, side * 0.075, 0.02, -0.02);
    cylinder(skaterBody, 0.04, 0.052, 0.25, mat('#273748', 0.9), side * 0.075, 0.16, 0, true, 7);
  }
  // Coat, scarf, arms, head and hat.
  cylinder(skaterBody, 0.13, 0.2, 0.38, redFelt, 0, 0.47, 0, true, 12);
  const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.038, 6, 16), cream);
  scarf.rotation.x = Math.PI / 2;
  scarf.position.y = 0.68;
  skaterBody.add(scarf);
  for (const side of [-1, 1]) {
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.28, 7), redFelt);
    arm.position.set(side * 0.22, 0.6, 0);
    arm.rotation.z = side * 1.05;
    arm.castShadow = true;
    skaterBody.add(arm);
    sphere(skaterBody, 0.045, cream, side * 0.35, 0.63, 0, true);
  }
  sphere(skaterBody, 0.12, skin, 0, 0.82, 0, true);
  const skaterHat = new THREE.Mesh(new THREE.SphereGeometry(0.135, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), redFelt);
  skaterHat.position.y = 0.89;
  skaterHat.castShadow = true;
  skaterBody.add(skaterHat);
  sphere(skaterBody, 0.045, cream, 0.015, 1.02, 0, true);
  const scarfTail = box(skaterBody, 0.075, 0.22, 0.03, greenFelt, -0.13, 0.6, 0.1, false);
  scarfTail.rotation.z = 0.25;
  const skaterObstacle = { x: lake.cx, z: lake.cz, radius: 0.32, top: lake.y + 1.05 };
  obstacles.push(skaterObstacle);

  // ---- Forest pines, with the other props already reserved -------------------------------------
  const postOfficeReserve = [[north.x, north.z, 2.1], [mailbox.x, mailbox.z, 1.2]];
  const pineTarget = isSmallScreen ? 30 : 42;
  let pinesPlaced = 0;
  let attempts = 0;
  while (pinesPlaced < pineTarget && attempts < 900) {
    attempts++;
    const angle = rand() * Math.PI * 2;
    const radius = Math.sqrt(rand());
    const localX = Math.cos(angle) * radius * forest.rx;
    const localZ = Math.sin(angle) * radius * forest.rz;
    const x = forest.x + localX * Math.cos(forest.rot) + localZ * Math.sin(forest.rot);
    const z = forest.z - localX * Math.sin(forest.rot) + localZ * Math.cos(forest.rot);
    const radial = Math.hypot(x, z);
    const coastR = coast(Math.atan2(z, x));
    const y = surfaceHeight(x, z);
    const blocked = radial > coastR - 2.45
      || y < -0.07
      || Math.hypot(x - north.x, z - north.z) < 2.0
      || Math.hypot(x - mailbox.x, z - mailbox.z) < 1.15
      || Math.hypot(x - FOX.x, z - FOX.z) < 1.05
      || nearPath(x, z, 0.92)
      || reserved.some(([rx, rz, rr]) => Math.hypot(x - rx, z - rz) < rr + 0.2)
      || postOfficeReserve.some(([rx, rz, rr]) => Math.hypot(x - rx, z - rz) < rr);
    if (blocked) continue;
    const scale = 0.92 + rand() * 0.5;
    const slim = 0.8 + rand() * 0.14;
    pineBatch.add(x, y, z, scale, rand() * Math.PI * 2, slim);
    obstacles.push({ x, z, radius: 0.29 * scale, top: y + 2.12 * scale });
    pinesPlaced++;
  }
  reserved.push([forest.x, forest.z, 4.25], [lake.cx, lake.cz, 3.15]);

  // ---- Lake bulbs -------------------------------------------------------------------------------
  const bulbGeometry = new THREE.BufferGeometry();
  bulbGeometry.setAttribute('position', new THREE.Float32BufferAttribute(bulbPositions, 3));
  bulbGeometry.setAttribute('color', new THREE.Float32BufferAttribute(bulbColors, 3));
  const bulbMaterial = new THREE.PointsMaterial({
    map: glow,
    size: isSmallScreen ? 0.24 : 0.22,
    vertexColors: true,
    transparent: true,
    opacity: 0.92,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    sizeAttenuation: true,
  });
  const bulbPoints = new THREE.Points(bulbGeometry, bulbMaterial);
  scene.add(bulbPoints);

  const iceCenterY = lake.y;
  function update(t) {
    // The skater glides around the little rink, always facing the way she moves.
    const angle = t * 0.5;
    const lx = Math.cos(angle) * lake.rx * 0.47;
    const lz = Math.sin(angle) * lake.rz * 0.44;
    const cosR = Math.cos(lake.rot), sinR = Math.sin(lake.rot);
    const x = lake.cx + lx * cosR + lz * sinR;
    const z = lake.cz - lx * sinR + lz * cosR;
    const tx = -Math.sin(angle) * lake.rx * 0.47 * cosR + Math.cos(angle) * lake.rz * 0.44 * sinR;
    const tz = Math.sin(angle) * lake.rx * 0.47 * sinR + Math.cos(angle) * lake.rz * 0.44 * cosR;
    skater.position.set(x, iceCenterY + 0.03, z);
    skater.rotation.y = Math.atan2(-tx, -tz);
    skaterBody.position.y = Math.sin(t * 2.1) * 0.018;
    skaterBody.rotation.z = 0.1 + Math.sin(t * 1.4) * 0.025;
    skaterBody.rotation.x = Math.sin(t * 0.7) * 0.03;
    scarfTail.rotation.x = Math.sin(t * 3.2) * 0.3;
    skaterObstacle.x = x;
    skaterObstacle.z = z;
    bulbMaterial.opacity = 0.76 + 0.18 * Math.sin(t * 2.5);
    iceGlow.material.opacity = 0.17 + 0.05 * Math.sin(t * 0.7);
    for (let i = 0; i < halos.length; i++) {
      const halo = halos[i];
      halo.material.opacity = halo.userData.baseOpacity * (0.84 + 0.16 * Math.sin(t * 1.9 + i * 1.7));
    }
  }

  return { reserved, pathSamples, update, forest, lake };
}
