// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for AppShell (rn-library.md section 4; authored by A §1.2: upstream has no components/AppShell.ts).
// Its contract is the `.contract.ts` beside it.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'AppShell',
  baseTarget: 'root',
  slots: {
    children: 'content',
    topNav: 'content',
    sideNav: 'content',
    banner: 'content',
    mobileNav: 'content',
  },
  sameMeaning: {children: "the component's content, as on the web"},
};
