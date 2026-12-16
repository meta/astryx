// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/Collapsible/CollapsibleGroup.doc.mjs) with this library's additions (./CollapsibleGroup.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here:
//   ref (web element reference)
//   xstyle (web styling input)
//   className ("className" already means something else in web)
//   style (web styling input)
//   data-testid (web test selector; native platforms use the base id)
// diverges from upstream: none
// type overrides:
//   defaultValue (doc type replaced by `string[]`, DECISIONS A5)
//   value (doc type replaced by `string[]`, DECISIONS A5)
//   onChange (doc type replaced by `(value: string[]) => void`, DECISIONS A5)
// checkContract warnings: none
// forwarded handle: none
// Base props attach to the container.
import type * as React from 'react';
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';

/** CollapsibleGroup core contract: shared by iOS and Android. */
export interface CollapsibleGroupCoreProps extends AstryxSharedBaseProps {
  /** Whether one or many items can be open simultaneously. */
  type?: 'single' | 'multiple';
  /** Default open item(s) for uncontrolled usage. Use a string for single mode and an array for multiple mode. */
  defaultValue?: ReadonlyArray<string>;
  /** Controlled open item(s). */
  value?: ReadonlyArray<string>;
  /** Callback invoked when the set of open items changes. */
  onChange?: (value: ReadonlyArray<string>) => void;
  /** Whether to draw hairline dividers between the group's items. When set, the group renders a wrapper div and items default to 'balanced' density. Pair with bare Collapsible children; Card-wrapped items provide their own separation. */
  hasDividers?: boolean;
  /** Row density controlling trigger and content block padding on the group's items. Defaults to 'balanced' when dividers are shown; otherwise items keep their default unpadded look. */
  density?: 'compact' | 'balanced' | 'spacious';
  /** Logical position shared by the group's direct Collapsible items. `end` is the default trailing indicator; `start` is a leading disclosure arrow that points inward when collapsed (mirrored under RTL) and down when expanded. An individual Collapsible can still override it. */
  chevronPosition?: 'start' | 'end';
  /** Collapsible instances to coordinate. */
  children: React.ReactNode;
}

export const COLLAPSIBLE_GROUP_CONTRACT: ContractData = {
  name: 'CollapsibleGroup',
  baseTarget: 'container',
  core: {
    type: {
      kind: 'enum',
      required: false,
      values: ['single', 'multiple'],
      default: 'single',
    },
    defaultValue: {kind: 'array', required: false},
    value: {kind: 'array', required: false},
    onChange: {kind: 'fn', required: false},
    hasDividers: {kind: 'boolean', required: false, default: false},
    density: {
      kind: 'enum',
      required: false,
      values: ['compact', 'balanced', 'spacious'],
    },
    chevronPosition: {
      kind: 'enum',
      required: false,
      values: ['start', 'end'],
      default: 'end',
    },
    children: {kind: 'content', required: true},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: ['ref', 'xstyle', 'className', 'style', 'data-testid'],
  divergesFromUpstream: [],
  typeOverrides: ['defaultValue', 'value', 'onChange'],
};
