// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/Text/Heading.doc.mjs) with this library's additions (./Heading.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here:
//   display (CSS display; native layout places text by its container)
//   hasTruncateTooltip (a union of different kinds has no Swift or Kotlin form)
//   wordBreak (CSS line breaking; native text breaks by platform rules)
//   textWrap (CSS text wrapping; native text wraps by platform rules)
//   hasCapsize (web text-box trimming of CSS line height)
//   xstyle (web styling input)
//   className ("className" already means something else in web)
//   style (unsupported type "React.CSSProperties")
//   ref (web element reference)
// diverges from upstream: none
// type overrides: none
// checkContract warnings: none
// forwarded handle: none
// Base props attach to the root.
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';

/** Heading core contract: shared by iOS and Android. */
export interface HeadingCoreProps extends AstryxSharedBaseProps {
  /** Heading level. Determines the semantic HTML element (h1-h6) and the visual styling from the theme (unless `type` is set). */
  level: 1 | 2 | 3 | 4 | 5 | 6;
  /** Display type variant. Overrides the visual styling from `level` with display-scale sizing (larger, lighter weight, tighter line-height). Themes may add custom visual types. The `level` still determines the HTML element for accessibility. Use for hero banners, marketing headlines, and data callouts. */
  type?: 'display-1' | 'display-2' | 'display-3';
  /** Explicit font-weight override. Wins over the selected visual type or heading-level default. */
  weight?: 'normal' | 'medium' | 'semibold' | 'bold';
  /** Heading content. */
  children: string;
  /** Accessibility level override. When set and different from `level`, applies `aria-level` so the document outline differs from the visual style. */
  accessibilityLevel?: 1 | 2 | 3 | 4 | 5 | 6;
  /** Text color. Themes may add custom colors. */
  color?:
    'primary' | 'secondary' | 'disabled' | 'placeholder' | 'accent' | 'inherit';
  /** Maximum lines before truncation. 0 means no truncation. When set, shows a tooltip on hover if content is truncated. */
  maxLines?: number;
  /** Text alignment (justification). Uses logical values (start/end) for i18n/RTL compatibility. */
  justify?: 'start' | 'center' | 'end';
  /** Apply strikethrough text decoration. */
  hasStrikethrough?: boolean;
}

export const HEADING_CONTRACT: ContractData = {
  name: 'Heading',
  baseTarget: 'root',
  core: {
    level: {kind: 'numberEnum', required: true, values: [1, 2, 3, 4, 5, 6]},
    type: {
      kind: 'enum',
      required: false,
      values: ['display-1', 'display-2', 'display-3'],
    },
    weight: {
      kind: 'enum',
      required: false,
      values: ['normal', 'medium', 'semibold', 'bold'],
    },
    children: {kind: 'string', required: true},
    accessibilityLevel: {
      kind: 'numberEnum',
      required: false,
      values: [1, 2, 3, 4, 5, 6],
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
      ],
      default: 'primary',
    },
    maxLines: {kind: 'number', required: false, default: 0},
    justify: {
      kind: 'enum',
      required: false,
      values: ['start', 'center', 'end'],
      default: 'start',
    },
    hasStrikethrough: {kind: 'boolean', required: false, default: false},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: [
    'display',
    'hasTruncateTooltip',
    'wordBreak',
    'textWrap',
    'hasCapsize',
    'xstyle',
    'className',
    'style',
    'ref',
  ],
  divergesFromUpstream: [],
  typeOverrides: [],
};
