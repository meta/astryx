// Copyright (c) Meta Platforms, Inc. and affiliates.

import * as stylex from '@stylexjs/stylex';

/** On a grid body row, so its cells can draw the row's focus ring. */
export const gridRowMarker: ReturnType<typeof stylex.defineMarker> =
  stylex.defineMarker();
