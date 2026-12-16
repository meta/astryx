// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/AppShell/AppShell.doc.mjs) with this library's additions (./AppShell.additions.ts).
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

/** AppShell core contract: shared by iOS and Android. */
export interface AppShellCoreProps extends AstryxSharedBaseProps {
  /** Main content area, rendered inside a <main> element. */
  children?: React.ReactNode;
  /** Padding for the main content area. Set based on the dominant content pattern: 4 (16px) for forms/settings/text, 0 for dashboards/maps/tables. Override individual sections with Section. */
  contentPadding?: 0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10;
  /** Top navigation slot, typically TopNav. */
  topNav?: React.ReactNode;
  /** Side navigation slot, typically SideNav. */
  sideNav?: React.ReactNode;
  /** Mobile navigation configuration. Accepts false (disable), a config object (tune auto behavior), or ReactNode (full custom drawer). The config object is {hasToggle?: boolean, isOpen?: boolean, onOpenChange?: (isOpen: boolean) => void, content?: ReactNode, breakpoint?: 'sm' | 'md' | 'lg' | 'xl' | '2xl' | 'none', defaultIsMobile?: boolean}; breakpoint defaults to 'md', resolves through the nearest Theme's widthBreakpoints, and switches to the wider layout at equality. 'none' is always non-mobile and ignores defaultIsMobile. */
  mobileNav?: React.ReactNode;
  /** Banner slot for system-wide announcements, placed above the topNav. */
  banner?: React.ReactNode;
  /** Height behavior: 'fill' makes the shell fill the viewport (100dvh) with independent scroll containers; 'auto' lets the shell grow with content and uses sticky positioning for nav. */
  height?: 'fill' | 'auto';
  /** Navigation background style controlling how nav areas contrast with content. 'wash' uses wash background, 'surface' uses surface background, 'section' adds dividers between nav and content, 'elevated' uses wash nav with elevated surface content and border radius. */
  variant?: 'wash' | 'surface' | 'section' | 'elevated';
}

export const APP_SHELL_CONTRACT: ContractData = {
  name: 'AppShell',
  baseTarget: 'root',
  core: {
    children: {kind: 'content', required: false},
    contentPadding: {
      kind: 'numberEnum',
      required: false,
      values: [0, 0.5, 1, 1.5, 2, 3, 4, 5, 6, 8, 10],
      default: 0,
    },
    topNav: {kind: 'content', required: false},
    sideNav: {kind: 'content', required: false},
    mobileNav: {kind: 'content', required: false},
    banner: {kind: 'content', required: false},
    height: {
      kind: 'enum',
      required: false,
      values: ['fill', 'auto'],
      default: 'fill',
    },
    variant: {
      kind: 'enum',
      required: false,
      values: ['wash', 'surface', 'section', 'elevated'],
      default: 'elevated',
    },
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: ['xstyle'],
  divergesFromUpstream: [],
  typeOverrides: [],
};
