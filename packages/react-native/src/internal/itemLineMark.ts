// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/internal/itemLineMark.ts
 * @input An Item's slot (start or end), its `align`, and the row's measured layout (row height, text top)
 * @output ItemLineMarkContext / useItemLineMark: a status mark (StatusDot, Badge) in an Item's slot learns that it is
 *   in a slot (`inSlot`) and the vertical shift (`lift`, dp) that centres it on the label's first line
 * @position Library addition ahead of core. Item provides it around its start and end slots. Under `align="center"`
 *   (the default) a slot is centred on the whole text block, so a mark in a wrapped row would float beside the
 *   description; the mark moves itself by `textTop + firstLine / 2 − rowHeight / 2` (a transform: the slot's layout and
 *   any chevron beside the mark stay centred). Under `first-line` the slot is already on the first line and under
 *   `start` its top is the text's top, so the lift is 0. The shift assumes the mark is centred in its slot (alone, or
 *   in a centred row such as `HStack vAlign="center"`), as an end slot's status-and-chevron row is.
 */
import React from 'react';

export interface ItemLineMarkValue {
  /** dp to move a mark centred in its slot so it is centred on the label's first line (0 when it already is). */
  readonly lift: number;
  /** A mark mounts: the Item starts measuring its row. Returns the unregister. */
  readonly register: () => () => void;
}

export const ItemLineMarkContext =
  React.createContext<ItemLineMarkValue | null>(null);
ItemLineMarkContext.displayName = 'AstryxItemLineMarkContext';

/** For a status mark: whether it sits in an Item slot and the lift that puts it on the label's first line. */
export function useItemLineMark(): {inSlot: boolean; lift: number} {
  const slot = React.useContext(ItemLineMarkContext);
  const register = slot?.register;
  React.useLayoutEffect(() => register?.(), [register]);
  return {inSlot: slot !== null, lift: slot?.lift ?? 0};
}
