// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/Center/Center.doc.mjs) with this library's additions (./Center.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here:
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

/** Center core contract: shared by iOS and Android. */
export interface CenterCoreProps extends AstryxSharedBaseProps {
  /** Which Center mode to use. In horizontal writing, "horizontal" centers the flex main/inline axis and "vertical" centers the cross/block axis. In vertical writing, current single-axis behavior follows those logical flex axes rather than the physical names; "both" still centers both axes. */
  axis?: 'both' | 'horizontal' | 'vertical';
  /** Inner padding on all sides, using the spacing scale (0, 0.5, 1, 1.5, 2, 3, 4, 5, 6, 8, 10). Matches the padding prop on Stack, Card, LayoutContent, and LayoutPanel. Pass as a JSX number expression e.g. padding={3}. */
  padding?: 0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10;
  /** Logical inline-axis padding, using the spacing scale. Overrides padding on the inline axis when both are set. */
  paddingInline?: 0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10;
  /** Logical inline-start padding, using the spacing scale. Its resolved physical edge depends on writing mode and direction. Overrides paddingInline and padding on that edge only. */
  paddingInlineStart?: 0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10;
  /** Logical inline-end padding, using the spacing scale. Its resolved physical edge depends on writing mode and direction. Overrides paddingInline and padding on that edge only. */
  paddingInlineEnd?: 0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10;
  /** Logical block-axis padding, using the spacing scale. Overrides padding on the block axis when both are set. */
  paddingBlock?: 0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10;
  /** Logical block-start padding, using the spacing scale. Its resolved physical edge depends on writing mode. Overrides paddingBlock and padding on that edge only. */
  paddingBlockStart?: 0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10;
  /** Logical block-end padding, using the spacing scale. Its resolved physical edge depends on writing mode. Overrides paddingBlock and padding on that edge only. */
  paddingBlockEnd?: 0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10;
  /** Use inline-flex (useful for text/icons). */
  isInline?: boolean;
  /** Content to center. */
  children?: React.ReactNode;
}

export const CENTER_CONTRACT: ContractData = {
  name: 'Center',
  baseTarget: 'container',
  core: {
    axis: {
      kind: 'enum',
      required: false,
      values: ['both', 'horizontal', 'vertical'],
      default: 'both',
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
    isInline: {kind: 'boolean', required: false, default: false},
    children: {kind: 'content', required: false},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: ['width', 'height', 'maxWidth', 'minHeight', 'xstyle'],
  divergesFromUpstream: [],
  typeOverrides: [],
};
