// Shared layout for phase two: west snow hill, snow creek, railway tunnel + trestle,
// and the three enterable interiors. Longitude uses the same world axes as the island.

export const HILL = { x: -6.45, z: -0.75, rx: 2.35, rz: 2.65, height: 2.9 };
export const SUMMIT = { x: -6.45, z: -0.75 };
export const HUT = { x: -4.9, z: -2.35, yaw: -0.12, pad: 0.55, padFlat: 1.05, padBlend: 1.75 };
export const SLED_RUN = [
  [-6.45, -0.75], [-6.85, 0.25], [-6.65, 1.15], [-6.05, 2.0], [-5.65, 3.05],
];
export const CREEK = [
  [-7.55, -2.35], [-7.52, -3.0], [-7.48, -3.69], [-7.95, -4.12], [-8.35, -4.42],
];
export const CREEK_DEPTH = 0.6;
export const TUNNEL = { angle: 4.385, half: 0.1 };
export const TRESTLE = { angle: 3.6, half: 0.08 };
export const PHASE2_TRAILS = [
  { pts: [[-1.4, 3.1], [-2.3, 2.75], [-3.3, 2.45], [-3.6, 2.35]], closed: false },
  { pts: [[-3.6, 2.35], [-3.8, 1.4], [-3.82, 0.45], [-3.95, -0.55], [-4.3, -1.1], [-4.65, -1.2], [-5.03, -1.24]], closed: false },
  { pts: [[-5.03, -1.24], [-5.5, -1.02], [-5.9, -0.84], [-6.2, -0.72], [-6.45, -0.75]], closed: false },
  { pts: [[-5.65, 3.05], [-4.95, 2.95], [-4.15, 2.75], [-3.6, 2.35]], closed: false },
];
export const POST_OFFICE = { x: -1.9, z: -6.25, yaw: 0.12 };
export const COCOA_CABIN = { x: 2.15, z: 2.7, yaw: -0.28, scale: 0.88 };
export const FOX = { x: -0.35, z: -8.15 };

// Each door has a trigger point just outside its step. `exitYaw` faces east so the
// third-person camera stands in clear snow when leaving the room.
const EXIT_YAW = -Math.PI / 2;
export const DOORS = [
  {
    id: 'post', name: '雪林邮局', short: '邮局',
    x: -1.771, z: -5.178, radius: 1.0, exitYaw: EXIT_YAW,
  },
  {
    id: 'cocoa', name: '热可可木屋', short: '热可可木屋',
    x: 1.871, z: 3.671, radius: 1.0, exitYaw: EXIT_YAW,
  },
  {
    id: 'hut', name: '雪丘小屋', short: '雪丘小屋',
    x: -5.034, z: -1.238, radius: 0.95, exitYaw: EXIT_YAW,
  },
];

export function polylineDistance(x, z, points) {
  let best = Infinity;
  for (let i = 0; i < points.length - 1; i++) {
    const [ax, az] = points[i];
    const [bx, bz] = points[i + 1];
    const dx = bx - ax, dz = bz - az;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
    const d = Math.hypot(x - (ax + t * dx), z - (az + t * dz));
    if (d < best) best = d;
  }
  return best;
}
