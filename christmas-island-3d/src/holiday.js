import * as THREE from 'three';

// All the tinsel, timber and twinkling things that turn the island into a proper Christmas Eve.
const SPOTS = {
  tree: { x: 0.4, z: -2.8, yaw: 0.3 },
  sleigh: { x: -2.2, z: -0.2, yaw: -Math.PI / 4 },
  reindeer: { x: -0.9, z: 1.1, yaw: -Math.PI / 4 },
  snowman: { x: -0.35, z: 4.75 },
  sign: { x: 0.95, z: 4.65 },
  giftSign: { x: 1.36, z: 4.22 },
  canes: [
    [0.45, 5.05, 0.15],
    [1.85, 4.05, -0.25],
    [-1.35, 4.9, 0.4],
    [2.55, 3.65, 0.08],
  ],
};

const BULB_COLORS = ['#ffd38a', '#ffb46d', '#ff766d', '#9fe7d5', '#a8cdff', '#fff1d6'];
const ORNAMENT_COLORS = ['#d43f48', '#efc66f', '#7ebce8', '#f5eedf', '#b93037', '#8ed8c6'];

export function createHoliday({ scene, surfaceHeight, obstacles, pathCurve, cabins, lighthouse, materials }) {
  const { snowMat, woodMat, rockMat } = materials;

  let seed = 20261225;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  const bulbPositions = [];
  const bulbColors = [];
  const tint = new THREE.Color();
  function addBulb(x, y, z, color) {
    bulbPositions.push(x, y, z);
    tint.set(color);
    bulbColors.push(tint.r, tint.g, tint.b);
  }

  const glowTexture = (() => {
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

  function addHalo(parent, color, scale, opacity, x = 0, y = 0, z = 0) {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTexture,
      color,
      transparent: true,
      opacity,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }));
    sprite.position.set(x, y, z);
    sprite.scale.setScalar(scale);
    sprite.userData.baseOpacity = opacity;
    parent.add(sprite);
    return sprite;
  }

  const UP = new THREE.Vector3(0, 1, 0);
  function strut(parent, a, b, radius, material, castShadow = true) {
    const direction = new THREE.Vector3().subVectors(b, a);
    const length = direction.length();
    const piece = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, length, 6), material);
    piece.position.copy(a).addScaledVector(direction, 0.5);
    piece.quaternion.setFromUnitVectors(UP, direction.normalize());
    piece.castShadow = castShadow;
    parent.add(piece);
    return piece;
  }

  const redFelt = new THREE.MeshStandardMaterial({ color: '#b12f39', roughness: 0.75 });
  const paint = new THREE.MeshStandardMaterial({ color: '#a82731', roughness: 0.4, metalness: 0.24, side: THREE.DoubleSide });
  const gold = new THREE.MeshStandardMaterial({ color: '#e9bf73', roughness: 0.3, metalness: 0.65, emissive: '#5e3c13', emissiveIntensity: 0.24 });
  const cream = new THREE.MeshStandardMaterial({ color: '#f1e6d1', roughness: 0.72 });
  const fur = new THREE.MeshStandardMaterial({ color: '#7b4c35', roughness: 0.9 });
  const furLight = new THREE.MeshStandardMaterial({ color: '#b68c67', roughness: 0.9 });
  const antler = new THREE.MeshStandardMaterial({ color: '#d9c8a4', roughness: 0.82 });
  const coal = new THREE.MeshStandardMaterial({ color: '#181a21', roughness: 0.55 });
  const carrot = new THREE.MeshStandardMaterial({ color: '#ee7e38', roughness: 0.8 });
  const hatFelt = new THREE.MeshStandardMaterial({ color: '#1c202a', roughness: 0.9 });
  const snowmanSnow = new THREE.MeshStandardMaterial({ color: '#eff6f8', roughness: 0.92, emissive: '#0b1c2a', emissiveIntensity: 0.2 });
  const candyWhite = new THREE.MeshStandardMaterial({ color: '#f5eee2', roughness: 0.55 });
  const candyRed = new THREE.MeshStandardMaterial({ color: '#c7353d', roughness: 0.5 });
  const noseMat = new THREE.MeshStandardMaterial({ color: '#ff6656', roughness: 0.42, emissive: '#ff2c20', emissiveIntensity: 2.1 });
  const leather = new THREE.MeshStandardMaterial({ color: '#3d2a22', roughness: 0.84 });
  const treeGreenDark = new THREE.MeshStandardMaterial({ color: '#15463d', roughness: 0.94 });
  const treeGreenLight = new THREE.MeshStandardMaterial({ color: '#1e594b', roughness: 0.9 });
  const ornamentMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.28, metalness: 0.45 });
  const treeStarMat = new THREE.MeshStandardMaterial({
    color: '#ffe6a6',
    roughness: 0.28,
    metalness: 0.35,
    emissive: '#ffc35c',
    emissiveIntensity: 1.9,
    side: THREE.DoubleSide,
  });
  const signStarMat = new THREE.MeshStandardMaterial({
    color: '#f3d28f',
    roughness: 0.34,
    metalness: 0.42,
    emissive: '#6f4517',
    emissiveIntensity: 0.35,
    side: THREE.DoubleSide,
  });
  const papers = {
    red: new THREE.MeshStandardMaterial({ color: '#ad3038', roughness: 0.68 }),
    green: new THREE.MeshStandardMaterial({ color: '#235246', roughness: 0.68 }),
    cream: new THREE.MeshStandardMaterial({ color: '#e5dac2', roughness: 0.7 }),
    blue: new THREE.MeshStandardMaterial({ color: '#345e8a', roughness: 0.62 }),
    plum: new THREE.MeshStandardMaterial({ color: '#73405d', roughness: 0.66 }),
    gold: new THREE.MeshStandardMaterial({ color: '#ba8e50', roughness: 0.55, metalness: 0.25 }),
  };
  const ribbons = {
    gold,
    cream,
    red: new THREE.MeshStandardMaterial({ color: '#c9383f', roughness: 0.5 }),
    green: new THREE.MeshStandardMaterial({ color: '#2d6654', roughness: 0.55 }),
    silver: new THREE.MeshStandardMaterial({ color: '#d9dee3', roughness: 0.38, metalness: 0.45 }),
  };

  const sphereGeo = new THREE.SphereGeometry(1, 20, 14);

  function makeStarGeometry() {
    const shape = new THREE.Shape();
    for (let i = 0; i < 10; i++) {
      const radius = i % 2 === 0 ? 1 : 0.43;
      const angle = -Math.PI / 2 + i * Math.PI / 5;
      const x = Math.cos(angle) * radius;
      const y = Math.sin(angle) * radius;
      if (i === 0) shape.moveTo(x, y);
      else shape.lineTo(x, y);
    }
    shape.closePath();
    const geometry = new THREE.ShapeGeometry(shape);
    geometry.computeVertexNormals();
    return geometry;
  }
  const starGeometry = makeStarGeometry();

  function makeGift(w, h, d, paperKey, ribbonKey, snowy = true) {
    const group = new THREE.Group();
    const paper = papers[paperKey];
    const ribbon = ribbons[ribbonKey];
    const box = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), paper);
    box.position.y = h / 2;
    box.castShadow = true;
    box.receiveShadow = true;
    group.add(box);
    const vertical = new THREE.Mesh(new THREE.BoxGeometry(Math.max(0.045, w * 0.15), h + 0.012, d + 0.014), ribbon);
    vertical.position.y = h / 2;
    group.add(vertical);
    const horizontal = new THREE.Mesh(new THREE.BoxGeometry(w + 0.012, h + 0.012, Math.max(0.045, d * 0.15)), ribbon);
    horizontal.position.y = h / 2;
    group.add(horizontal);
    if (snowy) {
      const snow = new THREE.Mesh(new THREE.BoxGeometry(w * 0.84, 0.022, d * 0.56), snowMat);
      snow.position.set(-w * 0.06, h + 0.02, d * 0.13);
      group.add(snow);
    }
    const bowRadius = Math.max(0.055, Math.min(w, d) * 0.22);
    const loopGeo = new THREE.TorusGeometry(bowRadius, Math.max(0.016, bowRadius * 0.25), 5, 10);
    for (const side of [-1, 1]) {
      const loop = new THREE.Mesh(loopGeo, ribbon);
      loop.position.set(side * bowRadius * 0.78, h + 0.055, 0);
      loop.rotation.y = side * 0.32;
      loop.rotation.z = side * 0.16;
      group.add(loop);
    }
    const knot = new THREE.Mesh(new THREE.SphereGeometry(bowRadius * 0.36, 6, 5), ribbon);
    knot.position.set(0, h + 0.06, 0);
    group.add(knot);
    return group;
  }

  function addGrandTree() {
    const { x, z, yaw } = SPOTS.tree;
    const baseY = surfaceHeight(x, z);
    const cos = Math.cos(yaw);
    const sin = Math.sin(yaw);
    const group = new THREE.Group();
    group.position.set(x, baseY, z);
    group.rotation.y = yaw;
    scene.add(group);
    const worldOf = (lx, ly, lz) => new THREE.Vector3(x + lx * cos + lz * sin, baseY + ly, z - lx * sin + lz * cos);

    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.4, 1.45, 12), woodMat);
    trunk.position.y = 0.72;
    trunk.castShadow = true;
    trunk.receiveShadow = true;
    group.add(trunk);

    const tiers = [
      { r: 1.68, h: 1.58, y: 1.30 },
      { r: 1.42, h: 1.45, y: 1.94 },
      { r: 1.17, h: 1.33, y: 2.54 },
      { r: 0.93, h: 1.20, y: 3.12 },
      { r: 0.68, h: 1.03, y: 3.65 },
      { r: 0.45, h: 0.87, y: 4.14 },
    ];
    const ornaments = [];

    tiers.forEach((tier, index) => {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(tier.r, tier.h, 18, 1), index % 2 ? treeGreenLight : treeGreenDark);
      cone.position.y = tier.y;
      cone.castShadow = true;
      cone.receiveShadow = true;
      group.add(cone);

      const snowCap = new THREE.Mesh(new THREE.ConeGeometry(tier.r * 0.72, tier.h * 0.56, 18, 1), snowMat);
      snowCap.position.y = tier.y + tier.h * 0.2;
      snowCap.castShadow = true;
      snowCap.receiveShadow = true;
      group.add(snowCap);

      const turn = index * 1.1 + 0.4;
      const garlandPoints = [];
      for (let k = 0; k <= 44; k++) {
        const v = k / 44;
        const u = 0.05 + v * 0.84;
        const radius = tier.r * (1 - u) * 1.05 + 0.02;
        const angle = v * Math.PI * 2 * 1.15 + turn;
        garlandPoints.push(new THREE.Vector3(
          Math.cos(angle) * radius,
          tier.y - tier.h / 2 + u * tier.h + 0.025,
          Math.sin(angle) * radius,
        ));
      }
      const garland = new THREE.Mesh(
        new THREE.TubeGeometry(new THREE.CatmullRomCurve3(garlandPoints), 48, 0.022, 5, false),
        gold,
      );
      group.add(garland);

      for (let k = 0; k < 14; k++) {
        const v = (k + 0.5) / 14;
        const u = 0.08 + v * 0.78;
        const radius = tier.r * (1 - u) * 1.075 + 0.035;
        const angle = v * Math.PI * 2 * 1.15 + turn;
        const point = worldOf(
          Math.cos(angle) * radius,
          tier.y - tier.h / 2 + u * tier.h + 0.055,
          Math.sin(angle) * radius,
        );
        addBulb(point.x, point.y, point.z, BULB_COLORS[Math.floor(rand() * BULB_COLORS.length)]);
      }

      const count = 8 + (index < 3 ? 2 : 1);
      for (let k = 0; k < count; k++) {
        const u = 0.16 + rand() * 0.58;
        const angle = rand() * Math.PI * 2;
        const radius = tier.r * (1 - u) * 1.07 + 0.03;
        ornaments.push({
          position: new THREE.Vector3(Math.cos(angle) * radius, tier.y - tier.h / 2 + u * tier.h + 0.03, Math.sin(angle) * radius),
          color: ORNAMENT_COLORS[Math.floor(rand() * ORNAMENT_COLORS.length)],
          size: 0.085 + rand() * 0.05,
          rotation: rand() * Math.PI * 2,
        });
      }
    });

    const baubles = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), ornamentMat, ornaments.length);
    const dummy = new THREE.Object3D();
    ornaments.forEach((ornament, index) => {
      dummy.position.copy(ornament.position);
      dummy.rotation.set(ornament.rotation, ornament.rotation * 0.6, 0);
      dummy.scale.setScalar(ornament.size);
      dummy.updateMatrix();
      baubles.setMatrixAt(index, dummy.matrix);
      baubles.setColorAt(index, tint.set(ornament.color));
    });
    baubles.instanceMatrix.needsUpdate = true;
    if (baubles.instanceColor) baubles.instanceColor.needsUpdate = true;
    baubles.frustumCulled = false;
    group.add(baubles);

    const starGroup = new THREE.Group();
    starGroup.position.y = 4.84;
    for (const rotation of [0, Math.PI / 2]) {
      const star = new THREE.Mesh(starGeometry, treeStarMat);
      star.rotation.y = rotation;
      star.scale.setScalar(0.58);
      starGroup.add(star);
    }
    group.add(starGroup);
    const treeHalo = addHalo(group, '#ffd17a', 2.3, 0.42, 0, 4.86, 0);

    const treeLight = new THREE.PointLight(0xffc27a, 9.5, 9.5, 2);
    treeLight.position.set(0, 2.65, 0);
    group.add(treeLight);

    for (let i = 0; i < 6; i++) {
      const angle = i / 6 * Math.PI * 2 + 0.3;
      const radius = 1.72 + rand() * 0.25;
      const point = worldOf(Math.cos(angle) * radius, 0, Math.sin(angle) * radius);
      const lump = new THREE.Mesh(new THREE.DodecahedronGeometry(0.22 + rand() * 0.15, 0), snowMat);
      lump.position.set(point.x, surfaceHeight(point.x, point.z) + 0.06, point.z);
      lump.scale.y = 0.42;
      lump.rotation.y = rand() * Math.PI * 2;
      lump.castShadow = true;
      lump.receiveShadow = true;
      scene.add(lump);
    }

    const giftLayout = [
      { angle: -0.55, radius: 1.26, w: 0.42, h: 0.34, d: 0.38, paper: 'red', ribbon: 'gold' },
      { angle: 0.08, radius: 1.5, w: 0.34, h: 0.28, d: 0.34, paper: 'green', ribbon: 'cream' },
      { angle: 0.65, radius: 1.2, w: 0.3, h: 0.28, d: 0.3, paper: 'cream', ribbon: 'red' },
      { angle: 1.22, radius: 1.52, w: 0.38, h: 0.32, d: 0.34, paper: 'blue', ribbon: 'gold' },
      { angle: 1.8, radius: 1.15, w: 0.3, h: 0.26, d: 0.3, paper: 'plum', ribbon: 'cream' },
      { angle: 2.38, radius: 1.53, w: 0.3, h: 0.26, d: 0.28, paper: 'gold', ribbon: 'red' },
      { angle: 3.78, radius: 1.25, w: 0.34, h: 0.3, d: 0.32, paper: 'red', ribbon: 'cream' },
      { angle: 4.38, radius: 1.55, w: 0.26, h: 0.24, d: 0.27, paper: 'green', ribbon: 'gold' },
    ];
    for (const item of giftLayout) {
      const point = worldOf(Math.cos(item.angle) * item.radius, 0, Math.sin(item.angle) * item.radius);
      const gift = makeGift(item.w, item.h, item.d, item.paper, item.ribbon);
      gift.position.set(point.x, surfaceHeight(point.x, point.z) + 0.015, point.z);
      gift.rotation.y = rand() * Math.PI * 2;
      scene.add(gift);
    }

    obstacles.push({ x, z, radius: 1.95 });
    return { baseY, starGroup, treeHalo, treeLight };
  }

  function makeSignTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 720;
    canvas.height = 220;
    const context = canvas.getContext('2d');
    context.fillStyle = '#153b32';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.strokeStyle = '#e6bf7a';
    context.lineWidth = 9;
    context.strokeRect(12, 12, canvas.width - 24, canvas.height - 24);
    context.strokeStyle = 'rgba(230,191,122,0.35)';
    context.lineWidth = 2;
    context.strokeRect(26, 26, canvas.width - 52, canvas.height - 52);

    let starPath = new Path2D();
    for (let i = 0; i < 10; i++) {
      const radius = i % 2 === 0 ? 35 : 15;
      const angle = -Math.PI / 2 + i * Math.PI / 5;
      const px = 92 + Math.cos(angle) * radius;
      const py = 110 + Math.sin(angle) * radius;
      if (i === 0) starPath.moveTo(px, py);
      else starPath.lineTo(px, py);
    }
    starPath.closePath();
    context.fillStyle = '#f4d18c';
    context.fill(starPath);

    context.textAlign = 'center';
    context.fillStyle = '#f8ebd1';
    context.font = '700 68px Georgia, "Times New Roman", serif';
    context.fillText('NORTH POLE', 405, 122);
    context.fillStyle = '#d6b071';
    context.font = '600 26px Arial, Helvetica, sans-serif';
    context.fillText('MERRY CHRISTMAS', 405, 172);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    return texture;
  }

  function addSignpost() {
    const { x, z } = SPOTS.sign;
    const baseY = surfaceHeight(x, z);
    const group = new THREE.Group();
    group.position.set(x, baseY, z);
    scene.add(group);
    for (let i = 0; i < 3; i++) {
      const stone = new THREE.Mesh(new THREE.DodecahedronGeometry(0.16 + i * 0.025, 0), rockMat);
      stone.position.set((i - 1) * 0.17, 0.08, 0.06 - i * 0.04);
      stone.rotation.y = i * 1.2;
      stone.scale.y = 0.55;
      stone.castShadow = true;
      group.add(stone);
    }
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.075, 1.64, 8), woodMat);
    post.position.y = 0.82;
    post.castShadow = true;
    group.add(post);
    const board = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.36, 0.08), woodMat);
    board.position.y = 1.38;
    board.castShadow = true;
    group.add(board);
    const mapTexture = makeSignTexture();
    const signFace = new THREE.Mesh(
      new THREE.PlaneGeometry(1.08, 0.33),
      new THREE.MeshStandardMaterial({
        map: mapTexture,
        roughness: 0.78,
        emissive: '#ffffff',
        emissiveMap: mapTexture,
        emissiveIntensity: 0.32,
      }),
    );
    signFace.position.set(0, 1.38, 0.045);
    group.add(signFace);
    const snowLip = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.035, 0.1), snowMat);
    snowLip.position.set(-0.03, 1.585, 0);
    snowLip.rotation.z = 0.015;
    group.add(snowLip);
    const signStar = new THREE.Mesh(starGeometry, signStarMat);
    signStar.position.set(0, 1.81, 0.04);
    signStar.scale.setScalar(0.18);
    group.add(signStar);
    obstacles.push({ x, z, radius: 0.36 });
  }

  function addSnowman() {
    const { x, z } = SPOTS.snowman;
    const baseY = surfaceHeight(x, z);
    const group = new THREE.Group();
    group.position.set(x, baseY + 0.02, z);
    group.rotation.y = 0.16;
    group.scale.setScalar(0.66);
    scene.add(group);

    const addBall = (radius, yScale, y, material = snowmanSnow) => {
      const ball = new THREE.Mesh(sphereGeo, material);
      ball.scale.set(radius, radius * yScale, radius);
      ball.position.y = y;
      ball.castShadow = true;
      ball.receiveShadow = true;
      group.add(ball);
      return ball;
    };
    addBall(0.55, 0.92, 0.5);
    addBall(0.4, 0.95, 1.12);
    addBall(0.29, 0.96, 1.67);

    for (let i = 0; i < 3; i++) {
      const drift = new THREE.Mesh(new THREE.DodecahedronGeometry(0.32 + i * 0.08, 0), snowMat);
      drift.position.set((i - 1) * 0.42, 0.1, 0.1 - i * 0.08);
      drift.scale.y = 0.3;
      drift.rotation.y = i * 1.3;
      drift.receiveShadow = true;
      group.add(drift);
    }

    const faceGeo = new THREE.SphereGeometry(0.032, 8, 6);
    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(faceGeo, coal);
      eye.position.set(side * 0.095, 1.75, 0.258);
      eye.scale.z = 0.65;
      group.add(eye);
    }
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.062, 0.26, 10), carrot);
    nose.position.set(0, 1.67, 0.39);
    nose.rotation.x = Math.PI / 2;
    nose.castShadow = true;
    group.add(nose);
    const mouthGeo = new THREE.SphereGeometry(0.017, 6, 5);
    for (const [mx, my] of [[-0.085, 1.60], [-0.045, 1.575], [0, 1.568], [0.045, 1.575], [0.085, 1.60]]) {
      const dot = new THREE.Mesh(mouthGeo, coal);
      dot.position.set(mx, my, 0.252);
      group.add(dot);
    }
    for (const [by, bz] of [[1.0, 0.355], [1.14, 0.382], [1.28, 0.352]]) {
      const button = new THREE.Mesh(new THREE.SphereGeometry(0.038, 8, 6), coal);
      button.position.set(0, by, bz);
      button.scale.z = 0.55;
      group.add(button);
    }

    const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.265, 0.062, 8, 22), redFelt);
    scarf.position.y = 1.46;
    scarf.rotation.x = Math.PI / 2;
    scarf.castShadow = true;
    group.add(scarf);
    const scarfTail = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.45, 0.035), redFelt);
    scarfTail.position.set(-0.24, 1.24, 0.2);
    scarfTail.rotation.z = 0.14;
    group.add(scarfTail);
    const scarfEnd = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.25, 0.035), redFelt);
    scarfEnd.position.set(-0.32, 1.05, 0.155);
    scarfEnd.rotation.z = 0.3;
    group.add(scarfEnd);

    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.38, 0.045, 24), hatFelt);
    brim.position.y = 1.955;
    brim.castShadow = true;
    group.add(brim);
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.23, 0.38, 20), hatFelt);
    crown.position.y = 2.165;
    crown.castShadow = true;
    group.add(crown);
    const hatBand = new THREE.Mesh(new THREE.CylinderGeometry(0.236, 0.24, 0.08, 20), redFelt);
    hatBand.position.y = 2.03;
    group.add(hatBand);
    const hatSnow = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 6), snowMat);
    hatSnow.scale.y = 0.28;
    hatSnow.position.y = 2.36;
    group.add(hatSnow);

    for (const side of [-1, 1]) {
      const start = new THREE.Vector3(side * 0.33, 1.2, 0);
      const tip = new THREE.Vector3(side * 0.92, 1.48, 0.03);
      strut(group, start, tip, 0.028, woodMat, false);
      strut(group, new THREE.Vector3(side * 0.7, 1.37, 0.02), new THREE.Vector3(side * 0.88, 1.64, 0.02), 0.018, woodMat, false);
      strut(group, new THREE.Vector3(side * 0.78, 1.41, 0.03), new THREE.Vector3(side * 0.66, 1.63, 0.05), 0.016, woodMat, false);
    }
    obstacles.push({ x, z, radius: 0.42 });
  }

  function addSleigh() {
    const { x, z, yaw } = SPOTS.sleigh;
    const baseY = surfaceHeight(x, z);
    const group = new THREE.Group();
    group.position.set(x, baseY + 0.02, z);
    group.rotation.y = yaw;
    group.scale.setScalar(0.8);
    scene.add(group);

    const profile = new THREE.Shape();
    profile.moveTo(-0.68, 0.3);
    profile.lineTo(-0.72, 0.86);
    profile.quadraticCurveTo(-0.7, 1.04, -0.5, 1.02);
    profile.quadraticCurveTo(-0.28, 0.98, -0.06, 0.72);
    profile.lineTo(0.4, 0.66);
    profile.quadraticCurveTo(0.62, 0.68, 0.72, 0.82);
    profile.lineTo(0.82, 0.65);
    profile.quadraticCurveTo(0.64, 0.45, 0.36, 0.38);
    profile.lineTo(-0.52, 0.34);
    profile.closePath();
    const sideGeometry = new THREE.ExtrudeGeometry(profile, {
      depth: 0.07,
      bevelEnabled: true,
      bevelSize: 0.012,
      bevelThickness: 0.012,
      bevelSegments: 2,
      curveSegments: 10,
    });
    for (const panelZ of [-0.37, 0.3]) {
      const panel = new THREE.Mesh(sideGeometry, paint);
      panel.position.z = panelZ;
      panel.castShadow = true;
      panel.receiveShadow = true;
      group.add(panel);
    }

    const floor = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.07, 0.6), woodMat);
    floor.position.set(-0.05, 0.39, 0);
    floor.castShadow = true;
    group.add(floor);
    const cushion = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.08, 0.5), redFelt);
    cushion.position.set(-0.12, 0.46, 0);
    group.add(cushion);

    for (const runnerZ of [-0.41, 0.41]) {
      const points = [
        new THREE.Vector3(-0.78, 0.06, runnerZ),
        new THREE.Vector3(-0.52, 0.035, runnerZ),
        new THREE.Vector3(-0.08, 0.03, runnerZ),
        new THREE.Vector3(0.36, 0.04, runnerZ),
        new THREE.Vector3(0.68, 0.14, runnerZ),
        new THREE.Vector3(0.9, 0.36, runnerZ),
        new THREE.Vector3(0.97, 0.6, runnerZ),
      ];
      const runner = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 36, 0.035, 6, false), gold);
      runner.castShadow = true;
      group.add(runner);
      for (const supportX of [-0.38, 0.28]) {
        const support = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.2, 6), gold);
        support.position.set(supportX, 0.23, runnerZ);
        group.add(support);
      }
      const curl = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.03, 6, 12, Math.PI * 1.35), gold);
      curl.position.set(0.95, 0.66, runnerZ);
      curl.rotation.z = -1.1;
      group.add(curl);
    }

    const giftOne = makeGift(0.34, 0.28, 0.32, 'red', 'gold');
    giftOne.position.set(-0.26, 0.51, 0);
    giftOne.rotation.y = 0.12;
    group.add(giftOne);
    const giftTwo = makeGift(0.27, 0.24, 0.26, 'green', 'cream');
    giftTwo.position.set(0.16, 0.51, 0.01);
    giftTwo.rotation.y = -0.16;
    group.add(giftTwo);

    obstacles.push({ x, z, radius: 1.05 });
  }

  function addReindeer() {
    const { x, z, yaw } = SPOTS.reindeer;
    const baseY = surfaceHeight(x, z);
    const group = new THREE.Group();
    group.position.set(x, baseY + 0.01, z);
    group.rotation.y = yaw;
    group.scale.setScalar(0.72);
    scene.add(group);

    const body = new THREE.Mesh(sphereGeo, fur);
    body.scale.set(0.6, 0.34, 0.31);
    body.position.y = 0.86;
    body.castShadow = true;
    group.add(body);
    const chest = new THREE.Mesh(sphereGeo, fur);
    chest.scale.set(0.24, 0.28, 0.25);
    chest.position.set(0.34, 0.96, 0);
    chest.castShadow = true;
    group.add(chest);
    strut(group, new THREE.Vector3(0.34, 1.04, 0), new THREE.Vector3(0.57, 1.36, 0), 0.1, fur);

    const head = new THREE.Mesh(sphereGeo, fur);
    head.scale.set(0.215, 0.185, 0.17);
    head.position.set(0.64, 1.38, 0);
    head.castShadow = true;
    group.add(head);
    const snout = new THREE.Mesh(sphereGeo, furLight);
    snout.scale.set(0.16, 0.115, 0.11);
    snout.position.set(0.81, 1.31, 0);
    snout.castShadow = true;
    group.add(snout);
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.072, 12, 10), noseMat);
    nose.position.set(0.956, 1.33, 0);
    group.add(nose);
    const noseHalo = addHalo(group, '#ff5a45', 0.55, 0.52, 0.97, 1.33, 0);

    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.024, 8, 6), coal);
      eye.position.set(0.72, 1.435, side * 0.14);
      group.add(eye);
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.16, 6), fur);
      ear.position.set(0.55, 1.57, side * 0.14);
      ear.rotation.x = side * 0.45;
      ear.castShadow = true;
      group.add(ear);
    }

    for (const side of [-1, 1]) {
      const zSide = side * 0.115;
      const a = new THREE.Vector3(0.59, 1.54, zSide);
      const b = new THREE.Vector3(0.55, 1.82, zSide + side * 0.07);
      const c = new THREE.Vector3(0.58, 2.05, zSide + side * 0.12);
      strut(group, a, b, 0.021, antler, false);
      strut(group, b, c, 0.017, antler, false);
      strut(group, b, new THREE.Vector3(0.74, 1.94, zSide + side * 0.13), 0.016, antler, false);
      const branchStart = new THREE.Vector3(0.56, 1.84, zSide + side * 0.08);
      const branchMid = new THREE.Vector3(0.4, 1.99, zSide + side * 0.11);
      strut(group, branchStart, branchMid, 0.016, antler, false);
      strut(group, branchMid, new THREE.Vector3(0.36, 2.1, zSide + side * 0.12), 0.014, antler, false);
    }

    for (const [legX, legZ] of [[0.34, -0.17], [0.34, 0.17], [-0.38, -0.18], [-0.38, 0.18]]) {
      strut(group, new THREE.Vector3(legX, 0.72, legZ), new THREE.Vector3(legX + (legX > 0 ? 0.03 : -0.03), 0.05, legZ), 0.052, fur);
      const hoof = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.072, 0.075, 8), coal);
      hoof.position.set(legX + (legX > 0 ? 0.03 : -0.03), 0.075, legZ);
      hoof.castShadow = true;
      group.add(hoof);
    }
    const tail = new THREE.Mesh(sphereGeo, furLight);
    tail.scale.set(0.08, 0.09, 0.07);
    tail.position.set(-0.58, 0.97, 0);
    group.add(tail);
    for (const side of [-1, 1]) {
      const bell = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 6), gold);
      bell.position.set(0.42, 1.1, side * 0.12);
      group.add(bell);
    }
    obstacles.push({ x, z, radius: 0.52 });
    return { baseY, noseHalo };
  }

  function addHarness() {
    const baseSleigh = surfaceHeight(SPOTS.sleigh.x, SPOTS.sleigh.z);
    const baseDeer = surfaceHeight(SPOTS.reindeer.x, SPOTS.reindeer.z);
    const sleighCos = Math.cos(SPOTS.sleigh.yaw);
    const sleighSin = Math.sin(SPOTS.sleigh.yaw);
    const deerCos = Math.cos(SPOTS.reindeer.yaw);
    const deerSin = Math.sin(SPOTS.reindeer.yaw);
    const sleighOf = (lx, ly, lz) => new THREE.Vector3(
      SPOTS.sleigh.x + (lx * sleighCos + lz * sleighSin) * 0.8,
      baseSleigh + 0.02 + ly * 0.8,
      SPOTS.sleigh.z + (-lx * sleighSin + lz * sleighCos) * 0.8,
    );
    const deerOf = (lx, ly, lz) => new THREE.Vector3(
      SPOTS.reindeer.x + (lx * deerCos + lz * deerSin) * 0.72,
      baseDeer + 0.01 + ly * 0.72,
      SPOTS.reindeer.z + (-lx * deerSin + lz * deerCos) * 0.72,
    );
    for (const side of [-1, 1]) {
      const heel = sleighOf(0.68, 0.66, side * 0.27);
      const collar = deerOf(-0.36, 0.98, side * 0.16);
      const middle = heel.clone().lerp(collar, 0.5);
      middle.y -= 0.05;
      scene.add(new THREE.Mesh(
        new THREE.TubeGeometry(new THREE.CatmullRomCurve3([heel, middle, collar]), 14, 0.018, 5, false),
        leather,
      ));
    }
  }

  const lanternGlass = new THREE.MeshBasicMaterial({ color: '#ffd794' });

  function addLantern(spot) {
    const baseY = surfaceHeight(spot.x, spot.z);
    const group = new THREE.Group();
    group.position.set(spot.x, baseY, spot.z);
    group.rotation.y = spot.yaw;
    scene.add(group);
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.18, 0.12, 8), rockMat);
    foot.position.y = 0.06;
    foot.castShadow = true;
    group.add(foot);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.062, 1.68, 8), woodMat);
    post.position.y = 0.84;
    post.castShadow = true;
    group.add(post);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.045, 0.045), woodMat);
    arm.position.set(0.16, 1.67, 0);
    arm.castShadow = true;
    group.add(arm);
    strut(group, new THREE.Vector3(0, 1.43, 0), new THREE.Vector3(0.19, 1.64, 0), 0.02, woodMat, false);
    const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.1, 6), gold);
    chain.position.set(0.32, 1.61, 0);
    group.add(chain);
    const glass = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.24, 0.2), lanternGlass);
    glass.position.set(0.32, 1.42, 0);
    group.add(glass);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.14, 4), hatFelt);
    cap.position.set(0.32, 1.585, 0);
    cap.rotation.y = Math.PI / 4;
    cap.castShadow = true;
    group.add(cap);
    const basePlate = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.04, 0.24), hatFelt);
    basePlate.position.set(0.32, 1.29, 0);
    group.add(basePlate);
    const snowCap = new THREE.Mesh(new THREE.SphereGeometry(0.15, 8, 6), snowMat);
    snowCap.scale.y = 0.3;
    snowCap.position.set(0.32, 1.65, 0);
    group.add(snowCap);
    addHalo(group, '#ffbc6d', 0.95, 0.3, 0.32, 1.42, 0);
    obstacles.push({ x: spot.x, z: spot.z, radius: 0.24 });
  }

  function addCandyCane(x, z, yaw) {
    const group = new THREE.Group();
    group.position.set(x, surfaceHeight(x, z), z);
    group.rotation.y = yaw;
    scene.add(group);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.055, 0.8, 10), candyWhite);
    shaft.position.y = 0.4;
    shaft.castShadow = true;
    group.add(shaft);
    for (const y of [0.18, 0.4, 0.62]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.054, 0.015, 6, 14), candyRed);
      ring.position.y = y;
      ring.rotation.x = Math.PI / 2;
      group.add(ring);
    }
    const arc = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.05, 8, 18, Math.PI), candyWhite);
    arc.position.set(0.17, 0.8, 0);
    arc.castShadow = true;
    group.add(arc);
    for (const start of [0.3, 1.15, 2.0]) {
      const stripe = new THREE.Mesh(new THREE.TorusGeometry(0.171, 0.052, 8, 4, 0.3), candyRed);
      stripe.position.set(0.17, 0.8, 0);
      stripe.rotation.z = start;
      group.add(stripe);
    }
  }

  function addLightString(from, to, sag) {
    const ground = surfaceHeight((from.x + to.x) / 2, (from.z + to.z) / 2);
    const maxSag = (from.y + to.y) / 2 - ground - 1.0;
    const drop = Math.max(0.08, Math.min(sag, maxSag));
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
    const count = Math.max(7, Math.round(from.distanceTo(to) / 0.24));
    for (let i = 0; i < count; i++) {
      const t = (i + 0.5) / count;
      const point = from.clone().lerp(to, t);
      point.y -= 4 * drop * t * (1 - t) + 0.035;
      addBulb(point.x, point.y, point.z, BULB_COLORS[Math.floor(rand() * BULB_COLORS.length)]);
    }
  }

  // ---- Assemble the holiday props -------------------------------------------------------
  const treeInfo = addGrandTree();
  addSignpost();
  addSnowman();
  addSleigh();
  const deerInfo = addReindeer();
  addHarness();
  for (const [x, z, yaw] of SPOTS.canes) addCandyCane(x, z, yaw);
  const giftBySign = makeGift(0.32, 0.26, 0.3, 'cream', 'red');
  giftBySign.position.set(SPOTS.giftSign.x, surfaceHeight(SPOTS.giftSign.x, SPOTS.giftSign.z) + 0.015, SPOTS.giftSign.z);
  giftBySign.rotation.y = -0.35;
  scene.add(giftBySign);

  const reserved = [
    [SPOTS.tree.x, SPOTS.tree.z, 2.7],
    [SPOTS.sleigh.x, SPOTS.sleigh.z, 1.65],
    [SPOTS.reindeer.x, SPOTS.reindeer.z, 1.0],
    [SPOTS.snowman.x, SPOTS.snowman.z, 1.05],
    [SPOTS.sign.x, SPOTS.sign.z, 1.0],
    [SPOTS.giftSign.x, SPOTS.giftSign.z, 0.55],
    ...SPOTS.canes.map(([x, z]) => [x, z, 0.55]),
  ];

  const lanternSpots = [0.12, 0.36, 0.6, 0.84].map((t, index) => {
    const point = pathCurve.getPointAt(t);
    const tangent = pathCurve.getTangentAt(t);
    const length = Math.hypot(tangent.x, tangent.z) || 1;
    const side = index % 2 ? -1 : 1;
    const nx = -tangent.z / length;
    const nz = tangent.x / length;
    return {
      x: point.x + nx * 0.5 * side,
      z: point.z + nz * 0.5 * side,
      yaw: Math.atan2(tangent.x / length * side, tangent.z / length * side),
    };
  });
  lanternSpots.forEach(spot => {
    addLantern(spot);
    reserved.push([spot.x, spot.z, 0.7]);
  });

  const roofOf = (cabin) => new THREE.Vector3(
    cabin.x,
    surfaceHeight(cabin.x, cabin.z) + 0.03 + 1.28 * cabin.scale + 0.025,
    cabin.z,
  );
  const treeTop = treeInfo.baseY + 3.2;
  const treeAnchor = (targetX, targetZ) => {
    const dx = targetX - SPOTS.tree.x;
    const dz = targetZ - SPOTS.tree.z;
    const length = Math.hypot(dx, dz) || 1;
    return new THREE.Vector3(
      SPOTS.tree.x + dx / length * 0.62,
      treeTop,
      SPOTS.tree.z + dz / length * 0.62,
    );
  };
  const signTop = new THREE.Vector3(
    SPOTS.sign.x,
    surfaceHeight(SPOTS.sign.x, SPOTS.sign.z) + 1.64,
    SPOTS.sign.z,
  );
  const nearestCabin = cabins && cabins.length ? cabins[0] : null;
  if (nearestCabin) {
    const roof = roofOf(nearestCabin);
    addLightString(treeAnchor(roof.x, roof.z), roof, 0.25);
  }
  addLightString(treeAnchor(signTop.x, signTop.z), signTop, 0.2);
  if (lighthouse) {
    const top = new THREE.Vector3(
      lighthouse.x,
      surfaceHeight(lighthouse.x, lighthouse.z) + 0.03 + (lighthouse.top || 3.88),
      lighthouse.z,
    );
    addLightString(treeAnchor(top.x, top.z), top, 0.3);
  }

  const bulbGeometry = new THREE.BufferGeometry();
  bulbGeometry.setAttribute('position', new THREE.Float32BufferAttribute(bulbPositions, 3));
  bulbGeometry.setAttribute('color', new THREE.Float32BufferAttribute(bulbColors, 3));
  const bulbMaterial = new THREE.PointsMaterial({
    map: glowTexture,
    size: isSmallScreen() ? 0.24 : 0.22,
    vertexColors: true,
    transparent: true,
    opacity: 0.92,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    sizeAttenuation: true,
  });
  const bulbPoints = new THREE.Points(bulbGeometry, bulbMaterial);
  scene.add(bulbPoints);

  let lightsOn = true;
  function setLights(on) {
    lightsOn = on;
    bulbPoints.visible = on;
    treeStarMat.emissiveIntensity = on ? 2.05 : 0.2;
    treeInfo.treeLight.intensity = on ? 9.5 : 0;
    treeInfo.treeHalo.material.opacity = on ? treeInfo.treeHalo.userData.baseOpacity : 0;
  }
  function update(t) {
    if (!lightsOn) return;
    const pulse = 0.5 + 0.5 * Math.sin(t * 1.7);
    treeStarMat.emissiveIntensity = 1.75 + pulse * 0.8;
    treeInfo.treeLight.intensity = 8.2 + pulse * 2;
    treeInfo.treeHalo.material.opacity = treeInfo.treeHalo.userData.baseOpacity * (0.82 + 0.18 * Math.sin(t * 1.9));
    treeInfo.starGroup.rotation.y = Math.sin(t * 0.45) * 0.14;
    bulbMaterial.opacity = 0.76 + 0.18 * Math.sin(t * 2.5);
    if (deerInfo.noseHalo) deerInfo.noseHalo.material.opacity = 0.46 + 0.18 * Math.sin(t * 3 + 1);
  }

  return { reserved, setLights, update };

  function isSmallScreen() {
    return typeof innerWidth === 'number' && innerWidth < 700;
  }
}
