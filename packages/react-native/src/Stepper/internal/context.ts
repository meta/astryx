// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/Stepper/internal/context.ts
 * @input The Stepper's active step, layout options, collapse state and step press handler
 * @output The context every Step reads to derive its progress, layout and press behaviour
 * @position Private to the Stepper folder (B11); no other batch reads or provides it.
 */
import React from 'react';

/** Stepper's `density` values (restated so a Step does not depend on the Stepper's contract). */
export type StepDensity = 'compact' | 'balanced' | 'spacious';
export type StepProgress = 'completed' | 'active' | 'notStarted';

export interface StepperContextValue {
  readonly activeStep: number;
  readonly count: number;
  readonly orientation: 'horizontal' | 'vertical';
  readonly density: StepDensity;
  readonly indicatorPosition: 'separated' | 'on-track';
  /** A horizontal Stepper too narrow to label every step: steps draw only their track; the summary row speaks. */
  readonly isCollapsed: boolean;
  readonly onStepClick: ((index: number) => void) | undefined;
  /** Steps report their label and disabled state so the summary row can name the active step and skip disabled ones. */
  register(step: number, entry: StepEntry): void;
  unregister(step: number): void;
}

export interface StepEntry {
  readonly label: string;
  readonly isDisabled: boolean;
}

export const StepperContext = React.createContext<StepperContextValue | null>(
  null,
);
StepperContext.displayName = 'AstryxStepperContext';

export function useStepper(): StepperContextValue | null {
  return React.useContext(StepperContext);
}

export function progressOf(step: number, activeStep: number): StepProgress {
  if (step < activeStep) {
    return 'completed';
  }
  return step === activeStep ? 'active' : 'notStarted';
}
