// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/Collapsible/Collapsible.doc.mjs) with this library's additions (./Collapsible.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here:
//   animatedLayout (type "AnimatedLayout" has no portable definition yet)
//   ref (web element reference)
//   xstyle (web styling input)
//   className ("className" already means something else in web)
//   style (web styling input)
//   data-testid (web test selector; native platforms use the base id)
// diverges from upstream: none
// type overrides: none
// checkContract warnings: none
// forwarded handle: none
// Base props attach to the root.
import type * as React from 'react';
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';

/** Collapsible core contract: shared by iOS and Android. */
export interface CollapsibleCoreProps extends AstryxSharedBaseProps {
  /** Content shown in the trigger area (always visible). */
  trigger: React.ReactNode;
  /** Content that collapses and expands. */
  children?: React.ReactNode;
  /** Default open state for standalone uncontrolled usage. Ignored when value binds the item to a surrounding CollapsibleGroup. */
  defaultIsOpen?: boolean;
  /** Controlled open state for standalone usage. Ignored when value binds the item to a surrounding CollapsibleGroup. */
  isOpen?: boolean;
  /** Disable the item so its trigger can't be toggled (dimmed, aria-disabled, and out of the tab order). Doesn't collapse an already-open item. */
  isDisabled?: boolean;
  /** Callback invoked when standalone open state changes. A surrounding CollapsibleGroup owns grouped state and calls its onChange instead. */
  onOpenChange?: (isOpen: boolean) => void;
  /** Logical position of Collapsible's disclosure chevron. `end` (default) follows the label, pointing down when collapsed and up when expanded. `start` precedes the label, pointing inward toward content when collapsed (mirrored under RTL) and down when expanded. Inside a CollapsibleGroup this defaults to the group's chevronPosition. */
  chevronPosition?: 'start' | 'end';
  /** Identifier used for group coordination. When set inside a CollapsibleGroup, the group owns open state and its onChange is the notification callback. */
  value?: string;
}

export const COLLAPSIBLE_CONTRACT: ContractData = {
  name: 'Collapsible',
  baseTarget: 'root',
  core: {
    trigger: {kind: 'content', required: true},
    children: {kind: 'content', required: false},
    defaultIsOpen: {kind: 'boolean', required: false, default: true},
    isOpen: {kind: 'boolean', required: false},
    isDisabled: {kind: 'boolean', required: false, default: false},
    onOpenChange: {kind: 'fn', required: false},
    chevronPosition: {
      kind: 'enum',
      required: false,
      values: ['start', 'end'],
      default: 'end',
    },
    value: {kind: 'string', required: false},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: [
    'animatedLayout',
    'ref',
    'xstyle',
    'className',
    'style',
    'data-testid',
  ],
  divergesFromUpstream: [],
  typeOverrides: [],
};
