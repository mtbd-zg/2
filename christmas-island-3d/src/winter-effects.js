import * as THREE from 'three';

// Tiny winter touches for outdoor walking: footprints that slowly melt away, and
// little puffs of breath in the cold night air. Both are pooled and nearly free.
export function createWinterEffects({ scene, terrain, isIce }) {
  const isSmall = innerWidth < 700;

  // ---- Footprints ---------------------------------------------------------------------------
  const footprintTexture = (() => {
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 96;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, 64, 96);
    ctx.fillStyle = '#ffffff';
    // front sole
    ctx.beginPath(); ctx.ellipse(32, 35, 14, 25, 0, 0, Math.PI * 2); ctx.fill();
    // heel
    ctx.beginPath(); ctx.ellipse(32, 74, 11, 14, 0, 0, Math.PI * 2); ctx.fill();
    // arch indentation
    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath(); ctx.ellipse(32, 57, 10.5, 7.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(24, 60, 2.6, 6, 0.15, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(41, 58, 2.2, 5, -0.15, 0, Math.PI * 2); ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  })();

  const footprintCount = isSmall ? 30 : 44;
  const footprintGeo = new THREE.PlaneGeometry(0.2, 0.34);
  footprintGeo.rotateX(-Math.PI / 2);
  const footprintMat = new THREE.MeshBasicMaterial({
    map: footprintTexture,
    color: '#4d6a88',
    transparent: true,
    opacity: 0.62,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const footprints = new THREE.InstancedMesh(footprintGeo, footprintMat, footprintCount);
  footprints.frustumCulled = false;
  footprints.renderOrder = 1;
  footprints.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  scene.add(footprints);
  const prints = Array.from({ length: footprintCount }, () => ({ life: 0, max: 1, x: 0, y: 0, z: 0, yaw: 0, active: false }));
  const dummy = new THREE.Object3D();
  let printCursor = 0;
  let printSide = 1;
  let stepAccum = 0;
  let lastX = null, lastZ = null;
  // start with everything hidden
  dummy.scale.setScalar(0); dummy.updateMatrix();
  for (let i = 0; i < footprintCount; i++) footprints.setMatrixAt(i, dummy.matrix);
  footprints.instanceMatrix.needsUpdate = true;

  function addPrint(x, z, yaw) {
    if (isIce && isIce(x, z)) return;
    const index = printCursor++ % footprintCount;
    const print = prints[index];
    print.life = 9.5;
    print.max = 9.5;
    print.x = x;
    print.y = terrain(x, z) + 0.035;
    print.z = z;
    print.yaw = yaw;
    print.active = true;
  }
  function updatePrints(dt) {
    let dirty = false;
    for (let i = 0; i < footprintCount; i++) {
      const print = prints[i];
      if (!print.active) continue;
      print.life -= dt;
      dirty = true;
      if (print.life <= 0) {
        print.active = false;
        dummy.position.set(print.x, print.y, print.z);
        dummy.rotation.set(0, print.yaw, 0);
        dummy.scale.setScalar(0);
        dummy.updateMatrix();
        footprints.setMatrixAt(i, dummy.matrix);
        continue;
      }
      const fade = Math.min(1, print.life / 1.3);
      dummy.position.set(print.x, print.y, print.z);
      dummy.rotation.set(0, print.yaw, 0);
      dummy.scale.setScalar(fade);
      dummy.updateMatrix();
      footprints.setMatrixAt(i, dummy.matrix);
    }
    if (dirty) footprints.instanceMatrix.needsUpdate = true;
  }

  // ---- Breath puffs -------------------------------------------------------------------------
  const breathTexture = (() => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 64;
    const ctx = canvas.getContext('2d');
    const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,255,0.95)');
    g.addColorStop(0.45, 'rgba(255,255,255,0.42)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  })();
  const puffCount = 8;
  const puffs = [];
  for (let i = 0; i < puffCount; i++) {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
      map: breathTexture,
      color: '#eaf4fb',
      transparent: true,
      opacity: 0,
      depthWrite: false,
    }));
    sprite.visible = false;
    scene.add(sprite);
    puffs.push({ sprite, age: 0, life: 0, vx: 0, vy: 0, vz: 0, size0: 0.08, size1: 0.3, opacity: 0.4 });
  }
  let puffCursor = 0;
  let breathTimer = 1.4;

  function emitPuff(x, y, z, vx, vy, vz, delay = 0) {
    const puff = puffs[puffCursor++ % puffCount];
    puff.sprite.position.set(x, y, z);
    puff.age = -delay;
    puff.life = 1.4;
    puff.vx = vx; puff.vy = vy; puff.vz = vz;
    puff.size0 = 0.085 + Math.random() * 0.03;
    puff.size1 = 0.34 + Math.random() * 0.12;
    puff.opacity = 0.44 + Math.random() * 0.1;
    puff.sprite.visible = true;
    puff.sprite.scale.setScalar(puff.size0);
    puff.sprite.material.opacity = 0;
  }
  function emitBreath(x, y, z, forwardX, forwardZ) {
    const sideX = -forwardZ, sideZ = forwardX;
    for (let i = 0; i < 2; i++) {
      const spread = (i === 0 ? 1 : -1) * (0.02 + Math.random() * 0.02);
      emitPuff(
        x + forwardX * 0.03 + sideX * spread,
        y,
        z + forwardZ * 0.03 + sideZ * spread,
        forwardX * (0.18 + Math.random() * 0.08) + sideX * spread * 0.6,
        0.22 + Math.random() * 0.08,
        forwardZ * (0.18 + Math.random() * 0.08) + sideZ * spread * 0.6,
        i * 0.11,
      );
    }
  }
  function updatePuffs(dt) {
    for (const puff of puffs) {
      if (!puff.sprite.visible) continue;
      puff.age += dt;
      if (puff.age < 0) continue;
      const k = puff.age / puff.life;
      if (k >= 1) {
        puff.sprite.visible = false;
        puff.sprite.material.opacity = 0;
        continue;
      }
      puff.sprite.position.x += puff.vx * dt;
      puff.sprite.position.y += puff.vy * dt;
      puff.sprite.position.z += puff.vz * dt;
      puff.vy *= (1 - dt * 0.35);
      const scale = puff.size0 + (puff.size1 - puff.size0) * k;
      puff.sprite.scale.setScalar(scale);
      puff.sprite.material.opacity = puff.opacity * Math.pow(1 - k, 1.5) * Math.min(1, k * 7 + 0.25);
    }
  }

  let time = 0;
  function update(dt, character, active) {
    time += dt;
    updatePrints(dt);
    updatePuffs(dt);
    if (!character) return;
    const pos = character.group.position;
    const rotation = character.group.rotation.y;

    // footprints while actually walking on snow
    if (!active) {
      lastX = null; lastZ = null; stepAccum = 0;
    } else if (lastX !== null) {
      const dx = pos.x - lastX, dz = pos.z - lastZ;
      const moved = Math.hypot(dx, dz);
      if (moved > 2) {
        stepAccum = 0;
      } else {
        stepAccum += moved;
        if (stepAccum > 0.38) {
          stepAccum = 0;
          printSide *= -1;
          const forwardX = -Math.sin(rotation), forwardZ = -Math.cos(rotation);
          const rightX = Math.cos(rotation), rightZ = -Math.sin(rotation);
          addPrint(
            pos.x - forwardX * 0.06 + rightX * printSide * 0.075,
            pos.z - forwardZ * 0.06 + rightZ * printSide * 0.075,
            rotation,
          );
        }
      }
    }
    if (active) {
      if (lastX === null) { lastX = pos.x; lastZ = pos.z; }
      else { lastX = pos.x; lastZ = pos.z; }
    }

    // breath in the cold air
    if (active) {
      breathTimer -= dt;
      const moving = lastX !== null && stepAccum > 0.005;
      if (breathTimer <= 0) {
        const forwardX = -Math.sin(rotation), forwardZ = -Math.cos(rotation);
        const sideX = -forwardZ, sideZ = forwardX;
        const groundY = terrain(pos.x, pos.z);
        emitBreath(
          pos.x + forwardX * 0.2 + sideX * 0.04,
          groundY + 0.98 + Math.sin(time * 1.6) * 0.006,
          pos.z + forwardZ * 0.2 + sideZ * 0.04,
          forwardX, forwardZ,
        );
        breathTimer = (moving ? 1.7 : 2.8) + Math.random() * 0.6;
      }
    } else {
      breathTimer = Math.min(breathTimer, 1.2);
    }
  }

  return { update };
}
