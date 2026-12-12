// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for Collapsible (rn-library.md section 4; authored by A §1.2: upstream has no
// components/Collapsible.ts). Its contract is the `.contract.ts` beside it.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'Collapsible',
  baseTarget: 'root',
  slots: {trigger: 'content', children: 'content'},
  callbacks: ['onOpenChange'],
  sameMeaning: {children: "the component's content, as on the web"},
  webOnly: {
    'data-testid': 'web test selector; native platforms use the base id',
  },
};
