// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * TabBar (FloatingTabBar's own tests cover the pill layout it shares). Render-model facts: the
 * minimize rule and what the minimized bar draws (the selected tab alone, expanding on a press; the bottom accessory
 * inline), the system layout, GlassView's layout spring, never minimizing with a screen reader, Android's hide on scroll.
 */
import React from 'react';
import {Platform, Text, View} from 'react-native';
import {act} from 'react-test-renderer';
import type {ReactTestInstance} from 'react-test-renderer';
import {
  createRecordingPlatform,
  glassViews,
  itWithGlassView,
  RECORDED_MATERIAL,
  type RecordingPlatform,
} from '../../test/capabilities';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {
  flattenedStyle,
  renderWithTheme,
  themedElement,
} from '../../test/render';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {findByTestID, press, queryByTestID} from '../../test/tree';
import {
  BottomAccessory,
  useBottomAccessoryPlacement,
} from '../BottomAccessory/BottomAccessory';
import {AstryxCapabilitiesProvider} from '../platform/capabilities';
import {createChromeScroll, type ChromeScroll} from '../platform/chromeScroll';
import {InsetsProvider} from '../platform/insets';
import {FootBarReportContext} from './internal/footBarReport';
import {defineChrome} from '../platform/chromeConfig';
import {
  focusedLeafKey,
  isTabBarMinimized,
  TabBar,
  tabBarItemsFromRoutes,
  type TabBarNavigatorProps,
  type TabBarProps,
} from './TabBar';
import type {TabBarItemData} from './TabBar.contract';
import {TabBarItem} from './TabBar';
import {TAB_BAR_CONTRACT} from './TabBar.contract';
import {examples} from './TabBar.examples';

const ITEMS: TabBarItemData[] = [
  {key: 'listen', label: 'Listen', icon: 'play'},
  {key: 'library', label: 'Library', icon: 'folder'},
  {key: 'search', label: 'Search', icon: 'search'},
];
const byName = (root: ReactTestInstance, name: string) =>
  root.findAll(
    node => (node.type as {displayName?: string}).displayName === name,
  );

/** The tabs as `<TabBarItem>` children, from the tab data the cases keep. */
function tabChildren(items: readonly TabBarItemData[]): React.ReactElement[] {
  return items.map(({key, isDisabled, ...item}) => (
    <TabBarItem
      key={key}
      value={key}
      {...item}
      {...(isDisabled === true ? {'aria-disabled': true} : null)}
    />
  ));
}

function Placement(): React.JSX.Element {
  return <Text testID="placement">{useBottomAccessoryPlacement()}</Text>;
}

const recordings: RecordingPlatform[] = [];
afterEach(() => {
  while (recordings.length > 0) {
    recordings.pop()!.restore();
  }
});

/** `isGlass`: the recording platform with its glass views registered; otherwise the platform off. */
function renderBar(
  {
    items = ITEMS,
    ...props
  }: Partial<TabBarProps> & {items?: readonly TabBarItemData[]} = {},
  source: ChromeScroll = createChromeScroll(),
  isGlass = false,
) {
  if (isGlass) {
    recordings.push(
      createRecordingPlatform({glassView: true, glassContainer: true}),
    );
  }
  const onSelect = jest.fn();
  const tree = renderWithTheme(
    <AstryxCapabilitiesProvider
      isPlatformEnabled={isGlass}
      isHapticsEnabled={false}>
      <InsetsProvider insets={{top: 59, right: 0, bottom: 34, left: 0}}>
        <TabBar
          id="bar"
          label="Tabs"
          value="library"
          onChange={onSelect}
          scrollSource={source}
          {...props}>
          {tabChildren(items)}
        </TabBar>
      </InsetsProvider>
    </AstryxCapabilitiesProvider>,
  );
  return {tree, onSelect, source};
}
/** The innermost InertView around the node with `testID`: its `inert` and the touch rule it renders with; null when none. */
function inertHolderOf(
  root: ReactTestInstance,
  testID: string,
): {inert: boolean; pointerEvents: string} | null {
  const holders = root.findAll(
    node =>
      node.props.inert !== undefined &&
      typeof node.type !== 'string' &&
      node.findAll(child => child.props.testID === testID).length > 0,
  );
  const holder = holders[holders.length - 1];
  if (holder === undefined) {
    return null;
  }
  // What it renders: a View (no native inert view under Jest) with the touch rule.
  const host = holder.children[0] as ReactTestInstance;
  return {
    inert: holder.props.inert as boolean,
    pointerEvents: host.props.pointerEvents as string,
  };
}
const tabs = (root: ReactTestInstance) =>
  root
    .findAll(
      node =>
        typeof node.type === 'string' && node.props.accessibilityRole === 'tab',
    )
    .map(node => node.props.accessibilityLabel as string);

