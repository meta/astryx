// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/CommandPalette/CommandPaletteInput.doc.mjs) with this library's additions (./CommandPaletteInput.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here:
//   xstyle (web styling input)
// diverges from upstream: none
// type overrides: none
// checkContract warnings: none
// forwarded handle: InputHandle on the control (DECISIONS A6)
// Base props attach to the control.
import type * as React from 'react';
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';

/** CommandPaletteInput core contract: shared by iOS and Android. */
export interface CommandPaletteInputCoreProps extends AstryxSharedBaseProps {
  /** Placeholder text for the input. */
  placeholder?: string;
  /** Accessible label for the query field, announced by screen readers. Defaults to the translated "Search commands"; the placeholder is never used as the name. */
  label?: string;
  /** Auto-focus the input when mounted. Automatically disabled when inside an inline command palette. */
  hasAutoFocus?: boolean;
  /** Content rendered at the trailing end of the input, after the spinner. Use for clear buttons or keyboard shortcut hints. */
  endContent?: React.ReactNode;
  /** Search value. When omitted inside CommandPalette, reads from context. */
  value?: string;
  /** Called when search value changes. When omitted inside CommandPalette, writes to context. */
  onValueChange?: (value: string) => void;
}

export const COMMAND_PALETTE_INPUT_CONTRACT: ContractData = {
  name: 'CommandPaletteInput',
  baseTarget: 'control',
  core: {
    placeholder: {kind: 'string', required: false, default: 'Search…'},
    label: {kind: 'string', required: false},
    hasAutoFocus: {kind: 'boolean', required: false, default: true},
    endContent: {kind: 'content', required: false},
    value: {kind: 'string', required: false},
    onValueChange: {kind: 'fn', required: false},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: ['xstyle'],
  divergesFromUpstream: [],
  typeOverrides: [],
};
