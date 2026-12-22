// Copyright (c) Meta Platforms, Inc. and affiliates.
/**
 * The drawn tabs view keeps an unselected tab mounted with its state, as the web hides an inactive tab panel: the tab is
 * neither touchable, nor read by assistive technology, nor reached by keyboard focus. On Android its layer is the native
 * inert view (keyboard focus blocked for its subtree; the instrumented InertViewFocusTest is the device-side proof), and
 * the selected tab's layer is not inert. Selecting a tab restores all of it.
 */
import React, {useState} from 'react';
import {Platform, Pressable, Text, View} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestInstance, ReactTestRenderer} from 'react-test-renderer';
import {setViewRegisteredForTesting} from '../../../platform/src/platform';
import {themedElement} from '../../../test/render';
import {NavigationRoot, createNavigationRef, createTabs} from '../index';

type Tabs = {Components: undefined; Apps: undefined};

const originalOS = Platform.OS;
afterEach(() => {
  setViewRegisteredForTesting('AstryxInertView', undefined);
  Object.defineProperty(Platform, 'OS', {
    value: originalOS,
    configurable: true,
  });
});

function Screen({label}: {label: string}): React.JSX.Element {
  const [count, setCount] = useState(0);
  return (
    <Pressable testID={`${label}-button`} onPress={() => setCount(n => n + 1)}>
      <Text>{`${label} ${count}`}</Text>
    </Pressable>
  );
}
const ComponentsScreen = () => <Screen label="Components" />;
const AppsScreen = () => <Screen label="Apps" />;

function mount(os: 'ios' | 'android', registered: boolean) {
  Object.defineProperty(Platform, 'OS', {value: os, configurable: true});
  setViewRegisteredForTesting('AstryxInertView', registered);
  const T = createTabs<Tabs>();
  const ref = createNavigationRef<Tabs>();
  let tree: ReactTestRenderer | undefined;
  act(() => {
    tree = renderer.create(
      themedElement(
        <NavigationRoot ref={ref}>
          <T.Navigator render="drawn" screenOptions={{lazy: false}}>
            <T.Screen name="Components" component={ComponentsScreen} />
            <T.Screen name="Apps" component={AppsScreen} />
          </T.Navigator>
        </NavigationRoot>,
        {mode: 'light'},
      ),
    );
  });
  return {tree: tree!, ref};
}

/** The layer that holds a tab's content: the closest ancestor of its button that the drawn tabs view rendered. */
function layerOf(
  tree: ReactTestRenderer,
  label: string,
  isLayer: (node: ReactTestInstance) => boolean,
): ReactTestInstance {
  let node: ReactTestInstance | null = tree.root.findByProps({
    testID: `${label}-button`,
  });
  while (node && !isLayer(node)) {
    node = node.parent;
  }
  if (!node) {
    throw new Error(`no layer above ${label}`);
  }
  return node;
}

const isNativeInert = (node: ReactTestInstance) =>
  (node.type as unknown) === 'AstryxInertView';
const isHiddenAwareView = (node: ReactTestInstance) =>
  node.type === View && node.props.importantForAccessibility !== undefined;

const hidden = {
  pointerEvents: 'none',
  accessibilityElementsHidden: true,
  importantForAccessibility: 'no-hide-descendants',
};
const shown = {
  pointerEvents: 'auto',
  accessibilityElementsHidden: false,
  importantForAccessibility: 'auto',
};

describe('drawn tabs: an unselected tab is inert', () => {
  it('Android: each tab sits in the native inert view; the unselected one is inert (no keyboard focus, touch or TalkBack) and selecting it restores all of it', () => {
    const {tree, ref} = mount('android', true);
    expect(layerOf(tree, 'Components', isNativeInert).props).toEqual(
      expect.objectContaining({inert: false, ...shown}),
    );
    expect(layerOf(tree, 'Apps', isNativeInert).props).toEqual(
      expect.objectContaining({inert: true, ...hidden}),
    );
    act(() => ref.navigate('Apps'));
    expect(layerOf(tree, 'Apps', isNativeInert).props).toEqual(
      expect.objectContaining({inert: false, ...shown}),
    );
    expect(layerOf(tree, 'Components', isNativeInert).props).toEqual(
      expect.objectContaining({inert: true, ...hidden}),
    );
    act(() => tree.unmount());
  });

  it('iOS (and a binary without the native view): the unselected tab is hidden from VoiceOver and touch on a plain View', () => {
    for (const [os, registered] of [
      ['ios', true],
      ['android', false],
    ] as const) {
      const {tree, ref} = mount(os, registered);
      expect(tree.root.findAll(isNativeInert)).toHaveLength(0);
      expect(layerOf(tree, 'Apps', isHiddenAwareView).props).toEqual(
        expect.objectContaining(hidden),
      );
      expect(layerOf(tree, 'Components', isHiddenAwareView).props).toEqual(
        expect.objectContaining(shown),
      );
      act(() => ref.navigate('Apps'));
      expect(layerOf(tree, 'Components', isHiddenAwareView).props).toEqual(
        expect.objectContaining(hidden),
      );
      act(() => tree.unmount());
    }
  });

  it('an unselected tab keeps its state: switching away and back neither remounts nor resets it', () => {
    for (const os of ['android', 'ios'] as const) {
      const {tree, ref} = mount(os, true);
      act(() => {
        tree.root.findByProps({testID: 'Components-button'}).props.onPress();
      });
      act(() => ref.navigate('Apps'));
      act(() => ref.navigate('Components'));
      expect(
        tree.root
          .findAllByType(Text)
          .map(text => text.props.children)
          .filter(text => String(text).startsWith('Components ')),
      ).toEqual(['Components 1']);
      act(() => tree.unmount());
    }
  });
});
