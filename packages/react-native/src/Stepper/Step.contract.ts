// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/Stepper/Step.doc.mjs) with this library's additions (./Step.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here: none
// diverges from upstream: none
// type overrides:
//   indicator (doc type replaced by `'auto' | 'number' | 'none'`, DECISIONS A5)
// checkContract warnings: none
// forwarded handle: none
// Base props attach to the root.
import type * as React from 'react';
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';

/** Step core contract: shared by iOS and Android. */
export interface StepCoreProps extends AstryxSharedBaseProps {
  /** Zero-based index of this step. Used to derive progress (completed/active/not-started) relative to the parent activeStep. */
  step: number;
  /** Step label text. Kept to a single line and ellipsized when the step is narrower than the label, so a row of horizontal steps stays the same height and the track under them stays straight. The full string is still read out as part of the step, so a truncated label costs nothing in the accessible name — but short labels survive narrow layouts better. */
  label: string;
  /** Optional description shown below the label for additional context. */
  description?: string;
  /** Content rendered below the label and description. Useful in vertical steppers for form fields or detailed step content. In a compact horizontal Stepper, the content remains mounted to preserve local state while it is hidden with the expanded step details. */
  children?: React.ReactNode;
  /** Semantic color for the step. Controls color only and maps to the global Astryx semantic tokens. Leave unset for the progress-derived default coloring. */
  status?: 'accent' | 'success' | 'warning' | 'error';
  /** What to show as the step indicator. 'auto' shows a number until completed then a check, 'number' always shows a numbered badge, 'none' hides it, or pass any ReactNode (e.g. an Icon) for a fully custom indicator. */
  indicator?: 'auto' | 'number' | 'none';
  /** Disables interaction and dims the step indicator and label. */
  isDisabled?: boolean;
  /** Marks the step as optional, appending an "Optional" affordance after the label. */
  isOptional?: boolean;
  /** Trailing content rendered at the end of the label row. */
  endContent?: React.ReactNode;
  /** Controls vertical padding of the step. Falls back to the stepper-level density when unset. */
  density?: 'compact' | 'balanced' | 'spacious';
}

export const STEP_CONTRACT: ContractData = {
  name: 'Step',
  baseTarget: 'root',
  core: {
    step: {kind: 'number', required: true},
    label: {kind: 'string', required: true},
    description: {kind: 'string', required: false},
    children: {kind: 'content', required: false},
    status: {
      kind: 'enum',
      required: false,
      values: ['accent', 'success', 'warning', 'error'],
    },
    indicator: {
      kind: 'enum',
      required: false,
      values: ['auto', 'number', 'none'],
      default: 'auto',
    },
    isDisabled: {kind: 'boolean', required: false, default: false},
    isOptional: {kind: 'boolean', required: false, default: false},
    endContent: {kind: 'content', required: false},
    density: {
      kind: 'enum',
      required: false,
      values: ['compact', 'balanced', 'spacious'],
    },
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: [],
  divergesFromUpstream: [],
  typeOverrides: ['indicator'],
};
