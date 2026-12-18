// Copyright (c) Meta Platforms, Inc. and affiliates.

// BottomAccessory styles (LIBRARY ADDITION). iOS 26's tab accessory: expanded, a 48 pt glass
// capsule spanning the bar's width, `space.s2` above it; inline (beside the minimized bar), a 44 pt capsule taking the
// room between the bar's circles. Content sits `space.s3` in. Android: a 56 dp `backgroundSurface` card (Material 3,
// `radius.container`) above the navigation bar; the tab bar places it the theme's `s4` space from the screen edges
// (16 dp in most themes; 24 dp in Matcha and Y2K), as iOS's accessory line does.
// These heights are minimums: content laid out taller (large text sizes) grows the surface to its own height, as
// Material 3's text-resizing guidance asks of containers, so nothing is clipped. The bars around it measure it.
import type {ViewStyle} from 'react-native';
import {createStyles} from '../styles/createStyles';

export const ACCESSORY_EXPANDED_HEIGHT = 48;
export const ACCESSORY_INLINE_HEIGHT = 44;
export const M3_ACCESSORY_HEIGHT = 56;

export const useBottomAccessoryStyles = createStyles(a => {
  const c = a.tokens.color;
  const {space, radius} = a.tokens;
  return {
    root: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: space.s3,
      gap: space.s2,
    } satisfies ViewStyle,
    expanded: {
      alignSelf: 'stretch',
      minHeight: ACCESSORY_EXPANDED_HEIGHT,
    } satisfies ViewStyle,
    inline: {flex: 1, minHeight: ACCESSORY_INLINE_HEIGHT} satisfies ViewStyle,
    m3: {
      alignSelf: 'stretch',
      minHeight: M3_ACCESSORY_HEIGHT,
      borderRadius: radius.container,
      backgroundColor: c.backgroundSurface,
      borderWidth: a.tokens.size.borderWidth,
      borderColor: a.border(),
    } satisfies ViewStyle,
    press: {
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
    } satisfies ViewStyle,
    content: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      gap: space.s2,
    } satisfies ViewStyle,
  };
});
