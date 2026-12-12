// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for SideNavCollapseButton (rn-library.md section 4; A §1.2). No upstream native additions exist; authored here.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'SideNavCollapseButton',
  /** The button. */
  baseTarget: 'root',
  slots: {children: 'content'},
  sameMeaning: {
    children:
      'custom button content replacing the chevron and label, as on the web',
  },
  /** Core's record gained defaultIsCollapsed, hasButton and buttonLabel (0.7.17); the button reads the controlled pair. */
  typeOverrides: {
    collapsible:
      '{isCollapsed: boolean; onCollapsedChange: (isCollapsed: boolean) => void}',
  },
  webOnly: {
    handleRef:
      'deprecated imperative handle; refs are not forwarded (DECISIONS A6), pass collapsible instead',
  },
};
