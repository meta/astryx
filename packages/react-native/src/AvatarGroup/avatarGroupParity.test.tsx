// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Web parity pins for AvatarGroupOverflow (docs/parity/web-parity.md; core AvatarGroup/AvatarGroupOverflow.tsx): the
 * "+N" chip pads `space.s2` inline at every size, its count is `font-weight-medium` at 35 % of the avatar size, and its
 * grouped ring is core's 2 px of `backgroundSurface`.
 */
import React from 'react';
import {act} from 'react-test-renderer';
import {renderWithTheme} from '../../test/render';
import {AVATAR_GROUP_RING_DP, AVATAR_SIZE_DP} from '../Avatar/Avatar.styles';
import {
  OVERFLOW_FONT_RATIO,
  useAvatarGroupOverflowStyles,
} from './AvatarGroupOverflow.styles';
import {useAstryx, type Astryx} from '../theme/useAstryx';

/** One style table and the theme it was built from (neutral light). */
function tableOf<T>(hook: () => T): {s: T; a: Astryx} {
  let s: T | undefined;
  let a: Astryx | undefined;
  function Probe(): null {
    s = hook();
    a = useAstryx();
    return null;
  }
  const tree = renderWithTheme(<Probe />);
  act(() => tree.unmount());
  return {s: s as T, a: a as Astryx};
}

describe('AvatarGroupOverflow web parity', () => {
  it('pads space.s2 inline, medium count at core’s ratio, backgroundSurface ring', () => {
    const {s, a} = tableOf(useAvatarGroupOverflowStyles);
    for (const size of ['xsm', 'md', 'xl'] as const) {
      expect(s.size[size].paddingHorizontal).toBe(a.tokens.space.s2);
    }
    expect(s.words.lg).toMatchObject({
      fontWeight: String(a.tokens.font.weight.medium),
      fontSize: Math.round(AVATAR_SIZE_DP.lg * OVERFLOW_FONT_RATIO),
    });
    expect(s.grouped.md).toMatchObject({
      outlineWidth: AVATAR_GROUP_RING_DP,
      outlineColor: a.tokens.color.backgroundSurface,
    });
  });
});
