// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file Heading.tsx
 * @input Uses React, HTMLAttributes, ReactNode
 * @output Exports Heading component, HeadingProps, HeadingLevel types
 * @position Core implementation; lives in own Heading/ dir, re-exported by Text/
 *
 * SYNC: When modified, update these files to stay in sync:
 * - /packages/core/src/Text/Heading.doc.mjs (props table, theming target)
 * - /packages/core/src/Text/Text.doc.mjs (shared truncation and tooltip guidance)
 * - /packages/core/src/Heading/Heading.test.tsx (tests for new/changed behavior)
 * - /packages/core/src/Heading/index.ts (exports if types change)
 * - /packages/core/src/Text/index.ts (re-exports if types change)
 * - /apps/storybook/stories/Heading.stories.tsx (storybook stories)
 * - /packages/cli/assets/templates/blocks/components/Heading/ (showcase blocks)
 * - /packages/cli/assets/templates/blocks/components/Text/ (showcase blocks)
 */

import {useRef, type ReactNode} from 'react';
import * as stylex from '@stylexjs/stylex';
import type {
  TextColor,
  TextDisplay,
  TextJustify,
  WordBreak,
  TextWrap,
  TextWeight,
} from '../theme/types';
import {
  colorStyles,
  sizeByLevelStyles,
  sizeByTypeStyles,
  defaultWeightByTypeStyles,
  weightStyles,
  displayStyles,
  justifyStyles,
  truncationStyles,
  wordBreakStyles,
  textWrapStyles,
  capsizeStyles,
  decorationStyles,
  truncationTooltipStyles,
} from '../Text/text.stylex';
import {useTruncation} from '../Text/useTruncation';
import {
  TruncationTooltip,
  useTruncationTooltipInterest,
} from '../Text/TruncationTooltip';
import {composeEventHandlers} from '../utils/composeEventHandlers';
import {resolveStyleColor} from '../Text/Text';
import type {LayerPlacement} from '../Layer';
import {mergeProps} from '../utils/mergeProps';
import {useMergedRefs} from '../hooks/useMergedRefs';
import {useDevWarning} from '../hooks/useDevWarning';
import type {BaseProps} from '../BaseProps';
import {themeProps} from '../utils/themeProps';
import {cutLabelDirection, cutLabelStyles} from '../utils/cutLabelDirection';
import type {HeadingTypeMap} from './index';

/**
 * Heading level (1-6). Determines both visual styling and semantic HTML element.
 */
export type HeadingLevel = 1 | 2 | 3 | 4 | 5 | 6;

/**
 * Display type variants for headings. Applies display-scale sizing
 * (larger, lighter) while preserving the semantic heading element.
 */
export type HeadingType = keyof HeadingTypeMap;

type BuiltinHeadingType = 'display-1' | 'display-2' | 'display-3';

function isBuiltinHeadingType(type: HeadingType): type is BuiltinHeadingType {
  return type === 'display-1' || type === 'display-2' || type === 'display-3';
}

export interface HeadingProps extends Omit<
  BaseProps<HTMLHeadingElement>,
  'children'
> {
  /** Ref forwarded to the root element */
  ref?: React.Ref<HTMLHeadingElement>;
  /**
   * Heading level (1-6). Determines the semantic HTML element (h1–h6).
   * Also determines visual styling unless `type` is set.
   */
  level: HeadingLevel;

  /**
   * Display type variant. When set, overrides the visual styling from `level`
   * with display-scale sizing (larger, lighter weight, tighter line-height).
   * The `level` still determines the HTML element for accessibility.
   *
   * Use for hero banners, marketing headlines, and data callouts that need
   * heading semantics.
   *
   * @example
   * ```
   * <Heading level={1} type="display-1">Hero Title</Heading>
   * <Heading level={2} type="display-2">$1.2M Revenue</Heading>
   * ```
   */
  type?: HeadingType;

  /**
   * Explicit font-weight override. The active theme controls the numeric value
   * behind each name. When omitted, the selected visual type or heading level
   * supplies the default.
   */
  weight?: TextWeight;

  /**
   * Accessibility level override. When set, the `aria-level` will differ
   * from the visual `level`. Use this when the visual hierarchy doesn't
   * match the document outline (e.g., sidebar headings, reused components).
   *
   * @default Same as `level`
   *
   * @example
   * ```
   * <Heading level={2} accessibilityLevel={3}>Sidebar Section</Heading>
   * ```
   */
  accessibilityLevel?: HeadingLevel;

  /**
   * Text color.
   * @default 'primary'
   */
  color?: TextColor;

  /**
   * Display type. Headings default to block.
   * Note: Silently overridden to 'block' when maxLines > 0 or hasCapsize is true.
   * @default 'block'
   */
  display?: TextDisplay;

  /**
   * Maximum lines before truncation. 0 = no truncation.
   * When set, shows tooltip on hover if content is truncated.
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
   * Heading content
   */
  children: ReactNode;
}

