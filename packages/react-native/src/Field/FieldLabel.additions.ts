// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for FieldLabel (rn-library.md section 4; authored by A §1.2: upstream has no components/FieldLabel.ts).
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'FieldLabel',
  baseTarget: 'root',
  slots: {
    labelIcon: 'icon',
    /** Supporting words below the label (a text slot: core's ReactNode narrowed to words). */
    description: 'text',
  },
  webOnly: {
    inputID:
      'HTML label `for` association: an RN label cannot point at its control; the control points at the label (accessibilityLabelledBy = labelID)',
    isGroupLabel:
      'HTML element choice (label versus span); RN draws both with one Text element',
  },
  divergesFromUpstream: {
    labelIcon:
      'icon slot declared ahead of upstream (core type ReactNode | IconType), DECISIONS A1',
  },
};
