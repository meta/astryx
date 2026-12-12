// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/Drawer/Drawer.doc.mjs) with this library's additions (./Drawer.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here:
//   width (a union of different kinds has no Swift or Kotlin form)
// diverges from upstream:
//   onDismissed (Core has no after-close report; a next presentation (a picker after a sheet) must wait until the window is gone, not start at onOpenChange(false))
//   experimental (The same policy as core's, in the library's words: an experimental option may change or go away in a patch release)
// library additions (core does not document them; offered on iOS and Android): onDismissed
// type overrides: none
// checkContract warnings: none
// forwarded handle: none
// Base props attach to the container.
import type * as React from 'react';
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';

/** Drawer core contract: shared by iOS and Android. */
export interface DrawerCoreProps extends AstryxSharedBaseProps {
  /** Whether the drawer is open. Fully controlled; pair with onOpenChange. */
  isOpen: boolean;
  /** Called when the drawer requests an open-state change. Escape and a scrim click call it with false as purpose allows; a DrawerHeader given the same callback calls it from its close button. The caller owns the open state. With sibling drawers open, Escape only closes the last-opened one. */
  onOpenChange: (isOpen: boolean) => void;
  /** Accessible label for the drawer. Required; the drawer has no built-in heading to derive a name from. */
  label: string;
  /** Drawer content, rendered inside a full-height scrollable area. Compose your own header/body/footer; an element with data-autofocus is focused on open. Children stay mounted during the exit animation; keep the last-selected item rendered instead of nulling content on close. */
  children: React.ReactNode;
  /** Edge the drawer slides from: 'end' is right in LTR (the inspector convention), 'start' is left. Inline axis only; for a bottom sheet use BottomSheet. */
  side?: 'start' | 'end';
  /** Experimental options: anything in this object may change or go away in a patch release, and omitting it keeps the stable behavior. isFullWidthOnMobile (default false) covers the full viewport width below the 640px mobile breakpoint instead of preserving the default 56px reveal of the page behind, which makes the drawer read as an overlay, not a navigation. */
  experimental?: {isFullWidthOnMobile?: boolean};
  /** Modal scrim behind the drawer. true uses showModal() (top layer, focus trap, scroll lock; clicking the scrim closes unless purpose prevents it; modal only); false uses the manual Popover API for a non-modal top-layer overlay that does NOT trap focus and keeps the page behind interactive. */
  hasScrim?: boolean;
  /** Configures implicit dismissal, matching Dialog. info: Escape and a scrim click close. form: Escape closes, a scrim click does not. required: neither closes (Escape is consumed) and a modal drawer is exposed as an alertdialog, so give its content a way out. A non-modal drawer has no scrim, so form and info behave the same. */
  purpose?: 'required' | 'form' | 'info';
  /** Internal padding of the drawer content using the spacing scale, matching Dialog. When omitted, uses the theme default for drawers: --spacing-4 (16px) unless the theme sets padding on drawer. Pass 0 for a full-bleed content area. A lone Section child escapes the padding, bleed children such as Table and Divider compensate against it, and a Layout picks it up for its regions. The content area's block-end edge adds the home-indicator safe area on top in every mode. */
  padding?: 0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10;
  /** Called once the drawer has fully left the screen (its window is gone), whatever closed it: a swipe, Close, the scrim, back or escape, or `isOpen` set to false. Not called when it unmounts or while it is hidden (`isHidden`). Use `onDismissed` (not `onOpenChange(false)`) to present the next surface. */
  onDismissed?: () => void;
}

export const DRAWER_CONTRACT: ContractData = {
  name: 'Drawer',
  baseTarget: 'container',
  core: {
    isOpen: {kind: 'boolean', required: true},
    onOpenChange: {kind: 'fn', required: true},
    label: {kind: 'string', required: true},
    children: {kind: 'content', required: true},
    side: {
      kind: 'enum',
      required: false,
      values: ['start', 'end'],
      default: 'end',
    },
    experimental: {kind: 'record', required: false},
    hasScrim: {kind: 'boolean', required: false, default: true},
    purpose: {
      kind: 'enum',
      required: false,
      values: ['required', 'form', 'info'],
      default: 'info',
    },
    padding: {
      kind: 'numberEnum',
      required: false,
      values: [0, 0.5, 1, 1.5, 2, 3, 4, 5, 6, 8, 10],
    },
    onDismissed: {kind: 'fn', required: false},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: ['width'],
  divergesFromUpstream: ['onDismissed', 'experimental'],
  typeOverrides: [],
};
