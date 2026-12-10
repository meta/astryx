// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Web parity pins for Avatar and AvatarStatusDot (docs/parity/web-parity.md; core Avatar/Avatar.tsx, AvatarStatusDot.tsx):
 * initials in `font-weight-medium`, the grouped ring core's 2 px of `backgroundSurface`, the status dot's ring and
 * neutral fill `backgroundSurface` with a `textSecondary` neutral glyph.
 */
import React from 'react';
import {act} from 'react-test-renderer';
import {renderWithTheme} from '../../test/render';
import {AVATAR_GROUP_RING_DP, useAvatarStyles} from './Avatar.styles';
import {useAvatarStatusDotStyles} from './AvatarStatusDot.styles';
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

describe('Avatar web parity', () => {
  it('initials are medium weight; the grouped ring is core’s 2 px of backgroundSurface', () => {
    const {s, a} = tableOf(useAvatarStyles);
    expect(s.initials.md.fontWeight).toBe(String(a.tokens.font.weight.medium));
    expect(AVATAR_GROUP_RING_DP).toBe(2);
    expect(s.grouped.md).toMatchObject({
      borderWidth: AVATAR_GROUP_RING_DP,
      borderColor: a.tokens.color.backgroundSurface,
      backgroundColor: a.tokens.color.backgroundSurface,
      boxSizing: 'content-box',
    });
  });

  it('status dot: backgroundSurface ring and neutral fill, textSecondary neutral glyph', () => {
    const {s, a} = tableOf(useAvatarStatusDotStyles);
    expect(s.root.borderColor).toBe(a.tokens.color.backgroundSurface);
    expect(s.variant.neutral.backgroundColor).toBe(
      a.tokens.color.backgroundSurface,
    );
    expect(s.neutralRing.borderColor).toBe(a.tokens.color.textSecondary);
  });
});
