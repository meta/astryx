// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/MobileNav/MobileNav.doc.mjs) with this library's additions (./MobileNav.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here:
//   width (the panel is drawn by the presenting Drawer (B09), which sizes it by its own rule (a 400 dp budget, at most the window less 56 dp below 640 dp) and takes no width input)
// diverges from upstream: none
// type overrides: none
// checkContract warnings: none
// forwarded handle: none
// Base props attach to the container.
import type * as React from 'react';
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';

/** MobileNav core contract: shared by iOS and Android. */
export interface MobileNavCoreProps extends AstryxSharedBaseProps {
  /** Whether the drawer is open. Inside AppShell, this is managed automatically via context. Outside AppShell, provide this prop to control the drawer yourself. */
  isOpen?: boolean;
  /** Called when the drawer visibility changes (backdrop click, Escape key, or close button). Inside AppShell, this is managed automatically via context. On a phone or tablet (a coarse primary pointer), the drawer takes no tap or drag while it slides in; keys and assistive technology still act. After a close, focus returns to the element that opened it once its dialog closes. */
  onOpenChange?: (isOpen: boolean) => void;
  /** Drawer content: typically SideNavSection/SideNavItem, or any ReactNode. */
  children: React.ReactNode;
  /** Header content for the drawer. Rendered next to the close button. Pass a string for a simple text heading, or a ReactNode for custom content (logo, search bar, etc.). */
  header?: React.ReactNode;
  /** Which side the drawer slides from. Start is left in LTR, right in RTL. Auto picks a side based on the trigger position. */
  side?: 'start' | 'end' | 'auto';
}

export const MOBILE_NAV_CONTRACT: ContractData = {
  name: 'MobileNav',
  baseTarget: 'container',
  core: {
    isOpen: {kind: 'boolean', required: false},
    onOpenChange: {kind: 'fn', required: false},
    children: {kind: 'content', required: true},
    header: {kind: 'content', required: false},
    side: {
      kind: 'enum',
      required: false,
      values: ['start', 'end', 'auto'],
      default: 'auto',
    },
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: ['width'],
  divergesFromUpstream: [],
  typeOverrides: [],
};
