// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for OverflowList (rn-library.md section 4; A §1.2). No upstream native additions exist; authored here.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'OverflowList',
  baseTarget: 'root',
  slots: {children: 'content'},
  sameMeaning: {children: "the list's items, as on the web"},
  /** Core's render function returned web UI; here it returns React Native content. */
  typeOverrides: {overflowRenderer: 'OverflowRenderer'},
  typeImports: {OverflowRenderer: 'OverflowList/overflowRenderer'},
  divergesFromUpstream: {
    overflowRenderer:
      'offered here: the function returns React Native content (a "+N" badge, a custom menu) drawn in place of the default MoreMenu indicator and measured the same way (core\'s returns web UI)',
  },
  types: {
    /** One collapsed item: the element and its index among the children. */
    OverflowItem: {
      child: {type: {kind: 'content'}},
      index: {type: {kind: 'number'}},
    },
  },
};
