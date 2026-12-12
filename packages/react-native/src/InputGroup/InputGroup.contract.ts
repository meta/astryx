// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/InputGroup/InputGroup.doc.mjs) with this library's additions (./InputGroup.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here:
//   xstyle (web styling input)
//   data-testid (web test selector; RN uses the id base prop (testID))
// diverges from upstream: none
// type overrides: none
// checkContract warnings: none
// forwarded handle: none
// Base props attach to the container.
import type * as React from 'react';
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';

/** InputGroup core contract: shared by iOS and Android. */
export interface InputGroupCoreProps extends AstryxSharedBaseProps {
  /** InputGroupText, Button addons, and compatible input children: TextInput, NumberInput, TimeInput, DateInput, Typeahead, Tokenizer, Selector, or MultiSelector. */
  children: React.ReactNode;
  /** Accessible label for the group. */
  label: string;
  /** Visually hide the label. */
  isLabelHidden?: boolean;
  /** Helper text between label and input group. */
  description?: string;
  /** Disable the entire group. */
  isDisabled?: boolean;
  /** Show the "Optional" indicator after the label. */
  isOptional?: boolean;
  /** Mark the field as required. */
  isRequired?: boolean;
  /** Default size for inputs in the group. */
  size?: 'sm' | 'md' | 'lg';
  /** Validation status. Its message shows below the group. The group border does not change; a theme can style the row from `data-status`. */
  status?: {type: 'warning' | 'error' | 'success'; message?: string};
  /** Tooltip text at the end of the label. */
  labelTooltip?: string;
}

export const INPUT_GROUP_CONTRACT: ContractData = {
  name: 'InputGroup',
  baseTarget: 'container',
  core: {
    children: {kind: 'content', required: true},
    label: {kind: 'string', required: true},
    isLabelHidden: {kind: 'boolean', required: false, default: false},
    description: {kind: 'string', required: false},
    isDisabled: {kind: 'boolean', required: false, default: false},
    isOptional: {kind: 'boolean', required: false, default: false},
    isRequired: {kind: 'boolean', required: false, default: false},
    size: {
      kind: 'enum',
      required: false,
      values: ['sm', 'md', 'lg'],
      default: 'md',
    },
    status: {kind: 'record', required: false},
    labelTooltip: {kind: 'string', required: false},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: ['xstyle', 'data-testid'],
  divergesFromUpstream: [],
  typeOverrides: [],
};
