// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for ToggleButtonGroup (rn-library.md section 4; authored by A §1.2: upstream has no
// components/ToggleButtonGroup.ts). Its contract is the `.contract.ts` beside it.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'ToggleButtonGroup',
  baseTarget: 'root',
  slots: {
    /** The members: ToggleButton elements with a `value` (many). */
    children: 'content',
  },
  sameMeaning: {children: "the component's content, as on the web"},
  webOnly: {
    'data-testid': 'web test selector; native platforms use the base id',
  },
  /**
   * core's value is `string | null` (type="single") or `string[]` (type="multiple"), a union of kinds with no
   * portable form, which would leave the group without its controlled pair. Both modes use the selected values as
   * a list here: single holds zero or one value (DECISIONS A5).
   */
  typeOverrides: {value: 'string[]', onChange: '(value: string[]) => void'},
};
