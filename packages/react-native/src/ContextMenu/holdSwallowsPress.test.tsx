// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The release of a touch that opened the drawn ContextMenu by a hold presses nothing (Android's drawn menu; iOS's
 * system menu swallows that tap itself): a plain React Native Pressable child, a library press target and a pressable
 * deeper in an app's cell (through useContextMenuPressScope) all skip it; a short tap still presses and opens no menu.
 */
import React from 'react';
import {Pressable, Text as RNText, View} from 'react-native';
import {act} from 'react-test-renderer';
import type {ReactTestInstance, ReactTestRenderer} from 'react-test-renderer';
import {renderWithTheme} from '../../test/render';
import {finger} from '../../test/responder';
import {findByTestID, isHost, queryByTestID} from '../../test/tree';
import {Button} from '../Button/Button';
import {LayerProvider} from '../Layer/LayerProvider';
import {TOOLTIP_LONG_PRESS_MS} from '../Tooltip/Tooltip.styles';
import {
  ContextMenu,
  useContextMenuPressScope,
  type ContextMenuProps,
} from './ContextMenu';

const ITEMS: NonNullable<ContextMenuProps['items']> = [
  {label: 'Edit'},
  {label: 'Delete', variant: 'destructive'},
];
const mounted: ReactTestRenderer[] = [];
const mount = (node: React.ReactElement) => {
  const tree = renderWithTheme(
    <LayerProvider id="layers">{node}</LayerProvider>,
  );
  mounted.push(tree);
  return tree;
};

beforeEach(() => jest.useFakeTimers());
afterEach(() => {
  act(() => mounted.splice(0).forEach(tree => tree.unmount()));
  jest.useRealTimers();
});

/** The host view holding the responder props under `testID` (the one a finger lands on). */
const hostOf = (tree: ReactTestRenderer, testID: string): ReactTestInstance => {
  const node = findByTestID(tree.root, testID);
  return isHost(node)
    ? node
    : node.findAll(
        n => isHost(n) && n.props.onResponderGrant !== undefined,
      )[0]!;
};

function longPress(target: ReactTestInstance): void {
  const f = finger(target, 50, 80, 0);
  act(() => jest.advanceTimersByTime(TOOLTIP_LONG_PRESS_MS + 50));
  f.release();
  act(() => jest.advanceTimersByTime(400));
}

function tap(target: ReactTestInstance): void {
  const f = finger(target, 50, 80, 0);
  act(() => jest.advanceTimersByTime(60));
  f.release();
  act(() => jest.advanceTimersByTime(400));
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

describe('ContextMenu swallows the release of the hold that opened it', () => {
  it('a plain React Native Pressable child: a long press opens the menu and does not press', () => {
    const onPress = jest.fn();
    const tree = mount(
      <ContextMenu id="c" items={ITEMS}>
        <Pressable testID="cell" onPress={onPress}>
          <RNText>Row</RNText>
        </Pressable>
      </ContextMenu>,
    );
    longPress(hostOf(tree, 'cell'));
    expect(queryByTestID(tree.root, 'c-menu')).not.toBeNull();
    expect(onPress).not.toHaveBeenCalled();
  });

  it('a short tap on the plain Pressable child presses and opens no menu', () => {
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
    expect(queryByTestID(tree.root, 'c-menu')).toBeNull();
  });

  it('a library press target (Button): a long press does not press; a tap does', () => {
    const onClick = jest.fn();
    const held = mount(
      <ContextMenu id="c" items={ITEMS}>
        <Button id="b" label="Row" onClick={onClick} />
      </ContextMenu>,
    );
    longPress(hostOf(held, 'b'));
    expect(queryByTestID(held.root, 'c-menu')).not.toBeNull();
    expect(onClick).not.toHaveBeenCalled();
    const tapped = mount(
      <ContextMenu id="c2" items={ITEMS}>
        <Button id="b2" label="Row" onClick={onClick} />
      </ContextMenu>,
    );
    tap(hostOf(tapped, 'b2'));
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('a pressable deeper in an app cell guards its handler with useContextMenuPressScope', () => {
    const onOpen = jest.fn();
    const tree = mount(
      <ContextMenu id="c" items={ITEMS}>
        <DeepCell onOpen={onOpen} />
      </ContextMenu>,
    );
    longPress(hostOf(tree, 'deep'));
    expect(queryByTestID(tree.root, 'c-menu')).not.toBeNull();
    expect(onOpen).not.toHaveBeenCalled();
    const fresh = mount(
      <ContextMenu id="c3" items={ITEMS}>
        <DeepCell onOpen={onOpen} />
      </ContextMenu>,
    );
    tap(hostOf(fresh, 'deep'));
    expect(onOpen).toHaveBeenCalledTimes(1);
  });

  it('outside a ContextMenu the guard passes the handler through', () => {
    const onOpen = jest.fn();
    const tree = mount(<DeepCell onOpen={onOpen} />);
    tap(hostOf(tree, 'deep'));
    expect(onOpen).toHaveBeenCalledTimes(1);
  });
  it('after the swallowed release, a later activation that is not a touch on the area (keyboard, TalkBack, a programmatic press) runs', () => {
    const onPress = jest.fn();
    const tree = mount(
      <ContextMenu id="c" items={ITEMS}>
        <Pressable testID="cell" onPress={onPress}>
          <RNText>Row</RNText>
        </Pressable>
      </ContextMenu>,
    );
    longPress(hostOf(tree, 'cell'));
    expect(onPress).not.toHaveBeenCalled();
    act(() => jest.runOnlyPendingTimers());
    // The Pressable element itself (its onPress is the guarded one ContextMenu handed it), as an activation calls it.
    const pressable = tree.root.findAll(
      node =>
        node.props.testID === 'cell' &&
        typeof node.props.onPress === 'function',
    )[0]!;
    act(() => pressable.props.onPress({nativeEvent: {}}));
    expect(onPress).toHaveBeenCalledTimes(1);
  });
});
