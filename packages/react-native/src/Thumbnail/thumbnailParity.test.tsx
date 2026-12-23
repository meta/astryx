// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Web parity pins for Thumbnail (docs/parity/web-parity.md; core Thumbnail/Thumbnail.tsx): a 64 px square frame in
 * `radius.element` on `color.neutral`.
 */
import React from 'react';
import {act} from 'react-test-renderer';
import {renderWithTheme} from '../../test/render';
import {THUMBNAIL_SIZE_DP, useThumbnailStyles} from './Thumbnail.styles';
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

describe('Thumbnail web parity', () => {
  it('64 dp frame, radius.element, neutral fill', () => {
    const {s, a} = tableOf(useThumbnailStyles);
    expect(THUMBNAIL_SIZE_DP).toBe(64);
    expect(s.root).toMatchObject({width: 64, height: 64});
    expect(s.surface).toMatchObject({
      borderRadius: a.tokens.radius.element,
      backgroundColor: a.tokens.color.neutral,
    });
  });
});
