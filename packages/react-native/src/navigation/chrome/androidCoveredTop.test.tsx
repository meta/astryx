// Copyright (c) Meta Platforms, Inc. and affiliates.
/**
 * Android's covered top: where a native bar covers a stack screen's content (a large title, a transparent bar), the
 * screen's content padding includes the bar (its height and the status bar under it), for ScreenScroll and for a list
 * of the app's own through useScreenContentStyle alike; below an opaque small bar (outside the screen) it adds nothing;
 * with no bar over the top (headerShown false, a stack-less tab) the status bar it reports is padded (Android has no
 * automatic adjustment) — only the part of it over the scroll view (UIKit's adjustment counts only the overlap): a scroll
 * view under the app's own header, which already cleared the status bar (the Notes feed in an Android full-screen route),
 * takes none of it.
 * The platform's JS stand-in hosts report the insets — not what a device draws.
 */
import React from 'react';
import {
  Animated,
  FlatList,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestInstance, ReactTestRenderer} from 'react-test-renderer';
import {mockNavigationHosts} from '../../../platform/src/testing';
import type {NavigationHostsMock} from '../../../platform/src/testing';
import {InsetsProvider} from '../../platform/insets';
import {themedElement} from '../../../test/render';
import {peekKeyedChromeScroll} from '../../platform/chromeScroll';
import {ScreenStickyHeader} from './stickyHeader';
import {findByTestID} from '../../../test/tree';
import {
  NavigationRoot,
  ScreenScroll,
  createNavigationRef,
  createStack,
  createTabs,
  useScreenContentStyle,
  useScreenScrollProps,
} from '../index';
import type {StackOptions} from '../index';

let hosts: NavigationHostsMock;

beforeEach(() => {
  jest.clearAllTimers();
  hosts = mockNavigationHosts();
});
afterEach(() => hosts.restore());

function withOS<T>(os: 'ios' | 'android', run: () => T): T {
  const original = Platform.OS;
  Object.defineProperty(Platform, 'OS', {value: os, configurable: true});
  const select = jest
    .spyOn(Platform, 'select')
    .mockImplementation(((spec: Record<string, unknown>) =>
      os in spec ? spec[os] : spec.default) as never);
  try {
    return run();
  } finally {
    select.mockRestore();
    Object.defineProperty(Platform, 'OS', {
      value: original,
      configurable: true,
    });
  }
}

function mount(element: React.ReactElement): ReactTestRenderer {
  let tree: ReactTestRenderer | undefined;
  act(() => {
    tree = renderer.create(element);
  });
  return tree!;
}

function ScrollPage() {
  return (
    <ScreenScroll testID="page-scroll">
      <Text>rows</Text>
    </ScreenScroll>
  );
}

const GUTTER = {paddingHorizontal: 8};

function ListPage() {
  const scroll = useScreenScrollProps();
  const contentStyle = useScreenContentStyle(GUTTER);
  return (
    <FlatList
      testID="page-list"
      {...scroll}
      contentContainerStyle={contentStyle}
      data={[1]}
      renderItem={() => <Text>row</Text>}
    />
  );
}

type List = {Page: undefined};

function app(options: StackOptions, component: () => React.JSX.Element) {
  const S = createStack<List>();
  return themedElement(
    <NavigationRoot>
      <S.Navigator render="system">
        <S.Screen name="Page" component={component} options={options} />
      </S.Navigator>
    </NavigationRoot>,
  );
}

function routeKeyOf(tree: ReactTestRenderer): string {
  const node = tree.root.findAll(
    n =>
      typeof n.props.testID === 'string' &&
      n.props.testID.startsWith('astryx-stack-screen:'),
  )[0]!;
  return node.props.testID.split(':')[1];
}

function paddingTopOf(tree: ReactTestRenderer, testID: string): unknown {
  return (
    StyleSheet.flatten(
      findByTestID(tree.root, testID).props.contentContainerStyle,
    ) ?? {}
  ).paddingTop;
}

// The host's top inset under a large title: the expanded bar with the status bar under it (dp).
const BAR_WITH_STATUS = 160;
// The status bar's height (dp), edge to edge: a screen with no bar over it gets it as its top inset.
const STATUS_BAR = 24;

