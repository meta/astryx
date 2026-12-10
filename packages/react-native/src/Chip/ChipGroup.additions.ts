// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for ChipGroup (rn-library.md section 4; A §1.2). PORTED from core ToggleButtonGroup (names, defaults);
// optional value/onChange and `layout` are LIBRARY ADDITIONS. Hand-written contract: core has no ChipGroup doc.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'ChipGroup',
  doc: null,
  contractFrom: 'packages/core/src/ToggleButton/ToggleButtonGroup.doc.mjs',
  /** The group frame (the gesture-owner touch frame when it scrolls); `id`/`isHidden` land on it. */
  baseTarget: 'root',
  slots: {
    /** The members: Chip elements, each with a `value` when the group selects (many). */
    children: 'content',
  },
  callbacks: ['onChange'],
  sameMeaning: {children: "the component's content, as on the web"},
  webOnly: {
    xstyle: 'web styling input',
    'data-testid': 'web test selector; native platforms use the base id',
  },
  /** As this library's ToggleButtonGroup: core's `string | null | string[]` has no portable form; a list in both modes. */
  typeOverrides: {value: 'string[]', onChange: '(value: string[]) => void'},
};
