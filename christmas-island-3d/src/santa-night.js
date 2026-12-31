import * as THREE from 'three';

// A quiet Christmas-night visitor: Santa's sleigh and two reindeer fly across
// the sky on a loose schedule, leaving a faint stardust trail and sprinkling
// golden sparkles that fade as they fall. Everything is procedural, pooled and
// cheap enough for phones.

const FLY_SPEED = 8.6;           // world units per second
const FLY_HEIGHT = 13.5;         // flying altitude above the water
const FIRST_FLIGHT_MIN = 22;     // seconds until the first sighting
const FIRST_FLIGHT_RANDOM = 26;  // ...plus some randomness
const REVISIT_MIN = 70;          // gap between later flights
const REVISIT_RANDOM = 95;

export function createSantaNight({
  scene, terrain, onSighting = null, isSmallScreen = false,
}) {
  const small = isSmallScreen;

  // ---- Materials ------------------------------------------------------------------
  const mat = (color, roughness = 0.85, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...extra });
  const red = mat('#b12f39', 0.7);
  const redDark = mat('#8f2530', 0.75);
  const fur = mat('#f1e6d1', 0.8);
  const wood = mat('#6e4a34', 0.85);
  const gold = mat('#e9bf73', 0.32, { metalness: 0.6, emissive: '#5e3c13', emissiveIntensity: 0.3 });
  const cream = mat('#f6efe2', 0.9);
  const coal = mat('#1c1a20', 0.5);
  const antler = mat('#d9c8a4', 0.8);
  const coalNose = new THREE.MeshStandardMaterial({ color: '#ff6656', roughness: 0.4, emissive: '#ff2c20', emissiveIntensity: 2.4 });

  const sphereGeo = new THREE.SphereGeometry(1, 14, 10);
  const glowTexture = (() => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 128;
    const context = canvas.getContext('2d');
    const gradient = context.createRadialGradient(64, 64, 0, 64, 64, 64);
    gradient.addColorStop(0, 'rgba(255,255,255,1)');
    gradient.addColorStop(0.25, 'rgba(255,255,255,0.6)');
    gradient.addColorStop(0.62, 'rgba(255,255,255,0.16)');
    gradient.addColorStop(1, 'rgba(255,255,255,0)');
    context.fillStyle = gradient;
    context.fillRect(0, 0, 128, 128);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  })();

  function ball(parent, r, material, x, y, z, sx = 1, sy = 1, sz = 1, cast = true) {
    const mesh = new THREE.Mesh(sphereGeo, material);
    mesh.position.set(x, y, z);
    mesh.scale.set(r * sx, r * sy, r * sz);
    mesh.castShadow = cast;
    parent.add(mesh);
    return mesh;
  }
  function strut(parent, a, b, radius, material, cast = true) {
    const direction = new THREE.Vector3().subVectors(b, a);
    const length = direction.length();
    const piece = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, length, 6), material);
    piece.position.copy(a).addScaledVector(direction, 0.5);
    piece.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
    piece.castShadow = cast;
    parent.add(piece);
    return piece;
  }

  // ---- The sleigh and its reindeer -------------------------------------------------
  const rig = new THREE.Group();
  scene.add(rig);
  rig.visible = false;
  const rigScale = small ? 0.62 : 0.8;
  rig.scale.setScalar(rigScale);

  // Reindeer pair (simplified but recognizable): body, head, snout, antlers, legs.
  function makeReindeer() {
    const g = new THREE.Group();
    ball(g, 0.24, redDark, 0, 0.32, 0, 1, 0.62, 0.55);
    ball(g, 0.24, red, 0.16, 0.36, 0, 0.9, 0.72, 0.55);
    const head = ball(g, 0.14, red, 0.4, 0.52, 0, 0.8, 0.85, 0.8);
    ball(g, 0.11, cream, 0.5, 0.47, 0, 0.8, 0.7, 0.7);
    ball(g, 0.055, coal, 0.44, 0.525, 0.07, 1, 0.8, 1, false);
    ball(g, 0.05, coal, 0.44, 0.525, -0.07, 1, 0.8, 1, false);
    ball(g, 0.028, coalNose, 0.58, 0.47, 0, 1, 0.9, 1, false);
    for (const side of [-1, 1]) {
      strut(g, new THREE.Vector3(0.4, 0.62, side * 0.06), new THREE.Vector3(0.38, 0.86, side * 0.1), 0.012, antler, false);
      strut(g, new THREE.Vector3(0.38, 0.86, side * 0.1), new THREE.Vector3(0.44, 1.0, side * 0.13), 0.01, antler, false);
      strut(g, new THREE.Vector3(0.38, 0.86, side * 0.1), new THREE.Vector3(0.28, 0.94, side * 0.11), 0.009, antler, false);
    }
    for (const [lx, lz] of [[0.18, -0.12], [0.18, 0.12], [-0.16, -0.13], [-0.16, 0.13]]) {
      strut(g, new THREE.Vector3(lx, 0.16, lz), new THREE.Vector3(lx, -0.05, lz), 0.03, redDark, false);
    }
    return g;
  }

  // Sleigh body: side panels, two runners, a small bench and a sack of toys.
  const sleigh = new THREE.Group();
  rig.add(sleigh);
  sleigh.position.set(-1.15, 0, 0);
  const profile = new THREE.Shape();
  profile.moveTo(-0.46, 0.05);
  profile.lineTo(-0.5, 0.42);
  profile.quadraticCurveTo(-0.46, 0.62, -0.22, 0.6);
  profile.quadraticCurveTo(-0.02, 0.56, 0.16, 0.4);
  profile.lineTo(0.46, 0.34);
  profile.quadraticCurveTo(0.56, 0.32, 0.6, 0.42);
  profile.lineTo(0.66, 0.3);
  profile.quadraticCurveTo(0.52, 0.1, 0.28, 0.06);
  profile.lineTo(-0.4, 0.02);
  profile.closePath();
  const sideGeo = new THREE.ExtrudeGeometry(profile, { depth: 0.05, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008, curveSegments: 8 });
  for (const z of [-0.28, 0.23]) {
    const panel = new THREE.Mesh(sideGeo, red);
    panel.position.z = z;
    panel.castShadow = true;
    sleigh.add(panel);
  }
  const floor = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.05, 0.44), wood);
  floor.position.set(0, 0.24, 0);
  floor.castShadow = true;
  sleigh.add(floor);
  const bench = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.06, 0.34), fur);
  bench.position.set(-0.18, 0.3, 0);
  sleigh.add(bench);
  const sack = ball(sleigh, 0.16, red, 0.28, 0.3, 0, 0.85, 0.9, 1);
  ball(sleigh, 0.1, cream, 0.24, 0.48, 0, 0.8, 0.7, 0.8);
  for (const runnerZ of [-0.3, 0.26]) {
    const points = [
      new THREE.Vector3(-0.55, 0.02, runnerZ),
      new THREE.Vector3(0.1, 0.0, runnerZ),
      new THREE.Vector3(0.6, 0.06, runnerZ),
      new THREE.Vector3(0.78, 0.22, runnerZ),
    ];
    const runner = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 20, 0.028, 6, false), gold);
    runner.castShadow = true;
    sleigh.add(runner);
    for (const sx of [-0.36, 0.2]) {
      const support = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.16, 6), gold);
      support.position.set(sx, 0.12, runnerZ);
      sleigh.add(support);
    }
  }
  // Santa himself: a chunky red figure leaning back on the bench.
  const santa = new THREE.Group();
  santa.position.set(-0.22, 0.32, 0);
  sleigh.add(santa);
  ball(santa, 0.2, red, 0, 0.14, 0, 1, 1.05, 0.95);
  const head = ball(santa, 0.11, cream, 0.06, 0.42, 0);
  ball(santa, 0.045, red, 0.06, 0.5, 0, 1, 0.9, 1, false); // hat crown
  ball(santa, 0.02, fur, 0.06, 0.56, 0, 1, 0.9, 1, false); // pompom
  ball(santa, 0.06, fur, 0.02, 0.395, 0.05, 1, 0.8, 1, false); // beard
  ball(santa, 0.008, coal, -0.06, 0.43, 0, 1, 1, 1, false);
  ball(santa, 0.08, fur, -0.14, 0.16, 0, 1, 1.5, 1, false); // sleeve/wave

  // front leg-flick animation targets
  const reindeerLegs = [];
  const deerA = makeReindeer();
  deerA.position.set(0.15, 0.02, 0.12);
  rig.add(deerA);
  reindeerLegs.push(deerA);
  const deerB = makeReindeer();
  deerB.position.set(0.15, 0.02, -0.12);
  rig.add(deerB);
  reindeerLegs.push(deerB);
  // harness reins from sleigh front to each deer
  for (const side of [-1, 1]) {
    const from = new THREE.Vector3(-0.85, 0.3, side * 0.16);
    const to = new THREE.Vector3(0.28, 0.42, side * 0.12);
    strut(rig, from, to, 0.014, fur, false);
  }

  // ---- Stardust trail and falling sparkles -----------------------------------------
  // Trail: soft sprite puffs left behind, fading on a timer.
  const trailCount = small ? 10 : 14;
  const trail = [];
  for (let i = 0; i < trailCount; i++) {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTexture,
      color: '#ffe9b8',
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }));
    sprite.scale.setScalar(0.5);
    sprite.position.set(0, -100, 0);
    scene.add(sprite);
    trail.push({ sprite, life: 0, max: 1.1 });
  }
  let trailCursor = 0;

  // Sparkles: small golden dots that fall and fade. Each gets its own material so
  // one can wink out without taking the rest of the shower with it.
  const SPARKLE_COUNT = small ? 22 : 34;
  const sparkleGeo = new THREE.SphereGeometry(0.045, 6, 5);
  const sparkles = [];
  for (let i = 0; i < SPARKLE_COUNT; i++) {
    const dot = new THREE.Mesh(sparkleGeo, new THREE.MeshBasicMaterial({
      color: '#ffd98a', transparent: true, opacity: 0, depthWrite: false,
    }));
    dot.position.set(0, -100, 0);
    dot.visible = false;
    scene.add(dot);
    sparkles.push({ mesh: dot, vx: 0, vy: 0, vz: 0, life: 0, max: 1 });
  }
  let sparkleCursor = 0;
  let sparkleTimer = 0;

  // ---- Flight state ------------------------------------------------------------------
  let flying = false;
  let elapsed = 0;
  let nextFlight = FIRST_FLIGHT_MIN + Math.random() * FIRST_FLIGHT_RANDOM;
  const flightTangent = new THREE.Vector3();
  const startPt = new THREE.Vector3(-26, FLY_HEIGHT, 2);
  const endPt = new THREE.Vector3(26, FLY_HEIGHT, -6);
  const totalDistance = startPt.distanceTo(endPt);
  let travel = 0;
  const tempV = new THREE.Vector3();
  const under = new THREE.Vector3();

  // The rig is modelled with its nose along +X, but Object3D.lookAt points +Z at
  // the target, so yaw a quarter turn to make the reindeer actually face forward.
  function faceAlong(x, y, z) {
    rig.lookAt(x, y, z);
    rig.rotateY(-Math.PI / 2);
  }

  function beginFlight() {
    flying = true;
    travel = 0;
    rig.visible = true;
    rig.position.copy(startPt);
    faceAlong(endPt.x, endPt.y, endPt.z);
    if (onSighting) { try { onSighting(); } catch (error) { /* ignore */ } }
  }

  function emitTrail(x, y, z) {
    const puff = trail[trailCursor++ % trailCount];
    puff.sprite.position.set(x, y, z);
    puff.life = puff.max;
    puff.sprite.material.opacity = 0.55;
  }

  function emitSparkle(x, y, z) {
    const s = sparkles[sparkleCursor++ % SPARKLE_COUNT];
    s.mesh.visible = true;
    s.mesh.position.set(x, y, z);
    s.vx = (Math.random() - 0.5) * 0.6;
    s.vy = -0.55 - Math.random() * 0.5;
    s.vz = (Math.random() - 0.5) * 0.6;
    s.life = 1.15 + Math.random() * 0.35;
    s.max = s.life;
    s.mesh.material.opacity = 0.85;
  }

  function update(dt, t) {
    // timers always run so the schedule stays steady
    elapsed += dt;
    if (!flying && elapsed >= nextFlight) beginFlight();

    if (flying) {
      travel += dt * FLY_SPEED * (1 / rigScale);
      const u = Math.min(1, travel / totalDistance);
      tempV.copy(startPt).lerp(endPt, u);
      flightTangent.copy(endPt).sub(startPt).normalize();
      // gentle arc: nudge the path up in the middle of the crossing
      const arch = Math.sin(u * Math.PI) * 0.9;
      tempV.y += arch;
      rig.position.copy(tempV);
      // face along the tangent with a slight downward dip in front
      faceAlong(tempV.x + flightTangent.x, tempV.y + flightTangent.y - 0.4, tempV.z + flightTangent.z);
      // reindeer prance
      for (let d = 0; d < reindeerLegs.length; d++) {
        reindeerLegs[d].position.y = 0.02 + Math.abs(Math.sin(t * 9 + d)) * 0.05;
        reindeerLegs[d].rotation.z = Math.sin(t * 9 + d * 2.1) * 0.14;
      }
      // trail behind the rig
      emitTrail(rig.position.x - flightTangent.x * 1.1, rig.position.y + 0.1, rig.position.z - flightTangent.z * 1.1);
      // sparkle rain from under the sleigh
      sparkleTimer -= dt;
      if (sparkleTimer <= 0) {
        sparkleTimer = 0.14 + Math.random() * 0.12;
        under.copy(rig.position).addScaledVector(flightTangent, -0.4);
        under.y -= 0.55;
        emitSparkle(under.x + (Math.random() - 0.5) * 0.7, under.y, under.z + (Math.random() - 0.5) * 0.7);
      }
      if (u >= 1) {
        flying = false;
        rig.visible = false;
        nextFlight = elapsed + REVISIT_MIN + Math.random() * REVISIT_RANDOM;
      }
    }

    // fade trail puffs
    for (const puff of trail) {
      if (puff.life <= 0 || puff.sprite.material.opacity <= 0.001) {
        if (puff.life !== 0) { puff.sprite.material.opacity = 0; puff.life = 0; }
        continue;
      }
      puff.life -= dt;
      const k = Math.max(0, puff.life / puff.max);
      puff.sprite.material.opacity = 0.55 * k;
      const s = 0.5 + (1 - k) * 0.9;
      puff.sprite.scale.setScalar(s * rigScale);
    }
    // fall the sparkles and fade them; kill at ground
    for (const s of sparkles) {
      if (!s.mesh.visible) continue;
      s.life -= dt;
      if (s.life <= 0) { s.mesh.visible = false; s.mesh.material.opacity = 0; continue; }
      s.mesh.position.x += s.vx * dt;
      s.mesh.position.y += s.vy * dt;
      s.mesh.position.z += s.vz * dt;
      const ground = terrain(s.mesh.position.x, s.mesh.position.z);
      if (s.mesh.position.y <= ground + 0.06) {
        s.mesh.visible = false;
        s.mesh.material.opacity = 0;
        continue;
      }
      s.mesh.material.opacity = Math.max(0, 0.85 * Math.min(1, s.life / (s.max * 0.55)));
    }
  }

  return { update, get flying() { return flying; }, rig };
}