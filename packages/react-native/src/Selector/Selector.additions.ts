// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for Selector (rn-library.md section 4). The upstream object (packages/native/src/components/Selector.ts,
// Copyright (c) Meta Platforms, Inc. and affiliates, MIT) copied unchanged, plus three slots declared ahead of upstream
// (DECISIONS A1): the trigger's start icon and the two empty-panel messages, whose words are shown and announced.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'Selector',
  baseTarget: 'trigger',
  typeNames: {SelectorOption: 'SelectorOption'},
  types: {
    // The portable part of core's option data. Its rich description, icon,
    // and secondary control are web-only until typed slots exist.
    SelectorOption: {
      value: {type: {kind: 'string'}},
      label: {type: {kind: 'string'}, optional: true},
      disabled: {type: {kind: 'boolean'}, optional: true},
    },
  },
  webOnly: {
    presentation:
      'web presentation choice; native platforms use their own control (FR11)',
  },
  platforms: {
    ios: {
      menuStyle: {
        type: {kind: 'enum', values: ['popUp', 'pullDown']},
        optional: true,
      },
    },
    macos: {
      menuStyle: {
        type: {kind: 'enum', values: ['popUp', 'pullDown']},
        optional: true,
      },
    },
    android: {
      menuStyle: {
        type: {kind: 'enum', values: ['dropdown', 'bottomSheet']},
        optional: true,
      },
    },
  },
  platformDocs: {
    ios: {
      menuStyle:
        'How the options open: `pullDown` under the control, `popUp` over it, as UIKit pop-up and pull-down buttons do; a short plain list opens as the system menu. Unset: under the control.',
    },
    android: {
      menuStyle:
        'How the options open: `dropdown` under the control, as a Material exposed dropdown menu; `bottomSheet` in a bottom sheet. Unset: under the control.',
    },
  },
  slots: {startIcon: 'icon', emptyText: 'text', emptySearchText: 'text'},
  divergesFromUpstream: {
    startIcon: 'icon slot declared ahead of upstream, DECISIONS A1',
    emptyText:
      'text slot declared ahead of upstream (core: ReactNode); the words are drawn and announced, DECISIONS A1',
    emptySearchText:
      'text slot declared ahead of upstream (core: ReactNode); the words are drawn and announced, DECISIONS A1',
  },
};
