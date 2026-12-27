import * as THREE from 'three';

// A little Polar Post messenger: red winter coat, green scarf, a satchel of letters
// and a warm lantern for wandering around the snow after dark.
export function createCharacter() {
  const root = new THREE.Group();
  root.scale.setScalar(0.84);
  const body = new THREE.Group();
  root.add(body);

  const material = (color, roughness = 0.85, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...extra });
  const coat = material('#b2323b', 0.8);
  const cream = material('#f1e7d7', 0.9);
  const skin = material('#efc7a4', 0.82);
  const noseMat = material('#df9d7c', 0.8);
  const blush = material('#dc897b', 0.9);
  const hair = material('#5b3d2e', 0.92);
  const trousers = material('#273748', 0.9);
  const boots = material('#4a3328', 0.86);
  const leather = material('#6e4a34', 0.82);
  const leatherDark = material('#503526', 0.86);
  const green = material('#2c5c4b', 0.86);
  const gold = material('#e6bb70', 0.35, { metalness: 0.55, emissive: '#51340f', emissiveIntensity: 0.2 });
  const hat = material('#b9303a', 0.86);
  const coal = material('#1b1a1e', 0.58);
  const metal = material('#3a3a3f', 0.4, { metalness: 0.55 });
  const eyeShine = new THREE.MeshBasicMaterial({ color: '#fff6e5' });
  const lanternGlass = new THREE.MeshBasicMaterial({ color: '#ffd68f' });

  const sphereGeo = new THREE.SphereGeometry(1, 18, 14);
  const eyeGeo = new THREE.SphereGeometry(1, 10, 8);

  function mesh(parent, geometry, mat, x = 0, y = 0, z = 0) {
    const piece = new THREE.Mesh(geometry, mat);
    piece.position.set(x, y, z);
    piece.castShadow = true;
    parent.add(piece);
    return piece;
  }

  function ball(parent, radius, mat, x, y, z, sx = 1, sy = 1, sz = 1) {
    const piece = new THREE.Mesh(sphereGeo, mat);
    piece.position.set(x, y, z);
    piece.scale.set(radius * sx, radius * sy, radius * sz);
    piece.castShadow = true;
    parent.add(piece);
    return piece;
  }

  function rod(parent, from, to, radius, mat) {
    const direction = new THREE.Vector3().subVectors(to, from);
    const length = direction.length();
    const piece = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, length, 6), mat);
    piece.position.copy(from).addScaledVector(direction, 0.5);
    piece.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
    piece.castShadow = true;
    parent.add(piece);
    return piece;
  }

  const glowTexture = (() => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 96;
    const context = canvas.getContext('2d');
    const gradient = context.createRadialGradient(48, 48, 0, 48, 48, 48);
    gradient.addColorStop(0, 'rgba(255,255,255,1)');
    gradient.addColorStop(0.28, 'rgba(255,255,255,0.55)');
    gradient.addColorStop(1, 'rgba(255,255,255,0)');
    context.fillStyle = gradient;
    context.fillRect(0, 0, 96, 96);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  })();

  // ---- Legs and snow boots ---------------------------------------------------------------
  const legs = [];
  for (const side of [-1, 1]) {
    const leg = new THREE.Group();
    leg.position.set(side * 0.074, 0.35, 0);
    body.add(leg);
    legs.push(leg);
    mesh(leg, new THREE.CylinderGeometry(0.05, 0.06, 0.25, 8), trousers, 0, -0.125, 0);
    const boot = mesh(leg, new THREE.BoxGeometry(0.105, 0.1, 0.16), boots, 0, -0.29, -0.026);
    boot.castShadow = true;
    const toe = ball(leg, 0.055, boots, 0, -0.305, -0.09, 0.95, 0.8, 1);
    toe.receiveShadow = true;
    mesh(leg, new THREE.BoxGeometry(0.112, 0.026, 0.18), leatherDark, 0, -0.335, -0.035);
  }

  // ---- Coat and scarf --------------------------------------------------------------------
  mesh(body, new THREE.CylinderGeometry(0.2, 0.255, 0.36, 18), coat, 0, 0.53, 0);
  const hem = mesh(body, new THREE.TorusGeometry(0.247, 0.018, 6, 22), cream, 0, 0.357, 0);
  hem.rotation.x = Math.PI / 2;
  const torso = ball(body, 0.21, coat, 0, 0.77, 0, 0.98, 1.13, 0.82);
  torso.receiveShadow = true;

  for (const [by, bz] of [[0.7, -0.163], [0.79, -0.176], [0.88, -0.152]]) {
    const button = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 6), gold);
    button.position.set(0, by, bz);
    button.castShadow = true;
    body.add(button);
  }

  const scarf = mesh(body, new THREE.TorusGeometry(0.155, 0.045, 8, 22), green, 0, 0.915, 0);
  scarf.rotation.x = Math.PI / 2;
  scarf.castShadow = true;
  const scarfUpper = mesh(body, new THREE.BoxGeometry(0.09, 0.16, 0.035), green, -0.11, 0.79, 0.2);
  scarfUpper.rotation.z = -0.09;
  const scarfLower = mesh(body, new THREE.BoxGeometry(0.09, 0.09, 0.035), cream, -0.124, 0.665, 0.203);
  scarfLower.rotation.z = -0.09;

  // ---- Head, face and knitted hat --------------------------------------------------------
  const head = ball(body, 0.17, skin, 0, 1.06, 0, 1, 0.97, 0.94);
  head.receiveShadow = true;
  for (const side of [-1, 1]) {
    ball(body, 0.035, skin, side * 0.165, 1.05, 0.005, 0.6, 1, 0.9);
    const eye = new THREE.Mesh(eyeGeo, coal);
    eye.position.set(side * 0.06, 1.09, -0.148);
    eye.scale.setScalar(0.021);
    body.add(eye);
    const shine = new THREE.Mesh(eyeGeo, eyeShine);
    shine.position.set(side * 0.06 + 0.007, 1.097, -0.166);
    shine.scale.setScalar(0.0065);
    body.add(shine);
    const cheek = new THREE.Mesh(eyeGeo, blush);
    cheek.position.set(side * 0.094, 1.018, -0.128);
    cheek.scale.set(0.03, 0.024, 0.008);
    body.add(cheek);
  }
  const nose = new THREE.Mesh(eyeGeo, noseMat);
  nose.position.set(0, 1.04, -0.166);
  nose.scale.setScalar(0.024);
  nose.castShadow = true;
  body.add(nose);
  const mouth = new THREE.Mesh(eyeGeo, coal);
  mouth.position.set(0, 0.985, -0.153);
  mouth.scale.set(0.018, 0.008, 0.007);
  body.add(mouth);
  const fringe = new THREE.Mesh(sphereGeo, hair);
  fringe.position.set(0, 1.17, -0.105);
  fringe.scale.set(0.115, 0.045, 0.065);
  fringe.rotation.x = 0.2;
  body.add(fringe);

  const hatCrown = new THREE.Mesh(
    new THREE.SphereGeometry(1, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2),
    hat,
  );
  hatCrown.position.y = 1.18;
  hatCrown.scale.set(0.2, 0.17, 0.2);
  hatCrown.rotation.z = 0.05;
  hatCrown.castShadow = true;
  body.add(hatCrown);
  const hatBrim = mesh(body, new THREE.TorusGeometry(0.188, 0.037, 8, 24), cream, 0, 1.18, 0);
  hatBrim.rotation.x = Math.PI / 2;
  ball(body, 0.057, cream, 0.018, 1.36, 0.012);
  const hatTip = ball(body, 0.07, hat, -0.005, 1.325, 0, 1, 0.85, 1);
  hatTip.castShadow = true;

  // ---- Arms, mittens and lantern ---------------------------------------------------------
  function makeArm(side) {
    const arm = new THREE.Group();
    arm.position.set(side * 0.215, 0.86, 0);
    body.add(arm);
    const sleeve = mesh(arm, new THREE.CylinderGeometry(0.052, 0.063, 0.29, 8), coat, 0, -0.145, 0);
    sleeve.castShadow = true;
    const cuff = mesh(arm, new THREE.TorusGeometry(0.057, 0.018, 6, 14), cream, 0, -0.288, 0);
    cuff.rotation.x = Math.PI / 2;
    const mitten = ball(arm, 0.071, cream, 0, -0.335, 0, 0.9, 1, 0.9);
    mitten.receiveShadow = true;
    return arm;
  }
  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);
  leftArm.rotation.z = -0.08;
  rightArm.rotation.z = 0.11;

  const lantern = new THREE.Group();
  lantern.position.set(0.055, -0.345, -0.04);
  rightArm.add(lantern);
  mesh(lantern, new THREE.TorusGeometry(0.036, 0.008, 6, 12, Math.PI), metal, 0, -0.015, 0);
  mesh(lantern, new THREE.ConeGeometry(0.07, 0.055, 6), metal, 0, -0.065, 0);
  const topRing = mesh(lantern, new THREE.TorusGeometry(0.041, 0.009, 6, 12), metal, 0, -0.055, 0);
  topRing.rotation.x = Math.PI / 2;
  const glass = mesh(lantern, new THREE.BoxGeometry(0.083, 0.105, 0.083), lanternGlass, 0, -0.132, 0);
  glass.castShadow = false;
  mesh(lantern, new THREE.CylinderGeometry(0.063, 0.05, 0.028, 8), metal, 0, -0.198, 0);
  const lanternLight = new THREE.PointLight(0xffc17a, 2.9, 4.6, 2);
  lanternLight.position.y = -0.132;
  lantern.add(lanternLight);
  const lanternHalo = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTexture,
    color: '#ffc47d',
    transparent: true,
    opacity: 0.28,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  }));
  lanternHalo.position.y = -0.132;
  lanternHalo.scale.setScalar(0.34);
  lantern.add(lanternHalo);

  // ---- Polar Post satchel ---------------------------------------------------------------
  const bag = new THREE.Group();
  bag.position.set(0.16, 0.53, 0.14);
  bag.rotation.y = 0.32;
  body.add(bag);
  mesh(bag, new THREE.BoxGeometry(0.22, 0.2, 0.09), leather, 0, 0, 0);
  mesh(bag, new THREE.BoxGeometry(0.226, 0.085, 0.096), leatherDark, 0, 0.065, 0.006);
  mesh(bag, new THREE.BoxGeometry(0.038, 0.038, 0.014), gold, 0, 0.036, 0.056);
  const letter = mesh(bag, new THREE.BoxGeometry(0.115, 0.075, 0.012), cream, -0.02, -0.025, 0.053);
  letter.rotation.z = -0.13;
  const stamp = mesh(bag, new THREE.BoxGeometry(0.026, 0.03, 0.014), coat, 0.027, -0.006, 0.06);
  stamp.rotation.z = -0.13;
  rod(body, new THREE.Vector3(-0.15, 0.9, 0.11), new THREE.Vector3(0.19, 0.66, 0.15), 0.018, leather);
  rod(body, new THREE.Vector3(-0.15, 0.9, -0.1), new THREE.Vector3(0.19, 0.66, -0.16), 0.018, leather);

  let time = 0;
  let phase = 0;
  let moveBlend = 0;

  function reset() {
    time = 0;
    phase = 0;
    moveBlend = 0;
    body.position.y = 0;
    body.rotation.z = 0;
    leftArm.rotation.x = 0;
    rightArm.rotation.x = 0;
    legs[0].rotation.x = 0;
    legs[1].rotation.x = 0;
    lantern.rotation.x = 0;
    lantern.rotation.z = 0;
    lanternLight.intensity = 2.9;
    lanternHalo.material.opacity = 0.28;
  }

  function update(dt, moving) {
    time += dt;
    moveBlend += ((moving ? 1 : 0) - moveBlend) * Math.min(1, dt * 10);
    if (moveBlend > 0.01) phase += dt * 9.2 * moveBlend;
    const swing = Math.sin(phase) * 0.62 * moveBlend;
    legs[0].rotation.x = swing;
    legs[1].rotation.x = -swing;
    leftArm.rotation.x = -swing * 0.7;
    rightArm.rotation.x = swing * 0.34;
    lantern.rotation.x = -rightArm.rotation.x * 0.72;
    lantern.rotation.z = Math.sin(time * 2.4 + phase) * 0.055 * (0.3 + 0.7 * moveBlend);
    body.position.y = Math.abs(Math.sin(phase)) * 0.024 * moveBlend + Math.sin(time * 1.6) * 0.004;
    body.rotation.z = Math.sin(phase) * 0.018 * moveBlend;
    lanternLight.intensity = 2.9 + Math.sin(time * 7.3) * 0.22;
    lanternHalo.material.opacity = 0.27 + Math.sin(time * 6.4) * 0.04;
  }

  return { group: root, update, reset };
}
