import * as THREE from 'three';

// Terrain-following third-person movement for the little Polar Post messenger.
export const spawn = { x: 4.1, z: 4.45, yaw: 1.35 };

export function createWalk({
  camera, canvas, terrain, coast, obstacles, character, onExit,
  spawnPoint = spawn,
  distance = () => (innerWidth < 700 ? 2.85 : 3.2),
  inside = null,
  cameraInside = null,
  canWalkAt = null,
  minCameraDistance = 0.8,
}) {
  const baseDistance = typeof distance === 'function' ? distance : () => distance;
  const pad = document.querySelector('#joystick');
  const knob = pad.firstElementChild;
  const keys = new Set();
  const movementKeys = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowLeft', 'ArrowDown', 'ArrowRight']);
  let active = false, riding = false, moveId = null, lookId = null, lastX = 0, lastY = 0;
  let x, z, yaw, pitch, facing, strafe = 0, forward = 0, zoom = 1;
  const view = new THREE.Vector3();
  const PITCH_MIN = -0.68, PITCH_MAX = -0.06;

  if (character) character.group.visible = false;

  // Obstacles are static once the world is built, so bucket them into a coarse
  // spatial grid. Per-frame camera clearance and movement then only touch the
  // handful of props around the player instead of every tree on the island.
  const CELL = 2.4;
  const obstacleGrid = new Map();
  const cellKey = (ix, iz) => ix + ':' + iz;
  for (const obstacle of obstacles) {
    const reach = obstacle.radius + 0.5;
    const x0 = Math.floor((obstacle.x - reach) / CELL), x1 = Math.floor((obstacle.x + reach) / CELL);
    const z0 = Math.floor((obstacle.z - reach) / CELL), z1 = Math.floor((obstacle.z + reach) / CELL);
    for (let ix = x0; ix <= x1; ix++) {
      for (let iz = z0; iz <= z1; iz++) {
        const key = cellKey(ix, iz);
        let bucket = obstacleGrid.get(key);
        if (!bucket) obstacleGrid.set(key, bucket = []);
        bucket.push(obstacle);
      }
    }
  }
  const nearObstacles = [];
  const seenObstacles = new Set();
  function gatherNearby(x, z, radius) {
    nearObstacles.length = 0;
    seenObstacles.clear();
    const x0 = Math.floor((x - radius) / CELL), x1 = Math.floor((x + radius) / CELL);
    const z0 = Math.floor((z - radius) / CELL), z1 = Math.floor((z + radius) / CELL);
    if ((x1 - x0 + 1) * (z1 - z0 + 1) > 400) {
      for (const obstacle of obstacles) nearObstacles.push(obstacle);
      return nearObstacles;
    }
    for (let ix = x0; ix <= x1; ix++) {
      for (let iz = z0; iz <= z1; iz++) {
        const bucket = obstacleGrid.get(cellKey(ix, iz));
        if (!bucket) continue;
        for (const obstacle of bucket) {
          if (seenObstacles.has(obstacle)) continue;
          seenObstacles.add(obstacle);
          nearObstacles.push(obstacle);
        }
      }
    }
    return nearObstacles;
  }
  function blockedByObstacle(nx, nz) {
    const bucket = obstacleGrid.get(cellKey(Math.floor(nx / CELL), Math.floor(nz / CELL)));
    if (!bucket) return false;
    for (const obstacle of bucket) {
      if (Math.hypot(nx - obstacle.x, nz - obstacle.z) < obstacle.radius + 0.16) return true;
    }
    return false;
  }

  function viewDistance() {
    return baseDistance() * zoom;
  }

  function clearCameraDistance(tx, ty, tz, dx, dy, dz, maxDist, nearby) {
    const steps = 18;
    const step = maxDist / steps;
    for (let i = 1; i <= steps; i++) {
      const distance = step * i;
      const px = tx + dx * distance;
      const py = ty + dy * distance;
      const pz = tz + dz * distance;
      if (py < terrain(px, pz) + 0.34) return Math.max(minCameraDistance, distance - step);
      if (cameraInside && !cameraInside(px, pz)) return Math.max(minCameraDistance, distance - step);
      for (const obstacle of nearby) {
        if (py > obstacle.top + 0.15) continue;
        if (Math.hypot(px - obstacle.x, pz - obstacle.z) < obstacle.radius + 0.24) {
          return Math.max(minCameraDistance, distance - step);
        }
      }
    }
    return maxDist;
  }

  function applyCamera() {
    const ground = terrain(x, z);
    if (character) {
      character.group.position.set(x, ground, z);
      character.group.rotation.y = facing;
    }
    const targetY = ground + 0.7;
    const cp = Math.cos(pitch);
    const sp = Math.sin(pitch);
    view.set(-Math.sin(yaw) * cp, sp, -Math.cos(yaw) * cp);
    const reach = viewDistance() + 0.8;
    const nearby = gatherNearby(x, z, reach);
    const distance = clearCameraDistance(x, targetY, z, -view.x, -view.y, -view.z, viewDistance(), nearby);
    camera.position.set(x, targetY, z).addScaledVector(view, -distance);
    const floor = terrain(camera.position.x, camera.position.z) + 0.32;
    if (camera.position.y < floor) camera.position.y = floor;
    camera.lookAt(x, targetY + 0.03, z);
  }

  function reset() {
    x = spawnPoint.x;
    z = spawnPoint.z;
    yaw = spawnPoint.yaw;
    facing = yaw;
    pitch = -0.2;
    zoom = 1;
    if (character) character.reset();
    applyCamera();
  }

  function teleport(tx, tz, nextYaw = facing) {
    x = tx;
    z = tz;
    yaw = nextYaw;
    facing = nextYaw;
    pitch = -0.2;
    zoom = 1;
    applyCamera();
  }

  function clearInput() {
    keys.clear();
    moveId = lookId = null;
    strafe = forward = 0;
    knob.style.transform = '';
  }

  function joystick(event) {
    const { left, top, width, height } = pad.getBoundingClientRect();
    const dx = (event.clientX - left - width / 2) / (width * 0.35);
    const dy = (event.clientY - top - height / 2) / (height * 0.35);
    const length = Math.max(1, Math.hypot(dx, dy));
    strafe = dx / length;
    forward = -dy / length;
    knob.style.transform = `translate(${strafe * width * 0.29}px, ${-forward * height * 0.29}px)`;
  }
  pad.addEventListener('pointerdown', event => {
    if (!active || riding || moveId !== null) return;
    moveId = event.pointerId;
    try { pad.setPointerCapture(event.pointerId); } catch (error) { /* synthetic pointers have no capture */ }
    joystick(event);
  });
  pad.addEventListener('pointermove', event => { if (event.pointerId === moveId) joystick(event); });
  function endMove(event) {
    if (event.pointerId !== moveId) return;
    moveId = null;
    strafe = forward = 0;
    knob.style.transform = '';
  }
  for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) pad.addEventListener(event, endMove);

  canvas.addEventListener('pointerdown', event => {
    if (!active || riding || lookId !== null || event.button !== 0) return;
    lookId = event.pointerId;
    try { canvas.setPointerCapture(event.pointerId); } catch (error) { /* synthetic pointers have no capture */ }
    lastX = event.clientX;
    lastY = event.clientY;
  });
  canvas.addEventListener('pointermove', event => {
    if (event.pointerId !== lookId) return;
    yaw -= (event.clientX - lastX) * 0.006;
    pitch = Math.max(PITCH_MIN, Math.min(PITCH_MAX, pitch - (event.clientY - lastY) * 0.006));
    lastX = event.clientX;
    lastY = event.clientY;
  });
  function endLook(event) { if (event.pointerId === lookId) lookId = null; }
  for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(event, endLook);

  canvas.addEventListener('wheel', event => {
    if (!active || riding) return;
    event.preventDefault();
    zoom = Math.min(1.35, Math.max(0.7, zoom + event.deltaY * 0.0008));
    applyCamera();
  }, { passive: false });

  window.addEventListener('keydown', event => {
    if (!active || event.altKey || event.metaKey || event.ctrlKey) return;
    if (event.code === 'Escape') {
      event.preventDefault();
      onExit();
      return;
    }
    if (riding || !movementKeys.has(event.code)) return;
    event.preventDefault();
    keys.add(event.code);
  });
  window.addEventListener('keyup', event => keys.delete(event.code));
  window.addEventListener('blur', clearInput);
  document.addEventListener('visibilitychange', clearInput);

  function canWalk(nx, nz) {
    if (inside) {
      if (!inside(nx, nz)) return false;
    } else if (canWalkAt) {
      if (!canWalkAt(nx, nz)) return false;
    } else if (Math.hypot(nx, nz) > coast(Math.atan2(nz, nx)) - 0.38) {
      return false;
    }
    return !blockedByObstacle(nx, nz);
  }

  function dampAngle(current, target, lambda, dt) {
    const delta = Math.atan2(Math.sin(target - current), Math.cos(target - current));
    return current + delta * (1 - Math.exp(-lambda * dt));
  }

  return {
    start() {
      active = true;
      riding = false;
      if (character) character.group.visible = true;
      reset();
    },
    stop() {
      active = false;
      riding = false;
      clearInput();
      if (character) character.group.visible = false;
    },
    reset,
    teleport,
    setRiding(value) {
      riding = value;
      clearInput();
      if (character) {
        character.group.visible = active && !value;
        if (value) character.reset();
      }
    },
    update(dt) {
      if (!active || riding) return;
      const side = strafe + Number(keys.has('KeyD')) - Number(keys.has('KeyA'));
      const ahead = forward + Number(keys.has('KeyW') || keys.has('ArrowUp')) - Number(keys.has('KeyS') || keys.has('ArrowDown'));
      yaw += (Number(keys.has('ArrowLeft')) - Number(keys.has('ArrowRight'))) * dt * 1.8;
      const input = Math.hypot(side, ahead);
      const moving = input > 0.06;
      if (moving) {
        const norm = Math.max(1, input);
        const dx = (side * Math.cos(yaw) - ahead * Math.sin(yaw)) / norm;
        const dz = (-side * Math.sin(yaw) - ahead * Math.cos(yaw)) / norm;
        const speed = 2.1 * Math.min(1, input);
        const nx = x + dx * speed * dt;
        const nz = z + dz * speed * dt;
        if (canWalk(nx, z)) x = nx;
        if (canWalk(x, nz)) z = nz;
        facing = dampAngle(facing, Math.atan2(-dx, -dz), 14, dt);
      }
      if (character) character.update(dt, moving);
      applyCamera();
    },
  };
}
