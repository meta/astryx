// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/Stepper/Stepper.doc.mjs) with this library's additions (./Stepper.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here:
//   xstyle (web styling input)
// diverges from upstream: none
// type overrides: none
// checkContract warnings: none
// forwarded handle: none
// Base props attach to the root.
import type * as React from 'react';
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';

/** Stepper core contract: shared by iOS and Android. */
export interface StepperCoreProps extends AstryxSharedBaseProps {
  /** Zero-based index of the currently active step. Steps before this index are marked as completed. */
  activeStep: number;
  /** Step elements to render in the stepper. */
  children: React.ReactNode;
  /** Layout direction of the stepper. */
  orientation?: 'horizontal' | 'vertical';
  /** Called when a step is clicked or a compact summary control is used. Enables non-linear navigation. Every step becomes a button until a horizontal Stepper collapses: enabled steps activate, and disabled steps stay focusable and are announced as unavailable but do not activate. When collapsed, navigation moves to summary controls that skip disabled steps. */
  onStepClick?: (index: number) => void;
  /** Accessible label describing the set of steps (applied to the ordered list). Defaults to a localized "Progress". */
  label?: string;
  /** Controls the padding of all steps. */
  density?: 'compact' | 'balanced' | 'spacious';
  /** Position of step indicators relative to the connector track. */
  indicatorPosition?: 'separated' | 'on-track';
  /** Options for horizontal collapse. minimumStepWidth is the per-step threshold in pixels. collapsedVariant selects a label with controls, the label alone, or a bare progress track with no compact row. Controls appear only for withLabelAndControls when onStepClick is set, and every step keeps its accessible name. */
  horizontalOptions?: {
    minimumStepWidth: number;
    collapsedVariant: 'withLabelAndControls' | 'withLabel' | 'hiddenLabel';
  };
}

export const STEPPER_CONTRACT: ContractData = {
  name: 'Stepper',
  baseTarget: 'root',
  core: {
    activeStep: {kind: 'number', required: true},
    children: {kind: 'content', required: true},
    orientation: {
      kind: 'enum',
      required: false,
      values: ['horizontal', 'vertical'],
      default: 'horizontal',
    },
    onStepClick: {kind: 'fn', required: false},
    label: {kind: 'string', required: false},
    density: {
      kind: 'enum',
      required: false,
      values: ['compact', 'balanced', 'spacious'],
      default: 'balanced',
    },
    indicatorPosition: {
      kind: 'enum',
      required: false,
      values: ['separated', 'on-track'],
      default: 'separated',
    },
    horizontalOptions: {kind: 'record', required: false},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: ['xstyle'],
  divergesFromUpstream: [],
  typeOverrides: [],
};
