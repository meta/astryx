// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * A closed ContextMenu is a cell of a long list, so only what a closed cell needs mounts. Without a system-menu host
 * (Android, the drawn menu) it binds nothing; a host that appears later remounts the body with the iOS binding, and one
 * that goes remounts it drawn, with no hook-order break either way.
 */
import React from 'react';
import {View} from 'react-native';
import {act} from 'react-test-renderer';
import type {ReactTestRenderer} from 'react-test-renderer';
import {renderWithTheme} from '../../test/render';
import {
  SystemMenuProvider,
  type SystemMenuHost,
  type SystemMenuProps,
} from '../platform/systemMenu';
import {Text} from '../Text/Text';
import {ContextMenu} from './ContextMenu';

const seen = {props: null as SystemMenuProps | null};
function FakeSystemMenu(props: SystemMenuProps): React.JSX.Element {
  seen.props = props;
  return <View testID="fake-system-menu">{props.children}</View>;
}
const FAKE: SystemMenuHost = {
  isAvailable: () => true,
  version: () => null,
  component: FakeSystemMenu,
};
const ITEMS = [
  {label: 'Edit'},
  {label: 'Delete', variant: 'destructive' as const},
];

const mounted: ReactTestRenderer[] = [];
afterEach(() => {
  act(() => mounted.splice(0).forEach(tree => tree.unmount()));
  seen.props = null;
});

function cell(host: SystemMenuHost | null): React.ReactElement {
  return (
    <SystemMenuProvider host={host}>
      <ContextMenu id="c" items={ITEMS}>
        <Text>hold me</Text>
      </ContextMenu>
    </SystemMenuProvider>
  );
}

describe('a closed ContextMenu mounts only what a closed cell needs', () => {
  it('without a host it binds nothing; a host that appears binds; one that goes draws again', () => {
    const tree = renderWithTheme(cell(null));
    mounted.push(tree);
    expect(tree.root.findAllByProps({testID: 'fake-system-menu'})).toHaveLength(
      0,
    );
    act(() => tree.update(cell(FAKE)));
    expect(seen.props?.trigger).toBe('longPress');
    expect(
      tree.root.findAllByProps({testID: 'fake-system-menu'}).length,
    ).toBeGreaterThan(0);
    act(() => tree.update(cell(null)));
    expect(tree.root.findAllByProps({testID: 'fake-system-menu'})).toHaveLength(
      0,
    );
  });

  it('a closed system-menu cell with nothing on its area is the menu host alone (one host node beyond its row); an id keeps the area', () => {
    const hostsAbove = (tree: ReactTestRenderer) => {
      // Host nodes from the root down to the menu host (the fake's own View), the cell's content excluded.
      const text = tree.root.findAll(
        node =>
          typeof node.type === 'string' && node.props.children === 'hold me',
      )[0]!;
      const chain: string[] = [];
      for (
        let node: typeof text | null = text.parent;
        node !== null;
        node = node.parent
      )
        if (typeof node.type === 'string')
          chain.push(
            String(node.props.testID ?? node.props.nativeID ?? 'view'),
          );
      return chain;
    };
    const bare = renderWithTheme(
      <SystemMenuProvider host={FAKE}>
        <ContextMenu items={ITEMS}>
          <Text>hold me</Text>
        </ContextMenu>
      </SystemMenuProvider>,
    );
    mounted.push(bare);
    expect(seen.props?.style).toBeDefined();
    const bareChain = hostsAbove(bare);
    const withId = renderWithTheme(cell(FAKE));
    mounted.push(withId);
    const idChain = hostsAbove(withId);
    // The bare cell: the menu host is the outermost host node of the cell; with an id the area view sits outside it.
    expect(idChain.length - bareChain.length).toBe(1);
    expect(idChain).toContain('c');
    expect(bareChain).not.toContain('c');
  });

  it('a re-render with the same rows hands the system menu the same description (no re-describe, no new JSON)', () => {
    let setCount: (next: number) => void = () => undefined;
    let setRows: (next: typeof ITEMS) => void = () => undefined;
    function Screen(): React.JSX.Element {
      const [count, setCountState] = React.useState(0);
      const [rows, setRowsState] = React.useState(ITEMS);
      setCount = setCountState;
      setRows = setRowsState;
      return (
        <SystemMenuProvider host={FAKE}>
          <ContextMenu id="c" items={rows}>
            <Text>{`hold me ${count}`}</Text>
          </ContextMenu>
        </SystemMenuProvider>
      );
    }
    const tree = renderWithTheme(<Screen />);
    mounted.push(tree);
    const first = seen.props?.menu;
    expect(first).toBeDefined();
    act(() => setCount(1));
    expect(seen.props?.menu).toBe(first);
    act(() => setRows([...ITEMS]));
    expect(seen.props?.menu).not.toBe(first);
  });
});
