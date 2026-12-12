// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/internal/rowGroup.ts
 * @input Whether rows sit in a container that draws their shape: a divided or bleed List (core ListItem: `borderRadius: 0`
 *   with dividers and at `edge="bleed"`), or an app's inset-grouped card
 * @output RowGroupContext / RowGroup / useIsInRowGroup: Item reads it and draws a square row (its fills and the press
 *   fill reach the row's edges; the group's container clips its first and last rows), else the row keeps its own
 *   radius (`radius.element`)
 * @position Providers: ListItem (from List), an app's grouped-list container through RowGroup. SurfaceContent resets it
 *   to false, so a sheet or popover opened from a grouped row draws rows of its own shape.
 */
import React from 'react';

export const RowGroupContext = React.createContext(false);
RowGroupContext.displayName = 'AstryxRowGroupContext';

/** Rows inside draw square: the container around them owns the shape and clips them. */
export function RowGroup({
  children,
}: {
  children: React.ReactNode;
}): React.JSX.Element {
  return React.createElement(RowGroupContext.Provider, {value: true}, children);
}

export function useIsInRowGroup(): boolean {
  return React.useContext(RowGroupContext);
}

/**
 * A row's minimum height at the default text size set by its group (pt; grows with the text size like the table
 * density's floor), or null: iOS's inset-grouped table rows are 52 pt (iOS 26.2 Settings: a 53 pt pitch with the
 * hairline). Provided by ListItem in an insetGrouped List on iOS; Item reads it.
 */
export const RowMinHeightContext = React.createContext<number | null>(null);
RowMinHeightContext.displayName = 'AstryxRowMinHeightContext';

export function useRowMinHeight(): number | null {
  return React.useContext(RowMinHeightContext);
}
