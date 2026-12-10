// Copyright (c) Meta Platforms, Inc. and affiliates.
/** Navigators over the native hosts, with the platform's JS stand-in hosts (`mockNavigationHosts`). */
import React from 'react';
import {
  Dimensions,
  I18nManager,
  Platform,
  processColor,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestRenderer} from 'react-test-renderer';
import {
  mockNavigationHosts,
  mockPresentationHost,
} from '../../platform/src/testing';
import {setViewRegisteredForTesting} from '../../platform/src/platform';
import type {NavigationHostsMock} from '../../platform/src/testing';
import {
  NavigationRoot,
  ScreenScroll,
  ScreenView,
  createNavigationRef,
  createStack,
  createTabs,
  chatScreenOptions,
  sheetOptions,
  stackOptions,
  tabIcon,
  tabOptions,
  useHeaderHeight,
  useFocusEffect,
  useIsFocused,
  usePreventRemove,
  useContentWidth,
  useVerticalBarEdge,
  useReportChromeInset,
  useRoute,
  useScreenInsets,
  useDockedBar,
  useTabBarHeight,
} from './index';
import type {
  NavigatorScreenParams,
  ParamListBase,
  ScreenProps,
  StackNavigationProp,
  StackOptions,
  TabBarProps,
} from './index';
import {
  extendsUnderBar,
  findItem,
  findMenu,
  toNativeScreenProps,
} from './stack/hostProps';
import type {BarItem} from './stack/options';
import {resolveIcon} from './chrome/symbols';
import {ScreenInsetsProvider} from './core/insets';
import {
  InsetsProvider,
  useInsets,
  useReportChromeInset as useReportChromeInsetWithOptions,
} from '../platform/insets';
import {FootBarReportContext} from '../TabBar/internal/footBarReport';
import type {Insets4} from '../platform/insets';
import {useScreenContentStyle} from './chrome/screen';
import {resetHostUnavailableLogForTesting} from './core/hostsUnavailable';
import {
  SafeAreaInsetsContext,
  useSafeAreaInsets,
} from '../../platform/src/safeArea/index';
import type {NavigatorState} from './router/types';
import type {EventListener, StackEventMap} from './core/types';
import {hidesInactiveCards, mergeEntries} from './stack/StackHostView';
import {themedElement} from '../../test/render';
import {PresentationHostProvider} from '../platform/presentationHost';
import {NativePresentationProvider} from '../platform/hosts/NativePresentationProvider';
import {BottomSheet} from '../BottomSheet/BottomSheet';
import {useBackHandler} from '../platform/backRegistry';
import {WindowWithoutClaim} from '../internal/modalWindow';
import {useAstryx} from '../theme/useAstryx';
import {AstryxProvider} from '../theme/AstryxProvider';
import {gothicTheme, neutralTheme} from '../theme/generated/themes';

// Under Jest the navigators name the Jest stand-ins; the cases that read an app build's messages step outside it.
const JEST_WORKER = process.env.JEST_WORKER_ID;
function outsideJest(): void {
  delete process.env.JEST_WORKER_ID;
}
afterEach(() => {
  if (JEST_WORKER !== undefined) process.env.JEST_WORKER_ID = JEST_WORKER;
});

type Tabs = {Home: undefined; Search: undefined; Me: undefined};
type Root = {
  Main: NavigatorScreenParams<Tabs> | undefined;
  Detail: {id: number};
  Edit: undefined;
  Sheet: undefined;
};
type AnyNav = StackNavigationProp<ParamListBase>;

let hosts: NavigationHostsMock;
let nav: Record<string, AnyNav> = {};
const seen: Record<string, unknown> = {};

beforeEach(() => {
  nav = {};
  hosts = mockNavigationHosts();
});
afterEach(() => hosts.restore());

function screen(name: string) {
  return function ScreenComponent({navigation, route}: ScreenProps) {
    nav[name] = navigation as AnyNav;
    const insets = useScreenInsets();
    seen[`${name}.insets`] = insets;
    seen[`${name}.header`] = useHeaderHeight();
    seen[`${name}.tabBar`] = useTabBarHeight();
    return <Text>{`${name}:${JSON.stringify(route.params ?? null)}`}</Text>;
  };
}

/** The hook outside every screen (no provider): its default. */
function useVerticalBarEdgeOutside(): string {
  let seen = '';
  function Probe() {
    seen = useVerticalBarEdge();
    return null;
  }
  act(() => {
    renderer.create(<Probe />);
  });
  return seen;
}

function mount(element: React.ReactElement): ReactTestRenderer {
  let tree: ReactTestRenderer | undefined;
  act(() => {
    tree = renderer.create(<React.StrictMode>{element}</React.StrictMode>);
  });
  return tree!;
}

const Stack = createStack<Root>();
const Home = screen('Home');
const Detail = screen('Detail');
const Search = screen('Search');
const Me = screen('Me');

describe('capability rule', () => {
  it('on Android without the native hosts linked, createStack and system tabs name the capability line (both hosts are registered there)', () => {
    hosts.restore();
    outsideJest();
    const os = Platform.OS;
    Object.defineProperty(Platform, 'OS', {
      value: 'android',
      configurable: true,
    });
    const error = jest.spyOn(console, 'error').mockImplementation(() => {});
    try {
      expect(() =>
        act(() => {
          renderer.create(
            <NavigationRoot>
              <Stack.Navigator>
                <Stack.Screen name="Detail" component={Detail} />
              </Stack.Navigator>
            </NavigationRoot>,
          );
        }),
      ).toThrow(
        /createStack: the platform's `navigation` capability is not linked in this build/,
      );
      const T = createTabs<Tabs>();
      expect(() =>
        act(() => {
          renderer.create(
            <NavigationRoot>
              <T.Navigator render="system">
                <T.Screen name="Home" component={Home} />
              </T.Navigator>
            </NavigationRoot>,
          );
        }),
      ).toThrow(
        /createTabs \(render="system"\): the platform's `navigation` capability is not linked in this build/,
      );
    } finally {
      Object.defineProperty(Platform, 'OS', {value: os, configurable: true});
      error.mockRestore();
    }
  });

  it('in an Android Preview project without the native hosts, createStack and system tabs show an in-app message naming what is missing (and a development error), never a blank or a crash', () => {
    hosts.restore();
    resetHostUnavailableLogForTesting();
    const os = Platform.OS;
    Object.defineProperty(Platform, 'OS', {
      value: 'android',
      configurable: true,
    });
    const scope = globalThis as {__astryxPreviewProject?: unknown};
    scope.__astryxPreviewProject = true;
    const error = jest.spyOn(console, 'error').mockImplementation(() => {});
    try {
      let stack: ReactTestRenderer | undefined;
      act(() => {
        stack = renderer.create(
          <NavigationRoot>
            <Stack.Navigator>
              <Stack.Screen name="Detail" component={Detail} />
            </Stack.Navigator>
          </NavigationRoot>,
        );
      });
      const stackMessage = stack!.root.findAll(
        node =>
          node.props.testID === 'astryx-navigator-unavailable:stack' &&
          typeof node.type === 'string',
      );
      expect(stackMessage).toHaveLength(1);
      expect(JSON.stringify(stack!.toJSON())).toContain(
        "The Astryx router's stack isn't available in Android Preview yet.",
      );
      expect(stackMessage[0]!.props.accessibilityRole).toBe('alert');
      // The theme's page fill and primary text (no fixed light colours), in dark mode too.
      let dark: ReactTestRenderer | undefined;
      act(() => {
        dark = renderer.create(
          <AstryxProvider theme={neutralTheme} mode="dark">
            <NavigationRoot>
              <Stack.Navigator>
                <Stack.Screen name="Detail" component={Detail} />
              </Stack.Navigator>
            </NavigationRoot>
          </AstryxProvider>,
        );
      });
      const darkRoot = dark!.root.findAll(
        node =>
          node.props.testID === 'astryx-navigator-unavailable:stack' &&
          typeof node.type === 'string',
      )[0]!;
      const lightRoot = stackMessage[0]!;
      expect(
        StyleSheet.flatten(darkRoot.props.style).backgroundColor,
      ).not.toEqual(StyleSheet.flatten(lightRoot.props.style).backgroundColor);
      const T = createTabs<Tabs>();
      let tabs: ReactTestRenderer | undefined;
      act(() => {
        tabs = renderer.create(
          <NavigationRoot>
            <T.Navigator render="system">
              <T.Screen name="Home" component={Home} />
            </T.Navigator>
          </NavigationRoot>,
        );
      });
      expect(JSON.stringify(tabs!.toJSON())).toContain(
        "The Astryx router's tab bar isn't available in Android Preview yet.",
      );
      expect(error).toHaveBeenCalledWith(
        expect.stringContaining(
          "The Astryx router's stack isn't available in Android Preview yet.",
        ),
      );
      expect(error).toHaveBeenCalledWith(
        expect.stringContaining(
          "The Astryx router's tab bar isn't available in Android Preview yet.",
        ),
      );
      // Drawn tabs need no host: they still render their screens.
      let drawn: ReactTestRenderer | undefined;
      act(() => {
        drawn = renderer.create(
          <NavigationRoot>
            <T.Navigator render="drawn">
              <T.Screen name="Home" component={Home} />
            </T.Navigator>
          </NavigationRoot>,
        );
      });
      expect(JSON.stringify(drawn!.toJSON())).not.toContain(
        'available in Android Preview',
      );
    } finally {
      delete scope.__astryxPreviewProject;
      Object.defineProperty(Platform, 'OS', {value: os, configurable: true});
      error.mockRestore();
    }
  });

  it('under Jest, a navigator without the native hosts names the stand-ins (mockNavigationHosts from ./testing), not a rebuild', () => {
    hosts.restore();
    const error = jest.spyOn(console, 'error').mockImplementation(() => {});
    try {
      expect(() =>
        act(() => {
          renderer.create(
            <NavigationRoot>
              <Stack.Navigator>
                <Stack.Screen name="Detail" component={Detail} />
              </Stack.Navigator>
            </NavigationRoot>,
          );
        }),
      ).toThrow(
        /createStack: under Jest there is no native app: install the native hosts' stand-ins with mockNavigationHosts\(\) from '@astryxdesign\/react-native\/testing'/,
      );
      const T = createTabs<Tabs>();
      expect(() =>
        act(() => {
          renderer.create(
            <NavigationRoot>
              <T.Navigator render="system">
                <T.Screen name="Home" component={Home} />
              </T.Navigator>
            </NavigationRoot>,
          );
        }),
      ).toThrow(
        /createTabs \(render="system"\): under Jest .*mockNavigationHosts\(\)/,
      );
    } finally {
      error.mockRestore();
    }
  });

  it('createStack and system tabs throw at first render without the navigation capability, naming the config line; drawn tabs do not', () => {
    hosts.restore();
    outsideJest();
    const error = jest.spyOn(console, 'error').mockImplementation(() => {});
    expect(() =>
      act(() => {
        renderer.create(
          <NavigationRoot>
            <Stack.Navigator>
              <Stack.Screen name="Detail" component={Detail} />
            </Stack.Navigator>
          </NavigationRoot>,
        );
      }),
    ).toThrow(
      /createStack: the platform's `navigation` capability is not linked.*"capabilities": \["navigation"\]/s,
    );
    const T = createTabs<Tabs>();
    expect(() =>
      act(() => {
        renderer.create(
          <NavigationRoot>
            <T.Navigator render="system">
              <T.Screen name="Home" component={Home} />
            </T.Navigator>
          </NavigationRoot>,
        );
      }),
    ).toThrow(/createTabs \(render="system"\)/);
    let drawn: ReactTestRenderer | undefined;
    act(() => {
      drawn = renderer.create(
        <NavigationRoot>
          <T.Navigator render="drawn">
            <T.Screen name="Home" component={Home} />
          </T.Navigator>
        </NavigationRoot>,
      );
    });
    expect(JSON.stringify(drawn!.toJSON())).toContain('Home:null');
    error.mockRestore();
  });
});

describe('stack over the host', () => {
  function app(
    ref: ReturnType<typeof createNavigationRef<Root>>,
    extra?: Partial<Record<keyof Root, StackOptions>>,
  ) {
    return (
      <NavigationRoot ref={ref}>
        <Stack.Navigator render="system">
          <Stack.Screen
            name="Main"
            component={Home}
            options={extra?.Main ?? {title: 'Home'}}
          />
          <Stack.Screen
            name="Detail"
            component={Detail}
            options={extra?.Detail ?? {}}
          />
          <Stack.Screen name="Edit" component={EditScreen} />
          <Stack.Screen
            name="Sheet"
            component={screen('Sheet')}
            options={{presentation: 'formSheet', title: 'Sheet'}}
          />
        </Stack.Navigator>
      </NavigationRoot>
    );
  }
  let prevented = 0;
  function EditScreen({navigation}: ScreenProps) {
    nav.Edit = navigation as AnyNav;
    usePreventRemove(true, () => {
      prevented += 1;
    });
    return <Text>Edit</Text>;
  }

  it('publishes canPop / swipeEnabled / backEnabled and maps options to screen props', () => {
    const ref = createNavigationRef<Root>();
    mount(
      app(ref, {
        Detail: {
          title: 'Detail',
          gestureEnabled: false,
          headerLargeTitleEnabled: true,
          verticalBarBehavior: 'disabled',
          verticalBarCompression: 'prefersBarItems',
          headerRightItems: [
            {
              label: 'Save',
              icon: {sf: 'tray'},
              accessibilityLabel: 'Save',
              axis: 'verticalPreferred',
              visibilityPriority: 'high',
              onPress: () => {},
            },
          ],
        },
      }),
    );
    const root = ref.getRootState()!;
    expect(hosts.stack()).toMatchObject({
      navigatorKey: root.key,
      canPop: false,
      swipeEnabled: false,
      backEnabled: false,
    });
    act(() => nav.Home!.push('Detail', {id: 1}));
    expect(hosts.stack()).toMatchObject({
      canPop: true,
      swipeEnabled: false,
      backEnabled: true,
    });
    const detailKey = ref.getCurrentRoute()!.key;
    // The vertical-bar options (iOS 27.1) cross under their own names, on the screen and on each item.
    expect(hosts.stackScreen(detailKey)).toMatchObject({
      routeKey: detailKey,
      active: true,
      title: 'Detail',
      headerShown: true,
      gestureEnabled: false,
      headerLargeTitleEnabled: true,
      verticalBarBehavior: 'disabled',
      verticalBarCompression: 'prefersBarItems',
      headerRightItems: [
        {
          id: 'right0',
          kind: 'button',
          title: 'Save',
          axis: 'verticalPreferred',
          visibilityPriority: 'high',
        },
      ],
    });
    act(() => nav.Detail!.navigate('Edit'));
    // Edit prevents removal: nothing may pop it.
    expect(hosts.stack()).toMatchObject({
      canPop: false,
      swipeEnabled: false,
      backEnabled: false,
    });
  });

  it('removes exactly the keys of a native pop in one action; a JS-removed screen stays mounted until dismissed', () => {
    hosts.restore();
    hosts = mockNavigationHosts({autoDismiss: false});
    const ref = createNavigationRef<Root>();
    const changes: unknown[] = [];
    const tree = mount(
      <NavigationRoot ref={ref} onStateChange={state => changes.push(state)}>
        <Stack.Navigator>
          <Stack.Screen name="Main" component={Home} />
          <Stack.Screen name="Detail" component={Detail} />
        </Stack.Navigator>
      </NavigationRoot>,
    );
    act(() => nav.Home!.push('Detail', {id: 1}));
    act(() => nav.Detail!.push('Detail', {id: 2}));
    act(() => nav.Detail!.push('Detail', {id: 3}));
    const keys = ref.getRootState()!.routes.map(route => route.key);
    changes.length = 0;
    act(() => hosts.nativePop([keys[2]!, keys[3]!]));
    expect(ref.getRootState()!.routes.map(route => route.key)).toEqual(
      keys.slice(0, 2),
    );
    expect(changes).toHaveLength(1);
    // UIKit already removed them: not rendered as leaving.
    expect(hosts.stackScreen(keys[2]!)).toBeDefined();
    expect(
      tree.root.findAll(
        node => node.props.testID === `astryx-stack-screen:${keys[3]}`,
      ),
    ).toHaveLength(0);
    // A JS pop: the screen stays, inactive, until the host reports it gone.
    act(() => nav.Detail!.goBack());
    expect(ref.getRootState()!.routes).toHaveLength(1);
    expect(hosts.stackScreen(keys[1]!)).toMatchObject({active: false});
    expect(JSON.stringify(tree.toJSON())).toContain('Detail:{\\"id\\":1}');
    act(() =>
      hosts.stack()!.onScreenDismissed!({
        nativeEvent: {
          navigatorKey: ref.getRootState()!.key,
          routeKey: keys[1]!,
        },
      } as never),
    );
    expect(JSON.stringify(tree.toJSON())).not.toContain('Detail:{\\"id\\":1}');
  });

  it('host events: willShow/didShow → transition events, gestureCancel, onBackPrevented → usePreventRemove, bar item presses', () => {
    const ref = createNavigationRef<Root>();
    const onSave = jest.fn();
    const events: string[] = [];
    prevented = 0;
    const onSort = jest.fn();
    const onPlace = jest.fn();
    mount(
      app(ref, {
        Detail: {
          headerRightItems: [
            {id: 'save', label: 'Save', onPress: onSave},
            {
              type: 'menu',
              id: 'sort',
              label: 'Sort',
              menu: {items: [{id: 'name', title: 'Name'}], onSelect: onSort},
            },
          ],
          headerTitleMenu: {
            items: [{id: 'home', title: 'Home'}],
            onSelect: onPlace,
          },
        },
      }),
    );
    act(() => nav.Home!.push('Detail', {id: 1}));
    const detailKey = ref.getCurrentRoute()!.key;
    act(() => {
      nav.Detail!.addListener('transitionStart', event =>
        events.push(`start ${event.data.closing}`),
      );
      nav.Detail!.addListener('transitionEnd', event =>
        events.push(`end ${event.data.closing}`),
      );
      nav.Detail!.addListener('gestureCancel', () => events.push('cancel'));
    });
    act(() => hosts.willShow(detailKey));
    act(() => hosts.gestureCancel(detailKey));
    act(() => hosts.didShow(detailKey));
    expect(events).toEqual(['start false', 'cancel', 'end false']);
    act(() => hosts.barItemPress(detailKey, 'save'));
    expect(onSave).toHaveBeenCalledTimes(1);
    // menu rows (a bar item's menu by its id; the title menu by '').
    act(() => hosts.menuSelect(detailKey, 'sort', 'name'));
    act(() => hosts.menuSelect(detailKey, '', 'home'));
    expect(onSort).toHaveBeenCalledWith('name');
    expect(onPlace).toHaveBeenCalledWith('home');
    act(() => nav.Detail!.navigate('Edit'));
    const editKey = ref.getCurrentRoute()!.key;
    act(() => hosts.backPrevented(editKey, 'button'));
    expect(prevented).toBe(1);
    expect(ref.getCurrentRoute()!.name).toBe('Edit');
  });

  it('host popStart → popStart on the leaving route only, with its source and routeKey, before gestureCancel', () => {
    const ref = createNavigationRef<Root>();
    const events: string[] = [];
    mount(app(ref));
    act(() => nav.Home!.push('Detail', {id: 1}));
    const detailKey = ref.getCurrentRoute()!.key;
    const homeKey = ref.getRootState()!.routes[0]!.key;
    act(() => {
      nav.Home!.addListener('popStart', () => events.push('home popStart'));
      nav.Detail!.addListener('popStart', event => {
        const source: 'gesture' | 'key' | 'button' = event.data.source;
        events.push(
          `detail popStart ${source} ${event.data.routeKey === detailKey} ${event.target === detailKey}`,
        );
      });
      nav.Detail!.addListener('gestureCancel', () =>
        events.push('detail cancel'),
      );
      nav.Detail!.addListener('transitionStart', () =>
        events.push('detail start'),
      );
    });
    // A gesture that is cancelled: popStart, then the host's willShow of the screen below, then gestureCancel.
    act(() => hosts.popStart(detailKey, 'gesture'));
    act(() => hosts.willShow(homeKey));
    act(() => hosts.gestureCancel(detailKey));
    expect(events).toEqual([
      'detail popStart gesture true true',
      'detail cancel',
    ]);
    expect(ref.getCurrentRoute()!.key).toBe(detailKey);
    // A key press and the back button: popStart with that source, then the native pop removes the route.
    events.length = 0;
    act(() => hosts.popStart(detailKey, 'key'));
    act(() => hosts.popStart(detailKey, 'button'));
    expect(events).toEqual([
      'detail popStart key true true',
      'detail popStart button true true',
    ]);
    act(() => hosts.nativePop([detailKey]));
    expect(ref.getCurrentRoute()!.name).toBe('Main');
    expect(events).not.toContain('home popStart');
  });

  it('popStart is typed on stack screens: {source: gesture | key | button, routeKey}', () => {
    const data: StackEventMap['popStart'] = {
      source: 'button',
      routeKey: 'Detail-1',
    };
    // prettier-ignore
    // @ts-expect-error -- 'escape' is a back-prevented source, never a pop-start source.
    const wrong: StackEventMap['popStart'] = {source: 'escape', routeKey: 'Detail-1'};
    const listener: EventListener<StackEventMap, 'popStart'> = event => {
      // prettier-ignore
      // @ts-expect-error -- popStart's data is never undefined (unlike gestureCancel's).
      const none: undefined = event.data;
      void none;
    };
    expect([data.source, wrong.source, typeof listener]).toEqual([
      'button',
      'escape',
      'function',
    ]);
  });

  it("an opaque bar (shown, not transparent, opaque headerStyle, no large title): the insets guess starts at the bar's bottom (top 0), as the host lays it out", () => {
    const S = createStack<{
      Opaque: undefined;
      Glass: undefined;
      Large: undefined;
      Translucent: undefined;
    }>();
    const ref = createNavigationRef();
    const Opaque = screen('Opaque');
    const Glass = screen('Glass');
    const Large = screen('Large');
    const Translucent = screen('Translucent');
    mount(
      <NavigationRoot ref={ref}>
        <S.Navigator render="system">
          <S.Screen
            name="Opaque"
            component={Opaque}
            options={{headerStyle: {backgroundColor: '#ffffff'}}}
          />
          <S.Screen name="Glass" component={Glass} />
          <S.Screen
            name="Large"
            component={Large}
            options={{
              headerStyle: {backgroundColor: '#ffffff'},
              headerLargeTitleEnabled: true,
            }}
          />
          <S.Screen
            name="Translucent"
            component={Translucent}
            options={{headerStyle: {backgroundColor: 'rgba(255,255,255,0.5)'}}}
          />
        </S.Navigator>
      </NavigationRoot>,
    );
    expect((seen['Opaque.insets'] as {top: number}).top).toBe(0);
    act(() => ref.navigate('Glass'));
    expect((seen['Glass.insets'] as {top: number}).top).toBe(44);
    act(() => ref.navigate('Large'));
    expect((seen['Large.insets'] as {top: number}).top).toBe(44);
    act(() => ref.navigate('Translucent'));
    expect((seen['Translucent.insets'] as {top: number}).top).toBe(44);
  });

  it('extendsUnderBar mirrors the host rule', () => {
    expect(extendsUnderBar({headerStyle: {backgroundColor: '#123456'}})).toBe(
      false,
    );
    expect(extendsUnderBar({headerStyle: {backgroundColor: '#12345680'}})).toBe(
      true,
    );
    expect(
      extendsUnderBar({
        headerStyle: {backgroundColor: '#123456'},
        headerTransparent: true,
      }),
    ).toBe(true);
    expect(
      extendsUnderBar({
        headerStyle: {backgroundColor: '#123456'},
        headerShown: false,
      }),
    ).toBe(true);
    expect(
      extendsUnderBar({
        headerStyle: {backgroundColor: '#123456'},
        headerLargeTitleEnabled: true,
      }),
    ).toBe(true);
    expect(extendsUnderBar({})).toBe(true);
    expect(
      extendsUnderBar({headerStyle: {backgroundColor: 'transparent'}}),
    ).toBe(true);
  });

  it('screen insets: seeded with the bar, then host-reported; a drawn header reports its height', () => {
    const ref = createNavigationRef<Root>();
    mount(app(ref));
    const homeKey = ref.getCurrentRoute()!.key;
    expect(seen['Home.insets']).toEqual({
      top: 44,
      right: 0,
      bottom: 0,
      left: 0,
    });
    act(() =>
      hosts.screenInsets(homeKey, {top: 103, right: 0, bottom: 34, left: 0}),
    );
    expect(seen['Home.insets']).toEqual({
      top: 103,
      right: 0,
      bottom: 34,
      left: 0,
    });
    expect(seen['Home.header']).toBe(103);

    const Drawn = createStack<{Page: undefined}>();
    function Header() {
      return <View testID="drawn-header" style={{height: 60}} />;
    }
    const tree = mount(
      <NavigationRoot>
        <Drawn.Navigator
          render="drawn"
          screenOptions={{header: () => <Header />}}>
          <Drawn.Screen name="Page" component={screen('Page')} />
        </Drawn.Navigator>
      </NavigationRoot>,
    );
    const pageKey = tree.root
      .findAll(
        node =>
          typeof node.props.testID === 'string' &&
          node.props.testID.startsWith('astryx-stack-screen:'),
      )[0]!
      .props.testID.split(':')[1];
    expect(hosts.stackScreen(pageKey)).toMatchObject({headerShown: false});
    const wrapper = tree.root.findByProps({testID: 'drawn-header'}).parent!
      .parent!;
    act(() =>
      wrapper.props.onLayout({
        nativeEvent: {layout: {x: 0, y: 0, width: 390, height: 60}},
      }),
    );
    expect(seen['Page.insets']).toEqual({
      top: 60,
      right: 0,
      bottom: 0,
      left: 0,
    });
  });

  it("the default drawn header (a screen-placed library Header, large title): the screen's top inset is the header's bottom", () => {
    const S = createStack<{Feed: undefined}>();
    const tops: number[] = [];
    function Feed() {
      tops.push(useScreenInsets().top);
      return null;
    }
    const tree = mountLoose(
      themedElement(
        <InsetsProvider insets={{top: 47, right: 0, bottom: 34, left: 0}}>
          <NavigationRoot>
            <S.Navigator>
              <S.Screen
                name="Feed"
                component={Feed}
                options={{title: 'Feed', headerLargeTitleEnabled: true}}
              />
            </S.Navigator>
          </NavigationRoot>
        </InsetsProvider>,
      ),
    );
    act(() => undefined);
    // The header's root: padded by the window's top inset, as tall as its rows below it (it lays out absolutely).
    const headerRoot = tree.root.findAll(
      node =>
        typeof node.type === 'string' &&
        StyleSheet.flatten(node.props.style)?.paddingTop === 47 &&
        typeof StyleSheet.flatten(node.props.style)?.height === 'number',
    )[0]!;
    const headerBottom = StyleSheet.flatten(headerRoot.props.style)
      .height as number;
    expect(headerBottom).toBeGreaterThan(47 + 40);
    expect(tops.at(-1)).toBe(headerBottom);
    act(() => tree.unmount());
  });

  it('the default drawn header: a ScreenScroll starts below it (top padding = header height less the window top on iOS, the whole header on Android)', () => {
    const read = (os: 'ios' | 'android') => {
      const original = Platform.OS;
      Object.defineProperty(Platform, 'OS', {value: os, configurable: true});
      try {
        const S = createStack<{Feed: undefined}>();
        function Feed() {
          return <ScreenScroll testID={`drawn-scroll-${os}`} />;
        }
        const tree = mountLoose(
          themedElement(
            <InsetsProvider insets={{top: 47, right: 0, bottom: 34, left: 0}}>
              <NavigationRoot>
                <S.Navigator>
                  <S.Screen
                    name="Feed"
                    component={Feed}
                    options={{title: 'Feed', headerLargeTitleEnabled: true}}
                  />
                </S.Navigator>
              </NavigationRoot>
            </InsetsProvider>,
          ),
        );
        act(() => undefined);
        const headerRoot = tree.root.findAll(
          node =>
            typeof node.type === 'string' &&
            StyleSheet.flatten(node.props.style)?.paddingTop === 47 &&
            typeof StyleSheet.flatten(node.props.style)?.height === 'number',
        )[0]!;
        const expected =
          (StyleSheet.flatten(headerRoot.props.style).height as number) - 47;
        const scroll = tree.root.findAll(
          node =>
            node.props.testID === `drawn-scroll-${os}` &&
            typeof node.props.nativeID === 'string',
        )[0]!;
        // Top padding on both platforms (iOS: never a content inset, which UIKit's first-appearance seat mis-counts).
        const value = StyleSheet.flatten(
          scroll.props.contentContainerStyle,
        )?.paddingTop;
        if (os === 'ios')
          expect(scroll.props.contentInset?.top).toBeUndefined();
        act(() => tree.unmount());
        return {value, expected};
      } finally {
        Object.defineProperty(Platform, 'OS', {
          value: original,
          configurable: true,
        });
      }
    };
    const ios = read('ios');
    expect(ios.expected).toBeGreaterThan(40);
    expect(ios.value).toBe(ios.expected);
    // Android has no automatic adjustment: the content starts at the window's top (edge to edge), so it clears the
    // whole header — the rows plus the status bar the header pads (UIKit adds that part on iOS).
    const android = read('android');
    expect(android.value).toBe(android.expected + 47);
  });

  it('modal routes open in the sheet, not as stack screens', () => {
    const ref = createNavigationRef<Root>();
    // Not under StrictMode: the library's sheet still measures through findNodeHandle.
    let tree: ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(themedElement(app(ref)));
    });
    act(() => nav.Home!.navigate('Sheet'));
    const sheetKey = ref.getCurrentRoute()!.key;
    expect(hosts.stackScreen(sheetKey)).toBeUndefined();
    expect(JSON.stringify(tree!.toJSON())).toContain('Sheet:null');
    // Inside the presenting screen's subtree (the stack host holds only screens; nothing beside it).
    const presenter = tree!.root.findAll(
      node =>
        node.props.testID ===
        `astryx-stack-screen:${ref.getRootState()!.routes[0]!.key}`,
    )[0]!;
    expect(
      JSON.stringify(
        presenter.findAll(
          node =>
            typeof node.props.children === 'string' &&
            node.props.children === 'Sheet:null',
        ).length,
      ),
    ).not.toBe('0');
  });
});

