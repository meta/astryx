// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/Kbd/Kbd.doc.mjs) with this library's additions (./Kbd.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here:
//   xstyle (web styling input)
//   className ("className" already means something else in web)
//   style (web styling input)
//   ref (web element reference)
// diverges from upstream: none
// type overrides: none
// checkContract warnings: none
// forwarded handle: none
// Base props attach to the root.
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';

/** Kbd core contract: shared by iOS and Android. */
export interface KbdCoreProps extends AstryxSharedBaseProps {
  /** Keyboard shortcut string. Use "+" to separate keys. Special keys: mod (⌘ on Apple platforms, Ctrl elsewhere), ctrl, alt and shift (Apple symbols on Apple platforms, Ctrl, Alt and Shift text elsewhere), meta (⌘ on Apple platforms, Win elsewhere and before hydration), enter, backspace, escape, tab, up, down, left, right, plus. Aliases: esc for escape and return for enter. */
  keys: string;
}

export const KBD_CONTRACT: ContractData = {
  name: 'Kbd',
  baseTarget: 'root',
  core: {keys: {kind: 'string', required: true}},
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: ['xstyle', 'className', 'style', 'ref'],
  divergesFromUpstream: [],
  typeOverrides: [],
};
