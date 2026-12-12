// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for DropdownMenuSubMenu (rn-library.md section 4; A §1.2). No upstream native additions exist; authored here.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'DropdownMenuSubMenu',
  /** The trigger row; the sub-menu's own menu derives `<id>-menu`. */
  baseTarget: 'trigger',
  slots: {
    icon: 'icon',
    label: 'text',
    description: 'text',
    children: 'content',
    header: 'content',
    footer: 'content',
  },
  sameMeaning: {children: "the sub-menu's rows, as on the web"},
  webOnly: {
    menuDataTestId:
      "web test selector for the sub-menu's own menu element; native derives `<id>-menu` from the base id",
    delay: 'hover-open delay for a pointer',
    hideDelay: 'hover-close delay for a pointer',
  },
};
