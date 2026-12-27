// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for Step (rn-library.md section 4; authored by A §1.2: upstream has no components/Step.ts).
// Its contract is the `.contract.ts` beside it.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'Step',
  baseTarget: 'root',
  slots: {
    label: 'text',
    description: 'text',
    children: 'content',
    endContent: 'content',
  },
  sameMeaning: {children: "the component's content, as on the web"},
  /**
   * core's `'auto' | 'number' | 'none' | ReactNode` mixes kinds; the keyword arm is the portable part (DECISIONS I2).
   * A custom indicator node is not offered (listed in gaps).
   */
  typeOverrides: {indicator: "'auto' | 'number' | 'none'"},
};
