// Copyright (c) Meta Platforms, Inc. and affiliates.

// PowerSearchToken styles (rn-library.md section 4; proposal B §2.2). The pill is B08's Token (fill, radius, heights,
// words, remove button). PowerSearchToken adds the words inside it: the field and operator in the Token's text style and
// colour (read from SurroundingText), the value in the bold weight core uses (`font.weight.bold`). At large text sizes
// the words wrap instead of ending in an ellipsis (upstream gap G57); the pill's height is a floor, so it grows.
import {createStyles} from '../styles/createStyles';

export const usePowerSearchTokenStyles = createStyles(a => ({
  words: {flexShrink: 1},
  value: {
    ...a.fonts.resolve(a.tokens.font.family.body, a.tokens.font.weight.bold),
  },
}));
