// Copyright (c) Meta Platforms, Inc. and affiliates.
/**
 * The cold launch's hand-offs with the Android shell (AstryxLaunch, platform/src/performance/launchHold.ts) as the router
 * uses them:
 * - the default linking builds the first state from the launch URL the platform hands over synchronously (a URL, or
 *   null for none), so the first commit shows the linked (or default) screen, never `fallback`, and never Home before a
 *   deep link; where the platform cannot say (no module: iOS, an older binary; a Preview project) the read stays
 *   asynchronous; an app's own getInitialURL and persistence keep their paths;
 * - the first focused screen's first content layout reports firstContent once per runtime.
 */
import React from 'react';
import {Linking, Text, View} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestInstance, ReactTestRenderer} from 'react-test-renderer';
import {mockNavigationHosts} from '../../../platform/src/testing';
import type {NavigationHostsMock} from '../../../platform/src/testing';
import {
  resetLaunchHoldForTesting,
  setLaunchModuleForTesting,
} from '../../../platform/src/performance/launchHold';
import {NavigationRoot, createNavigationRef} from '../index';
import {createStack} from '../stack/createStack';
import type {LinkingConfig, LinkingOptions, PersistenceStorage} from '../index';
import type {NavigatorState} from '../router/types';

type LaunchMock = {
  firstContent: jest.Mock;
  initialURL?: jest.Mock;
  holdUntilFirstContent?: jest.Mock;
};
/** The stand-in AstryxLaunch module (Android's), through the launch hold's seam; null: no module (iOS, an older binary). */
const launch: {module: LaunchMock | null} = {module: null};
const use = (module: LaunchMock | null) => {
  launch.module = module;
  setLaunchModuleForTesting(module);
};

type Root = {Home: undefined; Detail: {id: string}; Settings: undefined};
const CONFIG: LinkingConfig<Root> = {
  screens: {Home: '', Detail: 'detail/:id', Settings: 'settings'},
};

/** Everything the root rendered, in order: the fallback and each screen as it renders (the first entry is the first commit's). */
const rendered: string[] = [];
/** How many renders had happened when the router root claimed the report (-1: not yet). */
let claimAt = -1;
function Fallback() {
  rendered.push('fallback');
  return <Text>fallback</Text>;
}
function screen(name: string) {
  return function Screen() {
    rendered.push(name);
    return <Text>{name}</Text>;
  };
}
const Home = screen('Home');
const Detail = screen('Detail');
const Settings = screen('Settings');
const Stack = createStack<Root>();

function App(props: Partial<React.ComponentProps<typeof NavigationRoot>>) {
  return (
    <NavigationRoot fallback={<Fallback />} {...props}>
      <Stack.Navigator>
        <Stack.Screen name="Home" component={Home} />
        <Stack.Screen name="Detail" component={Detail} />
        <Stack.Screen name="Settings" component={Settings} />
      </Stack.Navigator>
    </NavigationRoot>
  );
}

const DEFAULT_LINKING: LinkingOptions<Root> = {
  prefixes: ['astryx://'],
  config: CONFIG,
};

let hosts: NavigationHostsMock;
const mounted: ReactTestRenderer[] = [];
const globals = globalThis as {__astryxPreviewPrelude?: unknown};
beforeEach(() => {
  rendered.length = 0;
  claimAt = -1;
  resetLaunchHoldForTesting();
  use({
    firstContent: jest.fn(),
    initialURL: jest.fn(() => null),
    holdUntilFirstContent: jest.fn(() => ((claimAt = rendered.length), true)),
  });
  (Linking.getInitialURL as jest.Mock).mockClear();
  hosts = mockNavigationHosts();
});
afterEach(() => {
  for (const tree of mounted.splice(0)) {
    act(() => tree.unmount());
  }
  hosts.restore();
  delete globals.__astryxPreviewPrelude;
  resetLaunchHoldForTesting();
});

