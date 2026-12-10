// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/RadioList/internal/context.ts
 * @input What a RadioList shares with its options: the selected value, the select call, the group's disabled state
 *   and reason, and the radio size
 * @output `RadioListContext` and `useRadioList()`
 * @position Read only by RadioListItem (this batch, B10).
 */
import React from 'react';

export interface RadioListContextValue {
  readonly value: string;
  readonly select: (value: string) => void;
  readonly isDisabled: boolean;
  readonly disabledMessage: string | undefined;
  readonly size: 'sm' | 'md';
}

export const RadioListContext =
  React.createContext<RadioListContextValue | null>(null);
RadioListContext.displayName = 'AstryxRadioListContext';

export function useRadioList(): RadioListContextValue | null {
  return React.useContext(RadioListContext);
}
