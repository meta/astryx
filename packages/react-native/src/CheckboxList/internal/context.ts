// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/CheckboxList/internal/context.ts
 * @input What a CheckboxList shares with its items: the selected values (collection mode), the toggle, the group's
 *   disabled/read-only state and reason, and the row density
 * @output `CheckboxListContext` and `useCheckboxList()`
 * @position Read only by CheckboxListItem (this batch, B10). An item outside a CheckboxList, or inside one without a
 *   `value` array, is in standalone mode and uses its own isChecked/onCheck (core).
 */
import React from 'react';

export interface CheckboxListContextValue {
  /** The list's value array; `undefined` when the list has none (standalone items, e.g. a select-all row). */
  readonly value: ReadonlyArray<string> | undefined;
  readonly toggle: (itemValue: string, checked: boolean) => void;
  readonly isDisabled: boolean;
  readonly disabledMessage: string | undefined;
  readonly isReadOnly: boolean;
  readonly density: 'compact' | 'balanced' | 'spacious';
}

export const CheckboxListContext =
  React.createContext<CheckboxListContextValue | null>(null);
CheckboxListContext.displayName = 'AstryxCheckboxListContext';

export function useCheckboxList(): CheckboxListContextValue | null {
  return React.useContext(CheckboxListContext);
}
