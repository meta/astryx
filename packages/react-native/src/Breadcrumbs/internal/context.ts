// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/Breadcrumbs/internal/context.ts
 * @input None (types and the context object)
 * @output BreadcrumbsContext: the trail's look (variant, separator), which step is current, which steps are folded
 *   into the overflow menu, and the registry the steps report to
 * @position Provided by Breadcrumbs, read by BreadcrumbItem. Private to the group; never exported.
 */
import React from 'react';
import type {IconName} from '../../icons/registry';

/** What a step tells its trail (for the auto-current rule and for its row in the overflow menu). */
export interface CrumbEntry {
  readonly label: string;
  readonly href: string | undefined;
  readonly startIcon: IconName | undefined;
  readonly isCurrent: boolean | undefined;
  readonly isActionable: boolean;
}

export interface BreadcrumbsContextValue {
  readonly variant: 'default' | 'supporting';
  readonly separator: React.ReactNode;
  /** Some step says `isCurrent` (then the last step is not current by default). */
  readonly hasExplicitCurrent: boolean;
  /** Positions folded into the overflow menu (drawn by the first step, after itself). */
  readonly collapsed: ReadonlySet<number>;
  /** Every middle step is folded and the trail still overflows: the last step may truncate. */
  readonly isSaturated: boolean;
  register(
    index: number,
    entry: CrumbEntry | null,
    onClick: (() => void) | undefined,
  ): void;
  /** A step's natural width (its separator included), from onLayout while it does not shrink. */
  reportWidth(index: number, width: number): void;
  /** The overflow menu, drawn by the first step after itself; null while nothing is folded. */
  readonly overflow: React.ReactNode;
}

export const BreadcrumbsContext =
  React.createContext<BreadcrumbsContextValue | null>(null);
BreadcrumbsContext.displayName = 'AstryxBreadcrumbsContext';

export function useBreadcrumbsContext(): BreadcrumbsContextValue | null {
  return React.useContext(BreadcrumbsContext);
}

export function sameEntry(a: CrumbEntry | undefined, b: CrumbEntry): boolean {
  return (
    a !== undefined &&
    a.label === b.label &&
    a.href === b.href &&
    a.startIcon === b.startIcon &&
    a.isCurrent === b.isCurrent &&
    a.isActionable === b.isActionable
  );
}

/**
 * Which middle steps to fold so the trail fits `available` (core keeps the first and the current end of a trail):
 * fold from the second step onward, the fewest that fit. Nothing folds before every step is measured.
 */
export function foldSteps(
  widths: ReadonlyArray<number | undefined>,
  available: number,
  menuWidth: number,
): {collapsed: number[]; isSaturated: boolean} {
  const count = widths.length;
  if (
    available <= 0 ||
    count === 0 ||
    widths.some(width => width === undefined)
  ) {
    return {collapsed: [], isSaturated: false};
  }
  const w = widths as number[];
  const total = w.reduce((sum, width) => sum + width, 0);
  if (total <= available) {
    return {collapsed: [], isSaturated: false};
  }
  if (count <= 2) {
    return {collapsed: [], isSaturated: true};
  }
  for (let last = 1; last <= count - 2; last++) {
    // slice-ok: an array of a trail's few step widths, not a string; summed in step order
    const shown =
      (w[0] ?? 0) +
      menuWidth +
      w.slice(last + 1).reduce((sum, width) => sum + width, 0);
    if (shown <= available) {
      return {collapsed: range(1, last), isSaturated: false};
    }
  }
  return {collapsed: range(1, count - 2), isSaturated: true};
}

function range(from: number, to: number): number[] {
  return Array.from({length: to - from + 1}, (_, i) => from + i);
}