const composePresses: string[] = [];

function playerAccessory({placement}: {placement: 'expanded' | 'inline'}) {
  return <Text>{`player ${placement}`}</Text>;
}

describe('options set from a screen reach the host without a navigation', () => {
  it("navigation.setOptions updates the screen's host props (title, headerShown, headerRightItems, search) with no state change", () => {
    const S = createStack<{Page: undefined; Other: undefined}>();
    const ref = createNavigationRef();
    let pageNav: AnyNav | undefined;
    function Page({navigation}: ScreenProps) {
      pageNav = navigation as AnyNav;
      return <Text>page</Text>;
    }
    mount(
      <NavigationRoot ref={ref}>
        <S.Navigator render="system">
          <S.Screen name="Page" component={Page} options={{title: 'Before'}} />
          <S.Screen name="Other" component={screen('Other')} />
        </S.Navigator>
      </NavigationRoot>,
    );
    const key = ref.getRootState()!.routes[0]!.key;
    const stateBefore = ref.getRootState();
    expect(hosts.stackScreen(key)).toMatchObject({
      title: 'Before',
      headerShown: true,
    });
    act(() =>
      pageNav!.setOptions({
        title: 'After',
        headerShown: false,
        headerRightItems: [{id: 'add', label: 'Add', onPress: () => {}}],
        headerSearchBarOptions: {placeholder: 'Find'},
      }),
    );
    expect(ref.getRootState()).toBe(stateBefore);
    expect(hosts.stackScreen(key)).toMatchObject({
      title: 'After',
      headerShown: false,
      headerRightItems: [{id: 'add', kind: 'button', title: 'Add'}],
    });
    // The search field is the router's (HeaderSearchField), never a host prop.
    expect(hosts.stackScreen(key)).not.toHaveProperty('headerSearchBarOptions');
    // And again: a second update lands too.
    act(() => pageNav!.setOptions({title: 'Again'}));
    expect(hosts.stackScreen(key)).toMatchObject({title: 'Again'});
  });

  it('setOptions of headerShown + statusBarHidden + autoHideHomeIndicator reaches the stack screen as one update: never a partial set (native-crash-setoptions-header-statusbar)', () => {
    const S = createStack<{Viewer: undefined}>();
    const ref = createNavigationRef();
    let viewerNav: AnyNav | undefined;
    function Viewer({navigation}: ScreenProps) {
      viewerNav = navigation as AnyNav;
      return <Text>viewer</Text>;
    }
    mount(
      <NavigationRoot ref={ref}>
        <S.Navigator render="system">
          <S.Screen
            name="Viewer"
            component={Viewer}
            options={{
              headerShown: false,
              statusBarHidden: true,
              autoHideHomeIndicator: true,
            }}
          />
        </S.Navigator>
      </NavigationRoot>,
    );
    const key = ref.getRootState()!.routes[0]!.key;
    expect(hosts.stackScreen(key)).toMatchObject({
      headerShown: false,
      statusBarHidden: true,
      autoHideHomeIndicator: true,
    });
    // Every props object the stack screen stand-in renders with, for this route, during the change.
    const updates: Array<{
      headerShown?: boolean;
      statusBarHidden?: boolean;
      autoHideHomeIndicator?: boolean;
    }> = [];
    const set = Map.prototype.set;
    const spy = jest.spyOn(Map.prototype, 'set').mockImplementation(function (
      this: Map<unknown, unknown>,
      k: unknown,
      v: unknown,
    ) {
      if (
        k === key &&
        typeof v === 'object' &&
        v !== null &&
        'headerShown' in v
      )
        updates.push(v as (typeof updates)[number]);
      return set.call(this, k, v);
    });
    try {
      act(() =>
        viewerNav!.setOptions({
          headerShown: true,
          statusBarHidden: false,
          autoHideHomeIndicator: false,
        }),
      );
    } finally {
      spy.mockRestore();
    }
    expect(hosts.stackScreen(key)).toMatchObject({
      headerShown: true,
      statusBarHidden: false,
      autoHideHomeIndicator: false,
    });
    expect(updates.length).toBeGreaterThan(0);
    // All three change together in each render the host sees: the old triple or the new one, nothing in between.
    for (const update of updates) {
      const triple = [
        update.headerShown,
        update.statusBarHidden,
        update.autoHideHomeIndicator,
      ];
      expect([
        JSON.stringify([false, true, true]),
        JSON.stringify([true, false, false]),
      ]).toContain(JSON.stringify(triple));
    }
  });

  it('a screen that leaves after setOptions keeps its latest options until the host dismisses it', () => {
    hosts.restore();
    hosts = mockNavigationHosts({autoDismiss: false});
    const S = createStack<{Home: undefined; Detail: undefined}>();
    const ref = createNavigationRef();
    let detailNav: AnyNav | undefined;
    function Detail({navigation}: ScreenProps) {
      detailNav = navigation as AnyNav;
      return <Text>detail</Text>;
    }
    mount(
      <NavigationRoot ref={ref}>
        <S.Navigator render="system">
          <S.Screen name="Home" component={screen('Home')} />
          <S.Screen
            name="Detail"
            component={Detail}
            options={{title: 'Loading'}}
          />
        </S.Navigator>
      </NavigationRoot>,
    );
    act(() => ref.navigate('Detail'));
    const key = ref.getRootState()!.routes[1]!.key;
    act(() => detailNav!.setOptions({title: 'Loaded'}));
    expect(hosts.stackScreen(key)).toMatchObject({
      title: 'Loaded',
      active: true,
    });
    act(() => ref.goBack());
    expect(hosts.stackScreen(key)).toMatchObject({
      title: 'Loaded',
      active: false,
    });
  });
});

describe('inactive cards under the native system bar (iOS)', () => {
  it('a screen two below the top stays rendered with its effects running in both render modes, yet unfocused and blurred', () => {
    const log: string[] = [];
    const focused: Record<string, boolean> = {};
    function make(name: string) {
      return function Probe({navigation}: ScreenProps) {
        nav[name] = navigation as AnyNav;
        focused[name] = useIsFocused();
        React.useEffect(() => {
          log.push(`mount ${name}`);
          const off = (navigation as AnyNav).addListener('blur', () =>
            log.push(`blur ${name}`),
          );
          return () => {
            off();
            log.push(`cleanup ${name}`);
          };
        }, [navigation]);
        return <Text>{`screen ${name}`}</Text>;
      };
    }
    const A = make('A');
    const B = make('B');
    const C = make('C');
    for (const render of ['system', 'drawn'] as const) {
      log.length = 0;
      const S = createStack<{A: undefined; B: undefined; C: undefined}>();
      const tree = mount(
        <NavigationRoot>
          <S.Navigator render={render}>
            <S.Screen name="A" component={A} />
            <S.Screen name="B" component={B} />
            <S.Screen name="C" component={C} />
          </S.Navigator>
        </NavigationRoot>,
      );
      log.length = 0; // StrictMode's double effect run on mount is behind us
      act(() => nav.A!.push('B'));
      act(() => nav.B!.push('C'));
      const shown = JSON.stringify(tree.toJSON());
      expect(focused).toMatchObject({A: false, B: false, C: true});
      expect(log).toContain('blur A');
      // No Activity hiding on iOS (system or drawn bar: both are the native stack host): A is in the tree and its
      // effects were never torn down.
      expect(shown).toContain('screen A');
      expect(log).not.toContain('cleanup A');
      act(() => tree.unmount());
    }
  });

  it('a covered (visible) screen whose guard turns off lets its removal go ahead', () => {
    const S = createStack<{
      A: undefined;
      B: undefined;
      C: undefined;
      D: undefined;
    }>();
    const ref = createNavigationRef();
    let setGuard: ((on: boolean) => void) | undefined;
    function Guarded({navigation}: ScreenProps) {
      nav.B = navigation as AnyNav;
      const [on, setOn] = React.useState(true);
      setGuard = setOn;
      usePreventRemove(on, () => {});
      return <Text>guarded</Text>;
    }
    mount(
      <NavigationRoot ref={ref}>
        <S.Navigator render="system">
          <S.Screen name="A" component={screen('A')} />
          <S.Screen name="B" component={Guarded} />
          <S.Screen name="C" component={screen('C')} />
          <S.Screen name="D" component={screen('D')} />
        </S.Navigator>
      </NavigationRoot>,
    );
    act(() => nav.A!.push('B'));
    act(() => nav.B!.push('C'));
    act(() => nav.C!.push('D'));
    act(() => setGuard!(false));
    act(() => ref.dispatch({type: 'POP_TO_TOP'}));
    expect(ref.getRootState()!.routes.map(route => route.name)).toEqual(['A']);
  });

  it('hides inactive cards everywhere but on iOS (the native stack host, both render modes)', () => {
    expect(hidesInactiveCards(true)).toBe(false);
    expect(hidesInactiveCards(false)).toBe(true);
  });
});

