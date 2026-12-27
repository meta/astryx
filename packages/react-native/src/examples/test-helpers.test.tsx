// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Tests of the shared test helpers in packages/react-native/test (tree, a11y, fakeAccessibilityInfo).
 * They check what a view sets, not what VoiceOver or TalkBack read.
 */
import React from 'react';
import {
  AccessibilityInfo,
  Pressable,
  Text,
  TextInput,
  View,
} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestRenderer} from 'react-test-renderer';
import {
  changeText,
  findAllByRole,
  findByTestID,
  findByText,
  press,
  queryByTestID,
  textContent,
} from '../../test/tree';
import {
  accessibilityOf,
  expectAccessible,
  expectSingleFocusable,
  focusableNodes,
} from '../../test/a11y';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';

function mount(node: React.ReactElement): ReactTestRenderer {
  let tree: ReactTestRenderer | undefined;
  act(() => {
    tree = renderer.create(node);
  });
  return tree as ReactTestRenderer;
}

describe('tree helpers', () => {
  it('query host nodes by testID, role and text, and press / change text', () => {
    const onPress = jest.fn();
    const onDisabledPress = jest.fn();
    const onChangeText = jest.fn();
    const tree = mount(
      <View testID="root">
        <Text>
          Hello <Text>world</Text>
        </Text>
        <Pressable testID="go" accessibilityRole="button" onPress={onPress}>
          <Text>Go</Text>
        </Pressable>
        <Pressable
          testID="off"
          accessibilityRole="button"
          disabled
          onPress={onDisabledPress}>
          <Text>Off</Text>
        </Pressable>
        <TextInput testID="field" onChangeText={onChangeText} />
      </View>,
    );
    expect(findByTestID(tree.root, 'root').type).toBe('View');
    expect(queryByTestID(tree.root, 'missing')).toBeNull();
    expect(() => findByTestID(tree.root, 'missing')).toThrow(/no host node/);
    expect(textContent(findByText(tree.root, 'world'))).toBe('world');
    expect(textContent(findByText(tree.root, /^Hello/))).toBe('Hello world');
    expect(findAllByRole(tree.root, 'button')).toHaveLength(2);
    press(findByText(tree.root, 'Go'));
    press(findByTestID(tree.root, 'off'));
    changeText(findByTestID(tree.root, 'field'), 'typed');
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(onDisabledPress).not.toHaveBeenCalled();
    expect(onChangeText).toHaveBeenCalledWith('typed');
    act(() => tree.unmount());
  });
});

describe('a11y helpers', () => {
  it('read role, label, hint, state and value including aria-* props', () => {
    const tree = mount(
      <View>
        <Pressable
          testID="control"
          accessibilityRole="switch"
          accessibilityLabel="Wi-Fi"
          accessibilityHint="Turns Wi-Fi on"
          aria-checked
          accessibilityState={{disabled: false}}
          accessibilityValue={{text: 'on'}}>
          <Text>Wi-Fi</Text>
        </Pressable>
      </View>,
    );
    const control = findByTestID(tree.root, 'control');
    expect(accessibilityOf(control)).toMatchObject({
      role: 'switch',
      label: 'Wi-Fi',
      state: {checked: true, disabled: false},
      value: {text: 'on'},
    });
    expectAccessible(control, {
      role: 'switch',
      label: /Wi/,
      hint: 'Turns Wi-Fi on',
      state: {checked: true},
      value: {text: 'on'},
      accessible: true,
    });
    expect(() => expectAccessible(control, {role: 'button'})).toThrow();
    expectSingleFocusable(tree.root);
    act(() => tree.unmount());
  });

  it('count focusable nodes, skipping hidden subtrees', () => {
    const tree = mount(
      <View>
        <Pressable testID="a" />
        <View
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants">
          <Pressable testID="hidden" />
        </View>
        <Pressable testID="b" />
      </View>,
    );
    expect(focusableNodes(tree.root).map(node => node.props.testID)).toEqual([
      'a',
      'b',
    ]);
    expect(() => expectSingleFocusable(tree.root)).toThrow(/found 2/);
    act(() => tree.unmount());
  });
});

describe('fakeAccessibilityInfo', () => {
  it('records announcements', () => {
    AccessibilityInfo.announceForAccessibility('Saved');
    AccessibilityInfo.announceForAccessibilityWithOptions('Deleted', {
      queue: true,
    });
    expect(fakeAccessibilityInfo.announcements).toEqual(['Saved', 'Deleted']);
  });

  it('starts every test clean', async () => {
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
    await expect(AccessibilityInfo.isReduceMotionEnabled()).resolves.toBe(
      false,
    );
  });

  it('flips a setting and notifies its listeners', async () => {
    const listener = jest.fn();
    const subscription = AccessibilityInfo.addEventListener(
      'reduceMotionChanged',
      listener,
    );
    fakeAccessibilityInfo.set('reduceMotion', true);
    expect(listener).toHaveBeenCalledWith(true);
    await expect(AccessibilityInfo.isReduceMotionEnabled()).resolves.toBe(true);
    subscription.remove();
    fakeAccessibilityInfo.set('reduceMotion', false);
    expect(listener).toHaveBeenCalledTimes(1);
  });
});
