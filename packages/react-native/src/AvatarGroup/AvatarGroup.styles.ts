// Copyright (c) Meta Platforms, Inc. and affiliates.

// AvatarGroup styles (rn-library.md section 4; proposal B §2.2). The group pads its start edge by the overlap
// every avatar slides under its neighbour (core `--_avatar-group-overlap`), so the first avatar stays inside it.
// The overlap per size is Avatar's `groupOverlap` (a quarter of core's named avatar size).
import type {ViewStyle} from 'react-native';
import {groupOverlap} from '../Avatar/Avatar.styles';
import {AVATAR_SIZES, type AvatarSize} from '../Avatar/internal/context';
import {createStyles} from '../styles/createStyles';

const SIZES = AVATAR_SIZES;

export const useAvatarGroupStyles = createStyles(() => ({
  root: {flexDirection: 'row', alignItems: 'center', flexShrink: 0},
  /** Start padding = the overlap (core AvatarGroup `root`); the avatars' rings are their own content-box borders. */
  inset: Object.fromEntries(
    SIZES.map(size => [size, {paddingStart: groupOverlap(size)}]),
  ) as Record<AvatarSize, ViewStyle>,
}));
