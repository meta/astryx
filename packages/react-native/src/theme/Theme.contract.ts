// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/theme/Theme.doc.mjs) with this library's additions (./Theme.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here: none
// diverges from upstream: none
// type overrides:
//   theme (doc type replaced by `ThemeDefinition`, DECISIONS A5)
// checkContract warnings: none
// library types, imported:
//   ThemeDefinition (src/theme/generated/Tokens)
// forwarded handle: none
// Base props attach to the root.
import type * as React from 'react';
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';
import type {ThemeDefinition} from '../theme/generated/Tokens';

/** Theme core contract: shared by iOS and Android. */
export interface ThemeCoreProps extends AstryxSharedBaseProps {
  /** Theme object to apply. Prefer built theme objects for static production themes; use runtime `defineTheme()` for dynamic themes. Its `motion` can set `tempo` (0.75–1.5) and `character` (`'crisp' | 'standard' | 'expressive'`). */
  theme: ThemeDefinition;
  /** Color mode. System takes the page’s light or dark scheme: reset.css makes it the reader’s preference, and the page or its host can set the root’s scheme itself. */
  mode?: 'light' | 'dark' | 'system';
  /** Content to render with the theme. */
  children: React.ReactNode;
}

export const THEME_CONTRACT: ContractData = {
  name: 'Theme',
  baseTarget: 'root',
  core: {
    theme: {kind: 'named', required: true},
    mode: {
      kind: 'enum',
      required: false,
      values: ['light', 'dark', 'system'],
      default: 'system',
    },
    children: {kind: 'content', required: true},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: [],
  divergesFromUpstream: [],
  typeOverrides: ['theme'],
};
