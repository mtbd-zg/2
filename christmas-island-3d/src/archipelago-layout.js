// Shared geometry, traversal and route data. No rendering dependencies.
export const HARBOR = { id: 'harbor', name: '海港彩灯镇', x: 19.3, z: -3.35, rx: 5.8, rz: 4.85, phase: 0.8 };
export const SPRING = { id: 'spring', name: '极光温泉岛', x: -12.5, z: 13.9, rx: 5.7, rz: 4.65, phase: 2.2 };
export const ISLETS = [HARBOR, SPRING];
export const BRIDGE = { start: 8.1, end: 15.1, z: HARBOR.z, halfWidth: 0.9 };
export const DOCKS = [
  { x: -2.65, z: 10.65, yaw: 0, name: '圣诞主岛', minX: -3.65, maxX: -1.65, minZ: 9.55, maxZ: 11.75, boatX: -2.65, boatZ: 12.85 },
  { x: -7.0, z: 13.9, yaw: Math.PI / 2, name: SPRING.name, minX: -7.95, maxX: -5.6, minZ: 12.85, maxZ: 14.95, boatX: -4.47, boatZ: 13.9 },
];
export const POOLS = [
  { x: -13.2, z: 13.25, rx: 1.65, rz: 1.11 },
  { x: -15.62, z: 14.2, rx: 0.95, rz: 0.65 },
];
export const SPRING_LOOKOUT = { x: -13.6, z: 16.65, radius: 1.1, yaw: 0.14 };
const sq = n => n * n;
const clamp = n => Math.max(0, Math.min(1, n));
export const smooth = n => { const u = clamp(n); return u * u * (3 - 2 * u); };
export const mix = (a, b, t) => a + (b - a) * t;
export const poolRadius = (p, x, z) => Math.sqrt(sq((x - p.x) / p.rx) + sq((z - p.z) / p.rz));
export function rim(island, angle) {
  return 1 + 0.055 * Math.sin(3 * angle + island.phase) + 0.032 * Math.cos(5 * angle - island.phase);
}
export function islandRadius(island, x, z) {
  const u = (x - island.x) / island.rx, v = (z - island.z) / island.rz;
  return Math.hypot(u, v) / rim(island, Math.atan2(v, u));
}
export function isletHeight(island, x, z) {
  const r = islandRadius(island, x, z);
  let y = -0.46 + 0.94 * (1 - smooth((r - 0.48) / 0.52));
  if (island === SPRING) {
    y += 0.77 * Math.exp(-(sq(x + 13.7) * 0.24 + sq(z - 16.55) * 0.68)) * (1 - smooth((r - 0.66) / 0.34));
    for (const p of POOLS) {
      const d = poolRadius(p, x, z);
      if (d < 1.16) y = mix(0.04, y, smooth((d - 0.91) / 0.25));
    }
  } else {
    y += 0.08 * Math.sin((x - island.x) * 1.8) * (1 - smooth((r - 0.5) / 0.5));
  }
  return y;
}
export function ferryRoute(u, out) {
  // Both berths are at the ends of their piers. Bow turns gently around the headland.
  const a = DOCKS[0], b = DOCKS[1];
  const v = 1 - u;
  out.x = v ** 3 * a.boatX + 3 * v * v * u * -2.68 + 3 * v * u * u * -3.0 + u ** 3 * b.boatX;
  out.z = v ** 3 * a.boatZ + 3 * v * v * u * 15.75 + 3 * v * u * u * 14.1 + u ** 3 * b.boatZ;
  return out;
}
export function createArchipelagoLayout(mainHeight, mainRim) {
  const onMain = (x, z, margin = 0) => {
    if (x * x + z * z > 12 * 12) return false;
    return Math.hypot(x, z) <= mainRim(Math.atan2(z, x)) - margin;
  };
  const withinDock = (d, x, z, pad = 0) => x >= d.minX + pad && x <= d.maxX - pad && z >= d.minZ + pad && z <= d.maxZ - pad;
  const bridgeGround = (x, z, pad = 0) => Math.abs(z - BRIDGE.z) <= BRIDGE.halfWidth - pad && x >= BRIDGE.start && x <= BRIDGE.end;
  const bridgeY = 0.17;
  function bridgeHeight(x, z) {
    const { start, end } = BRIDGE;
    if (x < start + 1.25) return mix(mainHeight(x, z) + 0.015, bridgeY, smooth((x - start) / 1.25));
    if (x > end - 1.15) return mix(isletHeight(HARBOR, x, z) + 0.015, bridgeY, smooth((end - x) / 1.15));
    return bridgeY;
  }
  function dockHeight(d, x, z) {
    if (d === DOCKS[0]) return mix(mainHeight(x, z) + 0.015, -0.4, smooth((z - d.minZ) / 1.45));
    return mix(isletHeight(SPRING, x, z) + 0.015, -0.4, smooth((x - d.minX) / 0.92));
  }
  function terrain(x, z) {
    if (bridgeGround(x, z)) return bridgeHeight(x, z);
    for (const d of DOCKS) if (withinDock(d, x, z)) return dockHeight(d, x, z);
    if (onMain(x, z)) return mainHeight(x, z);
    for (const island of ISLETS) if (islandRadius(island, x, z) <= 1) return isletHeight(island, x, z);
    return -1.13;
  }
  function canWalk(x, z) {
    if (bridgeGround(x, z, 0.17) || DOCKS.some(d => withinDock(d, x, z, 0.17))) return true;
    if (onMain(x, z, 0.38)) return true;
    if (islandRadius(HARBOR, x, z) < 0.94) return true;
    return islandRadius(SPRING, x, z) < 0.94 && !POOLS.some(p => poolRadius(p, x, z) < 1.08);
  }
  function region(x, z) {
    if (withinDock(DOCKS[0], x, z)) return 'main-dock';
    if (withinDock(DOCKS[1], x, z)) return 'spring-dock';
    if (bridgeGround(x, z) && x > 9.05 && x < 14.4) return 'bridge';
    if (islandRadius(HARBOR, x, z) <= 1) return 'harbor';
    if (islandRadius(SPRING, x, z) <= 1) return 'spring';
    return 'main';
  }
  function nearDock(x, z) {
    for (let i = 0; i < DOCKS.length; i++) {
      const d = DOCKS[i];
      if (withinDock(d, x, z) && sq(x - d.x) + sq(z - d.z) <= 1.35 ** 2) return i;
    }
    return -1;
  }
  return { terrain, canWalk, region, nearDock, bridgeHeight, dockHeight,
    isDeck: (x, z) => bridgeGround(x, z) || DOCKS.some(d => withinDock(d, x, z)) };
}
