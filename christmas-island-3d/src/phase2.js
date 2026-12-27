import * as THREE from 'three';
import {
  HILL, SUMMIT, HUT, SLED_RUN, CREEK, PHASE2_TRAILS, TUNNEL, TRESTLE, COCOA_CABIN, polylineDistance,
} from './phase2-config.js';

// Phase two world layer: the Aurora Snow Hill in the west, its sled run, trails,
// viewing deck, snow hill hut, the frozen creek, and a few warm signs on the way.
// The railway tunnel and trestle live in train.js because they follow the track curve.
export function createPhase2({ scene, surfaceHeight, coast, obstacles, materials, pineBatch, isSmallScreen = false }) {
  const { snowMat, woodMat, rockMat } = materials;
  let seed = 20261229;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const mat = (color, roughness = 0.9, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...extra });

  const glow = (() => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 128;
    const ctx = canvas.getContext('2d');
    const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.25, 'rgba(255,255,255,0.6)');
    g.addColorStop(0.62, 'rgba(255,255,255,0.14)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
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

  const bulbPositions = [];
  const bulbColors = [];
  const tint = new THREE.Color();
  const BULB_COLORS = ['#d9c8ff', '#fff1d6', '#ffd38a', '#b4e8d6', '#ffc8a0'];
  function addBulb(x, y, z, color = '#fff1d6') {
    bulbPositions.push(x, y, z);
    tint.set(color);
    bulbColors.push(tint.r, tint.g, tint.b);
  }

  const reserved = [];
  const pathSamples = [];

  function addCircleReserved(x, z, r) {
    reserved.push([x, z, r]);
  }
  for (const [x, z] of CREEK) addCircleReserved(x, z, 0.6);

  function box(parent, w, h, d, material, x, y, z, cast = true) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
    mesh.position.set(x, y, z);
    mesh.castShadow = cast;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }
  function cylinder(parent, rTop, rBottom, h, material, x, y, z, cast = true, seg = 8) {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBottom, h, seg), material);
    mesh.position.set(x, y, z);
    mesh.castShadow = cast;
    parent.add(mesh);
    return mesh;
  }

  // ------------------------------------------------------------------ Trails
  const pathMat = mat('#c5bda9', 1);
  const trailCurves = [];
  for (const tr of PHASE2_TRAILS) {
    const points = tr.pts.map(([x, z]) => new THREE.Vector3(x, surfaceHeight(x, z) + 0.035, z));
    const curve = new THREE.CatmullRomCurve3(points, tr.closed, 'centripetal', 0.5);
    trailCurves.push(curve);
    const mesh = new THREE.Mesh(
      new THREE.TubeGeometry(curve, Math.max(70, points.length * 18), 0.075, 6, tr.closed),
      pathMat,
    );
    mesh.receiveShadow = true;
    scene.add(mesh);
    for (const p of curve.getPoints(56)) pathSamples.push({ x: p.x, z: p.z });
  }
  function trailDist(x, z) {
    let d = Infinity;
    for (const tr of PHASE2_TRAILS) d = Math.min(d, polylineDistance(x, z, tr.pts));
    return d;
  }
  function canPlaceAt(x, z, margin = 0.7) {
    if (trailDist(x, z) < margin) return false;
    if (polylineDistance(x, z, SLED_RUN) < margin + 0.08) return false;
    if (polylineDistance(x, z, CREEK) < 0.85) return false;
    if (Math.hypot(x - HUT.x, z - HUT.z) < 1.35) return false;
    if (Math.hypot(x - SUMMIT.x, z - SUMMIT.z) < 1.1) return false;
    if (Math.hypot(x - (-5.65), z - 3.05) < 1.15) return false;
    return true;
  }

  // ------------------------------------------------------------------ Trail lanterns (lavender light)
  const lanternGlassLav = new THREE.MeshStandardMaterial({
    color: '#efe8ff', emissive: '#b696ff', emissiveIntensity: 2.4, roughness: 0.35,
  });
  const hatMat = mat('#1c202a', 0.9);
  function addLamp(spot) {
    const baseY = surfaceHeight(spot.x, spot.z);
    const group = new THREE.Group();
    group.position.set(spot.x, baseY, spot.z);
    scene.add(group);
    cylinder(group, 0.11, 0.16, 0.1, rockMat, 0, 0.05, 0, true, 8);
    cylinder(group, 0.035, 0.055, 1.35, woodMat, 0, 0.75, 0, true, 7);
    box(group, 0.22, 0.03, 0.03, woodMat, 0.06, 1.4, 0, false);
    box(group, 0.15, 0.18, 0.15, lanternGlassLav, 0.17, 1.27, 0, false);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.12, 4), hatMat);
    cap.position.set(0.17, 1.43, 0);
    cap.rotation.y = Math.PI / 4;
    cap.castShadow = true;
    group.add(cap);
    const snow = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), snowMat);
    snow.scale.y = 0.3;
    snow.position.set(0.17, 1.48, 0);
    group.add(snow);
    addHalo(group, '#c7b2ff', 0.9, 0.3, 0.17, 1.27, 0);
    addBulb(spot.x + 0.12, baseY + 1.28, spot.z - 0.09, '#e7dcff');
    addBulb(spot.x + 0.23, baseY + 1.27, spot.z + 0.08, '#d4c8ff');
    obstacles.push({ x: spot.x, z: spot.z, radius: 0.2, top: baseY + 1.62 });
    addCircleReserved(spot.x, spot.z, 0.72);
  }
  function lampOnTrail(index, t, side) {
    const curve = trailCurves[index];
    const p = curve.getPointAt(t);
    const tg = curve.getTangentAt(t);
    const len = Math.hypot(tg.x, tg.z) || 1;
    return { x: p.x - tg.z / len * 0.56 * side, z: p.z + tg.x / len * 0.56 * side };
  }
  for (const [index, t, side] of [[0, 0.56, 1], [1, 0.24, -1], [1, 0.6, 1], [2, 0.55, 1], [3, 0.54, -1]]) {
    addLamp(lampOnTrail(index, t, side));
  }

  // ------------------------------------------------------------------ Sled run ribbon + pennants
  const ribbonMat = new THREE.MeshStandardMaterial({
    color: '#dfeef6', roughness: 0.62, metalness: 0.04, emissive: '#223e53', emissiveIntensity: 0.12,
    side: THREE.DoubleSide,
  });
  function ribbonGeometry(points, halfWidth, yLift = 0.05, segments = 52) {
    const curve = new THREE.CatmullRomCurve3(points.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal', 0.5);
    const positions = [];
    const indices = [];
    for (let i = 0; i <= segments; i++) {
      const u = i / segments;
      const p = curve.getPointAt(u);
      const t = curve.getTangentAt(u);
      const len = Math.hypot(t.x, t.z) || 1;
      const nx = -t.z / len, nz = t.x / len;
      for (const side of [-1, 1]) {
        const x = p.x + nx * halfWidth * side;
        const z = p.z + nz * halfWidth * side;
        positions.push(x, surfaceHeight(x, z) + yLift, z);
      }
    }
    for (let i = 0; i < segments; i++) {
      const a = i * 2, b = a + 1, c = a + 2, d = a + 3;
      indices.push(a, c, b, b, c, d);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    return geometry;
  }
  const sledRunCurve = new THREE.CatmullRomCurve3(SLED_RUN.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal', 0.5);
  const sledRibbon = new THREE.Mesh(ribbonGeometry(SLED_RUN, 0.62, 0.05), ribbonMat);
  sledRibbon.receiveShadow = true;
  scene.add(sledRibbon);
  // soft blue center track on the run
  {
    const pts = [];
    for (let i = 0; i <= 36; i++) {
      const p = sledRunCurve.getPointAt(i / 36);
      pts.push(new THREE.Vector3(p.x, surfaceHeight(p.x, p.z) + 0.06, p.z));
    }
    const centerLine = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(pts),
      new THREE.LineBasicMaterial({ color: '#a5c9df', transparent: true, opacity: 0.55 }),
    );
    scene.add(centerLine);
  }
  // pennants along both sides of the run
  const flagPoleMat = woodMat;
  const flagMat = mat('#f0b25e', 0.7, { emissive: '#6a3b10', emissiveIntensity: 0.25 });
  for (const t of [0.16, 0.38, 0.62, 0.86]) {
    const p = sledRunCurve.getPointAt(t);
    const tg = sledRunCurve.getTangentAt(t).normalize();
    const nx = -tg.z, nz = tg.x;
    for (const side of [-1, 1]) {
      const fx = p.x + nx * 0.78 * side, fz = p.z + nz * 0.78 * side;
      const baseY = surfaceHeight(fx, fz);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.035, 0.48, 6), flagPoleMat);
      pole.position.set(fx, baseY + 0.24, fz);
      pole.castShadow = true;
      scene.add(pole);
      const flag = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.1, 0.02), flagMat);
      flag.position.set(fx + nx * 0.07 * side, baseY + 0.41, fz + nz * 0.07 * side);
      flag.rotation.y = Math.atan2(tg.x, tg.z);
      flag.castShadow = true;
      scene.add(flag);
      addBulb(fx, baseY + 0.5, fz, '#ffd38a');
    }
  }

  // ------------------------------------------------------------------ Summit viewing deck
  {
    const baseY = surfaceHeight(SUMMIT.x, SUMMIT.z);
    const deck = new THREE.Group();
    deck.position.set(SUMMIT.x, baseY, SUMMIT.z);
    scene.add(deck);
    const deckWood = mat('#7d5a40', 0.86);
    const deckLight = mat('#9b7654', 0.84);
    const deckSnow = snowMat;
    cylinder(deck, 0.95, 1.2, 0.6, rockMat, 0, -0.34, 0, true, 16);
    cylinder(deck, 1.08, 1.1, 0.3, deckWood, 0, -0.06, 0, true, 24);
    cylinder(deck, 1.02, 1.02, 0.035, deckLight, 0, 0.105, 0, false, 24);
    const snowRim = new THREE.Mesh(new THREE.TorusGeometry(1.02, 0.045, 6, 30), deckSnow);
    snowRim.rotation.x = Math.PI / 2;
    snowRim.position.y = 0.13;
    deck.add(snowRim);
    // small posts with lanterns; leave openings toward the trail (east) and run (south)
    for (const a of [0.78, 1.45, 2.7, 3.68, 4.66, 5.46]) {
      const px = Math.cos(a) * 0.94, pz = Math.sin(a) * 0.94;
      cylinder(deck, 0.04, 0.055, 0.7, deckWood, px, 0.46, pz, true, 7);
      const capSnow = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 6), snowMat);
      capSnow.scale.y = 0.42;
      capSnow.position.set(px, 0.84, pz);
      deck.add(capSnow);
      addCircleReserved(SUMMIT.x + px, SUMMIT.z + pz, 0.25);
      obstacles.push({ x: SUMMIT.x + px, z: SUMMIT.z + pz, radius: 0.06, top: baseY + 0.9 });
      if (a === 0.78 || a === 3.68) {
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 6), new THREE.MeshStandardMaterial({
          color: '#f2eaff', emissive: '#c4a4ff', emissiveIntensity: 2.4, roughness: 0.3,
        }));
        bulb.position.set(px, 1.02, pz);
        deck.add(bulb);
        addHalo(deck, '#c7b2ff', 0.8, 0.34, px, 1.02, pz);
        addBulb(SUMMIT.x + px, baseY + 1.04, SUMMIT.z + pz, '#e7dcff');
      }
    }
    // telescope on a tripod near the east edge of the deck
    const scope = new THREE.Group();
    scope.position.set(0.24, 0.12, 0.12);
    deck.add(scope);
    const tripodMat = mat('#4b3527', 0.86);
    for (let i = 0; i < 3; i++) {
      const a = i / 3 * Math.PI * 2 + 0.3;
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.028, 0.95, 6), tripodMat);
      leg.position.set(Math.cos(a) * 0.16, 0.44, Math.sin(a) * 0.16);
      leg.rotation.z = Math.cos(a) * 0.28;
      leg.rotation.x = -Math.sin(a) * 0.28;
      leg.castShadow = true;
      scope.add(leg);
    }
    const brass = new THREE.MeshStandardMaterial({ color: '#d9b36e', roughness: 0.32, metalness: 0.66, emissive: '#4a3114', emissiveIntensity: 0.2 });
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.095, 0.86, 12), brass);
    tube.position.set(0, 1.06, 0.02);
    tube.rotation.set(1.05, 0.45, 0.12);
    tube.castShadow = true;
    scope.add(tube);
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.074, 0.074, 0.025, 12), new THREE.MeshStandardMaterial({
      color: '#bfe3f4', emissive: '#6aa7c7', emissiveIntensity: 0.7, roughness: 0.2, metalness: 0.4,
    }));
    lens.position.set(Math.sin(0.12) * 0.42 + 0.12, 1.06 + Math.cos(1.05) * 0.4, 0.02 - Math.sin(1.05) * 0.28);
    lens.rotation.copy(tube.rotation);
    scope.add(lens);
    obstacles.push({ x: SUMMIT.x + 0.24, z: SUMMIT.z + 0.12, radius: 0.34, top: baseY + 1.55 });
    addCircleReserved(SUMMIT.x + 0.24, SUMMIT.z + 0.12, 0.55);
    // a small hand-painted \"LOOKOUT\" plank on the deck rim
  }

  // ------------------------------------------------------------------ Hill hut (F3)
  function makeHutSignTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 720;
    canvas.height = 200;
    const c = canvas.getContext('2d');
    c.fillStyle = '#163a34';
    c.fillRect(0, 0, canvas.width, canvas.height);
    c.strokeStyle = '#e6bf7a';
    c.lineWidth = 8;
    c.strokeRect(10, 10, canvas.width - 20, canvas.height - 20);
    c.strokeStyle = 'rgba(230,191,122,0.35)';
    c.lineWidth = 2;
    c.strokeRect(24, 24, canvas.width - 48, canvas.height - 48);
    c.textAlign = 'center';
    c.fillStyle = '#f8ebd1';
    c.font = '700 62px Georgia, "Times New Roman", serif';
    c.fillText('SNOW HILL HUT', 360, 106);
    c.fillStyle = '#d6b071';
    c.font = '600 30px Georgia, "Noto Serif SC", serif';
    c.fillText('雪 丘 小 屋  ·  SLED & SHELTER', 360, 154);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    return texture;
  }
  {
    const baseY = surfaceHeight(HUT.x, HUT.z) + 0.03;
    const group = new THREE.Group();
    group.position.set(HUT.x, baseY, HUT.z);
    group.rotation.y = HUT.yaw;
    scene.add(group);
    const wallGreen = mat('#355846', 0.86);
    const greenDark = mat('#264235', 0.88);
    const roofRed = mat('#8f3339', 0.74);
    const cream = mat('#efe2c8', 0.82);
    const windowMat = new THREE.MeshStandardMaterial({ color: '#ffd997', emissive: '#ffb357', emissiveIntensity: 2.7, roughness: 0.28 });
    const doorMat = mat('#2b2624', 0.86);
    const stone = mat('#665850', 0.92);
    box(group, 1.68, 0.16, 1.3, rockMat, 0, 0.06, 0);
    box(group, 1.46, 0.94, 1.14, wallGreen, 0, 0.65, 0);
    box(group, 1.5, 0.06, 1.18, cream, 0, 0.22, 0, false);
    box(group, 1.5, 0.045, 1.18, cream, 0, 1.12, 0, false);
    const roofAngle = Math.atan2(0.52, 0.72);
    for (const side of [-1, 1]) {
      const slab = box(group, 1.0, 0.1, 1.34, roofRed, side * 0.38, 1.32, 0);
      slab.rotation.z = -side * roofAngle;
      const snow = box(group, 0.96, 0.06, 1.35, snowMat, side * 0.38, 1.39, 0, false);
      snow.rotation.z = -side * roofAngle;
    }
    box(group, 0.12, 0.07, 1.38, cream, 0, 1.6, 0, false);
    box(group, 0.2, 0.48, 0.22, stone, 0.38, 1.46, -0.22);
    box(group, 0.26, 0.07, 0.28, snowMat, 0.38, 1.73, -0.22, false);
    // door, wreath and windows
    box(group, 0.3, 0.56, 0.055, doorMat, 0, 0.51, 0.59);
    const wreath = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.028, 6, 14), greenDark);
    wreath.position.set(0, 0.58, 0.63);
    group.add(wreath);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 6), new THREE.MeshStandardMaterial({ color: '#e7be72', roughness: 0.3, metalness: 0.6 }));
    knob.position.set(0.095, 0.5, 0.64);
    group.add(knob);
    for (const wx of [-0.43, 0.43]) {
      box(group, 0.22, 0.24, 0.045, windowMat, wx, 0.68, 0.59, false);
      box(group, 0.03, 0.26, 0.06, woodMat, wx, 0.68, 0.605, false);
      box(group, 0.26, 0.03, 0.06, woodMat, wx, 0.68, 0.605, false);
    }
    // sign above the door
    box(group, 1.04, 0.29, 0.06, woodMat, 0, 1.0, 0.605);
    const signTex = makeHutSignTexture();
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(0.99, 0.25),
      new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.78, emissive: '#ffffff', emissiveMap: signTex, emissiveIntensity: 0.34 }),
    );
    sign.position.set(0, 1.0, 0.64);
    group.add(sign);
    box(group, 0.54, 0.08, 0.33, rockMat, 0, 0.035, 0.77);
    // door lantern
    box(group, 0.11, 0.15, 0.11, new THREE.MeshBasicMaterial({ color: '#ffd794' }), -0.63, 0.86, 0.62, false);
    box(group, 0.14, 0.04, 0.14, hatMat, -0.63, 0.97, 0.62, false);
    addHalo(group, '#ffbc6d', 0.9, 0.32, -0.63, 0.86, 0.67);
    addBulb(HUT.x + Math.cos(HUT.yaw) * -0.63 + Math.sin(HUT.yaw) * 0.7, baseY + 0.87, HUT.z - Math.sin(HUT.yaw) * -0.63 + Math.cos(HUT.yaw) * 0.7, '#ffe0a0');
    // snow drifts and a sled leaning on the east wall
    for (const [px, pz, sc, rot] of [[-0.65, 0.68, 0.24, 0.3], [0.72, 0.72, 0.22, 1.1], [0.92, -0.18, 0.2, 2.2]]) {
      const drift = new THREE.Mesh(new THREE.DodecahedronGeometry(sc, 0), snowMat);
      drift.position.set(px, 0.08, pz);
      drift.scale.y = 0.3;
      drift.rotation.y = rot;
      group.add(drift);
    }
    const sled = new THREE.Group();
    sled.position.set(0.92, 0.04, 0.05);
    sled.rotation.set(0.06, 0.22, -0.16);
    group.add(sled);
    for (const sx of [-0.17, 0.17]) {
      box(sled, 0.045, 0.06, 1.05, woodMat, sx, 0.06, 0.1);
      const curl = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.028, 6, 10, Math.PI * 1.1), woodMat);
      curl.position.set(sx, 0.17, -0.45);
      curl.rotation.set(Math.PI / 2, 0, 0);
      curl.castShadow = true;
      sled.add(curl);
    }
    for (const sz of [-0.26, 0.02, 0.3, 0.54]) box(sled, 0.42, 0.035, 0.1, mat('#a2623d', 0.8), 0, 0.15, sz, false);
    obstacles.push({ x: HUT.x, z: HUT.z, radius: 0.92, top: baseY + 1.85 });
    addCircleReserved(HUT.x, HUT.z, 1.65);
  }

  // ------------------------------------------------------------------ Hot cocoa cabin plaque (F2)
  function makeCocoaSignTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 480;
    canvas.height = 150;
    const c = canvas.getContext('2d');
    c.fillStyle = '#482b1d';
    c.fillRect(0, 0, canvas.width, canvas.height);
    c.strokeStyle = '#e8bf7b';
    c.lineWidth = 6;
    c.strokeRect(8, 8, canvas.width - 16, canvas.height - 16);
    c.textAlign = 'center';
    c.fillStyle = '#f8e7c9';
    c.font = '700 62px Georgia, "Times New Roman", serif';
    c.fillText('HOT COCOA', 240, 82);
    c.fillStyle = '#dcb074';
    c.font = '600 28px Georgia, "Noto Serif SC", serif';
    c.fillText('暖 手 热 可 可', 240, 122);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    return texture;
  }
  {
    const baseY = surfaceHeight(COCOA_CABIN.x, COCOA_CABIN.z) + 0.03;
    const group = new THREE.Group();
    group.position.set(COCOA_CABIN.x, baseY, COCOA_CABIN.z);
    group.rotation.y = COCOA_CABIN.yaw;
    group.scale.setScalar(COCOA_CABIN.scale);
    scene.add(group);
    box(group, 0.6, 0.21, 0.035, mat('#5c3b26', 0.85), 0.03, 0.76, 0.585);
    const tex = makeCocoaSignTexture();
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(0.55, 0.18),
      new THREE.MeshStandardMaterial({ map: tex, roughness: 0.76, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: 0.28 }),
    );
    sign.position.set(0.03, 0.76, 0.607);
    group.add(sign);
    addHalo(group, '#ffbc6d', 0.8, 0.26, -0.62, 0.62, 0.68);
    // two tiny mugs on the window sill
    const mugMat = mat('#f1e6d2', 0.7);
    for (const wx of [-0.38, 0.38]) {
      const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.03, 0.07, 8), mugMat);
      mug.position.set(wx + 0.07, 0.36, 0.585);
      group.add(mug);
    }
  }

  // (The frozen creek itself is painted with terrain vertex colours in main.js.)

  // ------------------------------------------------------------------ A few small pines around the hill
  let pinesAdded = 0;
  for (let tries = 0; tries < 140 && pinesAdded < 5; tries++) {
    const angle = rand() * Math.PI * 2;
    const rr = 0.68 + rand() * 0.34;
    const x = HILL.x + Math.cos(angle) * HILL.rx * rr;
    const z = HILL.z + Math.sin(angle) * HILL.rz * rr;
    const r = Math.hypot(x, z);
    const coastR = coast(Math.atan2(z, x));
    if (r > coastR - 2.45 || r > coastR * 0.9) continue;
    if (!canPlaceAt(x, z, 0.82)) continue;
    if (Math.hypot(x - SUMMIT.x, z - SUMMIT.z) < 1.5) continue;
    const y = surfaceHeight(x, z);
    if (y < 0.1) continue;
    const scale = 0.78 + rand() * 0.34;
    pineBatch.add(x, y, z, scale, rand() * Math.PI * 2, 0.86 + rand() * 0.12);
    obstacles.push({ x, z, radius: 0.29 * scale, top: y + 2.12 * scale });
    pinesAdded++;
  }

  // ------------------------------------------------------------------ Final reserves
  addCircleReserved(HILL.x, HILL.z, 3.12);
  addCircleReserved(HUT.x, HUT.z, 1.65);
  addCircleReserved(-5.65, 3.05, 1.2);
  const tunnelCenter = { x: Math.cos(TUNNEL.angle) * (coast(TUNNEL.angle) - 1.32), z: Math.sin(TUNNEL.angle) * (coast(TUNNEL.angle) - 1.32) };
  const trestleCenter = { x: Math.cos(TRESTLE.angle) * (coast(TRESTLE.angle) - 1.32), z: Math.sin(TRESTLE.angle) * (coast(TRESTLE.angle) - 1.32) };
  addCircleReserved(tunnelCenter.x, tunnelCenter.z, 2.05);
  addCircleReserved(trestleCenter.x, trestleCenter.z, 1.35);

  // ------------------------------------------------------------------ Bulb points + animation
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

  function update(t) {
    bulbMaterial.opacity = 0.76 + 0.18 * Math.sin(t * 2.3 + 0.4);
    for (let i = 0; i < halos.length; i++) {
      const halo = halos[i];
      halo.material.opacity = halo.userData.baseOpacity * (0.84 + 0.16 * Math.sin(t * 1.8 + i * 1.4));
    }
  }

  return { reserved, pathSamples, update };
}
