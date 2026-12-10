// Copyright (c) Meta Platforms, Inc. and affiliates.
/**
 * The tab bar follows the focused tab's top stack screen's own `appearance`: the system bar's theme-derived colours
 * (accent, secondary text, Android's surface, selection pill and badge pair) and the tabs' options given as a function of
 * the theme are resolved in it, and the drawn bar draws in it; a pop and a tab switch put it back; plain colours are
 * kept as given. One rule in both render modes: the library's defaults (the option sets of useNavigationOptions(), their
 * `.with(…)` copies) are read in the screen's theme, and a plain value (a spread copy included) is kept as given by the
 * system bars and the drawn ones alike. Native host test doubles; the Simulator and emulator frames are the device-side
 * evidence.
 */
import React from 'react';
import {Platform, StyleSheet, Text} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestInstance, ReactTestRenderer} from 'react-test-renderer';
import {mockNavigationHosts} from '../../../platform/src/testing';
import type {NavigationHostsMock} from '../../../platform/src/testing';
import {themedElement} from '../../../test/render';
import {useAstryx} from '../../theme/useAstryx';
import type {Astryx} from '../../theme/useAstryx';
import {
  NavigationRoot,
  createNavigationRef,
  createStack,
  createTabs,
  stackOptions,
  tabOptions,
  themed,
  useNavigationOptions,
} from '../index';
import type {StackOptions, TabBarProps, TabsOptions} from '../index';
import {resetScreenAppearanceWarningsForTesting} from '../stack/screenAppearance';
import {resetDrawnDefaultWarningsForTesting} from '../chrome/drawnDefaults';

type Root = {Home: undefined; Other: undefined};
type HomeList = {List: undefined; Link: undefined; Sheet: undefined};

