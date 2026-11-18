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
    expect(l.chests).toHaveLength(12);
    expect(l.signs.map((s) => s.answer).join("")).toBe(l.word);
    expect(isCorrectGuess(l.word, l.word.toLowerCase())).toBe(true);
  });
});
