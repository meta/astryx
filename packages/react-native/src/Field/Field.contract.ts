// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/Field/Field.doc.mjs) with this library's additions (./Field.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here:
//   inputID (HTML label `for` association: an RN label cannot point at its control; the control points at the label (accessibilityLabelledBy = labelID))
//   isGroupLabel (HTML element choice (label versus span); RN draws both with one Text element)
//   width (CSS length)
//   ref (web element reference)
//   xstyle (web styling input)
//   className ("className" already means something else in web)
//   style (unsupported type "React.CSSProperties")
// diverges from upstream:
//   labelIcon (icon slot declared ahead of upstream (core type ReactNode | IconType), DECISIONS A1)
// type overrides: none
// checkContract warnings: none
// forwarded handle: none
// Base props attach to the root.
import type * as React from 'react';
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';
import type {IconName} from '../icons/registry';

/** Field core contract: shared by iOS and Android. */
export interface FieldCoreProps extends AstryxSharedBaseProps {
  /** Label text for the field (always rendered for accessibility). */
  label: string;
  /** ID applied to the label element itself for group accessibility. */
  labelID?: string;
  /** The input or control to render. */
  children: React.ReactNode;
  /** Visually hide the label (still accessible to screen readers). */
  isLabelHidden?: boolean;
  /** Whether the associated input is disabled. Propagates disabled styling to the label. */
  isDisabled?: boolean;
  /** Description text displayed between the label and input. */
  description?: string;
  /** ID for the description element (use for aria-describedby on the input). */
  descriptionID?: string;
  /** Whether the field is optional (mutually exclusive with isRequired). */
  isOptional?: boolean;
  /** Whether the field is required (mutually exclusive with isOptional). */
  isRequired?: boolean;
  /** Icon to display before the label text. See `astryx docs icons` for valid semantic names. */
  labelIcon?: IconName;
  /** Help text for an info button after the label, named "About {label}". Hover and keyboard focus preview it; a tap, click, Enter, or Space opens it and never focuses or toggles the control. */
  labelTooltip?: string;
  /** Status indicator with type and optional message. When message is set, displays a colored status box. messageID is for wiring aria-describedby on the input. */
  status?: {
    type: 'warning' | 'error' | 'success';
    message?: string;
    messageID?: string;
  };
  /** How status feedback is placed. Attached overlaps an eligible opaque, bordered, fixed-height control; detached renders a message below custom or non-bordered controls; tooltip leaves the visible affordance to the wrapped input and announces its message without a FieldStatus box. */
  statusVariant?: 'attached' | 'detached' | 'tooltip';
}

export const FIELD_CONTRACT: ContractData = {
  name: 'Field',
  baseTarget: 'root',
  core: {
    label: {kind: 'string', required: true},
    labelID: {kind: 'string', required: false},
    children: {kind: 'content', required: true},
    isLabelHidden: {kind: 'boolean', required: false, default: false},
    isDisabled: {kind: 'boolean', required: false, default: false},
    description: {kind: 'string', required: false},
    descriptionID: {kind: 'string', required: false},
    isOptional: {kind: 'boolean', required: false, default: false},
    isRequired: {kind: 'boolean', required: false, default: false},
    labelIcon: {kind: 'icon', required: false},
    labelTooltip: {kind: 'string', required: false},
    status: {kind: 'record', required: false},
    statusVariant: {
      kind: 'enum',
      required: false,
      values: ['attached', 'detached', 'tooltip'],
      default: 'attached',
    },
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: [
    'inputID',
    'isGroupLabel',
    'width',
    'ref',
    'xstyle',
    'className',
    'style',
  ],
  divergesFromUpstream: ['labelIcon'],
  typeOverrides: [],
};
