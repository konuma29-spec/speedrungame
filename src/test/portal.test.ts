import { beforeEach, describe, expect, it } from "vitest";
import { getState, setState, startRound, openChest, insertEye, finishRound, guessWord, game } from "@/game/store";

describe("manual portal progression", () => {
  beforeEach(() => {
    setState({ phase: "intro", round: 1, estimates: [], times: [] });
    startRound(300_000);
  });
  it("collects an eye in inventory without filling any socket", () => {
    openChest(0);
    expect(getState().eyes).toBe(1);
    expect(getState().sockets.filter(Boolean)).toHaveLength(0);
  });
  it("requires selecting the eye hotbar slot and consumes exactly one eye", () => {
    openChest(0);
    expect(insertEye(0)).toBe(false);
    setState({ selected: 1 });
    expect(insertEye(0)).toBe(true);
    expect(getState().eyes).toBe(0);
    expect(insertEye(0)).toBe(false);
  });
  it("cannot finish with eyes merely carried or with an unsolved word", () => {
    for (let i = 0; i < 12; i++) openChest(i);
    finishRound(); expect(getState().phase).toBe("playing");
    setState({ selected: 1 });
    for (let i = 0; i < 12; i++) insertEye(i);
    finishRound(); expect(getState().phase).toBe("playing");
    guessWord(game.layout.word);
    finishRound(); expect(getState().phase).toBe("result");
  });
  it("records guesses and applies 30 seconds to a wrong attempt", () => {
    guessWord("ZZZZZZ");
    expect(getState().guesses).toEqual(["ZZZZZZ"]);
    expect(getState().penaltyMs).toBe(30_000);
  });
  it("replays the same maze and word in round two", () => {
    const layout = game.layout;
    setState({ round: 2 }); startRound(240_000);
    expect(game.layout).toBe(layout);
    expect(getState().sockets.filter(Boolean)).toHaveLength(0);
  });
  it("uses a different word on a new game", () => {
    const word = game.layout.word;
    setState({ round: 1 }); startRound(300_000);
    expect(game.layout.word).not.toBe(word);
  });
});