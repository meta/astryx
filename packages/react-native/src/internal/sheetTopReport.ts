// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/internal/sheetTopReport.ts
 * @output `SheetTopReportContext`: where a bottom sheet reports its top (a window y) while it is open: the drawn sheet
 *   from its layout, the platform's native sheet from its stop's height once it is presented or moves to another stop
 * @position The opener of a sheet provides it (internal/sheetReveal) so the page can keep its field above the sheet. A
 *   modal surface clears it for its content (internal/pageScrollCleared), so a sheet inside reports to no opener outside.
 */
import React from 'react';

/** `top`: the sheet's top (a window y) while it is open; `null` as it closes, by any route. */
export const SheetTopReportContext = React.createContext<
  ((top: number | null) => void) | null
>(null);
SheetTopReportContext.displayName = 'AstryxSheetTopReportContext';
