// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for TopNavMenu (rn-library.md section 4; A §1.2). No upstream native additions exist; authored here.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'TopNavMenu',
  /** The trigger: `id`/`isHidden` land on it; the surface derives `<id>-menu`. */
  baseTarget: 'trigger',
  types: {
    /** Core names `TopNavMenuItemData` without vendoring it; reduced from the doc (rich rows: icon, title, optional description, destination). */
    TopNavMenuItemData: {
      title: {type: {kind: 'string'}, doc: 'Words of the row.'},
      description: {
        type: {kind: 'string'},
        optional: true,
        doc: 'Supporting words below the title.',
      },
      icon: {
        type: {kind: 'icon'},
        optional: true,
        doc: 'Icon drawn before the words.',
      },
      href: {
        type: {kind: 'string'},
        optional: true,
        doc: 'Destination; follows the shared navigation rule (a rejected destination stays visible and opens nothing).',
      },
    },
  },
};