let hosts: NavigationHostsMock;
const originalOS = Platform.OS;
const cleanups: Array<() => void> = [];
let warn: jest.SpyInstance;
beforeEach(() => {
  hosts = mockNavigationHosts();
  warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => {
  while (cleanups.length > 0) cleanups.pop()!();
  resetScreenAppearanceWarningsForTesting();
  resetDrawnDefaultWarningsForTesting();
  warn.mockRestore();
  hosts.restore();
  Object.defineProperty(Platform, 'OS', {
    value: originalOS,
    configurable: true,
  });
});

function setOS(os: 'ios' | 'android'): void {
  Object.defineProperty(Platform, 'OS', {value: os, configurable: true});
}

function mountElement(
  element: React.ReactElement,
  mode: 'light' | 'dark',
): ReactTestRenderer {
  let tree: ReactTestRenderer | undefined;
  act(() => {
    tree = renderer.create(themedElement(element, {mode}));
  });
  cleanups.push(() => act(() => tree!.unmount()));
  return tree!;
}

/** The fixture theme in `mode` (what a screen with that appearance draws in). */
function themeIn(mode: 'light' | 'dark'): Astryx {
  let captured: Astryx | undefined;
  function Probe() {
    captured = useAstryx();
    return null;
  }
  mountElement(<Probe />, mode);
  return captured!;
}

const modes: Record<string, string> = {};
function Page({route}: {route: {name: string}}) {
  modes[route.name] = useAstryx().mode;
  return <Text>{route.name}</Text>;
}

type TabsInput = TabsOptions | ((args: {theme: Astryx}) => TabsOptions);
type Setup = {
  appearance?: 'light' | 'dark';
  tabs?: (
    nav: ReturnType<typeof useNavigationOptions>,
  ) => TabsInput | undefined;
  stack?: (nav: ReturnType<typeof useNavigationOptions>) => StackOptions;
  link?: StackOptions;
  render?: 'system' | 'drawn';
  tabBar?: (props: TabBarProps) => React.ReactNode;
};

function App({
  navigationRef,
  setup,
}: {
  navigationRef: ReturnType<typeof createNavigationRef<Root>>;
  setup: Setup;
}) {
  const Tabs = React.useMemo(() => createTabs<Root>(), []);
  const Stack = React.useMemo(() => createStack<HomeList>(), []);
  const nav = useNavigationOptions();
  const stackRender = setup.render === 'drawn' ? undefined : 'system';
  const tabsRender =
    setup.render === 'drawn' ? (setup.tabBar ? 'drawn' : undefined) : 'system';
  const HomeStack = React.useCallback(
    () => (
      <Stack.Navigator
        {...(stackRender !== undefined ? {render: stackRender} : null)}
        screenOptions={setup.stack ? setup.stack(nav) : nav.stack}>
        <Stack.Screen name="List" component={Page} options={{title: 'List'}} />
        <Stack.Screen
          name="Link"
          component={Page}
          options={{
            title: 'Link',
            ...(setup.appearance !== undefined
              ? {appearance: setup.appearance}
              : null),
            ...setup.link,
          }}
        />
        <Stack.Screen
          name="Sheet"
          component={Page}
          options={{presentation: 'formSheet'}}
        />
      </Stack.Navigator>
    ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );
  const tabsOptions = setup.tabs ? setup.tabs(nav) : undefined;
  return (
    <NavigationRoot ref={navigationRef}>
      <Tabs.Navigator
        {...(tabsRender !== undefined ? {render: tabsRender} : null)}
        {...(setup.tabBar ? {tabBar: setup.tabBar} : null)}
        {...(tabsOptions !== undefined ? {screenOptions: tabsOptions} : null)}>
        <Tabs.Screen
          name="Home"
          component={HomeStack}
          options={{title: 'Home', tabBarIcon: {glyph: 'home'}, tabBarBadge: 2}}
        />
        <Tabs.Screen
          name="Other"
          component={Page}
          options={{title: 'Other', tabBarIcon: {glyph: 'plus'}}}
        />
      </Tabs.Navigator>
    </NavigationRoot>
  );
}

function mountApp(setup: Setup, mode: 'light' | 'dark') {
  const ref = createNavigationRef<Root>();
  const tree = mountElement(<App navigationRef={ref} setup={setup} />, mode);
  return {ref, tree};
}

const homeKey = (ref: ReturnType<typeof createNavigationRef<Root>>): string =>
  ref.getRootState()!.routes[0]!.key;
const push = (ref: ReturnType<typeof createNavigationRef<Root>>) =>
  act(() =>
    (
      ref as unknown as {navigate: (name: string, params?: object) => void}
    ).navigate('Home', {screen: 'Link'}),
  );
const pop = (ref: ReturnType<typeof createNavigationRef<Root>>) =>
  act(() => ref.goBack());

/** The system bar's theme-derived colours as the tabs host gets them. */
function barColors() {
  const host = hosts.tabs()!;
  return {
    active: host.tabBarActiveTintColor,
    inactive: host.tabBarInactiveTintColor,
    background: host.tabBarBackgroundColor,
    indicator: host.tabBarActiveIndicatorColor,
  };
}

describe('system tab bar under a top screen with its own appearance', () => {
  it.each([
    ['light', 'dark'],
    ['dark', 'light'],
  ] as const)(
    "a %s app: the bar takes the %s theme while the screen is on top, and the app's again after the pop (Android)",
    (app, screen) => {
      setOS('android');
      const own = themeIn(app).tokens.color;
      const other = themeIn(screen).tokens.color;
      const {ref} = mountApp({appearance: screen}, app);
      expect(barColors()).toEqual({
        active: own.accent,
        inactive: own.textSecondary,
        background: own.backgroundSurface,
        indicator: own.overlayPressed,
      });
      expect(hosts.tabScreen(homeKey(ref))).toMatchObject({
        tabBarBadgeColor: own.error,
        tabBarBadgeTextColor: own.onError,
      });
      push(ref);
      expect(modes.Link).toBe(screen);
      expect(barColors()).toEqual({
        active: other.accent,
        inactive: other.textSecondary,
        background: other.backgroundSurface,
        indicator: other.overlayPressed,
      });
      expect(hosts.tabScreen(homeKey(ref))).toMatchObject({
        tabBarBadgeColor: other.error,
        tabBarBadgeTextColor: other.onError,
      });
      pop(ref);
      expect(barColors()).toEqual({
        active: own.accent,
        inactive: own.textSecondary,
        background: own.backgroundSurface,
        indicator: own.overlayPressed,
      });
      // The tabs' content stays in the app's mode throughout.
      expect(modes.List).toBe(app);
    },
  );

  it('iOS: the item tints follow the screen (the bar keeps its own glass: no surface colours are sent)', () => {
    const dark = themeIn('dark').tokens.color;
    const {ref} = mountApp({appearance: 'dark'}, 'light');
    push(ref);
    expect(barColors()).toEqual({
      active: dark.accent,
      inactive: dark.textSecondary,
      background: undefined,
      indicator: undefined,
    });
  });

  it("a tab switch takes the newly focused tab's top screen, and coming back takes it again", () => {
    const light = themeIn('light').tokens.color;
    const dark = themeIn('dark').tokens.color;
    const {ref} = mountApp({appearance: 'dark'}, 'light');
    push(ref);
    expect(barColors().active).toBe(dark.accent);
    act(() => ref.navigate('Other'));
    expect(barColors().active).toBe(light.accent);
    act(() => ref.navigate('Home'));
    expect(barColors().active).toBe(dark.accent);
  });

  it('a native tab selection follows the same rule', () => {
    const light = themeIn('light').tokens.color;
    const dark = themeIn('dark').tokens.color;
    const {ref} = mountApp({appearance: 'dark'}, 'light');
    push(ref);
    act(() => hosts.selectTab(ref.getRootState()!.routes[1]!.key));
    expect(barColors().active).toBe(light.accent);
    act(() => hosts.selectTab(homeKey(ref)));
    expect(barColors().active).toBe(dark.accent);
  });

  it.each([
    [
      'a function of the theme',
      (): TabsInput =>
        ({theme}: {theme: Astryx}) => ({
          tabBarActiveTintColor: theme.tokens.color.error,
          tabBarBadgeColor: theme.tokens.color.accent,
        }),
    ],
    ['themed(tabOptions)', (): TabsInput => themed(theme => tabOptions(theme))],
  ])(
    "the tabs' options given as %s are resolved in the screen's theme",
    (_name, input) => {
      const light = themeIn('light');
      const dark = themeIn('dark');
      const {ref} = mountApp(
        {appearance: 'dark', tabs: () => input()},
        'light',
      );
      const before = barColors().active;
      push(ref);
      const after = barColors().active;
      expect(before).not.toEqual(after);
      if (_name === 'themed(tabOptions)') {
        expect(before).toBe(tabOptions(light).tabBarActiveTintColor);
        expect(after).toBe(tabOptions(dark).tabBarActiveTintColor);
      } else {
        expect(before).toBe(light.tokens.color.error);
        expect(after).toBe(dark.tokens.color.error);
        expect(hosts.tabScreen(homeKey(ref))?.tabBarBadgeColor).toBe(
          dark.tokens.color.accent,
        );
      }
      pop(ref);
      expect(barColors().active).toBe(before);
    },
  );

  it('the option sets of useNavigationOptions() given as they are follow too', () => {
    const dark = themeIn('dark');
    const {ref} = mountApp(
      {appearance: 'dark', tabs: nav => nav.tabs},
      'light',
    );
    push(ref);
    expect(barColors().active).toBe(tabOptions(dark).tabBarActiveTintColor);
  });

  it("plain colours are the app's and are kept as given", () => {
    const {ref} = mountApp(
      {
        appearance: 'dark',
        tabs: () => ({
          tabBarActiveTintColor: '#ff0000',
          tabBarInactiveTintColor: '#00ff00',
        }),
      },
      'light',
    );
    push(ref);
    expect(barColors()).toMatchObject({active: '#ff0000', inactive: '#00ff00'});
  });

  it('a top screen without an appearance changes nothing', () => {
    const light = themeIn('light').tokens.color;
    const {ref} = mountApp({}, 'light');
    push(ref);
    expect(barColors().active).toBe(light.accent);
  });

  it('a presented route over the screen tells nothing (the bar keeps the screen it sits under)', () => {
    const dark = themeIn('dark').tokens.color;
    const {ref} = mountApp({appearance: 'dark'}, 'light');
    push(ref);
    act(() =>
      (
        ref as unknown as {navigate: (name: string, params?: object) => void}
      ).navigate('Home', {screen: 'Sheet'}),
    );
    expect(barColors().active).toBe(dark.accent);
  });
});

describe('the moment the tab bar follows: the native transition, not the router state', () => {
  const stackRoutes = (ref: ReturnType<typeof createNavigationRef<Root>>) =>
    (
      ref.getRootState()!.routes[0]!.state as {
        routes: Array<{key: string; name: string}>;
      }
    ).routes;
  const keyOf = (
    ref: ReturnType<typeof createNavigationRef<Root>>,
    name: keyof HomeList,
  ): string => stackRoutes(ref).find(route => route.name === name)!.key;
  /** A light app with a dark Link screen; the stack host has reported its first screen (a host that reports transitions). */
  function mountReporting(setup: Setup = {}) {
    setOS('android');
    const app = mountApp({appearance: 'dark', ...setup}, 'light');
    act(() => hosts.willShow(keyOf(app.ref, 'List')));
    act(() => hosts.didShow(keyOf(app.ref, 'List')));
    return app;
  }
  const lightAccent = () => themeIn('light').tokens.color.accent;
  const darkAccent = () => themeIn('dark').tokens.color.accent;

  it("a push: the bar keeps the source page's appearance until the transition starts for the incoming screen", () => {
    const light = lightAccent();
    const dark = darkAccent();
    const {ref} = mountReporting();
    push(ref);
    // The route is in the router's state and mounted (its page already draws in its appearance), the transition not started.
    expect(modes.Link).toBe('dark');
    expect(barColors().active).toBe(light);
    act(() => hosts.willShow(keyOf(ref, 'Link')));
    expect(barColors().active).toBe(dark);
    act(() => hosts.didShow(keyOf(ref, 'Link')));
    expect(barColors().active).toBe(dark);
  });

  it("the tabs' options given as a function of the theme follow at the same moment", () => {
    const before = tabOptions(themeIn('light')).tabBarActiveTintColor;
    const after = tabOptions(themeIn('dark')).tabBarActiveTintColor;
    const {ref} = mountReporting({
      tabs: () => themed(theme => tabOptions(theme)),
    });
    push(ref);
    expect(barColors().active).toBe(before);
    act(() => hosts.willShow(keyOf(ref, 'Link')));
    expect(barColors().active).toBe(after);
  });

  it("a router pop: the leaving screen's appearance stays until the pop's transition starts", () => {
    hosts.restore();
    hosts = mockNavigationHosts({autoDismiss: false});
    const light = lightAccent();
    const dark = darkAccent();
    const {ref} = mountReporting();
    push(ref);
    const link = keyOf(ref, 'Link');
    act(() => hosts.willShow(link));
    act(() => hosts.didShow(link));
    pop(ref);
    // Out of the router's state, still on screen (leaving).
    expect(barColors().active).toBe(dark);
    act(() => hosts.willShow(keyOf(ref, 'List')));
    expect(barColors().active).toBe(light);
  });

  it("a native Back (button or key): the destination's appearance as the pop's transition starts, before the router hears of the pop", () => {
    const light = lightAccent();
    const dark = darkAccent();
    const {ref} = mountReporting();
    push(ref);
    const link = keyOf(ref, 'Link');
    const list = keyOf(ref, 'List');
    act(() => hosts.willShow(link));
    act(() => hosts.didShow(link));
    act(() => hosts.popStart(link, 'key'));
    expect(barColors().active).toBe(dark);
    act(() => hosts.willShow(list));
    expect(stackRoutes(ref).map(route => route.name)).toEqual(['List', 'Link']);
    expect(barColors().active).toBe(light);
    act(() => hosts.didShow(list));
    act(() => hosts.nativePop([link]));
    expect(stackRoutes(ref).map(route => route.name)).toEqual(['List']);
    expect(barColors().active).toBe(light);
  });

  it("a back gesture: the top's while the finger is down, the destination's when it commits (the host's transition start)", () => {
    const light = lightAccent();
    const dark = darkAccent();
    const {ref} = mountReporting();
    push(ref);
    const link = keyOf(ref, 'Link');
    const list = keyOf(ref, 'List');
    act(() => hosts.willShow(link));
    act(() => hosts.didShow(link));
    // The gesture starts: the hosts send popStart, and the transition start only when it commits.
    act(() => hosts.popStart(link, 'gesture'));
    expect(barColors().active).toBe(dark);
    // Cancelled: no transition start, only gestureCancel. Nothing changes.
    act(() => hosts.gestureCancel(link));
    expect(barColors().active).toBe(dark);
    // Committed.
    act(() => hosts.popStart(link, 'gesture'));
    act(() => hosts.willShow(list));
    expect(barColors().active).toBe(light);
    act(() => hosts.didShow(list));
    act(() => hosts.nativePop([link]));
    expect(stackRoutes(ref).map(route => route.name)).toEqual(['List']);
    expect(barColors().active).toBe(light);
  });

  it('a gesture cancel restores the top, whatever the host showed before it (a binary that sends the start with the gesture)', () => {
    const dark = darkAccent();
    const {ref} = mountReporting();
    push(ref);
    const link = keyOf(ref, 'Link');
    act(() => hosts.willShow(link));
    act(() => hosts.popStart(link, 'gesture'));
    act(() => hosts.willShow(keyOf(ref, 'List')));
    act(() => hosts.gestureCancel(link));
    expect(barColors().active).toBe(dark);
  });

  it('a tab switch still changes the bar in its own commit (no transition to wait for)', () => {
    const light = lightAccent();
    const dark = darkAccent();
    const {ref} = mountReporting();
    push(ref);
    act(() => hosts.willShow(keyOf(ref, 'Link')));
    act(() => ref.navigate('Other'));
    expect(barColors().active).toBe(light);
    act(() => ref.navigate('Home'));
    expect(barColors().active).toBe(dark);
    act(() => hosts.selectTab(ref.getRootState()!.routes[1]!.key));
    expect(barColors().active).toBe(light);
    act(() => hosts.selectTab(homeKey(ref)));
    expect(barColors().active).toBe(dark);
  });

  it("the drawn tab bar follows at the transition's start too", () => {
    const seen: Array<{mode: string; tint: unknown}> = [];
    const tabBar = ({state, descriptors}: TabBarProps) => (
      <Bar state={state} descriptors={descriptors} seen={seen} />
    );
    const {ref} = mountReporting({
      render: 'drawn',
      tabBar,
      tabs: () => themed(theme => tabOptions(theme)),
    });
    push(ref);
    expect(seen.at(-1)?.mode).toBe('light');
    act(() => hosts.willShow(keyOf(ref, 'Link')));
    expect(seen.at(-1)?.mode).toBe('dark');
    act(() => hosts.popStart(keyOf(ref, 'Link'), 'button'));
    act(() => hosts.willShow(keyOf(ref, 'List')));
    expect(seen.at(-1)?.mode).toBe('light');
  });

  it("a host that has reported no transition: the router's top is followed at once", () => {
    setOS('android');
    const {ref} = mountApp({appearance: 'dark'}, 'light');
    push(ref);
    expect(barColors().active).toBe(darkAccent());
  });
});

describe('drawn tab bar under a top screen with its own appearance', () => {
  it("renders in the screen's theme with the tabs' options resolved in it, and back in the app's after the pop", () => {
    const dark = themeIn('dark');
    const light = themeIn('light');
    const seen: Array<{mode: string; tint: unknown}> = [];
    const tabBar = ({state, descriptors}: TabBarProps) => (
      <Bar state={state} descriptors={descriptors} seen={seen} />
    );
    const {ref} = mountApp(
      {
        appearance: 'dark',
        render: 'drawn',
        tabBar,
        tabs:
          () =>
          ({theme}: {theme: Astryx}) => ({
            tabBarActiveTintColor: theme.tokens.color.error,
          }),
      },
      'light',
    );
    expect(seen.at(-1)).toEqual({
      mode: 'light',
      tint: light.tokens.color.error,
    });
    push(ref);
    expect(seen.at(-1)).toEqual({mode: 'dark', tint: dark.tokens.color.error});
    act(() => ref.navigate('Other'));
    expect(seen.at(-1)).toEqual({
      mode: 'light',
      tint: light.tokens.color.error,
    });
    act(() => ref.navigate('Home'));
    expect(seen.at(-1)).toEqual({mode: 'dark', tint: dark.tokens.color.error});
    pop(ref);
    expect(seen.at(-1)).toEqual({
      mode: 'light',
      tint: light.tokens.color.error,
    });
  });

  it('the default drawn bar draws its own ink for the library defaults, `.with(…)` copies included', () => {
    const lightAccent = tabOptions(themeIn('light')).tabBarActiveTintColor;
    const {ref, tree} = mountApp(
      {
        appearance: 'dark',
        render: 'drawn',
        tabs: nav => nav.tabs.with({lazy: false}),
      },
      'light',
    );
    push(ref);
    expect(wordsNodes(tree, 'Home').length).toBeGreaterThan(0);
    expect(wordsNodes(tree, 'Home').map(colorOf)).not.toContain(lightAccent);
  });
});

describe('one rule for a plain tab option in both render modes', () => {
  it("a spread copy of the app's tab options is a plain value: the system bar and the drawn bar both keep it", () => {
    const lightAccent = tabOptions(themeIn('light')).tabBarActiveTintColor;
    const darkAccent = tabOptions(themeIn('dark')).tabBarActiveTintColor;
    expect(lightAccent).not.toBe(darkAccent);
    const system = mountApp(
      {appearance: 'dark', render: 'system', tabs: nav => ({...nav.tabs})},
      'light',
    );
    push(system.ref);
    expect(barColors().active).toBe(lightAccent);
    const drawn = mountApp(
      {appearance: 'dark', render: 'drawn', tabs: nav => ({...nav.tabs})},
      'light',
    );
    push(drawn.ref);
    expect(wordsNodes(drawn.tree, 'Home').map(colorOf)).toContain(lightAccent);
  });

  it("`.with(…)` keeps the source: both render modes take the screen's defaults, the changes kept", () => {
    const dark = tabOptions(themeIn('dark'));
    const lightAccent = tabOptions(themeIn('light')).tabBarActiveTintColor;
    const system = mountApp(
      {
        appearance: 'dark',
        render: 'system',
        tabs: nav => nav.tabs.with({tabBarInactiveTintColor: '#00ff00'}),
      },
      'light',
    );
    push(system.ref);
    expect(barColors()).toMatchObject({
      active: dark.tabBarActiveTintColor,
      inactive: '#00ff00',
    });
    const drawn = mountApp(
      {
        appearance: 'dark',
        render: 'drawn',
        tabs: nav => nav.tabs.with({tabBarInactiveTintColor: '#00ff00'}),
      },
      'light',
    );
    push(drawn.ref);
    expect(wordsNodes(drawn.tree, 'Home').map(colorOf)).not.toContain(
      lightAccent,
    );
    expect(wordsNodes(drawn.tree, 'Other').map(colorOf)).toContain('#00ff00');
  });
});

function Bar({
  state,
  descriptors,
  seen,
}: Pick<TabBarProps, 'state' | 'descriptors'> & {
  seen: Array<{mode: string; tint: unknown}>;
}) {
  const a = useAstryx();
  seen.push({
    mode: a.mode,
    tint: descriptors[state.routes[state.index]!.key]?.options
      .tabBarActiveTintColor,
  });
  return null;
}

const wordsNodes = (
  tree: ReactTestRenderer,
  words: string,
): ReactTestInstance[] =>
  tree.root.findAll(
    node =>
      typeof node.type === 'string' &&
      node.children.length === 1 &&
      node.children[0] === words,
  );
const colorOf = (node: ReactTestInstance): unknown =>
  StyleSheet.flatten(node.props.style)?.color;

describe('header and status bar of a screen with its own appearance: one rule in both render modes', () => {
  const linkKey = (ref: ReturnType<typeof createNavigationRef<Root>>): string =>
    ref.getCurrentRoute()!.key;
  const editItem = {headerRightItems: [{id: 'edit', label: 'Edit'}]};

  it('the default drawn header draws its own ink for the library defaults (Back and plain items), `.with(…)` included', () => {
    const lightTint = stackOptions(themeIn('light')).headerTintColor;
    for (const stack of [
      (nav: ReturnType<typeof useNavigationOptions>) => nav.stack,
      (nav: ReturnType<typeof useNavigationOptions>) =>
        nav.stack.with({headerShadowVisible: false}),
    ]) {
      const {ref, tree} = mountApp(
        {appearance: 'dark', render: 'drawn', stack, link: editItem},
        'light',
      );
      push(ref);
      const edit = wordsNodes(tree, 'Edit');
      expect(edit.length).toBeGreaterThan(0);
      expect(edit.map(colorOf)).not.toContain(lightTint);
    }
  });

  it("the system header takes the screen's defaults for `.with(…)` too", () => {
    const dark = stackOptions(themeIn('dark'));
    const {ref} = mountApp(
      {
        appearance: 'dark',
        render: 'system',
        stack: nav => nav.stack.with({headerShadowVisible: false}),
      },
      'light',
    );
    push(ref);
    const link = hosts.stackScreen(linkKey(ref))!;
    expect(link.headerTintColor).toBe(dark.headerTintColor);
    expect(link.headerShadowVisible).toBe(false);
  });

  it("a plain tint (a spread copy of the app's stack options) is kept by the system header and the drawn one alike", () => {
    const lightTint = stackOptions(themeIn('light')).headerTintColor;
    expect(lightTint).not.toBe(stackOptions(themeIn('dark')).headerTintColor);
    const system = mountApp(
      {
        appearance: 'dark',
        render: 'system',
        stack: nav => ({...nav.stack}),
        link: editItem,
      },
      'light',
    );
    push(system.ref);
    expect(hosts.stackScreen(linkKey(system.ref))!.headerTintColor).toBe(
      lightTint,
    );
    const drawn = mountApp(
      {
        appearance: 'dark',
        render: 'drawn',
        stack: nav => ({...nav.stack}),
        link: editItem,
      },
      'light',
    );
    push(drawn.ref);
    expect(wordsNodes(drawn.tree, 'Edit').map(colorOf)).toContain(lightTint);
  });

  it("an app's own drawn header tint is kept", () => {
    const {ref, tree} = mountApp(
      {
        appearance: 'dark',
        render: 'drawn',
        stack: () => ({headerTintColor: '#ff0000'}),
        link: editItem,
      },
      'light',
    );
    push(ref);
    expect(wordsNodes(tree, 'Edit').map(colorOf)).toContain('#ff0000');
  });

  it.each(['system', 'drawn'] as const)(
    'the status bar: the library default follows the screen, a plain copy is kept (%s)',
    render => {
      const dark = stackOptions(themeIn('dark')).statusBarStyle;
      const light = stackOptions(themeIn('light')).statusBarStyle;
      expect(dark).not.toBe(light);
      const withSource = mountApp(
        {appearance: 'dark', render, stack: nav => nav.stack.with({})},
        'light',
      );
      push(withSource.ref);
      expect(hosts.stackScreen(linkKey(withSource.ref))!.statusBarStyle).toBe(
        dark,
      );
      expect(hosts.stackScreen(linkKey(withSource.ref))!.appearance).toBe(
        'dark',
      );
      const copy = mountApp(
        {appearance: 'dark', render, stack: nav => ({...nav.stack})},
        'light',
      );
      push(copy.ref);
      expect(hosts.stackScreen(linkKey(copy.ref))!.statusBarStyle).toBe(light);
    },
  );
});
