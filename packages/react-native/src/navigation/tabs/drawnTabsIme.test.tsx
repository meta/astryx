// Copyright (c) Meta Platforms, Inc. and affiliates.
/**
 * The drawn tab bar under a docked on-screen keyboard (IME) on Android. Under edge-to-edge the window keeps its full
 * height with the IME up, so a bar pinned to the window's bottom would sit under the IME, which takes its taps. While a
 * docked IME is up the bar (and a docked accessory) has no native view (`display: 'none'`: no touch, no screen reader,
 * no keyboard focus; React keeps its state) and the tab screens' bottom inset drops the bar, as on iOS, where the
 * keyboard covers the bar. With the platform's keyboard dock the bar goes when the IME's show settles and comes back as its hide starts; without it the
 * shared keyboard frame decides. iOS, a hardware keyboard with no on-screen IME and a floating IME keep the bar.
 */
import React from 'react';
import {Platform, Pressable, Text, View} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestInstance, ReactTestRenderer} from 'react-test-renderer';
import {setViewRegisteredForTesting} from '../../../platform/src/platform';
import {
  resetKeyboardFrameForTesting,
  setKeyboardFrameForTesting,
} from '../../platform/keyboard';
import {themedElement} from '../../../test/render';
import {NavigationRoot, createTabs, useScreenInsets} from '../index';
import type {TabBarProps} from './TabsView';
import {imeCoversBarAfter} from './TabsView';

type Tabs = {Feed: undefined; Search: undefined};

const originalOS = Platform.OS;
afterEach(() => {
  setViewRegisteredForTesting('AstryxInertView', undefined);
  setViewRegisteredForTesting('AstryxKeyboardDock', undefined);
  resetKeyboardFrameForTesting();
  Object.defineProperty(Platform, 'OS', {
    value: originalOS,
    configurable: true,
  });
});

const BAR_HEIGHT = 80;

function InsetProbe(): React.JSX.Element {
  const {bottom} = useScreenInsets();
  return <Text testID="inset">{String(bottom)}</Text>;
}

function Bar({state, navigation}: TabBarProps): React.JSX.Element {
  return (
    <View testID="bar">
      {state.routes.map(route => (
        <Pressable
          key={route.key}
          testID={`tab-${route.name}`}
          onPress={() => navigation.pressTab(route.key)}>
          <Text>{route.name}</Text>
        </Pressable>
      ))}
    </View>
  );
}

function mount({
  os,
  dock,
}: {
  os: 'ios' | 'android';
  dock: boolean;
}): ReactTestRenderer {
  Object.defineProperty(Platform, 'OS', {value: os, configurable: true});
  setViewRegisteredForTesting('AstryxInertView', os === 'android');
  setViewRegisteredForTesting('AstryxKeyboardDock', dock);
  const T = createTabs<Tabs>();
  let tree: ReactTestRenderer | undefined;
  act(() => {
    tree = renderer.create(
      themedElement(
        <NavigationRoot>
          <T.Navigator render="drawn" tabBar={props => <Bar {...props} />}>
            <T.Screen name="Feed" component={InsetProbe} />
            <T.Screen name="Search" component={InsetProbe} />
          </T.Navigator>
        </NavigationRoot>,
        {mode: 'light'},
      ),
    );
  });
  // The bar's wrapper reports its laid-out height (Jest runs no layout).
  act(() => {
    barWrapper(tree!).props.onLayout({
      nativeEvent: {layout: {x: 0, y: 0, width: 360, height: BAR_HEIGHT}},
    });
  });
  return tree!;
}

/** The view the drawn tabs view wraps the app's bar in (it measures the bar and hides it under a docked IME). */
function barWrapper(tree: ReactTestRenderer): ReactTestInstance {
  let node: ReactTestInstance | null = tree.root.findByProps({testID: 'bar'});
  while (node && typeof node.props.onLayout !== 'function') {
    node = node.parent;
  }
  if (!node) {
    throw new Error('no bar wrapper');
  }
  return node;
}

function flatStyle(node: ReactTestInstance): Record<string, unknown> {
  const styles = ([] as unknown[]).concat(node.props.style).flat(Infinity);
  return Object.assign({}, ...styles.filter(Boolean));
}

function insetOf(tree: ReactTestRenderer): number {
  return Number(tree.root.findByProps({testID: 'inset'}).props.children);
}

