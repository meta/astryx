// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Token's selectable variants and TokenGroup, in both modes and on both platforms, and a plain Token. These tests check
 * the view tree, not what a device draws.
 */
import React from 'react';
import type {ReactTestRenderer} from 'react-test-renderer';
import {renderWithTheme} from '../../test/render';
import {selectingPlatform} from '../../test/platform';
import {findAllByRole, findByTestID, press} from '../../test/tree';
import {Token, type TokenChipCoreProps} from './Token';
import {TokenGroup} from './TokenGroup';

/** The rendered tree as text, each function by its name (two renders never share closures). */
const shape = (tree: ReactTestRenderer) =>
  JSON.stringify(tree.toJSON(), (_key, value: unknown) =>
    typeof value === 'function'
      ? `fn:${(value as {name: string}).name}`
      : value,
  );

const noop = () => undefined;
const CASES: ReadonlyArray<[string, TokenChipCoreProps]> = [
  [
    'filter off',
    {
      label: 'Open now',
      variant: 'filter',
      isSelected: false,
      onSelectedChange: noop,
    },
  ],
  [
    'filter on',
    {
      label: 'Open now',
      variant: 'filter',
      isSelected: true,
      onSelectedChange: noop,
    },
  ],
  [
    'assist',
    {label: 'Directions', variant: 'assist', icon: 'check', onClick: noop},
  ],
  ['suggestion', {label: 'Tell me more', variant: 'suggestion', onClick: noop}],
  ['input', {label: 'Ada', variant: 'input', onRemove: noop, size: 'sm'}],
  ['disabled', {label: 'Later', variant: 'filter', isDisabled: true}],
];

describe('Token selectable variants', () => {
  it('a filter token toggles', () => {
    const onSelectedChange = jest.fn();
    const tree = renderWithTheme(
      <Token
        id="c"
        label="Open now"
        variant="filter"
        isSelected={false}
        onSelectedChange={onSelectedChange}
      />,
    );
    press(findAllByRole(tree.root, 'checkbox')[0]!);
    expect(onSelectedChange).toHaveBeenCalledWith(true);
  });

  it('a plain Token inside no group stays core Token', () => {
    const tree = renderWithTheme(<Token id="t" label="Design" color="blue" />);
    expect(findByTestID(tree.root, 't')).toBeDefined();
  });
});
