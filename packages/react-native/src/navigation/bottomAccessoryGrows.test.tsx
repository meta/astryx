// Copyright (c) Meta Platforms, Inc. and affiliates.
/**
 * The tab bottom accessory at large text sizes.
 * - Drawn surfaces (the iOS glass capsule, Android's Material 3 card; the drawn tabs' accessory and BottomAccessory)
 *   have a minimum height, not a fixed one: content laid out taller grows them, so its words are not clipped. Grown, the
 *   iOS capsule keeps the default capsule's corner radius. At the default size the surface is as before (48 pt capsule,
 *   44 pt inline, 56 dp card).
 * - The system tab accessory has the height the platform gives it: `useDockedBar`'s `onOverflowChange` reports when the
 *   bar's content is taller than that slot, and again when it fits; it stays silent while it fits.
 * - Android: the drawn card sits the theme's `s4` space from the screen edges (16 dp in the default theme), above the
 *   default drawn bar and docked above a custom bar alike.
 * Jest has no layout engine: the tests read the styles and drive layout through each view's `onLayout`.
 */
import React, {useCallback} from 'react';
import {Platform, StyleSheet, Text, View} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestInstance, ReactTestRenderer} from 'react-test-renderer';
import {mockNavigationHosts} from '../../platform/src/testing';
import type {NavigationHostsMock} from '../../platform/src/testing';
import {themedElement} from '../../test/render';
import {BottomAccessory} from '../BottomAccessory/BottomAccessory';
import {SYSTEM_ACCESSORY_SLOT_PROBE_ID} from './chrome/dockedBar';
import {GlassSurface} from '../platform/capabilities/GlassSurface';
import {resetDrawnDefaultWarningsForTesting} from './chrome/drawnDefaults';
import {NavigationRoot, createTabs, useDockedBar} from './index';
import type {DockedBarPlacement, TabBarProps, TabsOptions} from './index';
import {DRAWN_TAB_ACCESSORY_ID} from './tabs/DrawnTabAccessory';

let hosts: NavigationHostsMock;
beforeEach(() => {
  hosts = mockNavigationHosts();
  resetDrawnDefaultWarningsForTesting();
});
afterEach(() => hosts.restore());

type Tabs = {Home: undefined; Library: undefined};
const HomeScreen = () => <Text>home</Text>;
const LibraryScreen = () => <Text>library</Text>;

function mount(element: React.ReactElement): ReactTestRenderer {
  let tree: ReactTestRenderer | undefined;
  act(() => {
    tree = renderer.create(themedElement(element));
  });
  return tree!;
}
const hostNode = (tree: ReactTestRenderer, id: string): ReactTestInstance =>
  tree.root.find(
    node => node.props.testID === id && typeof node.type === 'string',
  );
const styleOf = (node: ReactTestInstance): Record<string, unknown> =>
  (StyleSheet.flatten(node.props.style) ?? {}) as Record<string, unknown>;
const layout = (node: ReactTestInstance, height: number) =>
  act(() =>
    node.props.onLayout({
      nativeEvent: {layout: {x: 0, y: 0, width: 370, height}},
    }),
  );

