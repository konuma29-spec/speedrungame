import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { game, getState, useGame, openChest, openModal, finishRound, bumpVox, toast, setState } from "./store";
import { input, hud } from "./input";
import { makeBlockTextures, makeWoodTexture, makeSignTexture } from "./textures";
import { stepBody, raycast, bodyOverlapsBlock, EYE, type Body } from "./sim";
import { WALL_H, SIZE } from "./maze";
import { canExit } from "./rules";

const VARIANTS = 7;
const TINT = { floor: new THREE.Color("#b09a76"), wall: new THREE.Color("#8e8576"), ceil: new THREE.Color("#5e5649"), placed: new THREE.Color("#cfc7b8") };

function Blocks() {
  const ver = useGame((s) => s.voxVersion);
  const mats = useMemo(() => makeBlockTextures(VARIANTS).map((map) => new THREE.MeshLambertMaterial({ map })), []);
  const geom = useMemo(() => new THREE.BoxGeometry(1, 1, 1), []);
  const refs = useRef<(THREE.InstancedMesh | null)[]>([]);
  useLayoutEffect(() => {
    const v = game.vox, counts = Array(VARIANTS).fill(0), m = new THREE.Matrix4(), c = new THREE.Color();
    for (let y = -1; y <= WALL_H; y++) for (let z = 0; z < SIZE; z++) for (let x = 0; x < SIZE; x++) {
      const t = v.get(x, y, z);
      if (!t || !v.exposed(x, y, z)) continue;
      const vi = (x + 2 * z + 4 * (y + 1)) % VARIANTS;
      const mesh = refs.current[vi]; if (!mesh) continue;
      const i = counts[vi]++;
      m.makeTranslation(x + 0.5, y + 0.5, z + 0.5); mesh.setMatrixAt(i, m);
      c.copy(t === 2 ? TINT.placed : y < 0 ? TINT.floor : y === WALL_H ? TINT.ceil : TINT.wall);
      c.multiplyScalar(0.85 + (((x * 73856093) ^ (z * 19349663) ^ (y * 83492791)) & 255) / 850);
      mesh.setColorAt(i, c);
    }
    refs.current.forEach((mesh, i) => {
      if (!mesh) return;
      mesh.count = counts[i]; mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    });
  }, [ver]);
  return <>{mats.map((mat, i) => <instancedMesh key={i} ref={(el) => { refs.current[i] = el; }} args={[geom, mat, 2200]} frustumCulled={false} />)}</>;
}

function Chest({ id }: { id: number }) {
  const def = game.layout.chests[id];
  const opened = useGame((s) => s.opened[id]);
  const wood = useMemo(() => makeWoodTexture(), []);
  const rot = Math.atan2(def.nx, def.nz);
  return (
    <group>
      <group position={[def.x, 0, def.z]} rotation-y={rot}>
        <mesh position={[0, 0.3, 0]}><boxGeometry args={[0.8, 0.6, 0.6]} /><meshLambertMaterial map={wood} /></mesh>
        <group position={[0, 0.6, -0.3]} rotation-x={opened ? -1.2 : 0}>
          <mesh position={[0, 0.1, 0.3]}><boxGeometry args={[0.82, 0.2, 0.62]} /><meshLambertMaterial map={wood} /></mesh>
          <mesh position={[0, 0.02, 0.62]}><boxGeometry args={[0.1, 0.16, 0.04]} /><meshLambertMaterial color="#c9c4b8" /></mesh>
        </group>
        {!opened && <mesh position={[0, 0.62, 0]}><boxGeometry args={[0.2, 0.06, 0.2]} /><meshBasicMaterial color="#4fd1a1" /></mesh>}
      </group>
      <group position={[def.torch.x, 1.55, def.torch.z]}>
        <mesh><boxGeometry args={[0.08, 0.4, 0.08]} /><meshLambertMaterial color="#6b4a22" /></mesh>
        <mesh position={[0, 0.25, 0]}><boxGeometry args={[0.1, 0.12, 0.1]} /><meshBasicMaterial color="#ffb347" /></mesh>
        <pointLight color="#ffa84a" intensity={2.2} distance={6} decay={1.6} position={[0, 0.3, 0]} />
      </group>
    </group>
  );
}

function Sign({ id }: { id: number }) {
  const s = game.layout.signs[id];
  const tex = useMemo(() => makeSignTexture(s.question, s.choices, id + 1), [s, id]);
  return (
    <mesh position={[s.x + s.nx * 0.01, 1.6, s.z + s.nz * 0.01]} rotation-y={Math.atan2(s.nx, s.nz)}>
      <planeGeometry args={[1.5, 1.12]} /><meshBasicMaterial map={tex} toneMapped={false} />
    </mesh>
  );
}

