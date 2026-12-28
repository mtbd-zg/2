import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  HARBOR, SPRING, BRIDGE, DOCKS, POOLS, SPRING_LOOKOUT,
  isletHeight, islandRadius, poolRadius, ferryRoute, rim, smooth,
} from './archipelago-layout.js';

// Phase three world layer: Harbor Lantern Town (east), Aurora Hot Spring Island
// (south-west), the sea bridge that carries you to the harbor, two timber docks
// and the little ferry that shuttles between the main island and the spring.
//
// Everything static is baked into one merged mesh per material to keep the new
// islands cheap to draw on phones; animated pieces (ferry, bulbs, steam, aurora,
// pool water) are a handful of shared objects.
export function createArchipelago({ scene, layout, materials, obstacles, pineBatch, isSmallScreen = false, canvas = null }) {
  const { snowMat, woodMat, rockMat } = materials;
  let seed = 20261230;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const mat = (color, roughness = 0.9, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...extra });

  const plankMat = mat('#7a5643', 0.92);
  const plankAltMat = mat('#6f4f3d', 0.93);
  const darkWoodMat = mat('#4e352a', 0.94);
  const ironMat = mat('#2a3038', 0.7, { metalness: 0.3 });
  const warmRoofMat = mat('#8a3d3d', 0.85);
  const coolRoofMat = mat('#355964', 0.85);
  const roofSnowMat = mat('#dce9e9', 0.88);
  const doorMat = mat('#3a2d27', 0.9);
  const greenMat = mat('#3d6b52', 0.9);
  const plazaMat = mat('#9b8975', 0.97);
  const stoneMat = mat('#46535d', 0.95);
  const windowMat = new THREE.MeshStandardMaterial({ color: '#ffe2a8', emissive: '#ffb158', emissiveIntensity: 2.7, roughness: 0.4 });

  const lanternCache = new Map();
  function lanternMat(color) {
    if (!lanternCache.has(color)) {
      lanternCache.set(color, new THREE.MeshStandardMaterial({
        color, emissive: color, emissiveIntensity: 1.7, roughness: 0.4,
      }));
    }
    return lanternCache.get(color);
  }
  const BULB_COLORS = ['#ffd489', '#ffb56b', '#ffdfae', '#a8ecd8', '#c9b4ff', '#ff9f9f'];
  const LANTERN_PALETTE = ['#ffb24d', '#ff7a6e', '#4fd6bf', '#9d86ff', '#ff78b7', '#ffd166'];

  // Soft round glow sprite used for halos, bulbs and steam.
  const glow = (() => {
    const canvasEl = document.createElement('canvas');
    canvasEl.width = canvasEl.height = 128;
    const ctx = canvasEl.getContext('2d');
    const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.25, 'rgba(255,255,255,0.6)');
    g.addColorStop(0.62, 'rgba(255,255,255,0.14)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    const texture = new THREE.CanvasTexture(canvasEl);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  })();

  // ---- Merged static geometry -----------------------------------------------------------------
  const batchMap = new Map();
  function pushGeometry(geo, material, cast, receive) {
    const key = `${material.uuid}:${cast ? 1 : 0}:${receive ? 1 : 0}`;
    let batch = batchMap.get(key);
    if (!batch) {
      batch = { material, cast, receive, geos: [] };
      batchMap.set(key, batch);
    }
    const plain = geo.index ? geo.toNonIndexed() : geo;
    if (plain !== geo) geo.dispose();
    batch.geos.push(plain);
  }
  function bakeGroup(root, cast = true, receive = true) {
    root.updateMatrixWorld(true);
    root.traverse(obj => {
      if (!obj.isMesh) return;
      const geo = obj.geometry.clone();
      geo.applyMatrix4(obj.matrixWorld);
      pushGeometry(geo, obj.material, cast && obj.castShadow, receive && obj.receiveShadow);
    });
  }
  function flushStatic() {
    for (const batch of batchMap.values()) {
      if (!batch.geos.length) continue;
      const merged = mergeGeometries(batch.geos, false);
      if (!merged) continue;
      const mesh = new THREE.Mesh(merged, batch.material);
      mesh.castShadow = batch.cast;
      mesh.receiveShadow = batch.receive;
      scene.add(mesh);
      for (const geo of batch.geos) geo.dispose();
    }
    batchMap.clear();
  }

  // Small helpers for authoring static groups.
  function mesh(geo, material, x = 0, y = 0, z = 0, opts = {}) {
    const m = new THREE.Mesh(geo, material);
    m.position.set(x, y, z);
    if (opts.rx || opts.ry || opts.rz) m.rotation.set(opts.rx || 0, opts.ry || 0, opts.rz || 0);
    m.castShadow = opts.cast !== false;
    m.receiveShadow = opts.receive !== false;
    return m;
  }
  const box = (parent, w, h, d, material, x, y, z, opts) => parent.add(mesh(new THREE.BoxGeometry(w, h, d), material, x, y, z, opts));
  const cyl = (parent, rt, rb, h, material, x, y, z, opts = {}) => parent.add(mesh(
    new THREE.CylinderGeometry(rt, rb, h, opts.seg || 8), material, x, y, z, opts,
  ));
  const ball = (parent, r, material, x, y, z, opts = {}) => parent.add(mesh(
    new THREE.SphereGeometry(r, opts.seg || 10, opts.seg ? Math.max(6, opts.seg - 2) : 8), material, x, y, z, opts,
  ));

  // ---- Bulb points (one draw call for every little light) ------------------------------------
  const bulbPositions = [];
  const bulbColors = [];
  const tint = new THREE.Color();
  function addBulb(x, y, z, color = '#ffd489') {
    bulbPositions.push(x, y, z);
    tint.set(color);
    bulbColors.push(tint.r, tint.g, tint.b);
  }
  function addBulbString(ax, ay, az, bx, by, bz, count, palette = BULB_COLORS, sag = 0.38) {
    for (let i = 1; i <= count; i++) {
      const t = i / (count + 1);
      const u = 1 - t;
      const x = ax * u + bx * t;
      const z = az * u + bz * t;
      const y = ay * u + by * t - sag * Math.sin(Math.PI * t);
      addBulb(x, y, z, palette[i % palette.length]);
    }
  }

  // ---- Halos (a few soft glows on the focal lights) ------------------------------------------
  const halos = [];
  function addHalo(x, y, z, color, scale, opacity) {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glow, color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    sprite.position.set(x, y, z);
    sprite.scale.setScalar(scale);
    sprite.userData.baseOpacity = opacity;
    scene.add(sprite);
    halos.push(sprite);
    return sprite;
  }

  // ---- Signs ---------------------------------------------------------------------------------
  function makeSign(text, width = 1.5, height = 0.4) {
    const canvasEl = document.createElement('canvas');
    canvasEl.width = 512;
    canvasEl.height = 128;
    const ctx = canvasEl.getContext('2d');
    ctx.fillStyle = '#2b1e18';
    ctx.fillRect(0, 0, 512, 128);
    ctx.strokeStyle = '#c8975a';
    ctx.lineWidth = 8;
    ctx.strokeRect(9, 9, 494, 110);
    ctx.fillStyle = '#ffe4ac';
    ctx.font = 'bold 66px "Noto Serif SC","Songti SC","PingFang SC",serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 256, 70);
    const texture = new THREE.CanvasTexture(canvasEl);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    const material = new THREE.MeshBasicMaterial({ map: texture, transparent: true, side: THREE.DoubleSide });
    return new THREE.Mesh(new THREE.PlaneGeometry(width, height), material);
  }
  function addSideSign(text, x, z, ry, width, height, postHeight = 1.75) {
    const base = layout.terrain(x, z);
    const g = new THREE.Group();
    box(g, 0.11, postHeight, 0.11, darkWoodMat, x, base + postHeight / 2, z);
    if (Math.abs(Math.sin(ry)) > 0.5) {
      box(g, 0.08, 0.11, width + 0.14, darkWoodMat, x, base + 1.6, z);
    } else {
      box(g, width + 0.14, 0.11, 0.08, darkWoodMat, x, base + 1.6, z);
    }
    bakeGroup(g);
    const sign = makeSign(text, width, height);
    const nx = Math.sin(ry) * 0.075;
    const nz = Math.cos(ry) * 0.075;
    sign.position.set(x + nx, base + 1.6, z + nz);
    sign.rotation.y = ry;
    scene.add(sign);
    addObstacle(x, z, 0.16, base + postHeight);
    reserved.push([x, z, 0.7]);
  }

  // ---- Islands ground meshes -----------------------------------------------------------------
  const isletGround = new Map();
  function buildIsletGround(island) {
    const rings = 22, sides = 72;
    const pos = [], col = [], idx = [];
    const rockColor = new THREE.Color('#46535d');
    const frostColor = new THREE.Color('#b9cbd0');
    const snowColor = new THREE.Color('#edf4f3');
    const warmPath = new THREE.Color('#c4b39c');
    const mineral = new THREE.Color('#cfe6da');
    const teal = new THREE.Color('#8fdcce');
    const c = new THREE.Color();
    for (let ring = 0; ring <= rings; ring++) {
      const t = ring / rings;
      for (let j = 0; j < sides; j++) {
        const angle = (j / sides) * Math.PI * 2;
        const rr = t * rim(island, angle);
        const x = island.x + Math.cos(angle) * island.rx * rr;
        const z = island.z + Math.sin(angle) * island.rz * rr;
        const y = isletHeight(island, x, z);
        pos.push(x, y, z);
        if (y < 0.18) c.copy(rockColor).lerp(frostColor, THREE.MathUtils.smoothstep(y, -0.46, 0.18));
        else c.copy(frostColor).lerp(snowColor, THREE.MathUtils.smoothstep(y, 0.18, 0.9));
        if (island === HARBOR) {
          // a trodden lane from the bridge into the lantern square
          const lane = 1 - THREE.MathUtils.smoothstep(Math.abs(z - BRIDGE.z), 0.42, 0.95);
          const reach = 1 - THREE.MathUtils.smoothstep(x, 15.6, 17.6);
          c.lerp(warmPath, 0.62 * lane * reach);
        } else {
          // warm mineral rim around the two steaming pools
          let near = Infinity;
          for (const p of POOLS) near = Math.min(near, poolRadius(p, x, z));
          const rimBlend = 1 - THREE.MathUtils.smoothstep(near, 1.0, 1.55);
          c.lerp(mineral, 0.55 * rimBlend);
          c.lerp(teal, 0.28 * (1 - THREE.MathUtils.smoothstep(near, 0.94, 1.08)));
          // a snowy trail from the dock up toward the lookout
          const trail = 1 - THREE.MathUtils.smoothstep(Math.hypot((x + 9.6) * 0.62, (z - 15.1) * 0.5), 0.55, 1.15);
          c.lerp(warmPath, 0.34 * trail);
        }
        const variation = 0.97 + 0.03 * Math.sin(x * 3.1 + z * 1.7) * Math.cos(z * 3.8);
        col.push(c.r * variation, c.g * variation, c.b * variation);
      }
    }
    for (let ring = 0; ring < rings; ring++) {
      for (let j = 0; j < sides; j++) {
        const a = ring * sides + j;
        const b = ring * sides + (j + 1) % sides;
        const d = (ring + 1) * sides + j;
        const e = (ring + 1) * sides + (j + 1) % sides;
        idx.push(a, b, d, b, e, d);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const groundMesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.96 }));
    groundMesh.receiveShadow = true;
    groundMesh.castShadow = true;
    scene.add(groundMesh);
    isletGround.set(island.id, groundMesh);

    // rocky skirt dropping into the midnight water
    const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.99, 0.94, 1.15, 56, 1), rockMat);
    skirt.position.set(island.x, -0.95, island.z);
    skirt.scale.set(island.rx, 1, island.rz);
    skirt.castShadow = true;
    skirt.receiveShadow = true;
    scene.add(skirt);
  }
  buildIsletGround(HARBOR);
  buildIsletGround(SPRING);

  // ---- Shared prop builders ------------------------------------------------------------------
  function makeHouse(scale, wallMat, roofMat) {
    const W = 1.0, H = 0.74, D = 0.86;
    const g = new THREE.Group();
    box(g, W, H, D, wallMat, 0, H / 2 + 0.06, 0);
    box(g, W + 0.14, 0.12, D + 0.14, rockMat, 0, 0.06, 0);
    const halfSpan = W / 2 + 0.13;
    const rise = 0.4;
    const slopeLen = Math.hypot(halfSpan, rise);
    const slopeAngle = Math.atan2(rise, halfSpan);
    for (const side of [-1, 1]) {
      const roof = mesh(new THREE.BoxGeometry(slopeLen + 0.1, 0.085, D + 0.24), roofMat, side * halfSpan / 2, H + 0.06 + rise / 2, 0);
      roof.rotation.z = -side * slopeAngle;
      g.add(roof);
      const cap = mesh(new THREE.BoxGeometry(slopeLen + 0.06, 0.055, D + 0.26), roofSnowMat, side * halfSpan / 2, H + 0.06 + rise / 2 + 0.07, 0);
      cap.rotation.z = -side * slopeAngle;
      g.add(cap);
    }
    // triangular gables front and back
    const shape = new THREE.Shape();
    shape.moveTo(-W / 2, 0);
    shape.lineTo(W / 2, 0);
    shape.lineTo(0, rise);
    shape.closePath();
    const gableGeo = new THREE.ShapeGeometry(shape);
    const front = mesh(gableGeo, wallMat, 0, H + 0.06, D / 2 + 0.002, { cast: false });
    const back = mesh(gableGeo, wallMat, 0, H + 0.06, -D / 2 - 0.002, { cast: false });
    back.rotation.y = Math.PI;
    g.add(front, back);
    // windows and door on the front
    for (const wx of [-0.31, 0.31]) {
      box(g, 0.2, 0.23, 0.045, windowMat, wx, 0.47, D / 2 + 0.024, { cast: false });
      box(g, 0.032, 0.24, 0.055, darkWoodMat, wx, 0.47, D / 2 + 0.04, { cast: false });
      box(g, 0.21, 0.03, 0.055, darkWoodMat, wx, 0.47, D / 2 + 0.04, { cast: false });
    }
    box(g, 0.25, 0.44, 0.05, doorMat, 0, 0.32, D / 2 + 0.028);
    box(g, 0.045, 0.46, 0.06, darkWoodMat, -0.12, 0.32, D / 2 + 0.038);
    g.add(mesh(new THREE.TorusGeometry(0.09, 0.025, 6, 14), greenMat, 0, 0.36, D / 2 + 0.065, { cast: false }));
    // little attic window in the gable
    box(g, 0.16, 0.18, 0.04, windowMat, 0, H + 0.23, D / 2 + 0.03, { cast: false });
    // chimney
    box(g, 0.16, 0.42, 0.16, stoneMat, 0.3, H + 0.32, -0.2);
    box(g, 0.21, 0.06, 0.21, roofSnowMat, 0.3, H + 0.55, -0.2, { cast: false });
    g.scale.setScalar(scale);
    return g;
  }

  function makeLampPost(color = '#ffd489', height = 1.5) {
    const g = new THREE.Group();
    cyl(g, 0.1, 0.15, 0.16, stoneMat, 0, 0.08, 0, { seg: 8 });
    cyl(g, 0.045, 0.065, height, ironMat, 0, height / 2 + 0.14, 0, { seg: 7 });
    box(g, 0.34, 0.05, 0.05, ironMat, 0.12, height + 0.16, 0);
    ball(g, 0.115, lanternMat(color), 0.26, height + 0.06, 0, { seg: 10, cast: false });
    g.add(mesh(new THREE.ConeGeometry(0.14, 0.12, 8), ironMat, 0.26, height + 0.2, 0, { cast: false }));
    return g;
  }

  const reserved = [];
  const houseObstacles = [];
  const addObstacle = (x, z, radius, top) => obstacles.push({ x, z, radius, top });

  // ============================================================================ HARBOR TOWN
  const harborCenterY = isletHeight(HARBOR, HARBOR.x, HARBOR.z);

  // A warm trodden plaza that follows the snow.
  {
    const rings = 5, sides = 30, radius = 1.62;
    const pos = [], idx = [];
    for (let ring = 0; ring <= rings; ring++) {
      const t = ring / rings;
      for (let j = 0; j < sides; j++) {
        const a = (j / sides) * Math.PI * 2;
        const x = HARBOR.x + Math.cos(a) * radius * t;
        const z = HARBOR.z + Math.sin(a) * radius * t;
        pos.push(x, isletHeight(HARBOR, x, z) + 0.022, z);
      }
    }
    for (let ring = 0; ring < rings; ring++) {
      for (let j = 0; j < sides; j++) {
        const a = ring * sides + j;
        const b = ring * sides + (j + 1) % sides;
        const c2 = (ring + 1) * sides + j;
        const d = (ring + 1) * sides + (j + 1) % sides;
        idx.push(a, b, c2, b, d, c2);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const plaza = new THREE.Mesh(geo, plazaMat);
    plaza.receiveShadow = true;
    scene.add(plaza);
  }

  // Lantern tree in the middle of the square.
  {
    const g = new THREE.Group();
    g.position.set(HARBOR.x, harborCenterY, HARBOR.z);
    cyl(g, 0.34, 0.44, 0.28, stoneMat, 0, 0.14, 0, { seg: 10 });
    cyl(g, 0.075, 0.11, 2.75, darkWoodMat, 0, 1.5, 0, { seg: 8 });
    for (let ringY = 0; ringY < 2; ringY++) {
      g.add(mesh(new THREE.TorusGeometry(0.5 - ringY * 0.15, 0.035, 6, 18), darkWoodMat, 0, 1.25 + ringY * 1.05, 0, { rx: Math.PI / 2 }));
    }
    const spiral = [];
    for (let i = 0; i < 16; i++) {
      const a = i * 0.94;
      const r = 0.5 - (i / 16) * 0.16;
      const y = 0.72 + i * 0.118;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      const color = LANTERN_PALETTE[i % LANTERN_PALETTE.length];
      ball(g, 0.078, lanternMat(color), x, y, z, { seg: 8, cast: false });
      spiral.push([x, y, z, color]);
    }
    // star topper
    const star = mesh(new THREE.OctahedronGeometry(0.24, 0), lanternMat('#ffe8a6'), 0, 2.98, 0, { cast: false });
    star.scale.set(1, 1.25, 0.55);
    g.add(star);
    bakeGroup(g);
    for (const [x, y, z, color] of spiral) addBulb(HARBOR.x + x, harborCenterY + y, HARBOR.z + z, color);
    addHalo(HARBOR.x, harborCenterY + 2.98, HARBOR.z, '#ffe2a0', 2.1, 0.4);
    addHalo(HARBOR.x, harborCenterY + 1.5, HARBOR.z, '#ffc57c', 2.6, 0.16);
    addObstacle(HARBOR.x, HARBOR.z, 0.58, harborCenterY + 3.2);
    reserved.push([HARBOR.x, HARBOR.z, 1.0]);
  }

  // Town houses in a ring, each facing the lantern tree.
  const harborHouses = [
    { a: -0.8, wall: '#a94b4b', roof: warmRoofMat, scale: 0.95 },
    { a: 0.0, wall: '#3f7c84', roof: coolRoofMat, scale: 1.02 },
    { a: 0.8, wall: '#bf8a3e', roof: warmRoofMat, scale: 0.92 },
    { a: 1.6, wall: '#6a5aa3', roof: coolRoofMat, scale: 0.98 },
    { a: 2.35, wall: '#43795c', roof: warmRoofMat, scale: 0.94 },
    { a: 3.85, wall: '#b8657e', roof: coolRoofMat, scale: 0.9 },
    { a: 4.6, wall: '#487189', roof: warmRoofMat, scale: 0.96 },
  ];
  for (const spec of harborHouses) {
    const x = HARBOR.x + Math.cos(spec.a) * HARBOR.rx * 0.64;
    const z = HARBOR.z + Math.sin(spec.a) * HARBOR.rz * 0.64;
    const y = isletHeight(HARBOR, x, z);
    const group = makeHouse(spec.scale, mat(spec.wall, 0.88), spec.roof);
    group.position.set(x, y, z);
    group.rotation.y = Math.atan2(HARBOR.x - x, HARBOR.z - z);
    bakeGroup(group);
    addObstacle(x, z, 0.68 * spec.scale, y + 1.55 * spec.scale);
    houseObstacles.push([x, z, 0.95]);
    reserved.push([x, z, 1.25]);
    // a big porch lantern beside the door
    const yaw = group.rotation.y;
    const localX = 0.58 * spec.scale, localZ = 0.6 * spec.scale;
    const lx = x + localX * Math.cos(yaw) + localZ * Math.sin(yaw);
    const lz = z - localX * Math.sin(yaw) + localZ * Math.cos(yaw);
    const ly = y + 0.9 * spec.scale;
    const color = LANTERN_PALETTE[(houseObstacles.length + 1) % LANTERN_PALETTE.length];
    addBulb(lx, ly, lz, color);
  }

  // Lamp posts around the ring + string lights to the lantern tree.
  const postAngles = [-1.15, -0.42, 0.38, 1.15, 1.95, 2.55, 3.5, 4.18, 4.95];
  for (let i = 0; i < postAngles.length; i++) {
    const a = postAngles[i];
    const x = HARBOR.x + Math.cos(a) * HARBOR.rx * 0.76;
    const z = HARBOR.z + Math.sin(a) * HARBOR.rz * 0.76;
    const y = isletHeight(HARBOR, x, z);
    const color = i % 2 ? '#ffd489' : '#ffe0aa';
    const post = makeLampPost(color, 1.5);
    post.position.set(x, y, z);
    bakeGroup(post);
    addObstacle(x, z, 0.17, y + 1.75);
    reserved.push([x, z, 0.7]);
    addBulb(x, y + 1.62, z, color);
    addBulbString(HARBOR.x, harborCenterY + 2.52, HARBOR.z, x, y + 1.58, z, 9, BULB_COLORS, 0.34);
    if (i % 2 === 0) addHalo(x, y + 1.6, z, '#ffd08a', 0.95, 0.28);
  }

  // A string of warm lights along the arch and the harbor-side bridge gate.
  {
    const archX = 15.3;
    const zl = BRIDGE.z - 0.98, zr = BRIDGE.z + 0.98;
    const gl = layout.terrain(archX, zl);
    const gr = layout.terrain(archX, zr);
    const base = Math.max(gl, gr, 0.17);
    const topY = base + 2.26;
    const g = new THREE.Group();
    for (const [pz, py] of [[zl, gl], [zr, gr]]) {
      box(g, 0.13, topY - py + 0.06, 0.13, darkWoodMat, archX, (topY + py) / 2, pz);
      ball(g, 0.07, lanternMat('#ffd489'), archX - 0.1, topY + 0.06, pz, { seg: 7, cast: false });
    }
    box(g, 0.12, 0.1, 2.16, darkWoodMat, archX, topY, BRIDGE.z);
    bakeGroup(g);
    addBulbString(archX, topY + 0.1, zl, archX, topY + 0.1, zr, 7, BULB_COLORS, 0.12);
    addHalo(archX - 0.1, topY + 0.08, zl, '#ffd08a', 0.8, 0.3);
    addHalo(archX - 0.1, topY + 0.08, zr, '#ffd08a', 0.8, 0.3);
    addObstacle(archX, zl, 0.14, topY);
    addObstacle(archX, zr, 0.14, topY);
    reserved.push([archX, BRIDGE.z, 1.2]);
  }

  // Welcome sign beside the lane, never overhead where the follow camera would clip it.
  addSideSign('海港彩灯镇', 15.78, BRIDGE.z - 1.16, -Math.PI / 2, 1.28, 0.36, 1.9);

  // A white-and-red harbor beacon on the southern shore, winking at the ferry.
  {
    const a = 0.75;
    const x = HARBOR.x + Math.cos(a) * HARBOR.rx * 0.86;
    const z = HARBOR.z + Math.sin(a) * HARBOR.rz * 0.86;
    const y = isletHeight(HARBOR, x, z);
    const g = new THREE.Group();
    g.position.set(x, y, z);
    cyl(g, 0.26, 0.36, 1.85, mat('#e6e9e6', 0.85), 0, 0.93, 0, { seg: 12 });
    for (const sy of [0.75, 1.42]) cyl(g, 0.3, 0.32, 0.2, mat('#9b3e3d', 0.8), 0, sy, 0, { seg: 12 });
    g.add(mesh(new THREE.CylinderGeometry(0.32, 0.27, 0.34, 8), ironMat, 0, 2.02, 0));
    ball(g, 0.18, lanternMat('#ffe4a6'), 0, 2.12, 0, { seg: 12, cast: false });
    g.add(mesh(new THREE.ConeGeometry(0.38, 0.36, 8), mat('#9b3e3d', 0.8), 0, 2.42, 0));
    bakeGroup(g);
    addHalo(x, y + 2.12, z, '#ffe0a0', 1.5, 0.38);
    addObstacle(x, z, 0.42, y + 2.7);
    reserved.push([x, z, 1.1]);
  }

  // ============================================================================ BRIDGE
  {
    const z0 = BRIDGE.z;
    const g = new THREE.Group();
    const start = BRIDGE.start, end = BRIDGE.end;
    const plankCount = 19;
    for (let i = 0; i < plankCount; i++) {
      const x = start + 0.16 + (i / (plankCount - 1)) * (end - start - 0.32);
      const base = layout.bridgeHeight(x, z0);
      box(g, 0.34, 0.075, BRIDGE.halfWidth * 2 + 0.08, i % 2 ? plankMat : plankAltMat, x, base - 0.025, z0);
    }
    // long stringers under the flat middle span
    for (const side of [-1, 1]) {
      box(g, 4.5, 0.15, 0.15, darkWoodMat, 11.85, 0.04, z0 + side * 0.64);
    }
    // posts and rails following the ramps
    const postXs = [8.55, 9.45, 10.35, 11.25, 12.15, 13.05, 13.95, 14.85];
    for (const side of [-1, 1]) {
      const pz = z0 + side * 0.83;
      const points = postXs.map(x => ({ x, y: layout.bridgeHeight(x, pz) }));
      for (const p of points) {
        box(g, 0.075, 0.68, 0.075, darkWoodMat, p.x, p.y + 0.32, pz);
        box(g, 0.11, 0.055, 0.11, roofSnowMat, p.x, p.y + 0.68, pz, { cast: false });
      }
      for (let i = 0; i < points.length - 1; i++) {
        const a = points[i], b = points[i + 1];
        const dx = b.x - a.x;
        for (const railY of [0.34, 0.63]) {
          const dy = (b.y - a.y);
          const len = Math.hypot(dx, dy) + 0.02;
          const rail = mesh(new THREE.BoxGeometry(len, 0.055, 0.065), darkWoodMat, (a.x + b.x) / 2, (a.y + b.y) / 2 + railY, pz);
          rail.rotation.z = Math.atan2(dy, dx);
          g.add(rail);
        }
      }
    }
    // piers standing in the sea
    for (const px of [10.35, 11.75, 13.1]) {
      for (const side of [-1, 1]) {
        cyl(g, 0.11, 0.14, 1.55, darkWoodMat, px, -0.58, z0 + side * 0.64, { seg: 8 });
      }
      box(g, 0.16, 0.13, 1.56, darkWoodMat, px, 0.0, z0);
    }
    // lantern posts on alternating sides
    const lanternXs = [9.3, 11.05, 12.8, 14.3];
    lanternXs.forEach((x, i) => {
      const side = i % 2 ? -1 : 1;
      const pz = z0 + side * 0.88;
      const base = layout.bridgeHeight(x, z0);
      box(g, 0.06, 1.0, 0.06, ironMat, x, base + 0.5, pz);
      box(g, 0.06, 0.05, 0.22, ironMat, x, base + 1.0, z0 + side * 0.79);
      ball(g, 0.11, lanternMat(i % 2 ? '#ffd489' : '#ffe0aa'), x, base + 0.88, z0 + side * 0.75, { seg: 9, cast: false });
      addBulb(x, base + 0.88, z0 + side * 0.75, i % 2 ? '#ffd489' : '#ffe0aa');
    });
    bakeGroup(g);
    addHalo(11.05, 1.08, z0 - 0.75, '#ffd08a', 0.85, 0.25);
    addHalo(14.3, 1.06, z0 + 0.75, '#ffd08a', 0.85, 0.25);
  }
  // bridge name sign beside the main island side
  addSideSign('跨海木桥', 8.3, BRIDGE.z - 1.14, -Math.PI / 2, 1.05, 0.32, 1.5);

  // ============================================================================ DOCKS
  function buildDock(d, index) {
    const g = new THREE.Group();
    const alongZ = index === 0;
    const cx = (d.minX + d.maxX) / 2, cz = (d.minZ + d.maxZ) / 2;
    const length = alongZ ? d.maxZ - d.minZ : d.maxX - d.minX;
    const breadth = alongZ ? d.maxX - d.minX : d.maxZ - d.minZ;
    const count = Math.max(5, Math.round(length / 0.36));
    for (let i = 0; i < count; i++) {
      const t = (i + 0.5) / count;
      const px = alongZ ? cx : d.minX + t * length;
      const pz = alongZ ? d.minZ + t * length : cz;
      const base = layout.dockHeight(d, px, pz);
      const w = alongZ ? breadth + 0.05 : 0.34;
      const dep = alongZ ? 0.34 : breadth + 0.05;
      box(g, w, 0.075, dep, i % 2 ? plankMat : plankAltMat, px, base - 0.025, pz);
    }
    // support beams and piles into the water
    if (alongZ) {
      for (const side of [-1, 1]) {
        box(g, 0.14, 0.14, length - 0.5, darkWoodMat, cx + side * (breadth / 2 - 0.18), -0.64, cz + 0.1);
        for (const pz of [cz - length * 0.28, cz + length * 0.2]) {
          cyl(g, 0.11, 0.14, 0.8, darkWoodMat, cx + side * (breadth / 2 - 0.2), -0.95, pz, { seg: 8 });
        }
      }
    } else {
      for (const side of [-1, 1]) {
        box(g, length - 0.4, 0.14, 0.14, darkWoodMat, cx + 0.1, -0.64, cz + side * (breadth / 2 - 0.18));
        for (const px of [cx - length * 0.16, cx + length * 0.2]) {
          cyl(g, 0.11, 0.14, 0.8, darkWoodMat, px, -0.95, cz + side * (breadth / 2 - 0.2), { seg: 8 });
        }
      }
    }
    // mooring post with a warm lantern at the berth end
    const endX = alongZ ? cx : d.maxX - 0.22;
    const endZ = alongZ ? d.maxZ - 0.22 : cz;
    for (const side of [-1, 1]) {
      const lx = alongZ ? cx + side * (breadth / 2 - 0.16) : endX;
      const lz = alongZ ? endZ : cz + side * (breadth / 2 - 0.16);
      const base = layout.dockHeight(d, lx, lz);
      box(g, 0.12, 0.9, 0.12, darkWoodMat, lx, base + 0.45, lz);
      ball(g, 0.11, lanternMat('#ffd489'), lx, base + 0.95, lz, { seg: 9, cast: false });
      addBulb(lx, base + 0.95, lz, '#ffd489');
    }
    bakeGroup(g);
    reserved.push([cx, cz, Math.max(length, breadth) * 0.62]);
  }
  buildDock(DOCKS[0], 0);
  buildDock(DOCKS[1], 1);

  // Dock signs, set beside the walkway so the follow camera never clips a board.
  addSideSign('渡轮码头', -4.0, 8.95, Math.PI, 1.25, 0.36, 1.65);
  addHalo(-4.0, layout.terrain(-4.0, 8.95) + 1.72, 8.95, '#ffd08a', 1.0, 0.22);
  addSideSign('极光温泉岛', -8.45, 15.0, Math.PI / 2, 1.35, 0.38, 1.75);
  addHalo(-8.45, layout.terrain(-8.45, 15.0) + 1.82, 15.0, '#ffd08a', 1.0, 0.22);

  // ============================================================================ SPRING ISLAND
  // Pool water (shares one material so the glow can breathe together).
  const poolMat = new THREE.MeshStandardMaterial({
    color: '#6ad9c8', emissive: '#2b9c92', emissiveIntensity: 0.85, roughness: 0.18, metalness: 0.15,
    transparent: true, opacity: 0.9,
  });
  const poolGlowMat = new THREE.MeshBasicMaterial({
    map: glow, color: '#88f2de', transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending,
    depthWrite: false, side: THREE.DoubleSide,
  });
  for (const p of POOLS) {
    const disc = new THREE.Mesh(new THREE.CircleGeometry(1, 40), poolMat);
    disc.rotation.x = -Math.PI / 2;
    disc.scale.set(p.rx * 0.91, p.rz * 0.91, 1);
    disc.position.set(p.x, 0.06, p.z);
    disc.receiveShadow = true;
    scene.add(disc);
    const glowDisc = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), poolGlowMat);
    glowDisc.rotation.x = -Math.PI / 2;
    glowDisc.scale.set(p.rx * 3.3, p.rz * 3.6, 1);
    glowDisc.position.set(p.x, 0.075, p.z);
    scene.add(glowDisc);
  }

  // Pool-side stones and little snow-capped rocks.
  {
    const g = new THREE.Group();
    const rockSnow = mat('#e4eeee', 0.9);
    for (const p of POOLS) {
      const count = p.rx > 1.2 ? 16 : 10;
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2 + rand() * 0.2;
        const rr = 1.05 + rand() * 0.13;
        const x = p.x + Math.cos(a) * p.rx * rr;
        const z = p.z + Math.sin(a) * p.rz * rr;
        const y = isletHeight(SPRING, x, z);
        const size = 0.11 + rand() * 0.13;
        const rock = mesh(new THREE.DodecahedronGeometry(size, 0), stoneMat, x, y + size * 0.35, z);
        rock.scale.set(1.15, 0.72, 1);
        rock.rotation.set(rand() * 0.5, rand() * 6.28, rand() * 0.5);
        g.add(rock);
        if (rand() > 0.45) {
          const cap = mesh(new THREE.DodecahedronGeometry(size * 0.72, 0), rockSnow, x, y + size * 0.62, z);
          cap.scale.set(1.1, 0.42, 0.95);
          cap.rotation.y = rand() * 6.28;
          g.add(cap);
        }
      }
    }
    // stepping stones from the dock toward the big pool
    const stones = [[-8.55, 13.86], [-9.25, 13.78], [-9.95, 13.68], [-10.65, 13.58], [-11.35, 13.46]];
    for (const [x, z] of stones) {
      const y = isletHeight(SPRING, x, z);
      const stone = mesh(new THREE.CylinderGeometry(0.3 + rand() * 0.07, 0.34, 0.07, 9), stoneMat, x, y + 0.025, z);
      stone.rotation.y = rand() * 6.28;
      g.add(stone);
    }
    bakeGroup(g);
  }

  // Aurora lookout deck on the knoll.
  {
    const L = SPRING_LOOKOUT;
    const y = isletHeight(SPRING, L.x, L.z);
    const g = new THREE.Group();
    cyl(g, 1.16, 1.22, 0.14, plankMat, L.x, y + 0.07, L.z, { seg: 24 });
    // railing posts around, leaving the south-east side open for the path
    const gapAngle = Math.atan2(DOCKS[1].z - L.z, DOCKS[1].x - L.x);
    const posts = [];
    const count = 16;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      let delta = Math.atan2(Math.sin(a - gapAngle), Math.cos(a - gapAngle));
      if (Math.abs(delta) < 0.42) { posts.push(null); continue; }
      const px = L.x + Math.cos(a) * 1.08, pz = L.z + Math.sin(a) * 1.08;
      box(g, 0.055, 0.62, 0.055, darkWoodMat, px, y + 0.45, pz);
      posts.push({ a, px, pz });
    }
    for (let i = 0; i < count; i++) {
      const A = posts[i], B = posts[(i + 1) % count];
      if (!A || !B) continue;
      const dx = B.px - A.px, dz = B.pz - A.pz;
      const len = Math.hypot(dx, dz);
      const ang = Math.atan2(dx, dz);
      for (const railY of [0.72, 0.42]) {
        const rail = mesh(new THREE.BoxGeometry(0.05, 0.05, len + 0.02), darkWoodMat, (A.px + B.px) / 2, y + railY, (A.pz + B.pz) / 2);
        rail.rotation.y = ang;
        g.add(rail);
      }
    }
    // two little benches facing out over the pools
    for (const side of [-0.5, 0.5]) {
      const bx = L.x + Math.cos(gapAngle + side) * 0.62;
      const bz = L.z + Math.sin(gapAngle + side) * 0.62;
      box(g, 0.62, 0.07, 0.24, plankMat, bx, y + 0.34, bz, { ry: gapAngle + side });
      box(g, 0.62, 0.3, 0.055, plankMat, bx - Math.cos(gapAngle + side) * 0.1, y + 0.52, bz - Math.sin(gapAngle + side) * 0.1, { ry: gapAngle + side });
      box(g, 0.07, 0.28, 0.07, darkWoodMat, bx - Math.sin(gapAngle + side) * 0.24, y + 0.2, bz + Math.cos(gapAngle + side) * 0.24);
      box(g, 0.07, 0.28, 0.07, darkWoodMat, bx + Math.sin(gapAngle + side) * 0.24, y + 0.2, bz - Math.cos(gapAngle + side) * 0.24);
    }
    // a hanging lantern on the north rail
    const la = gapAngle + Math.PI;
    const lx = L.x + Math.cos(la) * 1.08, lz = L.z + Math.sin(la) * 1.08;
    ball(g, 0.1, lanternMat('#ffd489'), lx, y + 1.0, lz, { seg: 9, cast: false });
    bakeGroup(g);
    addBulb(lx, y + 1.0, lz, '#ffd489');
    addHalo(lx, y + 1.0, lz, '#ffd08a', 1.0, 0.28);
    addObstacle(lx, lz, 0.17, y + 1.2);
    reserved.push([L.x, L.z, 1.4]);
  }

  // Little bathhouse tucked beside the lookout.
  {
    const bx = -10.4, bz = 16.4;
    const y = isletHeight(SPRING, bx, bz);
    const hut = makeHouse(0.8, mat('#5c6f63', 0.9), coolRoofMat);
    hut.position.set(bx, y, bz);
    hut.rotation.y = Math.atan2(SPRING.x - bx, SPRING.z - bz);
    bakeGroup(hut);
    addObstacle(bx, bz, 0.56, y + 1.28);
    reserved.push([bx, bz, 1.1]);
    addBulb(bx + 0.1, y + 0.72, bz + 0.46, '#ffcf7a');
  }

  // Hot-spring sign and lantern posts at the dock head.
  {
    const g = new THREE.Group();
    const sx = -12.0, sz = 14.85;
    const sy = isletHeight(SPRING, sx, sz);
    box(g, 0.1, 1.35, 0.1, darkWoodMat, sx, sy + 0.67, sz);
    bakeGroup(g);
    const sign = makeSign('极光温泉', 1.15, 0.34);
    sign.position.set(sx, sy + 1.2, sz);
    sign.rotation.y = Math.PI / 2;
    scene.add(sign);
    addObstacle(sx, sz, 0.14, sy + 1.35);
    reserved.push([sx, sz, 0.7]);

    for (const [px, pz, color] of [[-7.72, 12.5, '#ffd489'], [-7.72, 15.3, '#ffe0aa']]) {
      const py = isletHeight(SPRING, px, pz);
      const post = makeLampPost(color, 1.5);
      post.position.set(px, py, pz);
      bakeGroup(post);
      addObstacle(px, pz, 0.17, py + 1.75);
      reserved.push([px, pz, 0.7]);
      addBulb(px, py + 1.62, pz, color);
      addHalo(px, py + 1.6, pz, '#ffd08a', 0.95, 0.26);
    }
  }

  // Aurora ribbons curling above the spring island.
  const auroraRibbons = [];
  {
    const specs = [
      { color: '#7ff7d8', radius: 0.21, opacity: 0.36, pts: [[-19.6, 3.8, 19.4], [-17.0, 4.9, 17.4], [-14.2, 5.4, 16.0], [-11.4, 5.0, 15.4], [-8.8, 4.2, 15.8]] },
      { color: '#86b8ff', radius: 0.17, opacity: 0.28, pts: [[-18.6, 3.5, 16.0], [-16.2, 4.5, 14.2], [-13.6, 4.9, 13.2], [-11.0, 4.5, 12.8], [-8.6, 3.8, 13.4]] },
      { color: '#c99bff', radius: 0.14, opacity: 0.22, pts: [[-20.2, 4.2, 12.4], [-17.2, 5.2, 11.6], [-14.4, 5.4, 11.4], [-11.9, 4.9, 12.0], [-9.8, 4.0, 12.8]] },
    ];
    for (const spec of specs) {
      const curve = new THREE.CatmullRomCurve3(spec.pts.map(([x, y, z]) => new THREE.Vector3(x, y, z)), false, 'centripetal', 0.5);
      const ribbon = new THREE.Mesh(
        new THREE.TubeGeometry(curve, 60, spec.radius, 6, false),
        new THREE.MeshBasicMaterial({ color: spec.color, transparent: true, opacity: spec.opacity, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }),
      );
      ribbon.userData.baseOpacity = spec.opacity;
      ribbon.userData.phase = rand() * Math.PI * 2;
      ribbon.userData.baseX = 0;
      scene.add(ribbon);
      auroraRibbons.push(ribbon);
    }
  }

  // Steam rising from the pools.
  const steamCount = isSmallScreen ? 44 : 68;
  const steamPositions = new Float32Array(steamCount * 3);
  const steamState = [];
  function resetSteam(i) {
    const p = POOLS[Math.floor(rand() * POOLS.length)];
    const a = rand() * Math.PI * 2;
    const rr = Math.sqrt(rand()) * 0.85;
    const x = p.x + Math.cos(a) * p.rx * rr;
    const z = p.z + Math.sin(a) * p.rz * rr;
    steamPositions[i * 3] = x;
    steamPositions[i * 3 + 1] = 0.12 + rand() * 0.2;
    steamPositions[i * 3 + 2] = z;
    steamState[i] = { age: rand() * 2.4, life: 2.2 + rand() * 1.4, vx: (rand() - 0.5) * 0.12, vz: (rand() - 0.5) * 0.12, vy: 0.32 + rand() * 0.24 };
  }
  for (let i = 0; i < steamCount; i++) resetSteam(i);
  const steamGeo = new THREE.BufferGeometry();
  steamGeo.setAttribute('position', new THREE.BufferAttribute(steamPositions, 3));
  const steam = new THREE.Points(steamGeo, new THREE.PointsMaterial({
    map: glow, color: '#dcfff6', size: isSmallScreen ? 0.62 : 0.58, transparent: true, opacity: 0.15,
    blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true,
  }));
  steam.frustumCulled = false;
  scene.add(steam);

  // ============================================================================ PINES ON THE ISLETS
  if (pineBatch) {
    const harborPines = [[19.9, 0.9], [22.0, -7.2], [18.1, -7.6], [17.5, 0.9]];
    const springPines = [[-16.6, 11.5], [-9.0, 11.6], [-11.2, 17.3], [-16.4, 16.4]];
    for (const [x, z] of harborPines) {
      const y = isletHeight(HARBOR, x, z);
      const scale = 0.78 + rand() * 0.3;
      pineBatch.add(x, y, z, scale, rand() * 6.28, 0.9 + rand() * 0.12);
      addObstacle(x, z, 0.29 * scale, y + 2.12 * scale);
      reserved.push([x, z, 0.85]);
    }
    for (const [x, z] of springPines) {
      const y = isletHeight(SPRING, x, z);
      const scale = 0.76 + rand() * 0.3;
      pineBatch.add(x, y, z, scale, rand() * 6.28, 0.88 + rand() * 0.14);
      addObstacle(x, z, 0.29 * scale, y + 2.12 * scale);
      reserved.push([x, z, 0.85]);
    }
  }

  // ---- Bulb points mesh ----------------------------------------------------------------------
  const bulbGeometry = new THREE.BufferGeometry();
  bulbGeometry.setAttribute('position', new THREE.Float32BufferAttribute(bulbPositions, 3));
  bulbGeometry.setAttribute('color', new THREE.Float32BufferAttribute(bulbColors, 3));
  const bulbMaterial = new THREE.PointsMaterial({
    map: glow, size: isSmallScreen ? 0.095 : 0.085, vertexColors: true, transparent: true, opacity: 0.94,
    blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true,
  });
  const bulbPoints = new THREE.Points(bulbGeometry, bulbMaterial);
  bulbPoints.frustumCulled = false;
  scene.add(bulbPoints);

  // ============================================================================ FERRY
  // Route length for steady sailing.
  const routeA = { x: 0, z: 0 }, routeB = { x: 0, z: 0 };
  let routeLength = 0;
  {
    let ax, az, first = true;
    for (let i = 0; i <= 60; i++) {
      ferryRoute(i / 60, routeA);
      if (!first) routeLength += Math.hypot(routeA.x - ax, routeA.z - az);
      ax = routeA.x; az = routeA.z; first = false;
    }
  }

  const boat = new THREE.Group();
  const BOAT_Y = -0.92;
  boat.rotation.order = 'YXZ';
  {
    // hull: a soft hexagonal prism with a flattened bottom, bow along +x
    const hullMat = mat('#6a4032', 0.88);
    const hull = mesh(new THREE.CylinderGeometry(0.4, 0.46, 1.72, 6, 1), hullMat, 0, 0.08, 0, { seg: 6 });
    hull.rotation.z = Math.PI / 2;
    hull.scale.set(0.72, 1.0, 1.0);
    boat.add(hull);
    box(boat, 1.18, 0.06, 0.56, plankMat, -0.02, 0.32, 0); // deck
    box(boat, 1.82, 0.08, 0.12, darkWoodMat, 0, 0.29, 0.29); // gunwale
    box(boat, 1.82, 0.08, 0.12, darkWoodMat, 0, 0.29, -0.29);
    // bow post and stern lantern post
    cyl(boat, 0.035, 0.05, 0.5, darkWoodMat, 0.78, 0.5, 0, { seg: 7 });
    cyl(boat, 0.03, 0.045, 0.78, darkWoodMat, -0.78, 0.68, 0, { seg: 7 });
    box(boat, 0.05, 0.05, 0.34, darkWoodMat, -0.78, 1.06, 0.12);
    ball(boat, 0.11, lanternMat('#ffd489'), -0.78, 1.0, 0.3, { seg: 9, cast: false });
    // little cabin with warm windows and a snowy roof
    const cabinMat = mat('#e7dcc6', 0.86);
    box(boat, 0.54, 0.4, 0.5, cabinMat, -0.18, 0.54, 0);
    box(boat, 0.66, 0.07, 0.62, roofSnowMat, -0.18, 0.78, 0);
    box(boat, 0.5, 0.05, 0.46, warmRoofMat, -0.18, 0.84, 0);
    for (const side of [-1, 1]) {
      box(boat, 0.16, 0.15, 0.03, windowMat, -0.18, 0.55, side * 0.26, { cast: false });
    }
    box(boat, 0.03, 0.15, 0.16, windowMat, 0.095, 0.55, 0, { cast: false });
    // tiny holiday wreath on the bow
    const wreath = mesh(new THREE.TorusGeometry(0.1, 0.028, 6, 14), greenMat, 0.62, 0.44, 0, { ry: Math.PI / 2, cast: false });
    boat.add(wreath);
    // bench along the deck edge
    box(boat, 0.62, 0.05, 0.16, plankMat, 0.28, 0.44, 0.18);
    box(boat, 0.62, 0.05, 0.16, plankMat, 0.28, 0.44, -0.18);
  }
  scene.add(boat);
  const boatHalo = addHalo(0, 0, 0, '#ffd08a', 1.05, 0.3);

  // Boat world forward and position, refreshed each frame.
  const boatForward = { x: 1, z: 0 };

  const ferry = { u: 0, dir: 1, moving: false, dockedAt: 0, dwell: 3.4, speed: 0 };
  let riding = false;
  const docked = () => ferry.dockedAt >= 0;

  const routeMid = { x: 0, z: 0 };
  function placeBoat(t) {
    ferryRoute(ferry.u, routeMid);
    ferryRoute(Math.max(0, ferry.u - 0.012), routeA);
    ferryRoute(Math.min(1, ferry.u + 0.012), routeB);
    let fx = (routeB.x - routeA.x) * ferry.dir, fz = (routeB.z - routeA.z) * ferry.dir;
    const fl = Math.hypot(fx, fz) || 1;
    fx /= fl; fz /= fl;
    boatForward.x = fx;
    boatForward.z = fz;
    const bob = Math.sin(t * 1.55) * 0.032;
    boat.position.set(routeMid.x, BOAT_Y + bob, routeMid.z);
    boat.rotation.y = Math.atan2(-fz, fx);
    boat.rotation.x = Math.sin(t * 1.2) * 0.025;
    boatHalo.position.set(routeMid.x - fx * 0.78, BOAT_Y + bob + 0.98, routeMid.z - fz * 0.78);
  }

  // Ride camera (same feel as the train: drag to look around, pinch/wheel to zoom).
  const camTarget = new THREE.Vector3();
  const camDesired = new THREE.Vector3();
  const rideTarget = new THREE.Vector3();
  let orbitYaw = 0, orbitPitch = 0, rideZoom = 1;
  const pointers = new Map();
  let pinchDistance = 0;
  function resetOrbit() {
    orbitYaw = 0; orbitPitch = 0; rideZoom = 1;
    pointers.clear(); pinchDistance = 0;
  }
  function computeRideView() {
    const bx = boat.position.x, by = boat.position.y, bz = boat.position.z;
    camTarget.set(bx, by + 1.02, bz);
    const offX0 = -boatForward.x * 4.4, offZ0 = -boatForward.z * 4.4;
    const ca = Math.cos(orbitYaw), sa = Math.sin(orbitYaw);
    const ox = (offX0 * ca + offZ0 * sa) * rideZoom;
    const oz = (-offX0 * sa + offZ0 * ca) * rideZoom;
    const lift = Math.max(0.7, (2.15 + orbitPitch) * rideZoom);
    camDesired.set(bx + ox, by + lift + 0.35, bz + oz);
    const floor = layout.terrain(camDesired.x, camDesired.z) + 0.55;
    if (camDesired.y < floor) camDesired.y = floor;
  }
  function snapRideCamera(camera) {
    resetOrbit();
    computeRideView();
    rideTarget.copy(camTarget);
    camera.position.copy(camDesired);
    camera.lookAt(rideTarget);
  }
  function updateRideCamera(camera, dt) {
    computeRideView();
    camera.position.lerp(camDesired, 1 - Math.exp(-dt * 4.4));
    rideTarget.lerp(camTarget, 1 - Math.exp(-dt * 5.2));
    camera.lookAt(rideTarget);
  }

  if (canvas) {
    canvas.addEventListener('pointerdown', event => {
      if (!riding) return;
      if (event.pointerType === 'mouse' && event.button !== 0) return;
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      try { canvas.setPointerCapture(event.pointerId); } catch (error) { /* synthetic pointers */ }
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

  // ---- Per-frame update ----------------------------------------------------------------------
  function update(dt, t) {
    // ferry timetable
    if (ferry.dwell > 0) {
      ferry.dwell = Math.max(0, ferry.dwell - dt);
      if (ferry.dwell === 0) {
        ferry.moving = true;
        ferry.dockedAt = -1;
        ferry.speed = 0.15;
      }
    } else if (ferry.moving) {
      const targetU = ferry.dir > 0 ? 1 : 0;
      const remaining = Math.abs(targetU - ferry.u) * routeLength;
      const target = Math.min(1.25, 0.32 + remaining * 0.6);
      ferry.speed += (target - ferry.speed) * Math.min(1, dt * 1.5);
      ferry.u += ferry.dir * ferry.speed * dt / (routeLength || 1);
      if ((ferry.dir > 0 && ferry.u >= 1) || (ferry.dir < 0 && ferry.u <= 0)) {
        ferry.u = ferry.dir > 0 ? 1 : 0;
        ferry.moving = false;
        ferry.speed = 0;
        ferry.dockedAt = ferry.u === 1 ? 1 : 0;
        ferry.dir *= -1;
        ferry.dwell = 5.2;
      }
    }
    placeBoat(t);

    // pool glow breathes softly
    poolMat.emissiveIntensity = 0.82 + Math.sin(t * 0.8) * 0.16;
    poolGlowMat.opacity = 0.14 + Math.sin(t * 0.9 + 0.6) * 0.04;

    // steam
    for (let i = 0; i < steamCount; i++) {
      const s = steamState[i];
      s.age += dt;
      if (s.age >= s.life) { resetSteam(i); continue; }
      steamPositions[i * 3] += s.vx * dt;
      steamPositions[i * 3 + 1] += s.vy * dt;
      steamPositions[i * 3 + 2] += s.vz * dt;
    }
    steamGeo.attributes.position.needsUpdate = true;

    // aurora ribbons drift and shimmer
    for (let i = 0; i < auroraRibbons.length; i++) {
      const ribbon = auroraRibbons[i];
      ribbon.position.x = Math.sin(t * 0.22 + i * 1.7) * 0.22;
      ribbon.material.opacity = ribbon.userData.baseOpacity * (0.78 + 0.22 * Math.sin(t * 0.55 + i * 1.3));
    }

    // bulbs and halos pulse gently
    bulbMaterial.opacity = 0.88 + 0.08 * Math.sin(t * 2.1 + 0.5);
    for (let i = 0; i < halos.length; i++) {
      const halo = halos[i];
      halo.material.opacity = halo.userData.baseOpacity * (0.84 + 0.16 * Math.sin(t * 1.8 + i * 1.4));
    }
  }

  // place the boat before the first frame so the dock looks alive immediately
  placeBoat(0);

  // Static batches are fully authored now.
  flushStatic();

  return {
    update,
    updateRideCamera,
    snapRideCamera,
    setRiding(value) {
      riding = value;
      if (value) {
        resetOrbit();
        if (ferry.dwell > 0) ferry.dwell = Math.min(ferry.dwell, 1.1);
      } else {
        pointers.clear();
        pinchDistance = 0;
      }
    },
    get riding() { return riding; },
    get dockedAt() { return ferry.dockedAt; },
    get sailing() { return ferry.moving; },
    get boat() { return boat; },
    dockExitYaw: [0, Math.PI / 2],
    reserved,
  };
}
