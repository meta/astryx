// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file comments.markers.stylex.ts
 * @input StyleX defineMarker
 * @output Exports the markers that Comments parts read from their ancestors
 * @position Shared by Comment, CommentThread, CommentList and CommentLayout.
 *   A Comment inside a CommentThread keeps its empty avatar column and draws
 *   the thread line; a CommentList inside a CommentLayout pads its edges.
 */

import * as stylex from '@stylexjs/stylex';

export const commentThreadMarker: ReturnType<typeof stylex.defineMarker> =
  stylex.defineMarker();

export const commentLayoutMarker: ReturnType<typeof stylex.defineMarker> =
  stylex.defineMarker();
