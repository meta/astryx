// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The ChipGroup → Chip context (private to the Chip folder): the group's selection mode and values, its size and
 * disabled state, and the toggle a member calls with its `value`. Null outside a group.
 */
import React from 'react';

export interface ChipGroupContextValue {
  readonly type: 'single' | 'multiple';
  /** True when the group has a value/onChange pair: its members are filter chips that select. */
  readonly isSelectable: boolean;
  readonly selected: ReadonlySet<string>;
  readonly size: 'sm' | 'md' | 'lg';
  readonly isDisabled: boolean;
  toggle(value: string): void;
}

export const ChipGroupContext =
  React.createContext<ChipGroupContextValue | null>(null);
ChipGroupContext.displayName = 'AstryxChipGroupContext';

export function useChipGroup(): ChipGroupContextValue | null {
  return React.useContext(ChipGroupContext);
}

/** The next selection after toggling `value`: single keeps zero or one value, multiple adds or removes it. */
export function toggledSelection(
  type: 'single' | 'multiple',
  current: ReadonlyArray<string>,
  value: string,
): string[] {
  const has = current.includes(value);
  if (type === 'single') {
    return has ? [] : [value];
  }
  return has ? current.filter(item => item !== value) : [...current, value];
}
