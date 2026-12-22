// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/internal/itemTextInset.ts
 * @input An Item's text leading inset: its inline start padding, then each slot before the text and the gap after it
 * @output ItemTextInsetContext / useReportItemTextInset: a row frame that draws a separator inset to the text (List's
 *   `separatorInset="text"`, ListRowFrame) provides a reporter; the Item inside reports where its words start, in dp
 *   from its own leading edge (a logical distance, so the same number places the separator in LTR and RTL)
 * @position Library addition ahead of core (UIKit's `separatorInset` follows the cell's text the same way). Item
 *   reports; ListRowFrame (List/listRowFrame.tsx) provides. No provider, no report.
 */
import React from 'react';

export const ItemTextInsetContext = React.createContext<
  ((inset: number) => void) | null
>(null);
ItemTextInsetContext.displayName = 'AstryxItemTextInsetContext';

/** Reports `inset` to the nearest row frame before paint, and again whenever it changes. */
export function useReportItemTextInset(inset: number): void {
  const report = React.useContext(ItemTextInsetContext);
  React.useLayoutEffect(() => {
    report?.(inset);
  }, [report, inset]);
}

/** Whether a row frame wants the text inset (Item measures its start slots only then). */
export function useWantsItemTextInset(): boolean {
  return React.useContext(ItemTextInsetContext) !== null;
}
