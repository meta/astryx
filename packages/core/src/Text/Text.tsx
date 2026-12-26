// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file Text.tsx
 * @input Uses React, HTMLAttributes, ReactNode
 * @output Exports Text component, TextProps, TextType, TextSize types, and
 *   cutLabelDirection and cutLabelStyles, which Heading shares
 * @position Core implementation; consumed by index.ts, tested by Text.test.tsx
 *
 * SYNC: When modified, update these files to stay in sync:
 * - /packages/core/src/Text/Text.doc.mjs (props table, features, implementation notes)
 * - /packages/core/src/Text/Text.test.tsx (tests for new/changed behavior)
 * - /packages/core/src/Text/index.ts (exports if types change)
 * - /apps/storybook/stories/Text.stories.tsx (storybook stories)
 * - /packages/cli/assets/templates/blocks/components/Text/ (showcase blocks)
 */

import {use, useRef, type ReactNode} from 'react';
import * as stylex from '@stylexjs/stylex';
import type {
  TextType,
  BuiltinTextType,
  TextSize,
  TextColor,
  BuiltinTextColor,
  TextWeight,
  TextDisplay,
  TextJustify,
  WordBreak,
  TextWrap,
} from '../theme/types';
import {
  colorStyles,
  defaultWeightByTypeStyles,
  sizeStyles,
  sizeByTypeStyles,
  weightStyles,
  displayStyles,
  justifyStyles,
  truncationStyles,
  wordBreakStyles,
  textWrapStyles,
  capsizeStyles,
  decorationStyles,
  tabularNumbersStyle,
  truncationTooltipStyles,
} from './text.stylex';
import {useTruncationMeasure} from './useTruncation';
import {
  TruncationTooltip,
  useTruncationTooltipInterest,
} from './TruncationTooltip';
import {composeEventHandlers} from '../utils/composeEventHandlers';
import type {LayerPlacement} from '../Layer';
import {mergeProps} from '../utils/mergeProps';
import {useMergedRefs} from '../hooks/useMergedRefs';
import type {BaseProps} from '../BaseProps';
import {themeProps} from '../utils/themeProps';
import {
  TextClampContext,
  TextMeasureOnInterestContext,
} from './textClampContext';

export type {TextType, TextSize};

export interface TextProps extends Omit<BaseProps, 'children'> {
  /** Ref forwarded to the root element */
  ref?: React.Ref<HTMLElement>;
  /**
   * Semantic text type. Determines size, weight, and line-height from theme.
   * @default 'body'
   */
  type?: TextType;

  /**
   * Explicit font size override. When set, overrides the size from `type`
   * but preserves other type properties (font-family, default color).
   *
   * ⚠️ Lint rule: Prefer using `type` alone. Use `size` only for custom
   * UI elements that need explicit size control (metrics, callouts).
   */
  size?: TextSize;

  /**
   * Text color. Defaults vary by type:
   * - 'supporting' → 'secondary'
   * - others → 'primary'
   */
  color?: TextColor;

  /**
   * Font weight override.
   */
  weight?: TextWeight;

  /**
   * Display type. Text defaults to inline.
   * Note: Overridden when hasCapsize is true or maxLines > 0. hasCapsize renders
   * 'block'; otherwise maxLines above 1 renders a line-clamp box and
   * maxLines={1} renders 'block'.
   * @default 'inline'
   */
  display?: TextDisplay;

  /**
   * Maximum lines before truncation. 0 = no truncation.
   * When the content is cut off and hasTruncateTooltip is not false, a tooltip
   * shows the full text on hover or tap.
   * @default 0
   */
  maxLines?: number;

  /**
   * Control tooltip behavior for truncated text.
   * - `true` (default when maxLines > 0): show tooltip at default position
   * - `false`: disable tooltip
   * - Position value: show tooltip at specific position
   * @default true
   */
  hasTruncateTooltip?: boolean | LayerPlacement;

  /**
   * Word break behavior for truncated text.
   * @default 'break-word'
   */
  wordBreak?: WordBreak;

  /**
   * Text wrapping behavior.
   */
  textWrap?: TextWrap;

  /**
   * Text alignment (justification). Uses logical values (start/end)
   * for i18n/RTL compatibility.
   * @default 'start'
   */
  justify?: TextJustify;

  /**
   * Enable optical alignment (text-box-trim).
   * Forces block display.
   * @default false
   */
  hasCapsize?: boolean;

  /**
   * Strikethrough decoration.
   * @default false
   */
  hasStrikethrough?: boolean;

  /**
   * Use tabular (monospace) numbers for alignment.
   * @default false
   */
  hasTabularNumbers?: boolean;

  /**
   * Text content
   */
  children: ReactNode;

  /**
   * HTML element to render.
   * Includes h1-h3 for display types that need heading semantics.
   * @default 'span'
   */
  as?: 'span' | 'p' | 'div' | 'label' | 'h1' | 'h2' | 'h3';
}

