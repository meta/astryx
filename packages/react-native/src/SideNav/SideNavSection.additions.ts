// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for SideNavSection (rn-library.md section 4; A §1.2). No upstream native additions exist; authored here.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'SideNavSection',
  /** The section block. */
  baseTarget: 'root',
  slots: {children: 'content', endContent: 'content'},
  sameMeaning: {
    title:
      'the visible heading of the section, as on the web; not a window or navigation title',
    children: 'the SideNavItem rows of the section, as on the web',
  },
};
