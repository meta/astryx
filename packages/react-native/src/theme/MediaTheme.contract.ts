// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/theme/MediaTheme.doc.mjs) with this library's additions (./MediaTheme.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here: none
// diverges from upstream: none
// type overrides: none
// checkContract warnings: none
// forwarded handle: none
// Base props attach to the root.
import type * as React from 'react';
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';

/** MediaTheme core contract: shared by iOS and Android. */
export interface MediaThemeCoreProps extends AstryxSharedBaseProps {
  /** Surface luminance context: dark for content over dark backgrounds (light text, white-tinted interactions), light for content over light backgrounds (dark text, black-tinted interactions), auto to decide from the painted surface (no media context when the ambient text already reads on the surface at 3:1, otherwise the side that reads better), and off to turn it off explicitly. The element renders either way, so a surface can switch contexts without remounting children. */
  mode: 'dark' | 'light' | 'auto' | 'off';
  /** Which side auto uses when the surface cannot be measured: during SSR, on the first client frame, and whenever the backdrop is not knowable from CSS, most often a background-image, whose pixels need sampling (useImageMode) rather than a computed style. Ignored unless mode is auto. */
  fallback?: 'dark' | 'light';
  /** Content to render with inverted token context. Components inherit the correct colors automatically. */
  children: React.ReactNode;
}

export const MEDIA_THEME_CONTRACT: ContractData = {
  name: 'MediaTheme',
  baseTarget: 'root',
  core: {
    mode: {
      kind: 'enum',
      required: true,
      values: ['dark', 'light', 'auto', 'off'],
    },
    fallback: {
      kind: 'enum',
      required: false,
      values: ['dark', 'light'],
      default: 'dark',
    },
    children: {kind: 'content', required: true},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: [],
  divergesFromUpstream: [],
  typeOverrides: [],
};
