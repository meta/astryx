// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/Button/internal/labelLayout.ts
 * @input Where a Button sits (a compact place says so through CompactLabelContext) and the window's text size
 * @output CompactLabelContext; `cappedLabelStyle`, the label's type grown with the text size only up to a cap
 * @position Read by ButtonFrame. A Button's label wraps onto more lines and the button grows taller when its width is
 *   limited, at every text size, as UIKit's configured buttons and SwiftUI's bordered buttons do (measured on the iOS
 *   26/27 simulator: a 220 pt-wide button with a long title wraps to two lines at the default size and to six at the
 *   largest accessibility size, never truncating). A compact place keeps one line, truncated, as iOS keeps bar button
 *   items on one line: a Toolbar, a DockedBar, a connected group (ButtonGroup, InputGroup), SearchField's Cancel.
 *   `maxTextScale` caps how far the label's type grows there (SearchField's Cancel, so the field keeps its width).
 *   A wrapping label never breaks inside a word: when the platform breaks it inside one (a word wider than the button's
 *   line, at a large text size in a narrow place), its type steps down (`wordFitTextScale`) until the word fits, never
 *   below the default size, as UIKit's adjustsFontSizeToFitWidth and SwiftUI's minimumScaleFactor shrink a word that
 *   cannot wrap (AX5: "Direction / s" in a 232 pt-wide button).
 */
import React from 'react';
import type {TextStyle} from 'react-native';

export interface CompactLabel {
  /** The largest text-size multiplier the label's type follows (the window's fontScale beyond it is not applied). */
  readonly maxTextScale?: number;
}

/** Set by a compact place around its Buttons: their labels stay on one line. */
export const CompactLabelContext = React.createContext<CompactLabel | null>(
  null,
);

/** One line, truncated, for every Button inside: a bar or another compact place. */
export const COMPACT_LABEL: CompactLabel = {};

/**
 * The label's type at the text size `fontScale` with growth capped at `maxTextScale`: React Native multiplies the type
 * by the window's fontScale, so dividing by it and multiplying by the cap draws the type at most `maxTextScale` times
 * its base size (font scaling stays on). Null when the text size is within the cap.
 */
export function cappedLabelStyle(
  style: TextStyle,
  fontScale: number,
  maxTextScale: number | undefined,
): TextStyle | null {
  if (
    maxTextScale === undefined ||
    !(fontScale > maxTextScale) ||
    typeof style.fontSize !== 'number'
  ) {
    return null;
  }
  const factor = maxTextScale / fontScale;
  return {
    fontSize: style.fontSize * factor,
    ...(typeof style.lineHeight === 'number'
      ? {lineHeight: style.lineHeight * factor}
      : null),
  };
}

/** The share of the text size a label keeps at each step down when the platform broke it inside a word. */
export const WORD_FIT_STEP = 0.9;

/**
 * The next text-size cap for a wrapping label the platform broke inside a word, from the cap it is drawn at now (the
 * window's fontScale before any step): WORD_FIT_STEP of it, never below the default size (1). Null: no step left.
 */
export function wordFitTextScale(current: number): number | null {
  if (!(current > 1)) {
    return null;
  }
  return Math.max(1, current * WORD_FIT_STEP);
}
