// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Sticky.tsx
 * @input Uses React, StyleX, CSS position: sticky
 * @output Exports Sticky component, StickyProps, StickyAxis and StickyInset types
 * @position Core implementation of sticky positioning component
 *
 * SYNC: When modified, update these files to stay in sync:
 * - /packages/core/src/Sticky/Sticky.doc.mjs
 * - /packages/core/src/Sticky/__tests__/Sticky.test.tsx
 * - /packages/core/src/index.ts
 * - /apps/storybook/stories/Sticky.stories.tsx
 * - /packages/cli/assets/templates/blocks/components/Sticky/ (showcase blocks)
 */

import * as stylex from '@stylexjs/stylex';
import {mergeProps} from '../utils/mergeProps';
import type {BaseProps} from '../BaseProps';

// =============================================================================
// StyleX Styles
// =============================================================================

const styles = stylex.create({
  sticky: {
    position: 'sticky',
  },
});

const dynamicStyles = stylex.create({
  insetInlineStart: (offset: number | string) => ({insetInlineStart: offset}),
  insetInlineEnd: (offset: number | string) => ({insetInlineEnd: offset}),
});

function cssLength(value: number | string): string {
  return typeof value === 'number' ? `${value}px` : value;
}

// =============================================================================
// Types
// =============================================================================

export type StickyAxis = 'block' | 'inline' | 'both';

/**
 * Distances the sticky element keeps from its container's edges. Numbers are
 * pixels; strings are CSS lengths.
 */
export interface StickyInset {
  /** Distance from the block-start edge. */
  blockStart?: number | string;
  /** Distance from the block-end edge. */
  blockEnd?: number | string;
  /** Distance from the inline-start edge. */
  inlineStart?: number | string;
  /** Distance from the inline-end edge. */
  inlineEnd?: number | string;
}

export interface StickyProps extends BaseProps<HTMLDivElement> {
  /**
   * The child element to stick to the nearest scroll container
   */
  children: React.ReactNode;

  /**
   * Logical axis or axes on which the element sticks.
   * - 'block': sticks on the block axis (default)
   * - 'inline': sticks on the inline axis
   * - 'both': sticks on both axes
   * @default 'block'
   */
  axis?: StickyAxis;

  /**
   * Edge distances for the axes in `axis`. An axis with no edge set here keeps
   * the element at that axis's start edge at 0.
   */
  inset?: StickyInset;

  /**
   * Whether the sticky effect is enabled
   * @default true
   */
  isEnabled?: boolean;

  /**
   * Custom className applied to the root element
   */
  className?: string;

  /**
   * Additional inline styles
   */
  style?: React.CSSProperties;

  /**
   * Ref forwarded to the root element
   */
  ref?: React.Ref<HTMLDivElement>;

  /**
   * Test ID for the root element
   */
  'data-testid'?: string;
}

// =============================================================================
// Component
// =============================================================================

/**
 * Keeps an element at an edge of its nearest scroll container while that
 * container scrolls.
 *
 * StyleX styles passed through `xstyle` can customize the root element.
 *
 * @example
 * ```
 * <Sticky axis="block" inset={{blockStart: 0}}>
 *   <Header />
 * </Sticky>
 *
 * <Sticky axis="both" inset={{blockStart: 64, inlineStart: 24}}>
 *   <Sidebar />
 * </Sticky>
 *
 * <Sticky isEnabled={false}>
 *   <AdBanner />
 * </Sticky>
 * ```
 */
export function Sticky({
  children,
  axis = 'block',
  inset,
  isEnabled = true,
  className,
  style,
  xstyle,
  ref,
  'data-testid': testId,
  ...restProps
}: StickyProps) {
  const onBlockAxis = axis === 'block' || axis === 'both';
  const onInlineAxis = axis === 'inline' || axis === 'both';
  const hasBlockEdge = inset?.blockStart != null || inset?.blockEnd != null;
  const hasInlineEdge = inset?.inlineStart != null || inset?.inlineEnd != null;
  // StyleX lowers insetBlockStart/insetBlockEnd to top/bottom, which are the
  // wrong edges in a vertical writing mode, so the block edges are inline
  // logical properties.
  const blockEdgeStyle: React.CSSProperties = {};
  if (isEnabled && onBlockAxis) {
    blockEdgeStyle.insetBlockStart =
      inset?.blockStart != null
        ? cssLength(inset.blockStart)
        : hasBlockEdge
          ? undefined
          : '0px';
    if (inset?.blockEnd != null) {
      blockEdgeStyle.insetBlockEnd = cssLength(inset.blockEnd);
    }
  }
  const inlineEdgeStyles = [
    inset?.inlineStart != null
      ? dynamicStyles.insetInlineStart(inset.inlineStart)
      : null,
    inset?.inlineEnd != null
      ? dynamicStyles.insetInlineEnd(inset.inlineEnd)
      : null,
  ];

  const stickyStylexProps = stylex.props(
    isEnabled ? styles.sticky : null,
    isEnabled && onInlineAxis
      ? hasInlineEdge
        ? inlineEdgeStyles
        : dynamicStyles.insetInlineStart(0)
      : null,
    xstyle,
  );

  return (
    <div
      ref={ref}
      data-testid={testId}
      {...mergeProps(stickyStylexProps, className, {
        ...blockEdgeStyle,
        ...style,
      })}
      {...restProps}>
      {children}
    </div>
  );
}

// =============================================================================
// Display Name
// =============================================================================

Sticky.displayName = 'Sticky';
