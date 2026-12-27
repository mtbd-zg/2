import * as THREE from 'three';
import { TRESTLE, TUNNEL } from './phase2-config.js';

const wrap01 = value => ((value % 1) + 1) % 1;

// A little Christmas train that runs a full loop along the coast, with a station
// near the village. The track, train and steam are all lightweight: sleepers are
// instanced, the rails are two tubes, and the whole train is only three small groups.
export function createTrain({ scene, terrain, coast, obstacles, materials, isSmallScreen = false, canvas = null, onCue = null }) {
  const cue = typeof onCue === 'function' ? onCue : () => {};
  const { snowMat, woodMat } = materials;
  const STATION_ANGLE = 1.0;
  const TRACK_INSET = 1.32;
  const stationDwell = 4.2;
  const cruise = 1.85;

  // ---- Track centre line: a smooth loop that follows the island's real coastline -------------
  const SAMPLE_COUNT = 150;
  const raw = [];
  // The bridge deck must stay at bank height, ignoring the creek carved below it.
  let bankYSum = 0;
  for (const da of [-0.16, 0.16]) {
    const a = TRESTLE.angle + da;
    const r = coast(a) - TRACK_INSET;
    bankYSum += terrain(Math.cos(a) * r, Math.sin(a) * r) + 0.16;
  }
  const bridgeY = bankYSum / 2;
  for (let i = 0; i < SAMPLE_COUNT; i++) {
    const angle = STATION_ANGLE + (i / SAMPLE_COUNT) * Math.PI * 2;
    const radius = coast(angle) - TRACK_INSET;
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    let y = terrain(x, z) + 0.16;
    const delta = Math.atan2(Math.sin(angle - TRESTLE.angle), Math.cos(angle - TRESTLE.angle));
    if (Math.abs(delta) < TRESTLE.half + 0.025) y = bridgeY;
    raw.push({ x, z, y });
  }
  for (let pass = 0; pass < 2; pass++) {
    const smoothed = raw.map((point, index) => {
      let total = 0;
      for (let k = -2; k <= 2; k++) total += raw[(index + k + SAMPLE_COUNT) % SAMPLE_COUNT].y;
      return total / 5;
    });
    raw.forEach((point, index) => { point.y = smoothed[index]; });
  }
  const curve = new THREE.CatmullRomCurve3(raw.map(p => new THREE.Vector3(p.x, p.y, p.z)), true, 'centripetal', 0.5);
  curve.arcLengthDivisions = 1400;
  curve.updateArcLengths();
  const trackLength = curve.getLength();

  // ---- Station geometry on the inland side of the loop ---------------------------------------
  const p0 = curve.getPointAt(0);
  const t0 = curve.getTangentAt(0).setY(0).normalize();
  const radial = new THREE.Vector2(p0.x, p0.z).normalize();
  const inward = radial.clone().negate();
  const platformCenter = { x: p0.x + inward.x * 0.78, z: p0.z + inward.y * 0.78 };
  const baseY = p0.y - 0.16;
  const ground = { x: platformCenter.x + inward.x * 0.64, z: platformCenter.z + inward.y * 0.64 };
  // Alighting faces along the platform (local -z) into open snow, with the camera behind on the inland side.
  const stationYaw = Math.atan2(t0.x, t0.z);

  const stationGroup = new THREE.Group();
  stationGroup.position.set(platformCenter.x, baseY, platformCenter.z);
  stationGroup.rotation.y = Math.atan2(t0.x, t0.z);
  scene.add(stationGroup);
  stationGroup.updateMatrixWorld(true);

  const stationWood = new THREE.MeshStandardMaterial({ color: '#6f4b39', roughness: 0.88 });
  const stationRoof = new THREE.MeshStandardMaterial({ color: '#8f3339', roughness: 0.74 });
  const stationCream = new THREE.MeshStandardMaterial({ color: '#efe2c8', roughness: 0.82 });
  const stationMetal = new THREE.MeshStandardMaterial({ color: '#29313c', roughness: 0.45, metalness: 0.45 });
  const stationGlow = new THREE.MeshStandardMaterial({ color: '#ffd896', emissive: '#ffb258', emissiveIntensity: 2.6, roughness: 0.35 });

  function box(parent, w, h, d, material, x, y, z, cast = true) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
    mesh.position.set(x, y, z);
    mesh.castShadow = cast;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }
  function cylinder(parent, rTop, rBottom, height, material, x, y, z, cast = true, segments = 10) {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBottom, height, segments), material);
    mesh.position.set(x, y, z);
    mesh.castShadow = cast;
    parent.add(mesh);
    return mesh;
  }

  function makeStationSignTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 256;
    const context = canvas.getContext('2d');
    context.fillStyle = '#13293a';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.strokeStyle = '#e6bf7a';
    context.lineWidth = 10;
    context.strokeRect(12, 12, canvas.width - 24, canvas.height - 24);
    context.strokeStyle = 'rgba(230,191,122,0.35)';
    context.lineWidth = 2;
    context.strokeRect(28, 28, canvas.width - 56, canvas.height - 56);
    context.textAlign = 'center';
    context.fillStyle = '#f8ebd1';
    context.font = '700 72px Georgia, "Times New Roman", serif';
    context.fillText('CHRISTMAS STATION', 512, 122);
    context.fillStyle = '#d6b071';
    context.font = '600 38px Georgia, "Noto Serif SC", serif';
    context.fillText('圣诞站  ·  POLAR STAR LINE', 512, 186);
    context.fillStyle = '#f4d18c';
    for (const side of [-1, 1]) {
      let path = new Path2D();
      for (let i = 0; i < 10; i++) {
        const radius = i % 2 === 0 ? 27 : 11;
        const angle = -Math.PI / 2 + i * Math.PI / 5;
        const px = 512 + side * 405 + Math.cos(angle) * radius;
        const py = 128 + Math.sin(angle) * radius;
        if (i === 0) path.moveTo(px, py);
        else path.lineTo(px, py);
      }
      path.closePath();
      context.fill(path);
    }
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    return texture;
  }

  function glowTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 128;
    const context = canvas.getContext('2d');
    const gradient = context.createRadialGradient(64, 64, 0, 64, 64, 64);
    gradient.addColorStop(0, 'rgba(255,255,255,1)');
    gradient.addColorStop(0.28, 'rgba(255,255,255,0.6)');
    gradient.addColorStop(0.65, 'rgba(255,255,255,0.14)');
    gradient.addColorStop(1, 'rgba(255,255,255,0)');
    context.fillStyle = gradient;
    context.fillRect(0, 0, 128, 128);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  }
  const glow = glowTexture();
  function halo(parent, x, y, z, scale, opacity = 0.3, color = '#ffc47d') {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glow, color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    sprite.position.set(x, y, z);
    sprite.scale.setScalar(scale);
    parent.add(sprite);
    return sprite;
  }

  // Platform deck, base and canopy.
  box(stationGroup, 0.72, 0.22, 2.78, stationMetal, 0, 0.11, 0, false);
  box(stationGroup, 0.68, 0.10, 2.70, stationWood, 0, 0.23, 0);
  box(stationGroup, 0.64, 0.02, 2.5, snowMat, -0.06, 0.292, 0, false);
  for (const z of [-0.95, 0, 0.95]) {
    box(stationGroup, 0.1, 0.025, 2.76, stationMetal, 0.3, 0.295, z, false);
  }
  const canopyPosts = [[-0.27, -1.18], [-0.27, 1.18], [0.01, -1.18], [0.01, 1.18]];
  for (const [px, pz] of canopyPosts) {
    box(stationGroup, 0.075, 1.9, 0.075, stationWood, px, 1.23, pz);
    box(stationGroup, 0.11, 0.06, 0.11, stationMetal, px, 0.33, pz, false);
  }
  const roofSlope = 0.34;
  for (const side of [-1, 1]) {
    const slab = box(stationGroup, 0.52, 0.08, 2.62, stationRoof, side * 0.19, 2.26, 0);
    slab.rotation.z = -side * roofSlope;
    const snow = box(stationGroup, 0.48, 0.035, 2.58, snowMat, side * 0.19, 2.318, 0, false);
    snow.rotation.z = -side * roofSlope;
  }
  box(stationGroup, 0.08, 0.08, 2.68, stationCream, 0, 2.42, 0, false);
  // Warm little lanterns hanging under the canopy.
  for (const z of [-0.72, 0.72]) {
    cylinder(stationGroup, 0.012, 0.012, 0.18, stationMetal, -0.16, 2.03, z, false, 6);
    box(stationGroup, 0.12, 0.15, 0.12, stationGlow, -0.16, 1.89, z, false);
    halo(stationGroup, -0.16, 1.89, z, 0.95, 0.32);
  }
  // A small bench for waiting passengers.
  box(stationGroup, 0.2, 0.05, 1.0, stationWood, -0.16, 0.64, -0.12);
  box(stationGroup, 0.05, 0.3, 1.0, stationWood, -0.04, 0.8, -0.12);
  for (const z of [-0.5, 0.26]) box(stationGroup, 0.17, 0.3, 0.06, stationMetal, -0.16, 0.45, z, false);

  // The station sign faces the island so it can be read from the path.
  const signGroup = new THREE.Group();
  signGroup.position.set(-1.35, 0, 0.35);
  signGroup.rotation.y = -Math.PI / 2;
  stationGroup.add(signGroup);
  for (const side of [-1, 1]) {
    cylinder(signGroup, 0.045, 0.055, 1.72, stationWood, side * 0.5, 0.86, 0, true, 8);
  }
  const signTexture = makeStationSignTexture();
  const signFace = new THREE.Mesh(
    new THREE.PlaneGeometry(1.36, 0.34),
    new THREE.MeshStandardMaterial({
      map: signTexture, roughness: 0.78, emissive: '#ffffff', emissiveMap: signTexture, emissiveIntensity: 0.32, side: THREE.DoubleSide,
    }),
  );
  signFace.position.set(0, 1.42, 0.032);
  signGroup.add(signFace);
  box(signGroup, 1.42, 0.42, 0.05, stationWood, 0, 1.42, 0);
  const signSnow = box(signGroup, 1.36, 0.04, 0.08, snowMat, 0, 1.655, 0, false);
  signSnow.rotation.z = 0.012;
  halo(signGroup, 0, 1.42, 0.12, 1.4, 0.14, '#ffdda0');

  // Station collisions: the platform itself and the sign posts are solid.
  obstacles.push({ x: platformCenter.x, z: platformCenter.z, radius: 0.36, top: baseY + 2.35 });
  const signWorld = stationGroup.localToWorld(new THREE.Vector3(-1.35, 0, 0.35));
  obstacles.push({ x: signWorld.x, z: signWorld.z, radius: 0.26, top: baseY + 1.75 });
  for (const [postX, postZ] of canopyPosts) {
    const postWorld = stationGroup.localToWorld(new THREE.Vector3(postX, 0, postZ));
    obstacles.push({ x: postWorld.x, z: postWorld.z, radius: 0.05, top: baseY + 2.3 });
  }

  // ---- Ballast, sleepers and rails ------------------------------------------------------------
  const ballastSegments = 210;
  const ballastPositions = [];
  const ballastIndices = [];
  for (let i = 0; i <= ballastSegments; i++) {
    const u = i / ballastSegments;
    const p = curve.getPointAt(u);
    const t = curve.getTangentAt(u);
    const nx = -t.z, nz = t.x;
    const length = Math.hypot(nx, nz) || 1;
    const ox = nx / length * 0.37, oz = nz / length * 0.37;
    ballastPositions.push(p.x + ox, p.y - 0.13, p.z + oz, p.x - ox, p.y - 0.13, p.z - oz);
  }
  for (let i = 0; i < ballastSegments; i++) {
    const a = i * 2, b = a + 1, c = a + 2, d = a + 3;
    ballastIndices.push(a, c, b, b, c, d);
  }
  const ballastGeometry = new THREE.BufferGeometry();
  ballastGeometry.setAttribute('position', new THREE.Float32BufferAttribute(ballastPositions, 3));
  ballastGeometry.setIndex(ballastIndices);
  ballastGeometry.computeVertexNormals();
  const ballast = new THREE.Mesh(ballastGeometry, new THREE.MeshStandardMaterial({ color: '#3e4a55', roughness: 0.96, side: THREE.DoubleSide }));
  ballast.receiveShadow = true;
  scene.add(ballast);

  const sleeperCount = Math.round(trackLength / 0.42);
  const sleeperGeo = new THREE.BoxGeometry(0.62, 0.055, 0.14);
  const sleeperMat = new THREE.MeshStandardMaterial({ color: '#4b362a', roughness: 0.92 });
  const sleepers = new THREE.InstancedMesh(sleeperGeo, sleeperMat, sleeperCount);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < sleeperCount; i++) {
    const u = i / sleeperCount;
    const p = curve.getPointAt(u);
    const t = curve.getTangentAt(u);
    dummy.position.set(p.x, p.y - 0.06, p.z);
    dummy.rotation.set(0, Math.atan2(t.x, t.z), 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    sleepers.setMatrixAt(i, dummy.matrix);
  }
  sleepers.instanceMatrix.needsUpdate = true;
  sleepers.frustumCulled = false;
  sleepers.receiveShadow = true;
  scene.add(sleepers);

  const railMat = new THREE.MeshStandardMaterial({ color: '#b9c4cf', roughness: 0.3, metalness: 0.72 });
  for (const side of [-1, 1]) {
    const railPoints = [];
    const railSamples = 170;
    for (let i = 0; i < railSamples; i++) {
      const u = i / railSamples;
      const p = curve.getPointAt(u);
      const t = curve.getTangentAt(u);
      const nx = -t.z, nz = t.x;
      const length = Math.hypot(nx, nz) || 1;
      railPoints.push(new THREE.Vector3(
        p.x + nx / length * 0.21 * side,
        p.y - 0.02,
        p.z + nz / length * 0.21 * side,
      ));
    }
    const railCurve = new THREE.CatmullRomCurve3(railPoints, true, 'centripetal', 0.5);
    const rail = new THREE.Mesh(new THREE.TubeGeometry(railCurve, 240, 0.03, 5, true), railMat);
    scene.add(rail);
  }

  // ---- Trestle over the frozen creek + snow tunnel over the northern track ------------------
  function findUForAngle(angle) {
    const r = coast(angle) - TRACK_INSET;
    const tx = Math.cos(angle) * r, tz = Math.sin(angle) * r;
    let best = 0, bestD = Infinity;
    for (let i = 0; i <= 480; i++) {
      const u = i / 480;
      const p = curve.getPointAt(u);
      const d = (p.x - tx) * (p.x - tx) + (p.z - tz) * (p.z - tz);
      if (d < bestD) { bestD = d; best = u; }
    }
    return best;
  }
  function ribbonAlongTrack(u0, u1, segments, halfWidth, yOffset, material) {
    const positions = [], indices = [];
    for (let i = 0; i <= segments; i++) {
      const u = u0 + (u1 - u0) * (i / segments);
      const p = curve.getPointAt(u);
      const t = curve.getTangentAt(u);
      const nx = -t.z, nz = t.x;
      const len = Math.hypot(nx, nz) || 1;
      for (const side of [-1, 1]) {
        positions.push(p.x + nx / len * halfWidth * side, p.y + yOffset, p.z + nz / len * halfWidth * side);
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
    const mesh = new THREE.Mesh(geometry, material);
    mesh.receiveShadow = true;
    scene.add(mesh);
    return mesh;
  }

  const uTrestleStart = findUForAngle(TRESTLE.angle - TRESTLE.half);
  const uTrestleEnd = findUForAngle(TRESTLE.angle + TRESTLE.half);
  const bridgeWood = new THREE.MeshStandardMaterial({ color: '#7c5539', roughness: 0.86, side: THREE.DoubleSide });
  const bridgeWoodDark = new THREE.MeshStandardMaterial({ color: '#503524', roughness: 0.9 });
  ribbonAlongTrack(uTrestleStart, uTrestleEnd, 14, 0.57, -0.095, bridgeWood);
  // little timber trestle bents under the deck
  {
    const bentCount = 4;
    const bentFoot = 0.5;
    for (let b = 0; b < bentCount; b++) {
      const u = uTrestleStart + (uTrestleEnd - uTrestleStart) * ((b + 0.55) / (bentCount + 0.1));
      const p = curve.getPointAt(u);
      const t = curve.getTangentAt(u).setY(0).normalize();
      const nx = -t.z, nz = t.x;
      const yaw = Math.atan2(-t.x, -t.z);
      const topY = p.y - 0.115;
      const bent = new THREE.Group();
      bent.position.set(p.x, 0, p.z);
      bent.rotation.y = yaw;
      scene.add(bent);
      const footL = terrain(p.x + nx * bentFoot, p.z + nz * bentFoot);
      const footR = terrain(p.x - nx * bentFoot, p.z - nz * bentFoot);
      for (const [side, footY] of [[1, footL], [-1, footR]]) {
        const height = Math.max(0.18, topY - footY);
        box(bent, 0.085, height, 0.085, bridgeWoodDark, side * bentFoot, footY + height / 2, 0);
        box(bent, 0.13, 0.06, 0.13, snowMat, side * bentFoot, footY + height + 0.02, 0, false);
      }
      box(bent, 1.25, 0.095, 0.13, bridgeWoodDark, 0, topY - 0.045, 0);
      const midY = (topY + Math.min(footL, footR)) / 2;
      const braceA = box(bent, 1.02, 0.045, 0.06, bridgeWood, 0, midY, 0.045, false);
      braceA.rotation.z = 0.62;
      const braceB = box(bent, 1.02, 0.045, 0.06, bridgeWood, 0, midY, -0.045, false);
      braceB.rotation.z = -0.62;
    }
  }

  // snow tunnel: a hollow, snowy rock vault over the north-west arc of the loop
  const uTunnelStart = findUForAngle(TUNNEL.angle - TUNNEL.half);
  const uTunnelEnd = findUForAngle(TUNNEL.angle + TUNNEL.half);
  {
    const tunnelSegments = 22;
    const archSegments = 10;
    const halfW = 1.74, archH = 2.36, baseLift = -0.14;
    const positions = [], colors = [], indices = [];
    const rockColor = new THREE.Color('#465562');
    const midColor = new THREE.Color('#8a98a2');
    const snowTone = new THREE.Color('#eef5f5');
    const tint = new THREE.Color();
    const frames = [];
    for (let i = 0; i <= tunnelSegments; i++) {
      const u = uTunnelStart + (uTunnelEnd - uTunnelStart) * (i / tunnelSegments);
      const p = curve.getPointAt(u);
      const t = curve.getTangentAt(u).setY(0).normalize();
      const n = new THREE.Vector3(-t.z, 0, t.x);
      frames.push({ p, t, n });
      for (let k = 0; k <= archSegments; k++) {
        const theta = Math.PI * (1 - k / archSegments);
        const ox = Math.cos(theta) * halfW;
        const oy = Math.sin(theta) * archH;
        positions.push(p.x + n.x * ox, p.y + baseLift + oy, p.z + n.z * ox);
        const h = oy / archH;
        if (h > 0.74) tint.copy(midColor).lerp(snowTone, THREE.MathUtils.smoothstep(h, 0.74, 0.98));
        else tint.copy(rockColor).lerp(midColor, THREE.MathUtils.smoothstep(h, 0.05, 0.74));
        const shade = 0.93 + 0.07 * Math.sin(i * 1.3 + k * 0.7);
        colors.push(tint.r * shade, tint.g * shade, tint.b * shade);
      }
    }
    const row = archSegments + 1;
    for (let i = 0; i < tunnelSegments; i++) {
      for (let k = 0; k < archSegments; k++) {
        const a = i * row + k, b = a + 1, c = a + row, d = c + 1;
        indices.push(a, c, b, b, c, d);
      }
    }
    const tunnelGeometry = new THREE.BufferGeometry();
    tunnelGeometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    tunnelGeometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    tunnelGeometry.setIndex(indices);
    tunnelGeometry.computeVertexNormals();
    const tunnelMesh = new THREE.Mesh(tunnelGeometry, new THREE.MeshStandardMaterial({
      vertexColors: true, roughness: 0.94, metalness: 0.02, side: THREE.DoubleSide,
    }));
    tunnelMesh.receiveShadow = true;
    scene.add(tunnelMesh);

    const portalMat = new THREE.MeshStandardMaterial({ color: '#cbc2af', roughness: 0.84 });
    const tunnelLampMat = new THREE.MeshStandardMaterial({ color: '#ffe3a5', emissive: '#ffb34d', emissiveIntensity: 2.6, roughness: 0.3 });
    for (const which of [0, tunnelSegments]) {
      const f = frames[which];
      const pts = [];
      for (let k = 0; k <= archSegments; k++) {
        const theta = Math.PI * (1 - k / archSegments);
        pts.push(new THREE.Vector3(
          f.p.x + f.n.x * Math.cos(theta) * (halfW + 0.04),
          f.p.y + baseLift + Math.sin(theta) * (archH + 0.03),
          f.p.z + f.n.z * Math.cos(theta) * (halfW + 0.04),
        ));
      }
      const ring = new THREE.Mesh(
        new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 26, 0.11, 6, false),
        portalMat,
      );
      ring.castShadow = true;
      scene.add(ring);
      for (const side of [-1, 1]) {
        const lx = f.p.x + f.n.x * (halfW * 0.86) * side;
        const lz = f.p.z + f.n.z * (halfW * 0.86) * side;
        const ly = f.p.y + baseLift + 0.72;
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 6), tunnelLampMat);
        bulb.position.set(lx, ly, lz);
        scene.add(bulb);
        halo(scene, lx, ly, lz, 1.0, 0.32, '#ffc47d');
      }
    }
    // keep walkers and the orbiting ride camera out of the solid rock sides
    for (const frac of [0.2, 0.5, 0.8]) {
      const f = frames[Math.round(frac * tunnelSegments)];
      for (const side of [-1, 1]) {
        obstacles.push({
          x: f.p.x + f.n.x * 1.6 * side,
          z: f.p.z + f.n.z * 1.6 * side,
          radius: 0.32,
          top: f.p.y + 2.0,
        });
      }
    }
  }

  // ---- Train materials ------------------------------------------------------------------------
  const engineRed = new THREE.MeshStandardMaterial({ color: '#ad2f37', roughness: 0.48, metalness: 0.2 });
  const engineDark = new THREE.MeshStandardMaterial({ color: '#1d232c', roughness: 0.46, metalness: 0.4 });
  const brass = new THREE.MeshStandardMaterial({ color: '#e7be72', roughness: 0.3, metalness: 0.62, emissive: '#4a2f10', emissiveIntensity: 0.18 });
  const coachGreen = new THREE.MeshStandardMaterial({ color: '#2c5847', roughness: 0.56, metalness: 0.12 });
  const coachRed = new THREE.MeshStandardMaterial({ color: '#7d3138', roughness: 0.58, metalness: 0.12 });
  const windowMat = new THREE.MeshStandardMaterial({ color: '#ffd997', emissive: '#ffb357', emissiveIntensity: 2.7, roughness: 0.28 });
  const passengerSkin = new THREE.MeshStandardMaterial({ color: '#f0c9a5', roughness: 0.82 });
  const passengerRed = new THREE.MeshStandardMaterial({ color: '#b3313a', roughness: 0.82 });
  const passengerGreen = new THREE.MeshStandardMaterial({ color: '#2f5f4c', roughness: 0.84 });
  const wheelMat = new THREE.MeshStandardMaterial({ color: '#20262f', roughness: 0.5, metalness: 0.45 });
  const wheelGeo = new THREE.CylinderGeometry(0.12, 0.12, 0.06, 14);
  wheelGeo.rotateZ(Math.PI / 2);
  const hubGeo = new THREE.CylinderGeometry(0.042, 0.042, 0.068, 10);
  hubGeo.rotateZ(Math.PI / 2);
  const wheels = [];

  function addWheels(parent, zList) {
    for (const z of zList) {
      for (const side of [-1, 1]) {
        const wheel = new THREE.Mesh(wheelGeo, wheelMat);
        wheel.position.set(side * 0.27, 0.12, z);
        wheel.castShadow = true;
        parent.add(wheel);
        wheels.push(wheel);
        const hub = new THREE.Mesh(hubGeo, brass);
        hub.position.set(side * 0.27, 0.12, z);
        parent.add(hub);
        wheels.push(hub);
      }
    }
  }

  // Engine: boiler, cab, chimney and a wreath.
  const engine = new THREE.Group();
  scene.add(engine);
  addWheels(engine, [-0.32, 0.28]);
  box(engine, 0.5, 0.11, 1.2, engineDark, 0, 0.3, 0.02);
  box(engine, 0.52, 0.03, 1.16, brass, 0, 0.242, 0.02, false);
  const boiler = new THREE.Mesh(new THREE.CylinderGeometry(0.215, 0.23, 0.8, 16), engineRed);
  boiler.rotation.x = Math.PI / 2;
  boiler.position.set(0, 0.52, -0.16);
  boiler.castShadow = true;
  engine.add(boiler);
  for (const z of [-0.36, -0.08]) {
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.222, 0.018, 6, 18), brass);
    band.position.set(0, 0.52, z);
    engine.add(band);
  }
  const boilerFront = new THREE.Mesh(new THREE.CylinderGeometry(0.205, 0.205, 0.04, 16), engineDark);
  boilerFront.rotation.x = Math.PI / 2;
  boilerFront.position.set(0, 0.52, -0.575);
  engine.add(boilerFront);
  const wreath = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.034, 6, 16), coachGreen);
  wreath.position.set(0, 0.52, -0.615);
  engine.add(wreath);
  box(engine, 0.07, 0.07, 0.03, engineRed, 0, 0.37, -0.64, false);
  // Cab.
  box(engine, 0.5, 0.55, 0.42, engineRed, 0, 0.61, 0.38);
  box(engine, 0.58, 0.055, 0.5, engineDark, 0, 0.915, 0.38);
  box(engine, 0.54, 0.035, 0.46, snowMat, 0, 0.958, 0.38, false);
  for (const side of [-1, 1]) {
    box(engine, 0.028, 0.2, 0.18, windowMat, side * 0.255, 0.69, 0.38, false);
    box(engine, 0.04, 0.24, 0.025, brass, side * 0.255, 0.69, 0.29, false);
    box(engine, 0.04, 0.24, 0.025, brass, side * 0.255, 0.69, 0.47, false);
  }
  box(engine, 0.32, 0.18, 0.025, windowMat, 0, 0.69, 0.595, false);
  // Chimney and dome.
  const chimney = cylinder(engine, 0.075, 0.095, 0.25, engineDark, 0, 0.86, -0.28);
  cylinder(engine, 0.115, 0.085, 0.08, engineDark, 0, 1.01, -0.28, true, 12);
  cylinder(engine, 0.1, 0.115, 0.035, snowMat, 0, 1.06, -0.28, false, 12);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 8), brass);
  dome.scale.set(1, 0.72, 1);
  dome.position.set(0, 0.73, 0.0);
  engine.add(dome);
  // Buffer beam, headlamp and couplings.
  box(engine, 0.54, 0.085, 0.06, engineRed, 0, 0.29, -0.61);
  for (const side of [-1, 1]) {
    const buffer = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.1, 10), engineDark);
    buffer.rotation.x = Math.PI / 2;
    buffer.position.set(side * 0.17, 0.31, -0.67);
    engine.add(buffer);
  }
  const lampBody = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.07, 12), engineDark);
  lampBody.rotation.x = Math.PI / 2;
  lampBody.position.set(0, 0.72, -0.61);
  engine.add(lampBody);
  const lens = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), windowMat);
  lens.scale.z = 0.45;
  lens.position.set(0, 0.72, -0.655);
  engine.add(lens);
  halo(engine, 0, 0.72, -0.72, 0.95, 0.42, '#ffd590');
  box(engine, 0.08, 0.06, 0.24, engineDark, 0, 0.28, 0.72, false);
  // A tiny golden bell.
  const bell = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), brass);
  bell.scale.y = 1.15;
  bell.position.set(0, 0.85, 0.06);
  engine.add(bell);

  // Carriages: one forest green, one deep red, both with warm windows.
  function buildCarriage(bodyMat, withGift, passengers = []) {
    const car = new THREE.Group();
    scene.add(car);
    addWheels(car, [-0.3, 0.3]);
    box(car, 0.5, 0.1, 1.04, engineDark, 0, 0.28, 0);
    box(car, 0.54, 0.42, 1.08, bodyMat, 0, 0.54, 0);
    box(car, 0.56, 0.035, 1.04, brass, 0, 0.345, 0, false);
    box(car, 0.6, 0.06, 1.12, engineDark, 0, 0.79, 0);
    box(car, 0.55, 0.035, 1.06, snowMat, 0, 0.835, 0, false);
    for (const side of [-1, 1]) {
      for (const z of [-0.32, 0, 0.32]) {
        box(car, 0.04, 0.19, 0.2, windowMat, side * 0.275, 0.57, z, false);
        box(car, 0.048, 0.025, 0.22, brass, side * 0.275, 0.675, z, false);
      }
      box(car, 0.05, 0.035, 1.0, brass, side * 0.285, 0.39, 0, false);
    }
    box(car, 0.1, 0.06, 0.2, engineDark, 0, 0.27, -0.6, false);
    box(car, 0.1, 0.06, 0.2, engineDark, 0, 0.27, 0.6, false);
    // tiny passengers peeking through the warm carriage windows
    for (const p of passengers) {
      const px = p.side * 0.286;
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.047, 10, 8), passengerSkin);
      head.position.set(px, 0.57, p.z);
      car.add(head);
      const hat = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8, 0, Math.PI * 2, 0, Math.PI / 2), p.hat);
      hat.position.set(px, 0.605, p.z);
      hat.scale.y = 0.85;
      car.add(hat);
      box(car, 0.026, 0.075, 0.135, p.coat, px, 0.515, p.z, false);
    }
    if (withGift) {
      box(car, 0.22, 0.16, 0.22, engineRed, 0.05, 0.93, 0.18);
      box(car, 0.23, 0.03, 0.03, brass, 0.05, 0.94, 0.18, false);
      box(car, 0.03, 0.03, 0.23, brass, 0.05, 0.94, 0.18, false);
    }
    return car;
  }
  const carOne = buildCarriage(coachGreen, false, [
    { side: -1, z: -0.32, hat: passengerRed, coat: passengerGreen },
    { side: 1, z: 0.32, hat: passengerGreen, coat: passengerRed },
  ]);
  const carTwo = buildCarriage(coachRed, true, [
    { side: 1, z: -0.32, hat: passengerRed, coat: passengerGreen },
  ]);

  // ---- Motion state ----------------------------------------------------------------------------
  const offsets = [0, 1.24, 2.4];
  const cars = [engine, carOne, carTwo];
  const state = { u: 0, speed: 0, stopped: true, dwell: stationDwell };
  let wheelSpin = 0;
  let riding = false;

  function placeCars() {
    cars.forEach((car, index) => {
      const u = wrap01(state.u - offsets[index] / trackLength);
      const p = curve.getPointAt(u);
      const t = curve.getTangentAt(u).normalize();
      car.position.set(p.x, p.y + 0.012, p.z);
      car.rotation.set(0, Math.atan2(-t.x, -t.z), 0);
      car.updateMatrixWorld(true);
    });
  }
  placeCars();

  // ---- Steam puffs above the engine ------------------------------------------------------------
  const smokeCount = isSmallScreen ? 12 : 18;
  const smokePositions = new Float32Array(smokeCount * 3);
  const smokeState = [];
  for (let i = 0; i < smokeCount; i++) {
    smokePositions[i * 3 + 1] = -999;
    smokeState.push({ life: 0, vx: 0, vy: 0, vz: 0, size: 1 });
  }
  const smokeGeometry = new THREE.BufferGeometry();
  smokeGeometry.setAttribute('position', new THREE.BufferAttribute(smokePositions, 3));
  const smokeMaterial = new THREE.PointsMaterial({
    map: glow, color: '#e4edf5', size: 0.32, transparent: true, opacity: 0.42,
    depthWrite: false, sizeAttenuation: true,
  });
  const smoke = new THREE.Points(smokeGeometry, smokeMaterial);
  smoke.frustumCulled = false;
  scene.add(smoke);
  let smokeCursor = 0;
  let smokeTimer = 0;
  const smokeProbe = new THREE.Vector3();

  function emitSmoke() {
    engine.updateMatrixWorld(true);
    smokeProbe.set(0, 1.03, -0.28);
    engine.localToWorld(smokeProbe);
    const index = smokeCursor++ % smokeCount;
    const particle = smokeState[index];
    particle.life = 1;
    particle.vx = (Math.random() - 0.5) * 0.18;
    particle.vy = 0.38 + Math.random() * 0.22;
    particle.vz = (Math.random() - 0.5) * 0.18;
    smokePositions[index * 3] = smokeProbe.x + (Math.random() - 0.5) * 0.04;
    smokePositions[index * 3 + 1] = smokeProbe.y;
    smokePositions[index * 3 + 2] = smokeProbe.z + (Math.random() - 0.5) * 0.04;
  }

  // ---- Ride camera + drag look ---------------------------------------------------------------
  const rideDesiredPos = new THREE.Vector3();
  const rideDesiredTarget = new THREE.Vector3();
  const rideTarget = new THREE.Vector3();
  let orbitYaw = 0, orbitPitch = 0, rideZoom = 1;
  const pointers = new Map();
  let pinchDistance = 0;
  const LAKE_LOOP_U = 0.855; // the frozen lake sits on the east arc of the loop

  function resetOrbit() {
    orbitYaw = 0;
    orbitPitch = 0;
    rideZoom = 1;
    pointers.clear();
    pinchDistance = 0;
  }
  function currentFrame() {
    const p = curve.getPointAt(state.u);
    const t = curve.getTangentAt(state.u).normalize();
    return { p, t };
  }
  function computeRideView() {
    const { p, t } = currentFrame();
    const rootY = p.y + 0.012;
    const radialX = p.x, radialZ = p.z;
    const radialLength = Math.hypot(radialX, radialZ) || 1;
    rideDesiredTarget.set(
      p.x + t.x * 1.15 - radialX / radialLength * 0.18,
      rootY + 1.1,
      p.z + t.z * 1.15 - radialZ / radialLength * 0.18,
    );
    const bx0 = -t.x * 6.9 + radialX / radialLength * 0.95;
    const bz0 = -t.z * 6.9 + radialZ / radialLength * 0.95;
    const ca = Math.cos(orbitYaw), sa = Math.sin(orbitYaw);
    const bx = (bx0 * ca + bz0 * sa) * rideZoom;
    const bz = (-bx0 * sa + bz0 * ca) * rideZoom;
    const lift = Math.max(0.55, 2.18 * rideZoom + orbitPitch);
    rideDesiredPos.set(rideDesiredTarget.x + bx, rideDesiredTarget.y + lift, rideDesiredTarget.z + bz);
    // pull the camera in when the view ray would enter terrain, a tree or a building
    const ox = rideDesiredPos.x - rideDesiredTarget.x;
    const oy = rideDesiredPos.y - rideDesiredTarget.y;
    const oz = rideDesiredPos.z - rideDesiredTarget.z;
    let frac = 1;
    const steps = 22;
    for (let i = 1; i <= steps; i++) {
      const f = i / steps;
      const px = rideDesiredTarget.x + ox * f;
      const py = rideDesiredTarget.y + oy * f;
      const pz = rideDesiredTarget.z + oz * f;
      let hit = py < terrain(px, pz) + 0.45;
      if (!hit) {
        for (const obstacle of obstacles) {
          if (py > obstacle.top + 0.2) continue;
          if (Math.hypot(px - obstacle.x, pz - obstacle.z) < obstacle.radius + 0.26) { hit = true; break; }
        }
      }
      if (hit) { frac = Math.max(0.22, (i - 1) / steps); break; }
    }
    if (frac < 1) {
      rideDesiredPos.set(
        rideDesiredTarget.x + ox * frac,
        rideDesiredTarget.y + oy * frac,
        rideDesiredTarget.z + oz * frac,
      );
      const floor = terrain(rideDesiredPos.x, rideDesiredPos.z) + 0.45;
      if (rideDesiredPos.y < floor) rideDesiredPos.y = floor;
    }
  }
  function snapRideCamera(camera) {
    resetOrbit();
    computeRideView();
    rideTarget.copy(rideDesiredTarget);
    camera.position.copy(rideDesiredPos);
    camera.lookAt(rideTarget);
  }
  function updateRideCamera(camera, dt) {
    computeRideView();
    camera.position.lerp(rideDesiredPos, 1 - Math.exp(-dt * 4.2));
    rideTarget.lerp(rideDesiredTarget, 1 - Math.exp(-dt * 5.0));
    camera.lookAt(rideTarget);
  }

  // Drag (touch or mouse) to look around the train; pinch / wheel to zoom.
  if (canvas) {
    canvas.addEventListener('pointerdown', event => {
      if (!riding) return;
      if (event.pointerType === 'mouse' && event.button !== 0) return;
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      try { canvas.setPointerCapture(event.pointerId); } catch (error) { /* ignore */ }
      if (pointers.size === 2) {
        const [a, b] = [...pointers.values()];
        pinchDistance = Math.hypot(a.x - b.x, a.y - b.y);
      }
    });
    canvas.addEventListener('pointermove', event => {
      const pointer = pointers.get(event.pointerId);
      if (!pointer || !riding) return;
      const dx = event.clientX - pointer.x;
      const dy = event.clientY - pointer.y;
      pointer.x = event.clientX;
      pointer.y = event.clientY;
      if (pointers.size === 1) {
        orbitYaw -= dx * 0.006;
        orbitPitch = Math.max(-1.0, Math.min(2.3, orbitPitch - dy * 0.0048));
      } else if (pointers.size === 2) {
        const [a, b] = [...pointers.values()];
        const dist = Math.hypot(a.x - b.x, a.y - b.y);
        if (pinchDistance > 0 && dist > 0) {
          rideZoom = Math.max(0.72, Math.min(1.5, rideZoom * (pinchDistance / dist)));
        }
        pinchDistance = dist;
      }
    });
    const releasePointer = event => {
      pointers.delete(event.pointerId);
      if (pointers.size < 2) pinchDistance = 0;
    };
    for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(name, releasePointer);
    canvas.addEventListener('wheel', event => {
      if (!riding) return;
      event.preventDefault();
      rideZoom = Math.max(0.72, Math.min(1.5, rideZoom + event.deltaY * 0.0008));
    }, { passive: false });
  }

  // ---- Per-frame update ------------------------------------------------------------------------
  function update(dt, elapsed) {
    if (state.dwell > 0) {
      state.dwell = Math.max(0, state.dwell - dt);
      if (state.dwell === 0 && state.stopped) {
        state.stopped = false;
        state.u = 0.0002;
        state.speed = 0.1;
        cue('depart');
      }
    }
    if (!state.stopped) {
      const distance = wrap01(1 - state.u) * trackLength;
      // ease off the throttle while gliding past the frozen lake
      const around = state.u * Math.PI * 2;
      const lakeDelta = Math.abs(Math.atan2(Math.sin(around - LAKE_LOOP_U * Math.PI * 2), Math.cos(around - LAKE_LOOP_U * Math.PI * 2)));
      const lakeEase = 1 - 0.34 * (1 - THREE.MathUtils.smoothstep(lakeDelta, 0.18, 0.55));
      let target = cruise * lakeEase * Math.min(1, Math.max(0.16, distance / 3.4));
      if (distance < 0.1) target = Math.min(target, 0.35);
      state.speed += (target - state.speed) * Math.min(1, dt * 2.0);
      const step = state.speed * dt / trackLength;
      if (distance <= step + 0.025) {
        state.u = 0;
        state.speed = 0;
        state.stopped = true;
        state.dwell = stationDwell;
        cue('arrive');
      } else {
        state.u = wrap01(state.u + step);
      }
    }
    placeCars();

    const movement = state.stopped ? 0 : state.speed;
    wheelSpin -= movement * dt / 0.12;
    for (const wheel of wheels) wheel.rotation.x = wheelSpin;

    // Steam: a puff every little while, more often when the engine is working.
    smokeTimer -= dt;
    const interval = state.stopped ? 0.42 : 0.11;
    if (smokeTimer <= 0) {
      smokeTimer = interval;
      emitSmoke();
    }
    for (let i = 0; i < smokeCount; i++) {
      const particle = smokeState[i];
      if (particle.life <= 0) continue;
      particle.life -= dt / 1.4;
      if (particle.life <= 0) {
        smokePositions[i * 3 + 1] = -999;
        continue;
      }
      particle.vy += dt * 0.08;
      smokePositions[i * 3] += particle.vx * dt;
      smokePositions[i * 3 + 1] += particle.vy * dt;
      smokePositions[i * 3 + 2] += particle.vz * dt;
    }
    smokeGeometry.attributes.position.needsUpdate = true;
    smokeMaterial.opacity = 0.36 + Math.sin(elapsed * 1.3) * 0.04;
  }

  return {
    update,
    updateRideCamera,
    snapRideCamera,
    setRiding(value) {
      riding = value;
      if (value) resetOrbit();
      else {
        pointers.clear();
        pinchDistance = 0;
      }
      if (value && state.stopped) state.dwell = Math.min(state.dwell, 1.0);
    },
    get riding() { return riding; },
    station: {
      x: platformCenter.x,
      z: platformCenter.z,
      ground,
      yaw: stationYaw,
      boardRadius: 3.2,
    },
    reserved: [[ground.x, ground.z, 3.2]],
  };
}