describe('Android covered top', () => {
  it('a transparent bar pads the same', () => {
    withOS('android', () => {
      const tree = mount(app({headerTransparent: true}, ScrollPage));
      act(() =>
        hosts.screenInsets(routeKeyOf(tree), {
          top: 88,
          right: 0,
          bottom: 0,
          left: 0,
        }),
      );
      expect(paddingTopOf(tree, 'page-scroll')).toBe(88);
    });
  });

  it('below an opaque small bar the content starts at the bar: no top padding', () => {
    withOS('android', () => {
      const tree = mount(app({}, ScrollPage));
      act(() =>
        hosts.screenInsets(routeKeyOf(tree), {
          top: 0,
          right: 0,
          bottom: 0,
          left: 0,
        }),
      );
      expect(paddingTopOf(tree, 'page-scroll')).toBeUndefined();
    });
  });

  it('no bar (headerShown false): the status bar the host reports as the top is padded (no automatic adjustment)', () => {
    withOS('android', () => {
      const tree = mount(app({headerShown: false}, ScrollPage));
      act(() =>
        hosts.screenInsets(routeKeyOf(tree), {
          top: STATUS_BAR,
          right: 0,
          bottom: 0,
          left: 0,
        }),
      );
      expect(paddingTopOf(tree, 'page-scroll')).toBe(STATUS_BAR);
    });
  });

  it('no bar: a useScreenContentStyle FlatList pads the same, keeping its own gutter', () => {
    withOS('android', () => {
      const tree = mount(app({headerShown: false}, ListPage));
      act(() =>
        hosts.screenInsets(routeKeyOf(tree), {
          top: STATUS_BAR,
          right: 0,
          bottom: 0,
          left: 0,
        }),
      );
      const style = StyleSheet.flatten(
        findByTestID(tree.root, 'page-list').props.contentContainerStyle,
      );
      expect(style.paddingTop).toBe(STATUS_BAR);
      expect(
        style.paddingHorizontal ?? style.paddingStart ?? style.paddingLeft,
      ).toBe(8);
    });
  });

  it('a stack-less system tab: its host-reported top is padded', () => {
    withOS('android', () => {
      const T = createTabs<{Home: undefined; Settings: undefined}>();
      const tree = mount(
        themedElement(
          <NavigationRoot>
            <T.Navigator render="system">
              <T.Screen
                name="Home"
                component={ScrollPage}
                options={{title: 'Home'}}
              />
              <T.Screen
                name="Settings"
                component={ScrollPage}
                options={{title: 'Settings'}}
              />
            </T.Navigator>
          </NavigationRoot>,
        ),
      );
      const home = hosts.tabs()!.selectedRouteKey as string;
      act(() =>
        hosts.tabScreenInsets(home, {
          top: STATUS_BAR,
          right: 0,
          bottom: 80,
          left: 0,
        }),
      );
      expect(paddingTopOf(tree, 'page-scroll')).toBe(STATUS_BAR);
    });
  });

  it('a stack-less tab with no host (the tabs template as written): the window top is padded', () => {
    withOS('android', () => {
      const T = createTabs<{Home: undefined; Settings: undefined}>();
      const tree = mount(
        themedElement(
          <InsetsProvider
            insets={{top: STATUS_BAR, right: 0, bottom: 0, left: 0}}>
            <NavigationRoot>
              <T.Navigator>
                <T.Screen
                  name="Home"
                  component={ScrollPage}
                  options={{title: 'Home'}}
                />
                <T.Screen
                  name="Settings"
                  component={ScrollPage}
                  options={{title: 'Settings'}}
                />
              </T.Navigator>
            </NavigationRoot>
          </InsetsProvider>,
        ),
      );
      expect(paddingTopOf(tree, 'page-scroll')).toBe(STATUS_BAR);
    });
  });

  it('iOS pads nothing for the status bar either (UIKit adjusts the scroll view)', () => {
    withOS('ios', () => {
      const tree = mount(app({headerShown: false}, ScrollPage));
      act(() =>
        hosts.screenInsets(routeKeyOf(tree), {
          top: STATUS_BAR,
          right: 0,
          bottom: 0,
          left: 0,
        }),
      );
      expect(paddingTopOf(tree, 'page-scroll')).toBeUndefined();
    });
  });
});

// The window y a scroll view reports when measured (dp). Jest's own measureInWindow never answers.
function placeScroll(tree: ReactTestRenderer, y: number, index = 0): jest.Mock {
  const scroll = tree.root.findAllByType(ScrollView)[index]!;
  const measure = jest.fn(
    (callback: (x: number, y: number, width: number, height: number) => void) =>
      callback(0, y, 400, 600),
  );
  (scroll.instance as {measureInWindow: typeof measure}).measureInWindow =
    measure;
  const host = scroll.findAll(
    node =>
      typeof node.type === 'string' &&
      typeof node.props.onLayout === 'function',
  )[0]!;
  act(() =>
    host.props.onLayout({
      nativeEvent: {layout: {x: 0, y, width: 400, height: 600}},
    }),
  );
  return measure;
}

