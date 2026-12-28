// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The drawn tab bar on screen (Android): hide-on-scroll slides the bar away while the tab screens' insets keep its
 * room, so the content does not jump. The bar reports when it is wholly away, the drawn tabs view passes that to the
 * screens, and `useTabBarHeight()` returns 0 then. Chrome an app builds from it (its layer chrome) then clears only a
 * bar that is on screen: a popover below a mid-screen field takes the room the slid-away bar left. These tests check
 * what the view tree sets and what the hooks return, not what a device draws.
 */
import React from 'react';
import {Dimensions, Platform, StyleSheet, Text, View} from 'react-native';
import {act} from 'react-test-renderer';
import type {ReactTestInstance, ReactTestRenderer} from 'react-test-renderer';
import {renderWithTheme} from '../../../test/render';
import {findByTestID} from '../../../test/tree';
import {LayerProvider} from '../../Layer/LayerProvider';
import {AstryxCapabilitiesProvider} from '../../platform/capabilities';
import {createChromeScroll} from '../../platform/chromeScroll';
import type {ChromeScroll} from '../../platform/chromeScroll';
import {InsetsProvider} from '../../platform/insets';
import {Popover} from '../../Popover/Popover';
import {TabBar, TabBarItem} from '../../TabBar/TabBar';
import {FootBarAwayContext} from '../../TabBar/internal/footBarReport';
import {
  NavigationRoot,
  createTabs,
  useReportChromeInset,
  useTabBarHeight,
} from '../index';

const os = Platform.OS;
beforeEach(() =>
  Object.defineProperty(Platform, 'OS', {value: 'android', configurable: true}),
);
afterEach(() =>
  Object.defineProperty(Platform, 'OS', {value: os, configurable: true}),
);

const WINDOW = {top: 24, right: 0, bottom: 24, left: 0};
const BAR = 160;

function Bar({source}: {source: ChromeScroll}) {
  return (
    <TabBar
      id="bar"
      label="Tabs"
      value="field"
      onChange={() => undefined}
      scrollSource={source}
      minimize="onScrollDown">
      <TabBarItem value="field" label="Field" icon="calendar" />
      <TabBarItem value="other" label="Other" icon="search" />
    </TabBar>
  );
}

function layOut(tree: ReactTestRenderer) {
  act(() =>
    findByTestID(tree.root, 'bar').props.onLayout({
      nativeEvent: {layout: {x: 0, y: 0, width: 412, height: BAR}},
    }),
  );
}

describe('the drawn tab bar on screen', () => {
  it('reports wholly away after the bar has slid off, and back as soon as it returns; withdrawn when it leaves', () => {
    const source = createChromeScroll();
    const reports: boolean[] = [];
    const element = (shown: boolean) => (
      <AstryxCapabilitiesProvider
        isPlatformEnabled={false}
        isHapticsEnabled={false}>
        <InsetsProvider insets={WINDOW}>
          <FootBarAwayContext.Provider value={away => reports.push(away)}>
            {shown ? <Bar source={source} /> : null}
          </FootBarAwayContext.Provider>
        </InsetsProvider>
      </AstryxCapabilitiesProvider>
    );
    const tree = renderWithTheme(element(true));
    layOut(tree);
    expect(reports.at(-1)).toBe(false);
    // Partly away: still covering part of the screen.
    act(() => source.scrollY.setValue(80));
    expect(reports.at(-1)).toBe(false);
    act(() => source.scrollY.setValue(400));
    expect(reports.at(-1)).toBe(true);
    // Back by part of its height: on screen again.
    act(() => source.scrollY.setValue(300));
    expect(reports.at(-1)).toBe(false);
    act(() => source.scrollY.setValue(600));
    expect(reports.at(-1)).toBe(true);
    act(() => tree.update(element(false)));
    expect(reports.at(-1)).toBe(false);
  });
});

type Measure = (
  callback: (x: number, y: number, width: number, height: number) => void,
) => void;

/** The app's layer chrome from the bar on screen, as an app reports it: useTabBarHeight in a tab, chrome above the navigator. */
const ReportBar = React.createContext<(height: number) => void>(() => {});
function BarChrome({children}: {children: React.ReactNode}) {
  const [bar, setBar] = React.useState(0);
  return (
    <ReportBar.Provider value={setBar}>
      <InsetsProvider insets={WINDOW} chrome={{bottom: bar}}>
        <LayerProvider id="layers">{children}</LayerProvider>
      </InsetsProvider>
    </ReportBar.Provider>
  );
}

