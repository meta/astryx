// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/ToggleButton/internal/group.ts
 * @input A ToggleButtonGroup's selection mode, selected values and change callback
 * @output `ToggleButtonGroupContext`, read by member ToggleButtons that carry a `value`
 * @position core: the group owns its members' pressed state and ignores their isPressed/onPressedChange; a
 *   member press calls the group's onChange. Not exported.
 */
import React from 'react';

export interface ToggleButtonGroupContextValue {
  readonly type: 'single' | 'multiple';
  readonly value: ReadonlyArray<string>;
  /** core: a disabled group disables every toggle in it (an enabled group never re-enables a toggle that disables itself). */
  readonly isDisabled: boolean;
  /** A member with this value was pressed. */
  toggle(value: string): void;
}

export const ToggleButtonGroupContext =
  React.createContext<ToggleButtonGroupContextValue | null>(null);
ToggleButtonGroupContext.displayName = 'AstryxToggleButtonGroupContext';

/** The next selection after pressing `value`: single selects it or clears it; multiple adds or removes it. */
export function nextSelection(
  type: 'single' | 'multiple',
  current: ReadonlyArray<string>,
  value: string,
): ReadonlyArray<string> {
  const isOn = current.includes(value);
  if (type === 'single') {
    return isOn ? [] : [value];
  }
  return isOn ? current.filter(entry => entry !== value) : [...current, value];
}
