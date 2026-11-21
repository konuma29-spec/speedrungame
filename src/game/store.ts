import { useSyncExternalStore } from "react";
import { generateLayout, SIGN_COUNT, CHEST_COUNT } from "./maze";
import { buildVoxels } from "./sim";
import { START_BLOCKS, EYES_REQUIRED, canExit, normalizeGuess, isCorrectGuess, penaltyAfterGuess, elapsedMs } from "./rules";

const d = new Date();
export const DAILY_SEED = d.getUTCFullYear() * 10000 + (d.getUTCMonth() + 1) * 100 + d.getUTCDate();
const layout = generateLayout(DAILY_SEED);
export const game = { layout, vox: buildVoxels(layout) };

export type Modal = null | { kind: "sign"; id: number } | { kind: "guess" } | { kind: "menu" };
export interface S {
  phase: "intro" | "playing" | "result" | "final";
  round: 1 | 2;
  estimates: number[]; times: number[];
  startAt: number; penaltyMs: number; wrongGuesses: number;
  eyes: number; blocks: number; selected: number;
  opened: boolean[]; letters: (string | null)[]; wordSolved: boolean;
  sockets: boolean[]; guesses: string[];
  modal: Modal; locked: boolean; toast: { text: string; at: number } | null; voxVersion: number;
}
let state: S = {
  phase: "intro", round: 1, estimates: [], times: [], startAt: 0, penaltyMs: 0, wrongGuesses: 0,
  eyes: 0, blocks: START_BLOCKS, selected: 0, opened: Array(CHEST_COUNT).fill(false), letters: Array(SIGN_COUNT).fill(null),
  wordSolved: false, modal: null, locked: false, toast: null, voxVersion: 0,
  sockets: Array(EYES_REQUIRED).fill(false), guesses: [],
};
const listeners = new Set<() => void>();
export const getState = () => state;
export function setState(p: Partial<S> | ((s: S) => Partial<S>)) {
  state = { ...state, ...(typeof p === "function" ? p(state) : p) };
  listeners.forEach((l) => l());
}
const subscribe = (l: () => void) => { listeners.add(l); return () => listeners.delete(l); };
export function useGame<T>(sel: (s: S) => T) { return useSyncExternalStore(subscribe, () => sel(state), () => sel(state)); }

export const toast = (text: string) => setState({ toast: { text, at: Date.now() } });
const unlock = () => { if (typeof document !== "undefined" && document.pointerLockElement) document.exitPointerLock(); };

export function startRound(estimateMs: number) {
  if (state.round === 1) {
    const previous = game.layout.word;
    let seed = Math.floor(Math.random() * 2 ** 31);
    let next = generateLayout(seed);
    while (next.word === previous) next = generateLayout(++seed);
    game.layout = next;
  }
  game.vox = buildVoxels(game.layout);
  setState((s) => ({
    phase: "playing", estimates: [...s.estimates, estimateMs], startAt: Date.now(), penaltyMs: 0, wrongGuesses: 0,
    eyes: 0, blocks: START_BLOCKS, selected: 0, opened: Array(CHEST_COUNT).fill(false), letters: Array(SIGN_COUNT).fill(null),
    wordSolved: false, modal: null, toast: null, voxVersion: s.voxVersion + 1,
    sockets: Array(EYES_REQUIRED).fill(false), guesses: [],
  }));
}
export function openChest(id: number) {
  if (state.opened[id]) return;
  const opened = [...state.opened]; opened[id] = true;
  setState({ opened, eyes: state.eyes + 1 });
  toast("+1 eye");
}
export function openModal(m: Modal) { setState({ modal: m }); unlock(); }
export function closeModal() {
  setState({ modal: null });
  if (typeof document !== "undefined" && matchMedia("(pointer: fine)").matches) {
    const canvas = document.querySelector("canvas");
    if (canvas && !document.pointerLockElement) {
      const request = canvas.requestPointerLock();
      request?.catch(() => {});
    }
  }
}
export function insertEye(id: number) {
  if (state.phase !== "playing" || state.selected !== 1 || state.eyes <= 0 || id < 0 || id >= EYES_REQUIRED || state.sockets[id]) return false;
  const sockets = [...state.sockets]; sockets[id] = true;
  setState({ sockets, eyes: state.eyes - 1 });
  toast(sockets.every(Boolean) ? "The portal is lit!" : "Eye inserted");
  return true;
}
export function answerSign(id: number, letter: string) {
  const sign = game.layout.signs[id];
  if (letter !== sign.answer) { toast("Not right. Try again."); return false; }
  const letters = [...state.letters]; letters[id] = letter;
  setState({ letters }); closeModal();
  toast(`Letter ${id + 1} of 6: ${letter}`);
  return true;
}
export function guessWord(g: string) {
  g = normalizeGuess(g);
  if (state.wordSolved || !/^[A-Z]{6}$/.test(g)) return false;
  const ok = isCorrectGuess(game.layout.word, g);
  setState((s) => ({ guesses: [...s.guesses, g], penaltyMs: penaltyAfterGuess(s.penaltyMs, ok), wrongGuesses: s.wrongGuesses + (ok ? 0 : 1), wordSolved: s.wordSolved || ok }));
  toast(ok ? "Correct! Follow the purple waypoint to the portal." : "Wrong word: +30 seconds");
  return ok;
}
export function finishRound() {
  if (!canExit(state.sockets.filter(Boolean).length, state.wordSolved)) return;
  unlock();
  const t = elapsedMs(state.startAt, Date.now(), state.penaltyMs);
  setState((s) => ({ times: [...s.times, t], phase: s.round === 1 ? "result" : "final", modal: null }));
}
export const nextRound = () => setState({ round: 2, phase: "intro" });
export const bumpVox = () => setState((s) => ({ voxVersion: s.voxVersion + 1 }));