function Portal() {
  const p = game.layout.portal;
  const mat = useRef<THREE.MeshBasicMaterial>(null);
  const ready = useGame((s) => canExit(s.eyes));
  useFrame(({ clock }) => { if (mat.current) mat.current.color.setHSL(0.76, 0.8, (ready ? 0.5 : 0.22) + Math.sin(clock.elapsedTime * 3) * 0.06); });
  return (
    <group position={[p.x, 0, p.z]} rotation-y={p.yaw}>
      <mesh position={[0, 1.2, 0]}><planeGeometry args={[1.4, 2.2]} /><meshBasicMaterial ref={mat} side={THREE.DoubleSide} toneMapped={false} /></mesh>
      {[-0.85, 0.85].map((x) => <mesh key={x} position={[x, 1.2, 0]}><boxGeometry args={[0.3, 2.4, 0.3]} /><meshLambertMaterial color="#1c1a18" /></mesh>)}
      <mesh position={[0, 2.45, 0]}><boxGeometry args={[2, 0.3, 0.3]} /><meshLambertMaterial color="#1c1a18" /></mesh>
      <pointLight color="#b46cff" intensity={ready ? 4 : 1.5} distance={7} position={[0, 1.4, 0.6]} />
    </group>
  );
}

function Player() {
  const { camera, gl, scene } = useThree();
  useEffect(() => { scene.add(camera); return () => { scene.remove(camera); }; }, [scene, camera]);
  const body = useRef<Body>({ x: 0, y: 0, z: 0, vy: 0, grounded: false });
  const look = useRef({ yaw: 0, pitch: 0 });
  const hover = useRef<string>("");
  const lastWarn = useRef(0);
  const round = useGame((s) => s.voxVersion === 0 ? 0 : s.estimates.length);

  useEffect(() => {
    const st = game.layout.start;
    body.current = { x: st.x, y: 0, z: st.z, vy: 0, grounded: true };
    look.current = { yaw: st.yaw, pitch: 0 };
  }, [round]);

  useEffect(() => {
    camera.rotation.order = "YXZ";
    const el = gl.domElement;
    const click = () => { const s = getState(); if (s.phase === "playing" && !s.modal && !document.pointerLockElement && matchMedia("(pointer: fine)").matches) el.requestPointerLock(); };
    const move = (e: MouseEvent) => { if (document.pointerLockElement === el) { input.lookDX += e.movementX; input.lookDY += e.movementY; } };
    const down = (e: MouseEvent) => { if (document.pointerLockElement !== el) return; input.actions.push(e.button === 2 ? "place" : "use"); };
    const lock = () => setState({ locked: document.pointerLockElement === el });
    const ctx = (e: Event) => e.preventDefault();
    el.addEventListener("click", click); el.addEventListener("contextmenu", ctx);
    document.addEventListener("mousemove", move); document.addEventListener("mousedown", down); document.addEventListener("pointerlockchange", lock);
    return () => { el.removeEventListener("click", click); el.removeEventListener("contextmenu", ctx); document.removeEventListener("mousemove", move); document.removeEventListener("mousedown", down); document.removeEventListener("pointerlockchange", lock); };
  }, [camera, gl]);

  useEffect(() => { if (import.meta.env.DEV) (window as unknown as { __game: unknown }).__game = { body, look, game, getState, setState }; }, []);
  const fwd = useMemo(() => new THREE.Vector3(), []);
  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const s = getState();
    const active = s.phase === "playing" && !s.modal;
    const L = look.current, P = body.current, k = input.keys;
    if (active) {
      L.yaw -= input.lookDX * 0.0025; L.pitch = Math.max(-1.5, Math.min(1.5, L.pitch - input.lookDY * 0.0025));
      let f = (k.has("KeyW") ? 1 : 0) - (k.has("KeyS") ? 1 : 0) + input.moveY;
      let r = (k.has("KeyD") ? 1 : 0) - (k.has("KeyA") ? 1 : 0) + input.moveX;
      const len = Math.hypot(f, r); if (len > 1) { f /= len; r /= len; }
      const sy = Math.sin(L.yaw), cy = Math.cos(L.yaw);
      stepBody(game.vox, P, -sy * f + cy * r, -cy * f - sy * r, k.has("Space") || input.jump, dt);
    } else input.actions.length = 0;
    input.lookDX = input.lookDY = 0;
    camera.position.set(P.x, P.y + EYE, P.z);
    camera.rotation.set(L.pitch, L.yaw, 0);
    camera.getWorldDirection(fwd);

    // hover target
    let best = "", bestD = 2.8;
    const check = (key: string, x: number, y: number, z: number) => {
      const dx = x - camera.position.x, dy = y - camera.position.y, dz = z - camera.position.z, d = Math.hypot(dx, dy, dz);
      if (d < bestD && (dx * fwd.x + dy * fwd.y + dz * fwd.z) / d > 0.82) { best = key; bestD = d; }
    };
    if (active) {
      game.layout.chests.forEach((c) => !s.opened[c.id] && check(`c${c.id}`, c.x, 0.4, c.z));
      game.layout.signs.forEach((g) => check(`s${g.id}`, g.x, 1.6, g.z));
    }
    if (best !== hover.current) {
      hover.current = best;
      if (hud.prompt) hud.prompt.textContent = best.startsWith("c") ? "Click / E · open chest" : best.startsWith("s") ? "Click / E · solve sign" : "";
    }
    if (active && k.has("KeyE")) { k.delete("KeyE"); input.actions.push("use"); }

    for (const a of input.actions.splice(0)) {
      if (a === "use" && hover.current) {
        const id = Number(hover.current.slice(1));
        if (hover.current[0] === "c") openChest(id); else openModal({ kind: "sign", id });
        continue;
      }
      const hit = raycast(game.vox, [camera.position.x, camera.position.y, camera.position.z], [fwd.x, fwd.y, fwd.z], 5);
      if (!hit) continue;
      if (a === "use" && hit.type === 2) { game.vox.set(...hit.hit, 0); setState((st) => ({ blocks: st.blocks + 1 })); bumpVox(); }
      if (a === "place" && hit.prev) {
        const st = getState();
        if (st.selected !== 0 || st.blocks <= 0) { toast(st.blocks <= 0 ? "No blocks left. Break one to get it back." : "Select slot 1 to place stone"); continue; }
        if (hit.prev[1] < 0 || hit.prev[1] >= WALL_H || bodyOverlapsBlock(P, hit.prev)) continue;
        game.vox.set(...hit.prev, 2); setState({ blocks: st.blocks - 1 }); bumpVox();
      }
    }

    // portal & waypoint
    const pt = game.layout.portal;
    const pd = Math.hypot(pt.x - P.x, pt.z - P.z);
    if (active && pd < 1.1) {
      if (canExit(s.eyes)) finishRound();
      else if (Date.now() - lastWarn.current > 3000) { lastWarn.current = Date.now(); toast(`The portal needs 12 eyes. You have ${s.eyes}.`); }
    }
    if (s.wordSolved && hud.arrow && hud.dist) {
      let rel = Math.atan2(-(pt.x - P.x), -(pt.z - P.z)) - L.yaw;
      rel = Math.atan2(Math.sin(rel), Math.cos(rel));
      hud.arrow.style.transform = `rotate(${-rel}rad)`;
      hud.dist.textContent = `${Math.round(pd)} blocks`;
    }
  });
  return <pointLight color="#ffcf9a" intensity={3} distance={12} decay={1.2} position={[0, 0, 0]} ref={(l) => { if (l) { l.removeFromParent(); camera.add(l); } }} />;
}

