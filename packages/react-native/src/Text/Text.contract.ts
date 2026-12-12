// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/Text/Text.doc.mjs) with this library's additions (./Text.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here:
//   display (CSS display; native layout places text by its container)
//   as ("as" is a Swift keyword)
//   hasTruncateTooltip (a union of different kinds has no Swift or Kotlin form)
//   wordBreak (CSS line breaking; native text breaks by platform rules)
//   textWrap (CSS text wrapping; native text wraps by platform rules)
//   hasCapsize (web text-box trimming of CSS line height)
//   xstyle (web styling input)
// diverges from upstream:
//   hasShrinkToFit (for a long single-word heading, a metric figure: the web shrinks no text; SwiftUI's .minimumScaleFactor can, so a line that must stay whole (with maxLines) shrinks to fit instead of cutting (React Native's shrink prop, set only through the platform layer))
//   minimumScale (The smallest share of the type size hasShrinkToFit may shrink to (SwiftUI minimumScaleFactor))
//   maxFontSizeMultiplier (an app's fixed-height rows: a mini player, a calendar disc: the web has no text-size setting to limit; React Native's own maxFontSizeMultiplier, passed on, with the line height kept to the limited size (React Native 0.88 Android limits only the font size))
//   color (for status text: core's Text colours stop at primary, secondary, disabled, placeholder and accent; a status line (a passed check, an overdue total) on the web takes a CSS colour, which React Native Text has no class for, so `color` also takes the status roles success, warning, error and info (the theme's textSuccess … textInfo tokens))
// library values added after core’s:
//   color (success, warning, error, info)
// library additions (core does not document them; offered on iOS and Android): hasShrinkToFit, minimumScale, maxFontSizeMultiplier
// type overrides: none
// checkContract warnings: none
// forwarded handle: none
// Base props attach to the root.
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';

/** Text core contract: shared by iOS and Android. */
export interface TextCoreProps extends AstryxSharedBaseProps {
  /** Semantic text type. Determines size, weight, and line-height from the theme. 'inherit' takes all three from the surrounding text instead. Themes may add custom types. Note: this prop is called `type`, not `variant`. */
  type?:
    | 'body'
    | 'large'
    | 'label'
    | 'supporting'
    | 'code'
    | 'display-1'
    | 'display-2'
    | 'display-3'
    | 'inherit';
  /** Text content. */
  children: string;
  /** Explicit font size override. Overrides the size from `type` but preserves other type properties. Prefer using `type` alone. */
  size?:
    | '4xs'
    | '3xs'
    | '2xs'
    | 'xsm'
    | 'sm'
    | 'base'
    | 'lg'
    | 'xl'
    | '2xl'
    | '3xl'
    | '4xl';
  /** Text color. Defaults to 'secondary' for the 'supporting' type, 'primary' for all others. Themes may add custom colors. */
  color?:
    | 'primary'
    | 'secondary'
    | 'disabled'
    | 'placeholder'
    | 'accent'
    | 'inherit'
    | 'success'
    | 'warning'
    | 'error'
    | 'info';
  /** Font weight override. */
  weight?: 'normal' | 'medium' | 'semibold' | 'bold';
  /** Maximum lines before truncation. 0 means no truncation. When set, shows a tooltip on hover if content is truncated. */
  maxLines?: number;
  /** Text alignment (justification). Uses logical values (start/end) for i18n/RTL compatibility. */
  justify?: 'start' | 'center' | 'end';
  /** Apply strikethrough text decoration. */
  hasStrikethrough?: boolean;
  /** Use tabular (monospace) numbers for aligned numeric data. */
  hasTabularNumbers?: boolean;
  /** Shrinks the words to fit in maxLines (1 when maxLines is 0) instead of cutting them with an ellipsis, down to minimumScale of the size. For a heading or figure that must stay whole; body text should wrap. */
  hasShrinkToFit?: boolean;
  /** The smallest share of the size hasShrinkToFit may shrink to, from 0.1 to 1. Default 0.6. */
  minimumScale?: number;
  /** The app's own limit on how far the text size grows these words (React Native's maxFontSizeMultiplier; 1 or more, smaller values are ignored). The line height grows with the limited size too. Default: the surrounding owner's limit, else none. The library sets no limit of its own. */
  maxFontSizeMultiplier?: number;
}

export const TEXT_CONTRACT: ContractData = {
  name: 'Text',
  baseTarget: 'root',
  core: {
    type: {
      kind: 'enum',
      required: false,
      values: [
        'body',
        'large',
        'label',
        'supporting',
        'code',
        'display-1',
        'display-2',
        'display-3',
        'inherit',
      ],
      default: 'body',
    },
    children: {kind: 'string', required: true},
    size: {
      kind: 'enum',
      required: false,
      values: [
        '4xs',
        '3xs',
        '2xs',
        'xsm',
        'sm',
        'base',
        'lg',
        'xl',
        '2xl',
        '3xl',
        '4xl',
      ],
    },
    color: {
      kind: 'enum',
      required: false,
      values: [
        'primary',
        'secondary',
        'disabled',
        'placeholder',
        'accent',
        'inherit',
        'success',
        'warning',
        'error',
        'info',
      ],
    },
    weight: {
      kind: 'enum',
      required: false,
      values: ['normal', 'medium', 'semibold', 'bold'],
    },
    maxLines: {kind: 'number', required: false, default: 0},
    justify: {
      kind: 'enum',
      required: false,
      values: ['start', 'center', 'end'],
      default: 'start',
    },
    hasStrikethrough: {kind: 'boolean', required: false, default: false},
    hasTabularNumbers: {kind: 'boolean', required: false, default: false},
    hasShrinkToFit: {kind: 'boolean', required: false},
    minimumScale: {kind: 'number', required: false},
    maxFontSizeMultiplier: {kind: 'number', required: false},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: [
    'display',
    'as',
    'hasTruncateTooltip',
    'wordBreak',
    'textWrap',
    'hasCapsize',
    'xstyle',
  ],
  divergesFromUpstream: [
    'hasShrinkToFit',
    'minimumScale',
    'maxFontSizeMultiplier',
    'color',
  ],
  typeOverrides: [],
};
