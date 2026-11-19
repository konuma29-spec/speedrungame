import * as THREE from "three";
import { rng } from "./maze";

function finish(c: HTMLCanvasElement) {
  const t = new THREE.CanvasTexture(c);
  // Crisp up close, mipmapped far away so distant blocks don't shimmer when turning.
  t.magFilter = THREE.NearestFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const g = (v: number) => `rgb(${v},${v},${v})`;

// Grayscale stone faces with a full dark outline; tinted per block via instance colour.
export function makeBlockTextures(n: number) {
  return Array.from({ length: n }, (_, i) => {
    const c = document.createElement("canvas"); c.width = c.height = 32;
    const x = c.getContext("2d")!; const r = rng(i * 977 + 13);
    x.fillStyle = g(205 + Math.floor(r() * 20)); x.fillRect(0, 0, 32, 32);
    for (let k = 0; k < 6 + i; k++) {
      x.fillStyle = g(150 + Math.floor(r() * 100));
      x.fillRect(2 + Math.floor(r() * 24), 2 + Math.floor(r() * 26), 3 + Math.floor(r() * 8), 2 + Math.floor(r() * 3));
    }
    const img = x.getImageData(0, 0, 32, 32);
    for (let p = 0; p < img.data.length; p += 4) { const d = (r() - 0.5) * 12; img.data[p] += d; img.data[p + 1] += d; img.data[p + 2] += d; }
    x.putImageData(img, 0, 0);
    x.fillStyle = g(30); x.fillRect(0, 0, 32, 1); x.fillRect(0, 31, 32, 1); x.fillRect(0, 0, 1, 32); x.fillRect(31, 0, 1, 32);
    return finish(c);
  });
}

// The user's brick tile: dark mortar, one wide brick on top, two below, each bevelled (light top-left, dark bottom-right).
export function makeWallTexture() {
  const c = document.createElement("canvas"); c.width = c.height = 16;
  const x = c.getContext("2d")!;
  x.fillStyle = g(69); x.fillRect(0, 0, 16, 16);
  const brick = (bx: number, by: number, w: number, h: number) => {
    x.fillStyle = g(118); x.fillRect(bx, by, w, h);
    x.fillStyle = g(135); x.fillRect(bx + 1, by + 1, w - 2, h - 2);
    x.fillStyle = g(180); x.fillRect(bx, by, w, 1); x.fillRect(bx, by, 1, h);
  };
  brick(1, 1, 14, 5); brick(1, 7, 6, 8); brick(8, 7, 7, 8);
  return finish(c);
}

// Starry void for the End-style portal; scrolled each frame.
export function makeVoidTexture() {
  const c = document.createElement("canvas"); c.width = c.height = 64;
  const x = c.getContext("2d")!; const r = rng(99);
  x.fillStyle = "#05060a"; x.fillRect(0, 0, 64, 64);
  const cols = ["#1f6f5c", "#2fa88a", "#7ff0d0", "#3d4f8a", "#c8fff0"];
  for (let k = 0; k < 90; k++) { x.fillStyle = cols[Math.floor(r() * cols.length)]; x.fillRect(Math.floor(r() * 64), Math.floor(r() * 64), 1, 1); }
  const t = finish(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.NearestFilter; t.generateMipmaps = false;
  return t;
}

export function makeWoodTexture() {
  const c = document.createElement("canvas"); c.width = c.height = 16;
  const x = c.getContext("2d")!; const r = rng(7);
  x.fillStyle = "#a8702a"; x.fillRect(0, 0, 16, 16);
  for (let y = 0; y < 16; y += 4) { x.fillStyle = "#7a4e1c"; x.fillRect(0, y, 16, 1); }
  for (let k = 0; k < 14; k++) { x.fillStyle = r() < 0.5 ? "#c08436" : "#8d5b22"; x.fillRect(Math.floor(r() * 15), Math.floor(r() * 16), 2, 1); }
  x.fillStyle = "#3d260e"; x.fillRect(0, 0, 16, 1); x.fillRect(0, 15, 16, 1); x.fillRect(0, 0, 1, 16); x.fillRect(15, 0, 1, 16);
  return finish(c);
}

export function makeSignTexture(question: string, choices: { letter: string; value: number }[], n: number) {
  const c = document.createElement("canvas"); c.width = 256; c.height = 192;
  const x = c.getContext("2d")!;
  x.fillStyle = "#141516"; x.fillRect(0, 0, 256, 192);
  x.strokeStyle = "#3a3c3e"; x.lineWidth = 8; x.strokeRect(4, 4, 248, 184);
  x.fillStyle = "#6b6e70"; x.font = "16px monospace"; x.fillText(`#${n}`, 14, 26);
  x.fillStyle = "#e8e2d4"; x.font = "bold 34px monospace"; x.textAlign = "center"; x.fillText(question, 128, 58);
  x.textAlign = "left"; x.font = "bold 26px monospace";
  choices.forEach((ch, i) => {
    const bx = 14 + (i % 2) * 118, by = 78 + Math.floor(i / 2) * 52;
    x.fillStyle = "#24262a"; x.fillRect(bx, by, 110, 44);
    x.fillStyle = "#ffb347"; x.fillText(ch.letter, bx + 10, by + 31);
    x.fillStyle = "#e8e2d4"; x.fillText(String(ch.value), bx + 44, by + 31);
  });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