function withOS<T>(os: 'ios' | 'android', run: () => T): T {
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

/** The GlassSurface element that draws the node (its corner prop). */
function glassAround(tree: ReactTestRenderer, id: string): ReactTestInstance {
  return tree.root.find(
    node =>
      node.type === GlassSurface &&
      node.findAll(child => child.props.testID === id).length > 0,
  );
}

/** A posting bar: two lines of words and a button, about 100 pt tall at the largest text size. */
const tallAccessory: NonNullable<TabsOptions['bottomAccessory']> = () => (
  <View testID="posting-bar">
    <Text>Posting…</Text>
    <Text>Your post is shared</Text>
  </View>
);

function drawnTabs(): React.ReactElement {
  const T = createTabs<Tabs>();
  return (
    <NavigationRoot>
      <T.Navigator screenOptions={{bottomAccessory: tallAccessory}}>
        <T.Screen name="Home" component={HomeScreen} />
        <T.Screen name="Library" component={LibraryScreen} />
      </T.Navigator>
    </NavigationRoot>
  );
}

describe('the tab bottom accessory grows with its content', () => {
  it('drawn tabs: the surface has a minimum height, not a fixed one (iOS 48 pt capsule, Android 56 dp card)', () => {
    for (const [os, minHeight] of [
      ['ios', 48],
      ['android', 56],
    ] as const) {
      withOS(os, () => {
        const tree = mount(drawnTabs());
        const style = styleOf(hostNode(tree, DRAWN_TAB_ACCESSORY_ID));
        expect(style.height).toBeUndefined();
        expect(style.minHeight).toBe(minHeight);
        act(() => tree.unmount());
      });
    }
  });

  it('iOS drawn capsule: a capsule at its default height; grown, the default capsule radius (24 pt)', () => {
    withOS('ios', () => {
      const tree = mount(drawnTabs());
      const surface = () => hostNode(tree, DRAWN_TAB_ACCESSORY_ID);
      layout(surface(), 48);
      expect(glassAround(tree, 'posting-bar').props.cornerRadius).toBe(
        'capsule',
      );
      layout(surface(), 100);
      expect(glassAround(tree, 'posting-bar').props.cornerRadius).toBe(24);
      layout(surface(), 48);
      expect(glassAround(tree, 'posting-bar').props.cornerRadius).toBe(
        'capsule',
      );
      act(() => tree.unmount());
    });
  });

  it('BottomAccessory: a minimum height on both platforms (iOS 48 expanded, Android 56), grown corner 24 pt on iOS', () => {
    for (const [os, minHeight] of [
      ['ios', 48],
      ['android', 56],
    ] as const) {
      withOS(os, () => {
        const tree = mount(
          <BottomAccessory id="acc">
            <Text testID="acc-words">Uploading your post</Text>
          </BottomAccessory>,
        );
        const root = hostNode(tree, 'acc');
        const style = styleOf(root);
        expect(style.height).toBeUndefined();
        expect(style.minHeight).toBe(minHeight);
        if (os === 'ios') {
          layout(root, 100);
          expect(glassAround(tree, 'acc-words').props.cornerRadius).toBe(24);
        }
        act(() => tree.unmount());
      });
    }
  });
});

describe('Android: the drawn accessory card sits the theme s4 space (16 dp in the default theme) from the screen edges', () => {
  /** The horizontal inset the nearest host ancestor of the card that sets one gives it. */
  function edgeInset(tree: ReactTestRenderer): number | undefined {
    let node: ReactTestInstance | null = hostNode(
      tree,
      DRAWN_TAB_ACCESSORY_ID,
    ).parent;
    while (node !== null) {
      if (typeof node.type === 'string') {
        const style = styleOf(node);
        const inset =
          style.marginHorizontal ??
          style.paddingHorizontal ??
          style.marginLeft ??
          style.paddingLeft;
        if (typeof inset === 'number' && inset > 0) {
          return inset;
        }
      }
      node = node.parent;
    }
    return undefined;
  }

  it('above the default drawn bar', () => {
    withOS('android', () => {
      const tree = mount(drawnTabs());
      expect(edgeInset(tree)).toBe(16);
      act(() => tree.unmount());
    });
  });

  it('docked above a custom tab bar that draws no accessory', () => {
    withOS('android', () => {
      const T = createTabs<Tabs>();
      const PlainBar = (_props: TabBarProps) => <View style={{height: 80}} />;
      const tree = mount(
        <NavigationRoot>
          <T.Navigator
            render="drawn"
            tabBar={PlainBar}
            screenOptions={{bottomAccessory: tallAccessory}}>
            <T.Screen name="Home" component={HomeScreen} />
            <T.Screen name="Library" component={LibraryScreen} />
          </T.Navigator>
        </NavigationRoot>,
      );
      expect(edgeInset(tree)).toBe(16);
      act(() => tree.unmount());
    });
  });
});

describe('the system tab accessory: useDockedBar reports when the bar does not fit', () => {
  function systemTabs(onOverflowChange: (isOverflowing: boolean) => void) {
    function Main() {
      const render = useCallback(
        (_placement: DockedBarPlacement) => <Text>Your post is shared</Text>,
        [],
      );
      const {tabOptions} = useDockedBar({
        label: 'Posting',
        render,
        onOverflowChange,
        testID: 'posting',
      });
      const T = createTabs<Tabs>();
      return (
        <T.Navigator render="system" screenOptions={tabOptions}>
          <T.Screen name="Home" component={HomeScreen} />
          <T.Screen name="Library" component={LibraryScreen} />
        </T.Navigator>
      );
    }
    return (
      <NavigationRoot>
        <Main />
      </NavigationRoot>
    );
  }

  it('silent while the bar fits; true once it is taller than the slot; false once it fits again', () => {
    withOS('ios', () => {
      const onOverflowChange = jest.fn();
      const tree = mount(systemTabs(onOverflowChange));
      const probe = hostNode(tree, SYSTEM_ACCESSORY_SLOT_PROBE_ID);
      // The probe takes no room, no touches and no accessibility focus.
      expect(styleOf(probe).position).toBe('absolute');
      expect(probe.props.pointerEvents).toBe('none');
      // The bar's frame in the system slot: pinned to the slot's top and sides, free of its height.
      const bar = () => {
        let node = hostNode(tree, 'posting-regular').parent;
        while (node !== null && typeof node.type !== 'string') {
          node = node.parent;
        }
        return node!;
      };
      expect(styleOf(bar())).toMatchObject({
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
      });
      // Before the platform sizes the slot it measures 0 (it wraps no in-flow content): no report from that frame.
      layout(probe, 0);
      layout(bar(), 26);
      expect(onOverflowChange).not.toHaveBeenCalled();
      layout(probe, 48);
      layout(bar(), 40);
      expect(onOverflowChange).not.toHaveBeenCalled();
      layout(bar(), 100);
      expect(onOverflowChange.mock.calls).toEqual([[true]]);
      layout(bar(), 101);
      expect(onOverflowChange.mock.calls).toEqual([[true]]);
      layout(bar(), 44);
      expect(onOverflowChange.mock.calls).toEqual([[true], [false]]);
      act(() => tree.unmount());
    });
  });

  it('drawn tabs grow the surface instead: the bar never reports there', () => {
    withOS('android', () => {
      const onOverflowChange = jest.fn();
      function Main() {
        const render = useCallback(
          (_placement: DockedBarPlacement) => <Text>Posting…</Text>,
          [],
        );
        const {tabOptions} = useDockedBar({
          label: 'Posting',
          render,
          onOverflowChange,
          testID: 'posting',
        });
        const T = createTabs<Tabs>();
        return (
          <T.Navigator screenOptions={tabOptions}>
            <T.Screen name="Home" component={HomeScreen} />
            <T.Screen name="Library" component={LibraryScreen} />
          </T.Navigator>
        );
      }
      const tree = mount(
        <NavigationRoot>
          <Main />
        </NavigationRoot>,
      );
      layout(hostNode(tree, 'posting-regular'), 120);
      expect(onOverflowChange).not.toHaveBeenCalled();
      act(() => tree.unmount());
    });
  });
});
