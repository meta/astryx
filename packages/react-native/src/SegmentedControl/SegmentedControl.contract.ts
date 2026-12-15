// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/SegmentedControl/SegmentedControl.doc.mjs) with this library's additions (./SegmentedControl.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here:
//   xstyle (web styling input)
// diverges from upstream: none
// type overrides: none
// checkContract warnings: none
// forwarded handle: none
// Base props attach to the root.
import type * as React from 'react';
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';

/** SegmentedControl core contract: shared by iOS and Android. */
export interface SegmentedControlCoreProps extends AstryxSharedBaseProps {
  /** The currently selected value (controlled). */
  value: string;
  /** Callback fired when a segment is selected. */
  onChange: (value: string) => void;
  /** Accessible label for the radio group (used as aria-label, never rendered visually). */
  label: string;
  /** Size variant for the control. */
  size?: 'sm' | 'md' | 'lg';
  /** Layout mode. hug (default) sizes segments to content, capped at the container width (segment labels truncate when it is too narrow); fill stretches them equally to fill the container. */
  layout?: 'hug' | 'fill';
  /** Whether the entire control is disabled. The selected segment keeps the Tab stop, announced as disabled (aria-disabled), and nothing can be selected. */
  isDisabled?: boolean;
  /** Explains why the control is disabled. Applies to the whole-group disabled state (isDisabled), not per segment. With isDisabled, shows a tooltip on hover/keyboard focus, and the reason describes each segment (selection stays blocked). Use this instead of wrapping a disabled SegmentedControl in Tooltip, so the reason is attached to the control itself. */
  disabledMessage?: string;
  /** SegmentedControlItem children. */
  children: React.ReactNode;
}

export const SEGMENTED_CONTROL_CONTRACT: ContractData = {
  name: 'SegmentedControl',
  baseTarget: 'root',
  core: {
    value: {kind: 'string', required: true},
    onChange: {kind: 'fn', required: true},
    label: {kind: 'string', required: true},
    size: {
      kind: 'enum',
      required: false,
      values: ['sm', 'md', 'lg'],
      default: 'md',
    },
    layout: {
      kind: 'enum',
      required: false,
      values: ['hug', 'fill'],
      default: 'hug',
    },
    isDisabled: {kind: 'boolean', required: false, default: false},
    disabledMessage: {kind: 'string', required: false},
    children: {kind: 'content', required: true},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: ['xstyle'],
  divergesFromUpstream: [],
  typeOverrides: [],
};