describe('tabs over the host', () => {
  const T = createTabs<Tabs>();
  const Inner = createStack<{Top: undefined; Deep: undefined}>();
  function HomeStack() {
    return (
      <Inner.Navigator>
        <Inner.Screen name="Top" component={Home} />
        <Inner.Screen name="Deep" component={screen('Deep')} />
      </Inner.Navigator>
    );
  }
  function Main() {
    return (
      <T.Navigator
        render="system"
        screenOptions={{tabBarMinimizeBehavior: 'onScrollDown'}}>
        <T.Screen
          name="Home"
          component={HomeStack}
          options={{
            tabBarIcon: tabIcon('home'),
            tabBarBadge: 3,
            tabBarAccessibilityLabel: 'Home tab',
          }}
        />
        <T.Screen
          name="Search"
          component={Search}
          options={{tabBarRole: 'search', bottomAccessory: playerAccessory}}
        />
        <T.Screen
          name="Me"
          component={Me}
          options={{
            tabBarSelectionEnabled: false,
            tabBarIcon: tabIcon('app:compose'),
            tabBarRepeatedPressBehavior: 'none',
            verticalBarBehavior: 'disabled',
          }}
          listeners={{tabPress: () => composePresses.push('Me')}}
        />
      </T.Navigator>
    );
  }
  function app(ref: ReturnType<typeof createNavigationRef<Root>>) {
    return (
      <NavigationRoot ref={ref}>
        <Stack.Navigator>
          <Stack.Screen name="Main" component={Main} />
        </Stack.Navigator>
      </NavigationRoot>
    );
  }

  it('maps tab options, follows native selection, pops the branch on re-selection, and reports long presses', () => {
    const ref = createNavigationRef<Root>();
    const tree = mount(app(ref));
    const tabsState = () =>
      ref.getRootState()!.routes[0]!.state as {
        key: string;
        routes: Array<{key: string; name: string}>;
        index: number;
      };
    const key = (name: string) =>
      tabsState().routes.find(route => route.name === name)!.key;
    expect(hosts.tabs()).toMatchObject({
      selectedRouteKey: key('Home'),
      tabBarMinimizeBehavior: 'onScrollDown',
    });
    expect(hosts.tabScreen(key('Home'))).toMatchObject({
      title: 'Home',
      tabBarIcon: {sf: 'house', glyph: 'home'},
      tabBarBadge: '3',
      tabBarAccessibilityLabel: 'Home tab',
    });
    expect(hosts.tabScreen(key('Search'))).toMatchObject({
      tabBarRole: 'search',
    });
    // A glyph with no platform symbol stays a glyph (the host draws it best-effort); the repeated-press rule is forwarded.
    expect(hosts.tabScreen(key('Me'))).toMatchObject({
      tabBarSelectionEnabled: false,
      tabBarIcon: {glyph: 'app:compose'},
      tabBarRepeatedPressBehavior: 'none',
      verticalBarBehavior: 'disabled',
    });
    // Lazy: Search's content is not rendered before its first visit.
    expect(JSON.stringify(tree.toJSON())).not.toContain('Search:');
    act(() => nav.Home!.push('Deep'));
    expect(ref.getCurrentRoute()!.name).toBe('Deep');
    const presses: string[] = [];
    act(() => {
      nav
        .Deep!.getParent()!
        .getParent()!
        .addListener('tabLongPress' as never, () => presses.push('long'));
    });
    act(() => hosts.selectTab(key('Search')));
    expect(ref.getCurrentRoute()!.name).toBe('Search');
    expect(JSON.stringify(tree.toJSON())).toContain('player expanded');
    act(() => hosts.selectTab(key('Home')));
    expect(ref.getCurrentRoute()!.name).toBe('Deep');
    // Re-selecting the selected tab under the system tab bar: the native host pops the stack to its root and reports
    // it as a native pop; JavaScript does not pop on its own.
    act(() => hosts.selectTab(key('Home')));
    expect(ref.getCurrentRoute()!.name).toBe('Deep');
    const homeStack = (
      tabsState().routes.find(route => route.name === 'Home') as unknown as {
        state: NavigatorState;
      }
    ).state;
    act(() => hosts.nativePop([homeStack.routes[1]!.key], homeStack.key));
    expect(ref.getCurrentRoute()!.name).toBe('Top');
    act(() => hosts.longPressTab(key('Home')));
    expect(presses).toEqual([]);
    // A tab screen with no stack of its own gets the tab bar's estimate, then its host's numbers.
    act(() => hosts.selectTab(key('Search')));
    expect(seen['Search.tabBar']).toBe(49);
    act(() =>
      hosts.tabScreenInsets(key('Search'), {
        top: 62,
        right: 0,
        bottom: 83,
        left: 0,
      }),
    );
    expect(seen['Search.insets']).toEqual({
      top: 62,
      right: 0,
      bottom: 83,
      left: 0,
    });
    // A tab that refuses selection only notifies: tabPress fires, the router stays on Search.
    composePresses.length = 0;
    act(() => hosts.selectTab(key('Me')));
    expect(ref.getCurrentRoute()!.name).toBe('Search');
    expect(composePresses).toEqual(['Me']);
  });

  it('a leaving modal stays in the screen that presented it (no re-parent on popTo)', () => {
    hosts.restore();
    hosts = mockNavigationHosts({autoDismiss: false});
    const M = createStack<{A: undefined; B: undefined; Sheet: undefined}>();
    const ref = createNavigationRef();
    let tree: ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(
        themedElement(
          <NavigationRoot ref={ref}>
            <M.Navigator render="system">
              <M.Screen name="A" component={screen('A')} />
              <M.Screen name="B" component={screen('B')} />
              <M.Screen
                name="Sheet"
                component={screen('Sheet')}
                options={{presentation: 'formSheet'}}
              />
            </M.Navigator>
          </NavigationRoot>,
        ),
      );
    });
    act(() => nav.A!.push('B'));
    const bKey = ref.getRootState()!.routes[1]!.key;
    act(() => nav.B!.navigate('Sheet'));
    act(() => nav.B!.popTo('A'));
    expect(ref.getRootState()!.routes.map(route => route.name)).toEqual(['A']);
    const b = tree!.root.findAll(
      node => node.props.testID === `astryx-stack-screen:${bKey}`,
    )[0]!;
    expect(
      b.findAll(node => node.props.children === 'Sheet:null').length,
    ).toBeGreaterThan(0);
  });

  it('re-select pop-to-root: published popToRootEnabled; refused while a screen above the root is guarded (reselect → onPrevented once); a first press never pops', () => {
    const G = createStack<{
      Top: undefined;
      Guarded: undefined;
      Leaf: undefined;
    }>();
    const TT = createTabs<{Home: undefined; Other: undefined}>();
    let asked = 0;
    function GuardedScreen({navigation}: ScreenProps) {
      nav.Guarded = navigation as AnyNav;
      usePreventRemove(true, () => {
        asked += 1;
      });
      return <Text>guarded</Text>;
    }
    function GuardedHome() {
      return (
        <G.Navigator>
          <G.Screen name="Top" component={screen('Top')} />
          <G.Screen name="Guarded" component={GuardedScreen} />
          <G.Screen name="Leaf" component={screen('Leaf')} />
        </G.Navigator>
      );
    }
    const ref = createNavigationRef();
    const render = () => (
      <NavigationRoot ref={ref}>
        <TT.Navigator render="system">
          <TT.Screen name="Home" component={GuardedHome} />
          <TT.Screen name="Other" component={screen('Other')} />
        </TT.Navigator>
      </NavigationRoot>
    );
    mount(render());
    const tabsNode = () => ref.getRootState()!;
    const homeStack = () => tabsNode().routes[0]!.state as NavigatorState;
    expect(hosts.stack(homeStack().key)).toMatchObject({
      popToRootEnabled: true,
    });
    act(() => nav.Top!.push('Guarded'));
    act(() => nav.Guarded!.push('Leaf'));
    // A first press on Home from Other only selects it: the stack stays where it was.
    act(() => hosts.selectTab(tabsNode().routes[1]!.key));
    act(() => hosts.selectTab(tabsNode().routes[0]!.key));
    expect(homeStack().routes.map(route => route.name)).toEqual([
      'Top',
      'Guarded',
      'Leaf',
    ]);
    // Guarded: no native pop-to-root; the host reports the refused re-select and the guard is asked once.
    expect(hosts.stack(homeStack().key)).toMatchObject({
      popToRootEnabled: false,
    });
    act(() =>
      hosts.backPrevented(
        homeStack().routes[2]!.key,
        'reselect',
        homeStack().key,
      ),
    );
    expect(asked).toBe(1);
    expect(homeStack().routes.map(route => route.name)).toEqual([
      'Top',
      'Guarded',
      'Leaf',
    ]);
  });

  it('drawn tabs report the bar height into each tab screen', () => {
    const D = createTabs<Tabs>();
    const tree = mount(
      <NavigationRoot>
        <D.Navigator render="drawn" tabBar={renderBar}>
          <D.Screen name="Home" component={Home} />
          <D.Screen name="Search" component={Search} />
        </D.Navigator>
      </NavigationRoot>,
    );
    const wrapper = tree.root.findByProps({testID: 'bar'}).parent!.parent!;
    act(() =>
      wrapper.props.onLayout({
        nativeEvent: {layout: {x: 0, y: 0, width: 390, height: 70}},
      }),
    );
    expect(seen['Home.tabBar']).toBe(70);
    expect(seen['Home.insets']).toEqual({
      top: 0,
      right: 0,
      bottom: 70,
      left: 0,
    });
  });

  // The default drawn bar floats (TabBar placement="screen", absolutely positioned), so its
  // wrapper measured 0 and nothing cleared it. It reports its own height (foot included) instead.
  it('a floating drawn tab bar reports its height: tab screens and a native stack nested in a tab clear it; hiding it gives the room back', () => {
    const D = createTabs<{Home: undefined; Search: undefined}>();
    const Nested = createStack<{Top: undefined; Deep: undefined}>();
    const FTop = screen('FTop');
    const FDeep = screen('FDeep');
    const FSearch = screen('FSearch');
    function HomeStack() {
      return (
        <Nested.Navigator render="system">
          <Nested.Screen name="Top" component={FTop} />
          <Nested.Screen name="Deep" component={FDeep} />
        </Nested.Navigator>
      );
    }
    const ref = createNavigationRef();
    mount(
      <InsetsProvider insets={{top: 47, right: 0, bottom: 34, left: 0}}>
        <NavigationRoot ref={ref}>
          <D.Navigator render="drawn" tabBar={renderFloatingBar}>
            <D.Screen name="Home" component={HomeStack} />
            <D.Screen name="Search" component={FSearch} />
          </D.Navigator>
        </NavigationRoot>
      </InsetsProvider>,
    );
    // The pill (70) plus its foot over the home indicator (34): the bar adds 70 beyond the window's 34.
    act(() => floatingReport!(104));
    expect(seen['FTop.tabBar']).toBe(70);
    expect((seen['FTop.insets'] as Insets4).bottom).toBe(104);
    // The nested native stack's host reports its own insets (the window's bottom only): the drawn bar is added to them.
    const topKey = ref.getCurrentRoute()!.key;
    act(() =>
      hosts.screenInsets(topKey, {top: 103, right: 0, bottom: 34, left: 0}),
    );
    expect(seen['FTop.insets']).toEqual({
      top: 103,
      right: 0,
      bottom: 104,
      left: 0,
    });
    expect(seen['FTop.tabBar']).toBe(70);
    act(() => nav.FTop!.push('Deep'));
    act(() =>
      hosts.screenInsets(ref.getCurrentRoute()!.key, {
        top: 103,
        right: 0,
        bottom: 34,
        left: 0,
      }),
    );
    expect((seen['FDeep.insets'] as Insets4).bottom).toBe(104);
    // Another tab screen clears it too, and a new height (rotation, a larger text size) reaches every screen.
    act(() =>
      (ref as unknown as {navigate(name: string): void}).navigate('Search'),
    );
    expect((seen['FSearch.insets'] as Insets4).bottom).toBe(104);
    act(() => floatingReport!(118));
    expect((seen['FSearch.insets'] as Insets4).bottom).toBe(118);
    // Hidden (it reports 0), the screens keep the window's inset alone.
    act(() => floatingReport!(0));
    expect((seen['FSearch.insets'] as Insets4).bottom).toBe(34);
    expect(seen['FSearch.tabBar']).toBe(0);
  });

  it('a drawn bar in flow (measured by its wrapper) over a 34 window: the screens clear its top edge, the home indicator counted once', () => {
    const D = createTabs<{Home: undefined; Search: undefined}>();
    const IHome = screen('IHome');
    const tree = mount(
      <InsetsProvider insets={{top: 47, right: 0, bottom: 34, left: 0}}>
        <NavigationRoot>
          <D.Navigator render="drawn" tabBar={renderBar}>
            <D.Screen name="Home" component={IHome} />
            <D.Screen name="Search" component={Search} />
          </D.Navigator>
        </NavigationRoot>
      </InsetsProvider>,
    );
    // The wrapper sits on the window's bottom edge: a 70 bar's top is 70 up, so the inset is 70 (not 34 + 70)...
    const wrapper = tree.root.findByProps({testID: 'bar'}).parent!.parent!;
    act(() =>
      wrapper.props.onLayout({
        nativeEvent: {layout: {x: 0, y: 0, width: 390, height: 70}},
      }),
    );
    expect((seen['IHome.insets'] as Insets4).bottom).toBe(70);
    expect(seen['IHome.tabBar']).toBe(36);
    // ...and a bar shorter than the home indicator leaves the window's inset.
    act(() =>
      wrapper.props.onLayout({
        nativeEvent: {layout: {x: 0, y: 0, width: 390, height: 20}},
      }),
    );
    expect((seen['IHome.insets'] as Insets4).bottom).toBe(34);
    expect(seen['IHome.tabBar']).toBe(0);
  });

  // The Android emulator (bridge, 497e32a5): inside the gallery's modal the tabs' frame ends above the navigation bar, so
  // the nested stack's host reports bottom 0 while the bar pads its foot by the 48 the content's window reads; an
  // addition (0 + 109 − 48) left the last row 127 px under the bar. The bar's full height is the floor.
  it('a frame ending above the system bar (host bottom 0) still clears the whole drawn bar', () => {
    const D = createTabs<{Home: undefined; Search: undefined}>();
    const Nested = createStack<{Top: undefined}>();
    const ATop = screen('ATop');
    function HomeStack() {
      return (
        <Nested.Navigator render="system">
          <Nested.Screen name="Top" component={ATop} />
        </Nested.Navigator>
      );
    }
    const ref = createNavigationRef();
    mount(
      <InsetsProvider insets={{top: 24, right: 0, bottom: 48, left: 0}}>
        <NavigationRoot ref={ref}>
          <D.Navigator render="drawn" tabBar={renderFloatingBar}>
            <D.Screen name="Home" component={HomeStack} />
            <D.Screen name="Search" component={Search} />
          </D.Navigator>
        </NavigationRoot>
      </InsetsProvider>,
    );
    act(() => floatingReport!(109));
    act(() =>
      hosts.screenInsets(ref.getCurrentRoute()!.key, {
        top: 64,
        right: 0,
        bottom: 0,
        left: 0,
      }),
    );
    expect((seen['ATop.insets'] as Insets4).bottom).toBe(109);
  });

  it('system tabs: a native stack nested in a tab keeps its host-reported bottom (the native bar, counted once)', () => {
    const S = createTabs<{Home: undefined; Search: undefined}>();
    const Nested = createStack<{Top: undefined}>();
    const NTop = screen('NTop');
    function HomeStack() {
      return (
        <Nested.Navigator render="system">
          <Nested.Screen name="Top" component={NTop} />
        </Nested.Navigator>
      );
    }
    const ref = createNavigationRef();
    mount(
      <InsetsProvider insets={{top: 47, right: 0, bottom: 34, left: 0}}>
        <NavigationRoot ref={ref}>
          <S.Navigator render="system">
            <S.Screen name="Home" component={HomeStack} />
            <S.Screen name="Search" component={Search} />
          </S.Navigator>
        </NavigationRoot>
      </InsetsProvider>,
    );
    act(() =>
      hosts.screenInsets(ref.getCurrentRoute()!.key, {
        top: 103,
        right: 0,
        bottom: 83,
        left: 0,
      }),
    );
    expect(seen['NTop.insets']).toEqual({
      top: 103,
      right: 0,
      bottom: 83,
      left: 0,
    });
    expect(seen['NTop.tabBar']).toBe(49);
  });
});

let floatingReport: ((height: number | null) => void) | null = null;
/** A bar floating over the screens (as `TabBar placement="screen"`): absolutely positioned, reporting its own height. */
function FloatingBar(_props: TabBarProps) {
  floatingReport = React.useContext(FootBarReportContext);
  return (
    <View
      testID="floating-bar"
      style={{position: 'absolute', left: 0, right: 0, bottom: 0, height: 104}}
    />
  );
}
function renderFloatingBar(props: TabBarProps) {
  return <FloatingBar {...props} />;
}

function Bar(_props: TabBarProps) {
  return <View testID="bar" style={{height: 70}} />;
}
function renderBar(props: TabBarProps) {
  return <Bar {...props} />;
}

/** Mounts without StrictMode. */
function mountLoose(element: React.ReactElement): ReactTestRenderer {
  let tree: ReactTestRenderer | undefined;
  act(() => {
    tree = renderer.create(element);
  });
  return tree!;
}

describe('screen layouts', () => {
  it('a screenLayout reads its own screen: useRoute and useIsFocused inside it follow that tab (system tabs)', () => {
    const T = createTabs<{One: undefined; Two: undefined}>();
    const ref = createNavigationRef();
    const seen: Record<string, boolean> = {};
    function LayoutProbe() {
      const route = useRoute();
      seen[route.name] = useIsFocused();
      return null;
    }
    mount(
      <NavigationRoot ref={ref}>
        <T.Navigator
          render="system"
          screenLayout={({children}) => (
            <>
              <LayoutProbe />
              {children}
            </>
          )}>
          <T.Screen name="One" component={screen('One')} />
          <T.Screen name="Two" component={screen('Two')} />
        </T.Navigator>
      </NavigationRoot>,
    );
    expect(seen).toEqual({One: true});
    act(() => ref.navigate('Two'));
    expect(seen).toEqual({One: false, Two: true});
  });
});

