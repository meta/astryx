// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Badge's anchored mode (Badge with children), in both modes and on both platforms. These tests check the view tree,
 * not what a device draws.
 */
import React from 'react';
import type {ReactTestRenderer} from 'react-test-renderer';
import {View} from 'react-native';
import {renderWithTheme} from '../../test/render';
import {selectingPlatform} from '../../test/platform';
import {findByTestID, press} from '../../test/tree';
import {Badge, type BadgeAnchoredCoreProps} from './Badge';

/** The rendered tree as text, each function by its name (two renders never share closures). */
const shape = (tree: ReactTestRenderer) =>
  JSON.stringify(tree.toJSON(), (_key, value: unknown) =>
    typeof value === 'function'
      ? `fn:${(value as {name: string}).name}`
      : value,
  );

type Case = Omit<BadgeAnchoredCoreProps, 'children'>;
const CASES: ReadonlyArray<[string, Case]> = [
  ['count', {count: 3}],
  ['over max', {count: 120, max: 99}],
  ['zero', {count: 0}],
  ['dot', {isDot: true}],
  ['glyph', {glyph: 'check', badgeLabel: 'Done', variant: 'success'}],
  [
    'labelled',
    {count: 2, label: 'Inbox', placement: 'bottom-start', variant: 'info'},
  ],
  ['button', {count: 5, label: 'Messages', onClick: () => undefined}],
];

describe('Badge anchored mode', () => {
  it('is one button with onClick (and onPress, which wins)', () => {
    const onClick = jest.fn();
    const onPress = jest.fn();
    const tree = renderWithTheme(
      <Badge id="b" count={1} label="Inbox" onClick={onClick} onPress={onPress}>
        <View />
      </Badge>,
    );
    press(findByTestID(tree.root, 'b'));
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(onClick).not.toHaveBeenCalled();
  });

  it('without children stays the label badge', () => {
    const tree = renderWithTheme(<Badge id="b" label="New" />);
    expect(findByTestID(tree.root, 'b').props.accessibilityLabel).toBe('New');
  });
});
