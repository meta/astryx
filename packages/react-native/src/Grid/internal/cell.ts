// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/Grid/internal/cell.ts
 * @input The span a GridSpan asks for
 * @output GridCellContext: each Grid cell lets the GridSpan inside it set the cell's column/row span
 * @position Grid wraps every child in a cell; a GridSpan registers its span with the cell it sits in (context, not
 *   cloning or inspecting children), so a GridSpan works when wrapped in another component too.
 */
import React from 'react';

export interface GridCellContextValue {
  /** Sets this cell's span; GridSpan calls it after layout and resets it on unmount. */
  setSpan(span: {columns: number; rows: number} | null): void;
  /** Whether the Grid's `align` lets a GridSpan grow to the row's height (unset or `stretch`). */
  readonly stretch: boolean;
}

export const GridCellContext = React.createContext<GridCellContextValue | null>(
  null,
);
GridCellContext.displayName = 'AstryxGridCellContext';