describe('scroll target', () => {
  it('ScreenScroll works outside a screen (its own source, no key)', () => {
    const tree = mountLoose(themedElement(<ScreenScroll testID="loose" />));
    const scroll = tree.root.findAll(
      node =>
        node.props.testID === 'loose' &&
        typeof node.props.nativeID === 'string',
    )[0];
    expect(scroll?.props.nativeID).toMatch(/^astryx-/);
  });

  it('ScreenScroll pads the side insets on its content (content clears them by width, not by scroll offset)', () => {
    const tree = mountLoose(
      themedElement(
        <ScreenInsetsProvider base={{top: 0, right: 84, bottom: 34, left: 0}}>
          <ScreenScroll
            testID="side-scroll"
            contentContainerStyle={{paddingRight: 8, gap: 4}}
          />
        </ScreenInsetsProvider>,
      ),
    );
    // The ScrollView ScreenScroll renders (it carries the nativeID), not ScreenScroll's own element with the caller's style.
    const scroll = tree.root.findAll(
      node =>
        node.props.testID === 'side-scroll' &&
        typeof node.props.nativeID === 'string' &&
        node.props.contentContainerStyle !== undefined,
    )[0]!;
    const flat = StyleSheet.flatten(scroll.props.contentContainerStyle);
    // The side inset adds to the caller's own padding (84 + 8), and the caller's other styles stay.
    expect(flat).toMatchObject({paddingRight: 92, gap: 4});
    expect(flat.paddingLeft).toBeUndefined();
    // No side insets: no padding added (and no content container style at all on iOS without drawn chrome).
    const plain = mountLoose(
      themedElement(
        <ScreenInsetsProvider base={{top: 0, right: 0, bottom: 34, left: 0}}>
          <ScreenScroll testID="plain-scroll" />
        </ScreenInsetsProvider>,
      ),
    );
    const plainScroll = plain.root.findAll(
      node =>
        node.props.testID === 'plain-scroll' &&
        typeof node.props.nativeID === 'string',
    )[0]!;
    expect(plainScroll.props.contentContainerStyle).toBeUndefined();
  });

  it('useVerticalBarEdge: none until the host reports, then the reported edge; nested screens inherit it', () => {
    const S = createStack<{Page: undefined}>();
    const edges: string[] = [];
    function Page() {
      edges.push(useVerticalBarEdge());
      return <Text>page</Text>;
    }
    const tree = mountLoose(
      themedElement(
        <NavigationRoot>
          <S.Navigator render="system">
            <S.Screen name="Page" component={Page} />
          </S.Navigator>
        </NavigationRoot>,
      ),
    );
    expect(edges.at(-1)).toBe('none');
    const screenNode = tree.root.findAll(
      node =>
        typeof node.props.testID === 'string' &&
        node.props.testID.startsWith('astryx-stack-screen:'),
    )[0]!;
    const routeKey = screenNode.props.testID.split(':')[1];
    // An older binary sends no edge: still none.
    act(() =>
      hosts.screenInsets(routeKey, {top: 0, right: 0, bottom: 34, left: 0}),
    );
    expect(edges.at(-1)).toBe('none');
    // The closed outer display of a foldable: the column on the trailing side, the room in the right inset.
    act(() =>
      hosts.screenInsets(
        routeKey,
        {top: 0, right: 84, bottom: 34, left: 0},
        undefined,
        {verticalBarEdge: 'trailing'},
      ),
    );
    expect(edges.at(-1)).toBe('trailing');
    // The preferred edge stays reported while the bars are horizontal (a disabled screen): the insets say the room.
    act(() =>
      hosts.screenInsets(
        routeKey,
        {top: 82, right: 0, bottom: 34, left: 0},
        undefined,
        {verticalBarEdge: 'trailing'},
      ),
    );
    expect(edges.at(-1)).toBe('trailing');
    expect(useVerticalBarEdgeOutside()).toBe('none');
  });

  it('a presented sheet drops the vertical bar\u2019s side: its stack reports right 84 / trailing, the content sees right 0 and ScreenScroll pads nothing there; an edge of none leaves the inset', () => {
    function FakeHost(
      props: Record<string, unknown> & {children?: React.ReactNode},
    ) {
      return <View>{props.children}</View>;
    }
    const host = {
      isAvailable: () => true,
      version: () => 1,
      supports: (kind: string) => kind === 'sheet',
      component: FakeHost,
    } as never;
    const S = createStack<{Main: undefined; Sheet: undefined}>();
    const Inner = createStack<{Root: undefined}>();
    const seen: Insets4[] = [];
    function InnerRoot() {
      seen.push(useScreenInsets());
      return <ScreenScroll testID="sheet-scroll" />;
    }
    function SheetBranch() {
      return (
        <Inner.Navigator render="system">
          <Inner.Screen name="Root" component={InnerRoot} />
        </Inner.Navigator>
      );
    }
    const tree = mountLoose(
      themedElement(
        <PresentationHostProvider host={host}>
          <NavigationRoot>
            <S.Navigator render="system">
              <S.Screen name="Main" component={Home} />
              <S.Screen
                name="Sheet"
                component={SheetBranch}
                options={{presentation: 'formSheet'}}
              />
            </S.Navigator>
          </NavigationRoot>
        </PresentationHostProvider>,
      ),
    );
    act(() => nav.Home!.navigate('Sheet'));
    const screens = tree.root.findAll(
      node =>
        typeof node.props.testID === 'string' &&
        node.props.testID.startsWith('astryx-stack-screen:'),
    );
    const innerKey = screens[screens.length - 1]!.props.testID.split(':')[1];
    // The iPhone Duo's closed display with the sheet up: the sheet's stack reports the window's column, nothing vertical shows in it.
    act(() =>
      hosts.screenInsets(
        innerKey,
        {top: 68, right: 84, bottom: 34, left: 0},
        undefined,
        {verticalBarEdge: 'trailing'},
      ),
    );
    expect(seen.at(-1)).toEqual({top: 68, right: 0, bottom: 34, left: 0});
    const scroll = tree.root.findAll(
      node =>
        node.props.testID === 'sheet-scroll' &&
        typeof node.props.nativeID === 'string',
    )[0]!;
    expect(
      StyleSheet.flatten(scroll.props.contentContainerStyle)?.paddingRight,
    ).toBeUndefined();
    // Horizontal bars (edge none): a side inset in the sheet is not a bar's room and stands (a landscape notch).
    act(() =>
      hosts.screenInsets(
        innerKey,
        {top: 68, right: 44, bottom: 34, left: 0},
        undefined,
        {verticalBarEdge: 'none'},
      ),
    );
    expect(seen.at(-1)).toEqual({top: 68, right: 44, bottom: 34, left: 0});
  });

  it('a screen whose host pads an edge natively (safeAreaEdges) reports 0 there: ScreenScroll pads the side once', () => {
    const S = createStack<{Page: undefined}>();
    const seen: number[] = [];
    function Page() {
      seen.push(useScreenInsets().right);
      return <ScreenScroll testID="padded-scroll" />;
    }
    const tree = mountLoose(
      themedElement(
        <NavigationRoot>
          <S.Navigator
            render="system"
            screenOptions={{safeAreaEdges: ['left', 'right']}}>
            <S.Screen name="Page" component={Page} />
          </S.Navigator>
        </NavigationRoot>,
      ),
    );
    const screenNode = tree.root.findAll(
      node =>
        typeof node.props.testID === 'string' &&
        node.props.testID.startsWith('astryx-stack-screen:'),
    )[0]!;
    const routeKey = screenNode.props.testID.split(':')[1];
    expect(hosts.stackScreen(routeKey)?.safeAreaEdges).toEqual([
      'left',
      'right',
    ]);
    act(() =>
      hosts.screenInsets(routeKey, {top: 0, right: 84, bottom: 34, left: 0}),
    );
    expect(seen.at(-1)).toBe(0);
    const scroll = tree.root.findAll(
      node =>
        node.props.testID === 'padded-scroll' &&
        typeof node.props.nativeID === 'string',
    )[0]!;
    expect(
      StyleSheet.flatten(scroll.props.contentContainerStyle)?.paddingRight,
    ).toBeUndefined();
  });

  it('a natively padded bottom keeps the drawn chrome reported there: inset 60 (not 0, not 94), ScreenScroll inset 60', () => {
    const S = createStack<{Page: undefined}>();
    const seen: number[] = [];
    function Band() {
      useReportChromeInset('bottom', 60);
      return null;
    }
    const tabBar: number[] = [];
    function Page() {
      seen.push(useScreenInsets().bottom);
      tabBar.push(useTabBarHeight());
      return (
        <>
          <ScreenScroll testID="band-scroll" />
          <Band />
        </>
      );
    }
    const tree = mountLoose(
      themedElement(
        <NavigationRoot>
          <S.Navigator render="system">
            <S.Screen
              name="Page"
              component={Page}
              options={{safeAreaEdges: ['bottom']}}
            />
          </S.Navigator>
        </NavigationRoot>,
      ),
    );
    const screenNode = tree.root.findAll(
      node =>
        typeof node.props.testID === 'string' &&
        node.props.testID.startsWith('astryx-stack-screen:'),
    )[0]!;
    const routeKey = screenNode.props.testID.split(':')[1];
    act(() =>
      hosts.screenInsets(routeKey, {top: 47, right: 0, bottom: 34, left: 0}),
    );
    expect(seen.at(-1)).toBe(60);
    // The alias measures against the content's window (0 on the padded edge), not the real one (60, not 26).
    expect(tabBar.at(-1)).toBe(60);
    const scroll = tree.root.findAll(
      node =>
        node.props.testID === 'band-scroll' &&
        typeof node.props.nativeID === 'string',
    )[0]!;
    expect(scroll.props.contentInset).toMatchObject({bottom: 60});
  });

  it('useContentWidth: the reported screen width less the side insets the content clears, or what the host pads (never both)', () => {
    const W = Dimensions.get('window').width;
    const SCREEN = 390;
    const S = createStack<{Plain: undefined; Padded: undefined}>();
    const widths: Record<string, number> = {};
    function Plain() {
      widths.Plain = useContentWidth();
      return null;
    }
    function Padded() {
      widths.Padded = useContentWidth();
      return null;
    }
    const ref = createNavigationRef<{Plain: undefined; Padded: undefined}>();
    mountLoose(
      themedElement(
        <NavigationRoot ref={ref}>
          <S.Navigator render="system">
            <S.Screen name="Plain" component={Plain} />
            <S.Screen
              name="Padded"
              component={Padded}
              options={{safeAreaEdges: ['left', 'right']}}
            />
          </S.Navigator>
        </NavigationRoot>,
      ),
    );
    const keyAt = (index: number) => ref.getRootState()!.routes[index]!.key;
    // Before the host reports: the window's width (the seed).
    expect(widths.Plain).toBe(W);
    // A vertical bar column at the trailing edge (right 84): unpadded, the content clears it (ScreenScroll pads it).
    act(() =>
      hosts.screenInsets(
        keyAt(0),
        {top: 0, right: 84, bottom: 34, left: 0},
        {width: SCREEN, height: 844},
      ),
    );
    expect(widths.Plain).toBe(SCREEN - 84);
    // A landscape notch on both sides (59 each).
    act(() =>
      hosts.screenInsets(
        keyAt(0),
        {top: 0, right: 59, bottom: 21, left: 59},
        {width: SCREEN, height: 844},
      ),
    );
    expect(widths.Plain).toBe(SCREEN - 118);
    // Padded natively: the same width, never subtracted twice.
    act(() => ref.navigate('Padded'));
    act(() =>
      hosts.screenInsets(
        keyAt(1),
        {top: 0, right: 59, bottom: 21, left: 59},
        {width: SCREEN, height: 844},
      ),
    );
    expect(widths.Padded).toBe(SCREEN - 118);
  });

  it('useContentWidth follows the host-reported width: an iPad page sheet or sidebar column narrower than the window', () => {
    const S = createStack<{Sheet: undefined}>();
    let width = -1;
    function Sheet() {
      width = useContentWidth();
      return null;
    }
    const ref = createNavigationRef<{Sheet: undefined}>();
    mountLoose(
      themedElement(
        <NavigationRoot ref={ref}>
          <S.Navigator render="system">
            <S.Screen name="Sheet" component={Sheet} />
          </S.Navigator>
        </NavigationRoot>,
      ),
    );
    const key = ref.getRootState()!.routes[0]!.key;
    act(() =>
      hosts.screenInsets(
        key,
        {top: 0, right: 0, bottom: 20, left: 0},
        {width: 704, height: 1000},
      ),
    );
    expect(width).toBe(704);
    // A resize (rotation, a fold, a sheet detent) reports again.
    act(() =>
      hosts.screenInsets(
        key,
        {top: 0, right: 0, bottom: 20, left: 0},
        {width: 540, height: 620},
      ),
    );
    expect(width).toBe(540);
  });

  it("inside a natively padded screen the platform's useSafeAreaInsets() reads 0 on the padded edges too", () => {
    const S = createStack<{Page: undefined}>();
    const read: number[][] = [];
    function Page() {
      const safe = useSafeAreaInsets();
      read.push([safe.left, safe.right, safe.bottom]);
      return null;
    }
    mountLoose(
      themedElement(
        <SafeAreaInsetsContext.Provider
          value={{top: 47, right: 84, bottom: 34, left: 12}}>
          <NavigationRoot>
            <S.Navigator render="system">
              <S.Screen
                name="Page"
                component={Page}
                options={{safeAreaEdges: ['left', 'right']}}
              />
            </S.Navigator>
          </NavigationRoot>
        </SafeAreaInsetsContext.Provider>,
      ),
    );
    expect(read.at(-1)).toEqual([0, 0, 34]);
  });

  it("a tab navigator inside a natively padded stack screen: the tab's content sees the padded edges as 0", () => {
    const S = createStack<{Page: undefined}>();
    const T = createTabs<{Home: undefined; Other: undefined}>();
    const read: Array<{window: number; screen: number}> = [];
    function Home() {
      read.push({window: useInsets().right, screen: useScreenInsets().right});
      return null;
    }
    function Other() {
      return null;
    }
    function Page() {
      return (
        <T.Navigator render="system">
          <T.Screen name="Home" component={Home} />
          <T.Screen name="Other" component={Other} />
        </T.Navigator>
      );
    }
    const tree = mountLoose(
      themedElement(
        <NavigationRoot>
          <S.Navigator render="system">
            <S.Screen
              name="Page"
              component={Page}
              options={{safeAreaEdges: ['left', 'right']}}
            />
          </S.Navigator>
        </NavigationRoot>,
      ),
    );
    const screenNode = tree.root.findAll(
      node =>
        typeof node.props.testID === 'string' &&
        node.props.testID.startsWith('astryx-stack-screen:'),
    )[0]!;
    const routeKey = screenNode.props.testID.split(':')[1];
    act(() =>
      hosts.screenInsets(routeKey, {top: 47, right: 84, bottom: 34, left: 0}),
    );
    expect(read.at(-1)).toEqual({window: 0, screen: 0});
  });

  // On the Android emulator: a tab inside a modal ends above the navigation bar, so its nested stack's host
  // reports bottom 0; the scroll helpers pad the whole drawn bar there, not the bar less the window's inset.
  // Android follow-up (Ember r4 on the emulator): with the frame reaching the window's bottom the last card ended 24 dp
  // (the navigation bar) short of the caller's paddingBottom: Android pads the whole bar.
  it("ScreenScroll clears the whole drawn tab bar: iOS adds the bar beyond UIKit's system inset; Android pads the whole bar (no automatic adjustment)", () => {
    for (const os of ['ios', 'android'] as const) {
      const original = Platform.OS;
      Object.defineProperty(Platform, 'OS', {value: os, configurable: true});
      try {
        // iOS: UIKit's adjustment adds the system inset under the frame, so the content inset is the rest of the bar.
        // Android: nothing pads the system inset (edge to edge), so the whole bar either way.
        for (const [hostBottom, expected] of (os === 'ios'
          ? [
              [0, 109],
              [24, 85],
            ]
          : [
              [0, 109],
              [24, 109],
            ]) as ReadonlyArray<readonly [number, number]>) {
          const tree = mountLoose(
            themedElement(
              <InsetsProvider insets={{top: 24, right: 0, bottom: 24, left: 0}}>
                <ScreenInsetsProvider drawnBars={{bottom: 109}}>
                  <ScreenInsetsProvider
                    base={{top: 64, right: 0, bottom: hostBottom, left: 0}}
                    nativeBars>
                    <ScreenScroll testID={`drawn-bottom-${os}-${hostBottom}`} />
                  </ScreenInsetsProvider>
                </ScreenInsetsProvider>
              </InsetsProvider>,
            ),
          );
          const scroll = tree.root.findAll(
            node =>
              node.props.testID === `drawn-bottom-${os}-${hostBottom}` &&
              typeof node.props.nativeID === 'string',
          )[0]!;
          if (os === 'ios')
            expect(scroll.props.contentInset?.bottom).toBe(expected);
          else
            expect(
              StyleSheet.flatten(scroll.props.contentContainerStyle)
                ?.paddingBottom,
            ).toBe(expected);
          act(() => tree.unmount());
        }
      } finally {
        Object.defineProperty(Platform, 'OS', {
          value: original,
          configurable: true,
        });
      }
    }
  });

  // Labs › Performance on the cloud Mac (iPhone 17 Pro, iOS 26.2): under the native tab bar the list ended 49 pt (the bar
  // above the home indicator) short of its own padding: the bar was a contentInset on top of UIKit's adjustment.
  it('iOS: under a native tab bar the scroll view adds no bottom inset (UIKit clears the bar); a band adds itself, a padded edge too', () => {
    const original = Platform.OS;
    Object.defineProperty(Platform, 'OS', {value: 'ios', configurable: true});
    try {
      function Band() {
        useReportChromeInset('bottom', 60);
        return null;
      }
      const read = (testID: string, element: React.ReactElement) => {
        const tree = mountLoose(
          themedElement(
            <InsetsProvider insets={{top: 62, right: 0, bottom: 34, left: 0}}>
              {element}
            </InsetsProvider>,
          ),
        );
        const node = tree.root.findAll(
          n =>
            n.props.testID === testID && typeof n.props.nativeID === 'string',
        )[0]!;
        const out = {
          inset: node.props.contentInset?.bottom ?? 0,
          indicator: node.props.scrollIndicatorInsets?.bottom ?? 0,
        };
        act(() => tree.unmount());
        return out;
      };
      const tabs = {top: 62 + 54, right: 0, bottom: 34 + 49, left: 0};
      // Tab bar expanded (83 from the frame's bottom) and minimized (the host's smaller report): nothing added.
      expect(
        read(
          'native',
          <ScreenInsetsProvider base={tabs} nativeBars>
            <ScreenScroll testID="native" />
          </ScreenInsetsProvider>,
        ),
      ).toEqual({inset: 0, indicator: 0});
      expect(
        read(
          'minimized',
          <ScreenInsetsProvider base={{...tabs, bottom: 34 + 30}} nativeBars>
            <ScreenScroll testID="minimized" />
          </ScreenInsetsProvider>,
        ),
      ).toEqual({inset: 0, indicator: 0});
      // A nested screen inheriting the tab's numbers (a stack screen without its own report).
      expect(
        read(
          'nested',
          <ScreenInsetsProvider base={tabs} nativeBars>
            <ScreenInsetsProvider>
              <ScreenScroll testID="nested" />
            </ScreenInsetsProvider>
          </ScreenInsetsProvider>,
        ),
      ).toEqual({inset: 0, indicator: 0});
      // A docked band over the native bar: only the band.
      expect(
        read(
          'band',
          <ScreenInsetsProvider base={tabs} nativeBars>
            <ScreenScroll testID="band" />
            <Band />
          </ScreenInsetsProvider>,
        ),
      ).toEqual({inset: 60, indicator: 60});
      // The host pads the bottom natively (safeAreaEdges): the band alone, never the band less the native bar.
      expect(
        read(
          'padded',
          <ScreenInsetsProvider base={tabs} nativeBars paddedEdges={['bottom']}>
            <ScreenScroll testID="padded" />
            <Band />
          </ScreenInsetsProvider>,
        ),
      ).toEqual({inset: 60, indicator: 60});
      // No bar: nothing.
      expect(
        read(
          'bare',
          <ScreenInsetsProvider
            base={{top: 62, right: 0, bottom: 34, left: 0}}
            nativeBars>
            <ScreenScroll testID="bare" />
          </ScreenInsetsProvider>,
        ),
      ).toEqual({inset: 0, indicator: 0});
    } finally {
      Object.defineProperty(Platform, 'OS', {
        value: original,
        configurable: true,
      });
    }
  });

  // Android system tabs (a router app, Android 15 emulator, gesture navigation): the system tab bar's host
  // reports its whole extent from the frame's bottom edge (the bar plus the navigation bar under it, Material pads the bar
  // for it edge to edge), but the scroll helpers padded that less the window's inset, so the last 24 dp stayed under the
  // bar and a short screen's last row was unreachable. Android pads the whole native bar; iOS (UIKit's adjustment) and
  // screens with no native bottom bar are unchanged.
  it('Android: a scroll screen in system tabs clears the whole tab bar, the navigation bar under it included (gesture, 3-button, landscape); iOS unchanged', () => {
    const T = createTabs<{Feed: undefined; Short: undefined}>();
    const FeedStack = createStack<{Top: undefined; Deep: undefined}>();
    const scroll = (testID: string) => () => <ScreenScroll testID={testID} />;
    function Feed() {
      return (
        <FeedStack.Navigator>
          <FeedStack.Screen name="Top" component={scroll('feed-top')} />
          <FeedStack.Screen name="Deep" component={scroll('feed-deep')} />
        </FeedStack.Navigator>
      );
    }
    const padding = (tree: ReactTestRenderer, testID: string) => {
      const node = tree.root.findAll(
        n => n.props.testID === testID && typeof n.props.nativeID === 'string',
      )[0]!;
      return {
        padding:
          StyleSheet.flatten(node.props.contentContainerStyle)?.paddingBottom ??
          0,
        inset: node.props.contentInset?.bottom ?? 0,
      };
    };
    // [label, window bottom (navigation bar), tab bar extent the host reports (Material bar + the navigation bar under it)]
    const cases = [
      ['gesture navigation', 24, 104],
      ['3-button navigation', 48, 128],
      ['landscape (navigation bar at the side)', 0, 80],
    ] as const;
    for (const os of ['android', 'ios'] as const) {
      const original = Platform.OS;
      Object.defineProperty(Platform, 'OS', {value: os, configurable: true});
      try {
        for (const [label, windowBottom, bar] of cases) {
          const ref = createNavigationRef();
          const tree = mountLoose(
            themedElement(
              <InsetsProvider
                insets={{top: 24, right: 0, bottom: windowBottom, left: 0}}>
                <NavigationRoot ref={ref}>
                  <T.Navigator render="system">
                    <T.Screen name="Feed" component={Feed} />
                    <T.Screen name="Short" component={scroll('short')} />
                  </T.Navigator>
                </NavigationRoot>
              </InsetsProvider>,
            ),
          );
          const tabs = () => ref.getRootState()!.routes;
          const feed = tabs().find(
            route => route.name === 'Feed',
          ) as unknown as {state: NavigatorState};
          act(() =>
            hosts.screenInsets(feed.state.routes[0]!.key, {
              top: 88,
              right: 0,
              bottom: bar,
              left: 0,
            }),
          );
          // A pushed screen of the tab's stack (the reported case: its last row ended under the bar).
          act(() =>
            (
              ref as unknown as {
                navigate: (name: string, params: object) => void;
              }
            ).navigate('Feed', {screen: 'Deep'}),
          );
          const deepKey = (
            tabs().find(route => route.name === 'Feed') as unknown as {
              state: NavigatorState;
            }
          ).state.routes[1]!.key;
          act(() =>
            hosts.screenInsets(deepKey, {
              top: 88,
              right: 0,
              bottom: bar,
              left: 0,
            }),
          );
          // A stack-less tab (the short screen: it can't scroll, so every row must clear the bar as laid out).
          const shortKey = tabs().find(route => route.name === 'Short')!.key;
          act(() => hosts.selectTab(shortKey));
          act(() =>
            hosts.tabScreenInsets(shortKey, {
              top: 24,
              right: 0,
              bottom: bar,
              left: 0,
            }),
          );
          for (const id of ['feed-top', 'feed-deep', 'short']) {
            // Android: the whole bar (its foot over the navigation bar included), as padding. iOS: UIKit's automatic
            // adjustment clears the window's safe area AND the native tab bar, so nothing is added (the bar was added
            // twice before: Labs › Performance ended 49 pt short of its padding, cloud-Mac iOS 26.2).
            expect([label, id, padding(tree, id)]).toEqual([
              label,
              id,
              os === 'android'
                ? {padding: bar, inset: 0}
                : {padding: 0, inset: 0},
            ]);
          }
          act(() => tree.unmount());
        }
      } finally {
        Object.defineProperty(Platform, 'OS', {
          value: original,
          configurable: true,
        });
      }
    }
  });

  it('Android: with no native bottom bar the window inset stays unpadded, and an in-flow accessory over a native bar keeps its padding (unchanged)', () => {
    function InFlow() {
      useReportChromeInsetWithOptions('bottom', 56, {ridesKeyboard: true});
      return null;
    }
    const original = Platform.OS;
    Object.defineProperty(Platform, 'OS', {
      value: 'android',
      configurable: true,
    });
    try {
      const read = (element: React.ReactElement, testID: string) => {
        const tree = mountLoose(themedElement(element));
        const node = tree.root.findAll(
          n =>
            n.props.testID === testID && typeof n.props.nativeID === 'string',
        )[0]!;
        const value =
          StyleSheet.flatten(node.props.contentContainerStyle)?.paddingBottom ??
          0;
        act(() => tree.unmount());
        return value;
      };
      const window = {top: 24, right: 0, bottom: 24, left: 0};
      // A stack screen with no bottom bar: the host reports the navigation bar alone; nothing pads it (as before).
      expect(
        read(
          <InsetsProvider insets={window}>
            <ScreenInsetsProvider
              base={{top: 88, right: 0, bottom: 24, left: 0}}
              nativeBars>
              <ScreenScroll testID="no-bar" />
            </ScreenInsetsProvider>
          </InsetsProvider>,
          'no-bar',
        ),
      ).toBe(0);
      // An in-flow accessory (a composer) over a native tab bar: it rests above the window inset and the bar, so the
      // window inset is not added (the bar less the window's inset, as before).
      expect(
        read(
          <InsetsProvider insets={window}>
            <ScreenInsetsProvider
              base={{top: 24, right: 0, bottom: 104, left: 0}}
              nativeBars>
              <InFlow />
              <ScreenScroll testID="in-flow" />
            </ScreenInsetsProvider>
          </InsetsProvider>,
          'in-flow',
        ),
      ).toBe(80);
      // The same native bar without in-flow chrome: the whole bar.
      expect(
        read(
          <InsetsProvider insets={window}>
            <ScreenInsetsProvider
              base={{top: 24, right: 0, bottom: 104, left: 0}}
              nativeBars>
              <ScreenScroll testID="bar" />
            </ScreenInsetsProvider>
          </InsetsProvider>,
          'bar',
        ),
      ).toBe(104);
    } finally {
      Object.defineProperty(Platform, 'OS', {
        value: original,
        configurable: true,
      });
    }
  });

  it("ScreenScroll adds drawn top chrome to the caller's own top padding (iOS and Android), never as a content inset", () => {
    function Band() {
      useReportChromeInset('top', 52);
      return null;
    }
    for (const os of ['ios', 'android'] as const) {
      const original = Platform.OS;
      Object.defineProperty(Platform, 'OS', {value: os, configurable: true});
      try {
        const tree = mountLoose(
          themedElement(
            <ScreenInsetsProvider
              base={{top: 100, right: 0, bottom: 0, left: 0}}>
              <Band />
              <ScreenScroll
                testID={`top-pad-${os}`}
                contentContainerStyle={{paddingTop: 10, gap: 2}}
              />
            </ScreenInsetsProvider>,
          ),
        );
        const scroll = tree.root.findAll(
          node =>
            node.props.testID === `top-pad-${os}` &&
            typeof node.props.nativeID === 'string',
        )[0]!;
        // The caller's 10 plus the band's 52; on Android also the screen's base top (100), which nothing else pads there
        // (iOS: UIKit's automatic inset).
        expect(
          StyleSheet.flatten(scroll.props.contentContainerStyle),
        ).toMatchObject({paddingTop: os === 'ios' ? 62 : 162, gap: 2});
        expect(scroll.props.contentInset?.top).toBeUndefined();
        act(() => tree.unmount());
      } finally {
        Object.defineProperty(Platform, 'OS', {
          value: original,
          configurable: true,
        });
      }
    }
  });

  it('in-flow bottom chrome (a keyboard accessory, ridesKeyboard) never feeds the scroll helpers; floating bottom chrome does; floating surfaces still see both', () => {
    function InFlow() {
      useReportChromeInsetWithOptions('bottom', 56, {ridesKeyboard: true});
      return null;
    }
    function Floating() {
      useReportChromeInset('bottom', 60);
      return null;
    }
    const seenInsets: number[] = [];
    let contentStyle: object | undefined;
    function Probe() {
      seenInsets.push(useScreenInsets().bottom);
      contentStyle = useScreenContentStyle({paddingBottom: 8});
      return null;
    }
    const cases: Array<{
      label: string;
      parts: React.ReactNode;
      scroll: number;
    }> = [
      {label: 'in-flow only', parts: <InFlow />, scroll: 0},
      {label: 'floating only', parts: <Floating />, scroll: 60},
      {
        label: 'both',
        parts: [<InFlow key="i" />, <Floating key="f" />],
        scroll: 60,
      },
    ];
    for (const os of ['ios', 'android'] as const) {
      const original = Platform.OS;
      Object.defineProperty(Platform, 'OS', {value: os, configurable: true});
      try {
        for (const {label, parts, scroll} of cases) {
          seenInsets.length = 0;
          const testID = `inflow-${os}-${label}`;
          const tree = mountLoose(
            themedElement(
              <InsetsProvider insets={{top: 0, right: 0, bottom: 34, left: 0}}>
                <ScreenInsetsProvider
                  base={{top: 0, right: 0, bottom: 34, left: 0}}>
                  {parts}
                  <Probe />
                  <ScreenScroll testID={testID} />
                </ScreenInsetsProvider>
              </InsetsProvider>,
            ),
          );
          const node = tree.root.findAll(
            n =>
              n.props.testID === testID && typeof n.props.nativeID === 'string',
          )[0]!;
          const padding = StyleSheet.flatten(
            node.props.contentContainerStyle,
          )?.paddingBottom;
          if (os === 'ios') {
            expect([label, node.props.contentInset?.bottom ?? 0]).toEqual([
              label,
              scroll,
            ]);
            expect([label, padding]).toEqual([label, undefined]);
          } else {
            expect([label, padding ?? 0]).toEqual([label, scroll]);
            expect([
              label,
              (contentStyle as {paddingBottom?: number}).paddingBottom,
            ]).toEqual([label, 8 + scroll]);
          }
          // Floating surfaces (toasts, overlays) still clear every bottom chrome.
          const inFlow = label === 'floating only' ? 0 : 56;
          const floating = label === 'in-flow only' ? 0 : 60;
          expect([label, seenInsets[seenInsets.length - 1]]).toEqual([
            label,
            34 + inFlow + floating,
          ]);
          act(() => tree.unmount());
        }
      } finally {
        Object.defineProperty(Platform, 'OS', {
          value: original,
          configurable: true,
        });
      }
    }
  });

  it('ScreenScroll adds the side inset to a logical paddingStart on the same side (left-to-right and right-to-left)', () => {
    const read = (insets: {left: number; right: number}, testID: string) => {
      const tree = mountLoose(
        themedElement(
          <ScreenInsetsProvider
            base={{top: 0, right: insets.right, bottom: 0, left: insets.left}}>
            <ScreenScroll
              testID={testID}
              contentContainerStyle={{paddingStart: 16}}
            />
          </ScreenInsetsProvider>,
        ),
      );
      const scroll = tree.root.findAll(
        node =>
          node.props.testID === testID &&
          typeof node.props.nativeID === 'string',
      )[0]!;
      return StyleSheet.flatten(scroll.props.contentContainerStyle);
    };
    // Left-to-right: start is the left: the notch's 59 adds to the leading 16.
    expect(read({left: 59, right: 0}, 'ltr-scroll')).toMatchObject({
      paddingStart: 75,
      paddingLeft: 59,
    });
    const wasRTL = I18nManager.isRTL;
    Object.defineProperty(I18nManager, 'isRTL', {
      value: true,
      configurable: true,
    });
    try {
      // Right-to-left: start is the right.
      expect(read({left: 0, right: 59}, 'rtl-scroll')).toMatchObject({
        paddingStart: 75,
        paddingRight: 59,
      });
    } finally {
      Object.defineProperty(I18nManager, 'isRTL', {
        value: wasRTL,
        configurable: true,
      });
    }
  });

  it('a stack screen sends its keyed source nativeID to the host and its ScreenScroll carries the same id', () => {
    const S = createStack<{Page: undefined}>();
    function Page() {
      return <ScreenScroll testID="page-scroll" />;
    }
    const tree = mountLoose(
      themedElement(
        <NavigationRoot>
          <S.Navigator render="system">
            <S.Screen name="Page" component={Page} />
          </S.Navigator>
        </NavigationRoot>,
      ),
    );
    const screenNode = tree.root.findAll(
      node =>
        typeof node.props.testID === 'string' &&
        node.props.testID.startsWith('astryx-stack-screen:'),
    )[0]!;
    const routeKey = screenNode.props.testID.split(':')[1];
    const sent = hosts.stackScreen(routeKey)!.scrollViewNativeID;
    const scroll = tree.root.findAll(
      node =>
        node.props.testID === 'page-scroll' &&
        typeof node.props.nativeID === 'string',
    )[0];
    expect(typeof sent).toBe('string');
    expect(scroll?.props.nativeID).toBe(sent);
  });
});

