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
      const px = Math.cos(a) * 116 / 123.4, pz = Math.sin(a) * 0.94;
    }
  }
}
