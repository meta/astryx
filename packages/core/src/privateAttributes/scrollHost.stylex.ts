// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file privateAttributes/scrollHost.stylex.ts
 * @input StyleX
 * @output scrollHostProps and scrollHostMarker, for a padded container that
 *   scrolls its own content, and stickyEdgeStyles, for a section stuck to it
 * @position Owner module of the private scroll host attribute; no package
 *   entry exports it
 */

import * as stylex from '@stylexjs/stylex';

export const scrollHostMarker: ReturnType<typeof stylex.defineMarker> =
  stylex.defineMarker();

export const scrollHostProps = {'data-astryx-scroll-host': ''} as const;

/**
 * A sticky part stays inside its scroller's padding, so inside a scroll host
 * `hostOffset` moves it back out to the edge.
 */
export const stickyEdgeStyles = stylex.create({
  top: (offset: string, hostOffset: string) => ({
    top: {
      default: offset,
      [stylex.when.ancestor('[data-astryx-scroll-host]', scrollHostMarker)]:
        hostOffset,
    },
  }),
  bottom: (offset: string, hostOffset: string) => ({
    bottom: {
      default: offset,
      [stylex.when.ancestor('[data-astryx-scroll-host]', scrollHostMarker)]:
        hostOffset,
    },
  }),
});
