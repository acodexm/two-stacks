import assert from "node:assert/strict";
import { test } from "node:test";
import {
  blankDraft,
  pickCard,
  pickStack,
  placements,
  stage,
} from "../game/draft";

test("pick hand first or stack first, including the zero-valued ace of spades", () => {
  const handFirst = pickStack(pickCard(blankDraft(), 0, false), 1, false);
  const stackFirst = pickCard(pickStack(blankDraft(), 1, false), 0, false);
  assert.deepEqual(handFirst, stackFirst);
  assert.deepEqual(placements(handFirst), [{ stack: 1, card: 0 }]);
  assert.deepEqual(pickStack(stackFirst, 1, false), blankDraft());
});

test("quick pair, replace one card, undo another and complete the play", () => {
  const both = pickCard(pickCard(blankDraft(), 4, false), 9, false);
  assert.deepEqual(both.slots, [4, 9]);
  const replace = stage(both, 30, 1, false);
  assert.deepEqual(replace.slots, [4, 30]);
  const partial = pickStack(replace, 0, false);
  assert.deepEqual(stage(partial, 8, 0, false).slots, [8, 30]);
  assert.deepEqual(placements(partial), [{ stack: 1, card: 30 }]);
});

test("tie-break choices cannot accidentally stage two cards", () => {
  const one = pickCard(pickCard(blankDraft(), 4, true), 0, true);
  assert.equal(one.selected, 0);
  assert.deepEqual(one.slots, [null, null]);
  const played = pickStack(one, 1, true);
  assert.deepEqual(played.slots, [null, 0]);
  assert.deepEqual(stage(played, 4, 0, true).slots, [4, null]);
});