// Default color by text type — custom types fall back to 'primary'
// The blocks of the right-to-left scripts and the two supplementary
// right-to-left ranges. On every assigned letter this test agrees with the
// full classifier (firstStrongDirection.ts).
const RIGHT_TO_LEFT =
  /[\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFC\u{10800}-\u{10FFF}\u{1E800}-\u{1EFFF}]/u;

// Built at runtime: a source build may rewrite a regular expression literal
// with a Unicode property escape.
const LETTER = new RegExp(String.raw`\p{Letter}`, 'u');

/**
 * The direction of a one-line Text or Heading label, decided by its letters.
 * The element's own direction decides which end the ellipsis cuts. Letters
 * that are all left-to-right give `ltr`, so a Latin label keeps its start on
 * a right-to-left page ("Mon…"). Letters that are all right-to-left give
 * `rtl`, so a Hebrew or Arabic label keeps its start on a left-to-right page.
 * A label with no letter, text with letters of both directions, and a rich
 * node take no direction and follow the page.
 */
export function cutLabelDirection(content: ReactNode): {dir?: 'ltr' | 'rtl'} {
  if (typeof content !== 'string' && typeof content !== 'number') {
    return {};
  }
  let hasRightToLeft = false;
  let hasLeftToRight = false;
  for (const character of String(content)) {
    if (!LETTER.test(character)) {
      continue;
    }
    if (RIGHT_TO_LEFT.test(character)) {
      hasRightToLeft = true;
    } else {
      hasLeftToRight = true;
    }
  }
  if (hasRightToLeft === hasLeftToRight) {
    return {};
  }
  return {dir: hasRightToLeft ? 'rtl' : 'ltr'};
}

/**
 * For a Text or Heading that takes `cutLabelDirection`. Put `pageAlign` beside
 * the `dir` so the element keeps the page's alignment.
 */
export const cutLabelStyles = stylex.create({
  pageAlign: {
    textAlign: stylex.firstThatWorks('match-parent', '-webkit-match-parent'),
  },
});

const defaultColorByType: Record<string, TextColor> = {
  body: 'primary',
  large: 'primary',
  label: 'primary',
  supporting: 'secondary',
  code: 'primary',
  'display-1': 'primary',
  'display-2': 'primary',
  'display-3': 'primary',
  inherit: 'inherit',
};

/**
 * Resolve the StyleX style key for a text type.
 * Custom (theme-defined) types fall back to 'body' for baseline StyleX styles;
 * their visual treatment comes from theme CSS overrides (.astryx-text.<type>).
 */
function resolveStyleType(type: TextType): BuiltinTextType {
  if (type in sizeByTypeStyles) {
    return type;
  }
  return 'body';
}

/**
 * Resolve the StyleX baseline color. Built-in colors map to their own color
 * style; custom (theme-defined) colors fall back to the `primary` baseline —
 * their actual color comes from theme CSS (`.astryx-text.<color>` /
 * `.astryx-heading.<color>`), which the rendered `color` class targets.
 *
 * Exported so Heading applies the same custom-color fallback as Text.
 */
export function resolveStyleColor(color: TextColor): BuiltinTextColor {
  // The `in` guard is a runtime check for consumer-augmented custom colors
  // (which widen `TextColor` beyond the built-ins via TextColorMap); within
  // core the two types coincide, so no cast is needed.
  if (color in colorStyles) {
    return color;
  }
  return 'primary';
}

/**
 * Semantic text component. Renders text with type-based styling from the theme.
 *
 * @example
 * ```
 * <Text type="body">Body text</Text>
 * <Text type="large">Large body text</Text>
 * <Text type="label">Form label</Text>
 * <Text type="supporting">Helper text</Text>
 * <Text type="code">{'const x = 1;'}</Text>
 * <Text type="display-1" as="h1">Hero Title</Text>
 * <Text type="display-2">$1.2M Revenue</Text>
 * <Text type="body" maxLines={2}>Clamped text</Text>
 * ```
 */
