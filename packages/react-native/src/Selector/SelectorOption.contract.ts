// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/Selector/SelectorOption.doc.mjs) with this library's additions (./SelectorOption.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here: none
// diverges from upstream: none
// type overrides: none
// checkContract warnings: none
// forwarded handle: none
// Base props attach to the root.
import type * as React from 'react';
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';
import type {IconName} from '../icons/registry';

/** SelectorOption core contract: shared by iOS and Android. */
export interface SelectorOptionCoreProps extends AstryxSharedBaseProps {
  /** Primary label text for the item. */
  label: string;
  /** Icon displayed before the label. See `astryx docs icons` for valid semantic names. */
  icon?: IconName;
  /** Secondary description text displayed below the label. */
  description?: string;
  /** How the label and description sit together. 'stacked' puts the description on its own line; 'inline' keeps both on one line so the row fits a fixed-height host. Inside a Selector trigger the trigger's padding sizes itself to whichever layout you pick, so both land on the 4px rhythm; an InputGroup pins the row height and forces 'inline'. */
  layout?: 'stacked' | 'inline';
  /** Additional content rendered after the label and description. */
  endContent?: React.ReactNode;
}

export const SELECTOR_OPTION_CONTRACT: ContractData = {
  name: 'SelectorOption',
  baseTarget: 'root',
  core: {
    label: {kind: 'string', required: true},
    icon: {kind: 'icon', required: false},
    description: {kind: 'string', required: false},
    layout: {
      kind: 'enum',
      required: false,
      values: ['stacked', 'inline'],
      default: 'stacked',
    },
    endContent: {kind: 'content', required: false},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: [],
  divergesFromUpstream: [],
  typeOverrides: [],
};
