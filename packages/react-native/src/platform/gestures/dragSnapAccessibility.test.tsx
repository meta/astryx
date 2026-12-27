// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * useDragSnapAccessibility: a drag-and-snap view's stops for the element people focus — an
 * adjustable element named by its stop, increment toward the first detent, decrement away, a labelled dismiss action —
 * the same on iOS (VoiceOver's adjust) and Android (TalkBack's actions). InlineSheet's and BottomSheet's grabbers use it.
 */
import React from 'react';
import {View} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import {selectingPlatform} from '../../../test/platform';
import {themedElement} from '../../../test/render';
import {
  useDragSnapAccessibility,
  type DragSnapAccessibilityOptions,
  type DragSnapAccessibilityProps,
} from './dragSnap';

function Probe({
  options,
  onProps,
}: {
  options: DragSnapAccessibilityOptions;
  onProps: (props: DragSnapAccessibilityProps) => void;
}): React.JSX.Element {
  const props = useDragSnapAccessibility(options);
  onProps(props);
  return (
    <View
      testID="grabber"
      accessible
      {...props}
      accessibilityActions={[...props.accessibilityActions]}
    />
  );
}

const NAMES = ['Expanded', 'Half expanded', 'Collapsed'];

describe.each(['ios', 'android'] as const)('%s', os => {
  // The hook is the same on both platforms; each case runs under the platform's select.
  const on = (body: () => void) => () => selectingPlatform(os, body);

  function mount(options: DragSnapAccessibilityOptions) {
    let last!: DragSnapAccessibilityProps;
    let tree!: renderer.ReactTestRenderer;
    act(() => {
      tree = renderer.create(
        themedElement(
          <Probe options={options} onProps={props => (last = props)} />,
        ),
      );
    });
    const node = () =>
      tree.root.findAll(
        found =>
          found.props.testID === 'grabber' && typeof found.type === 'string',
      )[0]!;
    return {tree, node, props: () => last};
  }

  it(
    'an adjustable element whose value is the stop’s name; Expand and Collapse actions',
    on(() => {
      const {node, tree} = mount({
        count: 3,
        index: 1,
        stopName: index => NAMES[index]!,
        onMove: jest.fn(),
      });
      expect(node().props.accessibilityRole).toBe('adjustable');
      expect(node().props.accessibilityValue).toEqual({
        min: 1,
        max: 3,
        now: 2,
        text: 'Half expanded',
      });
      expect(node().props.accessibilityActions).toEqual([
        {name: 'increment', label: 'Expand'},
        {name: 'decrement', label: 'Collapse'},
      ]);
      act(() => tree.unmount());
    }),
  );

  it(
    'increment moves one stop toward the first detent, decrement one away, and neither past the ends',
    on(() => {
      const onMove = jest.fn();
      const first = mount({
        count: 3,
        index: 1,
        stopName: index => NAMES[index]!,
        onMove,
      });
      act(() =>
        first.node().props.onAccessibilityAction({
          nativeEvent: {actionName: 'increment'},
        }),
      );
      act(() =>
        first.node().props.onAccessibilityAction({
          nativeEvent: {actionName: 'decrement'},
        }),
      );
      expect(onMove.mock.calls).toEqual([[0], [2]]);
      act(() => first.tree.unmount());
      onMove.mockReset();
      const top = mount({
        count: 3,
        index: 0,
        stopName: index => NAMES[index]!,
        onMove,
      });
      act(() =>
        top.node().props.onAccessibilityAction({
          nativeEvent: {actionName: 'increment'},
        }),
      );
      expect(onMove).not.toHaveBeenCalled();
      act(() => top.tree.unmount());
      const bottom = mount({
        count: 3,
        index: 2,
        stopName: index => NAMES[index]!,
        onMove,
      });
      act(() =>
        bottom.node().props.onAccessibilityAction({
          nativeEvent: {actionName: 'decrement'},
        }),
      );
      expect(onMove).not.toHaveBeenCalled();
      act(() => bottom.tree.unmount());
    }),
  );

  it(
    'a labelled dismiss action when given; custom adjust labels',
    on(() => {
      const onDismiss = jest.fn();
      const {node, tree} = mount({
        count: 2,
        index: 0,
        stopName: index => `${index + 1} of 2`,
        onMove: jest.fn(),
        dismiss: {label: 'Close', onDismiss},
        labels: {increment: 'Raise', decrement: 'Lower'},
      });
      expect(node().props.accessibilityActions).toEqual([
        {name: 'increment', label: 'Raise'},
        {name: 'decrement', label: 'Lower'},
        {name: 'dismiss', label: 'Close'},
      ]);
      act(() =>
        node().props.onAccessibilityAction({
          nativeEvent: {actionName: 'dismiss'},
        }),
      );
      expect(onDismiss).toHaveBeenCalledTimes(1);
      act(() => tree.unmount());
    }),
  );
});
