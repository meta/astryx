// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/MetadataList/internal/context.ts
 * @input MetadataList's resolved layout
 * @output MetadataListContext: how each MetadataListItem lays out its label and value
 * @position Private to the MetadataList group (B14). Outside a MetadataList an item uses core's vertical single-column
 *   defaults (label at the start).
 */
import React from 'react';

export interface MetadataListContextValue {
  readonly labelPosition: 'start' | 'top';
  /** dp; undefined uses the default label column. */
  readonly labelWidth: number | undefined;
  readonly orientation: 'vertical' | 'horizontal';
  /** Columns in a `multi` layout (1 otherwise). */
  readonly columnCount: number;
}

export const MetadataListContext =
  React.createContext<MetadataListContextValue | null>(null);
MetadataListContext.displayName = 'AstryxMetadataListContext';

export function useMetadataListContext(): MetadataListContextValue | null {
  return React.useContext(MetadataListContext);
}

/** core: `{position: 'start'}` for a vertical single column, `{position: 'top'}` for multi-column; horizontal always top. */
export function resolveLabelPosition(
  orientation: 'vertical' | 'horizontal',
  columns: 'single' | 'multi',
  position: 'start' | 'top' | undefined,
): 'start' | 'top' {
  if (orientation === 'horizontal') {
    return 'top';
  }
  return position ?? (columns === 'multi' ? 'top' : 'start');
}

/** How many columns of at least `minColumn` dp fit in `width` (at least 1). */
export function multiColumnCount(width: number, minColumn: number): number {
  if (width <= 0 || minColumn <= 0) {
    return 1;
  }
  return Math.max(1, Math.floor(width / minColumn));
}
