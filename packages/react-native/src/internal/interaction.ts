// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/internal/interaction.ts
 * @input An input field's first edit
 * @output A signal to the enclosing form surface that the person has interacted
 * @position Cross-wave form-interaction context (rn-library.md D11, A §1.7). Dialog (B09) provides it so a
 *   `form` dialog stops closing on backdrop press after the first edit; input fields call `markInteracted`.
 *   Without a provider the call does nothing.
 */
import React from 'react';

export interface FormInteraction {
  markInteracted(): void;
}

const NO_FORM: FormInteraction = {markInteracted() {}};

export const FormInteractionContext =
  React.createContext<FormInteraction>(NO_FORM);
FormInteractionContext.displayName = 'AstryxFormInteractionContext';

export function useFormInteraction(): FormInteraction {
  return React.useContext(FormInteractionContext);
}
