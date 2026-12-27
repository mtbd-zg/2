import * as THREE from 'three';
import { FOX, POST_OFFICE } from './phase2-config.js';

// Small animal easter eggs: two penguins on the frozen lake, a fox tucked into the
// snow forest and a little owl keeping watch on the post office roof.
export function createAnimals({ scene, surfaceHeight, obstacles, lake, materials }) {
  const { snowMat, woodMat } = materials;
  const mat = (color, roughness = 0.82, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...extra });
  const sphereGeo = new THREE.SphereGeometry(1, 14, 10);

  function ball(parent, mat, x, y, z, sx = 1, sy = 1, sz = 1, cast = true) {
    const mesh = new THREE.Mesh(sphereGeo, mat);
    mesh.position.set(x, y, z);
    mesh.scale.set(sx, sy, sz);
    mesh.castShadow = cast;
    parent.add(mesh);
    return mesh;
  }
  function box(parent, w, h, d, mat, x, y, z, rx = 0, ry = 0, rz = 0) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, y, z);
    mesh.rotation.set(rx, ry, rz);
    mesh.castShadow = true;
    parent.add(mesh);
    return mesh;
  }
  function cone(parent, r, h, mat, x, y, z, rx = 0, ry = 0, rz = 0, segments = 8) {
    const mesh = new THREE.Mesh(new THREE.ConeGeometry(r, h, segments), mat);
    mesh.position.set(x, y, z);
    mesh.rotation.set(rx, ry, rz);
    mesh.castShadow = true;
    parent.add(mesh);
    return mesh;
  }
  function cylinder(parent, r1, r2, h, mat, x, y, z, rx = 0, ry = 0, rz = 0, segments = 8) {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, segments), mat);
    mesh.position.set(x, y, z);
    mesh.rotation.set(rx, ry, rz);
    mesh.castShadow = true;
    parent.add(mesh);
    return mesh;
  }

  function lakePoint(lx, lz) {
    const c = Math.cos(lake.rot), s = Math.sin(lake.rot);
    return { x: lake.cx + lx * c + lz * s, z: lake.cz - lx * s + lz * c };
  }
  const iceY = lake.y + 0.02;

  // ------------------------------------------------------------------ Penguins
  const penguinDark = mat('#1e2a3b', 0.72);
  const penguinBelly = mat('#f2f5f2', 0.78);
  const penguinOrange = mat('#e99542', 0.6);
  const penguinEye = mat('#13161c', 0.4);
  const penguinShine = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  const scarfRed = mat('#b5373f', 0.82);
  const scarfGreen = mat('#2e6250', 0.82);

  function makePenguin(scarfMat, withHat) {
    const group = new THREE.Group();
    const body = new THREE.Group();
    group.add(body);
    ball(body, penguinDark, 0, 0.33, 0, 0.2, 0.3, 0.17);
    ball(body, penguinBelly, 0, 0.31, 0.09, 0.145, 0.225, 0.12);
    ball(body, penguinDark, 0, 0.68, 0.01, 0.135, 0.13, 0.125);
    // white face mask, eyes and beak
    ball(body, penguinBelly, 0, 0.675, 0.09, 0.1, 0.09, 0.055, false);
    for (const side of [-1, 1]) {
      ball(body, penguinEye, side * 0.05, 0.71, 0.132, 0.024, 0.028, 0.022, false);
      ball(body, penguinShine, side * 0.055, 0.72, 0.15, 0.008, 0.008, 0.006, false);
    }
    cone(body, 0.045, 0.13, penguinOrange, 0, 0.65, 0.17, Math.PI / 2, 0, 0, 8);
    // scarf
    const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.032, 6, 14), scarfMat);
    scarf.position.y = 0.55;
    scarf.rotation.x = Math.PI / 2;
    scarf.castShadow = true;
    body.add(scarf);
    const tail = box(body, 0.075, 0.16, 0.035, scarfMat, 0.11, 0.45, 0.08, 0.2, 0, -0.25);
    // feet and flippers
    for (const side of [-1, 1]) {
      box(body, 0.09, 0.035, 0.16, penguinOrange, side * 0.085, 0.025, 0.075);
      const flipper = new THREE.Mesh(sphereGeo, penguinDark);
      flipper.position.set(side * 0.22, 0.4, 0.01);
      flipper.scale.set(0.045, 0.18, 0.085);
      flipper.rotation.z = side * 0.32;
      flipper.castShadow = true;
      body.add(flipper);
      group.userData.flippers = group.userData.flippers || [];
      group.userData.flippers.push(flipper);
    }
    if (withHat) {
      cone(body, 0.105, 0.22, scarfRed, 0.015, 0.92, 0.005, 0, 0, -0.12, 10);
      const brim = new THREE.Mesh(new THREE.TorusGeometry(0.105, 0.035, 6, 14), penguinBelly);
      brim.position.set(0.0, 0.81, 0.008);
      brim.rotation.x = Math.PI / 2;
      body.add(brim);
      ball(body, penguinBelly, 0.04, 1.04, 0.01, 0.042, 0.042, 0.042);
    }
    group.userData.body = body;
    group.userData.tail = tail;
    group.userData.tipY = 0.9;
    return group;
  }

  // sliding penguin circling the rink
  const slider = makePenguin(scarfGreen, true);
  slider.scale.setScalar(0.72);
  scene.add(slider);
  const sliderObstacle = { x: lake.cx, z: lake.cz, radius: 0.28, top: iceY + 0.72 };
  obstacles.push(sliderObstacle);

  // standing penguin at the western edge of the ice
  const lookOut = makePenguin(scarfRed, false);
  lookOut.scale.setScalar(0.82);
  const standLocal = { x: -1.15, z: -0.35 };
  const standWorld = lakePoint(standLocal.x, standLocal.z);
  lookOut.position.set(standWorld.x, iceY, standWorld.z);
  lookOut.rotation.y = Math.atan2(lake.cx - standWorld.x, lake.cz - standWorld.z);
  scene.add(lookOut);
  const lookObstacle = { x: standWorld.x, z: standWorld.z, radius: 0.3, top: iceY + 0.86 };
  obstacles.push(lookObstacle);

  // ------------------------------------------------------------------ Forest fox
  const foxRust = mat('#b4572b', 0.86);
  const foxRustDark = mat('#7c3b20', 0.88);
  const foxCream = mat('#f1e4cd', 0.88);
  const foxCoal = mat('#1a1718', 0.55);
  const fox = new THREE.Group();
  const foxBaseY = surfaceHeight(FOX.x, FOX.z);
  fox.position.set(FOX.x, foxBaseY, FOX.z);
  fox.scale.setScalar(0.86);
  scene.add(fox);
  const foxBody = new THREE.Group();
  fox.add(foxBody);
  // sitting haunch and chest
  ball(foxBody, foxRust, 0, 0.28, -0.06, 0.24, 0.23, 0.3);
  ball(foxBody, foxRust, 0, 0.34, 0.14, 0.18, 0.22, 0.18);
  ball(foxBody, foxCream, 0, 0.36, 0.25, 0.12, 0.16, 0.08);
  // front legs and paws
  for (const side of [-1, 1]) {
    cylinder(foxBody, 0.045, 0.05, 0.26, foxCream, side * 0.085, 0.16, 0.22);
    ball(foxBody, foxCoal, side * 0.085, 0.035, 0.28, 0.055, 0.035, 0.075);
  }
  // head group
  const foxHead = new THREE.Group();
  foxHead.position.set(0, 0.57, 0.2);
  foxBody.add(foxHead);
  ball(foxHead, foxRust, 0, 0, 0, 0.165, 0.16, 0.15);
  ball(foxHead, foxRust, 0, -0.02, 0.12, 0.09, 0.075, 0.12);
  ball(foxHead, foxCream, 0, -0.055, 0.15, 0.07, 0.05, 0.085);
  ball(foxHead, foxCoal, 0, -0.02, 0.245, 0.03, 0.03, 0.03);
  for (const side of [-1, 1]) {
    ball(foxHead, foxCoal, side * 0.07, 0.055, 0.12, 0.023, 0.027, 0.02, false);
    ball(foxHead, penguinShine, side * 0.076, 0.062, 0.133, 0.007, 0.007, 0.005, false);
    cone(foxHead, 0.052, 0.16, foxRustDark, side * 0.09, 0.17, -0.02, 0, 0, side * -0.2, 6);
    ball(foxHead, foxCream, side * 0.095, 0.175, 0.0, 0.026, 0.04, 0.018, false);
  }
  // curled tail with a cream tip
  const foxTail = new THREE.Group();
  foxTail.position.set(-0.18, 0.16, -0.2);
  foxBody.add(foxTail);
  ball(foxTail, foxRust, -0.06, 0.02, 0.02, 0.1, 0.11, 0.17);
  ball(foxTail, foxRust, -0.15, 0.03, 0.17, 0.09, 0.1, 0.16);
  ball(foxTail, foxRustDark, -0.18, 0.04, 0.3, 0.075, 0.08, 0.12);
  ball(foxTail, foxCream, -0.16, 0.06, 0.4, 0.055, 0.055, 0.08);
  const foxObstacle = { x: FOX.x, z: FOX.z, radius: 0.4, top: foxBaseY + 0.78 };
  obstacles.push(foxObstacle);

  // ------------------------------------------------------------------ Post office owl
  const owl = new THREE.Group();
  const postBaseY = surfaceHeight(POST_OFFICE.x, POST_OFFICE.z) + 0.03;
  owl.position.set(POST_OFFICE.x, postBaseY + 1.56, POST_OFFICE.z);
  owl.rotation.y = POST_OFFICE.yaw;
  // On the roof ridge, slightly toward the forest-side end.
  owl.translateX(-0.32);
  owl.translateZ(0.18);
  owl.scale.setScalar(0.82);
  scene.add(owl);
  const owlBody = new THREE.Group();
  owl.add(owlBody);
  const owlFeather = mat('#9b8467', 0.92);
  const owlPale = mat('#ebe0cc', 0.9);
  const owlDark = mat('#483b2c', 0.9);
  const owlEye = mat('#f2c564', 0.35, { emissive: '#8a5b1b', emissiveIntensity: 0.5 });
  ball(owlBody, owlFeather, 0, 0.12, 0, 0.12, 0.16, 0.105);
  ball(owlBody, owlPale, 0, 0.11, 0.07, 0.085, 0.12, 0.06);
  const owlWings = [];
  for (const side of [-1, 1]) {
    const wing = ball(owlBody, owlFeather, side * 0.13, 0.13, -0.005, 0.04, 0.13, 0.085);
    wing.rotation.z = side * 0.16;
    owlWings.push(wing);
    box(owlBody, 0.035, 0.02, 0.06, penguinOrange, side * 0.055, 0.015, 0.04);
  }
  const owlHead = new THREE.Group();
  owlHead.position.set(0, 0.29, 0.01);
  owlBody.add(owlHead);
  ball(owlHead, owlFeather, 0, 0, 0, 0.105, 0.1, 0.095);
  ball(owlHead, owlPale, 0, -0.01, 0.06, 0.08, 0.08, 0.04, false);
  for (const side of [-1, 1]) {
    ball(owlHead, owlEye, side * 0.04, 0.015, 0.085, 0.028, 0.028, 0.018, false);
    ball(owlHead, foxCoal, side * 0.04, 0.015, 0.1, 0.014, 0.014, 0.008, false);
    ball(owlHead, penguinShine, side * 0.046, 0.023, 0.106, 0.005, 0.005, 0.004, false);
    cone(owlHead, 0.035, 0.11, owlDark, side * 0.075, 0.105, -0.01, 0, 0, side * -0.25, 6);
  }
  cone(owlHead, 0.03, 0.08, penguinOrange, 0, -0.025, 0.105, Math.PI / 2, 0, 0, 6);

  function update(t) {
    // sliding penguin: a small loop inside the skater's circle
    const angle = -t * 0.78;
    const lx = Math.cos(angle) * 0.42;
    const lz = -0.04 + Math.sin(angle) * 0.31;
    const world = lakePoint(lx, lz);
    const c = Math.cos(lake.rot), s = Math.sin(lake.rot);
    const tx = Math.sin(angle) * 0.42 * c - Math.cos(angle) * 0.31 * s;
    const tz = Math.sin(angle) * 0.42 * s + Math.cos(angle) * 0.31 * c;
    slider.position.set(world.x, iceY, world.z);
    slider.rotation.y = Math.atan2(tx, tz);
    slider.rotation.z = 0.14 + Math.sin(t * 2.2) * 0.025;
    slider.userData.body.position.y = Math.abs(Math.sin(t * 3.1)) * 0.02;
    for (const flipper of slider.userData.flippers) flipper.rotation.z = Math.sign(flipper.position.x) * (0.34 + Math.sin(t * 2.6) * 0.12);
    sliderObstacle.x = world.x; sliderObstacle.z = world.z;

    // standing penguin: a slow waddle and flipper flaps
    lookOut.rotation.y = Math.atan2(lake.cx - standWorld.x, lake.cz - standWorld.z) + Math.sin(t * 0.45) * 0.3;
    lookOut.userData.body.rotation.z = Math.sin(t * 1.4) * 0.055;
    lookOut.userData.body.position.y = Math.abs(Math.sin(t * 1.4)) * 0.008;
    for (const flipper of lookOut.userData.flippers) flipper.rotation.z = Math.sign(flipper.position.x) * (0.3 + Math.max(0, Math.sin(t * 1.6)) * 0.35);

    // forest fox: tail sway, head tilt, a little breathing
    foxTail.rotation.y = Math.sin(t * 0.9) * 0.16;
    foxTail.rotation.x = Math.sin(t * 0.5 + 1) * 0.05;
    foxHead.rotation.z = Math.sin(t * 0.7) * 0.05;
    foxHead.rotation.y = Math.sin(t * 0.33 + 0.6) * 0.22;
    foxBody.scale.y = 1 + Math.sin(t * 1.9) * 0.012;

    // owl: slow inquisitive head turns and a blink-like dip
    owlHead.rotation.y = Math.sin(t * 0.55) * 0.65 + Math.sin(t * 0.21 + 1) * 0.25;
    owlHead.rotation.z = Math.sin(t * 0.8 + 0.4) * 0.06;
    owlBody.position.y = Math.sin(t * 1.1) * 0.004;
    for (const wing of owlWings) wing.rotation.z = Math.sign(wing.position.x) * (0.16 + Math.sin(t * 0.7) * 0.015);
  }

  update(0);
  return { update, slider };
}
