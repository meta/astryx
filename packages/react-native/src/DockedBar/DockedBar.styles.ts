// Copyright (c) Meta Platforms, Inc. and affiliates.

// DockedBar styles (gap wave 3, LIBRARY ADDITION). The floating look follows the platform:
// - iOS: an inset bar, `radius.container`, `shadow.med`, on the surface material (`useSurfaceMaterial`: opaque keeps
//   the `backgroundSurface` fill and hairline `border`; translucent or native glass drops both for a MaterialBackdrop),
//   like the controls layer it is. The positioner insets it from the screen sides.
// - Android: Material 3 has no floating accessory; a docked player is a full-width band on the surface fill right above
//   the navigation bar, separated by a hairline `border` on top, no radius and no shadow.
// Inside the system accessory (`regular`, `inline`) UIKit draws the glass capsule, so the bar paints nothing; `inline`
// drops the vertical padding to fit the compact row beside a minimized tab bar. Android's drawn tabs draw the accessory
// slot themselves (a row on Material 3's surface card), and the bar fills it (`fillSlot`).
import {Platform} from 'react-native';
import type {ViewStyle} from 'react-native';
import {createStyles} from '../styles/createStyles';

export const useDockedBarStyles = createStyles(a => {
  const c = a.tokens.color;
  const {space, radius, shadow, size} = a.tokens;
  return {
    floating: Platform.select<ViewStyle>({
      ios: {
        borderRadius: radius.container,
        boxShadow: shadow.med,
        paddingHorizontal: space.s3,
        paddingVertical: space.s2,
      },
      default: {
        borderTopWidth: size.borderWidth,
        borderTopColor: c.border,
        backgroundColor: c.backgroundSurface,
        paddingHorizontal: space.s4,
        paddingVertical: space.s2,
      },
    }),
    // iOS floating, opaque paint: the fill and hairline the material replaces.
    opaque: {
      backgroundColor: c.backgroundSurface,
      borderWidth: size.borderWidth,
      borderColor: c.border,
    } satisfies ViewStyle,
    regular: {
      paddingHorizontal: space.s3,
      paddingVertical: space.s1,
    } satisfies ViewStyle,
    inline: {
      paddingHorizontal: space.s3,
      paddingVertical: 0,
    } satisfies ViewStyle,
    // In the drawn tabs' accessory slot on Android (a row): the bar takes the slot's whole width, so content laid out
    // with `flex: 1` gets that room instead of the bar's content width.
    fillSlot: {flexGrow: 1, flexShrink: 1} satisfies ViewStyle,
  };
});