describe('native icons (platform-aware)', () => {
  const original = {OS: Platform.OS, Version: Platform.Version};
  const set = (os: string, version: string | number) => {
    Object.defineProperty(Platform, 'OS', {value: os, configurable: true});
    Object.defineProperty(Platform, 'Version', {
      value: version,
      configurable: true,
    });
  };
  afterEach(() => set(original.OS, original.Version));

  it('iOS: SF Symbol plus the glyph fallback, unless the symbol needs a newer iOS; Android: the glyph', () => {
    set('ios', '17.0');
    expect(resolveIcon({glyph: 'home'})).toEqual({sf: 'house', glyph: 'home'});
    expect(resolveIcon({glyph: 'app:compose'})).toEqual({glyph: 'app:compose'});
    expect(resolveIcon({sf: 'star'})).toEqual({sf: 'star'});
    set('ios', '12.0');
    expect(resolveIcon({glyph: 'home'})).toEqual({glyph: 'home'});
    set('android', 34);
    expect(resolveIcon({glyph: 'home'})).toEqual({glyph: 'home'});
    expect(resolveIcon({image: 'asset:tab'})).toEqual({image: 'asset:tab'});
  });

  it("Android with the theme's icon set: an app image for the glyph name goes as `image` beside the glyph; a built-in vector glyph goes as its `scene`", () => {
    const searchGlyph = {
      shapes: [{path: [0, 11, 11, 1, 21, 21], stroke: true}],
    };
    const icons = {
      resolve: (name: string) =>
        name === 'home'
          ? {kind: 'image', source: {uri: 'file:///masks/home.png'}}
          : name === 'search'
            ? {kind: 'glyph', glyph: searchGlyph}
            : undefined,
    };
    set('android', 34);
    expect(resolveIcon({glyph: 'home'}, icons as never)).toEqual({
      glyph: 'home',
      image: 'file:///masks/home.png',
    });
    // A built-in vector glyph: its drawing as a wire-1 VectorScene the bar draws itself (black: the bar tints the mask; regular weight).
    const search = resolveIcon({glyph: 'search'}, icons as never);
    expect(search.glyph).toBe('search');
    expect(search.image).toBeUndefined();
    const scene = JSON.parse(search.scene as string);
    expect(scene).toMatchObject({
      version: 1,
      viewBox: [0, 0, 24, 24],
      fit: 'meet',
    });
    expect(scene.shapes).toEqual([
      {
        path: [0, 11, 11, 1, 21, 21],
        stroke: '#000000ff',
        strokeWidth: 2,
        strokeCap: 'round',
        strokeJoin: 'round',
      },
    ]);
    // The same glyph object serialises once per weight; the theme's weight thickens the strokes (medium: Lucide's 2 → 2.5).
    expect(resolveIcon({glyph: 'search'}, icons as never).scene).toBe(
      search.scene,
    );
    const medium = resolveIcon({glyph: 'search'}, icons as never, 'medium');
    expect(JSON.parse(medium.scene as string).shapes[0].strokeWidth).toBe(2.5);
    expect(resolveIcon({glyph: 'search'}, icons as never, 'medium').scene).toBe(
      medium.scene,
    );
    // No mask for that glyph: the glyph alone (the host tries an app drawable of that name).
    expect(resolveIcon({glyph: 'unknown-glyph'}, icons as never)).toEqual({
      glyph: 'unknown-glyph',
    });
    // An app's own image is never replaced.
    expect(
      resolveIcon({glyph: 'home', image: 'asset:mine'}, icons as never),
    ).toEqual({glyph: 'home', image: 'asset:mine'});
    // iOS keeps the SF Symbol route.
    set('ios', '17.0');
    expect(resolveIcon({glyph: 'home'}, icons as never)).toEqual({
      sf: 'house',
      glyph: 'home',
    });
  });

  // Visual QA (Android, Preview's address sheet): `{sf: 'xmark', glyph: 'close'}` drew nothing (an invisible Cancel) and
  // `{sf: 'checkmark', glyph: 'check'}` fell back to its "OPEN" text: `sf` returned the icon untouched off iOS.
  it('Android: an icon given with an SF Symbol still draws its glyph; an SF Symbol alone maps to its built-in glyph', () => {
    const glyph = {shapes: [{path: [0, 4, 4, 1, 20, 20], stroke: true}]};
    const icons = {
      resolve: (name: string) =>
        name === 'close' || name === 'check'
          ? {kind: 'glyph', glyph}
          : undefined,
    };
    set('android', 34);
    const close = resolveIcon({sf: 'xmark', glyph: 'close'}, icons as never);
    expect(close).toMatchObject({sf: 'xmark', glyph: 'close'});
    expect(typeof close.scene).toBe('string');
    expect(resolveIcon({sf: 'checkmark'}, icons as never)).toMatchObject({
      sf: 'checkmark',
      glyph: 'check',
      scene: expect.any(String),
    });
    // An SF Symbol with no built-in glyph stays as it is (nothing to draw on Android but the item's label).
    expect(
      resolveIcon({sf: 'star.circle.fill.custom'}, icons as never),
    ).toEqual({sf: 'star.circle.fill.custom'});
    // iOS is unchanged.
    set('ios', '17.0');
    expect(resolveIcon({sf: 'xmark', glyph: 'close'}, icons as never)).toEqual({
      sf: 'xmark',
      glyph: 'close',
    });
  });
});

describe('option helpers and host props', () => {
  it('stackOptions / tabOptions / sheetOptions come from tokens; overrides merge last', () => {
    let result:
      | {
          stack: StackOptions;
          tabs: ReturnType<typeof tabOptions>;
          sheet: StackOptions;
        }
      | undefined;
    function Probe() {
      const a = useAstryx();
      result = {
        stack: stackOptions(a, {title: 'X'}),
        tabs: tabOptions(a, {tabBarHidden: true}),
        sheet: sheetOptions(a),
      };
      return null;
    }
    mount(themedElement(<Probe />));
    expect(result!.stack).toMatchObject({
      headerLargeTitleEnabled: true,
      headerShadowVisible: false,
      title: 'X',
    });
    expect(typeof result!.stack.headerTintColor).toBe('string');
    expect(result!.tabs).toMatchObject({
      tabBarMinimizeBehavior: 'onScrollDown',
      tabBarHidden: true,
    });
    expect(result!.sheet).toMatchObject({
      presentation: 'formSheet',
      sheetAllowedDetents: [0.5, 1],
      headerShown: false,
    });
  });

  it('chatScreenOptions: the system bar as Messages (no page-fill headerStyle; the transcript scrolls under it), the page fill as content', () => {
    const results: StackOptions[] = [];
    function Probe() {
      const a = useAstryx();
      results.push(chatScreenOptions(a, {title: 'Thread'}));
      return null;
    }
    mount(themedElement(<Probe />));
    const ios = results.at(-1)!;
    expect(ios).toMatchObject({headerTransparent: false, title: 'Thread'});
    expect(ios.headerStyle).toBeUndefined();
    expect(
      typeof (ios.contentStyle as {backgroundColor: string}).backgroundColor,
    ).toBe('string');
    expect(toNativeScreenProps(ios, 'system')).toMatchObject({
      headerTransparent: false,
    });
    expect(toNativeScreenProps(ios, 'system')).not.toHaveProperty(
      'headerStyle',
    );
    const os = Platform.OS;
    Object.defineProperty(Platform, 'OS', {
      value: 'android',
      configurable: true,
    });
    try {
      mount(themedElement(<Probe />));
      expect(results.at(-1)!.headerStyle).toBeUndefined();
      expect(results.at(-1)!.headerTransparent).toBe(false);
    } finally {
      Object.defineProperty(Platform, 'OS', {value: os, configurable: true});
    }
  });

  it("headerSearchBarOptions.autoFocus is the drawn field's (never a host prop)", () => {
    expect(
      toNativeScreenProps(
        {headerSearchBarOptions: {placeholder: 'Find', autoFocus: true}},
        'system',
      ),
    ).not.toHaveProperty('headerSearchBarOptions');
  });

  it("react-native-screens' unstable_header*Items keys are ignored with a development warning naming the rename (and the reversal on the right)", () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const legacy = {
      title: 'T',
      unstable_headerLeftItems: [{label: 'Back', onPress: () => {}}],
      unstable_headerRightItems: [
        {label: 'A', onPress: () => {}},
        {label: 'B', onPress: () => {}},
      ],
    } as unknown as StackOptions;
    const props = toNativeScreenProps(legacy, 'system');
    expect(props.headerLeftItems).toBeUndefined();
    expect(props.headerRightItems).toBeUndefined();
    expect(warn).not.toHaveBeenCalled(); // the mapping stays pure; the stack view warns after commit
    const S = createStack<{Old: undefined}>();
    const tree = mount(
      <NavigationRoot>
        <S.Navigator render="system">
          <S.Screen name="Old" component={screen('Old')} options={legacy} />
        </S.Navigator>
      </NavigationRoot>,
    );
    act(() =>
      tree.update(
        <React.StrictMode>
          <NavigationRoot>
            <S.Navigator render="system">
              <S.Screen name="Old" component={screen('Old')} options={legacy} />
            </S.Navigator>
          </NavigationRoot>
        </React.StrictMode>,
      ),
    );
    const messages = warn.mock.calls.map(call => String(call[0]));
    expect(
      messages.filter(m =>
        m.includes('`unstable_headerLeftItems` is not supported'),
      ),
    ).toHaveLength(1);
    expect(
      messages.filter(
        m =>
          m.includes('`unstable_headerRightItems` is not supported') &&
          m.includes('reverse the array'),
      ),
    ).toHaveLength(1);
    expect(findItem(legacy, 'right0')).toBeUndefined();
    warn.mockRestore();
  });

  it('maps options to native props: drawn hides the bar, items get stable ids and menus as JSON', () => {
    const options: StackOptions = {
      title: 'T',
      headerTitle: 'Shown',
      headerLeftItems: [
        {
          type: 'menu',
          label: 'More',
          menu: {
            items: [{id: 'a', title: 'A', items: [{id: 'b', title: 'B'}]}],
          },
        },
      ],
      headerRightItems: [
        {type: 'spacing', flexible: true},
        {id: 'go', label: 'Go', variant: 'prominent', badge: 2},
      ],
      headerSearchBarOptions: {
        placement: 'integrated',
        placeholder: 'Find',
        onChangeText: () => {},
      },
      animation: 'fade',
      toolbarShown: true,
    };
    const system = toNativeScreenProps(options, 'system');
    expect(system).toMatchObject({
      title: 'Shown',
      headerShown: true,
      animation: 'fade',
      toolbarShown: true,
      headerLeftItems: [
        {
          id: 'left0',
          kind: 'menu',
          title: 'More',
          menu: JSON.stringify({
            version: 1,
            items: [{id: 'a', title: 'A', items: [{id: 'b', title: 'B'}]}],
          }),
        },
      ],
      headerRightItems: [
        {id: 'right0', kind: 'flexibleSpacer'},
        {id: 'go', kind: 'button', title: 'Go', prominent: true, badge: '2'},
      ],
    });
    // The search field is the router's (HeaderSearchField): the native screen gets no search option at all.
    expect(system).not.toHaveProperty('headerSearchBarOptions');
    expect(toNativeScreenProps(options, 'drawn').headerShown).toBe(false);
    expect(findItem(options, 'go')).toMatchObject({label: 'Go'});
    expect(findItem(options, 'left0')).toMatchObject({type: 'menu'});
  });

  it('item badgeIndicator/badgeLabel/selected, sharesBackground sent as true by default, menu rows keep subtitle/inline and resolve icons', () => {
    const options: StackOptions = {
      headerRightItems: [
        {
          id: 'inbox',
          icon: {sf: 'tray'},
          accessibilityLabel: 'Inbox',
          badgeIndicator: true,
          badgeLabel: 'New mail',
          selected: true,
        },
        {
          id: 'solo',
          label: 'Solo',
          sharesBackground: false,
          hidesSharedBackground: true,
        },
        {
          type: 'menu',
          id: 'more',
          icon: {sf: 'ellipsis'},
          accessibilityLabel: 'More',
          menu: {
            title: 'Sort',
            items: [
              {
                id: 'sec',
                title: 'Section',
                inline: true,
                items: [
                  {
                    id: 'n',
                    title: 'Name',
                    subtitle: 'A to Z',
                    checked: true,
                    icon: {sf: 'textformat'},
                  },
                ],
              },
            ],
          },
        },
      ],
      headerTitleStyle: {
        fontFamily: 'Georgia',
        fontSize: 18,
        fontWeight: '600',
      },
    };
    const system = toNativeScreenProps(options, 'system');
    expect(system.headerRightItems).toEqual([
      {
        id: 'inbox',
        kind: 'button',
        icon: {sf: 'tray'},
        accessibilityLabel: 'Inbox',
        badgeIndicator: true,
        badgeLabel: 'New mail',
        selected: true,
        sharesBackground: true,
      },
      {
        id: 'solo',
        kind: 'button',
        title: 'Solo',
        sharesBackground: false,
        hidesSharedBackground: true,
      },
      {
        id: 'more',
        kind: 'menu',
        icon: {sf: 'ellipsis'},
        accessibilityLabel: 'More',
        sharesBackground: true,
        menu: JSON.stringify({
          version: 1,
          title: 'Sort',
          items: [
            {
              id: 'sec',
              title: 'Section',
              inline: true,
              items: [
                {
                  id: 'n',
                  title: 'Name',
                  subtitle: 'A to Z',
                  checked: true,
                  icon: {sf: 'textformat'},
                },
              ],
            },
          ],
        }),
      },
    ]);
    expect(system.headerTitleStyle).toEqual({
      fontFamily: 'Georgia',
      fontSize: 18,
      fontWeight: '600',
    });
  });

  it('search never crosses (the router draws it); title menu, subtitles, toolbar and scroll edge pass through', () => {
    const system = toNativeScreenProps(
      {
        headerSearchBarOptions: {
          hideWhenScrolling: false,
          obscureBackground: false,
          text: 'abc',
          cancelButtonText: 'Done',
          autoCapitalize: 'none',
        },
        headerTitleMenu: {
          title: 'Places',
          items: [{id: 'home', title: 'Home', icon: {sf: 'house'}}],
        },
        headerSubtitle: 'Sub',
        headerLargeSubtitle: 'Large sub',
        toolbarItems: [
          {
            id: 'compose',
            icon: {sf: 'square.and.pencil'},
            accessibilityLabel: 'Compose',
          },
          {type: 'spacing', flexible: true},
        ],
        toolbarShown: true,
        scrollEdgeEffects: {top: 'hard', bottom: 'hidden'},
      },
      'system',
    );
    expect(system).not.toHaveProperty('headerSearchBarOptions');
    expect(
      Object.keys(toNativeScreenProps({headerSearchBarOptions: {}}, 'system')),
    ).toEqual(['headerShown']);
    expect(system.headerTitleMenu).toBe(
      JSON.stringify({
        version: 1,
        title: 'Places',
        items: [{id: 'home', title: 'Home', icon: {sf: 'house'}}],
      }),
    );
    expect(system).toMatchObject({
      headerSubtitle: 'Sub',
      headerLargeSubtitle: 'Large sub',
      toolbarShown: true,
      scrollEdgeEffects: {top: 'hard', bottom: 'hidden'},
    });
    expect(system.toolbarItems).toEqual([
      {
        id: 'compose',
        kind: 'button',
        icon: {sf: 'square.and.pencil'},
        accessibilityLabel: 'Compose',
        sharesBackground: true,
      },
      {id: 'toolbar1', kind: 'flexibleSpacer'},
    ]);
  });

  it('toolbar options: toolbarHidesOnScroll and hidesTabBarWhenPushed pass through; a status item crosses as static text without glass of its own, and is never pressed', () => {
    const options: StackOptions = {
      toolbarShown: true,
      toolbarHidesOnScroll: true,
      hidesTabBarWhenPushed: true,
      toolbarItems: [
        {
          id: 'filter',
          icon: {sf: 'line.3.horizontal.decrease'},
          accessibilityLabel: 'Filter',
        },
        {type: 'spacing', flexible: true},
        {
          id: 'updated',
          type: 'status',
          label: 'Updated Just Now',
          subtitle: '3 Unread',
        },
        {type: 'spacing', flexible: true},
        {
          id: 'compose',
          icon: {sf: 'square.and.pencil'},
          accessibilityLabel: 'Compose',
        },
      ],
    };
    const system = toNativeScreenProps(options, 'system');
    expect(system).toMatchObject({
      toolbarShown: true,
      toolbarHidesOnScroll: true,
      hidesTabBarWhenPushed: true,
    });
    expect(system.toolbarItems?.[2]).toEqual({
      id: 'updated',
      kind: 'status',
      title: 'Updated Just Now',
      subtitle: '3 Unread',
      disabled: true,
      sharesBackground: false,
      hidesSharedBackground: true,
    });
    expect(
      toNativeScreenProps(
        {toolbarItems: [{type: 'status', label: 'Saved'}]},
        'system',
      ).toolbarItems,
    ).toEqual([
      {
        id: 'toolbar0',
        kind: 'status',
        title: 'Saved',
        disabled: true,
        sharesBackground: false,
        hidesSharedBackground: true,
      },
    ]);
    // Not set: nothing crosses (the native defaults are false).
    const plain = toNativeScreenProps({}, 'system');
    expect(plain).not.toHaveProperty('toolbarHidesOnScroll');
    expect(plain).not.toHaveProperty('hidesTabBarWhenPushed');
    // A press reported for a status item's id finds the item but has nothing to call (StackHostView skips it).
    expect(findItem(options, 'updated')?.type).toBe('status');
  });

  it('headerStyle.backgroundColor maps to the host headerStyle; unset sends nothing; dev warnings for an unnamed item and a dot without words', () => {
    // A colour inside an object prop is sent processed (React Native processes only top-level colour props).
    expect(
      toNativeScreenProps({headerStyle: {backgroundColor: '#123456'}}, 'system')
        .headerStyle,
    ).toEqual({backgroundColor: processColor('#123456')});
    expect(
      toNativeScreenProps({headerStyle: {}}, 'system').headerStyle,
    ).toBeUndefined();
    // StackScreen revision 18 (Android): the scrolled colour crosses processed too, alone or beside the rest colour.
    expect(
      toNativeScreenProps(
        {
          headerStyle: {
            backgroundColor: '#123456',
            scrolledBackgroundColor: '#abcdef',
          },
        },
        'system',
      ).headerStyle,
    ).toEqual({
      backgroundColor: processColor('#123456'),
      scrolledBackgroundColor: processColor('#abcdef'),
    });
    expect(
      toNativeScreenProps(
        {headerStyle: {scrolledBackgroundColor: '#abcdef'}},
        'system',
      ).headerStyle,
    ).toEqual({scrolledBackgroundColor: processColor('#abcdef')});
    expect(
      toNativeScreenProps(
        {headerStyle: {scrolledBorderColor: '#cccccc'}},
        'system',
      ).headerStyle,
    ).toEqual({scrolledBorderColor: processColor('#cccccc')});
    expect(toNativeScreenProps({}, 'system').headerStyle).toBeUndefined();
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    toNativeScreenProps(
      {
        headerRightItems: [
          {id: 'nameless', icon: {sf: 'star'}} as unknown as BarItem,
          {id: 'dot', label: 'Inbox', badgeIndicator: true},
        ],
      },
      'system',
    );
    expect(warn.mock.calls.map(call => String(call[0]))).toEqual([
      expect.stringContaining(
        '"nameless" has neither a label nor an accessibilityLabel',
      ),
      expect.stringContaining('"dot" shows a dot badge without a badgeLabel'),
    ]);
    warn.mockRestore();
  });

  it('a bar item hint reaches the host as accessibilityHint', () => {
    const system = toNativeScreenProps(
      {
        headerRightItems: [
          {
            id: 'history',
            icon: {sf: 'clock'},
            accessibilityLabel: 'History',
            accessibilityHint: 'Shows past conversations',
          },
        ],
      },
      'system',
    );
    expect(system.headerRightItems?.[0]).toMatchObject({
      id: 'history',
      accessibilityLabel: 'History',
      accessibilityHint: 'Shows past conversations',
    });
  });

  it("menu rows reach the menu onSelect — a bar item menu by its id, the title menu by ''", () => {
    const onSort = jest.fn();
    const onPlace = jest.fn();
    const options: StackOptions = {
      headerRightItems: [
        {
          type: 'menu',
          id: 'sort',
          label: 'Sort',
          menu: {items: [{id: 'name', title: 'Name'}], onSelect: onSort},
        },
      ],
      headerTitleMenu: {
        items: [{id: 'home', title: 'Home'}],
        onSelect: onPlace,
      },
    };
    findMenu(options, 'sort')?.onSelect?.('name');
    findMenu(options, '')?.onSelect?.('home');
    expect(onSort).toHaveBeenCalledWith('name');
    expect(onPlace).toHaveBeenCalledWith('home');
    expect(findMenu(options, 'missing')).toBeUndefined();
    expect(findMenu({}, '')).toBeUndefined();
  });

  it('merges leaving routes back where they were', () => {
    const entry = (key: string, active = true) => ({
      route: {key, name: key},
      descriptor: {} as never,
      active,
    });
    const merged = mergeEntries(
      [entry('a'), entry('b'), entry('c')],
      [entry('a'), entry('d')],
    );
    expect(merged.map(e => `${e.route.key}${e.active ? '' : '-'}`)).toEqual([
      'a',
      'b-',
      'c-',
      'd',
    ]);
  });
});

