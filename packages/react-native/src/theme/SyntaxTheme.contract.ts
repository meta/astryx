// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/theme/SyntaxTheme.doc.mjs) with this library's additions (./SyntaxTheme.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here: none
// diverges from upstream: none
// type overrides:
//   theme (doc type replaced by `SyntaxThemeDefinition`, DECISIONS A5)
// checkContract warnings: none
// library types, imported:
//   SyntaxThemeDefinition (src/theme/syntaxTypes)
// forwarded handle: none
// Base props attach to the root.
import type * as React from 'react';
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';
import type {SyntaxThemeDefinition} from '../theme/syntaxTypes';

/** SyntaxTheme core contract: shared by iOS and Android. */
export interface SyntaxThemeCoreProps extends AstryxSharedBaseProps {
  /** Syntax highlighting theme: a preset from @astryxdesign/core/theme/syntax or a custom theme created with defineSyntaxTheme(). */
  theme: SyntaxThemeDefinition;
  /** Content subtree. All CodeBlock components within will use this syntax theme. */
  children: React.ReactNode;
}

export const SYNTAX_THEME_CONTRACT: ContractData = {
  name: 'SyntaxTheme',
  baseTarget: 'root',
  core: {
    theme: {kind: 'named', required: true},
    children: {kind: 'content', required: true},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: [],
  divergesFromUpstream: [],
  typeOverrides: ['theme'],
};
