// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file SectionFrame.tsx
 * @input Uses container utility, StyleX, Section's props
 * @output Exports SectionFrame, Section's render without its scroll region
 * @position Internal. Section renders it with the scroll region; Toolbar and
 *   the Selector sheet render it directly, so their bundles carry no scroll
 *   region code.
 *
 * SYNC: When modified, update these files to stay in sync:
 * - /packages/core/src/Section/Section.tsx
 */

import type {ReactNode} from 'react';
import * as stylex from '@stylexjs/stylex';
import {colorVars} from '../theme/tokens.stylex';
import {container} from '../Layout/container.stylex';
import type {SpacingToken} from '../Layout/container.stylex';
import {
  paddingStyles,
  paddingInlineStyles,
  paddingInlineStartStyles,
  paddingInlineEndStyles,
  paddingBlockStyles,
  paddingBlockStartStyles,
  paddingBlockEndStyles,
  containerPaddingInlineVarStyles,
  containerPaddingInlineStartVarStyles,
  containerPaddingInlineEndVarStyles,
  containerPaddingBlockStartVarStyles,
  containerPaddingBlockEndVarStyles,
  sectionPaddingPropagationStyles,
  spacingStepToToken,
} from '../Layout/padding.stylex';
import type {SizeValue} from '../utils/types';
import {mergeProps} from '../utils/mergeProps';
import {themeProps} from '../utils/themeProps';
import type {SectionProps} from './Section';

const variantStyles = stylex.create({
  section: {
    backgroundColor: colorVars['--color-background-surface'],
  },
  transparent: {
    backgroundColor: 'transparent',
  },
  muted: {
    backgroundColor: colorVars['--color-background-muted'],
  },
});

// Styles for escaping parent container padding when nested
const nestedStyles = stylex.create({
  // Outer wrapper escapes parent's container padding
  outer: {
    // Escape horizontal padding using directional vars with shorthand fallback
    marginInlineStart: 'calc(-1 * var(--container-padding-inline-start, 0px))',
    marginInlineEnd: 'calc(-1 * var(--container-padding-inline-end, 0px))',
    // Escape top padding only if first child
    marginTop: {
      default: null,
      ':first-child': 'calc(-1 * var(--container-padding-block-start, 0px))',
    },
    // Escape bottom padding only if last child
    marginBottom: {
      default: null,
      ':last-child': 'calc(-1 * var(--container-padding-block-end, 0px))',
    },
  },
  // Inner wrapper resets container padding for descendants
  inner: {
    '--container-padding-inline-start': '0px',
    '--container-padding-inline-end': '0px',
    '--container-padding-block-start': '0px',
    '--container-padding-block-end': '0px',
    height: '100%',
  },
});

// With `minHeight`, `height: 100%` resolves to the content height, so the
// wrapper becomes a column flex container and the painted container grows
// to the height the wrapper reaches. Only then: as a flex item, the painted
// container contains its children's margins and floats.
const minHeightFillStyles = stylex.create({
  outer: {
    display: 'flex',
    flexDirection: 'column',
  },
  inner: {
    flexGrow: 1,
    // When the wrapper's height is not definite, the painted container's
    // automatic minimum is its content height, which a caller's `max-height`
    // on the wrapper does not cap. A zero minimum lets that maximum cap it, so
    // taller content overflows instead of growing past the wrapper.
    minHeight: 0,
  },
});

// Divider styles for each side
const dividerStyles = stylex.create({
  top: {
    borderTopWidth: 1,
    borderTopStyle: 'solid',
    borderTopColor: colorVars['--color-border'],
  },
  bottom: {
    borderBottomWidth: 1,
    borderBottomStyle: 'solid',
    borderBottomColor: colorVars['--color-border'],
  },
  start: {
    borderInlineStartWidth: 1,
    borderInlineStartStyle: 'solid',
    borderInlineStartColor: colorVars['--color-border'],
  },
  end: {
    borderInlineEndWidth: 1,
    borderInlineEndStyle: 'solid',
    borderInlineEndColor: colorVars['--color-border'],
  },
});

const scrollableStyles = stylex.create({
  scrollable: {
    overflow: 'auto',
    // Sticky parts inside stick to this region's top (TableHeader).
    '--astryx-sticky-offset': '0px',
    '--astryx-app-shell-header-height': '0px',
  },
});

/**
 * "Resets" the min-width and min-height of the outer box as a flex item.
 *
 * Flex items have an implicit min size of auto, meaning they will never shrink
 * smaller than their contents. This reset lets a scrollable section be
 * constrained by its flex parent so its surface scrolls instead of growing.
 */
const minSizeResetStyles = stylex.create({
  reset: {
    minHeight: 0,
    minWidth: 0,
  },
});

// Dynamic styles for sizing props.
// One style per property: passing `null` for an unset prop would *remove* that
// property from an earlier style (StyleX null values are removal overrides,
// not no-ops), which would delete the flex min-size reset below.
const dynamicStyles = stylex.create({
  width: (value: SizeValue) => ({width: value}),
  height: (value: SizeValue) => ({height: value}),
  maxWidth: (value: SizeValue) => ({maxWidth: value}),
  minHeight: (value: SizeValue) => ({minHeight: value}),
});

export interface SectionFrameProps extends SectionProps {
  /**
   * Renders a scrollable section's painted surface. Without it, the surface
   * of a scrollable section is a plain `div`.
   */
  renderScrollSurface?: (
    surfaceProps: Record<string, unknown>,
    children: ReactNode,
  ) => ReactNode;
}

