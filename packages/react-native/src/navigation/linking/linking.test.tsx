// Copyright (c) Meta Platforms, Inc. and affiliates.
/** Router I/O: path matcher, URL ↔ state, linking at the root, links, persistence, Android back. */
import React, {useEffect} from 'react';
import {BackHandler, Linking, Text} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import {mockNavigationHosts} from '../../../platform/src/testing';
import type {NavigationHostsMock} from '../../../platform/src/testing';
import type {ReactTestRenderer} from 'react-test-renderer';
import {BackRegistry, useBackHandler} from '../../platform/backRegistry';
import {
  Link,
  NavigationRoot,
  createNavigationRef,
  createTabs,
  getActionFromState,
  getPathFromState,
  getStateFromPath,
  useLinkBuilder,
  useLinkTo,
  useNavigationInspector,
  usePreventRemove,
} from '../index';
import {createStack} from '../stack/createStack';
import type {
  LinkingConfig,
  LinkingOptions,
  NavigatorScreenParams,
  PersistenceStorage,
  ScreenProps,
} from '../index';
import {envelope, openEnvelope, routeTreeHash} from '../persistence';
import {
  hrefTarget,
  inAppPath,
  redactFragments,
  reportLinkError,
} from './linking';
import type {NavigatorState} from '../router/types';

type Tabs = {Feed: undefined; Activity: {filter?: string} | undefined};
type Root = {
  Main: NavigatorScreenParams<Tabs> | undefined;
  Viewer: {id: number; mode?: string};
  Docs: {rest?: string} | undefined;
  NotFound: undefined;
  Settings: undefined;
};

const CONFIG: LinkingConfig<Root> = {
  screens: {
    Main: {path: '', screens: {Feed: 'feed', Activity: 'activity/:filter?'}},
    Viewer: {
      path: 'a/:id',
      parse: {id: Number},
      stringify: {id: (id: number) => String(id)},
    },
    Docs: 'docs/*',
    Settings: {path: 'settings', alias: ['prefs']},
    NotFound: '*',
  },
};

describe('getStateFromPath', () => {
  it('matches static, params (parsed), optional params, the query string and wildcards', () => {
    expect(getStateFromPath('/a/42?mode=full', CONFIG)).toEqual({
      index: 0,
      routes: [
        {
          name: 'Viewer',
          params: {id: 42, mode: 'full'},
          path: '/a/42?mode=full',
        },
      ],
    });
    expect(getStateFromPath('/activity', CONFIG)).toEqual({
      index: 0,
      routes: [
        {
          name: 'Main',
          state: {index: 0, routes: [{name: 'Activity', path: '/activity'}]},
        },
      ],
    });
    expect(
      getStateFromPath('/activity/unread', CONFIG)!.routes[0]!.state!.routes[0]!
        .params,
    ).toEqual({filter: 'unread'});
    expect(
      getStateFromPath('/docs/guides/start', CONFIG)!.routes[0],
    ).toMatchObject({name: 'Docs', params: {'*': 'guides/start'}});
    expect(getStateFromPath('/prefs', CONFIG)!.routes[0]!.name).toBe(
      'Settings',
    );
    expect(getStateFromPath('/nothing/here', CONFIG)!.routes[0]!.name).toBe(
      'NotFound',
    );
    expect(
      getStateFromPath('/a/%E2%9C%93', {screens: {Viewer: 'a/:id'}})!.routes[0]!
        .params,
    ).toEqual({id: '✓'});
  });

  it('prefers static segments over params, and is undefined without a match', () => {
    const config: LinkingConfig = {
      screens: {Item: 'items/:id', New: 'items/new'},
    };
    expect(getStateFromPath('/items/new', config)!.routes[0]!.name).toBe('New');
    expect(getStateFromPath('/items/7', config)!.routes[0]!.name).toBe('Item');
    expect(getStateFromPath('/other', config)).toBeUndefined();
    expect(getStateFromPath('/x', undefined)).toBeUndefined();
  });

  it('puts initialRouteName routes under the linked one and honours exact', () => {
    const config: LinkingConfig = {
      initialRouteName: 'Home',
      screens: {
        Home: '',
        Section: {
          path: 's',
          initialRouteName: 'Index',
          screens: {Index: '', Page: 'p/:n', Top: {path: 'top', exact: true}},
        },
      },
    };
    expect(getStateFromPath('/s/p/3', config)).toEqual({
      index: 1,
      routes: [
        {name: 'Home'},
        {
          name: 'Section',
          state: {
            index: 1,
            routes: [
              {name: 'Index'},
              {name: 'Page', params: {n: '3'}, path: '/s/p/3'},
            ],
          },
        },
      ],
    });
    expect(
      getStateFromPath('/top', config)!.routes[1]!.state!.routes[1]!.name,
    ).toBe('Top');
  });
});

describe('compiled patterns', () => {
  /** A config whose screens count their key listings: the matcher lists the top-level screens once per compile. */
  function counted(screens: LinkingConfig<Root>['screens']): {
    config: LinkingConfig<Root>;
    compiles: () => number;
  } {
    let compiles = 0;
    const listed = new Proxy(screens, {
      ownKeys: target => {
        compiles += 1;
        return Reflect.ownKeys(target);
      },
    });
    return {config: {screens: listed}, compiles: () => compiles};
  }
  const PATHS = [
    '/a/42?mode=full',
    '/activity',
    '/activity/unread',
    '/docs/guides/start',
    '/prefs',
    '/nothing/here',
    '/',
    '/settings',
  ];

  it('compiles a config once per config object, with the same results as a fresh compile, fresh on every call', () => {
    const {config, compiles} = counted(CONFIG.screens);
    const results = PATHS.map(path => getStateFromPath(path, config));
    expect(compiles()).toBe(1);
    // The answers the matcher gave before (as in 'getStateFromPath' above, from the same patterns).
    expect(results[0]).toEqual({
      index: 0,
      routes: [
        {
          name: 'Viewer',
          params: {id: 42, mode: 'full'},
          path: '/a/42?mode=full',
        },
      ],
    });
    expect(results[1]).toEqual({
      index: 0,
      routes: [
        {
          name: 'Main',
          state: {index: 0, routes: [{name: 'Activity', path: '/activity'}]},
        },
      ],
    });
    expect(results.map(result => result?.routes[0]?.name)).toEqual([
      'Viewer',
      'Main',
      'Main',
      'Docs',
      'Settings',
      'NotFound',
      'Main',
      'Settings',
    ]);
    expect(results).toEqual(
      PATHS.map(path => getStateFromPath(path, {...CONFIG})),
    );
    // Each call builds its own state: a caller that changes one does not change the next answer.
    const once = getStateFromPath('/a/42', config)!;
    (once.routes[0] as {params?: object}).params = {id: 0};
    expect(getStateFromPath('/a/42', config)!.routes[0]!.params).toEqual({
      id: 42,
    });
    expect(compiles()).toBe(1);
  });

  it('a new config object is compiled again, even with the same screens', () => {
    const first = counted(CONFIG.screens);
    const second = counted(CONFIG.screens);
    const before = PATHS.map(path => getStateFromPath(path, first.config));
    expect(PATHS.map(path => getStateFromPath(path, second.config))).toEqual(
      before,
    );
    expect([first.compiles(), second.compiles()]).toEqual([1, 1]);
    const changed = counted({...CONFIG.screens, Settings: 'preferences'});
    expect(
      getStateFromPath('/preferences', changed.config)!.routes[0]!.name,
    ).toBe('Settings');
    expect(getStateFromPath('/settings', changed.config)!.routes[0]!.name).toBe(
      'NotFound',
    );
    expect(changed.compiles()).toBe(1);
  });

  it('typed links to the root path, rendered many times, compile the config once', () => {
    const {config, compiles} = counted(CONFIG.screens);
    function Links() {
      return (
        <>
          {Array.from({length: 20}, (_, index) => (
            <Link<Root> key={index} id={`home-${index}`} screen="Main">
              home
            </Link>
          ))}
        </>
      );
    }
    const linking = {
      prefixes: ['astryx://'],
      config,
      getInitialURL: () => null,
      subscribe: () => undefined,
    };
    const tree = mount(<App linking={linking} extra={<Links />} />);
    // Each link's href is '/', which checks getStateFromPath('/') during render (twice per render under StrictMode).
    expect(JSON.stringify(tree.toJSON())).toContain('home');
    act(() =>
      tree.update(
        <React.StrictMode>
          <App linking={linking} extra={<Links />} />
        </React.StrictMode>,
      ),
    );
    expect(compiles()).toBe(1);
  });
});

