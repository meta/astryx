// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Shrink-to-fit text props (LIBRARY ADDITION, Text `hasShrinkToFit`). The source rules keep React Native's shrink prop
 * out of components (text should grow with the reader's size and wrap); this platform helper is the one place that
 * sets it, for the opt-in case of a heading or figure that must stay whole on one line, never below `minimumScale` and
 * never below the 1× type size. Only Text/Text.tsx may import it (check-source-rules).
 */
import type {TextProps} from 'react-native';

/**
 * `textScale` is the reader's text size (useAstryx().textScale): the words never shrink below the 1× type size, so a
 * large-text reader keeps at least the default size (minimumFontScale is a share of the scaled size).
 */
export function shrinkToFitProps(
  maxLines: number,
  minimumScale: number,
  textScale = 1,
): Pick<
  TextProps,
  'numberOfLines' | 'adjustsFontSizeToFit' | 'minimumFontScale'
> {
  const floor = textScale > 1 ? 1 / textScale : 0;
  return {
    numberOfLines: maxLines > 0 ? maxLines : 1,
    adjustsFontSizeToFit: true,
    minimumFontScale: Math.min(1, Math.max(0.1, minimumScale, floor)),
  };
}
