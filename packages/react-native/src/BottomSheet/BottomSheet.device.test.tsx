// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The drawn BottomSheet's device path without the native drag-and-snap view:
 * outside Jest the responder drag never engages. With isDrawnDragAllowed false (as on iOS and Android) and no native
 * view, the panel and its handle get no responder handlers, the content scrolls, and one warning (every build) names the
 * missing view; the sheet still opens at its stop and closes by its other ways (Close, back, scrim).
 */
import React from 'react';
import {Text} from 'react-native';
import {act} from 'react-test-renderer';
import type {ReactTestRenderer} from 'react-test-renderer';
import {renderWithTheme} from '../../test/render';
import {findByTestID, queryByTestID} from '../../test/tree';
import {BottomSheet} from './BottomSheet';

jest.mock('../internal/nativeDriver', () => ({USE_NATIVE_DRIVER: false}));
jest.mock('../platform/gestures/dragSnap', () => ({
  ...jest.requireActual('../platform/gestures/dragSnap'),
  isDrawnDragAllowed: () => false,
}));

const mounted: ReactTestRenderer[] = [];
afterEach(() => {
  act(() => mounted.splice(0).forEach(tree => tree.unmount()));
  jest.restoreAllMocks();
});

it('without the native view on a device: no responder drag on the panel or the handle, one warning (every build)', () => {
  const errors = jest
    .spyOn(console, 'warn')
    .mockImplementation(() => undefined);
  const tree = renderWithTheme(
    <BottomSheet
      id="s"
      label="Route"
      isOpen
      onOpenChange={() => undefined}
      height="tall"
      snapPoints={[0.5]}
      detentIndex={0}>
      <Text>Body</Text>
    </BottomSheet>,
  );
  mounted.push(tree);
  act(() => jest.runAllTimers());
  const panel = findByTestID(tree.root, 's');
  for (const key of [
    'onResponderMove',
    'onMoveShouldSetResponderCapture',
    'onResponderGrant',
  ]) {
    expect(panel.props[key]).toBeUndefined();
  }
  const handle = queryByTestID(tree.root, 's-handle');
  if (handle) {
    expect(handle.props.onStartShouldSetResponder).toBeUndefined();
  }
  expect(queryByTestID(tree.root, 's-drag')).toBeNull();
  const scroll = tree.root.findAll(
    node =>
      typeof node.props.scrollEnabled === 'boolean' &&
      typeof node.props.onContentSizeChange === 'function',
  )[0]!;
  expect(scroll.props.scrollEnabled).toBe(true);
  // No JavaScript scroll handler: only the drawn drag (Jest) reads the content's offset.
  expect(scroll.props.onScroll).toBeUndefined();
  expect(
    errors.mock.calls.filter(call =>
      /BottomSheet found no native drag-and-snap view/.test(String(call[0])),
    ),
  ).toHaveLength(1);
});
