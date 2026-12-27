// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for MobileNavToggle (rn-library.md section 4; A §1.2). No upstream native additions exist; authored here.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'MobileNavToggle',
  doc: {file: 'MobileNav/MobileNav', component: 'MobileNavToggle'},
  /** The toggle button. */
  baseTarget: 'root',
  slots: {children: 'content'},
  sameMeaning: {
    children:
      'custom content drawn instead of the hamburger icon, as on the web',
  },
};
