// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/BottomSheet/internal/footerRow.tsx
 * @input The sheet's `footer` content
 * @output The footer's children under a row StackContext
 * @position Used by every sheet footer (the native iOS sheet, the drawn sheet's keyboard-riding and resting footers).
 *   The footer is a row (BottomSheet.styles `body.footer`), and parts size themselves from the stack they read
 *   (Button `width="fill"`: flexGrow in a row, alignSelf stretch in a column; Layout regions; Divider). A plain row View
 *   publishes nothing, so a fill Button took the column placement — stretch on the row's cross axis — and drew at its
 *   intrinsic width at the leading edge. The footer publishes its
 *   direction, as Toolbar does. Padding is published as 0, so nothing bleeds past the footer's own inset.
 */
import React from 'react';
import {
  StackContext,
  type StackContextValue,
} from '../../Stack/internal/StackFrame';

export const SHEET_FOOTER_ROW: StackContextValue = {
  flow: 'row',
  alignItems: 'center',
  padding: {start: 0, end: 0, top: 0, bottom: 0},
};

export function SheetFooterRow({
  children,
}: {
  children: React.ReactNode;
}): React.JSX.Element {
  return (
    <StackContext.Provider value={SHEET_FOOTER_ROW}>
      {children}
    </StackContext.Provider>
  );
}