/** Mounts and lets the initial reads settle (a synchronous one needs nothing; an asynchronous one resolves here). */
async function mount(element: React.ReactElement): Promise<ReactTestRenderer> {
  let tree: ReactTestRenderer | undefined;
  await act(async () => {
    tree = renderer.create(element);
  });
  mounted.push(tree!);
  await act(async () => {
    for (let i = 0; i < 10; i += 1) {
      await Promise.resolve();
    }
  });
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

describe('the launch URL handed over synchronously (default linking)', () => {
  it('a cold deep link: the first commit shows the linked screen, with no fallback and no Home first', async () => {
    launch.module!.initialURL!.mockReturnValue('astryx://detail/7');
    const ref = createNavigationRef<Root>();
    await mount(<App ref={ref} linking={DEFAULT_LINKING} />);
    expect(rendered[0]).toBe('Detail');
    expect(rendered).not.toContain('fallback');
    expect(rendered).not.toContain('Home');
    expect(names(ref)).toEqual(['Detail']);
    expect(ref.getCurrentRoute()!.params).toEqual({id: '7'});
    expect(Linking.getInitialURL).not.toHaveBeenCalled();
  });

  it('launched without a URL (null): the first commit shows the default screen, no fallback, no asynchronous read', async () => {
    const ref = createNavigationRef<Root>();
    await mount(<App ref={ref} linking={DEFAULT_LINKING} />);
    expect(rendered[0]).toBe('Home');
    expect(rendered).not.toContain('fallback');
    expect(names(ref)).toEqual(['Home']);
    expect(launch.module!.initialURL).toHaveBeenCalled();
    expect(Linking.getInitialURL).not.toHaveBeenCalled();
  });

  it('a launch URL under none of the prefixes is the default state, as the asynchronous read (with its development warning)', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    launch.module!.initialURL!.mockReturnValue('https://elsewhere.example/x');
    const ref = createNavigationRef<Root>();
    await mount(<App ref={ref} linking={DEFAULT_LINKING} />);
    expect(rendered[0]).toBe('Home');
    expect(names(ref)).toEqual(['Home']);
    warn.mockRestore();
  });

  it('no module (iOS, an older binary): fallback first, then the asynchronous Linking.getInitialURL', async () => {
    use(null);
    (Linking.getInitialURL as jest.Mock).mockResolvedValueOnce(
      'astryx://settings',
    );
    const ref = createNavigationRef<Root>();
    await mount(<App ref={ref} linking={DEFAULT_LINKING} />);
    expect(rendered[0]).toBe('fallback');
    expect(rendered).not.toContain('Home');
    expect(names(ref)).toEqual(['Settings']);
    expect(Linking.getInitialURL).toHaveBeenCalledTimes(1);
  });

  it('a module without initialURL, or one that throws: the asynchronous read', async () => {
    use({firstContent: jest.fn()});
    (Linking.getInitialURL as jest.Mock).mockResolvedValueOnce(null);
    await mount(<App linking={DEFAULT_LINKING} />);
    expect(rendered[0]).toBe('fallback');
    rendered.length = 0;
    use({
      firstContent: jest.fn(),
      initialURL: jest.fn(() => {
        throw new Error('gone');
      }),
    });
    (Linking.getInitialURL as jest.Mock).mockResolvedValueOnce(null);
    await mount(<App linking={DEFAULT_LINKING} />);
    expect(rendered[0]).toBe('fallback');
    expect(Linking.getInitialURL).toHaveBeenCalledTimes(2);
  });

  it("a Preview project's runtime never reads the app's launch URL", async () => {
    globals.__astryxPreviewPrelude = {version: 1};
    launch.module!.initialURL!.mockReturnValue('astryx://detail/1');
    (Linking.getInitialURL as jest.Mock).mockResolvedValueOnce(null);
    const ref = createNavigationRef<Root>();
    await mount(<App ref={ref} linking={DEFAULT_LINKING} />);
    expect(rendered[0]).toBe('fallback');
    expect(launch.module!.initialURL).not.toHaveBeenCalled();
    expect(names(ref)).toEqual(['Home']);
  });

  it("an app's own getInitialURL keeps its path (the platform's read is not asked)", async () => {
    launch.module!.initialURL!.mockReturnValue('astryx://detail/1');
    const ref = createNavigationRef<Root>();
    await mount(
      <App
        ref={ref}
        linking={{...DEFAULT_LINKING, getInitialURL: () => 'astryx://settings'}}
      />,
    );
    expect(names(ref)).toEqual(['Settings']);
    expect(launch.module!.initialURL).not.toHaveBeenCalled();
  });

  it('with persistence: the asynchronous path (saved state is read first)', async () => {
    launch.module!.initialURL!.mockReturnValue('astryx://detail/3');
    (Linking.getInitialURL as jest.Mock).mockResolvedValueOnce(
      'astryx://detail/3',
    );
    const storage: PersistenceStorage = {
      get: async () => null,
      set: async () => undefined,
    };
    const ref = createNavigationRef<Root>();
    await mount(
      <App
        ref={ref}
        linking={DEFAULT_LINKING}
        persistence={{key: 'nav', storage}}
      />,
    );
    expect(rendered[0]).toBe('fallback');
    expect(names(ref)).toEqual(['Detail']);
  });

  it('linking disabled: neither read', async () => {
    const ref = createNavigationRef<Root>();
    await mount(
      <App ref={ref} linking={{...DEFAULT_LINKING, enabled: false}} />,
    );
    expect(names(ref)).toEqual(['Home']);
    expect(launch.module!.initialURL).not.toHaveBeenCalled();
    expect(Linking.getInitialURL).not.toHaveBeenCalled();
  });
});

