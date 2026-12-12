// Copyright (c) Meta Platforms, Inc. and affiliates.

// SegmentedControlItem styles (rn-library.md section 4; proposal B §2.2). A segment: label type in the secondary text
// colour in the medium weight (`supporting` size at sm), the selected one in the primary colour and semibold on a raised
// pill (backgroundSurface, shadow.low, the track's radius less its padding), disabled words in textDisabled (no
// opacity). Inline padding follows size (core: space.s2 at sm, space.s3 at md and lg). `fill` segments share the track
// equally; `hug` segments size to their words and shrink. A label never cuts: wider than its segment, it wraps
// and the segment grows taller. In a wrapping track (large text, upstream gap G57)
// every segment starts from its words' width and grows to fill its row, at the track height less its padding; the
// track balances its rows from each segment's unseen one-line width (`naturalRow`).
import type {TextStyle, ViewStyle} from 'react-native';
import {shadowStyle} from '../platform/shadowStyle';
import {createStyles} from '../styles/createStyles';
import {segmentedText} from '../theme/contrast';
import {textStyle, typeSize} from '../theme/typography';
import type {SegmentedSize} from './SegmentedControl.styles';

/** The segment's icon draws at the slot size of a Button of the same size. */
export const SEGMENT_ICON_SLOT = {sm: 'sm', md: 'sm', lg: 'md'} as const;

export const useSegmentedControlItemStyles = createStyles(a => {
  const t = a.tokens;
  const c = t.color;
  // Core: `max(0px, calc(var(--_segmented-control-radius) - var(--_segmented-control-padding)))`, the track's
  // radius.element less its space.s0_5 padding, so the pill sits concentric in the track.
  const radius = Math.max(0, t.radius.element - t.space.s0_5);
  const face = (weight: 'medium' | 'semibold') =>
    a.fonts.resolve(t.font.family.body, t.font.weight[weight]);
  return {
    segment: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: t.space.s1,
      borderRadius: radius,
      minWidth: 0,
    },
    padding: {
      sm: {paddingHorizontal: t.space.s2},
      md: {paddingHorizontal: t.space.s3},
      lg: {paddingHorizontal: t.space.s3},
    } satisfies Record<SegmentedSize, ViewStyle>,
    layout: {
      hug: {flexShrink: 1},
      fill: {flexGrow: 1, flexShrink: 1, flexBasis: 0},
    } satisfies Record<'hug' | 'fill', ViewStyle>,
    wrapped: {flexGrow: 1, flexShrink: 1, flexBasis: 'auto'},
    wrappedHeight: {
      sm: {minHeight: a.scaled(t.size.elementSm) - 2 * t.space.s0_5},
      md: {minHeight: a.scaled(t.size.elementMd) - 2 * t.space.s0_5},
      lg: {minHeight: a.scaled(t.size.elementLg) - 2 * t.space.s0_5},
    } satisfies Record<SegmentedSize, ViewStyle>,
    pill: {
      position: 'absolute',
      top: 0,
      bottom: 0,
      start: 0,
      end: 0,
      borderRadius: radius,
      backgroundColor: c.backgroundSurface,
      ...shadowStyle(t.shadow.low),
    },
    // Unselected words: the secondary text where it keeps 4.5:1 on the track, else the primary (theme/contrast segmentedTextFor).
    label: {
      ...textStyle(a, 'label'),
      ...face('medium'),
      color: segmentedText(a),
      flexShrink: 1,
      textAlign: 'center',
    },
    /** Core `sizeStyles.sm`: the `supporting` size (the label leading stays). */
    labelSize: {
      sm: {fontSize: typeSize(a, t.font.supporting.size)},
      md: {},
      lg: {},
    } satisfies Record<SegmentedSize, TextStyle>,
    selectedLabel: {...face('semibold'), color: c.textPrimary},
    /** Room for the unseen longest-word measure: wide enough that the word lays out at its own width, never wrapped. */
    measureRoom: {
      position: 'absolute',
      top: 0,
      start: 0,
      width: 4096,
      flexDirection: 'row',
      alignItems: 'flex-start',
      opacity: 0,
    },
    measureWord: {flexShrink: 0},
    /** A wrapping track's unseen one-line copy of the segment's content (its padding, icon gap and words). */
    naturalRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: t.space.s1,
      flexShrink: 0,
    },
    disabledLabel: {color: c.textDisabled},
    /**
     * Under a theme that prefers platform controls (iOS Default): the pill is a capsule on one row, as iOS 26's segmented
     * control (the track's padding less), and a large continuous radius when the track wraps.
     */
    platformPill: {borderRadius: 9999, borderCurve: 'continuous'},
    platformWrappedPill: {
      sm: {
        borderRadius: (a.scaled(t.size.elementSm) - 2 * t.space.s0_5) / 2,
        borderCurve: 'continuous',
      },
      md: {
        borderRadius: (a.scaled(t.size.elementMd) - 2 * t.space.s0_5) / 2,
        borderCurve: 'continuous',
      },
      lg: {
        borderRadius: (a.scaled(t.size.elementLg) - 2 * t.space.s0_5) / 2,
        borderCurve: 'continuous',
      },
    } satisfies Record<SegmentedSize, ViewStyle>,
    focusRing: {
      outlineStyle: 'solid',
      outlineWidth: t.focus.outlineWidth,
      outlineOffset: t.focus.outlineOffset,
      outlineColor: t.focus.outlineColor,
    },
  };
});
