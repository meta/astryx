// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/internal/controlled.ts
 * @input A component's value prop and its change callback
 * @output A development warning when a value is given without its callback
 * @position Controlled-only rule (rn-library.md section 3.2, A §3.1): components hold no value state; a
 *   `value` without `onChange` is read-only, and development builds say so once per component.
 */
import React from 'react';

const warned = new Set<string>();

/** Test helper: forgets which components already warned. */
export function resetControlledWarnings(): void {
  warned.clear();
}

/** `__DEV__` warns once per component when `value` is given without `onChange` (A §3.1). */
export function useControlledWarning(
  component: string,
  pair: {
    value: unknown;
    onChange: unknown;
    valueName: string;
    onChangeName: string;
  },
): void {
  const missing = pair.value !== undefined && pair.onChange === undefined;
  React.useEffect(() => {
    if (!__DEV__ || !missing || warned.has(component)) {
      return;
    }
    warned.add(component);
    console.warn(
      `${component}: \`${pair.valueName}\` was given without \`${pair.onChangeName}\`, so the ${component} is read-only. ` +
        `Pass \`${pair.onChangeName}\` to let people change it.`,
    );
  }, [component, missing, pair.valueName, pair.onChangeName]);
}
