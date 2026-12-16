// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/Layout/Layout.doc.mjs) with this library's additions (./Layout.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here:
//   contentWidth (CSS length)
//   children (free-form content; use a typed slot in the core)
//   ref (web element reference)
// diverges from upstream: none
// type overrides: none
// checkContract warnings: none
// forwarded handle: none
// Base props attach to the container.
import type * as React from 'react';
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';

/** Layout core contract: shared by iOS and Android. */
export interface LayoutCoreProps extends AstryxSharedBaseProps {
  /** Content slot (center). Accepts any ReactNode; use LayoutContent when a content region is needed. Children passed to `<Layout>` render here too: `<Layout>{main}</Layout>` is shorthand for `<Layout content={main} />`. */
  content?: React.ReactNode;
  /** Header slot. Accepts any ReactNode; use LayoutHeader when a header region is needed. */
  header?: React.ReactNode;
  /** Footer slot. Accepts any ReactNode; use LayoutFooter when a footer region is needed. */
  footer?: React.ReactNode;
  /** Logical-start slot (left in LTR). Accepts any ReactNode; use LayoutPanel when a panel region is needed. */
  start?: React.ReactNode;
  /** Logical-end slot (right in LTR). Accepts any ReactNode; use LayoutPanel when a panel region is needed. */
  end?: React.ReactNode;
  /** Height behavior: fill the container's height or grow with content. Fill needs a container with a set height, such as AppShell's content area; under an app root with no height, the layout grows with its content. */
  height?: 'fill' | 'auto';
  /** Padding at the layout's outer edges using the spacing scale. Applies to this Layout's own header, footer, panels, and content. A nested Layout does not inherit it: without `padding`, its regions use the enclosing Card, Section, or Dialog padding, or the default inset (spacing 4). That keeps a page Layout inside AppShell inset even though AppShell's own regions are full bleed. */
  padding?: 0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10;
  /** Default divider visibility for LayoutHeader and LayoutFooter children. Headers and footers that don't pass `hasDivider` use this value; when unset, nested layouts inherit from their parent context. */
  defaultHasDividers?: boolean;
}

export const LAYOUT_CONTRACT: ContractData = {
  name: 'Layout',
  baseTarget: 'container',
  core: {
    content: {kind: 'content', required: false},
    header: {kind: 'content', required: false},
    footer: {kind: 'content', required: false},
    start: {kind: 'content', required: false},
    end: {kind: 'content', required: false},
    height: {
      kind: 'enum',
      required: false,
      values: ['fill', 'auto'],
      default: 'fill',
    },
    padding: {
      kind: 'numberEnum',
      required: false,
      values: [0, 0.5, 1, 1.5, 2, 3, 4, 5, 6, 8, 10],
    },
    defaultHasDividers: {kind: 'boolean', required: false},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: ['contentWidth', 'children', 'ref'],
  divergesFromUpstream: [],
  typeOverrides: [],
};
