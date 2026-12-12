// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/Stack/Stack.doc.mjs) with this library's additions (./Stack.additions.ts).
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

/** Stack core contract: shared by iOS and Android. */
export interface StackCoreProps extends AstryxSharedBaseProps {
  /** Direction of the stack layout. 'horizontal' flows items along the inline axis, left to right in LTR and right to left in RTL (like HStack), 'vertical' flows top-to-bottom (like VStack). Note: the value is 'horizontal', NOT 'row'. */
  direction?: 'horizontal' | 'vertical';
  /** Spacing step (number literal): 0, 0.5, 1, 1.5, 2, 3, 4, 5, 6, 8, 10. Pass as a JSX number expression e.g. gap={4}, NOT a string like gap="4". */
  gap?: 0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10;
  /** Inner padding on all sides, using the spacing scale. Pass as a JSX number expression e.g. padding={3}. */
  padding?: 0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10;
  /** Inline (horizontal) padding. Overrides padding on the inline axis when both are set. */
  paddingInline?: 0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10;
  /** Inline-start padding, using the spacing scale (left in LTR, right in RTL). Overrides paddingInline and padding on that edge only. */
  paddingInlineStart?: 0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10;
  /** Inline-end padding, using the spacing scale (right in LTR, left in RTL). Overrides paddingInline and padding on that edge only. */
  paddingInlineEnd?: 0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10;
  /** Block (vertical) padding. Overrides padding on the block axis when both are set. */
  paddingBlock?: 0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10;
  /** Block-start (top) padding, using the spacing scale. Overrides paddingBlock and padding on that edge only. */
  paddingBlockStart?: 0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10;
  /** Block-end (bottom) padding, using the spacing scale. Overrides paddingBlock and padding on that edge only. */
  paddingBlockEnd?: 0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10;
  /** Enables scrollable overflow (overflow: auto). */
  isScrollable?: boolean;
  /** Horizontal alignment. When direction='horizontal': main-axis (justify-content). When direction='vertical': cross-axis (align-items). */
  hAlign?:
    'start' | 'center' | 'end' | 'between' | 'around' | 'evenly' | 'stretch';
  /** Vertical alignment. When direction='horizontal': cross-axis (align-items). When direction='vertical': main-axis (justify-content). */
  vAlign?:
    'start' | 'center' | 'end' | 'between' | 'around' | 'evenly' | 'stretch';
  /** Main-axis alignment alias. Resolves to hAlign (horizontal) or vAlign (vertical). Note: use 'between', NOT 'space-between'. */
  justify?: 'start' | 'center' | 'end' | 'between' | 'around' | 'evenly';
  /** Cross-axis alignment alias. Mirrors CSS align-items. */
  align?: 'start' | 'center' | 'end' | 'stretch';
  /** Flex wrap behavior. */
  wrap?: 'nowrap' | 'wrap' | 'wrap-reverse';
  /** Stack content. */
  children?: React.ReactNode;
}

export const STACK_CONTRACT: ContractData = {
  name: 'Stack',
  baseTarget: 'container',
  core: {
    direction: {
      kind: 'enum',
      required: false,
      values: ['horizontal', 'vertical'],
      default: 'vertical',
    },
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
      values: [
        'start',
        'center',
        'end',
        'between',
        'around',
        'evenly',
        'stretch',
      ],
    },
    vAlign: {
      kind: 'enum',
      required: false,
      values: [
        'start',
        'center',
        'end',
        'between',
        'around',
        'evenly',
        'stretch',
      ],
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
