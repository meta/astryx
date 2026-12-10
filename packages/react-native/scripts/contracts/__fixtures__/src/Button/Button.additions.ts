// Copyright (c) Meta Platforms, Inc. and affiliates.

// Fixture for scripts/contracts/generate.test.ts: the pipeline proof on Button (rn-library.md section 5).
// The upstream object (packages/native/src/components/Button.ts, Copyright (c) Meta Platforms, Inc. and
// affiliates, MIT) copied unchanged, plus the icon slot DECISIONS A1 declares ahead of upstream.
// Not a component: B03 authors src/Button/Button.additions.ts.
import type {RNAdditions} from '../../../../../src/contract/additions';

export const additions: RNAdditions = {
  name: 'Button',
  baseTarget: 'root',
  callbacks: ['onClick'],
  sameMeaning: {onClick: 'a press, as in Compose'},
  projections: {width: {content: 'auto', fill: '100%'}},
  webOnly: {
    type: 'HTML form submission type',
    name: 'HTML form field name',
    form: 'HTML form owner',
    target: 'HTML link target',
    rel: 'HTML link relationship',
    isIconOnly: 'needs an icon, which has no core slot yet',
  },
  slots: {icon: 'icon'},
  divergesFromUpstream: {
    icon: 'icon slot declared ahead of upstream, DECISIONS A1',
  },
};
