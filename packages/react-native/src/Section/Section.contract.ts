// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/Section/Section.doc.mjs) with this library's additions (./Section.additions.ts).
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

/** Section core contract: shared by iOS and Android. */
export interface SectionCoreProps extends AstryxSharedBaseProps {
  /** Background variant applied to the section container. */
  variant?: 'section' | 'transparent' | 'muted';
  /** Content rendered inside the section. */
  children?: React.ReactNode;
  /** Which sides of the section have divider borders. */
  dividers?: ReadonlyArray<'top' | 'bottom' | 'start' | 'end'>;
  /** Internal padding using the spacing scale (0, 0.5, 1, 1.5, 2, 3, 4, 5, 6, 8, 10). Use padding={0} for edge-to-edge content. */
  padding?: 0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10;
  /** Inline (horizontal) padding override. Overrides only the inline-axis padding while preserving block padding from `padding` or the container theme default. Accepts the spacing scale (0, 0.5, 1, 1.5, 2, 3, 4, 5, 6, 8, 10). */
  paddingInline?: 0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10;
  /** Inline-start padding override (left in LTR, right in RTL). Overrides paddingInline and padding on that edge only. */
  paddingInlineStart?: 0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10;
  /** Inline-end padding override (right in LTR, left in RTL). Overrides paddingInline and padding on that edge only. */
  paddingInlineEnd?: 0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10;
  /** Block (vertical) padding override. Overrides only the block-axis padding while preserving inline padding from `padding` or the container theme default. Accepts the spacing scale (0, 0.5, 1, 1.5, 2, 3, 4, 5, 6, 8, 10). */
  paddingBlock?: 0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10;
  /** Block-start (top) padding, using the spacing scale. Overrides paddingBlock and padding on that edge only. */
  paddingBlockStart?: 0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10;
  /** Block-end (bottom) padding, using the spacing scale. Overrides paddingBlock and padding on that edge only. */
  paddingBlockEnd?: 0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10;
}

export const SECTION_CONTRACT: ContractData = {
  name: 'Section',
  baseTarget: 'container',
  core: {
    variant: {
      kind: 'enum',
      required: false,
      values: ['section', 'transparent', 'muted'],
      default: 'section',
    },
    children: {kind: 'content', required: false},
    dividers: {kind: 'array', required: false},
    padding: {
      kind: 'numberEnum',
      required: false,
      values: [0, 0.5, 1, 1.5, 2, 3, 4, 5, 6, 8, 10],
      default: 4,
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
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: ['width', 'height', 'maxWidth', 'minHeight', 'xstyle'],
  divergesFromUpstream: [],
  typeOverrides: [],
};
