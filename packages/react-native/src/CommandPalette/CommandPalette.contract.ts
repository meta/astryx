// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/CommandPalette/CommandPalette.doc.mjs) with this library's additions (./CommandPalette.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here:
//   renderItem (render function; it returns web UI)
//   width (a union of different kinds has no Swift or Kotlin form)
//   maxHeight (a union of different kinds has no Swift or Kotlin form)
// diverges from upstream: none
// type overrides:
//   searchSource (doc type replaced by `SearchSource`, DECISIONS A5)
// checkContract warnings: none
// library types, imported:
//   SearchSource (src/internal/searchSource)
// forwarded handle: none
// Base props attach to the container.
import type * as React from 'react';
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';
import type {SearchSource} from '../internal/searchSource';

/** CommandPalette core contract: shared by iOS and Android. */
export interface CommandPaletteCoreProps extends AstryxSharedBaseProps {
  /** Whether the command palette dialog is visible. */
  isOpen: boolean;
  /** Called when the palette visibility changes. */
  onOpenChange: (isOpen: boolean) => void;
  /** Search source providing items via search(query) and bootstrap(). Use createStaticSource for static lists. */
  searchSource: SearchSource;
  /** Input slot. Defaults to CommandPaletteInput with standard behavior. */
  input?: React.ReactNode;
  /** Footer slot. Defaults to CommandPaletteFooter showing keyboard hints. */
  footer?: React.ReactNode;
  /** Content shown when a search query returns no results. */
  emptySearchText?: React.ReactNode;
  /** Content shown when there is no search query and bootstrap() returns nothing. */
  emptyBootstrapText?: React.ReactNode;
  /** Controlled selected value for picker mode. */
  value?: string;
  /** Called when the selected value changes in picker mode. */
  onValueChange?: (value: string) => void;
  /** Accessible label for the command palette dialog. */
  label?: string;
  /** Renders command palette content inline without modal behavior. Automatically disables input auto-focus and initial highlighted-item auto-scroll. For documentation previews and showcases only. */
  isInline?: boolean;
}

export const COMMAND_PALETTE_CONTRACT: ContractData = {
  name: 'CommandPalette',
  baseTarget: 'container',
  core: {
    isOpen: {kind: 'boolean', required: true},
    onOpenChange: {kind: 'fn', required: true},
    searchSource: {kind: 'named', required: true},
    input: {kind: 'content', required: false},
    footer: {kind: 'content', required: false},
    emptySearchText: {kind: 'content', required: false, default: 'No results'},
    emptyBootstrapText: {
      kind: 'content',
      required: false,
      default: 'Type to search',
    },
    value: {kind: 'string', required: false},
    onValueChange: {kind: 'fn', required: false},
    label: {kind: 'string', required: false, default: 'Command palette'},
    isInline: {kind: 'boolean', required: false, default: false},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: ['renderItem', 'width', 'maxHeight'],
  divergesFromUpstream: [],
  typeOverrides: ['searchSource'],
};
