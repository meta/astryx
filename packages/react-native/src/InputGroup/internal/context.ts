// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/InputGroup/internal/context.ts
 * @input The InputGroup's label, size, disabled/required state, description and status
 * @output InputGroupContext: what a grouped input reads to draw itself inside the group's shared border
 * @position InputGroup provides it; TextInput, NumberInput, TimeInput, the selector family and Typeahead read it. A grouped input draws no field shell and no
 *   border of its own; its accessible name combines the group label with its own label (core: "grouped inputs
 *   combine the group label with their own label and inherit the group description/status context"), and it
 *   reports focus so the group draws the focus ring.
 */
import React from 'react';

export interface InputGroupValue {
  readonly label: string;
  readonly size: 'sm' | 'md' | 'lg';
  readonly isDisabled: boolean;
  readonly isRequired: boolean;
  readonly description?: string | undefined;
  readonly status?:
    | {
        readonly type: 'warning' | 'error' | 'success';
        readonly message?: string;
      }
    | undefined;
  setFocused(isFocused: boolean): void;
}

export const InputGroupContext = React.createContext<InputGroupValue | null>(
  null,
);
InputGroupContext.displayName = 'AstryxInputGroupContext';

export function useInputGroup(): InputGroupValue | null {
  return React.useContext(InputGroupContext);
}

/**
 * Reports a grouped member's focus to the group, which draws the focus ring (wave-4 integration). Only changes are
 * reported, so a member that mounts unfocused never clears another member's focus, and a member that unmounts while
 * focused clears it. Text fields report their input's focus; a selector reports its open picker (its trigger takes
 * no keyboard focus of its own, and its ungrouped box draws the ring while open).
 */
export function useInputGroupFocusReport(
  group: InputGroupValue | null,
  isFocused: boolean,
): void {
  const setFocused = group?.setFocused;
  const reported = React.useRef(false);
  React.useEffect(() => {
    if (!setFocused || reported.current === isFocused) {
      return;
    }
    reported.current = isFocused;
    setFocused(isFocused);
  }, [setFocused, isFocused]);
  React.useEffect(
    () => () => {
      if (setFocused && reported.current) {
        reported.current = false;
        setFocused(false);
      }
    },
    [setFocused],
  );
}
