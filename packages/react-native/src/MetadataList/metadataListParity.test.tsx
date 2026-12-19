// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Web parity pins for MetadataList and MetadataListItem (docs/parity/web-parity.md; core MetadataList/*.tsx): row gaps
 * s2 beside start labels, s3 under top labels, s4 in multi-column and horizontal layouts; the label is body text in
 * `font-weight-medium`, `space.s4` from its value and `space.s2` from its icon.
 */
import React from 'react';
import {act} from 'react-test-renderer';
import {renderWithTheme} from '../../test/render';
import {useMetadataListStyles} from './MetadataList.styles';
import {useMetadataListItemStyles} from './MetadataListItem.styles';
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

describe('MetadataList web parity', () => {
  it('row gaps by layout', () => {
    const {s, a} = tableOf(useMetadataListStyles);
    expect(s.vertical.start.rowGap).toBe(a.tokens.space.s2);
    expect(s.vertical.top.rowGap).toBe(a.tokens.space.s3);
    expect(s.multi.rowGap).toBe(a.tokens.space.s4);
    expect(s.horizontal).toMatchObject({
      rowGap: a.tokens.space.s4,
      columnGap: a.tokens.space.s4,
    });
    expect(s.title.marginBottom).toBe(a.tokens.space.s3);
  });

  it('label: body size, medium weight, textSecondary; gaps s4 to the value and s2 to the icon', () => {
    const {s, a} = tableOf(useMetadataListItemStyles);
    expect(s.labelWords).toMatchObject({
      fontSize: a.tokens.font.body.size,
      fontWeight: String(a.tokens.font.weight.medium),
      color: a.tokens.color.textSecondary,
    });
    expect(s.start.columnGap).toBe(a.tokens.space.s4);
    expect(s.label.columnGap).toBe(a.tokens.space.s2);
  });
});
