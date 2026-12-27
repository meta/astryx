// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Dialog's `form` purpose (core: "form disables backdrop click after interaction"): the FormInteractionContext value
 * Dialog provides (src/internal/interaction, B01) and whether an input has reported an edit since the dialog opened.
 * Reset each time the dialog opens. Not exported.
 */
import React from 'react';
import type {FormInteraction} from '../../internal/interaction';

export function useFormDismissal(isOpen: boolean): {
  interaction: FormInteraction;
  hasInteracted: () => boolean;
} {
  const interacted = React.useRef(false);
  React.useEffect(() => {
    if (isOpen) {
      interacted.current = false;
    }
  }, [isOpen]);
  const interaction = React.useMemo<FormInteraction>(
    () => ({
      markInteracted: () => {
        interacted.current = true;
      },
    }),
    [],
  );
  return React.useMemo(
    () => ({interaction, hasInteracted: () => interacted.current}),
    [interaction],
  );
}
