// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/List/internal/context.ts
 * @input List's density, dividers and resolved edge
 * @output ListContext: what each ListItem reads from its List (density, dividers, the inline offset of its row)
 * @position Private to the List group (B14). Outside a List a ListItem uses core's defaults (balanced, no dividers,
 *   padded).
 */
import React from 'react';
import type {ListCoreProps} from '../List.contract';
import type {ListSeparatorInset} from './separator';

export type ListDensity = NonNullable<ListCoreProps['density']>;
export type ListEdge = NonNullable<ListCoreProps['edge']>;

export interface ListContextValue {
  readonly density: ListDensity;
  readonly hasDividers: boolean;
  /** dp each row (and its divider) moves outward on both inline edges; negative values pull it in. */
  readonly inlineOffset: number;
  /** Rows are square (core ListItem: `borderRadius: 0` with dividers and at `edge="bleed"`): the list owns the shape. */
  readonly squareRows: boolean;
  /** Where each divider starts (library addition): across the row, at the row's text, or none. */
  readonly separatorInset: ListSeparatorInset;
  /** The dividers' colour (library addition): the theme's separator (`auto`: borderEmphasized in dark) or the plain border (`border`). */
  readonly separatorColor: 'auto' | 'border';
  /** Rows stand apart by core's list gap (no dividers, not an inset-grouped card, which owns the rows' corners). */
  readonly rowGaps: boolean;
  /** The rows' minimum height at the default text size (List `rowMinHeight`, raised to the touch target; else iOS insetGrouped's 52 pt, iOS 26 Settings), else null. */
  readonly rowMinHeight: number | null;
}

export const ListContext = React.createContext<ListContextValue | null>(null);
ListContext.displayName = 'AstryxListContext';

export function useListContext(): ListContextValue | null {
  return React.useContext(ListContext);
}

/** dp a row moves outward for `edge`: flush pulls the row padding back (and the list clips); outset/bleed reach into
 *  the container's padding (outset by the row padding, at most the container's; bleed by all of it). */
export function inlineOffsetFor(
  edge: ListEdge,
  rowPadding: number,
  containerPadding: number | null,
): number {
  if (edge === 'flush') {
    return rowPadding;
  }
  if (containerPadding === null) {
    return 0;
  }
  if (edge === 'outset') {
    return Math.min(rowPadding, containerPadding);
  }
  if (edge === 'bleed') {
    return containerPadding;
  }
  return 0;
}
