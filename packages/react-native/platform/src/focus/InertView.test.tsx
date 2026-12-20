// Copyright (c) Meta Platforms, Inc. and affiliates.

import React, {useState} from 'react';
import {Platform, Pressable, Text, View} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestRenderer} from 'react-test-renderer';
import {InertView, inertViewProps} from './InertView';
import {setViewRegisteredForTesting} from '../platform';

describe('InertView', () => {
  const original = Platform.OS;
  afterEach(() => {
    setViewRegisteredForTesting('AstryxInertView', undefined);
    Object.defineProperty(Platform, 'OS', {
      value: original,
      configurable: true,
    });
  });

  it('an inert subtree takes no touch and is hidden from assistive technology; an active one is restored', () => {
    expect(inertViewProps(true)).toEqual({
      pointerEvents: 'none',
      accessibilityElementsHidden: true,
      importantForAccessibility: 'no-hide-descendants',
    });
    expect(inertViewProps(false)).toEqual({
      pointerEvents: 'auto',
      accessibilityElementsHidden: false,
      importantForAccessibility: 'auto',
    });
  });

  it('an active container may let touches pass around its children (`activePointerEvents="box-none"`); inert, it takes none', () => {
    expect(inertViewProps(false, 'box-none').pointerEvents).toBe('box-none');
    expect(inertViewProps(true, 'box-none').pointerEvents).toBe('none');
  });

  function Counter(): React.JSX.Element {
    const [count, setCount] = useState(0);
    return (
      <Pressable testID="counter" onPress={() => setCount(n => n + 1)}>
        <Text>{`count ${count}`}</Text>
      </Pressable>
    );
  }

  function render(
    os: 'ios' | 'android',
    registered: boolean,
    inert: boolean,
  ): ReactTestRenderer {
    Object.defineProperty(Platform, 'OS', {value: os, configurable: true});
    setViewRegisteredForTesting('AstryxInertView', registered);
    let tree: ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(
        <InertView inert={inert} testID="layer">
          <Counter />
        </InertView>,
      );
    });
    return tree!;
  }

  const layer = (tree: ReactTestRenderer) =>
    tree.root.find(node => node.type === View && node.props.testID === 'layer');

  it('Android with the native view: renders AstryxInertView with `inert` (keyboard focus blocked natively) and the touch and accessibility props', () => {
    const tree = render('android', true, true);
    const host = tree.root.find(
      node => (node.type as unknown) === 'AstryxInertView',
    );
    expect(host.props).toEqual(
      expect.objectContaining({
        inert: true,
        pointerEvents: 'none',
        accessibilityElementsHidden: true,
        importantForAccessibility: 'no-hide-descendants',
      }),
    );
    act(() =>
      tree.update(
        <InertView inert={false} testID="layer">
          <Counter />
        </InertView>,
      ),
    );
    expect(
      tree.root.find(node => (node.type as unknown) === 'AstryxInertView')
        .props,
    ).toEqual(
      expect.objectContaining({
        inert: false,
        pointerEvents: 'auto',
        importantForAccessibility: 'auto',
      }),
    );
  });

  it('iOS, or a binary without the native view: a plain View with the touch and accessibility props', () => {
    for (const [os, registered] of [
      ['ios', true],
      ['android', false],
    ] as const) {
      const tree = render(os, registered, true);
      expect(
        tree.root.findAll(node => (node.type as unknown) === 'AstryxInertView'),
      ).toHaveLength(0);
      expect(layer(tree).props).toEqual(
        expect.objectContaining({
          pointerEvents: 'none',
          accessibilityElementsHidden: true,
          importantForAccessibility: 'no-hide-descendants',
        }),
      );
      act(() => tree.unmount());
    }
  });

  it('switching `inert` keeps the subtree mounted with its state', () => {
    for (const [os, registered] of [
      ['android', true],
      ['ios', false],
    ] as const) {
      const tree = render(os, registered, false);
      act(() => {
        tree.root.findByProps({testID: 'counter'}).props.onPress();
      });
      for (const inert of [true, false]) {
        act(() =>
          tree.update(
            <InertView inert={inert} testID="layer">
              <Counter />
            </InertView>,
          ),
        );
        expect(tree.root.findByType(Text).props.children).toBe('count 1');
      }
      act(() => tree.unmount());
    }
  });
});