describe('matcher', () => {
  it('an exact shorter pattern beats an optional param or an empty wildcard: "/" opens Main, "feed" beats "feed/*"', () => {
    expect(getStateFromPath('/', CONFIG)!.routes[0]!.name).toBe('Main');
    const config: LinkingConfig = {
      screens: {Feed: 'feed', FeedRest: 'feed/*', Item: 'item/:id?'},
    };
    expect(getStateFromPath('/feed', config)!.routes[0]!.name).toBe('Feed');
    expect(getStateFromPath('/feed/x', config)!.routes[0]!.name).toBe(
      'FeedRest',
    );
    expect(
      getStateFromPath('/item', {
        screens: {ItemList: 'item', Item: 'item/:id?'},
      })!.routes[0]!.name,
    ).toBe('ItemList');
  });

  it('backtracks over an optional param before a static segment', () => {
    const config: LinkingConfig = {screens: {Edit: 'item/:id?/edit'}};
    expect(getStateFromPath('/item/edit', config)!.routes[0]).toMatchObject({
      name: 'Edit',
    });
    expect(
      getStateFromPath('/item/edit', config)!.routes[0]!.params,
    ).toBeUndefined();
    expect(getStateFromPath('/item/7/edit', config)!.routes[0]!.params).toEqual(
      {id: '7'},
    );
  });

  it('splits a query pair on its first "=", keeps the last of a repeated key, and round-trips %2F in a wildcard', () => {
    expect(
      getStateFromPath('/settings?q=a=b&x=1&x=2', CONFIG)!.routes[0]!.params,
    ).toEqual({q: 'a=b', x: '2'});
    const state = getStateFromPath('/docs/a%2Fb/c', CONFIG)!;
    expect(state.routes[0]!.params).toEqual({'*': 'a%2Fb/c'});
    expect(getPathFromState(state, CONFIG)).toBe('/docs/a%2Fb/c');
  });

  it('a prefix claims an href only at a boundary', () => {
    const prefixes = ['https://example.com', 'astryx://'];
    expect(hrefTarget('https://example.com', prefixes)).toBe('in-app');
    expect(hrefTarget('https://example.com/a/1', prefixes)).toBe('in-app');
    expect(hrefTarget('https://example.com?x=1', prefixes)).toBe('in-app');
    expect(hrefTarget('https://example.com.evil.test/a/1', prefixes)).toBe(
      'external',
    );
    expect(hrefTarget('https://example.community/a', prefixes)).toBe(
      'external',
    );
    expect(inAppPath('astryx://a/1', prefixes)).toBe('/a/1');
    expect(
      inAppPath('https://example.com.evil.test/a/1', prefixes),
    ).toBeUndefined();
  });
});

describe('getPathFromState / getActionFromState', () => {
  it('builds the focused screen path (params stringified, extras in the query) and round-trips', () => {
    for (const path of [
      '/a/42?mode=full',
      '/activity/unread',
      '/docs/guides/start',
      '/settings',
      '/feed',
    ]) {
      expect(getPathFromState(getStateFromPath(path, CONFIG)!, CONFIG)).toBe(
        path,
      );
    }
    expect(
      getPathFromState(
        {
          routes: [
            {name: 'Main', params: {screen: 'Activity', params: {filter: 'x'}}},
          ],
        },
        CONFIG,
      ),
    ).toBe('/activity/x');
    expect(
      getPathFromState(
        {routes: [{name: 'Main', state: {routes: [{name: 'Activity'}]}}]},
        CONFIG,
      ),
    ).toBe('/activity');
  });

  it('turns a linked state into one navigate with nested params (initial: false when a route stays under)', () => {
    expect(
      getActionFromState(getStateFromPath('/activity/u', CONFIG)!),
    ).toEqual({
      type: 'NAVIGATE',
      payload: {
        name: 'Main',
        params: {
          screen: 'Activity',
          params: {filter: 'u'},
          path: '/activity/u',
        },
        pop: true,
      },
    });
    expect(
      getActionFromState({
        routes: [
          {
            name: 'A',
            state: {
              index: 1,
              routes: [{name: 'I'}, {name: 'P', params: {n: 1}}],
            },
          },
        ],
      }),
    ).toEqual({
      type: 'NAVIGATE',
      payload: {
        name: 'A',
        params: {screen: 'P', params: {n: 1}, initial: false},
        pop: true,
      },
    });
  });
});

// Integration

let nav: Record<string, ScreenProps['navigation']> = {};
function screen(name: string) {
  return function ScreenComponent({navigation, route}: ScreenProps) {
    nav[name] = navigation;
    return <Text>{`${name}:${JSON.stringify(route.params ?? null)}`}</Text>;
  };
}
const Feed = screen('Feed');
const Activity = screen('Activity');
const Viewer = screen('Viewer');
const Docs = screen('Docs');
const NotFound = screen('NotFound');
const Settings = screen('Settings');

const TabsNav = createTabs<Tabs>();
function MainTabs() {
  const Tabs = TabsNav;
  return (
    <Tabs.Navigator render="drawn">
      <Tabs.Screen name="Feed" component={Feed} />
      <Tabs.Screen name="Activity" component={Activity} />
    </Tabs.Navigator>
  );
}
const MainTabsMemo = React.memo(MainTabs);

