// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for Outline (rn-library.md section 4; authored by A §1.2: upstream has no
// components/Outline.ts). Its contract is the `.contract.ts` beside it.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'Outline',
  doc: {file: 'Outline/Outline', component: 'Outline'},
  baseTarget: 'root',
  slots: {label: 'text'},
  callbacks: ['onActiveIdChange', 'onNavigateStart', 'onNavigateEnd'],
  /** core's `OutlineItem`: one heading's id, words and level 1–6. */
  types: {
    OutlineItem: {
      id: {type: {kind: 'string'}},
      label: {type: {kind: 'string'}},
      level: {type: {kind: 'numberEnum', values: [1, 2, 3, 4, 5, 6]}},
    },
  },
  webOnly: {
    scrollContainerRef:
      'a web element reference; a native Outline does not observe or scroll the content itself (see gaps)',
  },
};
