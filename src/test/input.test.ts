import { expect, it } from "vitest";
import { heldActions } from "@/game/input";
import { DEFAULT_BINDS } from "@/game/keybinds";

it("repeats place and use while held, then stops on release", () => {
  const keys = new Set(["Mouse2", "KeyE"]), touch = { place: false, use: false };
  expect(heldActions(keys, DEFAULT_BINDS, touch)).toEqual(["place", "use"]);
  expect(heldActions(keys, DEFAULT_BINDS, touch)).toEqual(["place", "use"]);
  keys.clear(); expect(heldActions(keys, DEFAULT_BINDS, touch)).toEqual([]);
});
it("repeats held touch buttons using the same action path", () => {
  expect(heldActions(new Set(), DEFAULT_BINDS, { place: true, use: true })).toEqual(["place", "use"]);
});