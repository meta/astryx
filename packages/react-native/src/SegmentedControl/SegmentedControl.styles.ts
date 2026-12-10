// Copyright (c) Meta Platforms, Inc. and affiliates.

// SegmentedControl styles (rn-library.md section 4; proposal B §2.2). The track: core's private vars give its radius
// (`--_segmented-control-radius` = radius.element) and inner padding (`--_segmented-control-padding` = space.s0_5); the
// fill is core's `color.neutral` and the outer height is core's element height per size (size.elementSm/Md/Lg), grown
// with the text size (core sets the segments to the element height less the track padding instead). `hug` sizes to the segments, capped at the container width; `fill` stretches across it.
// At large text sizes the track wraps its segments onto more rows instead of cutting every label (upstream gap G57);
// once measured, the rows are balanced (4 segments → 2 + 2, 5 → 3 + 2), never a lone segment stretched across a row.
import type {ViewStyle} from 'react-native';
import {createStyles} from '../styles/createStyles';

export type SegmentedSize = 'sm' | 'md' | 'lg';

export const useSegmentedControlStyles = createStyles(a => {
  const t = a.tokens;
  const height = (element: number) => a.scaled(element);
  return {
    track: {
      flexDirection: 'row',
      alignItems: 'stretch',
      backgroundColor: t.color.neutral,
      borderRadius: t.radius.element,
      padding: t.space.s0_5,
      gap: t.space.s0_5,
      maxWidth: '100%',
    },
    size: {
      sm: {minHeight: height(t.size.elementSm)},
      md: {minHeight: height(t.size.elementMd)},
      lg: {minHeight: height(t.size.elementLg)},
    } satisfies Record<SegmentedSize, ViewStyle>,
    wrap: {flexWrap: 'wrap'},
    // Balanced rows (a wrapping track once its segments are measured): the track stacks rows, each a row of segments.
    rows: {flexDirection: 'column', flexWrap: 'nowrap'},
    row: {flexDirection: 'row', alignItems: 'stretch', alignSelf: 'stretch'},
    // Under a theme that prefers platform controls (iOS Default): a capsule track on one row (iOS 26's segmented
    // control), a large continuous radius (half a row) when it wraps. Astryx-designed themes keep radius.element.
    platformTrack: {borderRadius: 9999, borderCurve: 'continuous'},
    platformWrappedTrack: {
      sm: {
        borderRadius: a.scaled(t.size.elementSm) / 2,
        borderCurve: 'continuous',
      },
      md: {
        borderRadius: a.scaled(t.size.elementMd) / 2,
        borderCurve: 'continuous',
      },
      lg: {
        borderRadius: a.scaled(t.size.elementLg) / 2,
        borderCurve: 'continuous',
      },
    } satisfies Record<SegmentedSize, ViewStyle>,
    layout: {
      hug: {alignSelf: 'flex-start'},
      fill: {alignSelf: 'stretch'},
    } satisfies Record<'hug' | 'fill', ViewStyle>,
    // The native control (iOS UISegmentedControl): its box takes the track's place (`layout` as the track's, capped at the
    // container); measured, so a control whose fitting width exceeds the box falls back to the drawn track. `fill`
    // stretches the control across the box.
    nativeRoom: {maxWidth: '100%'},
    nativeFill: {alignSelf: 'stretch'},
  };
});
