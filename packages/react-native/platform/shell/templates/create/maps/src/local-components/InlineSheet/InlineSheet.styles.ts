// Copyright (c) Meta Platforms, Inc. and affiliates.

// InlineSheet styles (gap wave 3, LIBRARY ADDITION). The panel reads BottomSheet's look (drawn sheet): the `backgroundSurface` fill, `radius.page` top corners, UIKit's 36 × 5 pt grabber (`space.s9` ×
// `space.s1`, `a.border()`) and the medium shadow (an in-screen sheet sits over content, not over a scrim). iOS 26's
// floating lowest stop: at the peek the panel's backdrop is inset `space.s2` from the container's sides and bottom with
// rounded bottom corners too (a second backdrop that fades in over the last stretch to the peek, opacity on the native
// driver; over an opaque fill only, glass keeps the attached look); Android stays attached to the edge (a Material 3
// standard bottom sheet). Full stop budgets are BottomSheet's (SHEET_HEIGHT_FRACTION: capped 0.62, tall 0.92 of the container).
import type {ViewStyle} from 'react-native';
import {shadowStyle} from '@astryxdesign/react-native';
import {createStyles} from '@astryxdesign/react-native/styles';
import {elevatedSurface} from '@astryxdesign/react-native/theme';

export const useInlineSheetStyles = createStyles(a => {
  const c = a.tokens.color;
  const {space, radius} = a.tokens;
  return {
    root: {
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
    } satisfies ViewStyle,
    clip: {
      position: 'absolute',
      top: 0,
      overflow: 'hidden',
    } satisfies ViewStyle,
    fill: {flex: 1} satisfies ViewStyle,
    /** The moving panel: transparent (its backdrops paint it), so the iOS float shows what lies beside it. */
    panel: {
      position: 'absolute',
      left: 0,
      right: 0,
      bottom: 0,
    } satisfies ViewStyle,
    /** The attached backdrop: the surface fill, `radius.page` top corners and the medium shadow, edge to edge. */
    backdrop: {
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      backgroundColor: elevatedSurface(a, 1, c.backgroundSurface),
      borderTopLeftRadius: radius.page,
      borderTopRightRadius: radius.page,
      ...shadowStyle(a.tokens.shadow.med),
    } satisfies ViewStyle,
    /** iOS 26's floating lowest stop: the same fill and shadow, inset from the sides (left/right/height set inline) with every corner rounded. */
    floatBackdrop: {
      position: 'absolute',
      top: 0,
      backgroundColor: elevatedSurface(a, 1, c.backgroundSurface),
      borderRadius: radius.page,
      ...shadowStyle(a.tokens.shadow.med),
    } satisfies ViewStyle,
    /** Over the glass above the lowest stop: the backdrop's own fill and top corners (no shadow: the backdrop casts it). */
    riseFill: {
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      backgroundColor: elevatedSurface(a, 1, c.backgroundSurface),
      borderTopLeftRadius: radius.page,
      borderTopRightRadius: radius.page,
    } satisfies ViewStyle,
    /** Android's navigation-bar band at the lowest stop: the backdrop's fill over the band (height and opacity set inline). */
    navBand: {
      position: 'absolute',
      left: 0,
      right: 0,
      bottom: 0,
      backgroundColor: elevatedSurface(a, 1, c.backgroundSurface),
    } satisfies ViewStyle,
    strip: {
      alignItems: 'center',
      justifyContent: 'center',
      paddingTop: space.s1_5,
      paddingBottom: space.s2,
    } satisfies ViewStyle,
    grabber: {
      alignSelf: 'center',
      paddingHorizontal: space.s6,
      paddingVertical: space.s1,
    } satisfies ViewStyle,
    bar: {
      width: space.s9,
      height: space.s1,
      borderRadius: radius.full,
      backgroundColor: a.border(),
    } satisfies ViewStyle,
    body: {flex: 1} satisfies ViewStyle,
    /** The body's clip window: iOS raises it by the home-indicator band at the lowest stop (translateY set inline). */
    bodyClip: {flex: 1, overflow: 'hidden'} satisfies ViewStyle,
    /** The page gutter on both sides of the header and the body (M4: content sat on the sheet's edge). */
    gutter: {paddingHorizontal: space.s4} satisfies ViewStyle,
  };
});