const HEADER = 100;

/** As on a device: the window's insets carry the status bar (edge to edge), and the host reports it as the screen's top. */
function appInWindow(
  options: StackOptions,
  component: () => React.JSX.Element,
) {
  return (
    <InsetsProvider insets={{top: STATUS_BAR, right: 0, bottom: 0, left: 0}}>
      {app(options, component)}
    </InsetsProvider>
  );
}

function MainPage() {
  return <Text>main</Text>;
}

/** An app-drawn header that clears the status bar itself (the safe area as padding), the screen scroll view under it. */
function HeaderOverScroll() {
  return (
    <View style={{flex: 1}}>
      <View testID="app-header" style={{height: HEADER}} />
      <ScreenScroll testID="page-scroll">
        <Text>rows</Text>
      </ScreenScroll>
    </View>
  );
}

function HeaderOverList() {
  const scroll = useScreenScrollProps();
  const contentStyle = useScreenContentStyle(GUTTER);
  return (
    <View style={{flex: 1}}>
      <View style={{height: HEADER}} />
      <FlatList
        testID="page-list"
        {...scroll}
        contentContainerStyle={contentStyle}
        data={[1]}
        renderItem={() => <Text>row</Text>}
      />
    </View>
  );
}

describe('Android uncovered top: only the part over the scroll view', () => {
  it('a scroll view at the screen top keeps the whole status bar', () => {
    withOS('android', () => {
      const tree = mount(appInWindow({headerShown: false}, ScrollPage));
      act(() =>
        hosts.screenInsets(routeKeyOf(tree), {
          top: STATUS_BAR,
          right: 0,
          bottom: 0,
          left: 0,
        }),
      );
      placeScroll(tree, 0);
      expect(paddingTopOf(tree, 'page-scroll')).toBe(STATUS_BAR);
    });
  });

  it('under an app header that cleared the status bar: no top padding (never the status bar twice)', () => {
    withOS('android', () => {
      const tree = mount(appInWindow({headerShown: false}, HeaderOverScroll));
      act(() =>
        hosts.screenInsets(routeKeyOf(tree), {
          top: STATUS_BAR,
          right: 0,
          bottom: 0,
          left: 0,
        }),
      );
      const measure = placeScroll(tree, HEADER);
      expect(measure).toHaveBeenCalled();
      expect(paddingTopOf(tree, 'page-scroll')).toBeUndefined();
    });
  });

  it('a scroll view starting inside the status bar takes only the part it lies under', () => {
    withOS('android', () => {
      const tree = mount(appInWindow({headerShown: false}, ScrollPage));
      act(() =>
        hosts.screenInsets(routeKeyOf(tree), {
          top: STATUS_BAR,
          right: 0,
          bottom: 0,
          left: 0,
        }),
      );
      placeScroll(tree, 10);
      expect(paddingTopOf(tree, 'page-scroll')).toBe(STATUS_BAR - 10);
    });
  });

  it('a useScreenContentStyle FlatList under an app header: no top padding, its gutter kept', () => {
    withOS('android', () => {
      const tree = mount(appInWindow({headerShown: false}, HeaderOverList));
      act(() =>
        hosts.screenInsets(routeKeyOf(tree), {
          top: STATUS_BAR,
          right: 0,
          bottom: 0,
          left: 0,
        }),
      );
      placeScroll(tree, HEADER);
      const style = StyleSheet.flatten(
        findByTestID(tree.root, 'page-list').props.contentContainerStyle,
      );
      expect(style.paddingTop).toBeUndefined();
      expect(
        style.paddingHorizontal ?? style.paddingStart ?? style.paddingLeft,
      ).toBe(8);
    });
  });

  // The Showcase Notes feed: an Android full-screen route (the library's ModalWindow: edge to edge, the window's insets),
  // tabs and a stack inside, the home screen's own header padded by the safe area, the feed under it.
  it('Android fullScreenModal without a host: the route starts at the window top, and a feed under the app header gets no second status bar', () => {
    withOS('android', () => {
      const S = createStack<{Main: undefined; App: undefined}>();
      const Inner = createStack<{Home: undefined}>();
      function AppRoute() {
        return (
          <Inner.Navigator>
            <Inner.Screen
              name="Home"
              component={HeaderOverScroll}
              options={{headerShown: false}}
            />
          </Inner.Navigator>
        );
      }
      const ref = createNavigationRef<{Main: undefined; App: undefined}>();
      const tree = mount(
        themedElement(
          <InsetsProvider
            insets={{top: STATUS_BAR, right: 0, bottom: 0, left: 0}}>
            <NavigationRoot ref={ref}>
              <S.Navigator>
                <S.Screen name="Main" component={MainPage} />
                <S.Screen
                  name="App"
                  component={AppRoute}
                  options={{
                    presentation: 'fullScreenModal',
                    headerShown: false,
                  }}
                />
              </S.Navigator>
            </NavigationRoot>
          </InsetsProvider>,
        ),
      );
      act(() => ref.navigate('App'));
      // Before it is measured: the screen's base top (the window's status bar: a full-screen route covers the window).
      expect(paddingTopOf(tree, 'page-scroll')).toBe(STATUS_BAR);
      placeScroll(tree, HEADER);
      expect(paddingTopOf(tree, 'page-scroll')).toBeUndefined();
      act(() => tree.unmount());
    });
  });
});

