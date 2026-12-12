// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/internal/formLayout.ts
 * @input The nearest FormLayout's direction and defaultOptionality, and whether labels fit beside their controls
 * @output FormLayoutContext, useFormLayout() and useFormOptionality(): what a field needs to place its label, mark
 *   optionality and expose its required state
 * @position Core fields read FormLayout through context: under `horizontal-labels` a field puts its label at the
 *   inline start of its control, and `defaultOptionality` decides which fields show an optional/required marker.
 *   Written by B05 in src/FormLayout/internal/ and moved here at the wave-3 merge so B07's field shell
 *   (src/Field/internal/FieldShell.tsx) and the inputs read it. FormLayout provides it.
 */
import React from 'react';

export interface FormLayoutContextValue {
  readonly direction: 'vertical' | 'horizontal' | 'horizontal-labels';
  readonly defaultOptionality: 'optional' | 'required' | undefined;
  /**
   * Where a field's label goes: `start` (beside the control) only under `horizontal-labels` with room for it;
   * `top` otherwise, including at large text sizes (`useStackAtLargeText()`) and on narrow windows (core collapses
   * at 480 px and below).
   */
  readonly labelPlacement: 'start' | 'top';
}

export const FormLayoutContext =
  React.createContext<FormLayoutContextValue | null>(null);
FormLayoutContext.displayName = 'AstryxFormLayoutContext';

/** The nearest FormLayout, or null outside one. */
export function useFormLayout(): FormLayoutContextValue | null {
  return React.useContext(FormLayoutContext);
}

export interface FormOptionality {
  /** The required state the control exposes: under `defaultOptionality: 'required'` every field not marked optional. */
  readonly isRequired: boolean;
  /** The one word the label shows, if any: only the exception to the form's default (core), else whichever is set. */
  readonly marker: 'required' | 'optional' | null;
}

/** A field's own isRequired/isOptional read against the nearest FormLayout's `defaultOptionality`. */
export function useFormOptionality(
  isRequired: boolean,
  isOptional: boolean,
): FormOptionality {
  const form = useFormLayout();
  switch (form?.defaultOptionality) {
    case 'optional':
      return {isRequired, marker: isRequired ? 'required' : null};
    case 'required':
      return {
        isRequired: isRequired || !isOptional,
        marker: isOptional && !isRequired ? 'optional' : null,
      };
    default:
      return {
        isRequired,
        marker: isRequired ? 'required' : isOptional ? 'optional' : null,
      };
  }
}
