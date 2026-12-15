// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/Grid/Grid.doc.mjs) with this library's additions (./Grid.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here:
//   width (CSS length)
//   height (CSS length)
//   maxWidth (CSS length)
//   minHeight (CSS length)
//   xstyle (web styling input)
// diverges from upstream: none
// type overrides:
//   columns (doc type replaced by `number`, DECISIONS A5)
// checkContract warnings: none
// forwarded handle: none
// Base props attach to the container.
import type * as React from 'react';
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';

export interface GridColumns {
  /** The least width of a column in dp; as many columns as fit the grid width. */
  minWidth: number;
  /** At most this many columns. */
  max?: number;
  /** 'fill' (default) keeps empty tracks so every column keeps its width; 'fit' drops them when there are fewer items than columns, so the items stretch. */
  repeat?: 'fill' | 'fit';
}

/** Grid core contract: shared by iOS and Android. */
export interface GridCoreProps extends AstryxSharedBaseProps {
  /** Column configuration. A number creates exactly N `1fr` tracks at every width and never reflows (e.g. `columns={3}`); a child's minimum content may widen its track. For columns that reflow on small screens, use `{minWidth, max}`. Use an object for responsive columns: `minWidth` sets the minimum column width in px, `repeat` controls track behavior (`"fill"` preserves empty tracks for consistent widths, `"fit"` collapses empty tracks so items stretch; defaults to `"fill"`), and `max` caps the maximum number of columns. */
  columns?: number;
  /** Spacing between all items. */
  gap?: 0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10;
  /** Row spacing; overrides `gap` for the row axis. */
  rowGap?: 0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10;
  /** Column spacing; overrides `gap` for the column axis. */
  columnGap?: 0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10;
  /** Height of each implicit row track in pixels. Pair with `GridSpan rows={N}` for masonry-style layouts. */
  rowHeight?: number;
  /** Vertical alignment of items (`align-items`). Unset leaves the browser default, `normal`, which stretches items that have no natural size or aspect ratio. */
  align?: 'start' | 'center' | 'end' | 'stretch';
  /** Horizontal alignment of items (`justify-items`). Unset leaves the browser default, `normal`, which stretches items that have no natural size or aspect ratio. */
  justify?: 'start' | 'center' | 'end' | 'stretch';
  /** Grid content. */
  children?: React.ReactNode;
}

export const GRID_CONTRACT: ContractData = {
  name: 'Grid',
  baseTarget: 'container',
  core: {
    columns: {kind: 'number', required: false},
    gap: {
      kind: 'numberEnum',
      required: false,
      values: [0, 0.5, 1, 1.5, 2, 3, 4, 5, 6, 8, 10],
    },
    rowGap: {
      kind: 'numberEnum',
      required: false,
      values: [0, 0.5, 1, 1.5, 2, 3, 4, 5, 6, 8, 10],
    },
    columnGap: {
      kind: 'numberEnum',
      required: false,
      values: [0, 0.5, 1, 1.5, 2, 3, 4, 5, 6, 8, 10],
    },
    rowHeight: {kind: 'number', required: false},
    align: {
      kind: 'enum',
      required: false,
      values: ['start', 'center', 'end', 'stretch'],
    },
    justify: {
      kind: 'enum',
      required: false,
      values: ['start', 'center', 'end', 'stretch'],
    },
    children: {kind: 'content', required: false},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: ['width', 'height', 'maxWidth', 'minHeight', 'xstyle'],
  divergesFromUpstream: [],
  typeOverrides: ['columns'],
};