const Stack = createStack<Root>();
function App(
  props: Partial<React.ComponentProps<typeof NavigationRoot>> & {
    extra?: React.ReactNode;
  },
) {
  const {extra, ...rest} = props;
  return (
    <NavigationRoot {...rest}>
      {extra}
      <Stack.Navigator>
        <Stack.Screen name="Main" component={MainTabsMemo} />
        <Stack.Screen name="Viewer" component={Viewer} />
        <Stack.Screen name="Docs" component={Docs} />
        <Stack.Screen name="Settings" component={Settings} />
        <Stack.Screen name="NotFound" component={NotFound} />
      </Stack.Navigator>
    </NavigationRoot>
  );
}

/** The pressable a library component with `id` renders (its base target carries testID). */
function press(tree: ReactTestRenderer, id: string): void {
  const target = tree.root.findAll(
    node =>
      node.props.testID === id && typeof node.props.onPress === 'function',
  )[0];
  if (!target) {
    throw new Error(`no pressable ${id}`);
  }
  act(() => target.props.onPress());
}

const mounted: ReactTestRenderer[] = [];
function mount(element: React.ReactElement): ReactTestRenderer {
  let tree: ReactTestRenderer | undefined;
  act(() => {
    tree = renderer.create(<React.StrictMode>{element}</React.StrictMode>);
  });
  mounted.push(tree!);
  return tree!;
}

/** Lets pending promise chains (initial URL, saved state) settle; timers run separately, in a sync act. */
async function flushPromises(): Promise<void> {
  await act(async () => {
    for (let i = 0; i < 10; i += 1) {
      await Promise.resolve();
    }
  });
}

async function mountAsync(
  element: React.ReactElement,
): Promise<ReactTestRenderer> {
  let tree: ReactTestRenderer | undefined;
  await act(async () => {
    tree = renderer.create(<React.StrictMode>{element}</React.StrictMode>);
  });
  mounted.push(tree!);
  await flushPromises();
  return tree!;
}

function names(ref: ReturnType<typeof createNavigationRef<Root>>): string[] {
  const out: string[] = [];
  let node: NavigatorState | undefined = ref.getRootState();
  while (node) {
    const route = node.routes[node.index]!;
    out.push(route.name);
    node = route.state as NavigatorState | undefined;
  }
  return out;
}

let hosts: NavigationHostsMock;
beforeEach(() => {
  nav = {};
  (Linking.openURL as jest.Mock).mockClear();
  hosts = mockNavigationHosts();
});
afterEach(() => {
  // Unmounted, so no root stays registered for Android back across tests.
  for (const tree of mounted.splice(0)) {
    try {
      act(() => tree.unmount());
    } catch {
      // already unmounted by the test
    }
  }
  hosts.restore();
});

describe('linking at the root', () => {
  it('opens the initial URL (synchronous) and later URLs; overrides replace the matcher', () => {
    let emit: ((url: string) => void) | undefined;
    const ref = createNavigationRef<Root>();
    const linking: LinkingOptions<Root> = {
      prefixes: ['astryx://'],
      config: CONFIG,
      getInitialURL: () => 'astryx://a/5',
      subscribe: listener => {
        emit = listener;
        return () => {
          emit = undefined;
        };
      },
    };
    mount(<App ref={ref} linking={linking} />);
    expect(names(ref)).toEqual(['Viewer']);
    expect(ref.getCurrentRoute()!.params).toEqual({id: 5});
    act(() => emit!('astryx://activity/new'));
    expect(names(ref)).toEqual(['Main', 'Activity']);
    act(() => emit!('https://elsewhere.example/a/1'));
    expect(names(ref)).toEqual(['Main', 'Activity']);
  });

  it('a link to a screen already in the stack goes back to it, dropping a modal route above it (not a second copy over the modal)', () => {
    let emit: ((url: string) => void) | undefined;
    const ref = createNavigationRef<Root>();
    const ModalStack = createStack<Root>();
    const linking: LinkingOptions<Root> = {
      prefixes: ['astryx://'],
      config: CONFIG,
      getInitialURL: () => 'astryx://feed',
      subscribe: listener => {
        emit = listener;
        return () => {
          emit = undefined;
        };
      },
    };
    // Not under StrictMode: the modal route's drawn sheet attaches its scroll source through findNodeHandle.
    let tree: ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(
        <NavigationRoot ref={ref} linking={linking}>
          <ModalStack.Navigator>
            <ModalStack.Screen name="Main" component={MainTabsMemo} />
            <ModalStack.Screen
              name="Viewer"
              component={Viewer}
              options={{presentation: 'fullScreenModal'}}
            />
            <ModalStack.Screen name="Settings" component={Settings} />
          </ModalStack.Navigator>
        </NavigationRoot>,
      );
    });
    act(() => ref.navigate('Viewer', {id: 1}));
    expect(ref.getRootState()!.routes.map(route => route.name)).toEqual([
      'Main',
      'Viewer',
    ]);
    act(() => emit!('astryx://activity/x'));
    expect(ref.getRootState()!.routes.map(route => route.name)).toEqual([
      'Main',
    ]);
    expect(names(ref)).toEqual(['Main', 'Activity']);
    expect(ref.getCurrentRoute()!.params).toEqual({filter: 'x'});
    // A link to a screen not in the stack still opens it on top.
    act(() => emit!('astryx://settings'));
    expect(ref.getRootState()!.routes.map(route => route.name)).toEqual([
      'Main',
      'Settings',
    ]);
    act(() => tree!.unmount());
  });

  it('a link that would drop a guarded modal route asks the guard (once) and drops nothing', () => {
    let emit: ((url: string) => void) | undefined;
    const ref = createNavigationRef<Root>();
    const GuardStack = createStack<Root>();
    const onPrevented = jest.fn();
    function GuardedViewer() {
      usePreventRemove(true, onPrevented);
      return <Text>guarded</Text>;
    }
    const linking: LinkingOptions<Root> = {
      prefixes: ['astryx://'],
      config: CONFIG,
      getInitialURL: () => 'astryx://feed',
      subscribe: listener => {
        emit = listener;
        return () => {
          emit = undefined;
        };
      },
    };
    let tree: ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(
        <NavigationRoot ref={ref} linking={linking}>
          <GuardStack.Navigator>
            <GuardStack.Screen name="Main" component={MainTabsMemo} />
            <GuardStack.Screen
              name="Viewer"
              component={GuardedViewer}
              options={{presentation: 'fullScreenModal'}}
            />
          </GuardStack.Navigator>
        </NavigationRoot>,
      );
    });
    act(() => ref.navigate('Viewer', {id: 1}));
    act(() => emit!('astryx://activity/x'));
    expect(ref.getRootState()!.routes.map(route => route.name)).toEqual([
      'Main',
      'Viewer',
    ]);
    expect(onPrevented).toHaveBeenCalledTimes(1);
    act(() => tree!.unmount());
  });

  it('getStateFromPath and getActionFromState overrides are used', () => {
    let emit: ((url: string) => void) | undefined;
    const ref = createNavigationRef<Root>();
    const getStateFromPathOverride = jest.fn(
      (path: string, config: LinkingConfig<Root> | undefined) =>
        path === '/legacy'
          ? {routes: [{name: 'Settings'}]}
          : getStateFromPath(path, config),
    );
    const getActionFromStateOverride = jest.fn(() => ({
      type: 'NAVIGATE',
      payload: {name: 'Docs', params: {rest: 'override'}},
    }));
    mount(
      <App
        ref={ref}
        linking={{
          prefixes: ['astryx://'],
          config: CONFIG,
          getInitialURL: () => 'astryx://legacy',
          subscribe: l => {
            emit = l;
          },
          getStateFromPath: getStateFromPathOverride,
          getActionFromState: getActionFromStateOverride,
        }}
      />,
    );
    expect(names(ref)).toEqual(['Settings']);
    act(() => emit!('astryx://a/1'));
    expect(getActionFromStateOverride).toHaveBeenCalled();
    expect(names(ref)).toEqual(['Docs']);
  });

  it('waits for an asynchronous initial URL (fallback meanwhile)', async () => {
    const ref = createNavigationRef<Root>();
    const getInitialURL = () => Promise.resolve('astryx://docs/x/y');
    const tree = await mountAsync(
      <App
        ref={ref}
        linking={{
          prefixes: ['astryx://'],
          config: CONFIG,
          getInitialURL,
          subscribe: () => undefined,
        }}
        fallback={<Text>loading</Text>}
      />,
    );
    expect(JSON.stringify(tree.toJSON())).not.toContain('loading');
    expect(names(ref)).toEqual(['Docs']);
    expect(ref.getCurrentRoute()!.params).toEqual({'*': 'x/y'});
  });

  it('routes library hrefs in-app and builds/follows typed links', () => {
    const ref = createNavigationRef<Root>();
    let builder: ReturnType<typeof useLinkBuilder<Root>> | undefined;
    let linkTo: ReturnType<typeof useLinkTo<Root>> | undefined;
    function Tools() {
      builder = useLinkBuilder<Root>();
      linkTo = useLinkTo<Root>();
      return (
        <>
          <Link<Root> id="screen-link" screen="Viewer" params={{id: 9}}>
            open
          </Link>
          <Link<Root> id="href-link" href="https://example.com/x">
            web
          </Link>
        </>
      );
    }
    const tree = mount(
      <App
        ref={ref}
        linking={{
          prefixes: ['astryx://'],
          config: CONFIG,
          getInitialURL: () => null,
          subscribe: () => undefined,
        }}
        extra={<Tools />}
      />,
    );
    expect(builder!.buildHref('Viewer', {id: 3})).toBe('/a/3');
    expect(builder!.buildAction('astryx://settings')).toEqual({
      type: 'NAVIGATE',
      payload: {name: 'Settings', path: '/settings', pop: true},
    });
    press(tree, 'screen-link');
    expect(names(ref)).toEqual(['Viewer']);
    expect(ref.getCurrentRoute()!.params).toEqual({id: 9});
    act(() => linkTo!('/activity'));
    expect(names(ref)).toEqual(['Main', 'Activity']);
    act(() => linkTo!({screen: 'Settings'}));
    expect(names(ref)).toEqual(['Settings']);
    press(tree, 'href-link');
    expect(Linking.openURL).toHaveBeenCalledWith('https://example.com/x');
  });

  it('a screen link without a linking config navigates on press', () => {
    const ref = createNavigationRef<Root>();
    function Tools() {
      return (
        <Link<Root> id="plain" screen="Settings">
          settings
        </Link>
      );
    }
    const tree = mount(<App ref={ref} extra={<Tools />} />);
    press(tree, 'plain');
    expect(names(ref)).toEqual(['Settings']);
  });
});

