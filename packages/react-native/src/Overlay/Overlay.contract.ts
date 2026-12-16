// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/Overlay/Overlay.doc.mjs) with this library's additions (./Overlay.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here:
//   xstyle (web styling input)
//   className ("className" already means something else in web)
//   style (unsupported type "React.CSSProperties")
//   ref (web element reference)
// diverges from upstream: none
// type overrides: none
// checkContract warnings: none
// forwarded handle: none
// Base props attach to the root.
import type * as React from 'react';
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';

/** Overlay core contract: shared by iOS and Android. */
export interface OverlayCoreProps extends AstryxSharedBaseProps {
  /** Content rendered inside the overlay scrim. */
  content: React.ReactNode;
  /** Base content such as an image, video, card, or media surface that the overlay sits on top of. */
  children?: React.ReactNode;
  /** Visibility trigger. Hover mode also reveals on focus for keyboard accessibility; hover-or-focus is an alias for hover. */
  showOn?: 'hover' | 'always' | 'focus' | 'hover-or-focus';
  /** Controlled visibility override. When set, this takes precedence over showOn and touch toggle behavior. */
  isOpen?: boolean;
  /** Scrim background mode. Set to false to render overlay content without a scrim background. Native values: `dark` is the web's `"dark"`, `light` is the web's `"light"`, `none` is the web's `"false"`. */
  scrim?: 'dark' | 'light' | 'none';
  /** Where the scrim appears within the base surface. */
  position?: 'fill' | 'bottom' | 'top';
  /** Alignment of the overlay content within the scrim. */
  align?: 'start' | 'center' | 'end';
}

export const OVERLAY_CONTRACT: ContractData = {
  name: 'Overlay',
  baseTarget: 'root',
  core: {
    content: {kind: 'content', required: true},
    children: {kind: 'content', required: false},
    showOn: {
      kind: 'enum',
      required: false,
      values: ['hover', 'always', 'focus', 'hover-or-focus'],
      default: 'always',
    },
    isOpen: {kind: 'boolean', required: false},
    scrim: {
      kind: 'enum',
      required: false,
      values: ['dark', 'light', 'none'],
      default: 'dark',
    },
    position: {
      kind: 'enum',
      required: false,
      values: ['fill', 'bottom', 'top'],
      default: 'fill',
    },
    align: {
      kind: 'enum',
      required: false,
      values: ['start', 'center', 'end'],
      default: 'end',
    },
  },
  platforms: {ios: [], android: []},
  projections: {scrim: {dark: 'dark', light: 'light', none: 'false'}},
  webOnly: ['xstyle', 'className', 'style', 'ref'],
  divergesFromUpstream: [],
  typeOverrides: [],
};