describe('TabBar', () => {
  // Laid over a screen the bar is absolutely positioned, so it reports its own height to the drawn tabs around it.
  it('over a screen it reports its height (foot included) to the drawn tabs view, 0 while hidden, and withdraws it when it leaves; in flow it reports nothing', () => {
    const reports: Array<number | null> = [];
    const report = (height: number | null) => reports.push(height);
    const render = (props: Partial<TabBarProps>) =>
      renderWithTheme(
        <AstryxCapabilitiesProvider
          isPlatformEnabled={false}
          isHapticsEnabled={false}>
          <InsetsProvider insets={{top: 59, right: 0, bottom: 34, left: 0}}>
            <FootBarReportContext.Provider value={report}>
              <TabBar
                id="bar"
                label="Tabs"
                value="library"
                onChange={jest.fn()}
                scrollSource={createChromeScroll()}
                {...props}>
                {tabChildren(ITEMS)}
              </TabBar>
            </FootBarReportContext.Provider>
          </InsetsProvider>
        </AstryxCapabilitiesProvider>,
      );
    const tree = render({});
    // Before layout: the estimate (the pill plus the foot over the home indicator), so the first frame already clears it.
    expect(reports.at(-1)).toBeGreaterThan(34);
    act(() =>
      findByTestID(tree.root, 'bar').props.onLayout({
        nativeEvent: {layout: {x: 0, y: 0, width: 390, height: 104}},
      }),
    );
    expect(reports.at(-1)).toBe(104);
    act(() => tree.unmount());
    expect(reports.at(-1)).toBeNull();
    const hidden = render({isVisible: false});
    expect(reports.at(-1)).toBe(0);
    act(() => hidden.unmount());
    reports.length = 0;
    const inline = render({placement: 'inline'});
    expect(reports).toEqual([]);
    act(() => inline.unmount());
  });

  it('renders every example and story under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('over a screen the bar clears the window’s side insets too (a vertical status bar or bar column), by padding', () => {
    const tree = renderWithTheme(
      <AstryxCapabilitiesProvider
        isPlatformEnabled={false}
        isHapticsEnabled={false}>
        <InsetsProvider insets={{top: 0, right: 84, bottom: 34, left: 0}}>
          <TabBar
            id="bar"
            label="Tabs"
            value="library"
            onChange={jest.fn()}
            scrollSource={createChromeScroll()}>
            {tabChildren(ITEMS)}
          </TabBar>
        </InsetsProvider>
      </AstryxCapabilitiesProvider>,
    );
    const root = flattenedStyle(findByTestID(tree.root, 'bar'));
    expect(root.paddingRight).toBe(84);
    expect(root.paddingLeft).toBe(0);
    // The tabs' room shrinks by the side inset: each tab's share (its maxWidth) is narrower than without it, and a number.
    const tabWidth = (root_: ReactTestInstance) =>
      flattenedStyle(findByTestID(root_, 'bar-tab-listen')).maxWidth as number;
    const plain = renderWithTheme(
      <AstryxCapabilitiesProvider
        isPlatformEnabled={false}
        isHapticsEnabled={false}>
        <InsetsProvider insets={{top: 0, right: 0, bottom: 34, left: 0}}>
          <TabBar
            id="bar"
            label="Tabs"
            value="library"
            onChange={jest.fn()}
            scrollSource={createChromeScroll()}>
            {tabChildren(ITEMS)}
          </TabBar>
        </InsetsProvider>
      </AstryxCapabilitiesProvider>,
    );
    expect(Number.isFinite(tabWidth(tree.root))).toBe(true);
    expect(tabWidth(tree.root)).toBeLessThan(tabWidth(plain.root));
  });

  it('contract: the pill layout, never minimizing, over the screen by default', () => {
    expect(TAB_BAR_CONTRACT.core.layout?.default).toBe('pill');
    expect(TAB_BAR_CONTRACT.core.minimize?.default).toBe('never');
    expect(TAB_BAR_CONTRACT.core.placement?.default).toBe('screen');
  });

  it('the minimize rule: away from the top, in the named direction, until a press expands it', () => {
    const down = {direction: 'down' as const, isAtTop: false};
    const up = {direction: 'up' as const, isAtTop: false};
    expect(isTabBarMinimized('onScrollDown', down, false)).toBe(true);
    expect(isTabBarMinimized('onScrollDown', up, false)).toBe(false);
    expect(isTabBarMinimized('onScrollUp', up, false)).toBe(true);
    expect(
      isTabBarMinimized(
        'onScrollDown',
        {direction: 'down', isAtTop: true},
        false,
      ),
    ).toBe(false);
    expect(isTabBarMinimized('onScrollDown', down, true)).toBe(false);
    expect(isTabBarMinimized('never', down, false)).toBe(false);
  });

  it('iOS minimized: the selected tab alone (glyph only), the accessory inline; a press on it expands the bar instead of selecting', () => {
    const {tree, onSelect, source} = renderBar({
      minimize: 'onScrollDown',
      bottomAccessory: (
        <BottomAccessory id="acc">
          <Placement />
        </BottomAccessory>
      ),
    });
    expect(tabs(tree.root)).toEqual(['Listen', 'Library', 'Search']);
    expect(findByTestID(tree.root, 'placement').props.children).toBe(
      'expanded',
    );
    act(() => source.scrollY.setValue(300));
    expect(tabs(tree.root)).toEqual(['Library']);
    expect(findByTestID(tree.root, 'placement').props.children).toBe('inline');
    // The accessory sits inside the bar's row now, after the minimized pill.
    expect(
      findByTestID(tree.root, 'bar-group').findAll(
        node => node.props.testID === 'bar-bottom-accessory',
      ).length,
    ).toBeGreaterThan(0);
    press(findByTestID(tree.root, 'bar-tab-library'));
    expect(onSelect).not.toHaveBeenCalled();
    expect(tabs(tree.root)).toEqual(['Listen', 'Library', 'Search']);
    // A new turn re-arms it: up, then down again.
    act(() => source.scrollY.setValue(200));
    act(() => source.scrollY.setValue(400));
    expect(tabs(tree.root)).toEqual(['Library']);
  });

  it('never minimizes while a screen reader runs (every tab stays reachable)', () => {
    const {tree, source} = renderBar({minimize: 'onScrollDown'});
    act(() => fakeAccessibilityInfo.set('screenReader', true));
    act(() => source.scrollY.setValue(300));
    expect(tabs(tree.root)).toEqual(['Listen', 'Library', 'Search']);
  });

  it('iOS without the platform’s glass view: the material behind the pill’s tabs, tinted with the chrome tint', () => {
    const {tree} = renderBar({}, createChromeScroll(), true);
    if (glassViews(tree.root).length > 0) {
      return;
    }
    const pill = byName(tree.root, RECORDED_MATERIAL).find(
      node => node.props.testID === 'bar-tabs-material',
    );
    expect(pill).toBeDefined();
    expect(String(pill!.props.glassTint)).toMatch(/99$/);
  });

  itWithGlassView(
    'with the platform’s glass view the pill springs to each layout while it can minimize (not under Reduce Motion)',
    () => {
      const fixed = renderBar({}, createChromeScroll(), true);
      expect(
        glassViews(fixed.tree.root).find(
          node => node.props.testID === 'bar-tabs',
        )!.props.animatesLayout,
      ).toBe(false);
      const {tree} = renderBar(
        {minimize: 'onScrollDown'},
        createChromeScroll(),
        true,
      );
      const pill = glassViews(tree.root).find(
        node => node.props.testID === 'bar-tabs',
      )!;
      expect(pill.props.animatesLayout).toBe(true);
      act(() => fakeAccessibilityInfo.set('reduceMotion', true));
      expect(
        glassViews(tree.root).find(node => node.props.testID === 'bar-tabs')!
          .props.animatesLayout,
      ).toBe(false);
    },
  );

  it('iOS system layout: the pill spans the row and the tabs share it equally', () => {
    const {tree} = renderBar({layout: 'system'});
    expect(flattenedStyle(findByTestID(tree.root, 'bar-tabs')).flex).toBe(1);
    expect(flattenedStyle(findByTestID(tree.root, 'bar-tab-listen')).flex).toBe(
      1,
    );
  });

  it('the bottom accessory is not remounted when the bar minimizes (one parent; it moves with the layout)', () => {
    let mounts = 0;
    function Content() {
      React.useEffect(() => {
        mounts += 1;
      }, []);
      return <Placement />;
    }
    const {tree, source} = renderBar({
      minimize: 'onScrollDown',
      bottomAccessory: (
        <BottomAccessory id="acc">
          <Content />
        </BottomAccessory>
      ),
    });
    expect(mounts).toBe(1);
    act(() => source.scrollY.setValue(300));
    expect(findByTestID(tree.root, 'placement').props.children).toBe('inline');
    act(() => source.scrollY.setValue(0));
    expect(findByTestID(tree.root, 'placement').props.children).toBe(
      'expanded',
    );
    expect(mounts).toBe(1);
  });

  it('minimized with a selection that names no tab: the first tab', () => {
    const {tree, source} = renderBar({
      minimize: 'onScrollDown',
      value: 'nothing',
    });
    act(() => source.scrollY.setValue(300));
    expect(tabs(tree.root)).toEqual(['Listen']);
  });

  it('the accessory takes a hold, a hint, named screen-reader actions and its own test id', () => {
    const onLongPress = jest.fn();
    const ask = jest.fn();
    const {tree} = renderBar({
      accessory: {
        label: 'Create',
        icon: 'plus',
        onClick: jest.fn(),
        onLongPress,
        accessibilityHint: 'Hold to ask the agent',
        accessibilityActions: [
          {name: 'ask', label: 'Ask the agent', onAction: ask},
        ],
        id: 'create',
      },
    });
    const host = findByTestID(tree.root, 'create');
    expect(host.props).toMatchObject({
      accessibilityHint: 'Hold to ask the agent',
      accessibilityActions: [
        {name: 'ask', label: 'Ask the agent'},
        {name: 'longpress', label: 'Hold'},
      ],
    });
    act(() =>
      host.props.onAccessibilityAction({nativeEvent: {actionName: 'ask'}}),
    );
    expect(ask).toHaveBeenCalledTimes(1);
    act(() =>
      tree.root
        .findAll(
          node =>
            node.props.testID === 'create' &&
            typeof node.props.onLongPress === 'function',
        )[0]!
        .props.onLongPress(),
    );
    expect(onLongPress).toHaveBeenCalledTimes(1);
  });

  it('per-tab test ids, and an app-styled dot: size, surface ring, accent tone, offset from the glyph corner, its own test id', () => {
    const {tree} = renderBar({
      items: [
        {key: 'library', label: 'Library', icon: 'grid', id: 'tab-library'},
        {
          key: 'activity',
          label: 'Activity',
          icon: 'bell',
          badge: 'dot',
          id: 'tab-activity',
          badgeId: 'activity-unread',
        },
      ],
      dot: {tone: 'accent', size: 10, ring: 1.5, offset: {x: 3, y: -1}},
    });
    expect(findByTestID(tree.root, 'tab-library').props.accessibilityRole).toBe(
      'tab',
    );
    const dot = flattenedStyle(findByTestID(tree.root, 'activity-unread'));
    expect(dot).toMatchObject({
      position: 'absolute',
      width: 10,
      height: 10,
      borderRadius: 5,
      borderWidth: 1.5,
      top: -1,
      end: -3,
    });
    // The tab still reads the dot as its value.
    expect(
      findByTestID(tree.root, 'tab-activity').props.accessibilityValue,
    ).toEqual({text: 'New'});
  });

  it('the pill\u2019s test id: tabsId (an app\u2019s own), else <id>-tabs', () => {
    expect(
      findByTestID(
        renderBar({tabsId: 'floating-tab-pill'}).tree.root,
        'floating-tab-pill',
      ).props.accessibilityRole,
    ).toBe('tablist');
    expect(
      findByTestID(renderBar().tree.root, 'bar-tabs').props.accessibilityRole,
    ).toBe('tablist');
  });

  it('a held tab calls onLongPress with its key (not while minimized)', () => {
    const onLongPress = jest.fn();
    const {tree} = renderBar({onLongPress});
    act(() =>
      tree.root
        .findAll(
          node =>
            node.props.testID === 'bar-tab-search' &&
            typeof node.props.onLongPress === 'function',
        )[0]!
        .props.onLongPress(),
    );
    expect(onLongPress).toHaveBeenCalledWith('search');
  });

  it('a held tab is never gesture-only: the standard longpress action runs the same onLongPress; no hold, no action', () => {
    const onLongPress = jest.fn();
    const {tree} = renderBar({onLongPress});
    const tab = tree.root.findAll(
      node =>
        node.props.testID === 'bar-tab-search' &&
        typeof node.props.onAccessibilityAction === 'function',
    )[0]!;
    expect(tab.props.accessibilityActions).toEqual([
      {name: 'longpress', label: 'Hold'},
    ]);
    act(() =>
      tab.props.onAccessibilityAction({nativeEvent: {actionName: 'longpress'}}),
    );
    expect(onLongPress).toHaveBeenCalledWith('search');
    act(() =>
      tab.props.onAccessibilityAction({nativeEvent: {actionName: 'activate'}}),
    );
    expect(onLongPress).toHaveBeenCalledTimes(1);
    const plain = renderBar().tree.root.findAll(
      node =>
        node.props.testID === 'bar-tab-search' &&
        node.props.accessibilityRole === 'tab',
    )[0]!;
    expect(plain.props.accessibilityActions).toBeUndefined();
  });

  it('a held accessory gets the longpress action beside its named actions (none twice when the caller names one)', () => {
    const onLongPress = jest.fn();
    const ask = jest.fn();
    const {tree} = renderBar({
      accessory: {
        label: 'Create',
        icon: 'plus',
        onClick: jest.fn(),
        onLongPress,
        accessibilityActions: [
          {name: 'ask', label: 'Ask the agent', onAction: ask},
        ],
        id: 'create',
      },
    });
    const host = findByTestID(tree.root, 'create');
    expect(host.props.accessibilityActions).toEqual([
      {name: 'ask', label: 'Ask the agent'},
      {name: 'longpress', label: 'Hold'},
    ]);
    act(() =>
      host.props.onAccessibilityAction({
        nativeEvent: {actionName: 'longpress'},
      }),
    );
    expect(onLongPress).toHaveBeenCalledTimes(1);
    expect(ask).not.toHaveBeenCalled();
    const own = jest.fn();
    const named = renderBar({
      accessory: {
        label: 'Create',
        icon: 'plus',
        onClick: jest.fn(),
        onLongPress,
        accessibilityActions: [
          {name: 'longpress', label: 'More', onAction: own},
        ],
        id: 'create',
      },
    });
    const namedHost = findByTestID(named.tree.root, 'create');
    expect(namedHost.props.accessibilityActions).toEqual([
      {name: 'longpress', label: 'More'},
    ]);
    act(() =>
      namedHost.props.onAccessibilityAction({
        nativeEvent: {actionName: 'longpress'},
      }),
    );
    expect(own).toHaveBeenCalledTimes(1);
    expect(onLongPress).toHaveBeenCalledTimes(1);
    expect(
      findByTestID(
        renderBar({
          accessory: {
            label: 'Create',
            icon: 'plus',
            onClick: jest.fn(),
            id: 'create',
          },
        }).tree.root,
        'create',
      ).props.accessibilityActions,
    ).toBeUndefined();
  });

  it('expanded, the bottom accessory takes its own full line above the bar (first in reading order); no accessory, no slot', () => {
    const {tree} = renderBar({
      bottomAccessory: (
        <BottomAccessory id="acc">
          <Placement />
        </BottomAccessory>
      ),
    });
    const slot = findByTestID(tree.root, 'bar-bottom-accessory');
    expect(flattenedStyle(slot).width).toBe('100%');
    const order = tree.root
      .findAll(
        node =>
          typeof node.type === 'string' &&
          (node.props.testID === 'bar-bottom-accessory' ||
            node.props.testID === 'bar-tabs'),
      )
      .map(node => node.props.testID as string)
      .filter((value, index, all) => all.indexOf(value) === index);
    expect(order).toEqual(['bar-bottom-accessory', 'bar-tabs']);
    expect(
      queryByTestID(renderBar().tree.root, 'bar-bottom-accessory'),
    ).toBeNull();
  });

  it('Android: Material 3’s label medium (12 sp on 16) and a 64 × 32 dp pill under the selected glyph, badged or not', () => {
    const original = Platform.OS;
    Object.defineProperty(Platform, 'OS', {
      value: 'android',
      configurable: true,
    });
    try {
      const {tree} = renderBar({
        items: [ITEMS[0]!, {...ITEMS[1]!, badge: 3}, ITEMS[2]!],
      });
      const fill = flattenedStyle(
        findByTestID(tree.root, 'bar-indicator-library'),
      );
      expect(fill).toMatchObject({position: 'absolute', borderRadius: 16});
      expect(queryByTestID(tree.root, 'bar-indicator-listen')).toBeNull();
      const labels = tree.root.findAll(
        node =>
          typeof node.type === 'string' &&
          node.props.children === 'Library' &&
          node.props.numberOfLines === 1,
      );
      expect(flattenedStyle(labels[0]!)).toMatchObject({
        fontSize: 12,
        lineHeight: 16,
      });
    } finally {
      Object.defineProperty(Platform, 'OS', {
        value: original,
        configurable: true,
      });
    }
  });

  it('Android: a partial or full scroll-away slides the bar and its bottom accessory together, opaque (Material 3 bottom bars translate, never fade)', () => {
    const original = Platform.OS;
    Object.defineProperty(Platform, 'OS', {
      value: 'android',
      configurable: true,
    });
    try {
      const source = createChromeScroll();
      const element = () => (
        <AstryxCapabilitiesProvider
          isPlatformEnabled={false}
          isHapticsEnabled={false}>
          <InsetsProvider insets={{top: 59, right: 0, bottom: 34, left: 0}}>
            <TabBar
              id="bar"
              label="Tabs"
              value="library"
              onChange={() => undefined}
              scrollSource={source}
              minimize="onScrollDown"
              bottomAccessory={<View testID="mini" style={{height: 56}} />}>
              {tabChildren(ITEMS)}
            </TabBar>
          </InsetsProvider>
        </AstryxCapabilitiesProvider>
      );
      const tree = renderWithTheme(element());
      act(() =>
        findByTestID(tree.root, 'bar').props.onLayout({
          nativeEvent: {layout: {x: 0, y: 0, width: 412, height: 160}},
        }),
      );
      const style = () => {
        // A render reads the animated values as they are now (the native driver keeps them off the JS side otherwise).
        act(() => tree.update(themedElement(element())));
        const root = flattenedStyle(findByTestID(tree.root, 'bar'));
        return {
          opacity: root.opacity,
          shift: Object.assign(
            {},
            ...((root.transform ?? []) as Array<Record<string, number>>),
          ).translateY as number,
        };
      };
      act(() => source.scrollY.setValue(80));
      expect(style()).toEqual({opacity: 1, shift: 80});
      act(() => source.scrollY.setValue(400));
      expect(style()).toEqual({opacity: 1, shift: 160});
      expect(findByTestID(tree.root, 'mini')).toBeDefined();
    } finally {
      Object.defineProperty(Platform, 'OS', {
        value: original,
        configurable: true,
      });
    }
  });

  it('Android: scrolled wholly away or hidden, the bar and its bottom accessory are inert (no keyboard focus, touch or accessibility); back, they are not', () => {
    const original = Platform.OS;
    Object.defineProperty(Platform, 'OS', {
      value: 'android',
      configurable: true,
    });
    try {
      const source = createChromeScroll();
      const element = (isVisible = true) => (
        <AstryxCapabilitiesProvider
          isPlatformEnabled={false}
          isHapticsEnabled={false}>
          <InsetsProvider insets={{top: 59, right: 0, bottom: 34, left: 0}}>
            <TabBar
              id="bar"
              label="Tabs"
              value="library"
              onChange={() => undefined}
              scrollSource={source}
              minimize="onScrollDown"
              isVisible={isVisible}
              bottomAccessory={<View testID="mini" style={{height: 56}} />}>
              {tabChildren(ITEMS)}
            </TabBar>
          </InsetsProvider>
        </AstryxCapabilitiesProvider>
      );
      const tree = renderWithTheme(element());
      act(() =>
        findByTestID(tree.root, 'bar').props.onLayout({
          nativeEvent: {layout: {x: 0, y: 0, width: 412, height: 160}},
        }),
      );
      // The inert containers around the tabs and around the bottom accessory: both in one state.
      const inert = () => {
        const [tabsState, miniState] = ['bar-tabs', 'mini'].map(testID =>
          inertHolderOf(tree.root, testID),
        );
        expect(miniState).toEqual(tabsState);
        return tabsState!;
      };
      expect(inert()).toEqual({inert: false, pointerEvents: 'box-none'});
      // Partly away (80 of 160): still reachable.
      act(() => source.scrollY.setValue(80));
      expect(inert().inert).toBe(false);
      act(() => source.scrollY.setValue(400));
      expect(inert()).toEqual({inert: true, pointerEvents: 'none'});
      // Back up by part of its height: partly on screen again, so reachable.
      act(() => source.scrollY.setValue(300));
      expect(inert().inert).toBe(false);
      act(() => source.scrollY.setValue(0));
      expect(inert().inert).toBe(false);
      act(() => tree.update(themedElement(element(false))));
      expect(inert().inert).toBe(true);
    } finally {
      Object.defineProperty(Platform, 'OS', {
        value: original,
        configurable: true,
      });
    }
  });

  it('Android: a screen reader turning on while the bar is wholly scrolled away brings it back on screen, reachable (it no longer hides)', () => {
    const original = Platform.OS;
    Object.defineProperty(Platform, 'OS', {
      value: 'android',
      configurable: true,
    });
    try {
      const source = createChromeScroll();
      const element = () => (
        <AstryxCapabilitiesProvider
          isPlatformEnabled={false}
          isHapticsEnabled={false}>
          <InsetsProvider insets={{top: 59, right: 0, bottom: 34, left: 0}}>
            <TabBar
              id="bar"
              label="Tabs"
              value="library"
              onChange={() => undefined}
              scrollSource={source}
              minimize="onScrollDown">
              {tabChildren(ITEMS)}
            </TabBar>
          </InsetsProvider>
        </AstryxCapabilitiesProvider>
      );
      const tree = renderWithTheme(element());
      act(() =>
        findByTestID(tree.root, 'bar').props.onLayout({
          nativeEvent: {layout: {x: 0, y: 0, width: 412, height: 160}},
        }),
      );
      // Where the bar is and whether its tabs are reachable. A render reads the animated values as they are now.
      const state = () => {
        act(() => tree.update(themedElement(element())));
        const root = flattenedStyle(findByTestID(tree.root, 'bar'));
        return {
          shift: Object.assign(
            {},
            ...((root.transform ?? []) as Array<Record<string, number>>),
          ).translateY as number,
          tabs: inertHolderOf(tree.root, 'bar-tabs'),
        };
      };
      act(() => source.scrollY.setValue(400));
      expect(state()).toEqual({
        shift: 160,
        tabs: {inert: true, pointerEvents: 'none'},
      });
      act(() => fakeAccessibilityInfo.set('screenReader', true));
      expect(state()).toEqual({
        shift: 0,
        tabs: {inert: false, pointerEvents: 'box-none'},
      });
      // It stays on screen while the screen reader runs, however far the content scrolls.
      act(() => source.scrollY.setValue(900));
      expect(state()).toEqual({
        shift: 0,
        tabs: {inert: false, pointerEvents: 'box-none'},
      });
    } finally {
      act(() => fakeAccessibilityInfo.set('screenReader', false));
      Object.defineProperty(Platform, 'OS', {
        value: original,
        configurable: true,
      });
    }
  });

  it('Android: with the bar wholly scrolled away the floating action button, whose lane stays on screen, keeps its touch and keyboard focus while the tabs are inert', () => {
    const original = Platform.OS;
    Object.defineProperty(Platform, 'OS', {
      value: 'android',
      configurable: true,
    });
    try {
      const onClick = jest.fn();
      const {tree, source} = renderBar({
        minimize: 'onScrollDown',
        accessory: {label: 'Create', icon: 'plus', onClick},
      });
      const lane = flattenedStyle(findByTestID(tree.root, 'bar'))
        .paddingTop as number;
      act(() =>
        findByTestID(tree.root, 'bar').props.onLayout({
          nativeEvent: {layout: {x: 0, y: 0, width: 402, height: 114 + lane}},
        }),
      );
      act(() => source.scrollY.setValue(600));
      expect(inertHolderOf(tree.root, 'bar-tabs')).toEqual({
        inert: true,
        pointerEvents: 'none',
      });
      // Its own container is not inert: it keeps its touch and focus.
      expect(inertHolderOf(tree.root, 'bar-accessory')).toEqual({
        inert: false,
        pointerEvents: 'box-none',
      });
      press(findByTestID(tree.root, 'bar-accessory'));
      expect(onClick).toHaveBeenCalledTimes(1);
    } finally {
      Object.defineProperty(Platform, 'OS', {
        value: original,
        configurable: true,
      });
    }
  });

  it('Android: the floating action button is inert while the bar is hidden, and while it is faded away under Reduce Motion (no slide keeps its lane in sight)', () => {
    const original = Platform.OS;
    Object.defineProperty(Platform, 'OS', {
      value: 'android',
      configurable: true,
    });
    try {
      const accessory = {
        label: 'Create',
        icon: 'plus' as const,
        onClick: jest.fn(),
      };
      const hidden = renderBar({accessory, isVisible: false});
      expect(inertHolderOf(hidden.tree.root, 'bar-accessory')).toEqual({
        inert: true,
        pointerEvents: 'none',
      });
      act(() => fakeAccessibilityInfo.set('reduceMotion', true));
      const {tree, source} = renderBar({
        accessory,
        minimize: 'onScrollDown',
      });
      act(() =>
        findByTestID(tree.root, 'bar').props.onLayout({
          nativeEvent: {layout: {x: 0, y: 0, width: 402, height: 200}},
        }),
      );
      expect(inertHolderOf(tree.root, 'bar-accessory')?.inert).toBe(false);
      act(() => source.scrollY.setValue(800));
      expect(inertHolderOf(tree.root, 'bar-accessory')?.inert).toBe(true);
      expect(inertHolderOf(tree.root, 'bar-tabs')?.inert).toBe(true);
      act(() => source.scrollY.setValue(0));
      expect(inertHolderOf(tree.root, 'bar-accessory')?.inert).toBe(false);
    } finally {
      act(() => fakeAccessibilityInfo.set('reduceMotion', false));
      Object.defineProperty(Platform, 'OS', {
        value: original,
        configurable: true,
      });
    }
  });

  it('Android: minimize hides the bar on scroll (all tabs stay in the tree), never shrinks it', () => {
    const original = Platform.OS;
    Object.defineProperty(Platform, 'OS', {
      value: 'android',
      configurable: true,
    });
    try {
      const {tree, source} = renderBar({minimize: 'onScrollDown'});
      act(() => source.scrollY.setValue(300));
      expect(tabs(tree.root)).toEqual(['Listen', 'Library', 'Search']);
      // The bar moves on the native driver (the offset's diffClamp): a transform, never a smaller layout.
      expect(
        flattenedStyle(findByTestID(tree.root, 'bar')).transform,
      ).toBeDefined();
      expect(queryByTestID(tree.root, 'bar-bottom-accessory')).toBeNull();
    } finally {
      Object.defineProperty(Platform, 'OS', {
        value: original,
        configurable: true,
      });
    }
  });
});

