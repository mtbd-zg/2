// Terrain-following first-person movement. Coordinates are in the island's XZ plane.
export const spawn = { x: 4.1, z: 4.45, yaw: 0.69 };

export function createWalk({ camera, canvas, terrain, coast, obstacles, onExit }) {
  const pad = document.querySelector('#joystick');
  const knob = pad.firstElementChild;
  const keys = new Set();
  const movementKeys = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowLeft', 'ArrowDown', 'ArrowRight']);
  let active = false, moveId = null, lookId = null, lastX = 0, lastY = 0;
  let x, z, yaw, pitch, strafe = 0, forward = 0;

  function applyCamera() {
    camera.position.set(x, terrain(x, z) + 0.81, z);
    camera.rotation.set(pitch, yaw, 0, 'YXZ');
  }
  function reset() {
    ({ x, z, yaw } = spawn);
    pitch = -0.07;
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
    if (!active || moveId !== null) return;
    pad.setPointerCapture(moveId = event.pointerId);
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
    if (!active || lookId !== null || event.button !== 0) return;
    canvas.setPointerCapture(lookId = event.pointerId);
    lastX = event.clientX;
    lastY = event.clientY;
  });
  canvas.addEventListener('pointermove', event => {
    if (event.pointerId !== lookId) return;
    yaw -= (event.clientX - lastX) * 0.006;
    pitch = Math.max(-1.35, Math.min(1.35, pitch - (event.clientY - lastY) * 0.006));
    lastX = event.clientX;
    lastY = event.clientY;
  });
  function endLook(event) { if (event.pointerId === lookId) lookId = null; }
  for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(event, endLook);
  window.addEventListener('keydown', event => {
    if (!active || event.altKey || event.metaKey || event.ctrlKey) return;
    if (event.code === 'Escape') { event.preventDefault(); onExit(); }
    if (!movementKeys.has(event.code)) return;
    event.preventDefault();
    keys.add(event.code);
  });
  window.addEventListener('keyup', event => keys.delete(event.code));
  window.addEventListener('blur', clearInput);
  document.addEventListener('visibilitychange', clearInput);

  function canWalk(nx, nz) {
    if (Math.hypot(nx, nz) > coast(Math.atan2(nz, nx)) - 0.33) return false;
    return !obstacles.some(o => Math.hypot(nx - o.x, nz - o.z) < o.radius + 0.11);
  }
  return {
    start() { active = true; reset(); },
    stop() { active = false; clearInput(); },
    reset,
    update(dt) {
      const side = strafe + Number(keys.has('KeyD')) - Number(keys.has('KeyA'));
      const ahead = forward + Number(keys.has('KeyW') || keys.has('ArrowUp')) - Number(keys.has('KeyS') || keys.has('ArrowDown'));
      yaw += (Number(keys.has('ArrowLeft')) - Number(keys.has('ArrowRight'))) * dt * 1.8;
      const step = 2.1 * dt / Math.max(1, Math.hypot(side, ahead));
      const nx = x + (side * Math.cos(yaw) - ahead * Math.sin(yaw)) * step;
      const nz = z + (-side * Math.sin(yaw) - ahead * Math.cos(yaw)) * step;
      if (canWalk(nx, z)) x = nx;
      if (canWalk(x, nz)) z = nz;
      applyCamera();
    }
  };
}
