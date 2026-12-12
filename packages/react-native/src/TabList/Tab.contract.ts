// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/TabList/Tab.doc.mjs) with this library's additions (./Tab.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here:
//   panelId (aria-controls; React Native has no relation from a tab to the panel it controls)
//   as (web link component)
//   xstyle (web styling input)
// diverges from upstream: none
// type overrides: none
// checkContract warnings: none
// forwarded handle: none
// Base props attach to the root.
import type * as React from 'react';
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';

/** Tab core contract: shared by iOS and Android. */
export interface TabCoreProps extends AstryxSharedBaseProps {
  /** Unique value for this tab, matched against TabListContext.value. */
  value: string;
  /** Accessible label for this tab. Used as visible text by default, or as aria-label when isLabelHidden is true. */
  label: string;
  /** Whether the label is visually hidden. When true, only the icon and endContent are displayed, and label is used as aria-label for accessibility. */
  isLabelHidden?: boolean;
  /** URL to navigate to; when provided, the tab renders as an anchor element. Ignored in a TabList given an explicit role="tablist". */
  href?: string;
  /** Icon element shown when the tab is not selected. */
  icon?: React.ReactNode;
  /** Icon element shown when the tab is selected; falls back to icon if not provided. */
  selectedIcon?: React.ReactNode;
  /** Content rendered after the label, such as a badge count or status dot. The tab is one button, so endContent holds only non-interactive content: no button, link, InfoTip, or other focusable control. To explain a tab, anchor a Tooltip on the Tab through its ref, render it after the TabList, and put a decorative info Icon here. */
  endContent?: React.ReactNode;
}

export const TAB_CONTRACT: ContractData = {
  name: 'Tab',
  baseTarget: 'root',
  core: {
    value: {kind: 'string', required: true},
    label: {kind: 'string', required: true},
    isLabelHidden: {kind: 'boolean', required: false, default: false},
    href: {kind: 'string', required: false},
    icon: {kind: 'content', required: false},
    selectedIcon: {kind: 'content', required: false},
    endContent: {kind: 'content', required: false},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: ['panelId', 'as', 'xstyle'],
  divergesFromUpstream: [],
  typeOverrides: [],
};
