// Copyright (c) Meta Platforms, Inc. and affiliates.
/**
 * Drawn tabs and a tab's `bottomAccessory`: one owner. The default drawn bar draws it once (with the bar, on the drawn
 * accessory surface); a custom `tabBar` that renders the library's TabBar with an accessory owns it the same way; a
 * custom bar that draws none gets it docked above it. `bottomAccessoryChromeHidden` drops the surface. Each tab screen's
 * bottom inset counts the accessory once.
 */
import React from 'react';
import {Platform, Text, View} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestInstance, ReactTestRenderer} from 'react-test-renderer';
import {mockNavigationHosts} from '../../platform/src/testing';
import type {NavigationHostsMock} from '../../platform/src/testing';
import {themedElement} from '../../test/render';
import {TabBar} from '../TabBar/TabBar';
import {resetDrawnDefaultWarningsForTesting} from './chrome/drawnDefaults';
import {NavigationRoot, createTabs, useScreenInsets} from './index';
import type {TabBarProps, TabsOptions} from './index';
import {DRAWN_TAB_ACCESSORY_ID} from './tabs/DrawnTabAccessory';

let hosts: NavigationHostsMock;
beforeEach(() => {
  hosts = mockNavigationHosts();
  resetDrawnDefaultWarningsForTesting();
});
afterEach(() => hosts.restore());

type Tabs = {Home: undefined; Library: undefined};
const insetsSeen: {bottom?: number} = {};
const placements: string[] = [];

function Home() {
  insetsSeen.bottom = useScreenInsets().bottom;
  return <Text>home body</Text>;
}
function Library() {
  return <Text>library body</Text>;
}
const accessory: NonNullable<TabsOptions['bottomAccessory']> = ({
  placement,
}) => {
  placements.push(placement);
  return <View testID="mini-player" />;
};

