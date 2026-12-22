// Copyright (c) Meta Platforms, Inc. and affiliates.

// GridSpan styles (rn-library.md section 4). A span is layout only: its width and height come from the Grid's
// tracks (Grid.styles.ts); here it only grows to the row's height when the Grid stretches. Nothing is theme-bound.
import {createStyles} from '../styles/createStyles';

export const useGridSpanStyles = createStyles(() => ({
  stretch: {flexGrow: 1},
}));
