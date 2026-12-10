// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Web parity pin for Icon (docs/parity/web-parity.md; core Icon/Icon.tsx `colorStyles.accent`): accent icons are inked
 * with `color.accent`, not an icon token.
 */
import React from 'react';
import {act} from 'react-test-renderer';
import {renderWithTheme} from '../../test/render';
import {useIconStyles} from './Icon.styles';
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

describe('Icon web parity', () => {
  it('accent is color.accent', () => {
    const {s, a} = tableOf(useIconStyles);
    expect(s.color.accent.tintColor).toBe(a.tokens.color.accent);
  });
});
