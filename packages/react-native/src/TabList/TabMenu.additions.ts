// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for TabMenu (rn-library.md section 4; A §1.2). No upstream native additions exist; authored here.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'TabMenu',
  /** The tab-styled trigger: `id`/`isHidden` land on it; the menu derives `<id>-menu`. */
  baseTarget: 'trigger',
  types: {
    /** One entry of the menu, matched against the TabList value (core TabMenuOption, reduced to the fields its doc shows). */
    TabMenuOption: {
      value: {
        type: {kind: 'string'},
        doc: 'Tab value reported to TabList onChange when the option is chosen.',
      },
      label: {
        type: {kind: 'string'},
        doc: 'Words of the option; shown on the trigger while the option is selected.',
      },
    },
  },
};
