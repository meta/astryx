// Copyright (c) Meta Platforms, Inc. and affiliates.
/**
 * A bad deep link never hangs or crashes launch: a URL the linking config fails on (an app's `parse` rejects its text,
 * a truncated percent-encoded sequence reaches a decoding `parse`, a custom `getStateFromPath` throws) opens nothing,
 * the app starts on its restored or initial state, `onLinkError` hears it once, and a later good URL still opens —
 * for the initial URL (synchronous and asynchronous), a URL that arrives while the app runs, and an in-app href.
 */
import React from 'react';
import {Linking, Text} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestRenderer} from 'react-test-renderer';
import {mockNavigationHosts} from '../../../platform/src/testing';
import type {NavigationHostsMock} from '../../../platform/src/testing';
import {
  NavigationRoot,
  createNavigationRef,
  getStateFromPath,
  useLinkTo,
} from '../index';
import {createStack} from '../stack/createStack';
import type {
  LinkingConfig,
  LinkingOptions,
  PersistenceStorage,
  ScreenProps,
} from '../index';

type Root = {
  Main: undefined;
  Viewer: {id: number};
  Docs: {'*'?: string} | undefined;
  Settings: undefined;
};

/** Strict like a real app: an id is digits (anything else is rejected), and the docs wildcard is decoded. */
function parseId(value: string): number {
  if (!/^\d+$/.test(value)) {
    throw new RangeError(`not an id: ${value}`);
  }
  return Number(value);
}
const CONFIG: LinkingConfig<Root> = {
  screens: {
    Main: '',
    Viewer: {path: 'a/:id', parse: {id: parseId}},
    Docs: {path: 'docs/*', parse: {'*': decodeURIComponent}},
    Settings: 'settings',
  },
};

function throwingGetStateFromPath(
  path: string,
  config: LinkingConfig<Root> | undefined,
) {
  if (path.startsWith('/legacy')) {
    throw new Error('legacy links are gone');
  }
  return getStateFromPath(path, config);
}

type Failure = {
  name: string;
  url: string;
  options: Partial<LinkingOptions<Root>>;
  error: new (...args: any[]) => Error;
};
const FAILURES: Failure[] = [
  {
    name: 'a parse that rejects the URL text',
    url: 'astryx://a/not-a-number',
    options: {},
    error: RangeError,
  },
  {
    name: 'a truncated percent-encoded sequence (%E0%A4%A)',
    url: 'astryx://docs/%E0%A4%A',
    options: {},
    error: URIError,
  },
  {
    name: 'a custom getStateFromPath that throws',
    url: 'astryx://legacy/42',
    options: {getStateFromPath: throwingGetStateFromPath},
    error: Error,
  },
];
const GOOD_URL = 'astryx://a/7';

function Screen({route}: ScreenProps) {
  return <Text>{`${route.name}:${JSON.stringify(route.params ?? null)}`}</Text>;
}
const Stack = createStack<Root>();
function App(props: Partial<React.ComponentProps<typeof NavigationRoot>>) {
  return (
    <NavigationRoot {...props}>
      <Stack.Navigator>
        <Stack.Screen name="Main" component={Screen} />
        <Stack.Screen name="Viewer" component={Screen} />
        <Stack.Screen name="Docs" component={Screen} />
        <Stack.Screen name="Settings" component={Screen} />
      </Stack.Navigator>
    </NavigationRoot>
  );
}

const mounted: ReactTestRenderer[] = [];
async function flushPromises(): Promise<void> {
  await act(async () => {
    for (let i = 0; i < 10; i += 1) {
      await Promise.resolve();
    }
  });
}
async function mount(element: React.ReactElement): Promise<ReactTestRenderer> {
  let tree: ReactTestRenderer | undefined;
  await act(async () => {
    tree = renderer.create(<React.StrictMode>{element}</React.StrictMode>);
  });
  mounted.push(tree!);
  await flushPromises();
  return tree!;
}

function routeNames(
  ref: ReturnType<typeof createNavigationRef<Root>>,
): string[] {
  return (ref.getRootState()?.routes ?? []).map(route => route.name);
}
function focused(
  ref: ReturnType<typeof createNavigationRef<Root>>,
): string | undefined {
  return ref.getCurrentRoute()?.name;
}

/** A linking config whose later URLs the test sends with `emit`. */
function linkingFor(
  failure: Failure,
  getInitialURL: NonNullable<LinkingOptions<Root>['getInitialURL']>,
  onLinkError: jest.Mock,
) {
  const channel: {emit: ((url: string) => void) | undefined} = {
    emit: undefined,
  };
  const linking: LinkingOptions<Root> = {
    prefixes: ['astryx://'],
    config: CONFIG,
    getInitialURL,
    subscribe: listener => {
      channel.emit = listener;
      return () => {
        if (channel.emit === listener) {
          channel.emit = undefined;
        }
      };
    },
    onLinkError,
    ...failure.options,
  };
  return {linking, channel};
}

