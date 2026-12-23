// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The accessibility rule on the material views: NativeGlassView and NativeScrollEdgeView forward every
 * `AccessibilityProps` key and their `ref` to the rendered view — the native view where it is registered, the plain
 * `View` that stands in where it is absent. Render-model facts; what VoiceOver reads is the Simulator's.
 */
import React from 'react';
import {Text, View} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import type {AccessibilityProps} from '../accessibility';
import {NativeGlassView, GLASS_VIEW_NAME} from './NativeGlassView';
import {
  SCROLL_EDGE_VIEW_NAME,
  NativeScrollEdgeView,
} from './NativeScrollEdgeView';
import {resetPlatformForTesting, setViewRegisteredForTesting} from '../testing';

const mounted: renderer.ReactTestRenderer[] = [];
afterEach(() => {
  act(() => mounted.splice(0).forEach(tree => tree.unmount()));
  resetPlatformForTesting();
});

const onAccessibilityAction = jest.fn();
const onAccessibilityEscape = jest.fn();
const A11Y: Required<AccessibilityProps> = {
  accessible: true,
  accessibilityLabel: 'Tab bar',
  accessibilityHint: 'Switches between sections',
  accessibilityRole: 'tablist',
  accessibilityState: {selected: true, expanded: false},
  accessibilityValue: {text: 'Home'},
  accessibilityActions: [{name: 'activate', label: 'Open'}],
  onAccessibilityAction,
  onAccessibilityEscape,
  accessibilityElementsHidden: false,
  importantForAccessibility: 'yes',
  accessibilityLanguage: 'en-US',
  accessibilityLiveRegion: 'polite',
  accessibilityViewIsModal: false,
};

function mount(node: React.ReactElement): renderer.ReactTestRenderer {
  let tree!: renderer.ReactTestRenderer;
  act(() => {
    tree = renderer.create(node, {
      createNodeMock: element => ({hostOf: String(element.type)}),
    });
  });
  mounted.push(tree);
  return tree;
}

const VIEWS = [
  {
    name: 'NativeGlassView',
    native: GLASS_VIEW_NAME,
    render: (ref: React.Ref<unknown>) => (
      <NativeGlassView
        {...A11Y}
        ref={ref as never}
        testID="v"
        interactive
        cornerRadius="capsule">
        <Text>inside</Text>
      </NativeGlassView>
    ),
  },
  {
    name: 'NativeScrollEdgeView',
    native: SCROLL_EDGE_VIEW_NAME,
    render: (ref: React.Ref<unknown>) => (
      <NativeScrollEdgeView
        {...A11Y}
        ref={ref as never}
        testID="v"
        edge="bottom"
        effect="hard">
        <Text>inside</Text>
      </NativeScrollEdgeView>
    ),
  },
] as const;

describe.each(VIEWS)(
  '$name forwards AccessibilityProps and ref',
  ({native, render}) => {
    it('to the native view where it is registered', () => {
      setViewRegisteredForTesting(native, true);
      const ref = React.createRef<unknown>();
      const tree = mount(render(ref));
      const host = tree.root.findAll(node => String(node.type) === native)[0];
      expect(host).toBeDefined();
      expect(host!.props).toMatchObject(A11Y);
      // The ref reaches the native view's instance (Jest renders codegen views as a mock component).
      expect(
        (ref.current as {_nativeTag?: unknown} | null)?._nativeTag,
      ).toEqual(expect.any(Number));
    });

    it('to the plain View where the native view is absent', () => {
      setViewRegisteredForTesting(native, false);
      const ref = React.createRef<unknown>();
      const tree = mount(render(ref));
      expect(
        tree.root.findAll(node => String(node.type) === native),
      ).toHaveLength(0);
      const plain = tree.root.findAll(
        node => node.type === View && node.props.testID === 'v',
      )[0];
      expect(plain).toBeDefined();
      expect(plain!.props).toMatchObject(A11Y);
      expect(ref.current).not.toBeNull();
      expect(tree.root.findByType(Text).props.children).toBe('inside');
    });
  },
);
