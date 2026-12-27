// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/FloatingHeader/internal/v2.ts
 * @input A floating AppHeader written with the content props (`startContent`, `endContent`, `search`,
 *   `searchEndContent`)
 * @output The context that switches FloatingHeader to that header's motion: the top row's buttons (endContent) stay in
 *   their slots at every offset; the search field keeps its capsule, rising with its row and fading over the first 30 %
 *   of the collapse; the Search button materializes at 30 % and travels from the controls row to its collapsed slot;
 *   at 98 % the trailing glyphs merge into one capsule (timed). Without it (FloatingHeader used directly, or a header
 *   with the data props) the top row moves into the collapsed row.
 * @position AppHeader's floating variant → FloatingHeader (internal)
 */
import React from 'react';

/** A words button in the top row (a Button in `endContent`): its own glass capsule, its width plus 4 in the collapsed row. */
export interface FloatingWordsAction {
  readonly key: string;
  readonly label: string;
  readonly accessibilityLabel?: string;
  readonly onClick: () => void;
  readonly isDisabled?: boolean;
  readonly prominent?: boolean;
  readonly id?: string;
}

export interface FloatingMotionV2 {
  /** Called at the collapse crossings (past half the collapse), never on mount. */
  readonly onCollapsedChange?: (collapsed: boolean) => void;
  /** The top row's words buttons. */
  readonly words: readonly FloatingWordsAction[];
  /** The top row's order (icon buttons by their action key, words buttons by `words:<key>`), leading to trailing. */
  readonly endOrder: readonly string[];
}

export const FloatingMotionV2Context =
  React.createContext<FloatingMotionV2 | null>(null);
FloatingMotionV2Context.displayName = 'AstryxFloatingMotionV2Context';

/** The share of the collapse at which the field has faded and the Search button materializes. */
export const SEARCH_IN = 0.3;
/** The share of the collapse at which the trailing glyphs merge into one capsule. */
export const MERGE_AT = 0.98;

/** A words button's key in the collapsed row. */
export function wordsKey(key: string): string {
  return `words:${key}`;
}