function expectReportedOnce(
  onLinkError: jest.Mock,
  warn: jest.SpyInstance,
  failure: Failure,
): void {
  expect(onLinkError).toHaveBeenCalledTimes(1);
  expect(onLinkError.mock.calls[0]![0]).toBe(failure.url);
  expect(onLinkError.mock.calls[0]![1]).toBeInstanceOf(failure.error);
  // One development warning naming the URL.
  expect(warn).toHaveBeenCalledTimes(1);
  expect(String(warn.mock.calls[0]![0])).toContain(failure.url);
}

function memoryStorage(): PersistenceStorage {
  let value: string | null = null;
  return {
    get: () => value,
    set: (_key, next) => {
      value = next;
    },
  };
}

const INITIAL_STATE = {routes: [{name: 'Settings'}]};

let hosts: NavigationHostsMock;
let warn: jest.SpyInstance;
beforeEach(() => {
  (Linking.openURL as jest.Mock).mockClear();
  hosts = mockNavigationHosts();
  warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => {
  for (const tree of mounted.splice(0)) {
    try {
      act(() => tree.unmount());
    } catch {
      // already unmounted by the test
    }
  }
  warn.mockRestore();
  hosts.restore();
});

describe.each(FAILURES)('a bad deep link: $name', failure => {
  it('as a synchronous initial URL: starts on the initial state, reports once, a later good URL opens', async () => {
    const onLinkError = jest.fn();
    const ref = createNavigationRef<Root>();
    const {linking, channel} = linkingFor(
      failure,
      () => failure.url,
      onLinkError,
    );
    await mount(
      <App
        ref={ref}
        linking={linking}
        initialState={INITIAL_STATE}
        fallback={<Text>loading</Text>}
      />,
    );
    expect(ref.isReady()).toBe(true);
    expect(routeNames(ref)).toEqual(['Settings']);
    expectReportedOnce(onLinkError, warn, failure);
    act(() => channel.emit!(GOOD_URL));
    expect(focused(ref)).toBe('Viewer');
    expect(ref.getCurrentRoute()!.params).toEqual({id: 7});
    expect(onLinkError).toHaveBeenCalledTimes(1);
  });

  it('as an asynchronous initial URL: leaves the fallback for the initial state, reports once, a later good URL opens', async () => {
    const onLinkError = jest.fn();
    const ref = createNavigationRef<Root>();
    const {linking, channel} = linkingFor(
      failure,
      () => Promise.resolve(failure.url),
      onLinkError,
    );
    const tree = await mount(
      <App
        ref={ref}
        linking={linking}
        initialState={INITIAL_STATE}
        fallback={<Text>loading</Text>}
      />,
    );
    expect(JSON.stringify(tree.toJSON())).not.toContain('loading');
    expect(ref.isReady()).toBe(true);
    expect(routeNames(ref)).toEqual(['Settings']);
    expectReportedOnce(onLinkError, warn, failure);
    act(() => channel.emit!(GOOD_URL));
    expect(focused(ref)).toBe('Viewer');
    expect(onLinkError).toHaveBeenCalledTimes(1);
  });

  it('as the initial URL with saved state: starts on the restored state, reports once, a later good URL opens', async () => {
    const storage = memoryStorage();
    const first = createNavigationRef<Root>();
    const firstTree = await mount(
      <App ref={first} persistence={{key: 'nav', storage}} />,
    );
    act(() => first.navigate('Docs', {'*': 'saved'}));
    act(() => {
      jest.advanceTimersByTime(400);
    });
    act(() => firstTree.unmount());

    const onLinkError = jest.fn();
    const ref = createNavigationRef<Root>();
    const {linking, channel} = linkingFor(
      failure,
      () => failure.url,
      onLinkError,
    );
    const tree = await mount(
      <App
        ref={ref}
        linking={linking}
        persistence={{key: 'nav', storage}}
        initialState={INITIAL_STATE}
        fallback={<Text>loading</Text>}
      />,
    );
    expect(JSON.stringify(tree.toJSON())).not.toContain('loading');
    expect(routeNames(ref)).toEqual(['Main', 'Docs']);
    expect(ref.getCurrentRoute()!.params).toEqual({'*': 'saved'});
    expectReportedOnce(onLinkError, warn, failure);
    act(() => channel.emit!(GOOD_URL));
    expect(focused(ref)).toBe('Viewer');
    expect(onLinkError).toHaveBeenCalledTimes(1);
  });

  it('as a URL while the app runs: stays where the app is, reports once, a later good URL opens', async () => {
    const onLinkError = jest.fn();
    const ref = createNavigationRef<Root>();
    const {linking, channel} = linkingFor(
      failure,
      () => 'astryx://settings',
      onLinkError,
    );
    await mount(<App ref={ref} linking={linking} />);
    expect(routeNames(ref)).toEqual(['Settings']);
    act(() => channel.emit!(failure.url));
    expect(routeNames(ref)).toEqual(['Settings']);
    expectReportedOnce(onLinkError, warn, failure);
    act(() => channel.emit!(GOOD_URL));
    expect(focused(ref)).toBe('Viewer');
    expect(onLinkError).toHaveBeenCalledTimes(1);
  });

  it('as a URL queued while the initial state resolves: opens nothing, reports once, a later good URL opens', async () => {
    const onLinkError = jest.fn();
    let finish: ((url: string | null) => void) | undefined;
    const ref = createNavigationRef<Root>();
    const {linking, channel} = linkingFor(
      failure,
      () => new Promise<string | null>(resolve => (finish = resolve)),
      onLinkError,
    );
    await mount(
      <App ref={ref} linking={linking} initialState={INITIAL_STATE} />,
    );
    act(() => channel.emit!(failure.url));
    await act(async () => finish!(null));
    await flushPromises();
    expect(routeNames(ref)).toEqual(['Settings']);
    expectReportedOnce(onLinkError, warn, failure);
    act(() => channel.emit!(GOOD_URL));
    expect(focused(ref)).toBe('Viewer');
  });

  it('as an in-app href (useLinkTo): navigates nowhere, is never handed to the system, reports once', async () => {
    const onLinkError = jest.fn();
    const ref = createNavigationRef<Root>();
    let linkTo: ReturnType<typeof useLinkTo<Root>> | undefined;
    function Tools() {
      linkTo = useLinkTo<Root>();
      return null;
    }
    const {linking} = linkingFor(failure, () => null, onLinkError);
    await mount(
      <NavigationRoot ref={ref} linking={linking}>
        <Tools />
        <Stack.Navigator>
          <Stack.Screen name="Main" component={Screen} />
          <Stack.Screen name="Viewer" component={Screen} />
          <Stack.Screen name="Docs" component={Screen} />
          <Stack.Screen name="Settings" component={Screen} />
        </Stack.Navigator>
      </NavigationRoot>,
    );
    act(() => linkTo!(failure.url));
    expect(routeNames(ref)).toEqual(['Main']);
    expect(Linking.openURL).not.toHaveBeenCalled();
    expectReportedOnce(onLinkError, warn, failure);
    act(() => linkTo!(GOOD_URL));
    expect(focused(ref)).toBe('Viewer');
  });
});

describe('a bad deep link: the guard itself', () => {
  it('without onLinkError the app still starts (development warning only)', async () => {
    const ref = createNavigationRef<Root>();
    const tree = await mount(
      <App
        ref={ref}
        linking={{
          prefixes: ['astryx://'],
          config: CONFIG,
          getInitialURL: () => Promise.resolve('astryx://a/x'),
          subscribe: () => undefined,
        }}
        fallback={<Text>loading</Text>}
      />,
    );
    expect(JSON.stringify(tree.toJSON())).not.toContain('loading');
    expect(routeNames(ref)).toEqual(['Main']);
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it('an onLinkError that throws does not hang launch either (development error)', async () => {
    const error = jest.spyOn(console, 'error').mockImplementation(() => {});
    const ref = createNavigationRef<Root>();
    const onLinkError = jest.fn(() => {
      throw new Error('reporter down');
    });
    const tree = await mount(
      <App
        ref={ref}
        linking={{
          prefixes: ['astryx://'],
          config: CONFIG,
          getInitialURL: () => Promise.resolve('astryx://a/x'),
          subscribe: () => undefined,
          onLinkError,
        }}
        initialState={INITIAL_STATE}
        fallback={<Text>loading</Text>}
      />,
    );
    expect(JSON.stringify(tree.toJSON())).not.toContain('loading');
    expect(routeNames(ref)).toEqual(['Settings']);
    expect(onLinkError).toHaveBeenCalledTimes(1);
    expect(
      error.mock.calls.some(
        call =>
          String(call[0]).includes('reporter down') ||
          String(call[1]).includes('reporter down'),
      ),
    ).toBe(true);
    error.mockRestore();
  });

  it('a URL no screen matches is not an error: nothing reported, the initial state stays', async () => {
    const onLinkError = jest.fn();
    const ref = createNavigationRef<Root>();
    const strict: LinkingConfig<Root> = {
      screens: {Main: '', Settings: 'settings'},
    };
    await mount(
      <App
        ref={ref}
        linking={{
          prefixes: ['astryx://'],
          config: strict,
          getInitialURL: () => 'astryx://nowhere',
          subscribe: () => undefined,
          onLinkError,
        }}
      />,
    );
    expect(routeNames(ref)).toEqual(['Main']);
    expect(onLinkError).not.toHaveBeenCalled();
    expect(warn).not.toHaveBeenCalled();
  });
});
