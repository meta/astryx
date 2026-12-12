// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for CollapsibleGroup (rn-library.md section 4; authored by A §1.2: upstream has no
// components/CollapsibleGroup.ts). Its contract is the `.contract.ts` beside it.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'CollapsibleGroup',
  baseTarget: 'container',
  slots: {children: 'content'},
  callbacks: ['onChange'],
  sameMeaning: {children: "the component's content, as on the web"},
  /**
   * core's `string | string[]` (single vs multiple mode) mixes kinds; the list is the portable arm (DECISIONS I2, as
   * ToggleButtonGroup): single mode reads and reports a list of at most one value.
   */
  typeOverrides: {
    defaultValue: 'string[]',
    value: 'string[]',
    onChange: '(value: string[]) => void',
  },
  webOnly: {
    'data-testid': 'web test selector; native platforms use the base id',
  },
};
