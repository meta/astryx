// Copyright (c) Meta Platforms, Inc. and affiliates.

// AspectRatio styles (rn-library.md section 4; proposal B §2.2). The box is layout only: Yoga's `aspectRatio`
// derives the height from the width, and the content slot is an absolute fill. Nothing here is theme-bound.
import {createStyles} from '../styles/createStyles';

export const useAspectRatioStyles = createStyles(() => ({
  // Core takes the width from the container ("it needs an ancestor with a definite width").
  box: {width: '100%', overflow: 'hidden'},
  shape: {
    rectangle: {},
    // A percentage radius resolves per axis on React Native's New Architecture, so a non-square box clips to an oval.
    ellipse: {borderRadius: '50%'},
  },
  slot: {position: 'absolute', top: 0, bottom: 0, start: 0, end: 0},
  fit: {
    // No fit: the child styles itself inside the full-size slot (a block that fills the width).
    none: {},
    // cover/contain: the slot gives each child the whole box; the child decides how its media fills it (see gaps).
    cover: {alignItems: 'stretch'},
    contain: {alignItems: 'stretch'},
    // center: natural size, centred.
    center: {alignItems: 'center', justifyContent: 'center'},
  },
}));
