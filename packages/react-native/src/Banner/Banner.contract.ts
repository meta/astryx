// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/Banner/Banner.doc.mjs) with this library's additions (./Banner.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here:
//   xstyle (web styling input)
// diverges from upstream: none
// type overrides:
//   collapsible (doc type replaced by `boolean`, DECISIONS A5)
// checkContract warnings: none
// forwarded handle: none
// Base props attach to the container.
import type * as React from 'react';
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';
import type {IconName} from '../icons/registry';

/** Banner core contract: shared by iOS and Android. */
export interface BannerCoreProps extends AstryxSharedBaseProps {
  /** Status type controlling icon and color. */
  status: 'info' | 'warning' | 'error' | 'success';
  /** Title text or ReactNode displayed in the header. */
  title: string;
  /** Description text rendered below the title in the header. */
  description?: string;
  /** Override the default status icon. */
  icon?: IconName;
  /** Whether the banner can be dismissed by the user. */
  isDismissable?: boolean;
  /** Called when the dismiss button is clicked; banner hides itself regardless of whether this is provided. */
  onDismiss?: () => void;
  /** Accessible name and visible tooltip for the dismiss button (pass it already translated). Defaults to "Dismiss <title>" for a string title, so stacked banners are distinguishable; set it when the title is a ReactNode. */
  dismissLabel?: string;
  /** Action content rendered in the header area, end-aligned. Wraps to its own row below the text when the header is too narrow to hold both. */
  endContent?: React.ReactNode;
  /** Container type: card has border-radius; section is full-width with no border-radius for page-level use. */
  container?: 'card' | 'section';
  /** Resting shadow depth. Use for a floating banner that hovers above content; `none` is the default inline banner. A `card`-container banner rounds its shadow to match. */
  elevation?: 'none' | 'low' | 'med' | 'high';
  /** Content rendered in the card-background area below the colored header. Sits behind an expand/collapse toggle unless `collapsible={false}`. */
  children?: React.ReactNode;
  /** Whether the content area (children) sits behind an expand/collapse toggle in the header. On by default, starting collapsed. `false` opts out: children are always visible with no toggle. `{defaultIsOpen: true}` starts open; `{isOpen, onOpenChange}` is controlled. Takes the same CollapsibleConfig as Collapsible. */
  collapsible?: boolean;
}

export const BANNER_CONTRACT: ContractData = {
  name: 'Banner',
  baseTarget: 'container',
  core: {
    status: {
      kind: 'enum',
      required: true,
      values: ['info', 'warning', 'error', 'success'],
    },
    title: {kind: 'string', required: true},
    description: {kind: 'string', required: false},
    icon: {kind: 'icon', required: false},
    isDismissable: {kind: 'boolean', required: false, default: false},
    onDismiss: {kind: 'fn', required: false},
    dismissLabel: {kind: 'string', required: false},
    endContent: {kind: 'content', required: false},
    container: {
      kind: 'enum',
      required: false,
      values: ['card', 'section'],
      default: 'card',
    },
    elevation: {
      kind: 'enum',
      required: false,
      values: ['none', 'low', 'med', 'high'],
      default: 'none',
    },
    children: {kind: 'content', required: false},
    collapsible: {kind: 'boolean', required: false, default: true},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: ['xstyle'],
  divergesFromUpstream: [],
  typeOverrides: ['collapsible'],
};