const levelToTag = {
  1: 'h1',
  2: 'h2',
  3: 'h3',
  4: 'h4',
  5: 'h5',
  6: 'h6',
} as const;

/** The level a heading renders at when its `level` is missing or not 1–6. */
const FALLBACK_LEVEL = 2;

/** `level` as a number from 1 to 6, or the fallback level. */
function resolveLevel(level: unknown): HeadingLevel {
  const value =
    typeof level === 'number' || typeof level === 'string'
      ? Number(level)
      : Number.NaN;
  return Number.isInteger(value) && value >= 1 && value <= 6
    ? (value as HeadingLevel)
    : FALLBACK_LEVEL;
}

/**
 * Heading - Semantic heading component
 *
 * Renders headings with semantic HTML (h1-h6) and themed styling.
 *
 * @example
 * ```
 * <Heading level={1}>Page Title</Heading>
 * <Heading level={2}>Section</Heading>
 * <Heading level={2} accessibilityLevel={3}>Sidebar Section</Heading>
 * <Heading level={1} type="display-1">Hero Title</Heading>
 * <Heading level={2} type="display-2">$1.2M Revenue</Heading>
 * <Heading level={2} maxLines={1}>Very Long Section Title...</Heading>
 * <Heading level={3} color="secondary">Muted Heading</Heading>
 * ```
 */
export function Heading({
  level: requestedLevel,
  type,
  weight,
  accessibilityLevel,
  color = 'primary',
  display = 'block',
  maxLines = 0,
  hasTruncateTooltip = true,
  wordBreak,
  textWrap,
  justify = 'start',
  hasCapsize = false,
  hasStrikethrough = false,
  xstyle,
  className,
  style,
  children,
  ref,
  ...props
}: HeadingProps) {
  // JavaScript callers and generated pages can omit `level`. The heading still
  // renders, with a section heading's element and scale, instead of crashing.
  const level = resolveLevel(requestedLevel);
  useDevWarning(
    'Heading',
    `level must be 1, 2, 3, 4, 5 or 6, but it is ${typeof requestedLevel === 'string' ? JSON.stringify(requestedLevel) : String(requestedLevel)}. The heading renders as level ${level}. Pass the outline level, for example <Heading level={2}>.`,
    level !== requestedLevel,
  );
  const Component = levelToTag[level];

  // If accessibilityLevel differs from visual level, use aria-level
  const ariaProps =
    accessibilityLevel && accessibilityLevel !== level
      ? {'aria-level': accessibilityLevel}
      : {};

  // A single-line clamp does not wrap. If a caller restores wrapping,
  // lines break where a multi-line clamp breaks them.
  const resolvedWordBreak = wordBreak ?? 'break-word';

  // Resolve display - force block when maxLines > 0 or hasCapsize
  const resolvedDisplay = maxLines > 0 || hasCapsize ? 'block' : display;

  // A custom type receives its visual treatment from theme CSS. Keep the
  // semantic level's baseline until that CSS is available instead of indexing
  // the closed built-in StyleX maps with an unknown name.
  const builtinType = type && isBuiltinHeadingType(type) ? type : undefined;

  // Truncation detection. Only the tooltip reads the measured overflow, so
  // with the tooltip off the text is clipped by CSS alone and nothing is
  // measured or observed.
  const truncation = useTruncation({
    maxLines: hasTruncateTooltip === false ? 0 : maxLines,
  });

  // Tooltip for truncated text
  const tooltipPlacement: LayerPlacement =
    typeof hasTruncateTooltip === 'string' ? hasTruncateTooltip : 'above';
  const tooltipEnabled =
    maxLines > 0 && hasTruncateTooltip !== false && truncation.isTruncated;
  // Ref for the heading element (used as tooltip anchor)
  const headingRef = useRef<HTMLHeadingElement>(null);

  // The tooltip mounts on the first hover, tap or focus, not with the text.
  const tooltipInterest = useTruncationTooltipInterest(
    tooltipEnabled,
    undefined,
    headingRef,
  );

  // Keep the merged ref stable across rerenders.
  const mergedRef = useMergedRefs(ref, truncation.ref, headingRef);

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
          themeProps('heading', {
            level,
            color,
            type,
            weight,
          }),
          stylex.props(
            colorStyles[resolveStyleColor(color)],
            builtinType
              ? sizeByTypeStyles[builtinType]
              : sizeByLevelStyles[level],
            builtinType && defaultWeightByTypeStyles[builtinType],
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
            // User xstyle
            xstyle,
          ),
          className,
          {...style, ...inlineStyle},
        )}
        {...ariaProps}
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
        {children}
      </Component>
      {tooltipEnabled && tooltipInterest.isWanted && (
        <TruncationTooltip
          anchorRef={headingRef}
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

Heading.displayName = 'Heading';
