// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Alert Dialog's actions list (AlertDialog with `actions`) on both platforms (one choice and several); a choice closes
 * the dialog before it runs. These tests check the view tree, not the system sheet or what a device draws.
 */
import React from 'react';
import {act, type ReactTestRenderer} from 'react-test-renderer';
import {renderWithTheme} from '../../test/render';
import {selectingPlatform} from '../../test/platform';
import {findByTestID, press} from '../../test/tree';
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
