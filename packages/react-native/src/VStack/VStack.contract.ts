// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/Stack/Stack.doc.mjs) with this library's additions (./VStack.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here:
//   width (CSS length)
//   height (CSS length)
//   maxWidth (CSS length)
//   minHeight (CSS length)
//   as (web element choice)
//   xstyle (web styling input)
//   className ("className" already means something else in web)
//   style (web styling input)
//   ref (web element reference)
// diverges from upstream: none
// type overrides: none
// checkContract warnings: none
// forwarded handle: none
// Base props attach to the container.
import type * as React from 'react';
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';

/** VStack core contract: shared by iOS and Android. */
export interface VStackCoreProps extends AstryxSharedBaseProps {
  /** Spacing step (number literal): 0, 0.5, 1, 1.5, 2, 3, 4, 5, 6, 8, 10. Pass as a JSX number expression e.g. gap={4}, NOT a string like gap="4". */
  gap?: 0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10;
  /** Inner padding on all sides, using the spacing scale (0, 0.5, 1, 1.5, 2, 3, 4, 5, 6, 8, 10). Matches the padding prop on Card, LayoutContent, and LayoutPanel. Pass as a JSX number expression e.g. padding={3}. */
  padding?: 0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10;
  /** Inline (horizontal) padding, using the spacing scale. Overrides padding on the inline axis when both are set. */
  paddingInline?: 0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10;
  /** Inline-start padding, using the spacing scale (left in LTR, right in RTL). Overrides paddingInline and padding on that edge only. */
  paddingInlineStart?: 0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10;
  /** Inline-end padding, using the spacing scale (right in LTR, left in RTL). Overrides paddingInline and padding on that edge only. */
  paddingInlineEnd?: 0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10;
  /** Block (vertical) padding, using the spacing scale. Overrides padding on the block axis when both are set. */
  paddingBlock?: 0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10;
  /** Block-start (top) padding, using the spacing scale. Overrides paddingBlock and padding on that edge only. */
  paddingBlockStart?: 0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10;
  /** Block-end (bottom) padding, using the spacing scale. Overrides paddingBlock and padding on that edge only. */
  paddingBlockEnd?: 0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10;
  /** Enables scrollable overflow (overflow: auto). Matches isScrollable on LayoutContent and LayoutPanel. */
  isScrollable?: boolean;
  /** Horizontal (cross-axis) alignment of items. */
  hAlign?: 'start' | 'center' | 'end' | 'stretch';
  /** Vertical (main-axis) alignment of items. */
  vAlign?: 'start' | 'center' | 'end' | 'between' | 'around' | 'evenly';
  /** Main-axis alignment alias for vAlign. Mirrors CSS justify-content. */
  justify?: 'start' | 'center' | 'end' | 'between' | 'around' | 'evenly';
  /** Cross-axis alignment alias for hAlign. Mirrors CSS align-items. */
  align?: 'start' | 'center' | 'end' | 'stretch';
  /** Flex wrap behavior. */
  wrap?: 'nowrap' | 'wrap' | 'wrap-reverse';
  /** Stack content. */
  children?: React.ReactNode;
}

export const V_STACK_CONTRACT: ContractData = {
  name: 'VStack',
  baseTarget: 'container',
  core: {
    gap: {
      kind: 'numberEnum',
      required: false,
      values: [0, 0.5, 1, 1.5, 2, 3, 4, 5, 6, 8, 10],
    },
    padding: {
      kind: 'numberEnum',
      required: false,
      values: [0, 0.5, 1, 1.5, 2, 3, 4, 5, 6, 8, 10],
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
    isScrollable: {kind: 'boolean', required: false, default: false},
    hAlign: {
      kind: 'enum',
      required: false,
      values: ['start', 'center', 'end', 'stretch'],
      default: 'stretch',
    },
    vAlign: {
      kind: 'enum',
      required: false,
      values: ['start', 'center', 'end', 'between', 'around', 'evenly'],
    },
    justify: {
      kind: 'enum',
      required: false,
      values: ['start', 'center', 'end', 'between', 'around', 'evenly'],
    },
    align: {
      kind: 'enum',
      required: false,
      values: ['start', 'center', 'end', 'stretch'],
    },
    wrap: {
      kind: 'enum',
      required: false,
      values: ['nowrap', 'wrap', 'wrap-reverse'],
      default: 'nowrap',
    },
    children: {kind: 'content', required: false},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: [
    'width',
    'height',
    'maxWidth',
    'minHeight',
    'as',
    'xstyle',
    'className',
    'style',
    'ref',
  ],
  divergesFromUpstream: [],
  typeOverrides: [],
};
