import { rng, SIZE, WALL_H } from "@/game/maze";
import { Voxels, stepBody, type Body } from "@/game/sim";

export const LEVEL_IDS = ["0", "1", "2", "3", "4.2", "37", "94", "!"] as const;
export type LevelId = typeof LEVEL_IDS[number];
export const PHASE_SECONDS = 60;
export const LEVELS = [
  { id: "0", name: "The Lobby", task: "Find 3 keys and 3 ladder rungs. Cross the broken floor, repair the ladder, then climb to the unstable wall.", item: "Key", required: 3, theme: "office", entity: "Bacteria-inspired" },
  { id: "1", name: "Habitable Zone", task: "Restore power with 3 fuses, then open the service door.", item: "Fuse", required: 3, theme: "garage", entity: "Captain Clark-inspired" },
  { id: "2", name: "Pipe Dreams", task: "Close 3 steam valves, then reach the maintenance door.", item: "Valve", required: 3, theme: "pipes", entity: "Bacteria-inspired" },
  { id: "3", name: "Electrical Station", task: "Reset 4 breakers and find the emergency exit.", item: "Breaker", required: 4, theme: "electrical", entity: "Bacteria-inspired" },
  { id: "4.2", name: "Abandoned Offices", task: "Collect 3 access cards and unlock the stairwell.", item: "Access card", required: 3, theme: "offices", entity: "Captain Clark-inspired" },
  { id: "37", name: "Sublimity", task: "Drain 3 pools using the controls, then leave through the tiled arch.", item: "Pool control", required: 3, theme: "pools", entity: "Bacteria-inspired" },
  { id: "94", name: "Motion", task: "Find 3 house emblems before entering the distant house.", item: "Emblem", required: 3, theme: "hills", entity: "Captain Clark-inspired" },
  { id: "!", name: "Run for Your Life", task: "Keep running. Reach the exit before the entity catches you.", item: "", required: 0, theme: "run", entity: "Bacteria-inspired" },
] as const;
export interface Prop { id: string; kind: "objective" | "rung" | "ladder" | "exit"; x: number; y: number; z: number }
export interface Session {
  index: number; seed: number; elapsed: number; collected: string[]; repaired: boolean; parkour: boolean; climbed: boolean;
  dead: boolean; complete: boolean; body: Body; monster: { x: number; z: number; yaw: number }; props: Prop[]; vox: BackroomsVoxels;
}
export class BackroomsVoxels extends Voxels {
  outdoor = false;
  override get(x: number, y: number, z: number) {
    if (x < 0 || z < 0 || x >= SIZE || z >= SIZE) return 1;
    if (this.outdoor && y >= WALL_H) return 0;
    if (y < -1) return 0;
    return super.get(x, y, z);
  }
}
export function createSession(index = 0, seed = 1): Session {
  const v = new BackroomsVoxels(), r = rng(seed + index * 977), level = LEVELS[index];
  v.outdoor = level.theme === "hills";
  for (let z = 0; z < SIZE; z++) for (let x = 0; x < SIZE; x++) {
    v.set(x, -1, z, 1);
    if (!v.outdoor) v.set(x, WALL_H, z, 1);
    if (x === 0 || x === SIZE - 1 || z === 0 || z === SIZE - 1) for (let y = 0; y < WALL_H; y++) v.set(x, y, z, 1);
  }
  // Broad, connected liminal chambers; gaps alternate, never wrapping.
  if (level.theme !== "run" && level.theme !== "hills") {
    for (const z of [10, 21, 30]) {
      const gap = z === 21 ? 26 : 5;
      for (let x = 1; x < SIZE - 1; x++) if (x < gap || x > gap + 6)
        for (let y = 0; y < WALL_H; y++) v.set(x, y, z, 1);
    }
    for (const [x, z] of [[17, 5], [21, 15], [13, 26], [23, 34]])
      for (let y = 0; y < WALL_H; y++) { v.set(x, y, z, 1); v.set(x + 1, y, z, 1); }
  }
  const props: Prop[] = [];
  const locations = [[9, 5], [27, 17], [10, 27], [28, 33]];
  for (let i = 0; i < level.required; i++) {
    const [x, z] = locations[i];
    props.push({ id: `item-${i}`, kind: "objective", x: x + r() * 0.6, y: 0.8, z });
  }
  if (index === 0) {
    // A real gap with recoverable falls and a sprint-jump platform route.
    for (let z = 12; z <= 19; z++) for (let x = 5; x <= 13; x++) v.set(x, -1, z, 0);
    for (const [x, z] of [[6, 12], [8, 14], [10, 16], [12, 18]]) {
      v.set(x, -1, z, 1); v.set(x, 0, z, 1); v.set(x + 1, -1, z, 1); v.set(x + 1, 0, z, 1);
    }
    props[1] = { id: "item-1", kind: "objective", x: 10.5, y: 1.7, z: 16.5 };
    props.push({ id: "rung-0", kind: "rung", x: 8, y: 0.6, z: 7 }, { id: "rung-1", kind: "rung", x: 29, y: 0.6, z: 17 }, { id: "rung-2", kind: "rung", x: 12, y: 0.6, z: 27 });
    props.push({ id: "ladder", kind: "ladder", x: 34.5, y: 0, z: 35.5 });
  }
  if (level.theme === "run") {
    // A straight escape corridor with alternating obstacles and passable sides.
    for (let z = 1; z < SIZE - 1; z++) for (const x of [13, 23]) for (let y = 0; y < WALL_H; y++) v.set(x, y, z, 1);
    for (const [x, z] of [[15, 10], [19, 17], [15, 24], [19, 31]]) for (let dx = 0; dx < 3; dx++) v.set(x + dx, 0, z, 1);
  }
  props.push({ id: "exit", kind: "exit", x: index === 7 ? 18 : 34.5, y: index === 0 ? 3.1 : 0, z: 36.5 });
  return { index, seed, elapsed: 0, collected: [], repaired: false, parkour: false, climbed: false, dead: false, complete: false,
    body: { x: index === 7 ? 18 : 7, y: 0, z: index === 7 ? 5 : 4, vy: 0, grounded: true }, monster: { x: index === 7 ? 18 : 29, z: index === 7 ? 1.5 : 28, yaw: 0 }, props, vox: v };
}
export function phaseAt(seconds: number) { return Math.min(5, Math.floor(Math.max(0, seconds) / PHASE_SECONDS)); }
export function objectiveCount(s: Session) { return s.collected.filter((id) => id.startsWith("item-")).length; }
export function rungCount(s: Session) { return s.collected.filter((id) => id.startsWith("rung-")).length; }
export function canLeave(s: Session) {
  return objectiveCount(s) >= LEVELS[s.index].required && (s.index !== 0 || (s.repaired && s.parkour && s.climbed));
}
export function nearby(s: Session) {
  return s.props.filter((p) => !s.collected.includes(p.id)).find((p) => Math.hypot(p.x - s.body.x, p.z - s.body.z) < 2 && Math.abs(p.y - s.body.y) < 2);
}
export function interact(s: Session): string {
  const p = nearby(s);
  if (!p) return "";
  if (p.kind === "objective" || p.kind === "rung") {
    if (s.index === 0 && p.id === "item-1" && s.body.y <= .7) return "Jump onto the parkour platforms to reach this key";
    s.collected.push(p.id);
    if (s.index === 0 && p.id === "item-1" && s.body.y > 0.7) s.parkour = true;
    return p.kind === "rung" ? "Ladder rung found" : `${LEVELS[s.index].item} ${objectiveCount(s)}/${LEVELS[s.index].required}`;
  }
  if (p.kind === "ladder") {
    if (!s.repaired) {
      if (rungCount(s) < 3 || objectiveCount(s) < 3 || !s.parkour) return "Find all keys and rungs, and cross the parkour first";
      s.repaired = true; return "Ladder repaired. Use it again to climb";
    }
    s.body.y = 3.05; s.body.vy = 0; s.body.x = 34.5; s.body.z = 36; s.climbed = true;
    return "Walk into the unstable wall";
  }
  if (!canLeave(s)) return LEVELS[s.index].task;
  s.complete = true;
  return s.index === 0 ? "Reality slips. Entering Level 1…" : "Level escaped";
}
function routeDirection(v: Voxels, sx: number, sz: number, tx: number, tz: number) {
  const start = Math.floor(sz) * SIZE + Math.floor(sx), end = Math.floor(tz) * SIZE + Math.floor(tx);
  const prev = new Int32Array(SIZE * SIZE).fill(-1), queue = [start]; prev[start] = start;
  for (let n = 0; n < queue.length; n++) {
    const at = queue[n]; if (at === end) break;
    const x = at % SIZE, z = Math.floor(at / SIZE);
    for (const [dx, dz] of [[1,0],[-1,0],[0,1],[0,-1]]) {
      const nx = x + dx, nz = z + dz, next = nz * SIZE + nx;
      if (nx < 1 || nz < 1 || nx >= SIZE-1 || nz >= SIZE-1 || prev[next] >= 0 || v.get(nx,0,nz)) continue;
      prev[next] = at; queue.push(next);
    }
  }
  if (prev[end] < 0 || end === start) return [0,0];
  let node = end; while (prev[node] !== start) node = prev[node];
  return [node % SIZE + .5 - sx, Math.floor(node / SIZE) + .5 - sz];
}
export interface Controls { forward: number; strafe: number; yaw: number; sprint: boolean; jump: boolean; crouch: boolean }
export function movement(c: Controls) {
  return { x: -Math.sin(c.yaw) * c.forward + Math.cos(c.yaw) * c.strafe, z: -Math.cos(c.yaw) * c.forward - Math.sin(c.yaw) * c.strafe };
}
export function stepSession(s: Session, c: Controls, dt: number) {
  if (s.dead || s.complete) return;
  const h = Math.min(dt, 0.05); s.elapsed += h;
  const m = movement(c);
  // Keep the climb landing stable until the player no-clips through the wall.
  if (!s.climbed) stepBody(s.vox, s.body, m.x * (c.crouch ? .45 : 1), m.z * (c.crouch ? .45 : 1), c.jump, h, c.sprint);
  else { s.body.x += m.x * h * 2; s.body.z = Math.min(36.8, s.body.z + m.z * h * 2); }
  if (s.body.y < -3) { s.body.x = 7; s.body.z = 11; s.body.y = 0; s.body.vy = 0; }
  if (s.index === 0 && s.climbed && s.body.z >= 36.65 && canLeave(s)) s.complete = true;
  if (s.index === 7 && s.body.z >= 35.5) s.complete = true;
  const phase = phaseAt(s.elapsed);
  if (phase === 0 && s.index !== 7) return;
  const [dx, dz] = routeDirection(s.vox, s.monster.x, s.monster.z, s.body.x, s.body.z);
  const length = Math.hypot(dx, dz), speed = s.index === 7 ? 3.3 : phase >= 3 ? 3.3 : 1.6;
  if (length > .02) { s.monster.x += dx / length * speed * h; s.monster.z += dz / length * speed * h; s.monster.yaw = Math.atan2(dx, dz); }
  if (Math.hypot(s.monster.x - s.body.x, s.monster.z - s.body.z) < .8 && s.body.y < 2) s.dead = true;
}