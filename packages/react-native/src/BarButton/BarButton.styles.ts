// Copyright (c) Meta Platforms, Inc. and affiliates.

// BarButton styles (LIBRARY ADDITION). The look follows the platform:
// - iOS 26: a bar button item: the whole 44 pt target takes the touch; the drawing is a 44 pt (`regular`) or 36 pt
//   (`compact`) glass circle centred in it, or a capsule of that height with the words (`label`, label type, medium,
//   `space.s3` sides) when there is no icon. The glyph is 20 pt at every text size (the large content viewer reads it).
//   Prominent: the glass tinted with the accent and the glyph in `onAccent`. Selected: `backgroundBlue` with the accent
//   glyph. Grouped (BarButtonGroup's shared capsule): no glass of its own, 44 pt wide.
// - Android: Material 3's top app bar icon button: a 48 dp target, a 40 dp state layer, a 24 dp glyph, no glass;
//   prominent is a filled accent circle; words are a text button.
import type {TextStyle, ViewStyle} from 'react-native';
import {createStyles} from '../styles/createStyles';
import {fontWeights} from '../Text/Text.styles';
import {textStyle} from '../theme/typography';

/** iOS: the bar button's target (and the regular drawing). */
export const BAR_TARGET = 44;
/** iOS: the compact drawing, centred in the target. */
export const BAR_COMPACT = 36;
/** iOS: the glyph's side at every text size. */
export const BAR_GLYPH = 20;
/** Android: Material 3's icon button target, state layer and glyph. */
export const M3_TARGET = 48;
export const M3_STATE_LAYER = 40;
export const M3_GLYPH = 24;

export const useBarButtonStyles = createStyles(a => {
  const c = a.tokens.color;
  const {space} = a.tokens;
  const weights = fontWeights(a).body;
  return {
    regular: {
      width: BAR_TARGET,
      height: BAR_TARGET,
      borderRadius: BAR_TARGET / 2,
    } satisfies ViewStyle,
    compact: {
      width: BAR_COMPACT,
      height: BAR_COMPACT,
      borderRadius: BAR_COMPACT / 2,
    } satisfies ViewStyle,
    /** A words button: a capsule as tall as the drawing, as wide as its words. */
    capsule: {
      flexDirection: 'row',
      paddingHorizontal: space.s3,
    } satisfies ViewStyle,
    drawing: {
      alignItems: 'center',
      justifyContent: 'center',
      overflow: 'hidden',
    } satisfies ViewStyle,
    m3StateLayer: {
      width: M3_STATE_LAYER,
      height: M3_STATE_LAYER,
      borderRadius: M3_STATE_LAYER / 2,
      alignItems: 'center',
      justifyContent: 'center',
    } satisfies ViewStyle,
    m3Words: {
      height: M3_STATE_LAYER,
      paddingHorizontal: space.s3,
      borderRadius: M3_STATE_LAYER / 2,
      alignItems: 'center',
      justifyContent: 'center',
    } satisfies ViewStyle,
    selected: {backgroundColor: c.backgroundBlue} satisfies ViewStyle,
    prominentFill: {backgroundColor: c.accent} satisfies ViewStyle,
    layer: {
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
    } satisfies ViewStyle,
    words: {
      ...textStyle(a, 'label'),
      ...weights.medium,
      color: c.textPrimary,
    } satisfies TextStyle,
    /** Show Borders (iOS Button Shapes): the words underlined, as the system underlines a bar button's title. */
    underlinedWords: {textDecorationLine: 'underline'} satisfies TextStyle,
    prominentWords: {color: c.onAccent} satisfies TextStyle,
    accentWords: {color: c.accent} satisfies TextStyle,
  };
});
