// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for SideNavItem (rn-library.md section 4; A §1.2). No upstream native additions exist; authored here.
import type {RNAdditions} from '../contract/additions';
import {
  ON_PRESS_PROP,
  ON_PRESS_REASON,
  ON_PRESS_SAME_MEANING,
} from '../internal/pressProps';

export const additions: RNAdditions = {
  name: 'SideNavItem',
  /** The item row's press target. */
  baseTarget: 'root',
  /** Core's IconType is a semantic icon name: the shared icon names here (FR17). */
  slots: {
    icon: 'icon',
    selectedIcon: 'icon',
    endContent: 'content',
    actions: 'content',
    children: 'content',
  },
  callbacks: ['onClick'],
  sameMeaning: {
    onPress: ON_PRESS_SAME_MEANING,
    children: 'the nested SideNavItem rows, as on the web',
    onClick: 'a press of the row, as in Compose',
  },
  /** Core's `boolean | {…}` is not portable; the config arm is kept and `{}` stands for `true` (DECISIONS I2). */
  typeOverrides: {
    collapsible:
      '{ defaultIsCollapsed?: boolean; isCollapsed?: boolean; onCollapsedChange?: (isCollapsed: boolean) => void }',
  },
  libraryProps: {onPress: ON_PRESS_PROP},
  divergesFromUpstream: {onPress: ON_PRESS_REASON},
};