export function Text({
  type = 'body',
  size,
  color,
  weight,
  display = 'inline',
  maxLines = 0,
  hasTruncateTooltip = true,
  wordBreak,
  textWrap,
  justify = 'start',
  hasCapsize = false,
  hasStrikethrough = false,
  hasTabularNumbers = false,
  xstyle,
  className,
  style,
  as: Component = 'span',
  children,
  ref,
  ...props
}: TextProps) {
  // Resolve color with type-based default
  const resolvedColor = color ?? defaultColorByType[type] ?? 'primary';

  // Resolve style type — custom types fall back to 'body' for StyleX baseline
  const styleType = resolveStyleType(type);

  // Resolve style color — custom colors fall back to 'primary' for StyleX
  // baseline; the real color comes from theme CSS via the rendered `color`
  // class (see themeProps below).
  const styleColor = resolveStyleColor(resolvedColor);

  // A single-line clamp does not wrap. If a caller restores wrapping,
  // lines break where a multi-line clamp breaks them.
  const resolvedWordBreak = wordBreak ?? 'break-word';

  // Resolve display - force block when maxLines > 0 or hasCapsize
  const resolvedDisplay = maxLines > 0 || hasCapsize ? 'block' : display;

  // A Table's default cells mount many texts at once. Text in them measures at
  // each hover, tap or focus, not at mount.
  const measuresOnInterest =
    use(TextMeasureOnInterestContext) &&
    maxLines > 0 &&
    hasTruncateTooltip !== false;

  // Truncation detection. Only the tooltip reads the measured overflow, so
  // with the tooltip off the text is clipped by CSS alone and nothing is
  // measured or observed.
  const truncation = useTruncationMeasure({
    maxLines: hasTruncateTooltip === false ? 0 : maxLines,
    measuresOnInterest,
  });

  // Ref for the text element (used as tooltip anchor)
  const textRef = useRef<HTMLElement>(null);

  // Tooltip for truncated text
  const tooltipPlacement: LayerPlacement =
    typeof hasTruncateTooltip === 'string' ? hasTruncateTooltip : 'above';
  const tooltipEnabled =
    maxLines > 0 && hasTruncateTooltip !== false && truncation.isTruncated;
  // The tooltip mounts on the first hover, tap or focus, not with the text.
  const tooltipInterest = useTruncationTooltipInterest(
    tooltipEnabled,
    truncation.measure,
    textRef,
  );

  // Keep the merged ref stable across rerenders.
  const mergedRef = useMergedRefs(ref, truncation.ref, textRef);
  const isInClampedText = use(TextClampContext);
  // A capsize block removes a multi-line clamp.
  const isClamped = maxLines === 1 || (maxLines > 1 && !hasCapsize);

  // Build inline style for -webkit-line-clamp (dynamic value)
  const inlineStyle = maxLines > 1 ? {WebkitLineClamp: maxLines} : undefined;

  // One line's ellipsis cuts at the element's end. Plain text in one script
  // takes its own direction, so the cut keeps its start; a label with no
  // letter takes none. A multi-line clamp
  // keeps the start on any page. End-aligned text keeps the page's direction:
  // its own would move it to the other edge. A caller's own dir wins.
  const cutDirection =
    maxLines === 1 && justify !== 'end' && props.dir == null
      ? cutLabelDirection(children).dir
      : undefined;

  return (
    <>
      <Component
        ref={mergedRef}
        {...mergeProps(
          themeProps('text', {type, size, color: resolvedColor}),
          stylex.props(
            colorStyles[styleColor],
            sizeByTypeStyles[styleType],
            size && sizeStyles[size],
            defaultWeightByTypeStyles[styleType],
            weight && weightStyles[weight],
            // Display: use truncation styles when maxLines > 0
            maxLines === 1
              ? truncationStyles.singleLine
              : maxLines > 1
                ? truncationStyles.multiLine
                : displayStyles[resolvedDisplay],
            // Word break when truncating
            maxLines > 0 && wordBreakStyles[resolvedWordBreak],
            // Text wrap
            textWrap && textWrapStyles[textWrap],
            // Justify (text alignment)
            // The page's alignment, unless the text sets its own.
            cutDirection != null && cutLabelStyles.pageAlign,
            justify !== 'start' && justifyStyles[justify],
            // Capsize
            hasCapsize && capsizeStyles.enabled,
            // Decorations
            hasStrikethrough && decorationStyles.strikethrough,
            hasTabularNumbers && tabularNumbersStyle.enabled,
            // User xstyle
            xstyle,
          ),
          className,
          {...style, ...inlineStyle},
        )}
        {...props}
        // After the caller's props, so a forwarded `dir={undefined}` keeps the
        // cut direction. A caller's own `dir` still wins.
        dir={props.dir ?? cutDirection}
        onPointerMove={composeEventHandlers(
          tooltipInterest.onPointerMove,
          props.onPointerMove,
        )}
        onPointerLeave={composeEventHandlers(
          tooltipInterest.onPointerLeave,
          props.onPointerLeave,
        )}
        onPointerDown={composeEventHandlers(
          tooltipInterest.onPointerDown,
          props.onPointerDown,
        )}
        onFocus={composeEventHandlers(tooltipInterest.onFocus, props.onFocus)}
        onBlur={composeEventHandlers(tooltipInterest.onBlur, props.onBlur)}>
        {/* Always mounted, so a change of maxLines keeps every child mounted. */}
        <TextClampContext value={isClamped || isInClampedText}>
          {children}
        </TextClampContext>
      </Component>
      {tooltipEnabled && tooltipInterest.isWanted && (
        <TruncationTooltip
          anchorRef={textRef}
          content={
            <span {...stylex.props(truncationTooltipStyles.content)}>
              {truncation.fullText}
            </span>
          }
          placement={tooltipPlacement}
          interest={tooltipInterest}
        />
      )}
    </>
  );
}

Text.displayName = 'Text';
