// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/Dialog/DialogHeader.doc.mjs) with this library's additions (./DialogHeader.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here: none
// diverges from upstream: none
// type overrides:
//   onOpenChange (doc type replaced by `(isOpen: boolean) => void`, DECISIONS A5)
// checkContract warnings: none
// forwarded handle: none
// Base props attach to the root.
import type * as React from 'react';
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';

/** DialogHeader core contract: shared by iOS and Android. */
export interface DialogHeaderCoreProps extends AstryxSharedBaseProps {
  /** Dialog title, rendered inside the focusable h2 (receives focus on open; its text content labels the dialog via aria-labelledby unless the Dialog has an explicit aria-label/aria-labelledby). Keep it inline, non-interactive, and non-empty. */
  title?: React.ReactNode;
  /** Subtitle below the title. Accepts inline content such as a Link; avoid block elements. */
  subtitle?: React.ReactNode;
  /** Close button callback (no button if omitted). */
  onOpenChange?: (isOpen: boolean) => void;
  /** Content before the title (e.g., a back button). */
  startContent?: React.ReactNode;
  /** Content after the title, before close button. */
  endContent?: React.ReactNode;
  /** Selects compensation axes for the end-content slot. Omit to preserve automatic close-action compensation. */
  endContentEdgeCompensation?: 'inline' | 'block' | 'all';
  /** Adds border at the bottom edge. */
  hasDivider?: boolean;
}

export const DIALOG_HEADER_CONTRACT: ContractData = {
  name: 'DialogHeader',
  baseTarget: 'root',
  core: {
    title: {kind: 'content', required: false},
    subtitle: {kind: 'content', required: false},
    onOpenChange: {kind: 'fn', required: false},
    startContent: {kind: 'content', required: false},
    endContent: {kind: 'content', required: false},
    endContentEdgeCompensation: {
      kind: 'enum',
      required: false,
      values: ['inline', 'block', 'all'],
    },
    hasDivider: {kind: 'boolean', required: false, default: true},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: [],
  divergesFromUpstream: [],
  typeOverrides: ['onOpenChange'],
};
