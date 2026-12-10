// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Alert Dialog's actions list (AlertDialog with `actions`). It shows exactly what the deprecated ActionSheet showed: the
 * trees are compared node for node on both platforms (one choice and several), and a choice closes the dialog before it
 * runs. These tests check the view tree, not the system sheet or what a device draws.
 */
import React from 'react';
import {act, type ReactTestRenderer} from 'react-test-renderer';
import {renderWithTheme} from '../../test/render';
import {selectingPlatform} from '../../test/platform';
import {findByTestID, press} from '../../test/tree';
import {ActionSheet} from '../ActionSheet/ActionSheet';
import {AlertDialog, type AlertDialogAction} from './AlertDialog';

/** The rendered tree as text, each function by its name (two renders never share closures). */
const shape = (tree: ReactTestRenderer) => {
  const text = JSON.stringify(tree.toJSON(), (_key, value: unknown) =>
    typeof value === 'function'
      ? `fn:${(value as {name: string}).name}`
      : value,
  );
  // Unmounted before the next render: an open sheet holds app-wide presentation state.
  act(() => tree.unmount());
  return text;
};

const noop = () => undefined;
const ONE: AlertDialogAction[] = [
  {label: 'Delete', variant: 'destructive', onClick: noop},
];
const TWO: AlertDialogAction[] = [
  {label: 'Discard', variant: 'destructive', onClick: noop},
  {label: 'Save', onClick: noop},
];

describe('AlertDialog actions list', () => {
  for (const os of ['ios', 'android'] as const) {
    for (const [name, actions] of [
      ['one choice', ONE],
      ['two choices', TWO],
    ] as const) {
      it(`shows what ActionSheet showed (${name}, ${os})`, () => {
        selectingPlatform(os, () => {
          const props = {
            id: 's',
            isOpen: true,
            onOpenChange: noop,
            title: 'Discard draft?',
            description: 'It is not saved.',
            actions,
          };
          const old = shape(renderWithTheme(<ActionSheet {...props} />));
          const now = shape(renderWithTheme(<AlertDialog {...props} />));
          expect(now).toEqual(old);
        });
      });
    }
  }

  it('a choice closes the dialog, then runs', () => {
    const order: string[] = [];
    const tree = renderWithTheme(
      <AlertDialog
        id="s"
        isOpen
        onOpenChange={open => order.push(`open:${open}`)}
        actions={[
          {label: 'Discard', onClick: () => order.push('discard')},
          {label: 'Save', onClick: noop},
        ]}
      />,
    );
    press(findByTestID(tree.root, 's-action-0'));
    expect(order).toEqual(['open:false', 'discard']);
  });

  it('without actions stays the dialog form', () => {
    const tree = renderWithTheme(
      <AlertDialog
        id="a"
        isOpen
        isInline
        onOpenChange={noop}
        title="Delete?"
        description="Gone."
        actionLabel="Delete"
        onAction={noop}
      />,
    );
    expect(findByTestID(tree.root, 'a-action')).toBeDefined();
  });
});