describe('first content (the launch hold)', () => {
  function contentOf(
    tree: ReactTestRenderer,
    routeKey: string,
  ): ReactTestInstance | undefined {
    const screenView = tree.root.findAllByProps({
      testID: `astryx-stack-screen:${routeKey}`,
    })[0];
    return screenView?.findAll(
      node => node.type === View && typeof node.props.onLayout === 'function',
    )[0];
  }
  const layout = (node: ReactTestInstance | undefined) => {
    if (!node) {
      throw new Error('no content view');
    }
    act(() =>
      node.props.onLayout({
        nativeEvent: {layout: {x: 0, y: 0, width: 390, height: 800}},
      }),
    );
  };

  it('the router root claims the report in its first render, before any screen renders, once', async () => {
    await mount(<App linking={DEFAULT_LINKING} />);
    expect(claimAt).toBe(0);
    expect(launch.module!.holdUntilFirstContent).toHaveBeenCalledTimes(1);
    // A second root in the same runtime does not say it again.
    await mount(<App linking={{...DEFAULT_LINKING, enabled: false}} />);
    expect(launch.module!.holdUntilFirstContent).toHaveBeenCalledTimes(1);
  });

  it('the first focused screen layout reports firstContent once; later layouts and screens do not', async () => {
    const ref = createNavigationRef<Root>();
    const tree = await mount(<App ref={ref} linking={DEFAULT_LINKING} />);
    expect(launch.module!.firstContent).not.toHaveBeenCalled();
    const home = ref.getRootState()!.routes[0]!.key;
    layout(contentOf(tree, home));
    expect(launch.module!.firstContent).toHaveBeenCalledTimes(1);
    layout(contentOf(tree, home));
    act(() => ref.navigate('Detail', {id: '2'}));
    const detail = ref.getRootState()!.routes[1]!.key;
    layout(contentOf(tree, detail));
    expect(launch.module!.firstContent).toHaveBeenCalledTimes(1);
  });

  it('a covered screen laying out first does not report; the focused one does', async () => {
    const ref = createNavigationRef<Root>();
    const tree = await mount(
      <App
        ref={ref}
        linking={DEFAULT_LINKING}
        initialState={{index: 1, routes: [{name: 'Home'}, {name: 'Settings'}]}}
      />,
    );
    const [home, settings] = ref.getRootState()!.routes.map(route => route.key);
    const covered = contentOf(tree, home!);
    if (covered) {
      layout(covered);
      expect(launch.module!.firstContent).not.toHaveBeenCalled();
    }
    layout(contentOf(tree, settings!));
    expect(launch.module!.firstContent).toHaveBeenCalledTimes(1);
  });
});