/** `display: 'none'`: no native view, so no touch, screen reader or keyboard focus reaches the bar; React keeps it. */
function barIsOut(tree: ReactTestRenderer): boolean {
  return flatStyle(barWrapper(tree)).display === 'none';
}

function imeWatch(tree: ReactTestRenderer): ReactTestInstance {
  return tree.root.find(
    node =>
      (node.type as unknown) === 'AstryxKeyboardDock' &&
      typeof node.props.onKeyboardDockChange === 'function',
  );
}

function report(
  tree: ReactTestRenderer,
  change: {height: number; settled: boolean},
): void {
  act(() => {
    // The native view's direct event, as the platform dispatches it.
    imeWatch(tree).props.onKeyboardDockChange({
      nativeEvent: {...change, overlap: 0},
    });
  });
}

describe('imeCoversBarAfter', () => {
  it('covers the bar once a show settles and uncovers it as a hide starts; no IME height never covers it', () => {
    expect(imeCoversBarAfter(false, {height: 300, settled: false})).toBe(false);
    expect(imeCoversBarAfter(false, {height: 300, settled: true})).toBe(true);
    expect(imeCoversBarAfter(true, {height: 340, settled: false})).toBe(true);
    expect(imeCoversBarAfter(true, {height: 0, settled: false})).toBe(false);
    expect(imeCoversBarAfter(true, {height: 0, settled: true})).toBe(false);
    expect(imeCoversBarAfter(false, {height: 0, settled: true})).toBe(false);
  });
});

describe('drawn tab bar under a docked on-screen keyboard', () => {
  it('Android with the keyboard dock: the bar stays through the show, leaves (no native view) when it settles, the screens drop its height, and it comes back as the hide starts', () => {
    const tree = mount({os: 'android', dock: true});
    expect(barIsOut(tree)).toBe(false);
    expect(insetOf(tree)).toBe(BAR_HEIGHT);

    report(tree, {height: 300, settled: false});
    expect(barIsOut(tree)).toBe(false);
    expect(insetOf(tree)).toBe(BAR_HEIGHT);

    report(tree, {height: 300, settled: true});
    expect(barIsOut(tree)).toBe(true);
    expect(insetOf(tree)).toBe(0);
    // Still mounted in React (its state kept).
    expect(tree.root.findByProps({testID: 'tab-Search'})).toBeTruthy();

    report(tree, {height: 0, settled: false});
    expect(barIsOut(tree)).toBe(false);
    expect(insetOf(tree)).toBe(BAR_HEIGHT);
    act(() => tree.unmount());
  });

  it('Android with a hardware keyboard and no on-screen IME (or a floating IME): no IME height, the bar stays shown and focusable', () => {
    const tree = mount({os: 'android', dock: true});
    report(tree, {height: 0, settled: true});
    expect(barIsOut(tree)).toBe(false);
    expect(insetOf(tree)).toBe(BAR_HEIGHT);
    act(() => tree.unmount());
  });

  it('Android without the keyboard dock: the shared keyboard frame decides', () => {
    const tree = mount({os: 'android', dock: false});
    expect(
      tree.root.findAll(
        node => (node.type as unknown) === 'AstryxKeyboardDock',
      ),
    ).toHaveLength(0);
    act(() => setKeyboardFrameForTesting({top: 500, height: 300, duration: 0}));
    expect(barIsOut(tree)).toBe(true);
    expect(insetOf(tree)).toBe(0);
    act(() => setKeyboardFrameForTesting({top: null, height: 0, duration: 0}));
    expect(barIsOut(tree)).toBe(false);
    expect(insetOf(tree)).toBe(BAR_HEIGHT);
    act(() => tree.unmount());
  });

  it('iOS: the keyboard covers the bar itself; nothing changes', () => {
    const tree = mount({os: 'ios', dock: true});
    expect(
      tree.root.findAll(
        node => (node.type as unknown) === 'AstryxKeyboardDock',
      ),
    ).toHaveLength(0);
    act(() =>
      setKeyboardFrameForTesting({top: 500, height: 300, duration: 250}),
    );
    expect(barIsOut(tree)).toBe(false);
    expect(insetOf(tree)).toBe(BAR_HEIGHT);
    act(() => tree.unmount());
  });
});