function memoryStorage(
  initial?: string,
): PersistenceStorage & {saved: string[]} {
  let value = initial ?? null;
  const saved: string[] = [];
  return {
    saved,
    get: () => value,
    set: (_key, next) => {
      value = next;
      saved.push(next);
    },
  };
}

describe('linking: bounds and ordering', () => {
  it('an initial URL that never comes does not hold first render past the bound', async () => {
    const ref = createNavigationRef<Root>();
    const tree = await mountAsync(
      <App
        ref={ref}
        fallback={<Text>wait</Text>}
        linking={{
          prefixes: ['astryx://'],
          config: CONFIG,
          getInitialURL: () => new Promise<string | null>(() => {}),
          subscribe: () => undefined,
        }}
      />,
    );
    expect(JSON.stringify(tree.toJSON())).toContain('wait');
    act(() => {
      jest.advanceTimersByTime(1001);
    });
    await flushPromises();
    expect(names(ref)).toEqual(['Main', 'Feed']);
  });

  it('a URL that arrives while the initial state resolves is queued, then opened', async () => {
    let emit: ((url: string) => void) | undefined;
    let finish: ((url: string | null) => void) | undefined;
    const ref = createNavigationRef<Root>();
    await mountAsync(
      <App
        ref={ref}
        linking={{
          prefixes: ['astryx://'],
          config: CONFIG,
          getInitialURL: () =>
            new Promise<string | null>(resolve => (finish = resolve)),
          subscribe: listener => {
            emit = listener;
            return () => {};
          },
        }}
      />,
    );
    act(() => emit!('astryx://settings'));
    await act(async () => finish!(null));
    await flushPromises();
    expect(names(ref)).toEqual(['Settings']);
  });

  it('an in-app href no screen matches is a development error, never handed to the system', () => {
    const error = jest.spyOn(console, 'error').mockImplementation(() => {});
    const strict: LinkingConfig<Root> = {
      screens: {
        Main: {path: '', screens: {Feed: 'feed', Activity: 'activity'}},
        Settings: 'settings',
      },
    };
    const ref = createNavigationRef<Root>();
    const tree = mount(
      <App
        ref={ref}
        linking={{
          prefixes: ['astryx://'],
          config: strict,
          getInitialURL: () => null,
          subscribe: () => undefined,
        }}
        extra={
          <Link<Root> id="href-link" href="/no/such/screen">
            nowhere
          </Link>
        }
      />,
    );
    press(tree, 'href-link');
    expect(Linking.openURL).not.toHaveBeenCalled();
    expect(
      error.mock.calls.some(call =>
        String(call[0]).includes('/no/such/screen'),
      ),
    ).toBe(true);
    error.mockRestore();
  });
});

