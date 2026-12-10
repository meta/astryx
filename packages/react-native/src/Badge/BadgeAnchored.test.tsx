// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Badge's anchored mode (Badge with children). It draws exactly what the deprecated IconBadge drew: the trees are
 * compared node for node in both modes and on both platforms, so moving an app from IconBadge to Badge changes nothing
 * on screen. These tests check the view tree, not what a device draws.
 */
import React from 'react';
import type {ReactTestRenderer} from 'react-test-renderer';
import {View} from 'react-native';
import {renderWithTheme} from '../../test/render';
import {selectingPlatform} from '../../test/platform';
import {findByTestID, press} from '../../test/tree';
import {IconBadge} from '../IconBadge/IconBadge';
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
  for (const os of ['ios', 'android'] as const) {
    for (const mode of ['light', 'dark'] as const) {
      it.each(CASES)(
        `draws what IconBadge drew (%s, ${os}, ${mode})`,
        (_name, props) => {
          selectingPlatform(os, () => {
            const old = shape(
              renderWithTheme(
                <IconBadge id="b" {...props}>
                  <View testID="anchor" />
                </IconBadge>,
                {mode},
              ),
            );
            const now = shape(
              renderWithTheme(
                <Badge id="b" {...props}>
                  <View testID="anchor" />
                </Badge>,
                {mode},
              ),
            );
            expect(now).toEqual(old);
          });
        },
      );
    }
  }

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
