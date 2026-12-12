// Copyright (c) Meta Platforms, Inc. and affiliates.

// Skeleton styles (rn-library.md section 4; proposal B §2.2). The only Skeleton file with visual values: the fill
// is the theme's `color.skeleton`; `radius` steps map to the theme's radius tokens in size order (core's step
// table is in its source, which is not vendored): 0/none → radius.none, 1 → inner, 2 → element, 3 → container,
// 4 → container (core uses `radius.container` for both 3 and 4), none → 0, rounded → full. The block rests at
// SKELETON_OPACITY.rest (core `styles.root` opacity 0.25) and pulses up to SKELETON_OPACITY.peak (core
// `skeletonFade`'s last step, 0.925) and back over one slow duration; the first pulse waits one medium duration plus
// one fast duration per `index` (core: DELAY_TIME + STAGGER_TIME × n). Reduce Motion: it holds SKELETON_OPACITY.still.
// Edge (round-5 review: Neutral light's `color.skeleton` equals `backgroundMuted` and `backgroundBody`, so a skeleton
// on a muted stage drew nothing): a hairline of the theme border width in `color.borderEmphasized`, inside the block
// (it keeps its size) and pulsing with it. Core draws no edge; this is a library divergence for muted surfaces.
import type {ViewStyle} from 'react-native';
import {createStyles} from '../styles/createStyles';
import type {SkeletonCoreProps} from './Skeleton.contract';

export type SkeletonRadius = NonNullable<SkeletonCoreProps['radius']>;

/** The block's opacity at rest and at the top of the loading pulse (core Skeleton `styles.root` and `skeletonFade`). */
/**
 * `still`: under Reduce Motion the block does not pulse, so it holds the middle of the pulse instead of its trough. At
 * core's 0.25 a light theme's pale fill all but vanished on the surface (example audit A3 #74); core's static rest is
 * the trough of an animation that, there, never runs. A library divergence (docs/architecture/upstream-gaps.md).
 */
export const SKELETON_OPACITY = {rest: 0.25, peak: 0.925, still: 0.6} as const;

export const useSkeletonStyles = createStyles(a => {
  const r = a.tokens.radius;
  return {
    root: {
      backgroundColor: a.tokens.color.skeleton,
      opacity: SKELETON_OPACITY.rest,
      borderWidth: a.tokens.size.borderWidth,
      borderColor: a.tokens.color.borderEmphasized,
      overflow: 'hidden',
    },
    fill: {width: '100%', height: '100%'} satisfies ViewStyle,
    radius: {
      none: {borderRadius: 0},
      '0': {borderRadius: r.none},
      '1': {borderRadius: r.inner},
      '2': {borderRadius: r.element},
      '3': {borderRadius: r.container},
      '4': {borderRadius: r.container},
      rounded: {borderRadius: r.full},
    } satisfies Record<SkeletonRadius, ViewStyle>,
  };
});
