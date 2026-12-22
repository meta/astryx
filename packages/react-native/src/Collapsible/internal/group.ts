// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/Collapsible/internal/group.ts
 * @input CollapsibleGroup's open values, mode and shared item options
 * @output The group context its Collapsible items read, and the next-open-values rule for both modes
 * @position Private to the Collapsible folder (B11). Read only by Collapsible; no other batch provides or reads it.
 */
import React from 'react';

/** CollapsibleGroup's `density` and `chevronPosition` values (restated so the item does not depend on the group's contract). */
export type CollapsibleDensity = 'compact' | 'balanced' | 'spacious';
export type ChevronPosition = 'start' | 'end';

export interface CollapsibleGroupValue {
  readonly openValues: ReadonlyArray<string>;
  toggle(value: string): void;
  readonly chevronPosition: ChevronPosition;
  readonly density: CollapsibleDensity | undefined;
  readonly hasDividers: boolean;
}

export const CollapsibleGroupContext =
  React.createContext<CollapsibleGroupValue | null>(null);
CollapsibleGroupContext.displayName = 'AstryxCollapsibleGroupContext';

export function useCollapsibleGroup(): CollapsibleGroupValue | null {
  return React.useContext(CollapsibleGroupContext);
}

/** Toggling `value`: single mode keeps at most one open item (pressing the open one closes it); multiple adds/removes. */
export function nextOpenValues(
  current: ReadonlyArray<string>,
  value: string,
  type: 'single' | 'multiple',
): string[] {
  const isOpen = current.includes(value);
  if (type === 'single') {
    return isOpen ? [] : [value];
  }
  return isOpen
    ? current.filter(entry => entry !== value)
    : [...current, value];
}
