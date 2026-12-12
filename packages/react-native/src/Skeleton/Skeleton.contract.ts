// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/Skeleton/Skeleton.doc.mjs) with this library's additions (./Skeleton.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here: none
// diverges from upstream: none
// type overrides:
//   width (doc type replaced by `number`, DECISIONS A5)
//   height (doc type replaced by `number`, DECISIONS A5)
// checkContract warnings: none
// forwarded handle: none
// Base props attach to the root.
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';

/** Skeleton core contract: shared by iOS and Android. */
export interface SkeletonCoreProps extends AstryxSharedBaseProps {
  /** Width in pixels (number) or CSS value (string). */
  width?: number;
  /** Height in pixels (number) or CSS value (string). */
  height?: number;
  /** Border radius using design token scale. Use none for sharp corners, rounded for fully rounded (avatars, pills, circles). Native values: `0` is the web's `"0"`, `1` is the web's `"1"`, `2` is the web's `"2"`, `3` is the web's `"3"`, `4` is the web's `"4"`, `none` is the web's `"none"`, `rounded` is the web's `"rounded"`. */
  radius?: '0' | '1' | '2' | '3' | '4' | 'none' | 'rounded';
  /** Index for staggered animation timing. For element at index n, animation starts at DELAY_TIME + (STAGGER_TIME × n). */
  index?: number;
}

export const SKELETON_CONTRACT: ContractData = {
  name: 'Skeleton',
  baseTarget: 'root',
  core: {
    width: {kind: 'number', required: false, default: '100%'},
    height: {kind: 'number', required: false, default: '100%'},
    radius: {
      kind: 'enum',
      required: false,
      values: ['0', '1', '2', '3', '4', 'none', 'rounded'],
      default: 3,
    },
    index: {kind: 'number', required: false, default: 0},
  },
  platforms: {ios: [], android: []},
  projections: {
    radius: {
      '0': '0',
      '1': '1',
      '2': '2',
      '3': '3',
      '4': '4',
      none: 'none',
      rounded: 'rounded',
    },
  },
  webOnly: [],
  divergesFromUpstream: [],
  typeOverrides: ['width', 'height'],
};