describe('persistence', () => {
  it('envelopes are versioned and integrity-checked', () => {
    const state: NavigatorState = {
      key: 's',
      type: 'stack',
      index: 0,
      routeNames: ['A'],
      routes: [{key: 'a', name: 'A'}],
      stale: false,
    };
    const saved = envelope(state, 1);
    expect(saved).toEqual({
      version: 1,
      routeTreeHash: routeTreeHash(state),
      savedAt: 1,
      state,
    });
    expect(openEnvelope(JSON.stringify(saved))).toEqual(state);
    expect(
      openEnvelope(JSON.stringify({...saved, version: 2})),
    ).toBeUndefined();
    expect(
      openEnvelope(JSON.stringify({...saved, routeTreeHash: 'nope'})),
    ).toBeUndefined();
    expect(openEnvelope('{bad json')).toBeUndefined();
    expect(openEnvelope(null)).toBeUndefined();
  });

  it('saves changes (debounced) and restores them on the next start', async () => {
    const storage = memoryStorage();
    const first = createNavigationRef<Root>();
    const tree = await mountAsync(
      <App ref={first} persistence={{key: 'nav', storage}} />,
    );
    act(() => first.navigate('Viewer', {id: 1}));
    act(() => first.navigate('Settings'));
    act(() => jest.advanceTimersByTime(400));
    expect(storage.saved).toHaveLength(1);
    act(() => tree.unmount());
    const second = createNavigationRef<Root>();
    await mountAsync(<App ref={second} persistence={{key: 'nav', storage}} />);
    expect(names(second)).toEqual(['Settings']);
    expect(second.getRootState()!.routes.map(route => route.name)).toEqual([
      'Main',
      'Viewer',
      'Settings',
    ]);
  });

  it('a deep link wins over saved state; saved state from a changed app is dropped', async () => {
    const storage = memoryStorage();
    const ref = createNavigationRef<Root>();
    const tree = await mountAsync(
      <App ref={ref} persistence={{key: 'nav', storage}} />,
    );
    act(() => ref.navigate('Viewer', {id: 1}));
    act(() => jest.advanceTimersByTime(400));
    act(() => tree.unmount());
    const linked = createNavigationRef<Root>();
    const linkedTree = await mountAsync(
      <App
        ref={linked}
        persistence={{key: 'nav', storage}}
        linking={{
          prefixes: ['astryx://'],
          config: CONFIG,
          getInitialURL: () => 'astryx://settings',
          subscribe: () => undefined,
        }}
      />,
    );
    expect(names(linked)).toEqual(['Settings']);
    act(() => linkedTree.unmount());
    // The same saved state, read by an app whose root stack has different screens.
    const Changed = createStack<{Main: undefined; Other: undefined}>();
    const changed = createNavigationRef();
    await mountAsync(
      <NavigationRoot ref={changed} persistence={{key: 'nav', storage}}>
        <Changed.Navigator>
          <Changed.Screen name="Main" component={Feed} />
          <Changed.Screen name="Other" component={Settings} />
        </Changed.Navigator>
      </NavigationRoot>,
    );
    expect(changed.getRootState()!.routes.map(route => route.name)).toEqual([
      'Main',
    ]);
  });

  it('a screen restored from a changed app never mounts; a navigator type change is a change', async () => {
    const storage = memoryStorage();
    const ref = createNavigationRef<Root>();
    const tree = await mountAsync(
      <App ref={ref} persistence={{key: 'nav', storage}} />,
    );
    act(() => ref.navigate('Viewer', {id: 1}));
    act(() => jest.advanceTimersByTime(400));
    act(() => tree.unmount());
    const mountedNames: string[] = [];
    function Tracked({route}: ScreenProps) {
      useEffect(() => {
        mountedNames.push(route.name);
      }, [route.name]);
      return <Text>{route.name}</Text>;
    }
    // The root stack gained a screen since the save.
    const Changed = createStack<Root & {Extra: undefined}>();
    const changed = createNavigationRef();
    await mountAsync(
      <NavigationRoot ref={changed} persistence={{key: 'nav', storage}}>
        <Changed.Navigator>
          <Changed.Screen name="Main" component={Tracked} />
          <Changed.Screen name="Viewer" component={Tracked} />
          <Changed.Screen name="Docs" component={Tracked} />
          <Changed.Screen name="Settings" component={Tracked} />
          <Changed.Screen name="NotFound" component={Tracked} />
          <Changed.Screen name="Extra" component={Tracked} />
        </Changed.Navigator>
      </NavigationRoot>,
    );
    expect(mountedNames).not.toContain('Viewer');
    expect(changed.getRootState()!.routes.map(route => route.name)).toEqual([
      'Main',
    ]);
    // Same screen names, another navigator type (tabs instead of a stack): dropped too.
    const AsTabs = createTabs<Root>();
    const tabsRef = createNavigationRef();
    await mountAsync(
      <NavigationRoot ref={tabsRef} persistence={{key: 'nav', storage}}>
        <AsTabs.Navigator render="drawn">
          <AsTabs.Screen name="Main" component={Tracked} />
          <AsTabs.Screen name="Viewer" component={Tracked} />
          <AsTabs.Screen name="Docs" component={Tracked} />
          <AsTabs.Screen name="Settings" component={Tracked} />
          <AsTabs.Screen name="NotFound" component={Tracked} />
        </AsTabs.Navigator>
      </NavigationRoot>,
    );
    expect(tabsRef.getRootState()!.type).toBe('tabs');
    expect(tabsRef.getRootState()!.index).toBe(0);
  });

  it('the envelope hash covers the app route tree: type, screen names and owning screen', () => {
    const child: NavigatorState = {
      key: 'c',
      type: 'tabs',
      index: 0,
      routeNames: ['X'],
      routes: [{key: 'x', name: 'X'}],
      stale: false,
    };
    const a: NavigatorState = {
      key: 's',
      type: 'stack',
      index: 0,
      routeNames: ['A', 'B'],
      routes: [{key: 'a', name: 'A', state: child}],
      stale: false,
    };
    const b: NavigatorState = {
      ...a,
      routes: [{key: 'b', name: 'B', state: child}],
    };
    expect(routeTreeHash(a)).not.toBe(routeTreeHash(b));
    expect(
      routeTreeHash(a, key =>
        key === 's' ? {routeNames: ['A', 'B', 'C']} : undefined,
      ),
    ).not.toBe(routeTreeHash(a));
  });

  it('a slow store does not hold first render past the time bound', async () => {
    const ref = createNavigationRef<Root>();
    const storage: PersistenceStorage = {
      get: () => new Promise(() => {}),
      set: () => {},
    };
    const tree = await mountAsync(
      <App
        ref={ref}
        persistence={{key: 'nav', storage, timeoutMs: 50}}
        fallback={<Text>wait</Text>}
      />,
    );
    expect(JSON.stringify(tree.toJSON())).toContain('wait');
    act(() => {
      jest.advanceTimersByTime(60);
    });
    await flushPromises();
    expect(JSON.stringify(tree.toJSON())).not.toContain('wait');
    expect(names(ref)).toEqual(['Main', 'Feed']);
  });
});

