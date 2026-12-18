// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * ContextMenu's named "Show menu" accessibility action: on the trigger's own element, chained after its
 * own actions; on iOS a claimed action replaces the screen-reader More button, elsewhere the button stays.
 */
import React from 'react';
import {Platform, Pressable, Text as RNText} from 'react-native';
import {act} from 'react-test-renderer';
import type {ReactTestInstance, ReactTestRenderer} from 'react-test-renderer';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {renderWithTheme} from '../../test/render';
import {findByTestID, isHost, queryByTestID} from '../../test/tree';
import {ClickableCard} from '../ClickableCard/ClickableCard';
import {List} from '../List/List';
import {ListItem} from '../List/ListItem';
import {
  ContextMenu,
  useContextMenuAccessibilityActions,
  type ContextMenuProps,
} from './ContextMenu';

const ITEMS: NonNullable<ContextMenuProps['items']> = [
  {label: 'Edit'},
  {label: 'Delete', variant: 'destructive'},
];
const mounted: ReactTestRenderer[] = [];
const mount = (node: React.ReactElement) => {
  const tree = renderWithTheme(node);
  mounted.push(tree);
  return tree;
};
afterEach(() => {
  jest.restoreAllMocks();
  act(() => mounted.splice(0).forEach(tree => tree.unmount()));
});

function onPlatform<T>(os: 'ios' | 'android', run: () => T): T {
  const original = Platform.OS;
  Object.defineProperty(Platform, 'OS', {value: os, configurable: true});
  try {
    return run();
  } finally {
    Object.defineProperty(Platform, 'OS', {
      value: original,
      configurable: true,
    });
  }
}

/** Host elements carrying the action. */
const withShowMenu = (root: ReactTestInstance) =>
  root.findAll(
    node =>
      isHost(node) &&
      Array.isArray(node.props.accessibilityActions) &&
      node.props.accessibilityActions.some(
        (action: {name: string}) => action.name === 'showMenu',
      ),
  );
const fire = (node: ReactTestInstance, actionName: string) =>
  act(() => node.props.onAccessibilityAction({nativeEvent: {actionName}}));