export function SectionFrame({
  variant = 'section',
  width,
  height,
  maxWidth,
  minHeight,
  children,
  dividers,
  padding,
  paddingInline,
  paddingInlineStart,
  paddingInlineEnd,
  paddingBlock,
  paddingBlockStart,
  paddingBlockEnd,
  isScrollable,
  renderScrollSurface,
  xstyle,
  className,
  style,
  ref,
  ...props
}: SectionFrameProps) {
  // When no explicit padding prop, use theme default (set via container tokens)
  const useThemeDefault = padding == null;
  const effectivePadding = padding ?? 4;
  const paddingToken = spacingStepToToken[effectivePadding] as SpacingToken;
  const fillsMinHeight = minHeight != null;

  // A flex item's automatic minimum size (`min-height: auto`) refuses to shrink
  // below its content, so a section inside a Stack would grow instead of
  // scrolling. Scroll containers reset it — but the scroll container here is
  // the INNER box, and the flex item is the OUTER one, so it needs the reset
  // explicitly.
  const needsMinSizeReset = isScrollable === true;

  // The OUTER box is the flex child: sizing belongs here.
  // The reset goes first so an explicit `minHeight` still wins over it.
  const outerStylex = stylex.props(
    nestedStyles.outer,
    needsMinSizeReset && minSizeResetStyles.reset,
    fillsMinHeight && minHeightFillStyles.outer,
    width != null && dynamicStyles.width(width),
    height != null && dynamicStyles.height(height),
    maxWidth != null && dynamicStyles.maxWidth(maxWidth),
    minHeight != null && dynamicStyles.minHeight(minHeight),
    xstyle,
  );

  const surfaceProps = mergeProps(
    themeProps('section', {variant}),
    stylex.props(
      nestedStyles.inner,
      fillsMinHeight && minHeightFillStyles.inner,
      ...container(
        useThemeDefault
          ? {useThemeDefault: 'section'}
          : {
              paddingInnerX: paddingToken,
              paddingInnerY: paddingToken,
              paddingOuterX: paddingToken,
              paddingOuterY: paddingToken,
            },
      ),
      !useThemeDefault &&
        effectivePadding !== 4 &&
        paddingStyles[effectivePadding],
      !useThemeDefault &&
        effectivePadding !== 4 &&
        containerPaddingInlineVarStyles[effectivePadding],
      !useThemeDefault &&
        effectivePadding !== 4 &&
        containerPaddingBlockStartVarStyles[effectivePadding],
      !useThemeDefault &&
        effectivePadding !== 4 &&
        containerPaddingBlockEndVarStyles[effectivePadding],
      !useThemeDefault && sectionPaddingPropagationStyles[effectivePadding],
      paddingInline != null && paddingInlineStyles[paddingInline],
      paddingInline != null && containerPaddingInlineVarStyles[paddingInline],
      paddingBlock != null && paddingBlockStyles[paddingBlock],
      paddingBlock != null && containerPaddingBlockStartVarStyles[paddingBlock],
      paddingBlock != null && containerPaddingBlockEndVarStyles[paddingBlock],
      // Per-edge overrides come last so they win over `paddingBlock`
      // and `padding` on their own edge. The matching container var is
      // updated alongside so bleed children (Table, Divider, nested
      // Section) compensate against the padding actually applied.
      paddingBlockStart != null && paddingBlockStartStyles[paddingBlockStart],
      paddingBlockStart != null &&
        containerPaddingBlockStartVarStyles[paddingBlockStart],
      paddingBlockEnd != null && paddingBlockEndStyles[paddingBlockEnd],
      paddingBlockEnd != null &&
        containerPaddingBlockEndVarStyles[paddingBlockEnd],
      paddingInlineStart != null &&
        paddingInlineStartStyles[paddingInlineStart],
      paddingInlineStart != null &&
        containerPaddingInlineStartVarStyles[paddingInlineStart],
      paddingInlineEnd != null && paddingInlineEndStyles[paddingInlineEnd],
      paddingInlineEnd != null &&
        containerPaddingInlineEndVarStyles[paddingInlineEnd],
      variantStyles[variant],
      dividers?.includes('top') && dividerStyles.top,
      dividers?.includes('bottom') && dividerStyles.bottom,
      dividers?.includes('start') && dividerStyles.start,
      dividers?.includes('end') && dividerStyles.end,
      // Overflow belongs on the INNER box: it is the painted surface
      // (background, dividers) and it owns the padding. Scrolling the
      // outer box would slide this box — background and dividers with
      // it — out of view, and push content past the bottom padding.
      isScrollable === true && scrollableStyles.scrollable,
    ),
  );

  // A scrolling section's role and name go to its scrolling surface, the
  // element a screen reader reaches, so the two always stay together.
  const {
    role,
    'aria-label': label,
    'aria-labelledby': labelledBy,
    ...outerProps
  } = props;
  const scrollSurface =
    isScrollable === true && renderScrollSurface != null
      ? renderScrollSurface(
          {
            ...surfaceProps,
            role,
            'aria-label': label,
            'aria-labelledby': labelledBy,
          },
          children,
        )
      : null;

  return (
    <div
      ref={ref as React.Ref<HTMLDivElement>}
      className={
        [outerStylex.className, className].filter(Boolean).join(' ') ||
        undefined
      }
      style={
        style && outerStylex.style
          ? {...outerStylex.style, ...style}
          : style || outerStylex.style
      }
      {...(scrollSurface != null ? outerProps : props)}>
      {scrollSurface ?? <div {...surfaceProps}>{children}</div>}
    </div>
  );
}
