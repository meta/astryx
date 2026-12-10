// Copyright (c) Meta Platforms, Inc. and affiliates.

// HAND-WRITTEN CONTRACT: no core .doc.mjs; reduced from packages/core/src/Toolbar/Toolbar.doc.mjs by A §1.2
// Core has no docked accessory surface. The
// bar is a toolbar region (core Toolbar's `label` names it) whose look follows where it is placed: drawn by the library
// as a floating bar (the fallback above the tab bar), or as the content of the system's tab accessory (iOS 26
// `UITabAccessory`, with its `regular` and `inline` placements). Positioning above the tab bar is the navigation
// tier's (`useDockedBar`, @astryxdesign/react-native/navigation).
// web-only, not offered here: none (no web counterpart)
// diverges from upstream: none (no upstream contract)
// type overrides: none
// checkContract warnings: none (not run: hand-written)
// forwarded handle: none
// Base props attach to the root.
import type * as React from 'react';
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';

/** DockedBar core contract: shared by iOS and Android. */
export interface DockedBarCoreProps extends AstryxSharedBaseProps {
  /** The bar's content (a mini player's artwork, title and transport buttons). */
  children: React.ReactNode;
  /** The region's name for screen readers (core Toolbar `label`). */
  label: string;
  /** `floating`: drawn by the library (iOS: an inset bar on the surface material with the medium shadow; Android: Material 3's full-width band on the surface fill). `regular` / `inline`: inside the system tab accessory (iOS 26), which draws the glass, so the bar draws only its content; `inline` is the compact row beside a minimized tab bar. */
  placement?: 'floating' | 'regular' | 'inline';
  /** Called with the bar's height whenever it changes (the navigation tier turns it into scroll and toast clearance). */
  onHeightChange?: (height: number) => void;
}

export const DOCKED_BAR_CONTRACT: ContractData = {
  name: 'DockedBar',
  baseTarget: 'root',
  core: {
    children: {kind: 'content', required: true},
    label: {kind: 'string', required: true},
    placement: {
      kind: 'enum',
      required: false,
      values: ['floating', 'regular', 'inline'],
      default: 'floating',
    },
    onHeightChange: {kind: 'fn', required: false},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: [],
  divergesFromUpstream: [],
  typeOverrides: [],
};