function Ready() {
  const done = useRef(false);
  useFrame(() => { if (!done.current) { done.current = true; document.getElementById("game-root")?.setAttribute("data-scene-ready", "true"); } });
  return null;
}

export function GameCanvas() {
  useEffect(() => {
    const kd = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === "INPUT") return;
      input.keys.add(e.code);
      const s = getState();
      if (s.phase !== "playing") return;
      if (/^Digit[1-9]$/.test(e.code)) setState({ selected: Number(e.code.slice(5)) - 1 });
      if (e.code === "KeyG" && !s.modal) { e.preventDefault(); openModal({ kind: "guess" }); }
      if (e.code === "Space") e.preventDefault();
    };
    const ku = (e: KeyboardEvent) => input.keys.delete(e.code);
    const wheel = (e: WheelEvent) => { if (getState().phase === "playing") setState((s) => ({ selected: (s.selected + (e.deltaY > 0 ? 1 : 8)) % 9 })); };
    const blur = () => input.keys.clear();
    addEventListener("keydown", kd); addEventListener("keyup", ku); addEventListener("wheel", wheel); addEventListener("blur", blur);
    return () => { removeEventListener("keydown", kd); removeEventListener("keyup", ku); removeEventListener("wheel", wheel); removeEventListener("blur", blur); };
  }, []);
  return (
    <Canvas camera={{ fov: 75, near: 0.05, far: 60 }} gl={{ antialias: false }} dpr={[1, 1.5]} className="absolute inset-0">
      <color attach="background" args={["#100e0c"]} />
      <fog attach="fog" args={["#100e0c", 8, 30]} />
      <ambientLight intensity={1.3} color="#ffe3c2" />
      <Blocks />
      {game.layout.chests.map((c) => <Chest key={c.id} id={c.id} />)}
      {game.layout.signs.map((s) => <Sign key={s.id} id={s.id} />)}
      <Portal />
      <Player />
      <Ready />
    </Canvas>
  );
}
