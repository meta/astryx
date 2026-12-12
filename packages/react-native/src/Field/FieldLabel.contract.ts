// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/Field/FieldLabel.doc.mjs) with this library's additions (./FieldLabel.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here:
//   inputID (HTML label `for` association: an RN label cannot point at its control; the control points at the label (accessibilityLabelledBy = labelID))
//   isGroupLabel (HTML element choice (label versus span); RN draws both with one Text element)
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
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';
import type {IconName} from '../icons/registry';

/** FieldLabel core contract: shared by iOS and Android. */
export interface FieldLabelCoreProps extends AstryxSharedBaseProps {
  /** Label text, always rendered for accessibility. */
  label: string;
  /** ID applied to the label element itself. Use it with `aria-labelledby` when `isGroupLabel` is true. */
  labelID?: string;
  /** Visually hide the label and description while keeping both available to assistive technology. */
  isLabelHidden?: boolean;
  /** Use disabled label presentation for the associated control. */
  isDisabled?: boolean;
  /** Show the localized optional indicator unless it matches FormLayout's default optionality. */
  isOptional?: boolean;
  /** Show the localized required indicator unless it matches FormLayout's default optionality. */
  isRequired?: boolean;
  /** Icon or rendered icon content before the label text. See `astryx docs icons` for semantic names. */
  labelIcon?: IconName;
  /** Help text for an info button after the label, named "About {label}". Hover and keyboard focus preview it; a tap, click, Enter, or Space opens it and never focuses or toggles the control. */
  labelTooltip?: string;
  /** Supporting content displayed below the label and kept separate from the control's accessible name. */
  description?: string;
  /** ID applied to the supporting description for caller-owned `aria-describedby` wiring. */
  descriptionID?: string;
}

export const FIELD_LABEL_CONTRACT: ContractData = {
  name: 'FieldLabel',
  baseTarget: 'root',
  core: {
    label: {kind: 'string', required: true},
    labelID: {kind: 'string', required: false},
    isLabelHidden: {kind: 'boolean', required: false, default: false},
    isDisabled: {kind: 'boolean', required: false, default: false},
    isOptional: {kind: 'boolean', required: false, default: false},
    isRequired: {kind: 'boolean', required: false, default: false},
    labelIcon: {kind: 'icon', required: false},
    labelTooltip: {kind: 'string', required: false},
    description: {kind: 'string', required: false},
    descriptionID: {kind: 'string', required: false},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: ['inputID', 'isGroupLabel', 'ref', 'xstyle', 'className', 'style'],
  divergesFromUpstream: ['labelIcon'],
  typeOverrides: [],
};
