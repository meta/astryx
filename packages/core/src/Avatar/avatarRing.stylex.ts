// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file avatarRing.stylex.ts
 * @output `avatarRing`: the width of the surface-colored ring that an Avatar
 *   draws outside its box inside an AvatarGroup
 * @position Read by Avatar's group ring and by CommentPin, which offsets its
 *   grouped faces by the same width
 */

import * as stylex from '@stylexjs/stylex';

export const avatarRing = stylex.defineConsts({
  width: '2px',
});