describe('header slots, modals through the presentation host, screen helpers, docked bar', () => {
  it('hosts headerTitle / headerLeft / headerRight React subtrees in the bar slots (system)', () => {
    const S = createStack<{Page: undefined}>();
    const tree = mount(
      <NavigationRoot>
        <S.Navigator render="system">
          <S.Screen
            name="Page"
            component={screen('Page')}
            options={{
              headerTitle: () => <Text>custom title</Text>,
              headerRight: () => <Text>right view</Text>,
            }}
          />
        </S.Navigator>
      </NavigationRoot>,
    );
    const title = tree.root.findAll(
      node => node.props.testID === 'astryx-header-slot:title',
    );
    expect(title.length).toBeGreaterThan(0);
    expect(JSON.stringify(tree.toJSON())).toContain('custom title');
    expect(
      tree.root.findAll(
        node => node.props.testID === 'astryx-header-slot:right',
      ).length,
    ).toBeGreaterThan(0);
    expect(
      tree.root.findAll(
        node => node.props.testID === 'astryx-header-slot:left',
      ),
    ).toHaveLength(0);
  });

  it('backPreview passes through to the native screen (Android shrink-and-reveal), absent when unset', () => {
    expect(
      toNativeScreenProps({backPreview: 'shrink'}, 'system').backPreview,
    ).toBe('shrink');
    expect(toNativeScreenProps({}, 'system').backPreview).toBeUndefined();
  });

  it('warns once that slide_from_bottom pushes with the default animation (never silently)', () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    expect(
      toNativeScreenProps({animation: 'slide_from_bottom'}, 'system').animation,
    ).toBe('default');
    toNativeScreenProps({animation: 'slide_from_bottom'}, 'system');
    expect(
      warn.mock.calls.filter(call =>
        String(call[0]).includes('slide_from_bottom'),
      ),
    ).toHaveLength(1);
    warn.mockRestore();
  });

  it("colorScheme: the stack host, the tabs host and a modal route take the theme's chrome appearance (dark when the page fill is dark: Gothic in light mode), with no app option", () => {
    const presented: Record<string, Record<string, unknown>> = {};
    function FakeHost(
      props: Record<string, unknown> & {children?: React.ReactNode},
    ) {
      presented.last = props;
      return <View>{props.children}</View>;
    }
    const host = {
      isAvailable: () => true,
      version: () => 1,
      supports: (kind: string) => kind === 'sheet',
      component: FakeHost,
    } as never;
    const S = createStack<Root>();
    const TT = createTabs<{HomeTab: undefined; Other: undefined}>();
    function HomeStack() {
      return (
        <S.Navigator>
          <S.Screen name="Main" component={Home} />
          <S.Screen
            name="Sheet"
            component={screen('Sheet')}
            options={{presentation: 'formSheet'}}
          />
        </S.Navigator>
      );
    }
    const app = (theme: 'gothic' | 'neutral', mode: 'light' | 'dark') =>
      themedElement(
        <PresentationHostProvider host={host}>
          <NavigationRoot>
            <TT.Navigator render="system">
              <TT.Screen name="HomeTab" component={HomeStack} />
              <TT.Screen name="Other" component={screen('Other')} />
            </TT.Navigator>
          </NavigationRoot>
        </PresentationHostProvider>,
        {theme, mode},
      );
    const tree = mount(app('gothic', 'light'));
    act(() => nav.Home!.navigate('Sheet'));
    const schemes = () => [
      hosts.tabs()?.colorScheme,
      hosts.stack()?.colorScheme,
      presented.last?.colorScheme,
    ];
    expect(schemes()).toEqual(['dark', 'dark', 'dark']);
    act(() =>
      tree.update(
        <React.StrictMode>{app('neutral', 'light')}</React.StrictMode>,
      ),
    );
    expect(schemes()).toEqual(['light', 'light', 'light']);
    act(() =>
      tree.update(
        <React.StrictMode>{app('neutral', 'dark')}</React.StrictMode>,
      ),
    );
    expect(schemes()).toEqual(['dark', 'dark', 'dark']);
    // Following the system (no mode): the bars follow it natively ('unspecified'; the sheet's 'system'), so a system
    // appearance flip reaches them in the same frame; Gothic still asks for dark on a light system.
    const systemApp = (theme: typeof gothicTheme) => (
      <AstryxProvider theme={theme}>
        <PresentationHostProvider host={host}>
          <NavigationRoot>
            <TT.Navigator render="system">
              <TT.Screen name="HomeTab" component={HomeStack} />
              <TT.Screen name="Other" component={screen('Other')} />
            </TT.Navigator>
          </NavigationRoot>
        </PresentationHostProvider>
      </AstryxProvider>
    );
    act(() =>
      tree.update(
        <React.StrictMode>{systemApp(neutralTheme)}</React.StrictMode>,
      ),
    );
    expect(schemes()).toEqual(['unspecified', 'unspecified', 'system']);
    act(() =>
      tree.update(
        <React.StrictMode>{systemApp(gothicTheme)}</React.StrictMode>,
      ),
    );
    expect(schemes()).toEqual(['dark', 'dark', 'dark']);
  });

  it("a full-screen presented route's own stack screen reads its top (window + bar) and fill: 'visible' uses it", () => {
    function FakeHost(
      props: Record<string, unknown> & {children?: React.ReactNode},
    ) {
      return <View testID="fake-presentation">{props.children}</View>;
    }
    const host = {
      isAvailable: () => true,
      version: () => 3,
      supports: () => true,
      component: FakeHost,
    } as never;
    const Outer = createStack<{Main: undefined; Viewer: undefined}>();
    const Inner = createStack<{Page: undefined}>();
    let pageKey = '';
    const tops: number[] = [];
    function Page({route}: ScreenProps) {
      pageKey = route.key;
      tops.push(useScreenInsets().top);
      return <ScreenScroll testID="presented-fill" fill="visible" />;
    }
    function ViewerStack() {
      return (
        <Inner.Navigator render="system">
          <Inner.Screen
            name="Page"
            component={Page}
            options={{title: 'Page'}}
          />
        </Inner.Navigator>
      );
    }
    const tree = mount(
      <PresentationHostProvider host={host}>
        <InsetsProvider insets={{top: 59, right: 0, bottom: 34, left: 0}}>
          <NavigationRoot>
            <Outer.Navigator render="system">
              <Outer.Screen name="Main" component={Home} />
              <Outer.Screen
                name="Viewer"
                component={ViewerStack}
                options={{presentation: 'fullScreenModal'}}
              />
            </Outer.Navigator>
          </NavigationRoot>
        </InsetsProvider>
      </PresentationHostProvider>,
    );
    act(() => nav.Home!.navigate('Viewer'));
    expect(pageKey).not.toBe('');
    // Before its host reports: the seed (window top plus the bar's estimate), never 0.
    expect(tops[tops.length - 1]).toBeGreaterThan(59);
    // The inner stack screen's host reports the presented controller's safe area (status bar + 57 pt bar).
    act(() =>
      hosts.screenInsets(pageKey, {top: 116, right: 0, bottom: 34, left: 0}),
    );
    expect(tops[tops.length - 1]).toBe(116);
    const original = Platform.OS;
    Object.defineProperty(Platform, 'OS', {value: 'ios', configurable: true});
    try {
      const scroll = tree.root.findAll(
        n =>
          n.props.testID === 'presented-fill' &&
          typeof n.props.nativeID === 'string' &&
          typeof n.props.onLayout === 'function',
      )[0]!;
      act(() =>
        scroll.props.onLayout({
          nativeEvent: {layout: {x: 0, y: 0, width: 393, height: 852}},
        }),
      );
      const again = tree.root.findAll(
        n =>
          n.props.testID === 'presented-fill' &&
          typeof n.props.nativeID === 'string',
      )[0]!;
      expect(
        StyleSheet.flatten(again.props.contentContainerStyle),
      ).toMatchObject({flexGrow: 0, minHeight: 852 - 116 - 34});
    } finally {
      Object.defineProperty(Platform, 'OS', {
        value: original,
        configurable: true,
      });
    }
  });

  it('a modal route presents through the native presentation host and stays until onDismissed; a swipe is a native removal; prevented → canDismiss false', () => {
    const presented: Record<string, Record<string, unknown>> = {};
    function FakeHost(
      props: Record<string, unknown> & {children?: React.ReactNode},
    ) {
      presented.last = props;
      return <View testID="fake-presentation">{props.children}</View>;
    }
    const host = {
      isAvailable: () => true,
      version: () => 1,
      supports: (kind: string) => kind === 'sheet',
      component: FakeHost,
    } as never;
    const ref = createNavigationRef<Root>();
    let guard = false;
    function SheetScreen({navigation}: ScreenProps) {
      nav.Sheet = navigation as AnyNav;
      usePreventRemove(guard, () => {});
      return <Text>sheet content</Text>;
    }
    const S = createStack<Root>();
    const render = () => (
      <PresentationHostProvider host={host}>
        <NavigationRoot ref={ref}>
          <S.Navigator>
            <S.Screen name="Main" component={Home} />
            <S.Screen
              name="Sheet"
              component={SheetScreen}
              options={{
                presentation: 'formSheet',
                sheetAllowedDetents: [0.5, 1],
                title: 'Sheet',
              }}
            />
          </S.Navigator>
        </NavigationRoot>
      </PresentationHostProvider>
    );
    const tree = mount(render());
    act(() => nav.Home!.navigate('Sheet'));
    expect(presented.last).toMatchObject({
      kind: 'sheet',
      isPresented: true,
      canDismiss: true,
      sheet: {tallest: 'large', selectedIndex: 1},
    });
    // A user swipe: removed without a veto.
    act(() => (presented.last!.onUserDismiss as (r: string) => void)('swipe'));
    expect(ref.getCurrentRoute()!.name).toBe('Main');
    // Leaving: still presented-false until the host reports it gone.
    expect(presented.last).toMatchObject({isPresented: false});
    expect(JSON.stringify(tree.toJSON())).toContain('sheet content');
    act(() => (presented.last!.onDismissed as () => void)());
    expect(JSON.stringify(tree.toJSON())).not.toContain('sheet content');
    // Prevented: the host may not dismiss it; an attempt asks the route.
    guard = true;
    act(() => nav.Home!.navigate('Sheet'));
    act(() => tree.update(<React.StrictMode>{render()}</React.StrictMode>));
    expect(presented.last).toMatchObject({
      isPresented: true,
      canDismiss: false,
    });
  });

  it("a presentation host gets statusBarStyle/statusBarHidden only from the route's own options, its group or setOptions, never the navigator's screenOptions (B57 over-media status bar)", () => {
    // The props of the presentation shown now (a leaving one renders isPresented false until the host reports it gone).
    let shown: Record<string, unknown> = {};
    function Recording(
      props: Record<string, unknown> & {children?: React.ReactNode},
    ) {
      if (props.isPresented === true) shown = props;
      return (
        <View testID={`fake-presentation:${String(props.kind)}`}>
          {props.children}
        </View>
      );
    }
    const host = {
      isAvailable: () => true,
      version: () => 3,
      supports: () => true,
      component: Recording,
    } as never;
    const M = createStack<{
      Main: undefined;
      Plain: undefined;
      Viewer: undefined;
      Grouped: undefined;
    }>();
    let plainNav: AnyNav | undefined;
    function Plain({navigation}: ScreenProps) {
      plainNav = navigation as AnyNav;
      return <Text>Plain content</Text>;
    }
    const ref = createNavigationRef();
    mount(
      <PresentationHostProvider host={host}>
        <NavigationRoot ref={ref}>
          {/* A theme default on every route, as the app's stackOptions(a) stamps it. */}
          <M.Navigator
            screenOptions={{statusBarStyle: 'dark', statusBarHidden: false}}>
            <M.Screen name="Main" component={screen('Main')} />
            <M.Screen
              name="Plain"
              component={Plain}
              options={{presentation: 'fullScreenModal'}}
            />
            <M.Screen
              name="Viewer"
              component={screen('Viewer')}
              options={{
                presentation: 'fullScreenModal',
                statusBarStyle: 'light',
                statusBarHidden: true,
              }}
            />
            {/* A group is the route set's own intent (React Navigation's modal idiom): it counts. */}
            <M.Group
              screenOptions={{
                presentation: 'fullScreenModal',
                statusBarStyle: 'light',
              }}>
              <M.Screen name="Grouped" component={screen('Grouped')} />
            </M.Group>
          </M.Navigator>
        </NavigationRoot>
      </PresentationHostProvider>,
    );
    const last = () => shown;
    // A route with no status bar of its own: the default never reaches the host (the shown screen answers).
    act(() => nav.Main!.navigate('Plain'));
    expect(last()).not.toHaveProperty('statusBarStyle');
    expect(last()).not.toHaveProperty('statusBarHidden');
    // Set by the route at run time: it does.
    act(() => plainNav!.setOptions({statusBarHidden: true}));
    expect(last()).toMatchObject({statusBarHidden: true});
    expect(last()).not.toHaveProperty('statusBarStyle');
    act(() => plainNav!.goBack());
    // A route whose own options set them: the host gets the route's values, not the defaults.
    act(() => nav.Main!.navigate('Viewer'));
    expect(last()).toMatchObject({
      statusBarStyle: 'light',
      statusBarHidden: true,
    });
    act(() => nav.Viewer!.goBack());
    act(() => nav.Main!.navigate('Grouped'));
    expect(last()).toMatchObject({statusBarStyle: 'light'});
    expect(last()).not.toHaveProperty('statusBarHidden');
  });

  it("setOptions({statusBarStyle}) on a full-screen modal's inner stack screen reaches that screen, also when the value equals the navigator default (S2: static 'light', runtime 'dark')", () => {
    let shown: Record<string, unknown> = {};
    function Recording(
      props: Record<string, unknown> & {children?: React.ReactNode},
    ) {
      if (props.isPresented === true) shown = props;
      return <View testID="fake-presentation">{props.children}</View>;
    }
    const host = {
      isAvailable: () => true,
      version: () => 4,
      supports: () => true,
      component: Recording,
    } as never;
    const Outer = createStack<{Main: undefined; Bars: undefined}>();
    const Inner = createStack<{BarsRoot: undefined}>();
    let innerNav: AnyNav | undefined;
    let innerKey = '';
    function BarsRoot({navigation, route}: ScreenProps) {
      innerNav = navigation as AnyNav;
      innerKey = route.key;
      return <Text>bars</Text>;
    }
    function BarsModal() {
      return (
        // The theme default, as stackOptions(a) gives it in the light appearance.
        <Inner.Navigator
          render="system"
          screenOptions={{statusBarStyle: 'dark'}}>
          <Inner.Screen
            name="BarsRoot"
            component={BarsRoot}
            options={{title: 'Bars in modal', statusBarStyle: 'light'}}
          />
        </Inner.Navigator>
      );
    }
    mount(
      <PresentationHostProvider host={host}>
        <NavigationRoot>
          <Outer.Navigator render="system">
            <Outer.Screen name="Main" component={Home} />
            <Outer.Screen
              name="Bars"
              component={BarsModal}
              options={{presentation: 'fullScreenModal'}}
            />
          </Outer.Navigator>
        </NavigationRoot>
      </PresentationHostProvider>,
    );
    act(() => nav.Home!.navigate('Bars'));
    expect(hosts.stackScreen(innerKey)).toMatchObject({
      statusBarStyle: 'light',
    });
    // The route asked for no status bar: the presentation forwards to the shown screen.
    expect(shown).not.toHaveProperty('statusBarStyle');
    act(() =>
      innerNav!.setOptions({
        headerShown: true,
        statusBarHidden: false,
        autoHideHomeIndicator: false,
        statusBarStyle: 'dark',
      }),
    );
    expect(hosts.stackScreen(innerKey)).toMatchObject({statusBarStyle: 'dark'});
    act(() => innerNav!.setOptions({statusBarStyle: 'light'}));
    expect(hosts.stackScreen(innerKey)).toMatchObject({
      statusBarStyle: 'light',
    });
    act(() => innerNav!.setOptions({statusBarStyle: 'dark'}));
    expect(hosts.stackScreen(innerKey)).toMatchObject({statusBarStyle: 'dark'});
    expect(shown).not.toHaveProperty('statusBarStyle');
  });

  it('modal presentations map onto the host kinds (modal → pageSheet, fullScreenModal → fullScreen, transparentModal → overFullScreen, formSheet → the detent sheet), each inside its presenting screen', () => {
    // One kind per route here, so the last props per kind name the route.
    const byKind: Record<string, Record<string, unknown>> = {};
    function FakeHost(
      props: Record<string, unknown> & {children?: React.ReactNode},
    ) {
      byKind[String(props.kind)] = props;
      return (
        <View testID={`fake-presentation:${String(props.kind)}`}>
          {props.children}
        </View>
      );
    }
    const host = {
      isAvailable: () => true,
      version: () => 2,
      supports: () => true,
      component: FakeHost,
    } as never;
    const M = createStack<{
      Main: undefined;
      Page: undefined;
      Cover: undefined;
      Over: undefined;
      Form: undefined;
    }>();
    const ref = createNavigationRef();
    const routed = (name: string) =>
      function Routed({navigation}: ScreenProps) {
        nav[name] = navigation as AnyNav;
        return <Text>{`${name} content`}</Text>;
      };
    const tree = mount(
      <PresentationHostProvider host={host}>
        <NavigationRoot ref={ref}>
          <M.Navigator>
            <M.Screen name="Main" component={routed('Main')} />
            <M.Screen
              name="Page"
              component={routed('Page')}
              options={{presentation: 'modal'}}
            />
            <M.Screen
              name="Cover"
              component={routed('Cover')}
              options={{
                presentation: 'fullScreenModal',
                gestureEnabled: false,
                animation: 'fade',
              }}
            />
            <M.Screen
              name="Over"
              component={routed('Over')}
              options={{presentation: 'transparentModal', animation: 'none'}}
            />
            <M.Screen
              name="Form"
              component={routed('Form')}
              options={{
                presentation: 'formSheet',
                sheetAllowedDetents: [0.5, 1],
              }}
            />
          </M.Navigator>
        </NavigationRoot>
      </PresentationHostProvider>,
    );
    act(() => nav.Main!.navigate('Page'));
    act(() => nav.Page!.navigate('Cover'));
    act(() => nav.Cover!.navigate('Over'));
    act(() => nav.Over!.navigate('Form'));
    const text = (props: Record<string, unknown> | undefined) => {
      const node = tree.root.findAll(
        found =>
          found.props.testID === `fake-presentation:${String(props?.kind)}`,
      )[0];
      return node === undefined
        ? ''
        : node
            .findAll(found => typeof found.props.children === 'string')
            .map(found => found.props.children as string)
            .join('|');
    };
    expect(byKind.pageSheet).toMatchObject({
      isPresented: true,
      isModal: true,
      canDismiss: true,
      animation: 'default',
    });
    expect(byKind.pageSheet!.sheet).toBeUndefined();
    expect(text(byKind.pageSheet)).toContain('Page content');
    // gestureEnabled: false → no swipe (the escape then goes back through the router).
    // animation passes to the host: fade → cross-dissolve, none → no animation (a viewer drawing its own entrance).
    expect(byKind.fullScreen).toMatchObject({
      canDismiss: false,
      animation: 'fade',
    });
    expect(text(byKind.fullScreen)).toContain('Cover content');
    expect(byKind.overFullScreen).toMatchObject({
      canDismiss: true,
      animation: 'none',
    });
    expect(text(byKind.overFullScreen)).toContain('Over content');
    expect(byKind.sheet).toMatchObject({
      sheet: {tallest: 'large', selectedIndex: 1},
    });
    expect(text(byKind.sheet)).toContain('Form content');
    // Every modal renders inside the screen that presented it (the top card when it first appeared).
    const mainKey = ref.getRootState()!.routes[0]!.key;
    const main = tree.root.findAll(
      node => node.props.testID === `astryx-stack-screen:${mainKey}`,
    )[0]!;
    expect(
      main.findAll(node =>
        String(node.props.testID).startsWith('fake-presentation:'),
      ).length,
    ).toBeGreaterThanOrEqual(4);
  });

  it('an older host (no page or full-screen kinds) presents those routes as the large sheet, with one warning naming the revision', () => {
    const presented: Record<string, unknown>[] = [];
    function FakeHost(
      props: Record<string, unknown> & {children?: React.ReactNode},
    ) {
      presented.push(props);
      return <View>{props.children}</View>;
    }
    const host = {
      isAvailable: () => true,
      version: () => 1,
      supports: (kind: string) => kind === 'sheet',
      component: FakeHost,
    } as never;
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const M = createStack<{Main: undefined; Cover: undefined}>();
    mount(
      <PresentationHostProvider host={host}>
        <NavigationRoot>
          <M.Navigator>
            <M.Screen name="Main" component={screen('Main')} />
            <M.Screen
              name="Cover"
              component={screen('Cover')}
              options={{presentation: 'fullScreenModal'}}
            />
          </M.Navigator>
        </NavigationRoot>
      </PresentationHostProvider>,
    );
    act(() => nav.Main!.navigate('Cover'));
    expect(presented[presented.length - 1]).toMatchObject({
      kind: 'sheet',
      sheet: {tallest: 'large', heights: [expect.any(Number)]},
    });
    act(() => nav.Cover!.goBack());
    act(() => nav.Main!.navigate('Cover'));
    const warnings = warn.mock.calls.filter(call =>
      String(call[0]).includes("'fullScreenModal'"),
    );
    expect(warnings).toHaveLength(1);
    expect(String(warnings[0]![0])).toMatch(
      /revision 2; this binary's is unknown/,
    );
    warn.mockRestore();
  });

  it('gestureEnabled: false on a modal route: a resisted swipe keeps the route, the refused escape leaves through the router', () => {
    let last: Record<string, unknown> = {};
    function FakeHost(
      props: Record<string, unknown> & {children?: React.ReactNode},
    ) {
      last = props;
      return <View>{props.children}</View>;
    }
    const host = {
      isAvailable: () => true,
      version: () => 2,
      supports: () => true,
      component: FakeHost,
    } as never;
    const M = createStack<{Main: undefined; Page: undefined}>();
    const ref = createNavigationRef();
    mount(
      <PresentationHostProvider host={host}>
        <NavigationRoot ref={ref}>
          <M.Navigator>
            <M.Screen name="Main" component={screen('Main')} />
            <M.Screen
              name="Page"
              component={screen('Page')}
              options={{presentation: 'modal', gestureEnabled: false}}
            />
          </M.Navigator>
        </NavigationRoot>
      </PresentationHostProvider>,
    );
    act(() => nav.Main!.navigate('Page'));
    expect(last).toMatchObject({
      kind: 'pageSheet',
      canDismiss: false,
      isPresented: true,
    });
    act(() =>
      (last.onDismissAttempt as (event: {reason: string}) => void)({
        reason: 'swipe',
      }),
    );
    expect(ref.getCurrentRoute()!.name).toBe('Page');
    expect(last).toMatchObject({isPresented: true});
    act(() =>
      (last.onDismissAttempt as (event: {reason: string}) => void)({
        reason: 'escape',
      }),
    );
    expect(ref.getCurrentRoute()!.name).toBe('Main');
    expect(last).toMatchObject({isPresented: false});
  });

  it('drawn fallback (no native host): gestureEnabled: false ignores a swipe or scrim attempt; escape and back still leave; a prevented route asks', () => {
    const M = createStack<{
      Main: undefined;
      Page: undefined;
      Guarded: undefined;
    }>();
    const ref = createNavigationRef();
    let asked = 0;
    function GuardedRoute() {
      usePreventRemove(true, () => {
        asked += 1;
      });
      return <Text>guarded</Text>;
    }
    let tree: ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(
        themedElement(
          <NavigationRoot ref={ref}>
            <M.Navigator>
              <M.Screen name="Main" component={screen('Main')} />
              <M.Screen
                name="Page"
                component={screen('Page')}
                options={{presentation: 'modal', gestureEnabled: false}}
              />
              <M.Screen
                name="Guarded"
                component={GuardedRoute}
                options={{presentation: 'modal'}}
              />
            </M.Navigator>
          </NavigationRoot>,
        ),
      );
    });
    const sheet = () =>
      tree!.root.findAll(
        node =>
          typeof node.props.onDismissAttempt === 'function' &&
          node.props.purpose !== undefined,
      )[0]!;
    act(() => nav.Main!.navigate('Page'));
    expect(sheet().props.purpose).toBe('form');
    act(() => sheet().props.onDismissAttempt({reason: 'swipe'}));
    act(() => sheet().props.onDismissAttempt({reason: 'scrim'}));
    expect(ref.getCurrentRoute()!.name).toBe('Page');
    act(() => sheet().props.onDismissAttempt({reason: 'back'}));
    expect(ref.getCurrentRoute()!.name).toBe('Main');
    act(() => nav.Main!.navigate('Page'));
    act(() =>
      tree!.root
        .findAll(
          node =>
            typeof node.props.onDismissAttempt === 'function' &&
            node.props.purpose !== undefined &&
            node.props.isOpen === true,
        )[0]!
        .props.onDismissAttempt({reason: 'escape'}),
    );
    expect(ref.getCurrentRoute()!.name).toBe('Main');
    act(() => jest.advanceTimersByTime(1000));
    act(() => nav.Main!.navigate('Guarded'));
    const guarded = tree!.root.findAll(
      node =>
        typeof node.props.onDismissAttempt === 'function' &&
        node.props.purpose === 'required',
    )[0]!;
    act(() => guarded.props.onDismissAttempt({reason: 'swipe'}));
    expect(asked).toBe(1);
    expect(ref.getCurrentRoute()!.name).toBe('Guarded');
    act(() => tree!.unmount());
  });

  it('the escape on a prevented modal route asks the route: the host reports onDismissAttempt, the router keeps the route and calls onPrevented', () => {
    let last: Record<string, unknown> = {};
    function FakeHost(
      props: Record<string, unknown> & {children?: React.ReactNode},
    ) {
      last = props;
      return <View>{props.children}</View>;
    }
    const host = {
      isAvailable: () => true,
      version: () => 2,
      supports: () => true,
      component: FakeHost,
    } as never;
    let asked = 0;
    function Guarded({navigation}: ScreenProps) {
      nav.Guarded = navigation as AnyNav;
      usePreventRemove(true, () => {
        asked += 1;
      });
      return <Text>guarded</Text>;
    }
    const M = createStack<{Main: undefined; Guarded: undefined}>();
    const ref = createNavigationRef();
    mount(
      <PresentationHostProvider host={host}>
        <NavigationRoot ref={ref}>
          <M.Navigator>
            <M.Screen name="Main" component={screen('Main')} />
            <M.Screen
              name="Guarded"
              component={Guarded}
              options={{presentation: 'fullScreenModal'}}
            />
          </M.Navigator>
        </NavigationRoot>
      </PresentationHostProvider>,
    );
    act(() => nav.Main!.navigate('Guarded'));
    expect(last).toMatchObject({kind: 'fullScreen', canDismiss: false});
    act(() =>
      (last.onDismissAttempt as (event: {reason: string}) => void)({
        reason: 'escape',
      }),
    );
    expect(asked).toBe(1);
    act(() =>
      (last.onDismissAttempt as (event: {reason: string}) => void)({
        reason: 'swipe',
      }),
    );
    expect(asked).toBe(2);
    expect(ref.getCurrentRoute()!.name).toBe('Guarded');
  });

  it("useContentWidth inside a natively presented sheet starts from the sheet's measured width (an iPad form sheet)", () => {
    const presentation = mockPresentationHost();
    try {
      type Pages = {Main: undefined; Sheet: undefined};
      const ref = createNavigationRef<Pages>();
      let width = -1;
      function Main() {
        return <Text>main</Text>;
      }
      function SheetScreen() {
        width = useContentWidth();
        return null;
      }
      const S = createStack<Pages>();
      const tree = mount(
        <NativePresentationProvider>
          <NavigationRoot ref={ref}>
            <S.Navigator>
              <S.Screen name="Main" component={Main} />
              <S.Screen
                name="Sheet"
                component={SheetScreen}
                options={{presentation: 'formSheet'}}
              />
            </S.Navigator>
          </NavigationRoot>
        </NativePresentationProvider>,
      );
      act(() => ref.navigate('Sheet'));
      const key = ref.getCurrentRoute()!.key;
      const content = tree.root.findAll(
        node =>
          node.props.testID === `astryx-modal-content:${key}` &&
          typeof node.props.onLayout === 'function',
      )[0]!;
      act(() =>
        content.props.onLayout({
          nativeEvent: {layout: {x: 0, y: 0, width: 540, height: 620}},
        }),
      );
      expect(width).toBe(540);
    } finally {
      presentation.restore();
    }
  });

  it("a formSheet route's own contentStyle fills the natively presented sheet at both detents (a full-size page view); with none a transparent page keeps the platform material, even under a navigator-wide page fill; a later contentStyle never remounts the content", () => {
    const presentation = mockPresentationHost();
    try {
      type Pages = {
        Main: undefined;
        Medium: undefined;
        Large: undefined;
        Material: undefined;
      };
      const ref = createNavigationRef<Pages>();
      let materialMounts = 0;
      let materialNavigation:
        {setOptions: (options: Partial<StackOptions>) => void} | undefined;
      function MaterialScreen({navigation}: ScreenProps) {
        materialNavigation = navigation as unknown as {
          setOptions: (options: Partial<StackOptions>) => void;
        };
        React.useEffect(() => {
          materialMounts += 1;
        }, []);
        return <Text>glass</Text>;
      }
      const S = createStack<Pages>();
      const tree = mount(
        <NativePresentationProvider>
          <NavigationRoot ref={ref}>
            <S.Navigator
              screenOptions={{contentStyle: {backgroundColor: '#eeeeee'}}}>
              <S.Screen name="Main" component={() => <Text>main</Text>} />
              <S.Screen
                name="Medium"
                component={() => <Text>placed</Text>}
                options={{
                  presentation: 'formSheet',
                  sheetAllowedDetents: [0.5, 1],
                  sheetInitialDetentIndex: 0,
                  contentStyle: {backgroundColor: '#123456'},
                }}
              />
              <S.Screen
                name="Large"
                component={() => <Text>placed</Text>}
                options={{
                  presentation: 'formSheet',
                  sheetAllowedDetents: [0.5, 1],
                  sheetInitialDetentIndex: 1,
                  contentStyle: {backgroundColor: '#123456'},
                }}
              />
              <S.Screen
                name="Material"
                component={MaterialScreen}
                options={{
                  presentation: 'formSheet',
                  sheetAllowedDetents: [0.5, 1],
                }}
              />
            </S.Navigator>
          </NavigationRoot>
        </NativePresentationProvider>,
      );
      const page = (key: string) =>
        tree.root.findAll(
          node =>
            node.props.testID === `astryx-modal-page:${key}` &&
            typeof node.type === 'string',
        );
      for (const detent of ['Medium', 'Large'] as const) {
        act(() => ref.navigate(detent));
        const filled = ref.getCurrentRoute()!.key;
        const view = page(filled)[0]!;
        const style = StyleSheet.flatten(view.props.style) as {
          flex?: number;
          backgroundColor?: string;
        };
        expect([detent, style.flex, style.backgroundColor]).toEqual([
          detent,
          1,
          '#123456',
        ]);
        // The route's content renders inside it.
        expect(
          view.findAll(node => node.props.children === 'placed').length,
        ).toBeGreaterThan(0);
        act(() => ref.goBack());
      }
      act(() => ref.navigate('Material'));
      const material = ref.getCurrentRoute()!.key;
      // A transparent page view: nothing painted, the material shows.
      expect(
        (
          StyleSheet.flatten(page(material)[0]!.props.style) as {
            backgroundColor?: string;
          }
        ).backgroundColor,
      ).toBeUndefined();
      expect(JSON.stringify(tree.toJSON())).toContain('glass');
      // A contentStyle set later (setOptions) restyles the same page: the route's content is not remounted (its mount
      // effect does not run again; StrictMode's double mount at first render is counted before).
      const mountsBefore = materialMounts;
      expect(mountsBefore).toBeGreaterThan(0);
      act(() =>
        materialNavigation!.setOptions({
          contentStyle: {backgroundColor: '#654321'},
        }),
      );
      expect(
        (
          StyleSheet.flatten(page(material)[0]!.props.style) as {
            backgroundColor?: string;
          }
        ).backgroundColor,
      ).toBe('#654321');
      expect(materialMounts).toBe(mountsBefore);
    } finally {
      presentation.restore();
    }
  });

  it("/testing's mockPresentationHost: the native host's stand-in presents a modal route in its presenter's tree and reports it gone once removed", () => {
    const presentation = mockPresentationHost();
    try {
      const ref = createNavigationRef<Root>();
      const Ctx = React.createContext('none');
      function SheetScreen({navigation}: ScreenProps) {
        nav.Sheet = navigation as AnyNav;
        return <Text>{`sheet sees ${React.useContext(Ctx)}`}</Text>;
      }
      const S = createStack<Root>();
      const tree = mount(
        <NativePresentationProvider>
          <NavigationRoot ref={ref}>
            <Ctx.Provider value="the app's context">
              <S.Navigator>
                <S.Screen name="Main" component={Home} />
                <S.Screen
                  name="Sheet"
                  component={SheetScreen}
                  options={{presentation: 'formSheet'}}
                />
              </S.Navigator>
            </Ctx.Provider>
          </NavigationRoot>
        </NativePresentationProvider>,
      );
      act(() => nav.Home!.navigate('Sheet'));
      expect(presentation.presented()).toHaveLength(1);
      expect(presentation.presented()[0]).toMatchObject({
        kind: 'sheet',
        isPresented: true,
      });
      // In place, under the app's own providers (a drawn fallback would render in a shared modal outside them).
      expect(JSON.stringify(tree.toJSON())).toContain(
        "sheet sees the app's context",
      );
      // The user swipes it away: the route goes, and the stand-in reports the sheet gone at once.
      act(() => presentation.userDismiss());
      expect(ref.getCurrentRoute()!.name).toBe('Main');
      expect(presentation.presented()).toHaveLength(0);
      expect(JSON.stringify(tree.toJSON())).not.toContain('sheet sees');
    } finally {
      presentation.restore();
    }
  });

  it('mockPresentationHost presents a route as its kind, falls back to the detent sheet for a kind left out, and reports a refused escape', () => {
    const presentation = mockPresentationHost({kinds: ['sheet', 'fullScreen']});
    try {
      const ref = createNavigationRef<{
        Main: undefined;
        Full: undefined;
        Page: undefined;
      }>();
      let asked = 0;
      function Guarded() {
        usePreventRemove(true, () => {
          asked += 1;
        });
        return <Text>full</Text>;
      }
      const S = createStack<{
        Main: undefined;
        Full: undefined;
        Page: undefined;
      }>();
      mount(
        <NativePresentationProvider>
          <NavigationRoot ref={ref}>
            <S.Navigator>
              <S.Screen name="Main" component={screen('Main')} />
              <S.Screen
                name="Full"
                component={Guarded}
                options={{presentation: 'fullScreenModal'}}
              />
              <S.Screen
                name="Page"
                component={screen('Page')}
                options={{presentation: 'modal'}}
              />
            </S.Navigator>
          </NavigationRoot>
        </NativePresentationProvider>,
      );
      act(() => nav.Main!.navigate('Full'));
      expect(presentation.presented()[0]).toMatchObject({
        kind: 'fullScreen',
        canDismiss: false,
      });
      act(() => presentation.dismissAttempt(undefined, 'escape'));
      expect(asked).toBe(1);
      expect(ref.getCurrentRoute()!.name).toBe('Full');
      // `pageSheet` is not in the set: the modal route presents as the detent sheet, as on a host that lacks it.
      const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
      act(() => ref.dispatch({type: 'PUSH', payload: {name: 'Page'}} as never));
      warn.mockRestore();
      expect(presentation.presented().map(props => props.kind)).toEqual([
        'fullScreen',
        'sheet',
      ]);
    } finally {
      presentation.restore();
    }
  });

  it('ScreenView sets options from the screen; useDockedBar gives tabs a bottomAccessory', () => {
    const ref = createNavigationRef<Root>();
    function Page() {
      return (
        <ScreenView options={{title: 'From inside'}}>
          <Text>page</Text>
        </ScreenView>
      );
    }
    const S = createStack<{Page: undefined}>();
    mount(
      themedElement(
        <NavigationRoot ref={ref}>
          <S.Navigator>
            <S.Screen name="Page" component={Page} />
          </S.Navigator>
        </NavigationRoot>,
      ),
    );
    expect(ref.getCurrentOptions()).toMatchObject({title: 'From inside'});
    let options: ReturnType<typeof useDockedBar> | undefined;
    const renderPlayer = () => <Text>now playing</Text>;
    function Probe() {
      options = useDockedBar({label: 'Player', render: renderPlayer});
      return null;
    }
    mount(themedElement(<Probe />));
    expect(typeof options!.tabOptions.bottomAccessory).toBe('function');
  });
});

