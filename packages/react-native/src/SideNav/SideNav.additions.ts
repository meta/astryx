// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for SideNav (rn-library.md section 4; A §1.2). No upstream native additions exist; authored here.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'SideNav',
  /** The navigation column. */
  baseTarget: 'root',
  slots: {
    header: 'content',
    topContent: 'content',
    children: 'content',
    footer: 'content',
    footerIcons: 'content',
  },
  sameMeaning: {
    children: 'the sections and items of the navigation, as on the web',
  },
  /**
   * Core's `boolean | {…}` is not portable (a union of different kinds). The config arm is kept: `{}` stands for
   * core's `true` (uncontrolled, with the built-in button). The lost `true` arm is listed in the gaps (DECISIONS I2).
   */
  typeOverrides: {
    collapsible:
      '{ defaultIsCollapsed?: boolean; isCollapsed?: boolean; onCollapsedChange?: (isCollapsed: boolean) => void; hasButton?: boolean; buttonLabel?: string }',
  },
  webOnly: {
    resizable:
      'a pointer drag handle with localStorage persistence; the width follows the container on a phone',
    handleRef:
      'deprecated imperative handle; refs are not forwarded (DECISIONS A6), hand both the same collapsible config instead',
  },
};
