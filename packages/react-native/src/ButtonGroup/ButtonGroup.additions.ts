// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for ButtonGroup (rn-library.md section 4; authored by A §1.2: upstream has no
// components/ButtonGroup.ts). Its contract is the `.contract.ts` beside it.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'ButtonGroup',
  doc: {file: 'ButtonGroup/ButtonGroup', component: 'ButtonGroup'},
  /** The group View; `id`/`isHidden` land on it. */
  baseTarget: 'root',
  slots: {
    /** The members: Button and IconButton (many), each its own element and press target. */
    children: 'content',
  },
  sameMeaning: {children: "the component's content, as on the web"},
  webOnly: {
    'data-testid': 'web test selector; native platforms use the base id',
  },
};