describe("a drawn tab screen's focus under a system stack (an app's Main: drawn tabs with screenLayout and its own bar; Android back)", () => {
  function shape(os: 'ios' | 'android', startSignedIn: boolean) {
    const original = Platform.OS;
    Object.defineProperty(Platform, 'OS', {value: os, configurable: true});
    try {
      const Outer = createStack<{
        SignIn: undefined;
        Main: undefined;
        Viewer: undefined;
      }>();
      const Inner = createTabs<{
        LibraryTab: undefined;
        ActivityTab: undefined;
      }>();
      const seen: {hook: boolean[]; nav: boolean[]; focusEffects: number} = {
        hook: [],
        nav: [],
        focusEffects: 0,
      };
      function Library({navigation}: ScreenProps) {
        seen.hook.push(useIsFocused());
        seen.nav.push(navigation.isFocused());
        useFocusEffect(
          React.useCallback(() => {
            seen.focusEffects += 1;
          }, []),
        );
        return <Text>library</Text>;
      }
      const Layout = ({children}: {children: React.ReactElement}) => (
        <>{children}</>
      );
      const bar = (props: TabBarProps) => (
        <Text testID="app-bar">{props.state.routes.length}</Text>
      );
      function Main() {
        return (
          <View style={{flex: 1}}>
            <Inner.Navigator render="drawn" screenLayout={Layout} tabBar={bar}>
              <Inner.Screen
                name="LibraryTab"
                component={Library}
                options={{title: 'Library'}}
              />
              <Inner.Screen
                name="ActivityTab"
                component={screen('Activity')}
                options={{title: 'Activity'}}
              />
            </Inner.Navigator>
          </View>
        );
      }
      let signIn: ((value: boolean) => void) | undefined;
      function App() {
        const [signedIn, set] = React.useState(startSignedIn);
        signIn = set;
        return (
          <NavigationRoot>
            <Outer.Navigator render="system">
              {signedIn ? (
                <>
                  <Outer.Screen
                    name="Main"
                    component={Main}
                    options={{headerShown: false, title: 'Library'}}
                  />
                  <Outer.Screen
                    name="Viewer"
                    component={screen('Viewer')}
                    options={{headerShown: false}}
                  />
                </>
              ) : (
                <Outer.Screen
                  name="SignIn"
                  component={screen('SignIn')}
                  options={{headerShown: false}}
                />
              )}
            </Outer.Navigator>
          </NavigationRoot>
        );
      }
      // Without StrictMode, as a release build runs: its double-invoked effects would write the tabs' state a second time,
      // after the stack's own write, and hide a lost first write.
      act(() => {
        renderer.create(<App />);
      });
      if (!startSignedIn) act(() => signIn!(true));
      return seen;
    } finally {
      Object.defineProperty(Platform, 'OS', {
        value: original,
        configurable: true,
      });
    }
  }

  it.each([
    ['ios', true],
    ['android', true],
    ['ios', false],
    ['android', false],
  ] as const)(
    '%s (signed in at launch: %s): the Library tab reads focused, from useIsFocused and from its navigation',
    (os, signedIn) => {
      const seen = shape(os, signedIn);
      expect(seen.hook[seen.hook.length - 1]).toBe(true);
      expect(seen.nav[seen.nav.length - 1]).toBe(true);
      expect(seen.focusEffects).toBeGreaterThanOrEqual(1);
    },
  );
});

