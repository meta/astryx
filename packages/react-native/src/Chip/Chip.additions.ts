// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for Chip (rn-library.md section 4; A §1.2). Core's chip is Token: Chip keeps Token's props (names,
// types, defaults) and adds the variant set and the filter selection pair as LIBRARY ADDITIONS; the contract beside it
// is hand-written because core has no Chip doc.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'Chip',
  doc: null,
  contractFrom: 'packages/core/src/Token/Token.doc.mjs',
  /** The chip row (its press surface plus the remove button); `id`/`isHidden` land on it. */
  baseTarget: 'root',
  slots: {
    /** One leading glyph by shared icon name. */
    icon: 'icon',
    /** Trailing parts after the label: an Icon or a Badge. */
    endContent: 'content',
  },
  callbacks: ['onClick', 'onRemove', 'onSelectedChange'],
  sameMeaning: {
    onClick: 'a press, as in Compose',
    value: 'the member id inside a group, as core ToggleButton',
  },
  webOnly: {xstyle: 'web styling input'},
};