describe('Android back', () => {
  let handlers: Array<() => boolean | null | undefined>;
  let spy: jest.SpyInstance;
  beforeEach(() => {
    handlers = [];
    spy = jest.spyOn(BackHandler, 'addEventListener').mockImplementation(((
      _event: string,
      handler: () => boolean | null | undefined,
    ) => {
      handlers.push(handler);
      return {remove: () => (handlers = handlers.filter(h => h !== handler))};
    }) as never);
  });
  afterEach(() => spy.mockRestore());
  /** React Native's order: the most recent listener first, until one returns true. */
  const pressBack = () =>
    [...handlers].reverse().some(handler => handler() === true);

  it('goes back from the focused navigator, lets registered consumers go first, and exits at the root', () => {
    const ref = createNavigationRef<Root>();
    let open = false;
    function Sheet() {
      useBackHandler(() => {
        open = false;
        return true;
      }, open);
      return null;
    }
    const tree = mount(<App ref={ref} extra={<Sheet />} />);
    act(() => ref.navigate('Main', {screen: 'Activity'}));
    act(() => ref.navigate('Viewer', {id: 1}));
    let handled = false;
    act(() => {
      handled = pressBack();
    });
    expect(handled).toBe(true);
    expect(names(ref)).toEqual(['Main', 'Activity']);
    // Tabs history: Activity → Feed.
    act(() => {
      pressBack();
    });
    expect(names(ref)).toEqual(['Main', 'Feed']);
    // A registered consumer takes the press first.
    open = true;
    act(() =>
      tree.update(
        <React.StrictMode>
          <App ref={ref} extra={<Sheet />} />
        </React.StrictMode>,
      ),
    );
    expect(BackRegistry.size()).toBe(1);
    act(() => {
      handled = pressBack();
    });
    expect(handled).toBe(true);
    expect(open).toBe(false);
    act(() =>
      tree.update(
        <React.StrictMode>
          <App ref={ref} extra={<Sheet />} />
        </React.StrictMode>,
      ),
    );
    expect(BackRegistry.size()).toBe(0);
    // At the root nothing handles it: the system finishes (backgrounds the app).
    act(() => {
      handled = pressBack();
    });
    expect(handled).toBe(false);
  });
});

describe('Android back order', () => {
  let handlers: Array<() => boolean | null | undefined>;
  let spy: jest.SpyInstance;
  beforeEach(() => {
    handlers = [];
    spy = jest.spyOn(BackHandler, 'addEventListener').mockImplementation(((
      _event: string,
      handler: () => boolean | null | undefined,
    ) => {
      handlers.push(handler);
      return {remove: () => (handlers = handlers.filter(h => h !== handler))};
    }) as never);
  });
  afterEach(() => spy.mockRestore());

  it('a consumer on the top screen registered at mount runs before the root (one BackHandler subscriber)', () => {
    const ref = createNavigationRef<Root>();
    let consumed = 0;
    function Consuming({navigation}: ScreenProps) {
      nav.Viewer = navigation;
      useBackHandler(() => {
        consumed += 1;
        return true;
      });
      return <Text>viewer</Text>;
    }
    const S = createStack<Root>();
    mount(
      <NavigationRoot
        ref={ref}
        initialState={{
          index: 1,
          routes: [{name: 'Main'}, {name: 'Viewer', params: {id: 1}}],
        }}>
        <S.Navigator>
          <S.Screen name="Main" component={Feed} />
          <S.Screen name="Viewer" component={Consuming} />
        </S.Navigator>
      </NavigationRoot>,
    );
    expect(handlers).toHaveLength(1);
    let handled = false;
    act(() => {
      handled = handlers[0]!() === true;
    });
    expect(handled).toBe(true);
    expect(consumed).toBe(1);
    expect(ref.getRootState()!.routes).toHaveLength(2);
  });
});

describe('inspector', () => {
  it('shows the tree and the actions dispatched while open', () => {
    const ref = createNavigationRef<Root>();
    let inspection: ReturnType<typeof useNavigationInspector> | undefined;
    function Inspector() {
      inspection = useNavigationInspector();
      useEffect(() => undefined, []);
      return null;
    }
    const error = jest.spyOn(console, 'error').mockImplementation(() => {});
    mount(<App ref={ref} extra={<Inspector />} />);
    act(() => ref.navigate('Viewer', {id: 2}));
    act(() => ref.dispatch({type: 'NAVIGATE', payload: {name: 'Nowhere'}}));
    expect(inspection!.state!.routes.map(route => route.name)).toEqual([
      'Main',
      'Viewer',
    ]);
    expect(
      inspection!.actions.map(entry => [entry.action.type, entry.handled]),
    ).toEqual([
      ['NAVIGATE', true],
      ['NAVIGATE', false],
    ]);
    act(() => inspection!.clear());
    expect(inspection!.actions).toEqual([]);
    error.mockRestore();
  });
});

describe("the project host's link prefixes (prelude revision 2)", () => {
  const scope = globalThis as {__astryxPreviewPrelude?: unknown};
  function hosted<T>(prefixes: readonly string[], run: () => T): T {
    Object.defineProperty(scope, '__astryxPreviewPrelude', {
      value: {version: 2, linkPrefixes: prefixes},
      configurable: true,
      writable: true,
    });
    try {
      return run();
    } finally {
      delete scope.__astryxPreviewPrelude;
    }
  }
  const own = (getInitialURL: () => string): LinkingOptions<Root> => ({
    prefixes: ['trufflecafe://'],
    config: CONFIG,
    getInitialURL,
    subscribe: () => undefined,
  });

  it('inside a Preview project, an astryx:// route opens that screen though the app names only its own scheme', () => {
    const warn = jest
      .spyOn(console, 'warn')
      .mockImplementation(() => undefined);
    try {
      hosted(['astryx://'], () => {
        const ref = createNavigationRef<Root>();
        mount(<App ref={ref} linking={own(() => 'astryx://a/5')} />);
        expect(names(ref)).toEqual(['Viewer']);
        expect(ref.getCurrentRoute()!.params).toEqual({id: 5});
      });
      expect(warn).not.toHaveBeenCalled();
    } finally {
      warn.mockRestore();
    }
  });

  it('a standalone app ignores astryx:// (no host prefixes) and says so in development; so does any unmatched prefix', () => {
    const warn = jest
      .spyOn(console, 'warn')
      .mockImplementation(() => undefined);
    try {
      const ref = createNavigationRef<Root>();
      mount(<App ref={ref} linking={own(() => 'astryx://a/5')} />);
      expect(names(ref)).toEqual(['Main', 'Feed']);
      expect(warn).toHaveBeenCalledWith(
        expect.stringContaining(
          'the initial URL "astryx://a/5" is under none of the linking prefixes (trufflecafe://)',
        ),
      );
      warn.mockClear();
      const other = createNavigationRef<Root>();
      mount(<App ref={other} linking={own(() => 'otherapp://a/5')} />);
      expect(names(other)).toEqual(['Main', 'Feed']);
      expect(warn).toHaveBeenCalledWith(
        expect.stringContaining(
          '"otherapp://a/5" is under none of the linking prefixes',
        ),
      );
      // The app's own scheme opens with no warning.
      warn.mockClear();
      const mine = createNavigationRef<Root>();
      mount(<App ref={mine} linking={own(() => 'trufflecafe://a/7')} />);
      expect(names(mine)).toEqual(['Viewer']);
      expect(warn).not.toHaveBeenCalled();
    } finally {
      warn.mockRestore();
    }
  });

  it("the host app's project host supplies no prefixes: an app-level astryx:// URL reaching the project's Linking routes nothing", () => {
    hosted([], () => {
      let emit: ((url: string) => void) | undefined;
      const ref = createNavigationRef<Root>();
      const linking: LinkingOptions<Root> = {
        prefixes: ['trufflecafe://'],
        config: CONFIG,
        getInitialURL: () => null,
        subscribe: listener => {
          emit = listener;
          return () => {
            emit = undefined;
          };
        },
      };
      mount(<App ref={ref} linking={linking} />);
      act(() => emit!('astryx://activity/new'));
      act(() => emit!('astryx://preview?url=https%3A%2F%2Fexample.com'));
      expect(names(ref)).toEqual(['Main', 'Feed']);
      // Its own scheme still routes.
      act(() => emit!('trufflecafe://activity/new'));
      expect(names(ref)).toEqual(['Main', 'Activity']);
    });
  });

  it('only the marker supplies host prefixes: a marker without linkPrefixes (revision 1) or with bad values adds none', () => {
    const warn = jest
      .spyOn(console, 'warn')
      .mockImplementation(() => undefined);
    try {
      hosted([1 as unknown as string, ''], () => {
        const ref = createNavigationRef<Root>();
        mount(<App ref={ref} linking={own(() => 'astryx://a/5')} />);
        expect(names(ref)).toEqual(['Main', 'Feed']);
      });
    } finally {
      warn.mockRestore();
    }
  });
});

