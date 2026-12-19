// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for DropdownMenuCheckboxItem (rn-library.md section 4; A §1.2). No upstream native additions exist; authored here.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'DropdownMenuCheckboxItem',
  /** The checkable menuitem row. */
  baseTarget: 'root',
  slots: {
    icon: 'icon',
    label: 'text',
    description: 'text',
    endContent: 'content',
  },
  divergesFromUpstream: {
    glyph:
      'An emoji or short text drawn in the icon’s place (a checkable reaction in a row section); core’s icon slot takes a semantic icon name only',
  },
  libraryProps: {
    glyph: {
      type: {kind: 'string'},
      optional: true,
      doc: 'An emoji or one or two characters drawn where the icon goes, in its own colours (a reaction such as 👍); in a DropdownMenuGroup `layout="row"` cell it is the cell, shown selected while checked. `icon` wins when both are set.',
    },
  },
};
