// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file privateAttributes/scrollHost.stylex.ts
 * @input StyleX
 * @output scrollHostProps and scrollHostMarker, which a padded container
 *   sets while it scrolls its own content, and stickyEdgeStyles, which place
 *   a sticky Table section at that container's edge instead of inside its
 *   padding
 * @position Owner module of the private scroll host attribute. Card sets it
 *   with a set height; TableHeader and TableFooter read it. No package entry
 *   exports it.
 */

import * as stylex from '@stylexjs/stylex';

/** The marker a scroll host carries beside its attribute. */
export const scrollHostMarker: ReturnType<typeof stylex.defineMarker> =
  stylex.defineMarker();

/** Marks a padded container that scrolls its own content. */
export const scrollHostProps = {'data-astryx-scroll-host': ''} as const;

/**
 * A sticky section's offset from its scroller's edge. Inside a scroll host,
 * the section moves back by the host's padding, which a sticky part stays
 * inside of otherwise.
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
