// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * iOS's system menu recognises the hold itself; when a touch opens it (the host's onOpenChange({isOpen: true}) while the
 * finger is down), the release under the open menu presses nothing, as UIKit swallows it and as the drawn menu does: a
 * plain React Native Pressable child, a library press target and a pressable deeper in a cell (useContextMenuPressScope)
 * all skip it. A tap that opens no menu still presses, and the next touch presses again.
 */
import React from 'react';
import {Pressable, Text as RNText, View} from 'react-native';
import {act} from 'react-test-renderer';
import type {ReactTestInstance, ReactTestRenderer} from 'react-test-renderer';
import {renderWithTheme} from '../../test/render';
import {finger} from '../../test/responder';
import {findByTestID, isHost} from '../../test/tree';
import {Button} from '../Button/Button';
import {
  SystemMenuProvider,
  type SystemMenuHost,
  type SystemMenuProps,
} from '../platform/systemMenu';
import {
  ContextMenu,
  useContextMenuPressScope,
  type ContextMenuProps,
} from './ContextMenu';

const ITEMS: NonNullable<ContextMenuProps['items']> = [
  {label: 'Edit'},
  {label: 'Delete', variant: 'destructive'},
];
const host = {props: null as SystemMenuProps | null};
function FakeSystemMenu(props: SystemMenuProps): React.JSX.Element {
  host.props = props;
  return <View testID="fake-system-menu">{props.children}</View>;
}
const FAKE: SystemMenuHost = {
  isAvailable: () => true,
  version: () => null,
  component: FakeSystemMenu,
};

const mounted: ReactTestRenderer[] = [];
const mount = (node: React.ReactElement) => {
  const tree = renderWithTheme(
    <SystemMenuProvider host={FAKE}>{node}</SystemMenuProvider>,
  );
  mounted.push(tree);
  return tree;
};
beforeEach(() => jest.useFakeTimers());
afterEach(() => {
  act(() => mounted.splice(0).forEach(tree => tree.unmount()));
  host.props = null;
  jest.useRealTimers();
});

const hostOf = (tree: ReactTestRenderer, testID: string): ReactTestInstance => {
  const node = findByTestID(tree.root, testID);
  return isHost(node)
    ? node
    : node.findAll(
        n => isHost(n) && n.props.onResponderGrant !== undefined,
      )[0]!;
};

/** A hold the system menu recognises: the host reports the open while the finger is down, then the finger lifts. */
function holdOpeningTheSystemMenu(target: ReactTestInstance): void {
  const f = finger(target, 50, 80, 0);
  act(() => jest.advanceTimersByTime(520));
  act(() => host.props?.onOpenChange?.({isOpen: true}));
  f.release(600);
  act(() => jest.runOnlyPendingTimers());
}
function tap(target: ReactTestInstance): void {
  const f = finger(target, 50, 80, 0);
  act(() => jest.advanceTimersByTime(60));
  f.release();
  act(() => jest.runOnlyPendingTimers());
}

function DeepCell({onOpen}: {onOpen: () => void}): React.JSX.Element {
  const {guard} = useContextMenuPressScope();
  return (
    <View>
      <Pressable testID="deep" onPress={guard(onOpen)}>
        <RNText>Open</RNText>
      </Pressable>
    </View>
  );
}

describe('iOS system menu: the release of the hold that opened it presses nothing', () => {
  it('a plain React Native Pressable child', () => {
    const onPress = jest.fn();
    const tree = mount(
      <ContextMenu id="c" items={ITEMS}>
        <Pressable testID="cell" onPress={onPress}>
          <RNText>Row</RNText>
        </Pressable>
      </ContextMenu>,
    );
    expect(host.props?.trigger).toBe('longPress');
    holdOpeningTheSystemMenu(hostOf(tree, 'cell'));
    expect(onPress).not.toHaveBeenCalled();
    // The menu closes; the next touch is a tap and presses.
    act(() => host.props?.onOpenChange?.({isOpen: false}));
    tap(hostOf(tree, 'cell'));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('a library press target (Button)', () => {
    const onClick = jest.fn();
    const tree = mount(
      <ContextMenu id="c" items={ITEMS}>
        <Button id="b" label="Row" onClick={onClick} />
      </ContextMenu>,
    );
    holdOpeningTheSystemMenu(hostOf(tree, 'b'));
    expect(onClick).not.toHaveBeenCalled();
  });

  it('a pressable deeper in a cell, through useContextMenuPressScope', () => {
    const onOpen = jest.fn();
    const tree = mount(
      <ContextMenu id="c" items={ITEMS}>
        <DeepCell onOpen={onOpen} />
      </ContextMenu>,
    );
    holdOpeningTheSystemMenu(hostOf(tree, 'deep'));
    expect(onOpen).not.toHaveBeenCalled();
  });

  it('a tap that opens no menu presses', () => {
    const onPress = jest.fn();
    const tree = mount(
      <ContextMenu id="c" items={ITEMS}>
        <Pressable testID="cell" onPress={onPress}>
          <RNText>Row</RNText>
        </Pressable>
      </ContextMenu>,
    );
    tap(hostOf(tree, 'cell'));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it("a touch cancel that reaches JavaScript before the open: the menu's close still clears the held release", () => {
    const onPress = jest.fn();
    const tree = mount(
      <ContextMenu id="c" items={ITEMS}>
        <Pressable testID="cell" onPress={onPress}>
          <RNText>Row</RNText>
        </Pressable>
      </ContextMenu>,
    );
    const f = finger(hostOf(tree, 'cell'), 50, 80, 0);
    act(() => jest.advanceTimersByTime(520));
    f.cancel();
    act(() => jest.runOnlyPendingTimers());
    act(() => host.props?.onOpenChange?.({isOpen: true}));
    act(() => host.props?.onOpenChange?.({isOpen: false}));
    // A later activation that is not a touch (a keyboard, VoiceOver, Switch Control) runs.
    const pressable = tree.root.findAll(
      node =>
        node.props.testID === 'cell' &&
        typeof node.props.onPress === 'function',
    )[0]!;
    act(() => pressable.props.onPress({nativeEvent: {}}));
    expect(onPress).toHaveBeenCalledTimes(1);
  });
});
