// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/Item/internal/rowElement.ts
 * @input Whether an Item sits in a List row (ListItem, ListRowFrame)
 * @output RowElementContext / useIsRowElement: Item reads a static row (no press, link, hold or swipe) as one
 *   screen-reader element there
 * @position Providers: ListItem (its non-toggle Item), ListRowFrame; Item resets it for its own content. Internal: in no
 *   package entry.
 */
import React from 'react';

/**
 * A row read as one screen-reader stop: a List row (ListItem, ListRowFrame) tells its Item that a static row (no press,
 * link, hold or swipe) is one element — "title, subtitle, value" — as a UIKit cell and an Android list row read, instead
 * of one stop per text. Off by default: an Item an owner already wraps in its own element (a checkbox or radio option, a
 * tree row, a selector option, a toggle row) or uses outside a list keeps its parts. Item resets it for anything drawn
 * inside the row.
 */
export const RowElementContext = React.createContext(false);
RowElementContext.displayName = 'AstryxRowElementContext';

export function useIsRowElement(): boolean {
  return React.useContext(RowElementContext);
}
