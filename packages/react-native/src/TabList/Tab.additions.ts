// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for Tab (rn-library.md section 4; A §1.2). No upstream native additions exist; authored here.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'Tab',
  /** The tab's press target. */
  baseTarget: 'root',
  /** Core's icons and end content are free-form elements (an Icon, a Badge); kept as child content. */
  slots: {icon: 'content', selectedIcon: 'content', endContent: 'content'},
  webOnly: {
    panelId:
      'aria-controls; React Native has no relation from a tab to the panel it controls',
  },
};