describe('Android: a sticky header pins where the content starts', () => {
  // React Native's ScrollView wraps each sticky child in StickyHeaderComponent; the test renderer's ScrollView does not.
  function StickyScrollView({
    children,
    stickyHeaderIndices = [],
    StickyHeaderComponent,
    ...rest
  }: {
    children?: React.ReactNode;
    stickyHeaderIndices?: number[];
    StickyHeaderComponent?: typeof ScreenStickyHeader;
  }) {
    const own = React.useRef(new Animated.Value(0)).current;
    return (
      <View {...rest}>
        {React.Children.toArray(children).map((child, index) =>
          StickyHeaderComponent && stickyHeaderIndices.includes(index) ? (
            <StickyHeaderComponent
              key={`sticky-${index}`}
              scrollAnimatedValue={own}
              nextHeaderLayoutY={undefined}
              onLayout={() => undefined}
              inverted={false}
              scrollViewHeight={undefined}>
              {child as React.ReactElement}
            </StickyHeaderComponent>
          ) : (
            child
          ),
        )}
      </View>
    );
  }
  function StickyListPage() {
    const scroll = useScreenScrollProps();
    return (
      <FlatList
        testID="sticky-list"
        {...scroll}
        data={[1, 2, 3]}
        keyExtractor={item => String(item)}
        renderItem={() => <Text>row</Text>}
        ListHeaderComponent={<Text>switch</Text>}
        stickyHeaderIndices={[0]}
        renderScrollComponent={(props: object) => (
          <StickyScrollView {...props} />
        )}
      />
    );
  }
  function translateOf(node: ReactTestInstance): number {
    const style = StyleSheet.flatten(node.props.style) as {
      transform?: Array<{translateY: unknown}>;
    };
    const value = style.transform?.[0]?.translateY;
    return typeof value === 'number'
      ? value
      : (value as {__getValue(): number}).__getValue();
  }

  it.each([
    [
      'no bar over the top (the status bar, edge to edge)',
      {headerShown: false},
      STATUS_BAR,
    ],
    ['a transparent bar', {headerTransparent: true}, 88],
  ] as const)(
    '%s: the pinned header sits at the content top padding, not under the bars',
    (_name, options, top) => {
      withOS('android', () => {
        const tree = mount(app(options as StackOptions, StickyListPage));
        const key = routeKeyOf(tree);
        act(() => hosts.screenInsets(key, {top, right: 0, bottom: 0, left: 0}));
        expect(paddingTopOf(tree, 'sticky-list')).toBe(top);
        const header = tree.root
          .findByType(ScreenStickyHeader)
          .find(
            n =>
              typeof n.type === 'string' &&
              typeof n.props.onLayout === 'function',
          );
        // The header is the list's first child: it starts at the content's top padding.
        act(() =>
          header.props.onLayout({
            nativeEvent: {layout: {x: 0, y: top, width: 390, height: 60}},
          }),
        );
        act(() => peekKeyedChromeScroll(key).scrollY.setValue(500));
        // Pinned: it travels with the offset, so it stays where the content starts (top), below the bars.
        expect(translateOf(header)).toBe(500);
        act(() => tree.unmount());
      });
    },
  );
});
