// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Token's selectable variants and TokenGroup. They draw exactly what the deprecated Chip and ChipGroup drew: the trees
 * are compared node for node in both modes and on both platforms, and a plain Token is unchanged. These tests check the
 * view tree, not what a device draws.
 */
import React from 'react';
import type {ReactTestRenderer} from 'react-test-renderer';
import {renderWithTheme} from '../../test/render';
import {selectingPlatform} from '../../test/platform';
import {findAllByRole, findByTestID, press} from '../../test/tree';
import {Chip} from '../Chip/Chip';
import {ChipGroup} from '../Chip/ChipGroup';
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
  for (const os of ['ios', 'android'] as const) {
    for (const mode of ['light', 'dark'] as const) {
      it.each(CASES)(
        `draws what Chip drew (%s, ${os}, ${mode})`,
        (_name, props) => {
          selectingPlatform(os, () => {
            const old = shape(
              renderWithTheme(<Chip id="c" {...props} />, {mode}),
            );
            const now = shape(
              renderWithTheme(<Token id="c" {...props} />, {mode}),
            );
            expect(now).toEqual(old);
          });
        },
      );

      it(`TokenGroup draws what ChipGroup drew (${os}, ${mode})`, () => {
        selectingPlatform(os, () => {
          for (const layout of ['wrap', 'scroll'] as const) {
            const group = {
              id: 'g',
              label: 'Filters',
              type: 'multiple' as const,
              value: ['a'],
              onChange: noop,
              layout,
            };
            const old = shape(
              renderWithTheme(
                <ChipGroup {...group}>
                  <Chip label="A" value="a" />
                  <Chip label="B" value="b" />
                </ChipGroup>,
                {mode},
              ),
            );
            const now = shape(
              renderWithTheme(
                <TokenGroup {...group}>
                  <Token label="A" value="a" />
                  <Token label="B" value="b" />
                </TokenGroup>,
                {mode},
              ),
            );
            expect(now).toEqual(old);
          }
        });
      });
    }
  }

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
