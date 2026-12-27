// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * DialogHeader styles (DrawerHeader draws with the same table: core gives both the same API and targets).
 * Row: `space.s3` gap, items centred; the title block grows and shrinks (Yoga's flexShrink defaults to 0); title
 * and subtitle `space.s0` apart (core `titleWrapper`); the start and end slots space their items `space.s2` (core
 * `actions`). Divider: HEADER_DIVIDER_WIDTH (core LayoutHeader's literal 1px) bottom border in `a.border()` with
 * `space.s3` below the row. End-slot compensation: `space.s1_5`, an approximation of the small ghost IconButton's padding
 * around its glyph (the button keeps its touch floor through hit slop), pulled toward the inline end and/or block edges.
 */
import {createStyles} from '../styles/createStyles';

/** core Layout/LayoutHeader.tsx `styles.divider`: `borderBlockEndWidth: 1` (a literal 1px, not `--border-width`). */
export const HEADER_DIVIDER_WIDTH = 1;

export const useDialogHeaderStyles = createStyles(a => {
  const {space} = a.tokens;
  const pull = -space.s1_5;
  return {
    row: {
      base: {flexDirection: 'row', alignItems: 'center', gap: space.s3},
      divider: {
        borderBottomWidth: HEADER_DIVIDER_WIDTH,
        borderBottomColor: a.border(),
        paddingBottom: space.s3,
      },
    },
    slot: {
      start: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: space.s2,
        flexShrink: 0,
      },
      title: {flexGrow: 1, flexShrink: 1, gap: space.s0},
      end: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: space.s2,
        flexShrink: 0,
      },
    },
    compensation: {
      inline: {marginEnd: pull},
      block: {marginVertical: pull},
      all: {marginEnd: pull, marginVertical: pull},
    },
  };
});
