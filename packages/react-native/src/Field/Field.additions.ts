// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for Field (rn-library.md section 4; authored by A §1.2: upstream has no components/Field.ts).
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'Field',
  baseTarget: 'root',
  slots: {
    /** The one control the field labels: an RN control or a library control that has no field shell of its own. */
    children: 'content',
    labelIcon: 'icon',
  },
  sameMeaning: {children: "the component's content, as on the web"},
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
