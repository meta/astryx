// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Bars reported to the overlay root (item 4: no drawn layer above a native bar).
 *
 * The app's LayerProvider usually sits above the navigator, so its layer host is a later sibling of the stack and tab
 * hosts: on iOS anything it draws is above the system navigation bar and tab bar. In-page layers (toasts, popovers,
 * anchored menus, tooltips, a non-modal drawn sheet or drawer) must therefore stay inside the bars, which the provider
 * cannot see from where it is: each screen's chrome reaches only that screen's subtree (navigation/core/insets).
 *
 * A focused screen reports its bars here: `chrome` (everything beyond the window's safe area the screen's content must
 * clear: native bars and drawn chrome) and `native` (the part of it that is a native bar the host draws). The nearest
 * LayerProvider provides the registry, merges the reports into its layer frame (`clear`, `chrome`, `nativeBars`) and
 * the in-page surfaces place against it. iOS only: on Android nothing reports and layers behave as
 * before (InsetsProvider `chrome` alone).
 */
import React from 'react';
import type {Insets4} from './insets';

export interface BarsReport {
  /** Chrome over each edge beyond the safe area (native bars and drawn chrome), in dp. */
  readonly chrome: Insets4;
  /** The part of `chrome` drawn by a native bar (a system navigation bar, a system tab bar), in dp. */
  readonly native: Insets4;
  /**
   * The part of the bottom chrome that rides the software keyboard (a keyboard accessory's composer), in dp: while a
   * docked keyboard shows it sits on the keyboard, not at the window's bottom, so a layer clearing the keyboard clears
   * it too (`aboveKeyboard`). Absent or 0: no keyboard-riding chrome.
   */
  readonly keyboardChrome?: number;
}

export interface BarsRegistry {
  /** Registers (or replaces) the report under `id`; the returned function removes it. */
  report(id: object, bars: BarsReport): () => void;
}

export const BarsRegistryContext = React.createContext<BarsRegistry | null>(
  null,
);
BarsRegistryContext.displayName = 'AstryxBarsRegistryContext';

export function useBarsRegistry(): BarsRegistry | null {
  return React.useContext(BarsRegistryContext);
}

const EDGES = ['top', 'right', 'bottom', 'left'] as const;

/** Per edge, the largest of the inputs (a nested focused screen already includes its parent's bars). */
export function maxInsets(
  list: ReadonlyArray<Insets4>,
  seed: Insets4,
): Insets4 {
  const out = {
    top: seed.top,
    right: seed.right,
    bottom: seed.bottom,
    left: seed.left,
  };
  for (const insets of list) {
    for (const edge of EDGES) {
      out[edge] = Math.max(out[edge], insets[edge]);
    }
  }
  return out;
}

export function sameInsets(a: Insets4, b: Insets4): boolean {
  return (
    a.top === b.top &&
    a.right === b.right &&
    a.bottom === b.bottom &&
    a.left === b.left
  );
}

export function isZeroInsets(insets: Insets4): boolean {
  return (
    insets.top === 0 &&
    insets.right === 0 &&
    insets.bottom === 0 &&
    insets.left === 0
  );
}