const PANEL = 300;
const seen: number[] = [];

function FieldTab() {
  const report = React.useContext(ReportBar);
  const height = useTabBarHeight();
  seen.push(height);
  React.useEffect(() => report(height), [report, height]);
  return (
    <Popover id="p" label="Calendar" content={<Text>Month</Text>}>
      <Text>Field</Text>
    </Popover>
  );
}
function OtherTab() {
  return <Text>Other</Text>;
}

const T = createTabs<{Field: undefined; Other: undefined}>();

describe('a popover below a mid-screen field in a drawn tab (Android)', () => {
  it('clears the bar while it is on screen; takes the room once the bar has slid away (fits below, no cap)', () => {
    const {height: H} = Dimensions.get('window');
    const source = createChromeScroll();
    seen.length = 0;
    const tree = renderWithTheme(
      <AstryxCapabilitiesProvider
        isPlatformEnabled={false}
        isHapticsEnabled={false}>
        <BarChrome>
          <NavigationRoot>
            <T.Navigator render="drawn" tabBar={() => <Bar source={source} />}>
              <T.Screen name="Field" component={FieldTab} />
              <T.Screen name="Other" component={OtherTab} />
            </T.Navigator>
          </NavigationRoot>
        </BarChrome>
      </AstryxCapabilitiesProvider>,
    );
    layOut(tree);
    const shown = seen.at(-1)!;
    expect(shown).toBeGreaterThan(0);
    // The field: its bottom leaves room for the panel above the window's foot, but not above the bar.
    const fieldBottom = H - WINDOW.bottom - PANEL - 40;
    const wrapper = tree.root.findAll(
      node => typeof node.type === 'string' && node.props.testID === 'p',
    )[0]!;
    const owner = wrapper.instance ? wrapper : wrapper.parent!;
    (owner.instance as {measureInWindow: Measure}).measureInWindow = callback =>
      callback(16, fieldBottom - 40, 200, 40);
    const tap = () => {
      act(() =>
        wrapper.props.onTouchStart({
          nativeEvent: {pageX: 20, pageY: fieldBottom - 20, touches: [{}]},
        }),
      );
      act(() => wrapper.props.onTouchEnd({nativeEvent: {}}));
    };
    const surface = () =>
      tree.root.findAll(
        node =>
          typeof node.type === 'string' && node.props.testID === 'p-surface',
      )[0];
    const open = () => {
      tap();
      act(() =>
        wrapper.props.onLayout({
          nativeEvent: {layout: {x: 0, y: 0, width: 200, height: 40}},
        }),
      );
      act(() =>
        surface()!.props.onLayout({
          nativeEvent: {layout: {x: 0, y: 0, width: 240, height: PANEL}},
        }),
      );
      // The placed box: the surface or the nearest host above it that carries the position.
      let node: ReactTestInstance | null = surface()!;
      while (
        node &&
        !(
          typeof node.type === 'string' &&
          StyleSheet.flatten(node.props.style)?.position === 'absolute'
        )
      ) {
        node = node.parent;
      }
      return StyleSheet.flatten(node!.props.style);
    };
    const close = () => {
      tap();
      expect(surface()).toBeUndefined();
    };
    // Bar on screen: the panel never opens below the field whole (it would cover the bar). Here it fits above.
    const withBar = open();
    expect(
      withBar.top === fieldBottom + 4 && withBar.maxHeight === undefined,
    ).toBe(false);
    expect(withBar.bottom).toBeDefined();
    close();
    // The content scrolls down: the bar slides wholly away, the insets keep its room, useTabBarHeight() is 0.
    act(() => source.scrollY.setValue(BAR * 3));
    expect(seen.at(-1)).toBe(0);
    const away = open();
    expect(away.maxHeight).toBeUndefined();
    expect(away.top).toBe(fieldBottom + 4);
    close();
    // Back on screen: covered again.
    act(() => source.scrollY.setValue(BAR * 2));
    expect(seen.at(-1)).toBe(shown);
  });

  it('a popover open while the bar slides away re-fits when it settles: capped above the bar, then whole', () => {
    const {height: H} = Dimensions.get('window');
    const source = createChromeScroll();
    seen.length = 0;
    const tree = renderWithTheme(
      <AstryxCapabilitiesProvider
        isPlatformEnabled={false}
        isHapticsEnabled={false}>
        <BarChrome>
          <NavigationRoot>
            <T.Navigator render="drawn" tabBar={() => <Bar source={source} />}>
              <T.Screen name="Field" component={FieldTab} />
              <T.Screen name="Other" component={OtherTab} />
            </T.Navigator>
          </NavigationRoot>
        </BarChrome>
      </AstryxCapabilitiesProvider>,
    );
    layOut(tree);
    const covered = seen.at(-1)!;
    // A field near the top: no room above. Below, a tall panel fits above the window's foot but not above the bar.
    const fieldTop = WINDOW.top + 20;
    const fieldBottom = fieldTop + 40;
    const tall = H - WINDOW.bottom - 8 - (fieldBottom + 4) - covered / 2;
    const wrapper = tree.root.findAll(
      node => typeof node.type === 'string' && node.props.testID === 'p',
    )[0]!;
    const owner = wrapper.instance ? wrapper : wrapper.parent!;
    (owner.instance as {measureInWindow: Measure}).measureInWindow = callback =>
      callback(16, fieldTop, 200, 40);
    act(() =>
      wrapper.props.onTouchStart({
        nativeEvent: {pageX: 20, pageY: fieldTop + 20, touches: [{}]},
      }),
    );
    act(() => wrapper.props.onTouchEnd({nativeEvent: {}}));
    act(() =>
      wrapper.props.onLayout({
        nativeEvent: {layout: {x: 0, y: 0, width: 200, height: 40}},
      }),
    );
    const placed = () => {
      let node: ReactTestInstance | null = tree.root.findAll(
        candidate =>
          typeof candidate.type === 'string' &&
          candidate.props.testID === 'p-surface',
      )[0]!;
      while (
        node &&
        !(
          typeof node.type === 'string' &&
          StyleSheet.flatten(node.props.style)?.position === 'absolute'
        )
      ) {
        node = node.parent;
      }
      return node!;
    };
    act(() =>
      placed().props.onLayout({
        nativeEvent: {layout: {x: 0, y: 0, width: 240, height: tall}},
      }),
    );
    const before = StyleSheet.flatten(placed().props.style);
    expect(before.top).toBe(fieldBottom + 4);
    expect(before.maxHeight).toBeLessThan(tall);
    // The bar settles wholly away while the popover is open: the layer's room grows and the surface takes it.
    act(() => source.scrollY.setValue(BAR * 3));
    expect(seen.at(-1)).toBe(0);
    const after = StyleSheet.flatten(placed().props.style);
    expect(after.top).toBe(fieldBottom + 4);
    expect(after.maxHeight).toBeUndefined();
  });

  it('a layer host inside the screen (an example’s own root) takes the room too: its chrome drops a slid-away bar', () => {
    const {height: H} = Dimensions.get('window');
    const source = createChromeScroll();
    function InScreenField() {
      return (
        <LayerProvider id="inner-layers">
          <Popover id="p" label="Calendar" content={<Text>Month</Text>}>
            <Text>Field</Text>
          </Popover>
        </LayerProvider>
      );
    }
    const tree = renderWithTheme(
      <AstryxCapabilitiesProvider
        isPlatformEnabled={false}
        isHapticsEnabled={false}>
        <InsetsProvider insets={WINDOW}>
          <NavigationRoot>
            <T.Navigator render="drawn" tabBar={() => <Bar source={source} />}>
              <T.Screen name="Field" component={InScreenField} />
              <T.Screen name="Other" component={OtherTab} />
            </T.Navigator>
          </NavigationRoot>
        </InsetsProvider>
      </AstryxCapabilitiesProvider>,
    );
    layOut(tree);
    act(() => source.scrollY.setValue(BAR * 3));
    // Mid-screen: room for the panel below the field above the window's foot, not above the bar's room.
    const fieldBottom = H - WINDOW.bottom - PANEL - 40;
    const wrapper = tree.root.findAll(
      node => typeof node.type === 'string' && node.props.testID === 'p',
    )[0]!;
    const owner = wrapper.instance ? wrapper : wrapper.parent!;
    (owner.instance as {measureInWindow: Measure}).measureInWindow = callback =>
      callback(16, fieldBottom - 40, 200, 40);
    act(() =>
      wrapper.props.onTouchStart({
        nativeEvent: {pageX: 20, pageY: fieldBottom - 20, touches: [{}]},
      }),
    );
    act(() => wrapper.props.onTouchEnd({nativeEvent: {}}));
    act(() =>
      wrapper.props.onLayout({
        nativeEvent: {layout: {x: 0, y: 0, width: 200, height: 40}},
      }),
    );
    let node: ReactTestInstance | null = tree.root.findAll(
      candidate =>
        typeof candidate.type === 'string' &&
        candidate.props.testID === 'p-surface',
    )[0]!;
    while (
      node &&
      !(
        typeof node.type === 'string' &&
        StyleSheet.flatten(node.props.style)?.position === 'absolute'
      )
    ) {
      node = node.parent;
    }
    act(() =>
      node!.props.onLayout({
        nativeEvent: {layout: {x: 0, y: 0, width: 240, height: PANEL}},
      }),
    );
    const placed = StyleSheet.flatten(node!.props.style);
    expect(placed.top).toBe(fieldBottom + 4);
    expect(placed.maxHeight).toBeUndefined();
  });
});

