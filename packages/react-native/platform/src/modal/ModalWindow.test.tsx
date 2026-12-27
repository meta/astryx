// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The native window face (NativeModalWindow) over a stand-in host: a window the system took away while visible is
 * reported to its owner, cannot be presented again by React Native on its own, and its content unmounts once the owner
 * closes it; the next open starts over. Render facts only, not native window evidence.
 */
import React from 'react';
import {Text} from 'react-native';
import renderer, {act, type ReactTestRenderer} from 'react-test-renderer';
import {NativeModalWindow} from './ModalWindow';

// Hoisted above the imports by babel-jest: the native host becomes a plain host component.
jest.mock('../specs/AstryxModalHostNativeComponent', () => 'AstryxModalHost');

let tree: ReactTestRenderer | undefined;
afterEach(() => {
  act(() => tree?.unmount());
  tree = undefined;
});

const onSystemDismiss = jest.fn();
const onDismiss = jest.fn();

function render(visible: boolean) {
  const element = (
    <NativeModalWindow
      visible={visible}
      onRequestClose={() => {}}
      onDismiss={onDismiss}
      onSystemDismiss={onSystemDismiss}>
      <Text testID="content">content</Text>
    </NativeModalWindow>
  );
  act(() => {
    if (tree) {
      tree.update(element);
    } else {
      tree = renderer.create(element);
    }
  });
}

const host = () =>
  tree!.root.findAll(
    node => node.type === ('AstryxModalHost' as unknown as React.ElementType),
  );
const content = () =>
  tree!.root.findAll(
    node => node.props.testID === 'content' && typeof node.type === 'string',
  );

test('a window the system took away: owner told once, never re-presented by itself, content gone once the owner closes', () => {
  const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
  render(true);
  expect(host()[0]!.props.visible).toBe(true);
  act(() => host()[0]!.props.onDismiss());
  expect(onSystemDismiss).toHaveBeenCalledTimes(1);
  expect(warn).toHaveBeenCalledTimes(1);
  // Still shown by an owner that has not closed yet: the host is held at visible false.
  render(true);
  expect(host()[0]!.props.visible).toBe(false);
  // The owner closes: nothing renders (the native window already reported its one onDismiss).
  render(false);
  expect(host()).toHaveLength(0);
  expect(content()).toHaveLength(0);
  // A new open starts over.
  render(true);
  expect(host()[0]!.props.visible).toBe(true);
  expect(content()).toHaveLength(1);
  warn.mockRestore();
});

test('a normal close stays mounted until the native window reports it is gone', () => {
  render(true);
  render(false);
  expect(host()[0]!.props.visible).toBe(false);
  act(() => host()[0]!.props.onDismiss());
  expect(host()).toHaveLength(0);
});

test("a quick reopen: the previous dismissal's late report is that dismissal's, not the system taking the reopened window", () => {
  onSystemDismiss.mockClear();
  onDismiss.mockClear();
  const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
  render(true);
  render(false);
  render(true);
  // The close's dismissal finishes after the reopen.
  act(() => host()[0]!.props.onDismiss());
  expect(onSystemDismiss).not.toHaveBeenCalled();
  expect(warn).not.toHaveBeenCalled();
  expect(onDismiss).toHaveBeenCalledTimes(1);
  expect(host()[0]!.props.visible).toBe(true);
  expect(content()).toHaveLength(1);
  // The reopened window closes normally.
  render(false);
  act(() => host()[0]!.props.onDismiss());
  expect(host()).toHaveLength(0);
  expect(onDismiss).toHaveBeenCalledTimes(2);
  warn.mockRestore();
});
