// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for DropdownMenuGroup (rn-library.md section 4; A §1.2). No upstream native additions exist; authored here.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'DropdownMenuGroup',
  /** The group wrapper (heading, then rows). */
  baseTarget: 'root',
  slots: {title: 'text', children: 'content'},
  sameMeaning: {children: "the group's rows, as on the web"},
  divergesFromUpstream: {
    layout:
      'Core draws every group as a list; `row` asks for a horizontal row of icon-only actions (UIKit’s small menu elements, iOS 16+), as a reaction bar at the top of a context menu',
  },
  libraryProps: {
    layout: {
      type: {kind: 'enum', values: ['list', 'row']},
      optional: true,
      doc: '`list` (default): one row per item. `row`: the items side by side as icon-only actions named by their labels — a system menu shows UIKit’s small elements (`preferredElementSize = .small`, iOS 16+), the drawn menu a row of icon cells. Give each item an `icon` or a `glyph`.',
    },
  },
};