describe("development messages never print a link's fragment (a sealed Preview link carries its key there)", () => {
  it('redactFragments shows every fragment as #…', () => {
    expect(redactFragments('astryx://preview?bundle=abc#secretKey')).toBe(
      'astryx://preview?bundle=abc#…',
    );
    expect(redactFragments('"astryx://a#one" and "b://c#two"')).toBe(
      '"astryx://a#…" and "b://c#…"',
    );
    expect(redactFragments('astryx://no-fragment')).toBe(
      'astryx://no-fragment',
    );
  });

  it("a link that can't be opened, an initial URL under no prefix and an in-app link with no screen log no fragment", () => {
    const warn = jest
      .spyOn(console, 'warn')
      .mockImplementation(() => undefined);
    const error = jest
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    try {
      reportLinkError(
        'astryx://preview?bundle=abc#secretKey',
        new URIError('URI malformed at #secretKey'),
        undefined,
      );
      const ref = createNavigationRef<Root>();
      mount(
        <App
          ref={ref}
          linking={{
            prefixes: ['trufflecafe://'],
            config: CONFIG,
            getInitialURL: () => 'astryx://preview#secretKey',
            subscribe: () => undefined,
          }}
        />,
      );
      const logged = [...warn.mock.calls, ...error.mock.calls]
        .map(call => call.map(String).join(' '))
        .join('\n');
      expect(logged).toContain('#…');
      expect(logged).not.toContain('secretKey');
    } finally {
      warn.mockRestore();
      error.mockRestore();
    }
  });
});