describe('TabBar.ForNavigation (a tab navigator’s tabBar render prop; no navigation import)', () => {
  const STATE: TabBarNavigatorProps['state'] = {
    key: 'tabs-1',
    index: 0,
    routes: [
      {
        key: 'home-1',
        name: 'Home',
        state: {
          index: 1,
          routes: [
            {key: 'list-1', name: 'List'},
            {key: 'detail-1', name: 'Detail'},
          ],
        },
      },
      {key: 'activity-1', name: 'Activity'},
    ],
  };
  const DESCRIPTORS: TabBarNavigatorProps['descriptors'] = {
    'home-1': {options: {title: 'Home'}},
    'activity-1': {options: {tabBarLabel: 'Activity', tabBarBadge: 3}},
  };
  const chrome = defineChrome({
    render: 'drawn',
    tabBar: {accessory: {icon: 'plus', label: 'Create'}},
  });

  it('items from the routes: the app’s glyphs by route name, the label from tabBarLabel / title / name, a numeric badge a count, words a dot', () => {
    expect(
      tabBarItemsFromRoutes(STATE, DESCRIPTORS, {
        Home: {icon: 'home'},
        Activity: {icon: 'bell'},
      }),
    ).toEqual([
      {key: 'home-1', label: 'Home', icon: 'home'},
      {key: 'activity-1', label: 'Activity', icon: 'bell', badge: 3},
    ]);
    expect(
      tabBarItemsFromRoutes(
        STATE,
        {...DESCRIPTORS, 'activity-1': {options: {tabBarBadge: 'New'}}},
        {},
      )[1],
    ).toMatchObject({badge: 'dot', badgeLabel: 'New', icon: 'menu'});
  });

  it('follows the focused leaf screen (a nested stack’s top) for minimize', () => {
    expect(focusedLeafKey(STATE)).toBe('detail-1');
    expect(focusedLeafKey({...STATE, index: 1})).toBe('activity-1');
  });

  it('a press on another tab emits tabPress and navigates (unless prevented); on the focused tab it only emits; the accessory presses', () => {
    const emitted: string[] = [];
    const navigate = jest.fn();
    let prevent = false;
    const navigation = {
      emit: (event: {type: string; target: string}) => {
        emitted.push(event.target);
        return {defaultPrevented: prevent};
      },
      navigate,
    };
    const onAccessory = jest.fn();
    const tree = renderWithTheme(
      <TabBar.ForNavigation
        id="bar"
        label="Tabs"
        state={STATE}
        descriptors={DESCRIPTORS}
        navigation={navigation}
        chrome={chrome}
        tabs={{Home: {icon: 'home'}, Activity: {icon: 'bell'}}}
        onAccessory={onAccessory}
      />,
    );
    press(findByTestID(tree.root, 'bar-tab-activity-1'));
    press(findByTestID(tree.root, 'bar-tab-home-1'));
    expect(emitted).toEqual(['activity-1', 'home-1']);
    expect(navigate.mock.calls).toEqual([['Activity', undefined]]);
    prevent = true;
    press(findByTestID(tree.root, 'bar-tab-activity-1'));
    expect(navigate).toHaveBeenCalledTimes(1);
    press(findByTestID(tree.root, 'bar-accessory'));
    expect(onAccessory).toHaveBeenCalledTimes(1);
  });

  it('a held tab emits tabLongPress; an accessory the chrome names but nothing presses warns once (and is not drawn)', () => {
    const events: string[] = [];
    const warn = jest
      .spyOn(console, 'warn')
      .mockImplementation(() => undefined);
    const tree = renderWithTheme(
      <TabBar.ForNavigation
        id="bar"
        label="Tabs"
        state={STATE}
        descriptors={DESCRIPTORS}
        navigation={{
          emit: event => {
            events.push(`${event.type}:${event.target}`);
          },
          navigate: () => undefined,
        }}
        chrome={chrome}
        tabs={{}}
      />,
    );
    act(() =>
      tree.root
        .findAll(
          node =>
            node.props.testID === 'bar-tab-activity-1' &&
            typeof node.props.onLongPress === 'function',
        )[0]!
        .props.onLongPress(),
    );
    expect(events).toEqual(['tabLongPress:activity-1']);
    expect(
      warn.mock.calls.some(call =>
        String(call[0]).includes('no `onAccessory`'),
      ),
    ).toBe(true);
    expect(queryByTestID(tree.root, 'bar-accessory')).toBeNull();
    warn.mockRestore();
  });

  // TalkBack/uiautomator clip a node's bounds to every ancestor's frame: a floating action button laid out wholly outside
  // the bar (`bottom: '100%'`) drew whole but read as an inverted, untappable node (uiautomator [126,521][273,479], API 36).
  it('Android: the floating action button lies inside the bar’s own frame (a clear lane above the bar), at the same drawn spot; the bar still reports only its own height', () => {
    const original = Platform.OS;
    Object.defineProperty(Platform, 'OS', {
      value: 'android',
      configurable: true,
    });
    try {
      const onHeightChange = jest.fn();
      const {tree} = renderBar({
        accessory: {label: 'Create', icon: 'plus', onClick: jest.fn()},
        onHeightChange,
      });
      const root = flattenedStyle(findByTestID(tree.root, 'bar'));
      const fab = flattenedStyle(findByTestID(tree.root, 'bar-accessory'));
      expect(fab.position).toBe('absolute');
      // A numeric box measured from the bar's top edge, never a percentage that puts it past the frame.
      expect(fab.bottom).toBeUndefined();
      expect(typeof fab.top).toBe('number');
      expect(typeof fab.height).toBe('number');
      const top = fab.top as number;
      const height = fab.height as number;
      const lane = root.paddingTop as number;
      expect(height).toBeGreaterThan(0);
      expect(top).toBeGreaterThanOrEqual(0);
      // Inside the bar's frame, above the tabs with room between (the gap the button kept above the bar).
      expect(top + height).toBeLessThan(lane);
      // The lane grows the frame upward only: the tabs stay where they were (no visual change).
      expect(root.marginTop).toBe(-lane);
      act(() =>
        findByTestID(tree.root, 'bar').props.onLayout({
          nativeEvent: {layout: {x: 0, y: 0, width: 402, height: 114 + lane}},
        }),
      );
      expect(onHeightChange).toHaveBeenLastCalledWith(114);
      // No accessory, no lane.
      const plain = flattenedStyle(findByTestID(renderBar().tree.root, 'bar'));
      expect(plain.paddingTop ?? 0).toBe(0);
      expect(plain.marginTop ?? 0).toBe(0);
    } finally {
      Object.defineProperty(Platform, 'OS', {
        value: original,
        configurable: true,
      });
    }
  });

  it('Large Content Viewer (iOS): every tab and the accessory circle (fixed size at every text size); none on Android', () => {
    const {tree} = renderBar({
      accessory: {label: 'Create', icon: 'plus', onClick: jest.fn()},
    });
    for (const item of ITEMS) {
      expect(
        findByTestID(tree.root, `bar-tab-${item.key}`).props,
      ).toMatchObject({
        accessibilityShowsLargeContentViewer: true,
        accessibilityLargeContentTitle: item.label,
      });
    }
    expect(findByTestID(tree.root, 'bar-accessory').props).toMatchObject({
      accessibilityShowsLargeContentViewer: true,
      accessibilityLargeContentTitle: 'Create',
    });
    const original = Platform.OS;
    Object.defineProperty(Platform, 'OS', {
      value: 'android',
      configurable: true,
    });
    try {
      const android = renderBar();
      expect(
        findByTestID(android.tree.root, 'bar-tab-library').props
          .accessibilityShowsLargeContentViewer,
      ).toBeUndefined();
    } finally {
      Object.defineProperty(Platform, 'OS', {
        value: original,
        configurable: true,
      });
    }
  });
});
