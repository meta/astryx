// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/ToggleButton/ToggleButtonGroup.doc.mjs) with this library's additions (./ToggleButtonGroup.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here:
//   xstyle (web styling input)
//   data-testid (web test selector; native platforms use the base id)
// diverges from upstream: none
// type overrides:
//   value (doc type replaced by `string[]`, DECISIONS A5)
//   onChange (doc type replaced by `(value: string[]) => void`, DECISIONS A5)
// checkContract warnings: none
// forwarded handle: none
// Base props attach to the root.
import type * as React from 'react';
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';

/** ToggleButtonGroup core contract: shared by iOS and Android. */
export interface ToggleButtonGroupCoreProps extends AstryxSharedBaseProps {
  /** ToggleButton children. Give each member a value; the group owns its pressed state and ignores its isPressed, onPressedChange, and pressedChangeAction props. Member activation calls the group’s onChange without starting a member Action transition. */
  children: React.ReactNode;
  /** Accessible label for the group (aria-label). */
  label: string;
  /** Selection mode. Single allows one active button, multiple allows many. */
  type?: 'single' | 'multiple';
  /** Currently selected value(s). Type depends on selection mode. */
  value: ReadonlyArray<string>;
  /** Called when selection changes. */
  onChange: (value: ReadonlyArray<string>) => void;
  /** Layout direction of the button group. */
  orientation?: 'horizontal' | 'vertical';
  /** Default size for buttons in the group. Individual buttons can override. */
  size?: 'sm' | 'md' | 'lg';
  /** Whether all buttons in the group are disabled. */
  isDisabled?: boolean;
}

export const TOGGLE_BUTTON_GROUP_CONTRACT: ContractData = {
  name: 'ToggleButtonGroup',
  baseTarget: 'root',
  core: {
    children: {kind: 'content', required: true},
    label: {kind: 'string', required: true},
    type: {
      kind: 'enum',
      required: false,
      values: ['single', 'multiple'],
      default: 'single',
    },
    value: {kind: 'array', required: true},
    onChange: {kind: 'fn', required: true},
    orientation: {
      kind: 'enum',
      required: false,
      values: ['horizontal', 'vertical'],
      default: 'horizontal',
    },
    size: {
      kind: 'enum',
      required: false,
      values: ['sm', 'md', 'lg'],
      default: 'md',
    },
    isDisabled: {kind: 'boolean', required: false, default: false},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: ['xstyle', 'data-testid'],
  divergesFromUpstream: [],
  typeOverrides: ['value', 'onChange'],
};