/** A field's popover in a layer host inside the tab screen, opened mid-screen; returns the placed surface's style. */
function openInScreen(tree: ReactTestRenderer, fieldBottom: number) {
  return openInScreenLive(tree, fieldBottom)();
}

/** Opens as `openInScreen` does; reads the placed surface's style each call (it re-fits while open). */
function openInScreenLive(tree: ReactTestRenderer, fieldBottom: number) {
  const wrapper = tree.root.findAll(
    node => typeof node.type === 'string' && node.props.testID === 'p',
  )[0]!;
  const owner = wrapper.instance ? wrapper : wrapper.parent!;
  (owner.instance as {measureInWindow: Measure}).measureInWindow = callback =>
    callback(16, fieldBottom - 40, 200, 40);
  act(() =>
    wrapper.props.onTouchStart({
      nativeEvent: {pageX: 20, pageY: fieldBottom - 20, touches: [{}]},
    }),
  );
  act(() => wrapper.props.onTouchEnd({nativeEvent: {}}));
  act(() =>
    wrapper.props.onLayout({
      nativeEvent: {layout: {x: 0, y: 0, width: 200, height: 40}},
    }),
  );
  let node: ReactTestInstance | null = tree.root.findAll(
    candidate =>
      typeof candidate.type === 'string' &&
      candidate.props.testID === 'p-surface',
  )[0]!;
  while (
    node &&
    !(
      typeof node.type === 'string' &&
      StyleSheet.flatten(node.props.style)?.position === 'absolute'
    )
  ) {
    node = node.parent;
  }
  act(() =>
    node!.props.onLayout({
      nativeEvent: {layout: {x: 0, y: 0, width: 240, height: PANEL}},
    }),
  );
  const box = node!;
  return () => StyleSheet.flatten(box.props.style);
}