describe('a link to another tab keeps every other tab as it is', () => {
  // The shape of a tabbed app (the doc app's): a root stack whose first route holds the tabs, each tab a stack, with
  // `initialRouteName` at every level so a link builds the routes under the linked one. UITabBarController keeps each
  // tab's navigation controller (and its pushed view controllers) when another tab is selected; a link must too.
  type ListParams = {List: undefined; Item: {id: string}};
  type TabParams = {
    ATab: NavigatorScreenParams<ListParams> | undefined;
    BTab: NavigatorScreenParams<ListParams> | undefined;
  };
  type RootParams = {
    Home: NavigatorScreenParams<TabParams> | undefined;
    Modal: undefined;
  };
  const TAB_CONFIG: LinkingConfig<RootParams> = {
    initialRouteName: 'Home',
    screens: {
      Modal: 'modal',
      Home: {
        initialRouteName: 'ATab',
        screens: {
          ATab: {initialRouteName: 'List', screens: {List: 'a', Item: 'a/:id'}},
          BTab: {initialRouteName: 'List', screens: {List: 'b', Item: 'b/:id'}},
        },
      },
    },
  };
  const mounts: Record<string, number> = {};
  const unmounts: Record<string, number> = {};
  function counted(label: string) {
    return function CountedScreen({route}: ScreenProps) {
      const key = `${label}:${route.name}:${JSON.stringify(route.params ?? null)}`;
      useEffect(() => {
        mounts[key] = (mounts[key] ?? 0) + 1;
        return () => {
          unmounts[key] = (unmounts[key] ?? 0) + 1;
        };
      }, [key]);
      return <Text>{key}</Text>;
    };
  }
  const RootStack = createStack<RootParams>();
  const TabNav = createTabs<TabParams>();
  const AStack = createStack<ListParams>();
  const BStack = createStack<ListParams>();
  const AList = counted('A');
  const AItem = counted('A');
  const BList = counted('B');
  const BItem = counted('B');
  function ATab() {
    return (
      <AStack.Navigator render="system">
        <AStack.Screen name="List" component={AList} />
        <AStack.Screen name="Item" component={AItem} />
      </AStack.Navigator>
    );
  }
  function BTab() {
    return (
      <BStack.Navigator render="system">
        <BStack.Screen name="List" component={BList} />
        <BStack.Screen name="Item" component={BItem} />
      </BStack.Navigator>
    );
  }
  function HomeTabs() {
    return (
      <TabNav.Navigator
        render="system"
        screenOptions={{lazy: false}}
        backBehavior="firstRoute">
        <TabNav.Screen name="ATab" component={ATab} />
        <TabNav.Screen name="BTab" component={BTab} />
      </TabNav.Navigator>
    );
  }
  function Modal() {
    return <Text>modal</Text>;
  }

  function setup(initialURL = 'astryx://a') {
    let emit: ((url: string) => void) | undefined;
    for (const key of Object.keys(mounts)) {
      delete mounts[key];
    }
    for (const key of Object.keys(unmounts)) {
      delete unmounts[key];
    }
    const ref = createNavigationRef<RootParams>();
    const linking: LinkingOptions<RootParams> = {
      prefixes: ['astryx://'],
      config: TAB_CONFIG,
      getInitialURL: () => initialURL,
      subscribe: listener => {
        emit = listener;
        return () => {
          emit = undefined;
        };
      },
    };
    let tree: ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(
        <NavigationRoot ref={ref} linking={linking}>
          <RootStack.Navigator render="system">
            <RootStack.Screen name="Home" component={HomeTabs} />
            <RootStack.Screen
              name="Modal"
              component={Modal}
              options={{presentation: 'fullScreenModal'}}
            />
          </RootStack.Navigator>
        </NavigationRoot>,
      );
    });
    mounted.push(tree!);
    return {ref, emit: (url: string) => act(() => emit!(url))};
  }
  const tab = (
    ref: ReturnType<typeof createNavigationRef<RootParams>>,
    name: 'ATab' | 'BTab',
  ) => {
    const tabs = ref.getRootState()!.routes[0]!.state as NavigatorState;
    return tabs.routes.find(route => route.name === name)!.state as
      NavigatorState | undefined;
  };
  const routeNames = (state: NavigatorState | undefined) =>
    state?.routes.map(route => route.name);
  const routeKeys = (state: NavigatorState | undefined) =>
    state?.routes.map(route => route.key);

  it("a link to tab B switches tabs and leaves tab A's pushed screen mounted once, with its stack and keys", () => {
    const {ref, emit} = setup();
    act(() =>
      ref.navigate('Home', {
        screen: 'ATab',
        params: {screen: 'Item', params: {id: '1'}},
      }),
    );
    expect(routeNames(tab(ref, 'ATab'))).toEqual(['List', 'Item']);
    const aKeys = routeKeys(tab(ref, 'ATab'));
    const homeKey = ref.getRootState()!.routes[0]!.key;
    const tabsKey = (ref.getRootState()!.routes[0]!.state as NavigatorState)
      .key;
    expect(mounts['A:Item:{"id":"1"}']).toBe(1);
    emit('astryx://b');
    expect(names(ref as never)).toEqual(['Home', 'BTab', 'List']);
    expect(routeNames(tab(ref, 'ATab'))).toEqual(['List', 'Item']);
    expect(routeKeys(tab(ref, 'ATab'))).toEqual(aKeys);
    expect(ref.getRootState()!.routes[0]!.key).toBe(homeKey);
    expect((ref.getRootState()!.routes[0]!.state as NavigatorState).key).toBe(
      tabsKey,
    );
    expect(mounts['A:Item:{"id":"1"}']).toBe(1);
    expect(unmounts['A:Item:{"id":"1"}']).toBeUndefined();
    expect(mounts['A:List:null']).toBe(1);
    expect(unmounts['A:List:null']).toBeUndefined();
    // Back on tab A (a tab press): the same pushed screen, never re-created.
    act(() => ref.navigate('Home', {screen: 'ATab'}));
    expect(names(ref as never)).toEqual(['Home', 'ATab', 'Item']);
    expect(mounts['A:Item:{"id":"1"}']).toBe(1);
  });

  it('a link into a deep route of tab B pushes there and leaves tab A alone', () => {
    const {ref, emit} = setup();
    act(() =>
      ref.navigate('Home', {
        screen: 'ATab',
        params: {screen: 'Item', params: {id: '1'}},
      }),
    );
    const aKeys = routeKeys(tab(ref, 'ATab'));
    emit('astryx://b/7');
    expect(names(ref as never)).toEqual(['Home', 'BTab', 'Item']);
    expect(routeNames(tab(ref, 'BTab'))).toEqual(['List', 'Item']);
    expect(ref.getCurrentRoute()!.params).toEqual({id: '7'});
    expect(routeKeys(tab(ref, 'ATab'))).toEqual(aKeys);
    expect(mounts['A:Item:{"id":"1"}']).toBe(1);
    expect(unmounts['A:Item:{"id":"1"}']).toBeUndefined();
  });

  it("a link to the current tab's route navigates within it; other tabs keep their screens", () => {
    const {ref, emit} = setup();
    act(() =>
      ref.navigate('Home', {
        screen: 'BTab',
        params: {screen: 'Item', params: {id: '9'}},
      }),
    );
    act(() =>
      ref.navigate('Home', {
        screen: 'ATab',
        params: {screen: 'Item', params: {id: '1'}},
      }),
    );
    const bKeys = routeKeys(tab(ref, 'BTab'));
    emit('astryx://a/2');
    expect(names(ref as never)).toEqual(['Home', 'ATab', 'Item']);
    // Navigate semantics: the top route of that name takes the new params (no getId); it is not pushed again.
    expect(routeNames(tab(ref, 'ATab'))).toEqual(['List', 'Item']);
    expect(ref.getCurrentRoute()!.params).toEqual({id: '2'});
    expect(routeKeys(tab(ref, 'BTab'))).toEqual(bKeys);
    expect(mounts['B:Item:{"id":"9"}']).toBe(1);
    expect(unmounts['B:Item:{"id":"9"}']).toBeUndefined();
    // A link to tab A's root goes back to it inside tab A.
    emit('astryx://a');
    expect(routeNames(tab(ref, 'ATab'))).toEqual(['List']);
    expect(routeKeys(tab(ref, 'BTab'))).toEqual(bKeys);
  });

  it('a link from a modal over the tabs drops the modal and switches tabs without re-creating tab A', () => {
    const {ref, emit} = setup();
    act(() =>
      ref.navigate('Home', {
        screen: 'ATab',
        params: {screen: 'Item', params: {id: '1'}},
      }),
    );
    act(() => ref.navigate('Modal'));
    emit('astryx://b');
    expect(ref.getRootState()!.routes.map(route => route.name)).toEqual([
      'Home',
    ]);
    expect(names(ref as never)).toEqual(['Home', 'BTab', 'List']);
    expect(routeNames(tab(ref, 'ATab'))).toEqual(['List', 'Item']);
    expect(mounts['A:Item:{"id":"1"}']).toBe(1);
    expect(unmounts['A:Item:{"id":"1"}']).toBeUndefined();
  });

  it('a tab left with screens over its linked one keeps them when another tab is linked and it is pressed again (its link is not replayed)', () => {
    const {ref, emit} = setup('astryx://b');
    // A link into tab A (its route now holds {screen: 'List'}), then a screen pushed over the list in tab A.
    emit('astryx://a');
    act(() =>
      ref.navigate('Home', {
        screen: 'ATab',
        params: {screen: 'Item', params: {id: '1'}},
      }),
    );
    act(() =>
      ref.dispatch({type: 'PUSH', payload: {name: 'Item', params: {id: '2'}}}),
    );
    expect(routeNames(tab(ref, 'ATab'))).toEqual(['List', 'Item', 'Item']);
    const aKeys = routeKeys(tab(ref, 'ATab'));
    emit('astryx://b');
    expect(names(ref as never)).toEqual(['Home', 'BTab', 'List']);
    // The tab bar's press (jumpTo, no params) and a navigate to the tab with no params.
    act(() => ref.dispatch({type: 'JUMP_TO', payload: {name: 'ATab'}}));
    expect(routeKeys(tab(ref, 'ATab'))).toEqual(aKeys);
    expect(ref.getCurrentRoute()!.params).toEqual({id: '2'});
    act(() => ref.navigate('Home', {screen: 'BTab'}));
    act(() => ref.navigate('Home', {screen: 'ATab'}));
    expect(routeKeys(tab(ref, 'ATab'))).toEqual(aKeys);
    expect(mounts['A:Item:{"id":"2"}']).toBe(1);
    expect(unmounts['A:Item:{"id":"2"}']).toBeUndefined();
    expect(mounts['A:List:null']).toBe(1);
    // A navigate that brings nested params still goes there inside the tab.
    act(() =>
      ref.navigate('Home', {
        screen: 'ATab',
        params: {screen: 'Item', params: {id: '3'}},
      }),
    );
    expect(routeKeys(tab(ref, 'ATab'))).toEqual(aKeys);
    expect(ref.getCurrentRoute()!.params).toEqual({id: '3'});
  });

  it('a cold start still builds the linked state (tabs, the tab, its stack)', () => {
    const {ref} = setup('astryx://b/3');
    expect(names(ref as never)).toEqual(['Home', 'BTab', 'Item']);
    expect(routeNames(tab(ref, 'BTab'))).toEqual(['List', 'Item']);
    expect(ref.getCurrentRoute()!.params).toEqual({id: '3'});
  });
});
