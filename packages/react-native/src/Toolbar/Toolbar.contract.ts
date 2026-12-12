// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/Toolbar/Toolbar.doc.mjs) with this library's additions (./Toolbar.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here:
//   orientation (only steers arrow-key roving focus, which React Native has no counterpart for; touch and screen-reader order follow the layout)
//   xstyle (web styling input)
// diverges from upstream: none
// type overrides:
//   variant (doc type replaced by `'section' | 'transparent' | 'muted'`, DECISIONS A5)
// checkContract warnings: none
// forwarded handle: none
// Base props attach to the root.
import type * as React from 'react';
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';

/** Toolbar core contract: shared by iOS and Android. */
export interface ToolbarCoreProps extends AstryxSharedBaseProps {
  /** Accessible label for the toolbar, applied as aria-label. */
  label: string;
  /** Content aligned to the start (left in LTR). */
  startContent?: React.ReactNode;
  /** Centered content. Switches to the three-lane layout: centered while each side lane fits in half of the width it leaves, and the row wraps when the lanes do not fit. */
  centerContent?: React.ReactNode;
  /** Content aligned to the end (right in LTR). */
  endContent?: React.ReactNode;
  /** Size of the toolbar. Controls minimum height and coordinates with Button, TextInput, TabList, and Selector; children inherit this size as their default via SizeContext. */
  size?: 'sm' | 'md' | 'lg';
  /** Gap between items within each slot. */
  gap?: 0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10;
  /** Visual variant passed to Section. */
  variant?: 'section' | 'transparent' | 'muted';
  /** Borders/dividers rendered around the toolbar. */
  dividers?: ReadonlyArray<'top' | 'bottom' | 'start' | 'end'>;
}

export const TOOLBAR_CONTRACT: ContractData = {
  name: 'Toolbar',
  baseTarget: 'root',
  core: {
    label: {kind: 'string', required: true},
    startContent: {kind: 'content', required: false},
    centerContent: {kind: 'content', required: false},
    endContent: {kind: 'content', required: false},
    size: {
      kind: 'enum',
      required: false,
      values: ['sm', 'md', 'lg'],
      default: 'md',
    },
    gap: {
      kind: 'numberEnum',
      required: false,
      values: [0, 0.5, 1, 1.5, 2, 3, 4, 5, 6, 8, 10],
      default: 1,
    },
    variant: {
      kind: 'enum',
      required: false,
      values: ['section', 'transparent', 'muted'],
      default: 'transparent',
    },
    dividers: {kind: 'array', required: false},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: ['orientation', 'xstyle'],
  divergesFromUpstream: [],
  typeOverrides: ['variant'],
};
