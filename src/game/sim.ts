import { SIZE, TILES, B, WALL_H, wrap, type ChestDef, type Layout } from "./maze";
// Voxel world, y from -1 (floor) to WALL_H (ceiling). 1 = map block, 2 = placed block.
const YL = WALL_H + 2;
export class Voxels {
  data = new Uint8Array(SIZE * SIZE * YL);
  revision = 0;
  // x/z wrap: the maze repeats forever in every direction
  idx(x: number, y: number, z: number) { return ((y + 1) * SIZE + wrap(z)) * SIZE + wrap(x); }
  inside(_x: number, y: number, _z: number) { return y >= -1 && y <= WALL_H; }
  get(x: number, y: number, z: number) { return this.inside(x, y, z) ? this.data[this.idx(x, y, z)] : 1; }
  set(x: number, y: number, z: number, v: number) {
    if (!this.inside(x, y, z)) return;
    const i = this.idx(x, y, z);
    if (this.data[i] !== v) { this.data[i] = v; this.revision++; }
  }
  empty(x: number, y: number, z: number) { return this.inside(x, y, z) && this.data[this.idx(x, y, z)] === 0; }
  exposed(x: number, y: number, z: number) {
    return this.empty(x + 1, y, z) || this.empty(x - 1, y, z) || this.empty(x, y + 1, z) || this.empty(x, y - 1, z) || this.empty(x, y, z + 1) || this.empty(x, y, z - 1);
  }
}

export function buildVoxels(layout: Layout) {
  const v = new Voxels();
  for (let z = 0; z < SIZE; z++) for (let x = 0; x < SIZE; x++) {
    v.set(x, -1, z, 1); v.set(x, WALL_H, z, 1);
    if (layout.tiles[Math.floor(z / B) * TILES + Math.floor(x / B)]) for (let y = 0; y < WALL_H; y++) v.set(x, y, z, 1);
  }
  return v;
}

export const PLAYER_R = 0.3, PLAYER_H = 1.7, EYE = 1.55;
export const CHEST_H = 0.8;
export const SPEED = 4.2, PATH_BOOST = 1.6, SPRINT = 1.4, SPRINT_JUMP = 1.3, GRAVITY = 25, JUMP_V = 9;

function overlapsChest(x: number, y: number, z: number, ch: ChestDef) {
  const hx = ch.nx ? 0.3 : 0.4, hz = ch.nz ? 0.3 : 0.4;
  return x + PLAYER_R > ch.x - hx && x - PLAYER_R < ch.x + hx && z + PLAYER_R > ch.z - hz && z - PLAYER_R < ch.z + hz && y + PLAYER_H > 0 && y < CHEST_H;
}

export function collides(v: Voxels, x: number, y: number, z: number, chests?: readonly ChestDef[]) {
  for (let bx = Math.floor(x - PLAYER_R); bx <= Math.floor(x + PLAYER_R - 1e-4); bx++)
    for (let by = Math.floor(y); by <= Math.floor(y + PLAYER_H - 1e-4); by++)
      for (let bz = Math.floor(z - PLAYER_R); bz <= Math.floor(z + PLAYER_R - 1e-4); bz++)
        if (v.get(bx, by, bz)) return true;
  if (chests?.some((ch) => overlapsChest(x, y, z, ch))) return true;
  return false;
}

export interface Body { x: number; y: number; z: number; vy: number; grounded: boolean; boost?: number; airSpeed?: number; vx?: number; vz?: number }

export function onPath(v: Voxels, p: Body) {
  return p.grounded && v.get(Math.floor(p.x), Math.floor(p.y - 0.05), Math.floor(p.z)) === 2;
}

export function moveSpeed(v: Voxels, p: Body, sprint: boolean) {
  if (!p.grounded && p.airSpeed !== undefined) return p.airSpeed;
  const air = p.grounded ? 1 : p.boost ?? 1;
  return SPEED * (onPath(v, p) ? PATH_BOOST : 1) * (sprint ? SPRINT : 1) * air;
}

export function stepBody(v: Voxels, p: Body, mx: number, mz: number, jump: boolean, dt: number, sprint = false, chests?: readonly ChestDef[]) {
  if (p.grounded) p.boost = 1;
  const takeoffSpeed = moveSpeed(v, p, sprint);
  if (jump && p.grounded) {
    p.vy = JUMP_V; p.airSpeed = takeoffSpeed * (sprint && (mx || mz) ? SPRINT_JUMP : 1);
    p.grounded = false; p.boost = sprint && (mx || mz) ? SPRINT_JUMP : 1;
    p.vx = mx * p.airSpeed; p.vz = mz * p.airSpeed;
  }
  const sp = moveSpeed(v, p, sprint) * dt;
  const tryAxis = (nx: number, nz: number) => {
    if (!collides(v, nx, p.y, nz, chests)) { p.x = nx; p.z = nz; return; }
  };
  if (p.grounded || mx || mz) { p.vx = mx * sp / dt; p.vz = mz * sp / dt; }
  tryAxis(p.x + (p.vx ?? 0) * dt, p.z);
  tryAxis(p.x, p.z + (p.vz ?? 0) * dt);
  p.vy -= GRAVITY * dt;
  const ny = p.y + p.vy * dt;
  if (collides(v, p.x, ny, p.z, chests)) {
    if (p.vy < 0) {
      p.y = collides(v, p.x, ny, p.z) ? Math.floor(ny) + 1 : CHEST_H;
      p.grounded = true; delete p.airSpeed;
      if (collides(v, p.x, p.y, p.z, chests)) p.y = Math.ceil(ny);
    }
    p.vy = 0;
  } else { p.y = ny; if (p.grounded) p.boost = p.boost ?? 1; p.grounded = false; }
}

export function raycast(v: Voxels, o: [number, number, number], d: [number, number, number], max = 5) {
  let prev: [number, number, number] | null = null;
  let last = "";
  for (let t = 0; t < max; t += 0.02) {
    const c: [number, number, number] = [Math.floor(o[0] + d[0] * t), Math.floor(o[1] + d[1] * t), Math.floor(o[2] + d[2] * t)];
    const k = c.join();
    if (k === last) continue;
    last = k;
    if (v.get(...c)) return { hit: c, prev, type: v.get(...c) };
    prev = c;
  }
  return null;
}

export function bodyOverlapsBlock(p: Body, c: [number, number, number]) {
  return p.x + PLAYER_R > c[0] && p.x - PLAYER_R < c[0] + 1 && p.z + PLAYER_R > c[2] && p.z - PLAYER_R < c[2] + 1 && p.y + PLAYER_H > c[1] && p.y < c[1] + 1;
}

export function canPlaceBlock(v: Voxels, p: Body, c: [number, number, number], layout: Layout) {
  if (c[1] < 0 || c[1] >= WALL_H || !v.empty(...c) || bodyOverlapsBlock(p, c)) return false;
  return !layout.chests.some((ch) => {
    const x = c[0], z = c[2];
    return c[1] === 0 && x + 1 > ch.x - 0.42 && x < ch.x + 0.42 && z + 1 > ch.z - 0.42 && z < ch.z + 0.42;
  });
}
export function underfootBlock(p: Body): [number, number, number] {
  return [Math.floor(p.x), Math.floor(p.y) - 1, Math.floor(p.z)];
}