describe("a nested navigator mounting as its parent's screens switch reads focused, for every nesting (no StrictMode)", () => {
  /** Mounts `app` without StrictMode (a release build's single effect pass), flips `ready`, and returns the inner screen's last focus. */
  function run(
    build: (
      Inner: () => React.JSX.Element,
      ready: boolean,
    ) => React.JSX.Element,
  ): {hook: boolean; nav: boolean} {
    const seen = {hook: false, nav: false};
    function Inner({navigation}: ScreenProps) {
      seen.hook = useIsFocused();
      seen.nav = navigation.isFocused();
      return <Text>inner</Text>;
    }
    let flip: ((value: boolean) => void) | undefined;
    function App() {
      const [ready, set] = React.useState(false);
      flip = set;
      return (
        <NavigationRoot>
          {build(Inner as unknown as () => React.JSX.Element, ready)}
        </NavigationRoot>
      );
    }
    act(() => {
      renderer.create(<App />);
    });
    act(() => flip!(true));
    return seen;
  }

  it('a stack inside a tab whose tabs switch (stack in tabs)', () => {
    const T = createTabs<{Basic: undefined; Admin: undefined}>();
    const S = createStack<{Home: undefined}>();
    expect(
      run((Inner, ready) => {
        const AdminStack = () => (
          <S.Navigator render="system">
            <S.Screen name="Home" component={Inner} />
          </S.Navigator>
        );
        return (
          <T.Navigator render="drawn">
            {ready ? (
              <T.Screen name="Admin" component={AdminStack} />
            ) : (
              <T.Screen name="Basic" component={screen('Basic')} />
            )}
          </T.Navigator>
        );
      }),
    ).toEqual({hook: true, nav: true});
  });

  it('a stack inside a stack whose screens switch (stack in stack)', () => {
    const Outer = createStack<{SignIn: undefined; Main: undefined}>();
    const S = createStack<{Home: undefined}>();
    expect(
      run((Inner, ready) => {
        const MainStack = () => (
          <S.Navigator render="system">
            <S.Screen name="Home" component={Inner} />
          </S.Navigator>
        );
        return (
          <Outer.Navigator render="system">
            {ready ? (
              <Outer.Screen
                name="Main"
                component={MainStack}
                options={{headerShown: false}}
              />
            ) : (
              <Outer.Screen name="SignIn" component={screen('SignIn')} />
            )}
          </Outer.Navigator>
        );
      }),
    ).toEqual({hook: true, nav: true});
  });

  it('a stack inside tabs inside a stack whose screens switch (both nested navigators mount in that commit)', () => {
    const Outer = createStack<{SignIn: undefined; Main: undefined}>();
    const T = createTabs<{LibraryTab: undefined; ActivityTab: undefined}>();
    const S = createStack<{Home: undefined}>();
    expect(
      run((Inner, ready) => {
        const LibraryStack = () => (
          <S.Navigator render="system">
            <S.Screen name="Home" component={Inner} />
          </S.Navigator>
        );
        const Main = () => (
          <T.Navigator render="drawn">
            <T.Screen name="LibraryTab" component={LibraryStack} />
            <T.Screen name="ActivityTab" component={screen('Activity')} />
          </T.Navigator>
        );
        return (
          <Outer.Navigator render="system">
            {ready ? (
              <Outer.Screen
                name="Main"
                component={Main}
                options={{headerShown: false}}
              />
            ) : (
              <Outer.Screen name="SignIn" component={screen('SignIn')} />
            )}
          </Outer.Navigator>
        );
      }),
    ).toEqual({hook: true, nav: true});
  });
});

describe("getParent() from a nested navigator's screen inside a presented route", () => {
  function run(presented: boolean, strict: boolean) {
    const presentation = presented ? mockPresentationHost() : null;
    try {
      const Outer = createStack<{Main: undefined; Address: undefined}>();
      const Inner = createStack<{Form: undefined}>();
      const seen: {
        render: unknown[];
        effect: unknown[];
        byId: unknown[];
        outerNav?: unknown;
      } = {render: [], effect: [], byId: []};
      function MainScreen({navigation}: ScreenProps) {
        seen.outerNav = navigation;
        return <Text>main</Text>;
      }
      let addressNav: AnyNav | undefined;
      function AddressStack({navigation}: ScreenProps) {
        addressNav = navigation as AnyNav;
        return (
          <Inner.Navigator id="address">
            <Inner.Screen name="Form" component={Form} />
          </Inner.Navigator>
        );
      }
      function Form({navigation}: ScreenProps) {
        seen.render.push(navigation.getParent());
        seen.byId.push(navigation.getParent('root'));
        React.useEffect(() => {
          seen.effect.push(navigation.getParent());
        }, [navigation]);
        return <Text>form</Text>;
      }
      const app = (
        <NavigationRoot>
          <Outer.Navigator id="root">
            <Outer.Screen name="Main" component={MainScreen} />
            <Outer.Screen
              name="Address"
              component={AddressStack}
              options={{presentation: 'formSheet'}}
            />
          </Outer.Navigator>
        </NavigationRoot>
      );
      const element = presented ? (
        <NativePresentationProvider>{app}</NativePresentationProvider>
      ) : (
        app
      );
      // Unmounted at the end: a drawn sheet left up would keep hosting the shared sheet window for the next test.
      let tree: ReactTestRenderer | undefined;
      if (strict) tree = mount(element);
      else
        act(() => {
          tree = renderer.create(element);
        });
      act(() => (seen.outerNav as AnyNav).navigate('Address'));
      act(() => tree?.unmount());
      return {seen, addressNav: addressNav!};
    } finally {
      presentation?.restore();
    }
  }

  it.each([
    ['natively presented', true, true],
    ['natively presented, no StrictMode', true, false],
    ['drawn modal fallback, no StrictMode', false, false],
    // No drawn + StrictMode case: the drawn sheet logs React's findNodeHandle StrictMode deprecation (the test guard
    // fails on it). Add it back when the drawn sheet stops using findNodeHandle.
  ] as const)(
    "%s: getParent() is the presented route's navigation (in render and in effects), getParent(id) walks up",
    (_label, presented, strict) => {
      const {seen, addressNav} = run(presented, strict);
      expect(seen.render.length).toBeGreaterThan(0);
      for (const value of seen.render) expect(value).toBe(addressNav);
      expect(seen.effect[seen.effect.length - 1]).toBe(addressNav);
      for (const value of seen.byId) expect(value).toBe(addressNav);
    },
  );
});

const ViewerMain = screen('ViewerMain');
const InnerStart = screen('InnerStart');
const ViewerPage = screen('ViewerPage');

describe('Android full-screen presentations without a native host', () => {
  function presentOn(
    os: 'ios' | 'android',
    presentation: 'fullScreenModal' | 'transparentModal' | 'formSheet',
  ) {
    const original = Platform.OS;
    Object.defineProperty(Platform, 'OS', {value: os, configurable: true});
    try {
      const ref = createNavigationRef<{Main: undefined; Viewer: undefined}>();
      const S = createStack<{Main: undefined; Viewer: undefined}>();
      // Without StrictMode: the drawn sheet logs React's findNodeHandle StrictMode deprecation.
      const tree = mountLoose(
        <NavigationRoot ref={ref}>
          <S.Navigator>
            <S.Screen name="Main" component={ViewerMain} />
            <S.Screen
              name="Viewer"
              component={ViewerPage}
              options={{presentation, headerShown: false}}
            />
          </S.Navigator>
        </NavigationRoot>,
      );
      act(() => ref.navigate('Viewer'));
      return {
        tree,
        ref,
        restore: () =>
          Object.defineProperty(Platform, 'OS', {
            value: original,
            configurable: true,
          }),
      };
    } catch (error) {
      Object.defineProperty(Platform, 'OS', {
        value: original,
        configurable: true,
      });
      throw error;
    }
  }

  it('fullScreenModal: a full-screen window (no drawn sheet, no grabber), edge to edge with the page fill; back goes back through the router', () => {
    const {tree, ref, restore} = presentOn('android', 'fullScreenModal');
    try {
      expect(tree.root.findAllByType(BottomSheet)).toHaveLength(0);
      const modal = tree.root.findAllByType(WindowWithoutClaim)[0]!;
      expect(modal.props).toMatchObject({
        visible: true,
        animationType: 'slide',
      });
      // React Native's Modal host view, as its Modal opens it on Android (transparent, edge to edge), without its start claim.
      const window = modal.findAll(
        node => typeof node.type === 'string' && node.props.visible === true,
      )[0]!;
      expect(window.props).toMatchObject({
        transparent: true,
        statusBarTranslucent: true,
        navigationBarTranslucent: true,
        animationType: 'slide',
      });
      expect(window.props.onStartShouldSetResponder).toBeUndefined();
      expect(JSON.stringify(tree.toJSON())).toContain('ViewerPage');
      const content = tree.root.findAll(
        node =>
          typeof node.type === 'string' &&
          String(node.props.testID).startsWith('astryx-modal-content:'),
      )[0]!;
      expect(
        StyleSheet.flatten(content.props.style).backgroundColor,
      ).toBeDefined();
      act(() => modal.props.onRequestClose());
      expect(ref.getCurrentRoute()!.name).toBe('Main');
      expect(
        tree.root.findAllByType(WindowWithoutClaim)[0]!.props.visible,
      ).toBe(false);
      act(() => tree.unmount());
    } finally {
      restore();
    }
  });

  it('Android back inside the full-screen route: a useBackHandler consumer first, then its nested stack pops, and only then the route closes', () => {
    const original = Platform.OS;
    Object.defineProperty(Platform, 'OS', {
      value: 'android',
      configurable: true,
    });
    // Trees earlier cases left mounted under StrictMode re-render on Android here, and React reports its findNodeHandle
    // StrictMode deprecation for their drawn sheets: that one message is theirs; anything else fails the case.
    const error = jest
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    try {
      const ref = createNavigationRef<{Main: undefined; App: undefined}>();
      const S = createStack<{Main: undefined; App: undefined}>();
      const Inner = createStack<{Start: undefined; Detail: undefined}>();
      let consume = true;
      const consumed: string[] = [];
      function Detail() {
        useBackHandler(() => {
          if (!consume) return false;
          consumed.push('drawer');
          consume = false;
          return true;
        });
        return <Text>inner detail</Text>;
      }
      function AppRoute() {
        return (
          <Inner.Navigator>
            <Inner.Screen name="Start" component={InnerStart} />
            <Inner.Screen name="Detail" component={Detail} />
          </Inner.Navigator>
        );
      }
      const tree = mountLoose(
        <NavigationRoot ref={ref}>
          <S.Navigator>
            <S.Screen name="Main" component={ViewerMain} />
            <S.Screen
              name="App"
              component={AppRoute}
              options={{presentation: 'fullScreenModal', headerShown: false}}
            />
          </S.Navigator>
        </NavigationRoot>,
      );
      act(() => ref.navigate('App'));
      act(() => nav.InnerStart!.navigate('Detail'));
      expect(ref.getCurrentRoute()!.name).toBe('Detail');
      const modal = () => tree.root.findAllByType(WindowWithoutClaim)[0]!;
      // 1: the consumer inside takes it (a drawer closing).
      act(() => modal().props.onRequestClose());
      expect(consumed).toEqual(['drawer']);
      expect(ref.getCurrentRoute()!.name).toBe('Detail');
      // 2: the nested stack pops; the route stays presented.
      act(() => modal().props.onRequestClose());
      expect(ref.getCurrentRoute()!.name).toBe('Start');
      expect(modal().props.visible).toBe(true);
      // 3: the route closes.
      act(() => modal().props.onRequestClose());
      expect(ref.getCurrentRoute()!.name).toBe('Main');
      expect(modal().props.visible).toBe(false);
      act(() => tree.unmount());
      expect(
        error.mock.calls.filter(
          call => !String(call[0]).includes('is deprecated in StrictMode'),
        ),
      ).toEqual([]);
    } finally {
      error.mockRestore();
      Object.defineProperty(Platform, 'OS', {
        value: original,
        configurable: true,
      });
    }
  });

  it('transparentModal: the same window without a fill (the presenting screen stays visible)', () => {
    const {tree, restore} = presentOn('android', 'transparentModal');
    try {
      expect(tree.root.findAllByType(BottomSheet)).toHaveLength(0);
      const content = tree.root.findAll(
        node =>
          typeof node.type === 'string' &&
          String(node.props.testID).startsWith('astryx-modal-content:'),
      )[0]!;
      expect(
        StyleSheet.flatten(content.props.style).backgroundColor,
      ).toBeUndefined();
      act(() => tree.unmount());
    } finally {
      restore();
    }
  });

  // A story registered with `statusBarStyle: 'light'` kept the
  // feed's dark glyphs. React Native's Modal is its own Dialog window, which copies the activity's look once; the route's
  // own status bar must reach THAT window (AstryxWindowStatusBar), as iOS's presentation host answers it.
  describe("the route's own status bar on its window", () => {
    const StatusViewer = screen('StatusViewer');
    function present(
      presentation: 'fullScreenModal' | 'transparentModal',
      options: Partial<StackOptions>,
      screenOptions: Partial<StackOptions> = {},
      registered = true,
    ) {
      const original = Platform.OS;
      Object.defineProperty(Platform, 'OS', {
        value: 'android',
        configurable: true,
      });
      setViewRegisteredForTesting('AstryxWindowStatusBar', registered);
      const ref = createNavigationRef<{
        Main: undefined;
        StatusViewer: undefined;
      }>();
      const S = createStack<{Main: undefined; StatusViewer: undefined}>();
      const tree = mountLoose(
        <NavigationRoot ref={ref}>
          <S.Navigator screenOptions={screenOptions}>
            <S.Screen name="Main" component={ViewerMain} />
            <S.Screen
              name="StatusViewer"
              component={StatusViewer}
              options={{presentation, headerShown: false, ...options}}
            />
          </S.Navigator>
        </NavigationRoot>,
      );
      act(() => ref.navigate('StatusViewer'));
      const bars = () =>
        tree.root.findAll(
          node =>
            node.type ===
            ('AstryxWindowStatusBar' as unknown as React.ElementType),
        );
      const restore = () => {
        setViewRegisteredForTesting('AstryxWindowStatusBar', undefined);
        Object.defineProperty(Platform, 'OS', {
          value: original,
          configurable: true,
        });
      };
      return {tree, ref, bars, restore};
    }

    it.each(['fullScreenModal', 'transparentModal'] as const)(
      '%s: statusBarStyle light reaches the window as barStyle light, inside the window',
      presentation => {
        const {tree, bars, restore} = present(presentation, {
          statusBarStyle: 'light',
        });
        try {
          expect(bars()).toHaveLength(1);
          expect(bars()[0]!.props).toMatchObject({
            barStyle: 'light',
            barVisibility: 'auto',
          });
          // Drawn in the route's window (React Native's Modal host view), not in the page under it.
          const window = tree.root.findAllByType(WindowWithoutClaim)[0]!;
          expect(
            window.findAll(
              node =>
                node.type ===
                ('AstryxWindowStatusBar' as unknown as React.ElementType),
            ),
          ).toHaveLength(1);
          act(() => tree.unmount());
        } finally {
          restore();
        }
      },
    );

    it('setOptions statusBarHidden hides it, and showing it again is an explicit shown; a pop takes the ask away with the window', () => {
      const {tree, ref, bars, restore} = present('fullScreenModal', {
        statusBarStyle: 'light',
      });
      try {
        act(() => nav.StatusViewer!.setOptions({statusBarHidden: true}));
        expect(bars()[0]!.props).toMatchObject({
          barStyle: 'light',
          barVisibility: 'hidden',
        });
        act(() => nav.StatusViewer!.setOptions({statusBarHidden: false}));
        expect(bars()[0]!.props).toMatchObject({barVisibility: 'shown'});
        act(() => ref.goBack());
        expect(ref.getCurrentRoute()!.name).toBe('Main');
        // The window closed: the ask is gone with it (the activity's window was never written).
        expect(bars()).toHaveLength(0);
        act(() => tree.unmount());
      } finally {
        restore();
      }
    });

    it("asks nothing when the route sets nothing (only the navigator's screenOptions), or without the native view", () => {
      for (const [options, screenOptions, registered] of [
        [{}, {}, true],
        [{}, {statusBarStyle: 'dark'}, true],
        [{statusBarStyle: 'light'}, {}, false],
      ] as const) {
        const {tree, bars, restore} = present(
          'fullScreenModal',
          options,
          screenOptions,
          registered,
        );
        try {
          expect([options, screenOptions, registered, bars().length]).toEqual([
            options,
            screenOptions,
            registered,
            0,
          ]);
          act(() => tree.unmount());
        } finally {
          restore();
        }
      }
    });
  });

  it('a sheet presentation on Android, and every presentation on iOS without the host, stay the drawn sheet', () => {
    for (const [os, presentation] of [
      ['android', 'formSheet'],
      ['ios', 'fullScreenModal'],
    ] as const) {
      const {tree, restore} = presentOn(os, presentation);
      try {
        expect([
          os,
          presentation,
          tree.root.findAllByType(BottomSheet).length,
        ]).toEqual([os, presentation, 1]);
        act(() => tree.unmount());
      } finally {
        restore();
      }
    }
  });
});
