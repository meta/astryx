// Copyright (c) Meta Platforms, Inc. and affiliates.

// StackItem flex tables (rn-library.md section 4). No token values: an item only changes how it takes space.
// Yoga's flexShrink defaults to 0, so `static` (core: keeps its natural size) is grow 0 / shrink 0, and `fill`
// grows and shrinks with the min-size reset core applies (min-width/min-height 0).
import {createStyles} from '../styles/createStyles';

export const useStackItemStyles = createStyles(() => ({
  size: {
    static: {flexGrow: 0, flexShrink: 0},
    fill: {flexGrow: 1, flexShrink: 1, minWidth: 0, minHeight: 0},
  },
  crossAlignSelf: {
    start: {alignSelf: 'flex-start'},
    center: {alignSelf: 'center'},
    end: {alignSelf: 'flex-end'},
    stretch: {alignSelf: 'stretch'},
  },
}));
