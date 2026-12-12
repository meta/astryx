// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/AvatarGroup/AvatarGroup.doc.mjs) with this library's additions (./AvatarGroup.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here:
//   ref (web element reference)
//   xstyle (web styling input)
//   data-testid (web test selector; native platforms use the base id)
// diverges from upstream:
//   size (core's numeric sizes beside the named ones, as on Avatar (a group's size wins over its avatars', so it offers the same scale))
// core pixel values offered beside the names:
//   size (16, 20, 24, 32, 36, 40, 48, 60, 64, 72, 96, 128, 144, 180)
// type overrides: none
// checkContract warnings: none
// forwarded handle: none
// Base props attach to the root.
import type * as React from 'react';
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';

/** AvatarGroup core contract: shared by iOS and Android. */
export interface AvatarGroupCoreProps extends AstryxSharedBaseProps {
  /** Avatar children, optionally followed by one AvatarGroupOverflow. Consumers handle slicing to the desired visible count. */
  children: React.ReactNode;
  /** Size applied to all avatars: named sizes are 'xsm' (20px), 'sm' (24px), 'md' (36px), 'lg' (48px), and 'xl' (128px); numeric sizes must be one of the pixel values listed in the type. The group's size always overrides each child Avatar's size, including when the group uses its default size. Native values: `xsm` is the web's `"xsm"`, `sm` is the web's `"sm"`, `md` is the web's `"md"`, `lg` is the web's `"lg"`, `xl` is the web's `"xl"`. */
  size?:
    | 'xsm'
    | 'sm'
    | 'md'
    | 'lg'
    | 'xl'
    | 16
    | 20
    | 24
    | 32
    | 36
    | 40
    | 48
    | 60
    | 64
    | 72
    | 96
    | 128
    | 144
    | 180;
  /** Shape applied to all avatars via context, overriding each avatar's own shape prop. Also applied to AvatarGroupOverflow's "+N" indicator. */
  shape?: 'circle' | 'rounded' | 'square';
}

export const AVATAR_GROUP_CONTRACT: ContractData = {
  name: 'AvatarGroup',
  baseTarget: 'root',
  core: {
    children: {kind: 'content', required: true},
    size: {
      kind: 'enum',
      required: false,
      values: [
        'xsm',
        'sm',
        'md',
        'lg',
        'xl',
        16,
        20,
        24,
        32,
        36,
        40,
        48,
        60,
        64,
        72,
        96,
        128,
        144,
        180,
      ],
      default: 'md',
    },
    shape: {
      kind: 'enum',
      required: false,
      values: ['circle', 'rounded', 'square'],
      default: 'circle',
    },
  },
  platforms: {ios: [], android: []},
  projections: {size: {xsm: 'xsm', sm: 'sm', md: 'md', lg: 'lg', xl: 'xl'}},
  webOnly: ['ref', 'xstyle', 'data-testid'],
  divergesFromUpstream: ['size'],
  typeOverrides: [],
};
