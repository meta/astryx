// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for Code (rn-library.md section 4; authored by A §1.2: upstream has no components/Code.ts).
// The doc file documents Code alone. Its contract is the `.contract.ts` beside it.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'Code',
  /** The one Text element that paints the code; `id`/`isHidden` land on it. */
  baseTarget: 'root',
  slots: {
    /** The inline code words. */
    children: 'text',
  },
  sameMeaning: {children: "the component's content, as on the web"},
  webOnly: {
    'data-testid': 'web test selector; native platforms use the base id',
  },
};
