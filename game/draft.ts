import type { Card, Pair, Placement, Stack } from "./cards";

export interface Draft {
  slots: Pair<Card | null>;
  selected: Card | null;
  target: Stack | null;
}
export function blankDraft(): Draft {
  return { slots: [null, null], selected: null, target: null };
}
export function stage(
  draft: Draft,
  card: Card,
  stack: Stack,
  tie: boolean,
): Draft {
  const slots: Pair<Card | null> = tie ? [null, null] : [...draft.slots];
  slots[stack] = card;
  return { slots, selected: null, target: null };
}
export function pickCard(draft: Draft, card: Card, tie: boolean): Draft {
  if (draft.target !== null) return stage(draft, card, draft.target, tie);
  if (draft.selected === card) return { ...draft, selected: null };
  // Two quick taps on different cards prepare a left-to-right play. The
  // player can still swap the cards or undo the move before committing.
  if (!tie && draft.selected !== null && draft.slots.every((s) => s === null))
    return { slots: [draft.selected, card], selected: null, target: null };
  return { ...draft, selected: card };
}
export function pickStack(draft: Draft, stack: Stack, tie: boolean): Draft {
  if (draft.selected !== null) return stage(draft, draft.selected, stack, tie);
  if (draft.slots[stack] !== null) {
    const slots: Pair<Card | null> = [...draft.slots];
    slots[stack] = null;
    return { slots, selected: null, target: null };
  }
  return { ...draft, target: draft.target === stack ? null : stack };
}
export function placements(draft: Draft): Placement[] {
  return ([0, 1] as const).flatMap((stack) => {
    const card = draft.slots[stack];
    return card === null ? [] : [{ stack, card }];
  });
}
