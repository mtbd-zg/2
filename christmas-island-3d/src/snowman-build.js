import * as THREE from 'three';

// Build-your-own-snowman: a loose pile of snow beside the village path. Stop
// there while roaming and the messenger rolls a snowball, then the snowman
// rises piece by piece and settles in, breathing and blinking now and then.
// It stays for the rest of the visit, and is already standing on a return visit.

export const SNOW_SPOT = { x: 3.4, z: -1.4 };

export function createSnowmanBuild({ scene, terrain, obstacles, achievements }) {
  const mat = (color, roughness = 0.85, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...extra });
  const snow = mat('#eef4f2', 0.82);
  const snowDark = mat('#dbe6e4', 0.86);
  const coal = mat('#1b1a1f', 0.6);
  const nose = mat('#e99542', 0.55);
  const scarf = mat('#b5373f', 0.8);
  const hatMat = mat('#2b2e38', 0.9);
  const twig = mat('#6e4a34', 0.9);

  const { x, z } = SNOW_SPOT;
  const groundY = terrain(x, z);
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  scene.add(group);

  const man = new THREE.Group();
  man.position.y = groundY;
  group.add(man);

  function sphere(r, material, px, py, pz, sx = 1, sy = 1, sz = 1, cast = true) {
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), material);
    mesh.position.set(px, py, pz);
    mesh.scale.set(sx, sy, sz);
    mesh.castShadow = cast;
    man.add(mesh);
    return mesh;
  }
  function box(w, h, d, material, px, py, pz, rx = 0, ry = 0, rz = 0) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
    mesh.position.set(px, py, pz);
    mesh.rotation.set(rx, ry, rz);
    mesh.castShadow = true;
    man.add(mesh);
    return mesh;
  }
  function cone(r, h, material, px, py, pz, rx = 0, rz = 0) {
    const mesh = new THREE.Mesh(new THREE.ConeGeometry(r, h, 8), material);
    mesh.position.set(px, py, pz);
    mesh.rotation.set(rx, 0, rz);
    mesh.castShadow = true;
    man.add(mesh);
    return mesh;
  }
  function cylinder(r1, r2, h, material, px, py, pz, rx = 0, rz = 0) {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, 8), material);
    mesh.position.set(px, py, pz);
    mesh.rotation.set(rx, 0, rz);
    mesh.castShadow = true;
    man.add(mesh);
    return mesh;
  }

  // ---- The untouched snow pile ------------------------------------------------------
  const pile = new THREE.Group();
  pile.position.y = groundY + 0.05;
  group.add(pile);
  for (let i = 0; i < 5; i++) {
    const lump = new THREE.Mesh(new THREE.DodecahedronGeometry(0.14 + (i % 3) * 0.07, 0), i % 2 ? snow : snowDark);
    lump.position.set((i % 3 - 1) * 0.22 + i * 0.04, 0.04 + (i % 2) * 0.09, (i % 2 === 0 ? 0.16 : -0.14) + i * 0.02);
    lump.scale.y = 0.42;
    lump.rotation.y = i * 1.2;
    lump.receiveShadow = true;
    pile.add(lump);
  }

  // ---- The snowman, hidden until built ---------------------------------------------
  const BASE_Y = 0.3, MID_Y = 0.68, HEAD_Y = 1.02;
  const bodyBottom = sphere(0.33, snow, 0, BASE_Y, 0, 1, 0.92, 1);
  const bodyMid = sphere(0.24, snow, 0, MID_Y, 0, 1, 0.9, 1);
  const head = sphere(0.18, snow, 0, HEAD_Y, 0, 1, 0.95, 1);
  const bodyParts = [bodyBottom, bodyMid, head];
  for (const part of bodyParts) { part.visible = false; part.scale.setScalar(0.001); }

  const eyeL = sphere(0.018, coal, -0.06, 1.07, 0.155, 1, 1, 1, false);
  const eyeR = sphere(0.018, coal, 0.06, 1.07, 0.155, 1, 1, 1, false);
  const carrot = cone(0.03, 0.14, nose, 0, 1.0, 0.16, Math.PI / 2, -0.07);
  const buttons = [];
  for (let i = 0; i < 3; i++) buttons.push(sphere(0.018, coal, 0, 0.56 + i * 0.12, 0.17, 1, 1, 1, false));

  const scarfBand = new THREE.Mesh(new THREE.TorusGeometry(0.135, 0.032, 6, 16), scarf);
  scarfBand.rotation.x = Math.PI / 2;
  scarfBand.position.set(0, 0.84, 0.02);
  scarfBand.castShadow = true;
  man.add(scarfBand);
  const scarfTail = box(0.06, 0.24, 0.03, scarf, -0.12, 0.72, 0.16, 0.18, 0, -0.12);
  const hatBrim = cylinder(0.16, 0.16, 0.03, hatMat, 0, 1.2, 0);
  const hatCyl = cylinder(0.105, 0.125, 0.16, hatMat, 0, 1.33, 0);
  const hatPom = sphere(0.04, snow, 0, 1.44, 0, 1, 1, 1, false);
  const armL = cylinder(0.018, 0.018, 0.34, twig, -0.34, 0.72, 0, 0, Math.PI / 2 - 0.55);
  const armR = cylinder(0.018, 0.018, 0.34, twig, 0.34, 0.72, 0, 0, -Math.PI / 2 + 0.55);

  const faceBits = [carrot, ...buttons, scarfBand, scarfTail, hatBrim, hatCyl, hatPom, armL, armR];
  for (const bit of faceBits) bit.visible = false;
  eyeL.visible = eyeR.visible = false;

  // The snowball that rolls in from the pile before the snowman takes shape.
  const ball = sphere(0.09, snow, -0.85, 0.09, 0.3, 1, 0.96, 1);
  ball.visible = false;

  // ---- Build animation -------------------------------------------------------------
  const ROLL_END = 1.15;
  const STAGES = [
    { part: bodyBottom, y: BASE_Y, at: 0.35 },
    { part: bodyMid, y: MID_Y, at: 0.8 },
    { part: head, y: HEAD_Y, at: 1.25 },
  ];
  let state = 'idle';   // idle -> building -> done
  let time = 0;

  function startBuilding() {
    if (state !== 'idle') return;
    state = 'building';
    time = 0;
    ball.visible = true;
    ball.position.set(-0.85, 0.09, 0.3);
    ball.scale.set(0.45, 0.43, 0.45);
  }

  function finishBuild() {
    state = 'done';
    ball.visible = false;
    for (const stage of STAGES) {
      stage.part.visible = true;
      stage.part.scale.setScalar(1);
      stage.part.position.y = stage.y;
    }
    for (const bit of faceBits) bit.visible = true;
    eyeL.visible = eyeR.visible = true;
    pile.visible = false;
    if (achievements) achievements.unlock('snowman');
  }

  function update(dt, t) {
    if (state === 'building') {
      time += dt;
      if (time < ROLL_END) {
        const u = time / ROLL_END;
        const ease = 1 - Math.pow(1 - u, 3);
        ball.position.x = -0.85 + 0.85 * ease;
        ball.position.z = 0.3 - 0.3 * ease;
        // it swells as it rolls, ending roughly the size of the snowman's base
        const grow = 0.5 + ease * 3.0;
        ball.scale.set(grow, grow * 0.96, grow);
        ball.position.y = 0.09 * grow * 0.96;
      } else {
        ball.visible = false;
        const local = time - ROLL_END;
        for (const stage of STAGES) {
          const start = stage.at;
          if (local < start) continue;
          const progress = Math.min(1, (local - start) / 0.45);
          stage.part.visible = true;
          stage.part.scale.setScalar(Math.max(0.001, progress));
          stage.part.position.y = stage.y * (0.35 + 0.65 * progress);
        }
        if (local > 1.7) { for (const bit of faceBits) bit.visible = true; eyeL.visible = eyeR.visible = true; }
        if (local > 2.65) finishBuild();
      }
    } else if (state === 'done') {
      // breathing, a slow blink every ~11 seconds, and a scarf in the breeze
      man.position.y = groundY + Math.sin(t * 1.5) * 0.005;
      const blink = Math.max(0, Math.sin(t * 0.55) - 0.93);
      const eyeScale = blink > 0 ? 0.12 : 1;
      eyeL.scale.set(1, eyeScale, 1);
      eyeR.scale.set(1, eyeScale, 1);
      scarfTail.rotation.z = 0.12 + Math.sin(t * 2.0) * 0.1;
    }
  }

  // On a returning visit the snowman is already standing there.
  if (achievements && achievements.has('snowman')) finishBuild();

  if (obstacles) obstacles.push({ x, z, radius: 0.44 });

  return {
    spot: SNOW_SPOT,
    get building() { return state === 'building'; },
    get done() { return state === 'done'; },
    start: startBuilding,
    update,
    reserved: [[SNOW_SPOT.x, SNOW_SPOT.z, 1.7]],
  };
}