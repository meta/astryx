// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Syntax-highlighting theme types (SyntaxTheme, rn-library.md section 3.3). The shape follows core's
 * `SyntaxThemeDefinition` (`@astryxdesign/core/theme/syntax`): fourteen semantic colours, each one value
 * or a `[light, dark]` pair, plus optional diff colours. Values are React Native colours (`#rrggbbaa`).
 */
import type {ColorValue} from './generated/Tokens';

export type SyntaxTokenKey =
  | 'keyword'
  | 'string'
  | 'comment'
  | 'number'
  | 'function'
  | 'type'
  | 'variable'
  | 'operator'
  | 'constant'
  | 'tag'
  | 'attribute'
  | 'property'
  | 'punctuation'
  | 'background';
export type DiffSyntaxTokenKey =
  'added' | 'removed' | 'diff-header' | 'added-marker' | 'removed-marker';
export type SyntaxTokenValue =
  ColorValue | readonly [light: ColorValue, dark: ColorValue];

export interface SyntaxThemeDefinition {
  readonly name: string;
  readonly tokens: {readonly [K in SyntaxTokenKey]: SyntaxTokenValue} & {
    readonly [K in DiffSyntaxTokenKey]?: SyntaxTokenValue;
  };
}

/** The resolved colours a code component paints with, for the current mode. */
export type SyntaxColors = {
  readonly [K in SyntaxTokenKey | DiffSyntaxTokenKey]: ColorValue;
};
