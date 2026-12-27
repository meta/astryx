// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for Theme (rn-library.md section 4; A §1.2). Its contract is the `.contract.ts` beside it.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'Theme',
  /** No view of its own; `id`/`isHidden` land on the boundary View it renders only when they are given. */
  baseTarget: 'root',
  slots: {children: 'content'},
  sameMeaning: {children: "the component's content, as on the web"},
  /** core `DefinedTheme` is a runtime defineTheme() object; RN takes a build-time generated ThemeDefinition. */
  typeOverrides: {theme: 'ThemeDefinition'},
  /** A whole generated theme has no portable record form; the contract imports the generated type. */
  typeImports: {ThemeDefinition: 'theme/generated/Tokens'},
};
