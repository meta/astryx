// Copyright (c) Meta Platforms, Inc. and affiliates.

// SearchBar styles (LIBRARY ADDITION). iOS: a 44 pt glass capsule (the chrome glass), the 20 pt
// search glyph `space.s3` in, then the body-type text or the secondary placeholder; collapsed, a 44 pt glass circle with
// the glyph. Android: Material 3's search bar: a 56 dp filled capsule (no glass; `backgroundMuted`, or `backgroundSurface` where muted is the page's colour, SearchField's `auto` fill), the 24 dp glyph `space.s4`
// in; collapsed, a 48 dp icon button. iOS keeps the capsule at 44 pt and its words at the default size at every text size,
// as the system's search field does (Settings' search at the largest accessibility size, build 57 visual review run); on
// Android the capsule grows by as much as its words' line grew (exactly 56 at the default size), as Material's does. The
// glyph and the collapsed circle keep their size (the circle shows the large content viewer).
import type {TextStyle, ViewStyle} from 'react-native';
import {createStyles} from '../styles/createStyles';
import {
  baseLineHeight,
  scaledLineHeight,
  singleLineInputText,
  textStyle,
} from '../theme/typography';
import type {Astryx} from '../theme/useAstryx';

export const SEARCH_BAR_HEIGHT = 44;
export const M3_SEARCH_BAR_HEIGHT = 56;
export const SEARCH_GLYPH = 20;
export const M3_SEARCH_GLYPH = 24;
/** Material 3's minimum touch target for the bar's icon buttons (the trailing ×). */
export const M3_TOUCH_TARGET = 48;

/**
 * The capsule's height. iOS: 44 pt at every text size (its words stay at the default size, as UISearchTextField's).
 * Android: 56 dp plus however much its words' line grew with the text size (`scaledLineHeight − baseLineHeight` of body),
 * so it is exactly 56 at the default size in every theme and the words never clip at accessibility sizes. A hair over a
 * whole dp is that dp.
 */
export function searchBarHeight(a: Astryx, ios: boolean): number {
  if (ios) return SEARCH_BAR_HEIGHT;
  const grown = scaledLineHeight(a, 'body') - baseLineHeight(a, 'body');
  return M3_SEARCH_BAR_HEIGHT + Math.max(0, Math.ceil(grown - 0.01));
}

export const useSearchBarStyles = createStyles(a => {
  const c = a.tokens.color;
  const {space} = a.tokens;
  return {
    root: {alignSelf: 'stretch', justifyContent: 'center'} satisfies ViewStyle,
    capsule: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: space.s2,
      paddingHorizontal: space.s3,
    } satisfies ViewStyle,
    m3Capsule: {
      backgroundColor: c.backgroundMuted,
      paddingHorizontal: space.s4,
    } satisfies ViewStyle,
    circle: {
      position: 'absolute',
      top: 0,
      alignItems: 'center',
      justifyContent: 'center',
    } satisfies ViewStyle,
    fill: {
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
    } satisfies ViewStyle,
    // iOS: no line height on the one-line input (theme/typography singleLineInputText): it would set the typed line low.
    input: {
      ...singleLineInputText(textStyle(a, 'body')),
      color: c.textPrimary,
      flex: 1,
      paddingVertical: 0,
    } satisfies TextStyle,
    placeholder: {
      ...textStyle(a, 'body'),
      color: c.textSecondary,
      flexShrink: 1,
    } satisfies TextStyle,
    placeholderColor: {color: c.textSecondary} satisfies TextStyle,
    // iOS: the field's Cancel, a text button outside the capsule at its trailing end (UISearchBar's).
    cancelRow: {
      flexDirection: 'row',
      alignItems: 'center',
      alignSelf: 'stretch',
    } satisfies ViewStyle,
    cancelButton: {
      justifyContent: 'center',
      paddingStart: space.s3,
    } satisfies ViewStyle,
    cancelLabel: {...textStyle(a, 'body'), color: c.accent} satisfies TextStyle,
  };
});
