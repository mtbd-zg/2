import * as THREE from 'three';
import { createWalk } from './walk.js';

// Three small, warm rooms you can walk into: the snow forest post office, the hot
// cocoa cabin and the snow hill hut. Each room is built lazily on first entry and
// reuses the same third-person movement system as the outdoor island.
export function createInteriors({ camera, canvas, character, onExit }) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#150f0c');
  scene.add(new THREE.HemisphereLight('#ffe7c4', '#3a281d', 1.3));
  scene.add(new THREE.AmbientLight('#d7b896', 0.32));

  const activeObstacles = [];
  const spawnState = { x: 0, z: 0, yaw: 0 };
  const bounds = { minX: -2, maxX: 2, minZ: -1.4, maxZ: 1.4 };
  let activeId = null;
  let activeRoom = null;

  function inside(nx, nz) {
    return nx > bounds.minX && nx < bounds.maxX && nz > bounds.minZ && nz < bounds.maxZ;
  }
  function cameraInside(px, pz) {
    const m = 0.02;
    return px > bounds.minX + m && px < bounds.maxX - m && pz > bounds.minZ + m;
  }
  const interiorWalk = createWalk({
    camera,
    canvas,
    character,
    obstacles: activeObstacles,
    terrain: () => 0,
    coast: () => 99,
    onExit: () => onExit?.(),
    spawnPoint: spawnState,
    distance: () => (innerWidth < 700 ? 2.35 : 2.55),
    inside,
    cameraInside,
    minCameraDistance: 0.55,
  });

  const mat = (color, roughness = 0.86, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...extra });

  // ------------------------------------------------------------------ shared textures / materials
  const glowTexture = (() => {
    const canvas2 = document.createElement('canvas');
    canvas2.width = canvas2.height = 128;
    const c = canvas2.getContext('2d');
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.3, 'rgba(255,255,255,0.55)');
    g.addColorStop(0.65, 'rgba(255,255,255,0.13)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 128);
    const texture = new THREE.CanvasTexture(canvas2);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  })();

  const woodFloorTexture = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 512;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#7e583e';
    ctx.fillRect(0, 0, 512, 512);
    for (let row = 0; row < 8; row++) {
      const y = row * 64;
      const tone = 0.9 + ((row * 37) % 11) * 0.014;
      ctx.fillStyle = `rgb(${Math.round(126 * tone)}, ${Math.round(86 * tone)}, ${Math.round(61 * tone)})`;
      ctx.fillRect(0, y, 512, 64);
      ctx.strokeStyle = 'rgba(42,24,14,.42)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(512, y); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,217,170,.08)';
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(0, y + 3); ctx.lineTo(512, y + 3); ctx.stroke();
      const joint = ((row * 173) % 420) + 30;
      ctx.strokeStyle = 'rgba(42,24,14,.32)';
      ctx.beginPath(); ctx.moveTo(joint, y); ctx.lineTo(joint, y + 64); ctx.stroke();
      for (let k = 0; k < 6; k++) {
        const gy = y + 10 + k * 9;
        ctx.strokeStyle = `rgba(50,28,15,${0.05 + (k % 3) * 0.025})`;
        ctx.beginPath(); ctx.moveTo(0, gy);
        ctx.bezierCurveTo(140, gy - 3, 330, gy + 4, 512, gy - 1);
        ctx.stroke();
      }
    }
    const texture = new THREE.CanvasTexture(c);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(1.6, 1.25);
    texture.anisotropy = 4;
    return texture;
  })();

  function makeRugTexture(primary, border, accent) {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 384;
    const ctx = c.getContext('2d');
    ctx.fillStyle = primary;
    ctx.fillRect(0, 0, 512, 384);
    ctx.strokeStyle = border;
    ctx.lineWidth = 16;
    ctx.strokeRect(20, 20, 472, 344);
    ctx.lineWidth = 4;
    ctx.strokeRect(44, 44, 424, 296);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2;
    ctx.setLineDash([10, 8]);
    ctx.strokeRect(66, 66, 380, 252);
    ctx.setLineDash([]);
    // central diamond + snowflake motif
    ctx.save();
    ctx.translate(256, 192);
    ctx.fillStyle = accent;
    ctx.beginPath(); ctx.moveTo(0, -78); ctx.lineTo(108, 0); ctx.lineTo(0, 78); ctx.lineTo(-108, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = primary;
    ctx.beginPath(); ctx.moveTo(0, -56); ctx.lineTo(78, 0); ctx.lineTo(0, 56); ctx.lineTo(-78, 0); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = border;
    ctx.lineWidth = 4;
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 18, Math.sin(a) * 18);
      ctx.lineTo(Math.cos(a) * 52, Math.sin(a) * 52);
      ctx.stroke();
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 34, Math.sin(a) * 34);
        ctx.lineTo(Math.cos(a + s * 0.6) * 46, Math.sin(a + s * 0.6) * 46);
        ctx.stroke();
      }
    }
    ctx.restore();
    const texture = new THREE.CanvasTexture(c);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    return texture;
  }

  const nightTexture = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 512;
    const ctx = c.getContext('2d');
    const g = ctx.createLinearGradient(0, 0, 0, 512);
    g.addColorStop(0, '#0b1c38');
    g.addColorStop(0.55, '#17345a');
    g.addColorStop(1, '#2a5373');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 512, 512);
    ctx.fillStyle = 'rgba(225,240,255,.8)';
    for (let i = 0; i < 70; i++) {
      const x = (i * 73) % 512, y = (i * 41) % 300;
      ctx.beginPath(); ctx.arc(x, y, 0.8 + (i % 3) * 0.7, 0, Math.PI * 2); ctx.fill();
    }
    const moon = ctx.createRadialGradient(360, 120, 4, 360, 120, 90);
    moon.addColorStop(0, 'rgba(255,244,214,.98)');
    moon.addColorStop(0.22, 'rgba(255,236,190,.9)');
    moon.addColorStop(0.5, 'rgba(255,230,180,.22)');
    moon.addColorStop(1, 'rgba(255,230,180,0)');
    ctx.fillStyle = moon;
    ctx.beginPath(); ctx.arc(360, 120, 90, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#dbe8ee';
    ctx.beginPath();
    ctx.moveTo(0, 410);
    ctx.quadraticCurveTo(120, 330, 250, 392);
    ctx.quadraticCurveTo(390, 310, 512, 396);
    ctx.lineTo(512, 512); ctx.lineTo(0, 512); ctx.closePath(); ctx.fill();
    // snow-laden pines outside
    ctx.fillStyle = '#163c42';
    for (const [px, py, sc] of [[70, 420, 1.1], [130, 440, 0.8], [440, 432, 1.0], [395, 450, 0.72]]) {
      for (let k = 0; k < 3; k++) {
        const w = (46 - k * 11) * sc, y = py - k * 34 * sc;
        ctx.beginPath(); ctx.moveTo(px, y - 44 * sc); ctx.lineTo(px - w, y); ctx.lineTo(px + w, y); ctx.closePath(); ctx.fill();
      }
      ctx.fillStyle = 'rgba(240,249,250,.9)';
      for (let k = 0; k < 3; k++) {
        const w = (24 - k * 6) * sc, y = py - k * 34 * sc - 22 * sc;
        ctx.beginPath(); ctx.moveTo(px, y - 16 * sc); ctx.lineTo(px - w, y + 12 * sc); ctx.lineTo(px + w, y + 12 * sc); ctx.closePath(); ctx.fill();
      }
      ctx.fillStyle = '#163c42';
    }
    ctx.fillStyle = 'rgba(255,255,255,.78)';
    for (let i = 0; i < 46; i++) {
      const x = (i * 127 + 31) % 512, y = (i * 83 + 17) % 460;
      ctx.beginPath(); ctx.arc(x, y, 1 + (i % 3) * 0.8, 0, Math.PI * 2); ctx.fill();
    }
    const texture = new THREE.CanvasTexture(c);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    return texture;
  })();

  const pigeonholeTexture = (() => {
    const c = document.createElement('canvas');
    c.width = 768;
    c.height = 384;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#4a3021';
    ctx.fillRect(0, 0, 768, 384);
    ctx.strokeStyle = '#e2bd7d';
    ctx.lineWidth = 10;
    ctx.strokeRect(6, 6, 756, 372);
    const cols = 12, rows = 5;
    const cw = (768 - 28) / cols, ch = (384 - 28) / rows;
    for (let r = 0; r < rows; r++) {
      for (let k = 0; k < cols; k++) {
        const x = 14 + k * cw, y = 14 + r * ch;
        ctx.fillStyle = '#2a1b12';
        ctx.fillRect(x + 3, y + 3, cw - 6, ch - 6);
        if ((r * 12 + k) % 3 !== 0) {
          ctx.fillStyle = (r * 12 + k) % 5 === 0 ? '#b73b3e' : '#f0e5cf';
          ctx.fillRect(x + 9, y + ch - 20, cw - 18, 13);
        }
      }
    }
    const texture = new THREE.CanvasTexture(c);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    return texture;
  })();

  const trailMapTexture = (() => {
    const c = document.createElement('canvas');
    c.width = 640;
    c.height = 420;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#1d3f37';
    ctx.fillRect(0, 0, 640, 420);
    ctx.strokeStyle = '#e7c482';
    ctx.lineWidth = 8;
    ctx.strokeRect(10, 10, 620, 400);
    ctx.strokeStyle = 'rgba(231,196,130,.35)';
    ctx.lineWidth = 2;
    ctx.strokeRect(26, 26, 588, 368);
    // contour lines
    for (let i = 0; i < 5; i++) {
      ctx.strokeStyle = `rgba(170,210,190,${0.16 + i * 0.035})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(190, 190, 50 + i * 30, 40 + i * 24, 0.2, 0, Math.PI * 2);
      ctx.stroke();
    }
    // trails
    ctx.strokeStyle = '#c8b4ff';
    ctx.lineWidth = 4;
    ctx.setLineDash([9, 7]);
    ctx.beginPath();
    ctx.moveTo(500, 300);
    ctx.quadraticCurveTo(420, 250, 360, 260);
    ctx.quadraticCurveTo(310, 200, 250, 210);
    ctx.quadraticCurveTo(200, 170, 190, 150);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = '#9bd6ef';
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(190, 150); ctx.quadraticCurveTo(150, 220, 130, 315); ctx.stroke();
    // markers
    const marks = [[190, 150, '#f7d48c', '雪丘'], [480, 310, '#f3a5a0', '小屋'], [560, 330, '#8fd0b3', '邮局'], [110, 330, '#9bd6ef', '冻湖']];
    for (const [mx, my, col, label] of marks) {
      ctx.fillStyle = col;
      ctx.beginPath(); ctx.arc(mx, my, 10, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(15,32,28,.7)'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#f4ecd9';
      ctx.font = '600 22px "Noto Sans SC", sans-serif';
      ctx.fillText(label, mx + 16, my + 7);
    }
    ctx.fillStyle = '#f6e8ca';
    ctx.font = '700 34px Georgia, serif';
    ctx.fillText('SNOW HILL', 44, 76);
    ctx.fillStyle = '#d6b071';
    ctx.font = '600 22px "Noto Serif SC", serif';
    ctx.fillText('雪丘步道图', 46, 108);
    const texture = new THREE.CanvasTexture(c);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    return texture;
  })();

  const M = {
    floor: new THREE.MeshStandardMaterial({ map: woodFloorTexture, roughness: 0.74 }),
    ceiling: mat('#9f8a72', 0.95),
    beam: mat('#4b3222', 0.86),
    plaster: mat('#e1d1ba', 0.95),
    plasterWarm: mat('#dcc5a6', 0.95),
    wood: mat('#6d4a33', 0.84),
    woodDark: mat('#493022', 0.86),
    woodLight: mat('#986b4a', 0.8),
    greenPanel: mat('#2e5142', 0.86),
    bluePanel: mat('#2c4a5e', 0.86),
    trim: mat('#efe2ca', 0.88),
    red: mat('#9b3339', 0.82),
    redDark: mat('#74272d', 0.86),
    green: mat('#2f5b48', 0.82),
    brass: new THREE.MeshStandardMaterial({ color: '#d9b36e', roughness: 0.32, metalness: 0.66, emissive: '#4a3114', emissiveIntensity: 0.18 }),
    iron: mat('#29313a', 0.55, { metalness: 0.35 }),
    stone: mat('#716a62', 0.92),
    coal: mat('#18181c', 0.6),
    snow: mat('#eef5f4', 0.9),
    glowWarm: new THREE.MeshBasicMaterial({ color: '#ffd790' }),
    glowLav: new THREE.MeshBasicMaterial({ color: '#efe4ff' }),
    window: new THREE.MeshBasicMaterial({ map: nightTexture, toneMapped: false }),
  };

  // ------------------------------------------------------------------ helpers
  function addBox(parent, w, h, d, material, x, y, z, rx = 0, ry = 0, rz = 0) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
    mesh.position.set(x, y, z);
    mesh.rotation.set(rx, ry, rz);
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }
  function addCyl(parent, rTop, rBottom, h, material, x, y, z, rx = 0, ry = 0, rz = 0, seg = 10) {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBottom, h, seg), material);
    mesh.position.set(x, y, z);
    mesh.rotation.set(rx, ry, rz);
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }
  function addBall(parent, radius, material, x, y, z, sx = 1, sy = 1, sz = 1) {
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 12, 9), material);
    mesh.position.set(x, y, z);
    mesh.scale.set(sx, sy, sz);
    parent.add(mesh);
    return mesh;
  }
  function addHalo(parent, color, scale, opacity, x, y, z) {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTexture, color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    sprite.position.set(x, y, z);
    sprite.scale.setScalar(scale);
    parent.add(sprite);
    return sprite;
  }
  function addRug(group, texture, w, d, x, z, y = 0.016) {
    const geo = new THREE.PlaneGeometry(w, d);
    geo.rotateX(-Math.PI / 2);
    const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: texture, roughness: 0.95 }));
    mesh.position.set(x, y, z);
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  }
  function addObstacle(list, x, z, radius, top = 2.2) {
    list.push({ x, z, radius, top });
  }
  function addPendant(group, x, z, { y = 2.25, color = '#ffd49a', intensity = 15, distance = 8, shade = M.red } = {}) {
    addCyl(group, 0.012, 0.012, 0.48, M.brass, x, 2.73, z);
    addCyl(group, 0.08, 0.32, 0.24, shade, x, y + 0.14, z);
    addBall(group, 0.09, M.glowWarm, x, y - 0.02, z);
    addHalo(group, color, 1.35, 0.24, x, y - 0.02, z);
    const light = new THREE.PointLight(color, intensity, distance, 2);
    light.position.set(x, y - 0.02, z);
    group.add(light);
    return light;
  }
  function makeTree(group, x, z, h = 1.7, r = 0.48) {
    addCyl(group, 0.055, 0.075, h * 0.28, M.woodDark, x, h * 0.14, z);
    const tiers = [[0.42, 0.72, 0.42], [0.34, 0.62, 0.86], [0.25, 0.52, 1.25]];
    const greenA = mat('#1d5042', 0.9);
    const greenB = mat('#286152', 0.88);
    for (let i = 0; i < tiers.length; i++) {
      const [rr, hh, cy] = tiers[i];
      addCyl(group, 0.02, rr * (r / 0.48), hh * h / 1.7, i % 2 ? greenB : greenA, x, cy * h / 1.7, z, 0, 0, 0, 10);
      addCyl(group, 0.018, rr * 0.72 * (r / 0.48), hh * 0.34 * h / 1.7, M.snow, x, (cy + 0.15) * h / 1.7, z, 0, 0, 0, 10);
    }
    const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.09, 0), new THREE.MeshStandardMaterial({
      color: '#ffe0a0', emissive: '#ffc35c', emissiveIntensity: 2, roughness: 0.3,
    }));
    star.position.set(x, h + 0.12, z);
    group.add(star);
    addHalo(group, '#ffd38a', 0.9, 0.32, x, h + 0.12, z);
    // a few baubles
    for (const [bx, by, bz, col] of [[0.2, 0.48, 0.16, '#c93b42'], [-0.19, 0.7, 0.14, '#f0cc7c'], [0.08, 0.9, 0.17, '#8fd1e8'], [-0.12, 0.46, -0.2, '#c93b42']]) {
      addBall(group, 0.045, mat(col, 0.35, { metalness: 0.35 }), x + bx * (r / 0.48), by * h / 1.7, z + bz, 1, 1, 1);
    }
  }
  function makeWreath(group, x, y, z, radius = 0.16) {
    const wreath = new THREE.Mesh(new THREE.TorusGeometry(radius, radius * 0.3, 7, 16), M.green);
    wreath.position.set(x, y, z);
    group.add(wreath);
    addBall(group, radius * 0.24, M.red, x, y - radius * 0.8, z + 0.02, 1.2, 0.7, 0.5);
    addBall(group, radius * 0.09, M.brass, x, y, z + 0.02);
  }
  function makeWindow(group, w, d, x, ww, wh, sillY) {
    const z0 = -d / 2;
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(ww, wh), M.window);
    glass.position.set(x, sillY + wh / 2, z0 + 0.028);
    group.add(glass);
    const frameZ = z0 + 0.062;
    addBox(group, ww + 0.24, 0.1, 0.08, M.trim, x, sillY + wh + 0.05, frameZ);
    addBox(group, ww + 0.24, 0.1, 0.08, M.trim, x, sillY - 0.05, frameZ);
    addBox(group, 0.09, wh + 0.1, 0.08, M.trim, x - ww / 2 - 0.045, sillY + wh / 2, frameZ);
    addBox(group, 0.09, wh + 0.1, 0.08, M.trim, x + ww / 2 + 0.045, sillY + wh / 2, frameZ);
    addBox(group, 0.035, wh, 0.035, M.trim, x, sillY + wh / 2, frameZ + 0.025);
    addBox(group, ww, 0.035, 0.035, M.trim, x, sillY + wh / 2, frameZ + 0.025);
    addBox(group, ww + 0.36, 0.075, 0.24, M.wood, x, sillY - 0.09, z0 + 0.11);
    // a little snow gathered on the sill
    addBall(group, 0.1, M.snow, x - ww * 0.3, sillY - 0.03, z0 + 0.23, 1.5, 0.35, 0.7);
    addBall(group, 0.08, M.snow, x + ww * 0.25, sillY - 0.03, z0 + 0.23, 1.2, 0.32, 0.6);
  }
  function buildShell(group, spec) {
    const { w, d, h = 2.8, wallMat, wainscotMat, doorX, doorMat, windowX, windowW, windowY = 1.62, windowH = 1.02 } = spec;
    const southGroup = new THREE.Group();
    group.add(southGroup);
    addBox(group, w, 0.12, d, M.floor, 0, -0.06, 0);
    addBox(group, w + 0.28, 0.1, d + 0.28, M.ceiling, 0, h + 0.05, 0);
    for (const bz of [-d / 4, 0, d / 4]) addBox(group, w + 0.05, 0.14, 0.16, M.beam, 0, h - 0.08, bz);
    // walls (single-sided planes facing inward; the south wall disappears in the dollhouse view)
    function wallPlane(width, x, z, ry, material, parent = group) {
      const plane = new THREE.Mesh(new THREE.PlaneGeometry(width, h), material);
      plane.position.set(x, h / 2, z);
      plane.rotation.y = ry;
      plane.receiveShadow = true;
      parent.add(plane);
      return plane;
    }
    wallPlane(w + 0.3, 0, -d / 2, 0, wallMat);
    wallPlane(w + 0.3, 0, d / 2, Math.PI, wallMat, southGroup);
    wallPlane(d + 0.3, -w / 2, 0, Math.PI / 2, wallMat);
    wallPlane(d + 0.3, w / 2, 0, -Math.PI / 2, wallMat);
    // wainscot panels and rails
    addBox(group, w, 0.88, 0.05, wainscotMat, 0, 0.48, -d / 2 + 0.028);
    addBox(southGroup, w, 0.88, 0.05, wainscotMat, 0, 0.48, d / 2 - 0.028);
    addBox(group, 0.05, 0.88, d, wainscotMat, -w / 2 + 0.028, 0.48, 0);
    addBox(group, 0.05, 0.88, d, wainscotMat, w / 2 - 0.028, 0.48, 0);
    addBox(group, w, 0.065, 0.085, M.trim, 0, 0.95, -d / 2 + 0.045);
    addBox(southGroup, w, 0.065, 0.085, M.trim, 0, 0.95, d / 2 - 0.045);
    addBox(group, 0.085, 0.065, d, M.trim, -w / 2 + 0.045, 0.95, 0);
    addBox(group, 0.085, 0.065, d, M.trim, w / 2 - 0.045, 0.95, 0);
    // baseboards
    addBox(group, w, 0.13, 0.06, M.trim, 0, 0.065, -d / 2 + 0.03);
    addBox(group, 0.06, 0.13, d, M.trim, -w / 2 + 0.03, 0.065, 0);
    addBox(group, 0.06, 0.13, d, M.trim, w / 2 - 0.03, 0.065, 0);
    // corner posts (the south pair belongs to the cutaway wall)
    for (const sx of [-1, 1]) {
      addBox(group, 0.11, h, 0.11, M.woodDark, sx * (w / 2 - 0.01), h / 2, -(d / 2 - 0.01));
      addBox(southGroup, 0.11, h, 0.11, M.woodDark, sx * (w / 2 - 0.01), h / 2, d / 2 - 0.01);
    }
    // interior door on the south wall
    const dz = d / 2 - 0.02;
    addBox(southGroup, 0.9, 1.94, 0.07, doorMat, doorX, 0.99, dz);
    addBox(southGroup, 0.72, 0.72, 0.025, M.woodDark, doorX, 0.56, dz - 0.05);
    addBox(southGroup, 0.72, 0.72, 0.025, M.woodDark, doorX, 1.42, dz - 0.05);
    addBox(southGroup, 0.11, 2.08, 0.1, M.trim, doorX - 0.52, 1.02, dz - 0.015);
    addBox(southGroup, 0.11, 2.08, 0.1, M.trim, doorX + 0.52, 1.02, dz - 0.015);
    addBox(southGroup, 1.16, 0.13, 0.1, M.trim, doorX, 2.05, dz - 0.015);
    addBall(southGroup, 0.05, M.brass, doorX + 0.32, 1.02, dz - 0.075);
    makeWreath(southGroup, doorX, 1.52, dz - 0.045, 0.15);
    // warm sconce beside the door
    addBox(southGroup, 0.11, 0.16, 0.11, M.glowWarm, doorX - 0.72, 2.02, d / 2 - 0.075);
    addBox(southGroup, 0.14, 0.04, 0.14, M.iron, doorX - 0.72, 2.13, d / 2 - 0.075);
    addHalo(southGroup, '#ffc877', 0.95, 0.3, doorX - 0.72, 2.02, d / 2 - 0.18);
    // doormat
    const rugMat = makeRugTexture('#5a2a2d', '#e0b978', '#f1e2c6');
    const matGeo = new THREE.PlaneGeometry(1.05, 0.52);
    matGeo.rotateX(-Math.PI / 2);
    const doormat = new THREE.Mesh(matGeo, new THREE.MeshStandardMaterial({ map: rugMat, roughness: 0.95 }));
    doormat.position.set(doorX, 0.018, d / 2 - 0.46);
    southGroup.add(doormat);
    // window
    makeWindow(group, w, d, windowX, windowW, windowH, windowY);
    return southGroup;
  }

  function makeArmchair(group, x, z, colorMat, accMat, rot = 0) {
    const chair = new THREE.Group();
    chair.position.set(x, 0, z);
    chair.rotation.y = rot;
    group.add(chair);
    addBox(chair, 0.86, 0.24, 0.82, M.woodDark, 0, 0.16, 0);
    addBox(chair, 0.72, 0.17, 0.68, colorMat, 0, 0.44, -0.02);
    addBox(chair, 0.7, 0.14, 0.62, accMat, 0, 0.55, -0.04);
    addBox(chair, 0.78, 0.78, 0.16, colorMat, 0, 0.79, 0.34);
    addBox(chair, 0.62, 0.56, 0.07, accMat, 0, 0.84, 0.25);
    addBox(chair, 0.16, 0.4, 0.78, colorMat, -0.44, 0.55, 0.0);
    addBox(chair, 0.16, 0.4, 0.78, colorMat, 0.44, 0.55, 0.0);
    addBox(chair, 0.12, 0.18, 0.12, M.woodDark, -0.34, 0.09, -0.32);
    addBox(chair, 0.12, 0.18, 0.12, M.woodDark, 0.34, 0.09, -0.32);
    addBox(chair, 0.12, 0.18, 0.12, M.woodDark, -0.34, 0.09, 0.32);
    addBox(chair, 0.12, 0.18, 0.12, M.woodDark, 0.34, 0.09, 0.32);
    // a folded blanket over the arm
    addBox(chair, 0.2, 0.05, 0.5, accMat, 0.44, 0.77, 0.02);
  }
  function makeMug(group, x, y, z, color = '#f1e6d2') {
    addCyl(group, 0.045, 0.04, 0.09, mat(color, 0.6), x, y + 0.045, z, 0, 0, 0, 10);
    addCyl(group, 0.034, 0.034, 0.006, mat('#5a3522', 0.6), x, y + 0.091, z, 0, 0, 0, 10);
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.009, 5, 10, Math.PI * 1.3), mat(color, 0.6));
    handle.position.set(x + 0.055, y + 0.05, z);
    handle.rotation.y = 0.2;
    group.add(handle);
  }

  // ------------------------------------------------------------------ room builds
  function buildPostOffice() {
    const w = 4.6, d = 3.1, doorX = 0.1;
    const group = new THREE.Group();
    const obstacles = [];
    const anims = [];
    const southGroup = buildShell(group, { w, d, wallMat: M.plaster, wainscotMat: M.greenPanel, doorX, doorMat: M.green, windowX: 1.22, windowW: 1.12, windowY: 1.62, windowH: 1.0 });
    addPendant(group, -0.35, -0.05, { intensity: 15, color: '#ffd49a', shade: M.green });
    addRug(group, makeRugTexture('#2a455c', '#e7c17e', '#dfeaf0'), 2.9, 1.9, -0.1, 0.25);

    // Pigeonhole wall behind the counter
    const pigeon = new THREE.Mesh(
      new THREE.PlaneGeometry(2.05, 1.02),
      new THREE.MeshStandardMaterial({ map: pigeonholeTexture, roughness: 0.8, emissive: '#ffffff', emissiveMap: pigeonholeTexture, emissiveIntensity: 0.12 }),
    );
    pigeon.position.set(-0.45, 1.82, -d / 2 + 0.06);
    group.add(pigeon);
    addBox(group, 2.17, 0.08, 0.1, M.trim, -0.45, 2.36, -d / 2 + 0.08);
    addBox(group, 2.17, 0.08, 0.1, M.trim, -0.45, 1.28, -d / 2 + 0.08);
    addBox(group, 0.08, 1.12, 0.1, M.trim, -1.52, 1.82, -d / 2 + 0.08);
    addBox(group, 0.08, 1.12, 0.1, M.trim, 0.62, 1.82, -d / 2 + 0.08);

    // long service counter
    const counterZ = -d / 2 + 0.5;
    addBox(group, 2.02, 0.94, 0.56, M.woodLight, -0.45, 0.5, counterZ);
    addBox(group, 2.1, 0.065, 0.64, M.wood, -0.45, 1.0, counterZ);
    addBox(group, 2.02, 0.08, 0.05, M.trim, -0.45, 0.91, counterZ + 0.29);
    for (const px of [-1.06, -0.45, 0.16]) addBox(group, 0.5, 0.62, 0.025, M.greenPanel, px, 0.5, counterZ + 0.292);
    addObstacle(obstacles, -1.15, counterZ, 0.5, 1.3);
    addObstacle(obstacles, -0.45, counterZ, 0.5, 1.3);
    addObstacle(obstacles, 0.25, counterZ, 0.5, 1.3);
    // things on the counter
    addBall(group, 0.055, M.brass, -1.18, 1.09, counterZ + 0.02);
    addCyl(group, 0.07, 0.085, 0.04, M.brass, -1.18, 1.04, counterZ + 0.02);
    for (const [lx, lz, rot] of [[-0.78, -0.04, -0.15], [-0.62, 0.03, 0.18], [-0.7, 0.08, 0.05]]) {
      addBox(group, 0.22, 0.012, 0.15, mat('#f0e7d4', 0.8), lx, 1.048, counterZ + lz, 0, rot, 0);
    }
    addBox(group, 0.25, 0.15, 0.08, mat('#3a6d58', 0.7), 0.2, 1.12, counterZ - 0.08);
    const deskLight = new THREE.PointLight('#ffcf96', 4.5, 3.2, 2);
    deskLight.position.set(-0.2, 1.65, counterZ + 0.25);
    group.add(deskLight);
    addBox(group, 0.09, 0.09, 0.09, M.glowWarm, -0.72, 1.68, counterZ - 0.12);
    addBox(group, 0.12, 0.03, 0.12, M.brass, -0.72, 1.76, counterZ - 0.12);

    // sorting desk on the west wall
    const deskX = -w / 2 + 0.5;
    addBox(group, 0.62, 0.8, 1.12, M.wood, deskX, 0.4, -0.35);
    addBox(group, 0.7, 0.06, 1.2, M.woodLight, deskX, 0.83, -0.35);
    addBox(group, 0.58, 0.1, 1.08, M.woodDark, deskX, 0.12, -0.35);
    for (const [lx, lz, rot] of [[-1.95, -0.56, -0.2], [-1.86, -0.48, 0.15], [-1.98, -0.28, 0.3], [-1.86, -0.18, -0.08]]) {
      addBox(group, 0.2, 0.014, 0.15, mat('#f1e8d4', 0.8), lx, 0.867, lz, 0, rot, 0);
    }
    addCyl(group, 0.04, 0.05, 0.1, mat('#2c3b56', 0.4), -1.9, 0.91, -0.78, 0, 0, 0, 10);
    addCyl(group, 0.012, 0.02, 0.18, mat('#e9d7b6', 0.75), -1.9, 1.02, -0.78, 0.28, 0, 0.1, 6);
    addObstacle(obstacles, deskX, -0.35, 0.56, 1.25);

    // parcel shelf along the west wall
    const shelfX = -w / 2 + 0.26;
    addBox(group, 0.4, 1.9, 0.86, M.woodDark, shelfX, 1.0, 0.78);
    for (const sy of [0.35, 0.78, 1.2, 1.62]) addBox(group, 0.37, 0.04, 0.82, M.woodLight, shelfX + 0.01, sy, 0.78);
    const parcelMats = [mat('#b48a5c', 0.8), mat('#9d4140', 0.8), mat('#3c6959', 0.8), mat('#e4d6bc', 0.84), mat('#3b5b80', 0.82)];
    for (const [py, pz, pw, ph, pd, mi] of [[0.6, 0.62, 0.26, 0.22, 0.3, 0], [0.6, 0.94, 0.22, 0.18, 0.24, 1], [1.04, 0.7, 0.24, 0.26, 0.26, 2], [1.04, 1.0, 0.2, 0.2, 0.22, 3], [1.45, 0.7, 0.3, 0.22, 0.28, 4], [1.45, 0.98, 0.22, 0.24, 0.22, 0], [1.85, 0.82, 0.26, 0.2, 0.3, 1]]) {
      addBox(group, pw, ph, pd, parcelMats[mi], shelfX + 0.05, py, pz);
      addBox(group, pw + 0.01, 0.02, 0.035, M.trim, shelfX + 0.05, py, pz);
    }
    addObstacle(obstacles, shelfX, 0.78, 0.42, 2.1);

    // little Christmas tree near the front-left corner
    makeTree(group, -1.4, 1.02, 1.62, 0.4);
    addObstacle(obstacles, -1.4, 1.02, 0.36, 1.85);

    // pot-bellied stove on the right
    const stoveX = 1.72, stoveZ = -0.5;
    addCyl(group, 0.34, 0.4, 0.16, M.iron, stoveX, 0.08, stoveZ, 0, 0, 0, 14);
    addCyl(group, 0.3, 0.33, 0.95, M.iron, stoveX, 0.62, stoveZ, 0, 0, 0, 14);
    addCyl(group, 0.2, 0.24, 0.1, M.iron, stoveX, 1.13, stoveZ, 0, 0, 0, 12);
    addCyl(group, 0.065, 0.085, 1.6, M.iron, stoveX, 1.95, stoveZ - 0.05, 0, 0, 0, 10);
    const fireDoor = addBox(group, 0.24, 0.25, 0.04, M.coal, stoveX, 0.62, stoveZ + 0.31);
    addBox(group, 0.16, 0.16, 0.05, new THREE.MeshBasicMaterial({ color: '#ffb04d' }), stoveX, 0.6, stoveZ + 0.33);
    addHalo(group, '#ffb365', 1.0, 0.28, stoveX, 0.68, stoveZ + 0.43);
    addCyl(group, 0.16, 0.2, 0.17, M.brass, stoveX, 1.27, stoveZ, 0, 0, 0, 12);
    addBall(group, 0.1, M.brass, stoveX, 1.37, stoveZ, 1, 0.7, 1);
    addObstacle(obstacles, stoveX, stoveZ, 0.5, 1.4);
    addObstacle(obstacles, stoveX, stoveZ - 0.05, 0.36, 2.5);

    // small post-office details: a parcel by the door and a wall clock
    addBox(group, 0.34, 0.28, 0.3, parcelMats[0], -0.82, 0.14, 1.02, 0, 0.4, 0);
    addBox(group, 0.35, 0.025, 0.035, M.trim, -0.82, 0.14, 1.02, 0, 0.4, 0);
    addObstacle(obstacles, -0.82, 1.02, 0.28, 0.55);

    // framed poster on the east wall
    const poster = document.createElement('canvas');
    poster.width = 512; poster.height = 640;
    const pc = poster.getContext('2d');
    pc.fillStyle = '#173b36'; pc.fillRect(0, 0, 512, 640);
    pc.strokeStyle = '#e6bf7a'; pc.lineWidth = 10; pc.strokeRect(14, 14, 484, 612);
    pc.fillStyle = '#f5e8cf'; pc.textAlign = 'center';
    pc.font = '700 72px Georgia, serif'; pc.fillText('POLAR', 256, 200); pc.fillText('POST', 256, 290);
    pc.fillStyle = '#d9b36e'; pc.font = '600 38px Georgia, serif'; pc.fillText('NORTH POLE', 256, 365);
    pc.strokeStyle = 'rgba(230,191,122,.5)'; pc.lineWidth = 2; pc.beginPath(); pc.moveTo(100, 400); pc.lineTo(412, 400); pc.stroke();
    pc.fillStyle = '#cfe8e2'; pc.font = '500 28px Georgia, serif';
    pc.fillText('Letters carried', 256, 456); pc.fillText('by starlight', 256, 498);
    pc.fillStyle = '#e8c07a'; pc.beginPath();
    for (let i = 0; i < 10; i++) { const rr = i % 2 ? 12 : 28, a = -Math.PI / 2 + i * Math.PI / 5; pc.lineTo(256 + Math.cos(a) * rr, 552 + Math.sin(a) * rr); }
    pc.closePath(); pc.fill();
    const posterTex = new THREE.CanvasTexture(poster);
    posterTex.colorSpace = THREE.SRGBColorSpace;
    const posterMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.78, 0.98), new THREE.MeshStandardMaterial({ map: posterTex, roughness: 0.85 }));
    posterMesh.position.set(w / 2 - 0.028, 1.65, -0.15);
    posterMesh.rotation.y = -Math.PI / 2;
    group.add(posterMesh);
    addBox(group, 0.04, 1.06, 0.86, M.woodDark, w / 2 - 0.015, 1.65, -0.15);

    return {
      group, obstacles, anims, southGroup, halfD: d / 2,
      spawn: { x: doorX, z: d / 2 - 1.25, yaw: 0 },
      bounds: { minX: -w / 2 + 0.34, maxX: w / 2 - 0.34, minZ: -d / 2 + 0.34, maxZ: d / 2 - 0.34 },
    };
  }

  function buildCocoaCabin() {
    const w = 4.7, d = 3.25, doorX = 1.25;
    const group = new THREE.Group();
    const obstacles = [];
    const anims = [];
    const southGroup = buildShell(group, { w, d, wallMat: M.plasterWarm, wainscotMat: M.wood, doorX, doorMat: M.red, windowX: 1.0, windowW: 1.0, windowY: 1.64, windowH: 1.0 });
    addPendant(group, -0.35, 0.1, { intensity: 12, color: '#ffd49a', shade: M.red });
    addRug(group, makeRugTexture('#6a2c31', '#edc883', '#f5e7cb'), 2.75, 1.95, -0.4, 0.25);

    // stone fireplace on the north wall
    const fx = -0.65, north = -d / 2;
    addBox(group, 1.5, 0.13, 0.62, M.stone, fx, 0.065, north + 0.34);
    for (const side of [-1, 1]) addBox(group, 0.24, 1.48, 0.38, M.stone, fx + side * 0.6, 0.78, north + 0.2);
    addBox(group, 1.48, 0.18, 0.48, M.stone, fx, 1.54, north + 0.25);
    addBox(group, 1.12, 1.0, 0.24, M.stone, fx, 2.12, north + 0.13);
    addBox(group, 0.76, 1.12, 0.2, M.coal, fx, 0.7, north + 0.2);
    addBox(group, 1.56, 0.07, 0.58, M.woodDark, fx, 1.66, north + 0.27);
    addBox(group, 0.7, 0.1, 0.16, M.woodDark, fx, 0.25, north + 0.35);
    addCyl(group, 0.07, 0.075, 0.62, M.woodDark, fx - 0.16, 0.26, north + 0.36, 0, 0, Math.PI / 2, 8);
    addCyl(group, 0.06, 0.065, 0.55, M.woodDark, fx + 0.13, 0.32, north + 0.34, 0, 0.2, Math.PI / 2, 8);
    addObstacle(obstacles, fx, north + 0.35, 0.74, 1.65);
    // flames
    const flameMats = [
      new THREE.MeshBasicMaterial({ color: '#ffcf78', transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }),
      new THREE.MeshBasicMaterial({ color: '#ff9d45', transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }),
      new THREE.MeshBasicMaterial({ color: '#ffe6a4', transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false }),
    ];
    const flames = [];
    const flameDefs = [[-0.16, 0.46, 0.11, 0.5, 0], [0.13, 0.44, 0.12, 0.46, 1], [0.0, 0.52, 0.15, 0.62, 2], [-0.04, 0.38, 0.08, 0.34, 1]];
    for (const [fdx, fy, fr, fh, mi] of flameDefs) {
      const flame = new THREE.Mesh(new THREE.ConeGeometry(fr, fh, 7), flameMats[mi]);
      flame.position.set(fx + fdx, fy, north + 0.38);
      group.add(flame);
      flames.push({ mesh: flame, baseY: fy, phase: Math.random() * 6 });
    }
    const fireLight = new THREE.PointLight('#ff9c52', 14, 7.5, 2);
    fireLight.position.set(fx, 0.9, north + 0.9);
    group.add(fireLight);
    anims.push({ type: 'fire', light: fireLight, base: 14, flames });
    addHalo(group, '#ffa052', 2.0, 0.22, fx, 0.8, north + 0.5);

    // mantel decorations: wreath above the fire, stockings and candles
    makeWreath(group, fx, 2.16, north + 0.255, 0.23);
    for (const [sx, color] of [[-0.42, M.red], [0.0, M.trim], [0.42, M.green]]) {
      addBox(group, 0.18, 0.3, 0.07, color, fx + sx, 1.5, north + 0.58);
      addBox(group, 0.24, 0.06, 0.08, M.trim, fx + sx, 1.36, north + 0.6);
      addBox(group, 0.17, 0.1, 0.08, M.trim, fx + sx, 1.7, north + 0.58);
    }
    for (const cx of [fx - 0.62, fx + 0.62]) {
      addCyl(group, 0.045, 0.05, 0.22, M.trim, cx, 1.82, north + 0.36);
      addBall(group, 0.035, M.glowWarm, cx, 1.96, north + 0.36);
      addHalo(group, '#ffd38a', 0.55, 0.26, cx, 1.97, north + 0.36);
    }

    // two armchairs and the cocoa table
    makeArmchair(group, -1.65, 0.2, M.red, M.redDark, -0.17);
    makeArmchair(group, 0.35, 0.08, M.green, mat('#234435', 0.86), 0.17);
    addObstacle(obstacles, -1.65, 0.2, 0.58, 1.4);
    addObstacle(obstacles, 0.35, 0.08, 0.58, 1.4);
    const tx = -0.68, tz = 0.62;
    addCyl(group, 0.42, 0.42, 0.06, M.woodLight, tx, 0.48, tz, 0, 0, 0, 22);
    addCyl(group, 0.07, 0.16, 0.44, M.woodDark, tx, 0.24, tz, 0, 0, 0, 10);
    addCyl(group, 0.24, 0.28, 0.05, M.woodDark, tx, 0.035, tz, 0, 0, 0, 16);
    makeMug(group, tx - 0.14, 0.51, tz + 0.08, '#f2e7d4');
    makeMug(group, tx + 0.15, 0.51, tz - 0.07, '#d7e5e2');
    // plate with cookies
    addCyl(group, 0.13, 0.14, 0.018, M.trim, tx + 0.02, 0.522, tz + 0.17, 0, 0, 0, 16);
    for (const [cx, cz] of [[-0.04, 0.17], [0.05, 0.16], [0.02, 0.23]]) addCyl(group, 0.038, 0.038, 0.014, mat('#c28a4d', 0.8), tx + cx, 0.54, tz + cz, 0, 0, 0, 10);
    addObstacle(obstacles, tx, tz, 0.5, 1.0);

    // cocoa shelf on the left wall
    const shelfX = -w / 2 + 0.28;
    addBox(group, 0.46, 1.45, 1.025, M.woodDark, shelfX, 1.0, 0.78);
    for (const sy of [0.35, 0.78, 1.2, 1.6]) addBox(group, 0.42, 0.04, 0.98, M.woodLight, shelfX + 0.01, sy, 0.78);
    const jarColors = ['#e9dcc5', '#d9c09a', '#b9793e', '#e8d4b2', '#9a4a3e'];
    for (let i = 0; i < 8; i++) {
      const jy = i < 2 ? 0.6 : i < 4 ? 1.02 : i < 6 ? 1.44 : 1.84;
      const jz = i % 2 ? 0.58 : 0.92;
      addCyl(group, 0.085, 0.08, 0.22, mat(jarColors[i % jarColors.length], 0.55), shelfX + 0.06, jy + 0.11, jz, 0, 0, 0, 12);
      addCyl(group, 0.095, 0.095, 0.03, M.trim, shelfX + 0.06, jy + 0.235, jz, 0, 0, 0, 12);
    }
    addObstacle(obstacles, shelfX, 0.78, 0.44, 2.1);

    // Christmas tree in the north-east corner
    makeTree(group, 1.82, -0.98, 1.9, 0.38);
    addObstacle(obstacles, 1.82, -0.98, 0.38, 2.1);

    return {
      group, obstacles, anims, southGroup, halfD: d / 2,
      spawn: { x: doorX, z: d / 2 - 1.2, yaw: 0.4 },
      bounds: { minX: -w / 2 + 0.34, maxX: w / 2 - 0.34, minZ: -d / 2 + 0.34, maxZ: d / 2 - 0.34 },
    };
  }

  function buildHillHut() {
    const w = 4.4, d = 2.9, doorX = -1.3;
    const group = new THREE.Group();
    const obstacles = [];
    const anims = [];
    const southGroup = buildShell(group, { w, d, wallMat: mat('#6f523b', 0.88), wainscotMat: M.greenPanel, doorX, doorMat: M.green, windowX: 1.15, windowW: 1.35, windowY: 1.64, windowH: 1.02 });
    addPendant(group, -0.05, 0.0, { intensity: 14, color: '#ffd49a', shade: M.green });
    addRug(group, makeRugTexture('#294439', '#e7c17e', '#e8efe8'), 1.5, 1.05, -0.15, 0.28);

    // big trail map on the north wall
    const mapFrame = addBox(group, 1.34, 0.92, 0.07, M.woodDark, -0.42, 1.72, -d / 2 + 0.075);
    const map = new THREE.Mesh(
      new THREE.PlaneGeometry(1.24, 0.82),
      new THREE.MeshStandardMaterial({ map: trailMapTexture, roughness: 0.82, emissive: '#ffffff', emissiveMap: trailMapTexture, emissiveIntensity: 0.16 }),
    );
    map.position.set(-0.42, 1.72, -d / 2 + 0.115);
    group.add(map);
    addBox(group, 0.06, 1.04, 0.06, M.woodDark, -0.42, 1.72, -d / 2 + 0.11);
    addObstacle(obstacles, -0.42, -d / 2 + 0.45, 0.28, 1.2);
    // small console under the map
    addBox(group, 1.05, 0.08, 0.3, M.woodLight, -0.42, 0.86, -d / 2 + 0.3);
    addBox(group, 0.07, 0.82, 0.07, M.woodDark, -0.9, 0.42, -d / 2 + 0.32);
    addBox(group, 0.07, 0.82, 0.07, M.woodDark, 0.06, 0.42, -d / 2 + 0.32);
    addCyl(group, 0.06, 0.075, 0.24, M.brass, -0.74, 1.02, -d / 2 + 0.3);
    addBall(group, 0.04, M.glowWarm, -0.74, 1.17, -d / 2 + 0.3);
    addHalo(group, '#ffd38a', 0.7, 0.25, -0.74, 1.17, -d / 2 + 0.36);

    // sled rack along the west wall
    const rackX = -w / 2 + 0.3;
    addBox(group, 0.5, 1.9, 0.12, M.woodDark, rackX, 0.98, -0.52);
    addBox(group, 0.5, 1.9, 0.12, M.woodDark, rackX, 0.98, 0.06);
    addBox(group, 0.56, 0.1, 0.72, M.wood, rackX + 0.03, 0.5, -0.23);
    addBox(group, 0.56, 0.1, 0.72, M.wood, rackX + 0.03, 1.0, -0.23);
    for (const [sz, color] of [[-0.44, M.red], [0.0, M.green]]) {
      const sledge = new THREE.Group();
      sledge.position.set(rackX + 0.3, 0.2, sz);
      sledge.rotation.set(0, 0, -0.2);
      group.add(sledge);
      for (const side of [-0.15, 0.15]) {
        addBox(sledge, 0.04, 1.28, 0.06, M.wood, side, 0.64, 0);
        const curl = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.024, 5, 9, Math.PI), M.wood);
        curl.position.set(side, 1.3, 0);
        sledge.add(curl);
      }
      for (let k = 0; k < 5; k++) addBox(sledge, 0.34, 0.035, 0.1, color, 0, 0.2 + k * 0.24, 0);
    }
    addObstacle(obstacles, rackX + 0.05, -0.23, 0.58, 1.9);

    // telescope in front of the north window
    const scope = new THREE.Group();
    scope.position.set(1.35, 0, -0.92);
    group.add(scope);
    for (let i = 0; i < 3; i++) {
      const a = i / 3 * Math.PI * 2 + 0.4;
      addCyl(scope, 0.022, 0.028, 1.02, M.woodDark, Math.cos(a) * 0.17, 0.48, Math.sin(a) * 0.17, Math.sin(a) * 0.3, 0, -Math.cos(a) * 0.3, 6);
    }
    const tube = addCyl(scope, 0.07, 0.095, 0.9, M.brass, 0, 1.15, 0.02, 1.1, 0.5, 0.1, 12);
    addCyl(scope, 0.065, 0.065, 0.03, new THREE.MeshStandardMaterial({ color: '#c2e5f3', emissive: '#6ca7c7', emissiveIntensity: 0.8, roughness: 0.2, metalness: 0.4 }), 0.17, 1.19, 0.4, 1.1, 0.5, 0.1, 12);
    addObstacle(obstacles, 1.35, -0.92, 0.38, 1.7);

    // bench on the east wall
    addBox(group, 0.38, 0.08, 1.0, M.woodLight, w / 2 - 0.42, 0.46, 0.32);
    addBox(group, 0.08, 0.42, 1.0, M.wood, w / 2 - 0.24, 0.72, 0.32);
    for (const sz of [-0.1, 0.76]) addBox(group, 0.3, 0.08, 0.12, M.woodDark, w / 2 - 0.42, 0.42, 0.32 + sz * 0.8);
    addBox(group, 0.32, 0.14, 0.42, mat('#d5c4a3', 0.86), w / 2 - 0.42, 0.57, 0.34);
    addObstacle(obstacles, w / 2 - 0.4, 0.32, 0.42, 1.05);

    // little stove on the right side
    const stoveX = 1.52, stoveZ = 0.72;
    addCyl(group, 0.32, 0.38, 0.15, M.iron, stoveX, 0.075, stoveZ, 0, 0, 0, 14);
    addCyl(group, 0.28, 0.31, 0.9, M.iron, stoveX, 0.58, stoveZ, 0, 0, 0, 14);
    addCyl(group, 0.19, 0.22, 0.1, M.iron, stoveX, 1.07, stoveZ, 0, 0, 0, 12);
    addCyl(group, 0.065, 0.08, 1.6, M.iron, stoveX, 1.9, stoveZ - 0.04, 0, 0, 0, 10);
    addBox(group, 0.22, 0.22, 0.04, M.coal, stoveX, 0.58, stoveZ + 0.29);
    addBox(group, 0.15, 0.15, 0.05, new THREE.MeshBasicMaterial({ color: '#ffb04d' }), stoveX, 0.56, stoveZ + 0.31);
    addHalo(group, '#ffb365', 0.95, 0.26, stoveX, 0.64, stoveZ + 0.4);
    addCyl(group, 0.14, 0.17, 0.1, mat('#6b7f8a', 0.5), stoveX, 1.22, stoveZ, 0, 0, 0, 14);
    addObstacle(obstacles, stoveX, stoveZ, 0.48, 1.35);
    addObstacle(obstacles, stoveX, stoveZ, 0.34, 2.5);

    // snowshoes / skis leaning by the door
    for (const s of [-1, 1]) {
      addBox(group, 0.09, 1.5, 0.035, M.woodLight, 0.35 + s * 0.07, 0.78, 1.04, 0, 0.18 * s, 0.1);
      addBox(group, 0.025, 0.08, 0.12, M.brass, 0.35 + s * 0.07, 0.75, 1.09);
    }
    addObstacle(obstacles, 0.36, 1.03, 0.22, 1.65);

    return {
      group, obstacles, anims, southGroup, halfD: d / 2,
      spawn: { x: doorX, z: d / 2 - 1.05, yaw: 0 },
      bounds: { minX: -w / 2 + 0.34, maxX: w / 2 - 0.34, minZ: -d / 2 + 0.34, maxZ: d / 2 - 0.34 },
    };
  }

  const ROOM_DEFS = {
    post: { name: '雪林邮局', build: buildPostOffice },
    cocoa: { name: '热可可木屋', build: buildCocoaCabin },
    hut: { name: '雪丘小屋', build: buildHillHut },
  };

  function enter(id) {
    const def = ROOM_DEFS[id];
    if (!def) return false;
    if (!def.room) {
      def.room = def.build();
      def.room.group.visible = false;
      scene.add(def.room.group);
    }
    if (activeRoom) activeRoom.group.visible = false;
    activeRoom = def.room;
    activeRoom.group.visible = true;
    activeId = id;
    activeObstacles.length = 0;
    activeObstacles.push(...activeRoom.obstacles);
    bounds.minX = activeRoom.bounds.minX;
    bounds.maxX = activeRoom.bounds.maxX;
    bounds.minZ = activeRoom.bounds.minZ;
    bounds.maxZ = activeRoom.bounds.maxZ;
    spawnState.x = activeRoom.spawn.x;
    spawnState.z = activeRoom.spawn.z;
    spawnState.yaw = activeRoom.spawn.yaw;
    scene.add(character.group);
    interiorWalk.start();
    return true;
  }
  function leave() {
    interiorWalk.stop();
    if (activeRoom) activeRoom.group.visible = false;
    activeRoom = null;
    activeId = null;
  }
  function reset() {
    interiorWalk.reset();
  }
  function update(dt, t) {
    interiorWalk.update(dt);
    if (activeRoom && activeRoom.southGroup) {
      // When the third-person camera sits south of the room, open the fourth wall like a dollhouse.
      activeRoom.southGroup.visible = camera.position.z <= activeRoom.halfD - 0.05;
    }
    if (activeRoom) {
      for (const anim of activeRoom.anims) {
        if (anim.type === 'fire') {
          anim.light.intensity = anim.base * (0.84 + 0.11 * Math.sin(t * 7.1) + 0.05 * Math.sin(t * 13.3 + 1));
          for (const f of anim.flames) {
            const k = 0.82 + 0.22 * Math.sin(t * 6.4 + f.phase) + 0.08 * Math.sin(t * 11.7 + f.phase * 2);
            f.mesh.scale.y = k;
            f.mesh.scale.x = 0.9 + 0.12 * Math.sin(t * 5.1 + f.phase);
            f.mesh.position.y = f.baseY + (k - 1) * 0.12;
            f.mesh.rotation.y = Math.sin(t * 2.3 + f.phase) * 0.2;
          }
        }
      }
    }
  }

  return {
    scene,
    enter,
    leave,
    reset,
    update,
    get activeId() { return activeId; },
    get activeName() { return activeId ? ROOM_DEFS[activeId].name : ''; },
  };
}
