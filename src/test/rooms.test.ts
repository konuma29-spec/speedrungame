import { describe, expect, it } from "vitest";
import { EndlessRooms } from "@/game/rooms";
import { SIZE, TILES } from "@/game/maze";
import { game, startRound, openChest, getState, answerSign } from "@/game/store";
import { freshStats, struggles } from "@/game/stats";

describe("unique endless rooms", () => {
  it("generates different layouts rather than wrapping the original", () => {
    const v = new EndlessRooms(42, () => {});
    const a = v.room(0, 0), b = v.room(1, 0), c = v.room(-1, 1);
    expect([...a.layout.tiles]).not.toEqual([...b.layout.tiles]);
    expect([...b.layout.tiles]).not.toEqual([...c.layout.tiles]);
    expect(v.room(1, 0)).toBe(b);
  });
  it("joins neighboring rooms through matching walkable doors", () => {
    const v = new EndlessRooms(42, () => {});
    expect(v.get(SIZE - 1, 0, 18)).toBe(0);
    expect(v.get(SIZE, 0, 18)).toBe(0);
    expect(v.room(1, 0).layout.tiles[9 * TILES]).toBe(0);
  });
  it("does not copy placed blocks into other rooms", () => {
    const v = new EndlessRooms(42, () => {});
    v.set(3, 0, 3, 2);
    expect(v.get(3, 0, 3)).toBe(2);
    expect(v.get(SIZE + 3, 0, 3)).toBe(0);
  });
  it("new rooms contain independently collectible eyes and fresh math clues", () => {
    startRound(300_000);
    const room = game.vox.room(1, 0), chest = room.layout.chests[0], sign = room.layout.signs[0];
    expect(chest.id).toBeGreaterThanOrEqual(14);
    openChest(chest.id); expect(getState().eyes).toBe(1);
    expect(sign.question).not.toBe(game.layout.signs[0].question);
    answerSign(sign.id, sign.answer);
    expect(getState().letters[sign.id % 6]).toBe(game.layout.word[sign.id % 6]);
  });
  it("ranks the measured time sinks, including wrong-word penalties", () => {
    const stats = freshStats(); stats.duration.math = 60_000; stats.duration.exploring = 10_000; stats.wordErrors = 3;
    expect(struggles(stats).map((p) => p.name)).toEqual(["Guessing the word", "Math problems"]);
  });
});