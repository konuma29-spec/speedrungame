import { describe, expect, it } from "vitest";
import { penaltyAfterGuess, isCorrectGuess, canExit } from "@/game/rules";
import { generateLayout } from "@/game/maze";

describe("game rules", () => {
  it("adds 30 seconds for a wrong word guess", () => {
    expect(penaltyAfterGuess(0, false)).toBe(30_000);
    expect(penaltyAfterGuess(30_000, true)).toBe(30_000);
  });
  it("needs 12 eyes to exit", () => {
    expect(canExit(11)).toBe(false);
    expect(canExit(12)).toBe(true);
  });
  it("correct sign answers spell the 6-letter word", () => {
    const l = generateLayout(42);
    expect(l.word).toHaveLength(6);
    expect(l.signs).toHaveLength(6);
    expect(l.chests).toHaveLength(20);
    expect(l.signs.map((s) => s.answer).join("")).toBe(l.word);
    expect(isCorrectGuess(l.word, l.word.toLowerCase())).toBe(true);
  });
});

import { buildVoxels, moveSpeed, SPEED, SPRINT, SPRINT_JUMP, PATH_BOOST } from "@/game/sim";
describe("movement speed", () => {
  const v = buildVoxels(generateLayout(1));
  it("sprinting is 1.4x walking", () => {
    const p = { x: 3, y: 0, z: 3, vy: 0, grounded: true };
    expect(moveSpeed(v, p, true)).toBeCloseTo(SPEED * 1.4);
    expect(SPRINT).toBe(1.4);
  });
  it("sprint-jumping on placed stone stacks every boost", () => {
    v.set(3, 0, 3, 2);
    const p = { x: 3.5, y: 1, z: 3.5, vy: 0, grounded: true };
    expect(moveSpeed(v, p, true)).toBeCloseTo(SPEED * PATH_BOOST * SPRINT);
    const air = { x: 3.5, y: 2, z: 3.5, vy: 1, grounded: false, boost: SPRINT_JUMP };
    expect(moveSpeed(v, air, true)).toBeCloseTo(SPEED * SPRINT * SPRINT_JUMP);
  });
});

describe("never-ending maze", () => {
  it("repeats in every direction", () => {
    const v = buildVoxels(generateLayout(5));
    expect(v.get(-1, 1, 7)).toBe(v.get(37, 1, 7));
    expect(v.get(40, 2, 3)).toBe(v.get(2, 2, 3));
  });
  it("has open edges leading to the next copy", () => {
    const l = generateLayout(5);
    let edge = 0;
    for (let i = 0; i < 19; i++) if (!l.tiles[i * 19]) edge++;
    expect(edge).toBeGreaterThan(0);
  });
});
