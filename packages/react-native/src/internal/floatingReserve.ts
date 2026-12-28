// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/internal/floatingReserve.ts
 * @input content inside an anchored floating surface (Popover/internal/anchored) that can grow while it is open
 * @output `FloatingReserveContext`: the surface's setter for the extra height its content may still take;
 *   `SwitchesWhileOpenContext`: true around a Popover whose content keeps its state across a remount (a date field)
 * @position A drawn calendar shows four to six week rows. Paging to a taller month must not outgrow the side the
 *   surface was placed on, so the calendar reports the height of the rows it does not show yet, and the surface fits
 *   (chooses its side, or the sheet) for its natural height plus that reserve.
 */
import React from 'react';

/** Set by a floating surface; content calls it with the extra height it may still take (0 when none). */
export const FloatingReserveContext = React.createContext<
  ((extra: number) => void) | null
>(null);
FloatingReserveContext.displayName = 'AstryxFloatingReserveContext';

/**
 * True around a Popover whose content keeps its state across a remount (DateInput, DateTimeInput, DateRangeInput: the
 * shown month and the value live in the field). On a compact window such a popover moves to the bottom sheet whenever
 * no side holds it, also while it is open; any other popover chooses the sheet only as it opens. The Popover resets it
 * for its own trigger and content.
 */
export const SwitchesWhileOpenContext = React.createContext(false);
SwitchesWhileOpenContext.displayName = 'AstryxSwitchesWhileOpenContext';
