// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for Toolbar (rn-library.md section 4; A §1.2). No upstream native additions exist; authored here.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'Toolbar',
  doc: {file: 'Toolbar/Toolbar', component: 'Toolbar'},
  baseTarget: 'root',
  slots: {
    startContent: 'content',
    centerContent: 'content',
    endContent: 'content',
  },
  /** Core's `SectionVariant` is Section's closed union (Section.doc.mjs `variant`). */
  typeOverrides: {variant: "'section' | 'transparent' | 'muted'"},
  webOnly: {
    orientation:
      'only steers arrow-key roving focus, which React Native has no counterpart for; touch and screen-reader order follow the layout',
  },
};
