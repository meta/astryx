// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for AvatarGroup (rn-library.md section 4; authored by A §1.2: upstream has no
// components/AvatarGroup.ts). `size` takes the same named-size projection as upstream's Avatar additions, so a
// group and its avatars offer the same sizes. Its contract is the `.contract.ts` beside it.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'AvatarGroup',
  /** The row View that holds the stacked avatars; `id`/`isHidden` land on it. */
  baseTarget: 'root',
  slots: {
    /** Avatar parts, many, optionally followed by one AvatarGroupOverflow. */
    children: 'content',
  },
  sameMeaning: {children: "the component's content, as on the web"},
  // The named sizes every platform draws (as upstream Avatar), with core's pixel sizes beside them as on Avatar.
  projections: {
    size: {xsm: 'xsm', sm: 'sm', md: 'md', lg: 'lg', xl: 'xl'},
  },
  divergesFromUpstream: {
    size: "core's numeric sizes beside the named ones, as on Avatar (a group's size wins over its avatars', so it offers the same scale)",
  },
  numericValues: {
    size: [16, 20, 24, 32, 36, 40, 48, 60, 64, 72, 96, 128, 144, 180],
  },
  webOnly: {
    'data-testid': 'web test selector; native platforms use the base id',
  },
};
