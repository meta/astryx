// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/Dialog/Dialog.doc.mjs) with this library's additions (./Dialog.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here:
//   width (DECISIONS A4)
//   maxHeight (a union of different kinds has no Swift or Kotlin form)
//   position (type "DialogPosition" has no portable definition yet)
//   padding (DECISIONS A4)
// diverges from upstream:
//   onDismissed (Core has no after-close report; a next presentation (a picker after a sheet) must wait until the window is gone, not start at onOpenChange(false))
// library additions (core does not document them; offered on iOS and Android): onDismissed
// type overrides:
//   onOpenChange (doc type replaced by `(isOpen: boolean) => void`, DECISIONS A5)
// checkContract warnings: none
// forwarded handle: none
// Base props attach to the container.
import type * as React from 'react';
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';

/** Dialog core contract: shared by iOS and Android. */
export interface DialogCoreProps extends AstryxSharedBaseProps {
  /** Whether the dialog is open. */
  isOpen: boolean;
  /** Callback when dialog visibility changes. */
  onOpenChange: (isOpen: boolean) => void;
  /** Dialog content. */
  children: React.ReactNode;
  /** Dialog variant: fullscreen expands to fill the entire viewport. */
  variant?: 'standard' | 'fullscreen';
  /** Controls dismissal behavior: required disables Escape and backdrop click; form disables backdrop click after interaction; info allows both. */
  purpose?: 'required' | 'form' | 'info';
  /** Renders dialog content inline without the <dialog> element, backdrop, or modal behavior. For documentation previews and showcases only. */
  isInline?: boolean;
  /** Called once the dialog has fully left the screen (its window is gone), whatever closed it: its own actions, the scrim, back or escape, or `isOpen` set to false. Not called when it unmounts or while it is hidden (`isHidden`). Use `onDismissed` (not `onOpenChange(false)`) to present the next surface. */
  onDismissed?: () => void;
}

export const DIALOG_CONTRACT: ContractData = {
  name: 'Dialog',
  baseTarget: 'container',
  core: {
    isOpen: {kind: 'boolean', required: true},
    onOpenChange: {kind: 'fn', required: true},
    children: {kind: 'content', required: true},
    variant: {
      kind: 'enum',
      required: false,
      values: ['standard', 'fullscreen'],
      default: 'standard',
    },
    purpose: {
      kind: 'enum',
      required: false,
      values: ['required', 'form', 'info'],
      default: 'info',
    },
    isInline: {kind: 'boolean', required: false, default: false},
    onDismissed: {kind: 'fn', required: false},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: ['width', 'maxHeight', 'position', 'padding'],
  divergesFromUpstream: ['onDismissed'],
  typeOverrides: ['onOpenChange'],
};