function FieldPopover() {
  return (
    <LayerProvider id="inner-layers">
      <Popover id="p" label="Calendar" content={<Text>Month</Text>}>
        <Text>Field</Text>
      </Popover>
    </LayerProvider>
  );
}

/** A drawn tabs navigator whose Field tab renders `Screen`; the bar laid out at BAR. */
function mountTabs(
  source: ChromeScroll,
  Screen: React.ComponentType,
  options?: React.ComponentProps<typeof T.Screen>['options'],
) {
  const tree = renderWithTheme(
    <AstryxCapabilitiesProvider
      isPlatformEnabled={false}
      isHapticsEnabled={false}>
      <InsetsProvider insets={WINDOW}>
        <NavigationRoot>
          <T.Navigator render="drawn" tabBar={() => <Bar source={source} />}>
            <T.Screen
              name="Field"
              component={Screen}
              {...(options !== undefined ? {options} : null)}
            />
            <T.Screen name="Other" component={OtherTab} />
          </T.Navigator>
        </NavigationRoot>
      </InsetsProvider>
    </AstryxCapabilitiesProvider>,
  );
  layOut(tree);
  return tree;
}

describe('the slid-away bar’s room stays covered while something drawn sits above it', () => {
  it('an accessory the tabs view docks above the bar: the popover does not take the room (it would open over the accessory)', () => {
    const {height: H} = Dimensions.get('window');
    const source = createChromeScroll();
    const heights: number[] = [];
    function Screen() {
      heights.push(useTabBarHeight());
      return <FieldPopover />;
    }
    const tree = mountTabs(source, Screen, {
      bottomAccessory: () => <View testID="mini" style={{height: 64}} />,
    });
    const covered = heights.at(-1)!;
    act(() => source.scrollY.setValue(BAR * 3));
    expect(heights.at(-1)).toBe(covered);
    const placed = openInScreen(tree, H - WINDOW.bottom - PANEL - 40);
    expect(
      placed.top === H - WINDOW.bottom - PANEL - 40 + 4 &&
        placed.maxHeight === undefined,
    ).toBe(false);
  });

  it('bottom chrome reported in the screen (a docked bar band): the popover does not take the room', () => {
    const {height: H} = Dimensions.get('window');
    const source = createChromeScroll();
    function Screen() {
      useReportChromeInset('bottom', 56);
      return <FieldPopover />;
    }
    const tree = mountTabs(source, Screen);
    act(() => source.scrollY.setValue(BAR * 3));
    // The band rests above the bar's room (BAR to BAR + 56 above the window's foot). A panel ending 120 above the bottom
    // edge would cover it.
    const fieldBottom = H - 120 - PANEL - 4;
    const placed = openInScreen(tree, fieldBottom);
    expect(
      placed.top === fieldBottom + 4 && placed.maxHeight === undefined,
    ).toBe(false);
  });

  it('nested drawn tabs: an inner screen under its own bar keeps that bar’s height while the outer bar is away', () => {
    const source = createChromeScroll();
    const inner: number[] = [];
    const I = createTabs<{Inner: undefined}>();
    function InnerScreen() {
      inner.push(useTabBarHeight());
      return null;
    }
    function InnerBar() {
      return <View testID="inner-bar" style={{height: 200}} />;
    }
    function Nested() {
      return (
        <I.Navigator render="drawn" tabBar={() => <InnerBar />}>
          <I.Screen name="Inner" component={InnerScreen} />
        </I.Navigator>
      );
    }
    const tree = mountTabs(source, Nested);
    // The inner bar's wrapper measures it (a bar in flow).
    let innerWrapper: ReactTestInstance = tree.root.findAll(
      node =>
        typeof node.type === 'string' && node.props.testID === 'inner-bar',
    )[0]!.parent!;
    while (!(
      typeof innerWrapper.type === 'string' &&
      typeof innerWrapper.props.onLayout === 'function'
    )) {
      innerWrapper = innerWrapper.parent!;
    }
    act(() =>
      innerWrapper.props.onLayout({
        nativeEvent: {layout: {x: 0, y: 0, width: 412, height: 200}},
      }),
    );
    const underInner = inner.at(-1)!;
    expect(underInner).toBeGreaterThan(0);
    act(() => source.scrollY.setValue(BAR * 3));
    expect(inner.at(-1)).toBe(underInner);
  });
});

describe('an open popover when the bar comes back', () => {
  it('moves above whole instead of shrinking below (it fit below while the bar was away)', () => {
    const {height: H} = Dimensions.get('window');
    const source = createChromeScroll();
    const tree = mountTabs(source, FieldPopover);
    act(() => source.scrollY.setValue(BAR * 3));
    // With the bar away the panel fits below with 20 dp to spare; with the bar back it fits only above.
    const fieldBottom = H - WINDOW.bottom - 8 - 4 - PANEL - 20;
    const placed = openInScreenLive(tree, fieldBottom);
    expect(placed()).toMatchObject({top: fieldBottom + 4});
    expect(placed().maxHeight).toBeUndefined();
    act(() => source.scrollY.setValue(0));
    expect(placed().top).toBeUndefined();
    expect(placed().bottom).toBeDefined();
    expect(placed().maxHeight).toBeUndefined();
  });
});
