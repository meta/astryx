// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for SyntaxTheme (rn-library.md section 4; A §1.2). Its contract is the `.contract.ts` beside it.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'SyntaxTheme',
  /** No view of its own; `id`/`isHidden` land on the boundary View it renders only when they are given. */
  baseTarget: 'root',
  slots: {children: 'content'},
  sameMeaning: {children: "the component's content, as on the web"},
  /** core's `SyntaxTheme` type is named `SyntaxThemeDefinition` here so the type does not shadow the component. */
  typeOverrides: {theme: 'SyntaxThemeDefinition'},
  /** Token values are one colour or a `[light, dark]` pair, which no portable record expresses; imported. */
  typeImports: {SyntaxThemeDefinition: 'theme/syntaxTypes'},
};
