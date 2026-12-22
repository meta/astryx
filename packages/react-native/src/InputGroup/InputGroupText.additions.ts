// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for InputGroupText (rn-library.md section 4; authored by A §1.2: upstream has no components/InputGroupText.ts).
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'InputGroupText',
  baseTarget: 'root',
  slots: {
    /** Words (Text) or one Icon, drawn in the addon colour. */
    children: 'content',
  },
  sameMeaning: {children: "the component's content, as on the web"},
};