function mount(element: React.ReactElement): ReactTestRenderer {
  let tree: ReactTestRenderer | undefined;
  act(() => {
    tree = renderer.create(themedElement(element));
  });
  return tree!;
}
const hostNodes = (tree: ReactTestRenderer, id: string): ReactTestInstance[] =>
  tree.root.findAll(
    node => node.props.testID === id && typeof node.type === 'string',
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

function tabs(props: {
  tabBar?: (props: TabBarProps) => React.ReactNode;
  options?: TabsOptions;
}): React.ReactElement {
  const T = createTabs<Tabs>();
  return (
    <NavigationRoot>
      <T.Navigator
        {...(props.tabBar !== undefined
          ? {render: 'drawn' as const, tabBar: props.tabBar}
          : null)}
        screenOptions={{bottomAccessory: accessory, ...props.options}}>
        <T.Screen name="Home" component={Home} />
        <T.Screen name="Library" component={Library} />
      </T.Navigator>
    </NavigationRoot>
  );
}

describe('drawn tabs: the bottom accessory', () => {
  for (const os of ['ios', 'android'] as const) {
    it(`${os}: the default drawn bar draws the accessory exactly once, on the drawn accessory surface`, () => {
      withOS(os, () => {
        placements.length = 0;
        const tree = mount(tabs({}));
        expect(hostNodes(tree, 'mini-player')).toHaveLength(1);
        expect(hostNodes(tree, DRAWN_TAB_ACCESSORY_ID)).toHaveLength(1);
        expect(hostNodes(tree, `${DRAWN_TAB_ACCESSORY_ID}-bare`)).toHaveLength(
          0,
        );
        // Told the placement the bar gives it (expanded: above the bar).
        expect(placements.every(placement => placement === 'expanded')).toBe(
          true,
        );
        act(() => tree.unmount());
      });
    });
  }

  it('the surface paints on iOS (glass capsule, 48 tall) and on Android (Material 3 surface card)', () => {
    for (const os of ['ios', 'android'] as const) {
      withOS(os, () => {
        const tree = mount(tabs({}));
        const surface = hostNodes(tree, DRAWN_TAB_ACCESSORY_ID)[0]!;
        const style = Object.assign(
          {},
          ...[surface.props.style].flat(Infinity).filter(Boolean),
        ) as Record<string, unknown>;
        expect(style.paddingHorizontal).toBe(0);
        if (os === 'android') {
          expect(style.height).toBe(56);
          expect(style.backgroundColor).toBeDefined();
          expect(style.borderRadius).toBeGreaterThan(0);
        } else {
          expect(style.height).toBe(48);
        }
        act(() => tree.unmount());
      });
    }
  });

  it('bottomAccessoryChromeHidden: the content alone, same place, no surface', () => {
    for (const os of ['ios', 'android'] as const) {
      withOS(os, () => {
        const tree = mount(
          tabs({options: {bottomAccessoryChromeHidden: true}}),
        );
        expect(hostNodes(tree, 'mini-player')).toHaveLength(1);
        expect(hostNodes(tree, DRAWN_TAB_ACCESSORY_ID)).toHaveLength(0);
        const bare = hostNodes(tree, `${DRAWN_TAB_ACCESSORY_ID}-bare`);
        expect(bare).toHaveLength(1);
        const style = Object.assign(
          {},
          ...[bare[0]!.props.style].flat(Infinity).filter(Boolean),
        ) as Record<string, unknown>;
        expect(
          style.backgroundColor === undefined ||
            style.backgroundColor === 'transparent',
        ).toBe(true);
        act(() => tree.unmount());
      });
    }
  });

  it('a custom tabBar that draws no accessory gets one, docked above it; the inset adds the bar and the accessory once each', () => {
    function PlainBar(_props: TabBarProps) {
      return <View testID="plain-bar" style={{height: 70}} />;
    }
    const tree = mount(tabs({tabBar: props => <PlainBar {...props} />}));
    expect(hostNodes(tree, 'mini-player')).toHaveLength(1);
    expect(hostNodes(tree, DRAWN_TAB_ACCESSORY_ID)).toHaveLength(1);
    const wrapping = (id: string) =>
      tree.root.findAll(
        node =>
          typeof node.type === 'string' &&
          typeof node.props.onLayout === 'function' &&
          node.findAll(child => child.props.testID === id).length > 0,
      );
    const barWrapper = wrapping('plain-bar');
    expect(barWrapper).toHaveLength(1);
    // The docked frame around the surface (the iOS glass capsule measures itself too: not the dock).
    const accessoryWrapper = wrapping(DRAWN_TAB_ACCESSORY_ID).filter(
      node => node.props.testID !== DRAWN_TAB_ACCESSORY_ID,
    );
    expect(accessoryWrapper).toHaveLength(1);
    act(() =>
      barWrapper[0]!.props.onLayout({
        nativeEvent: {layout: {x: 0, y: 0, width: 390, height: 70}},
      }),
    );
    act(() =>
      accessoryWrapper[0]!.props.onLayout({
        nativeEvent: {layout: {x: 0, y: 0, width: 390, height: 56}},
      }),
    );
    expect(insetsSeen.bottom).toBe(126);
  });

  it('a custom tabBar that renders the library TabBar with the accessory owns it: no docked copy', () => {
    function LibraryBar({state, descriptors}: TabBarProps) {
      const focused = descriptors[state.routes[state.index]!.key]!.options;
      return (
        <TabBar
          label="Tabs"
          items={[
            {key: 'Home', label: 'Home', icon: 'play'},
            {key: 'Library', label: 'Library', icon: 'folder'},
          ]}
          selectedKey={state.routes[state.index]!.name}
          onSelect={() => undefined}
          minimize="never"
          bottomAccessory={focused.bottomAccessory?.({placement: 'expanded'})}
        />
      );
    }
    const tree = mount(tabs({tabBar: props => <LibraryBar {...props} />}));
    expect(hostNodes(tree, 'mini-player')).toHaveLength(1);
    // The bar's own line holds it; this view docked nothing (no accessory surface of its own).
    expect(hostNodes(tree, DRAWN_TAB_ACCESSORY_ID)).toHaveLength(0);
  });

  it("the screens' bottom inset counts the accessory once: the bar's reported height (accessory included), nothing added", () => {
    const tree = mount(tabs({}));
    // Lay out every frame around the accessory at the bar's full height (bar + accessory line = 160): the floating
    // bar reports it; no docked copy adds its own height on top.
    const frames = tree.root.findAll(
      node =>
        typeof node.props.onLayout === 'function' &&
        node.findAll(child => child.props.testID === 'mini-player').length > 0,
    );
    for (const frame of frames)
      act(() =>
        frame.props.onLayout({
          nativeEvent: {layout: {x: 0, y: 0, width: 390, height: 160}},
        }),
      );
    expect(insetsSeen.bottom).toBe(160);
  });
});
