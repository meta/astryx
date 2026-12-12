// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/ScrollableArea/ScrollableArea.doc.mjs) with this library's additions (./ScrollableArea.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here:
//   role ("role" already means something else in web)
//   width (CSS length)
//   height (CSS length)
//   maxWidth (CSS length)
//   minHeight (CSS length)
//   xstyle (web styling input)
// diverges from upstream: none
// type overrides: none
// checkContract warnings: none
// forwarded handle: none
// Base props attach to the container.
import type * as React from 'react';
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';

/** ScrollableArea core contract: shared by iOS and Android. */
export interface ScrollableAreaCoreProps extends AstryxSharedBaseProps {
  /** Logical axis or axes where native scrolling is allowed. */
  axis?: 'inline' | 'block' | 'both';
  /** Accessible name for the viewport when it becomes keyboard scrollable. */
  label: string;
  /** Whether effective axes continue scrolling an ancestor at their edge. */
  overscroll?: 'allow' | 'contain';
  /** Whether fitting content passes Sticky ownership to an outer container or deliberately keeps this viewport as the CSS Sticky boundary. */
  stickyContainment?: 'whenScrollable' | 'always';
  /** Content padding on every logical edge; publishes matching inset geometry. */
  padding?: 0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10;
  /** Logical inline-axis content padding; overrides `padding` on that axis. */
  paddingInline?: 0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10;
  /** Logical inline-start content padding; overrides broader padding values. */
  paddingInlineStart?: 0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10;
  /** Logical inline-end content padding; overrides broader padding values. */
  paddingInlineEnd?: 0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10;
  /** Logical block-axis content padding; overrides `padding` on that axis. */
  paddingBlock?: 0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10;
  /** Logical block-start content padding; overrides broader padding values. */
  paddingBlockStart?: 0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10;
  /** Logical block-end content padding; overrides broader padding values. */
  paddingBlockEnd?: 0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10;
  /** Lets the viewport escape inherited container padding without changing content padding. */
  isFullBleed?: boolean;
  /** Content rendered inside the observed content box. */
  children?: React.ReactNode;
}

export const SCROLLABLE_AREA_CONTRACT: ContractData = {
  name: 'ScrollableArea',
  baseTarget: 'container',
  core: {
    axis: {
      kind: 'enum',
      required: false,
      values: ['inline', 'block', 'both'],
      default: 'block',
    },
    label: {kind: 'string', required: true},
    overscroll: {
      kind: 'enum',
      required: false,
      values: ['allow', 'contain'],
      default: 'allow',
    },
    stickyContainment: {
      kind: 'enum',
      required: false,
      values: ['whenScrollable', 'always'],
      default: 'whenScrollable',
    },
    padding: {
      kind: 'numberEnum',
      required: false,
      values: [0, 0.5, 1, 1.5, 2, 3, 4, 5, 6, 8, 10],
      default: 0,
    },
    paddingInline: {
      kind: 'numberEnum',
      required: false,
      values: [0, 0.5, 1, 1.5, 2, 3, 4, 5, 6, 8, 10],
    },
    paddingInlineStart: {
      kind: 'numberEnum',
      required: false,
      values: [0, 0.5, 1, 1.5, 2, 3, 4, 5, 6, 8, 10],
    },
    paddingInlineEnd: {
      kind: 'numberEnum',
      required: false,
      values: [0, 0.5, 1, 1.5, 2, 3, 4, 5, 6, 8, 10],
    },
    paddingBlock: {
      kind: 'numberEnum',
      required: false,
      values: [0, 0.5, 1, 1.5, 2, 3, 4, 5, 6, 8, 10],
    },
    paddingBlockStart: {
      kind: 'numberEnum',
      required: false,
      values: [0, 0.5, 1, 1.5, 2, 3, 4, 5, 6, 8, 10],
    },
    paddingBlockEnd: {
      kind: 'numberEnum',
      required: false,
      values: [0, 0.5, 1, 1.5, 2, 3, 4, 5, 6, 8, 10],
    },
    isFullBleed: {kind: 'boolean', required: false, default: false},
    children: {kind: 'content', required: false},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: ['role', 'width', 'height', 'maxWidth', 'minHeight', 'xstyle'],
  divergesFromUpstream: [],
  typeOverrides: [],
};