describe('ContextMenu "Show menu" accessibility action', () => {
  it('a Text child and an app component that passes its props on carry it on their native element', () => {
    function Forwarder(props: React.ComponentProps<typeof Pressable>) {
      return <Pressable {...props} />;
    }
    const tree = mount(
      <>
        <ContextMenu id="t" items={ITEMS}>
          <RNText>Report</RNText>
        </ContextMenu>
        <ContextMenu id="f" items={ITEMS}>
          <Forwarder accessibilityLabel="Report" />
        </ContextMenu>
      </>,
    );
    expect(withShowMenu(tree.root)).toHaveLength(2);
  });

  it('a library row inside carries it on its own element (after activate), named "Show menu"; it opens the menu; double-tap still activates', () => {
    const onOpenChange = jest.fn();
    const onClick = jest.fn();
    const tree = mount(
      <ContextMenu id="c" items={ITEMS} onOpenChange={onOpenChange}>
        <List>
          <ListItem id="row" label="Report" onClick={onClick} />
        </List>
      </ContextMenu>,
    );
    const elements = withShowMenu(tree.root);
    expect(elements).toHaveLength(1);
    const row = elements[0]!;
    expect(row.props.accessibilityActions).toEqual([
      {name: 'activate'},
      {name: 'showMenu', label: 'Show menu'},
    ]);
    fire(row, 'activate');
    expect(onClick).toHaveBeenCalledTimes(1);
    fire(row, 'showMenu');
    expect(onOpenChange).toHaveBeenLastCalledWith(true);
    expect(queryByTestID(tree.root, 'c-menu')).not.toBeNull();
  });

  it('a single element child with its own actions keeps them and its handler (chained); Show menu is appended', () => {
    const own = jest.fn();
    const onOpenChange = jest.fn();
    const tree = mount(
      <ContextMenu id="c" items={ITEMS} onOpenChange={onOpenChange}>
        <Pressable
          testID="p"
          accessibilityActions={[{name: 'magicTap'}, {name: 'escape'}]}
          onAccessibilityAction={own}>
          <RNText>Cell</RNText>
        </Pressable>
      </ContextMenu>,
    );
    const pressable = findByTestID(tree.root, 'p');
    expect(pressable.props.accessibilityActions).toEqual([
      {name: 'magicTap'},
      {name: 'escape'},
      {name: 'showMenu', label: 'Show menu'},
    ]);
    fire(pressable, 'magicTap');
    expect(own).toHaveBeenCalledTimes(1);
    expect(own.mock.calls[0]![0].nativeEvent.actionName).toBe('magicTap');
    fire(pressable, 'showMenu');
    expect(own).toHaveBeenCalledTimes(1);
    expect(onOpenChange).toHaveBeenLastCalledWith(true);
  });

  it('nested pressables: only the first (the card) carries it, not the rows inside it', () => {
    const tree = mount(
      <ContextMenu id="c" items={ITEMS}>
        <ClickableCard id="card" label="Report" onClick={() => undefined}>
          <List>
            <ListItem id="inner" label="Inner" onClick={() => undefined} />
          </List>
        </ClickableCard>
      </ContextMenu>,
    );
    const elements = withShowMenu(tree.root);
    expect(elements).toHaveLength(1);
    expect(
      elements[0]!.findAll(node => node.props.testID === 'inner').length,
    ).toBeGreaterThan(0);
  });

  it('screen reader, iOS: a claimed action replaces the More button; nothing claims (plain content) → the button stays', () => {
    onPlatform('ios', () => {
      const claimed = mount(
        <ContextMenu id="c" items={ITEMS}>
          <List>
            <ListItem label="Report" onClick={() => undefined} />
          </List>
        </ContextMenu>,
      );
      const plain = mount(
        <ContextMenu id="d" items={ITEMS}>
          <RNText>Long-press here</RNText>
          <RNText>Two children</RNText>
        </ContextMenu>,
      );
      fakeAccessibilityInfo.set('screenReader', true);
      expect(queryByTestID(claimed.root, 'c-button')).toBeNull();
      expect(queryByTestID(plain.root, 'd-button')).not.toBeNull();
    });
  });

  it('screen reader, Android: the More button stays beside the action (TalkBack)', () => {
    onPlatform('android', () => {
      const tree = mount(
        <ContextMenu id="c" items={ITEMS}>
          <List>
            <ListItem label="Report" onClick={() => undefined} />
          </List>
        </ContextMenu>,
      );
      fakeAccessibilityInfo.set('screenReader', true);
      expect(queryByTestID(tree.root, 'c-button')).not.toBeNull();
      expect(withShowMenu(tree.root)).toHaveLength(1);
    });
  });

  it('disabled: no action anywhere and no button', () => {
    const tree = mount(
      <ContextMenu id="c" items={ITEMS} isDisabled>
        <List>
          <ListItem label="Report" onClick={() => undefined} />
        </List>
      </ContextMenu>,
    );
    fakeAccessibilityInfo.set('screenReader', true);
    expect(withShowMenu(tree.root)).toHaveLength(0);
    expect(queryByTestID(tree.root, 'c-button')).toBeNull();
  });
  it('a lone React Native pressable child claims it too (iOS drops the More button); a lone library child is not cloned', () => {
    onPlatform('ios', () => {
      const tree = mount(
        <ContextMenu id="c" items={ITEMS}>
          <Pressable testID="p" onPress={() => undefined}>
            <RNText>Cell</RNText>
          </Pressable>
        </ContextMenu>,
      );
      const library = mount(
        <ContextMenu id="d" items={ITEMS}>
          <ListItem id="row" label="Report" onClick={() => undefined} />
        </ContextMenu>,
      );
      fakeAccessibilityInfo.set('screenReader', true);
      expect(queryByTestID(tree.root, 'c-button')).toBeNull();
      // The clone adds only Show menu: the child keeps its own activation.
      expect(findByTestID(tree.root, 'p').props.accessibilityActions).toEqual([
        {name: 'showMenu', label: 'Show menu'},
      ]);
      const row = library.root.findAll(
        node => node.props.id === 'row' && node.type === ListItem,
      )[0]!;
      expect(row.props.accessibilityActions).toBeUndefined();
      expect(withShowMenu(library.root)).toHaveLength(1);
    });
  });
  it('an app wrapper (declares only label/onPress, so it drops injected props) keeps the More button on iOS; with the exported hook it carries the action and More goes', () => {
    /** A consumer app's shape: a memo'd wrapper around a React Native Pressable that forwards nothing it does not declare. */
    const DroppingPressable = React.memo(function DroppingPressableView({
      label,
      onPress,
      children,
    }: {
      label: string;
      onPress: () => void;
      children: React.ReactNode;
    }) {
      return (
        <Pressable
          testID="drop"
          accessibilityRole="button"
          accessibilityLabel={label}
          onPress={onPress}>
          {children}
        </Pressable>
      );
    });
    /** The same wrapper, carrying the action through useContextMenuAccessibilityActions (three lines). */
    function HookedPressable({
      label,
      onPress,
      children,
    }: {
      label: string;
      onPress: () => void;
      children: React.ReactNode;
    }) {
      const menu = useContextMenuAccessibilityActions({onActivate: onPress});
      return (
        <Pressable
          testID="hook"
          accessibilityRole="button"
          accessibilityLabel={label}
          onPress={onPress}
          accessibilityActions={menu.accessibilityActions}
          onAccessibilityAction={menu.onAccessibilityAction}>
          {menu.provider(children)}
        </Pressable>
      );
    }
    onPlatform('ios', () => {
      const onOpenChange = jest.fn();
      const dropping = mount(
        <ContextMenu id="c" items={ITEMS}>
          <DroppingPressable label="Report" onPress={() => undefined}>
            <RNText>Cell</RNText>
          </DroppingPressable>
        </ContextMenu>,
      );
      const hooked = mount(
        <ContextMenu id="d" items={ITEMS} onOpenChange={onOpenChange}>
          <HookedPressable label="Report" onPress={() => undefined}>
            <RNText>Cell</RNText>
          </HookedPressable>
        </ContextMenu>,
      );
      fakeAccessibilityInfo.set('screenReader', true);
      expect(
        findByTestID(dropping.root, 'drop').props.accessibilityActions,
      ).toBeUndefined();
      expect(queryByTestID(dropping.root, 'c-button')).not.toBeNull();
      const element = findByTestID(hooked.root, 'hook');
      expect(element.props.accessibilityActions).toEqual([
        {name: 'activate'},
        {name: 'showMenu', label: 'Show menu'},
      ]);
      expect(queryByTestID(hooked.root, 'd-button')).toBeNull();
      fire(element, 'showMenu');
      expect(onOpenChange).toHaveBeenLastCalledWith(true);
    });
  });
});
