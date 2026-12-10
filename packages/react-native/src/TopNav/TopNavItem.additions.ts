// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for TopNavItem (rn-library.md section 4; A §1.2). No upstream native additions exist; authored here.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'TopNavItem',
  /** The link press target. */
  baseTarget: 'root',
  /** Core's `icon` is free-form content; here it is a shared icon name (FR17), as DropdownMenuItem's. */
  slots: {icon: 'icon', children: 'content'},
  sameMeaning: {
    children: 'custom content drawn instead of the label words, as on the web',
  },
  webOnly: {
    as: 'a web link element type (LinkProvider’s `component`); routing goes through LinkProvider’s opener',
  },
};
