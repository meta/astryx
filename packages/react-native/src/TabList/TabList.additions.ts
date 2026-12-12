// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for TabList (rn-library.md section 4; A §1.2). No upstream native additions exist; authored here.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'TabList',
  /** The strip (role tablist). */
  baseTarget: 'root',
  slots: {children: 'content'},
  sameMeaning: {
    children: 'the Tab and TabMenu items of the strip, as on the web',
    onChange:
      'reports the newly selected tab value, as on the web; not a platform change event',
  },
  divergesFromUpstream: {
    overflow:
      "library value 'menu': tabs that do not fit move into a trailing More menu, the selected tab always staying in the row",
  },
  libraryValues: {overflow: ['menu']},
};
