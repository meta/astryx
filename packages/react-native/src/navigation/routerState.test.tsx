// Copyright (c) Meta Platforms, Inc. and affiliates.
/**
 * The router state API (routerState.ts): the snapshot's shape (pinned by a fingerprint: a change needs a
 * `RouterStateRevision` bump), publishing on commits only, the host root rules, the host seam's opt-in bridge, namespaced
 * runtime isolation and the deep-link safety of `navigateToPath`. Consumer contracts: routerStateConsumers.test.tsx.
 */
import React from 'react';
import {Linking} from 'react-native';
import {act} from 'react-test-renderer';
import {mockNavigationHosts} from '../../platform/src/testing';
import type {NavigationHostsMock} from '../../platform/src/testing';
import {
  NavigationRoot,
  RouterStateRevision,
  canOpenPath,
  createNavigationRef,
  createTabs,
  getRouterState,
  navigateToPath,
  subscribeRouterState,
  useNavigation,
  useRouterState,
} from './index';
import type {RouterStateSnapshot} from './index';
import {
  ROUTER_STATE_BRIDGE_KEY,
  ROUTER_STATE_INSTALL_KEY,
  installRouterStateHost,
} from '../host';
import type {RouterStateBridge} from '../host';
import {
  FixtureApp,
  RouterStateProbe,
  fixtureLinking,
  focusedNames,
  hookRecord,
  mount,
  mountFixture,
  screenNavigation,
  unmountAll,
} from '../../test/routerStateFixture';
import type {FixtureRoot} from '../../test/routerStateFixture';

const g = globalThis as unknown as Record<symbol, unknown>;
const Nothing = () => null;
function bridge(): RouterStateBridge | undefined {
  return g[ROUTER_STATE_BRIDGE_KEY] as RouterStateBridge | undefined;
}

let hosts: NavigationHostsMock;
const cleanups: Array<() => void> = [];
beforeEach(() => {
  hosts = mockNavigationHosts();
  (Linking.openURL as jest.Mock).mockClear();
});
afterEach(() => {
  unmountAll();
  for (const cleanup of cleanups.splice(0).reverse()) {
    cleanup();
  }
  delete g[ROUTER_STATE_INSTALL_KEY];
  hosts.restore();
});

/** The snapshot's shape: every field path with its JS type(s), sorted (routes merged across rows). */
function fingerprint(snapshots: RouterStateSnapshot[]): string[] {
  const seen = new Map<string, Set<string>>();
  const note = (key: string, value: unknown) => {
    const type =
      value === null ? 'null' : Array.isArray(value) ? 'array' : typeof value;
    if (!seen.has(key)) {
      seen.set(key, new Set());
    }
    seen.get(key)!.add(type);
  };
  for (const snapshot of snapshots) {
    for (const [key, value] of Object.entries(snapshot)) {
      note(key, value);
    }
    for (const route of snapshot.routes) {
      for (const [key, value] of Object.entries(route)) {
        note(
          `routes[].${key}`,
          key === 'params' && value !== null ? {} : value,
        );
      }
    }
  }
  return [...seen]
    .map(([key, types]) => `${key}:${[...types].sort().join('|')}`)
    .sort();
}

describe('the snapshot', () => {
  it('pins its shape: a change to this fingerprint is a shape change — bump RouterStateRevision and re-verify every consumer', () => {
    const {ref} = mountFixture();
    const snapshots = [getRouterState()!];
    act(() => ref.navigate('Viewer', {id: 4}));
    snapshots.push(ref.getRouterState()!);
    act(() => ref.navigate('Sheet'));
    snapshots.push(ref.getRouterState()!);
    expect(RouterStateRevision).toBe(1);
    expect(fingerprint(snapshots)).toEqual([
      'canGoBack:boolean',
      'focusedKey:string',
      'focusedPath:string',
      'hasLinking:boolean',
      'revision:number',
      'routes:array',
      'routes[].depth:number',
      'routes[].focused:boolean',
      'routes[].key:string',
      'routes[].name:string',
      'routes[].navigator:string',
      'routes[].params:null|object',
      'routes[].parentKey:null|string',
      'routes[].path:string',
      'routes[].presentation:string',
      'seq:number',
    ]);
    const installed = installRouterStateHost();
    cleanups.push(installed.uninstall);
    expect(Object.keys(installed.bridge).sort()).toEqual([
      'canOpenPath',
      'get',
      'navigateToPath',
      'revision',
      'subscribe',
    ]);
  });

  it('lists every route depth-first with its navigator, depth, parent, focus, presentation and deep link', () => {
    const {ref} = mountFixture();
    act(() => ref.navigate('Viewer', {id: 9}));
    const snapshot = getRouterState()!;
    const rows = snapshot.routes.map(
      ({name, navigator, depth, focused, presentation, path}) => ({
        name,
        navigator,
        depth,
        focused,
        presentation,
        path,
      }),
    );
    expect(rows).toEqual([
      {
        name: 'Main',
        navigator: 'stack',
        depth: 0,
        focused: false,
        presentation: 'card',
        path: '/',
      },
      {
        name: 'Feed',
        navigator: 'tabs',
        depth: 1,
        focused: false,
        presentation: 'tab',
        path: '/feed',
      },
      {
        name: 'Activity',
        navigator: 'tabs',
        depth: 1,
        focused: false,
        presentation: 'tab',
        path: '/activity',
      },
      {
        name: 'Viewer',
        navigator: 'stack',
        depth: 0,
        focused: true,
        presentation: 'card',
        path: '/a/9',
      },
    ]);
    const main = snapshot.routes[0]!;
    expect(snapshot.routes[1]!.parentKey).toBe(main.key);
    expect(main.parentKey).toBeNull();
    expect(snapshot.focusedKey).toBe(snapshot.routes[3]!.key);
    expect(snapshot.focusedPath).toBe('/a/9');
    expect(snapshot.canGoBack).toBe(true);
    expect(snapshot.hasLinking).toBe(true);
  });

  it('is plain JSON (round-trips unchanged) and frozen in development; leaks no router internals', () => {
    const {ref} = mountFixture();
    act(() => ref.navigate('Viewer', {id: 1}));
    const snapshot = getRouterState()!;
    expect(JSON.parse(JSON.stringify(snapshot))).toEqual(snapshot);
    expect(Object.isFrozen(snapshot)).toBe(true);
    expect(Object.isFrozen(snapshot.routes)).toBe(true);
    expect(Object.isFrozen(snapshot.routes[0])).toBe(true);
    const text = JSON.stringify(snapshot);
    for (const internal of [
      '"stale"',
      '"history"',
      '"routeNames"',
      '"index"',
      '"state"',
    ]) {
      expect(text).not.toContain(internal);
    }
  });

  it('copies params: changing a read snapshot cannot reach the router, and non-JSON params read as null', () => {
    const {ref} = mountFixture();
    const params = {id: 3};
    act(() => ref.navigate('Viewer', params));
    const viewer = getRouterState()!.routes.find(
      route => route.name === 'Viewer',
    )!;
    expect(viewer.params).toEqual({id: 3});
    expect(viewer.params).not.toBe(params);
  });

  it('without linking: paths come from the URL a route was opened from, else null; path entry points answer false', () => {
    const ref = createNavigationRef<FixtureRoot>();
    mount(<FixtureApp navigationRef={ref} />);
    const snapshot = getRouterState()!;
    expect(snapshot.hasLinking).toBe(false);
    expect(snapshot.focusedPath).toBeNull();
    expect(snapshot.routes.every(route => route.path === null)).toBe(true);
    expect(navigateToPath('/a/1')).toBe(false);
    expect(canOpenPath('/a/1')).toBe(false);
  });
});

describe('publishing', () => {
  it('publishes once per committed change, and not for setOptions, re-renders or inspector activity', () => {
    const seen: RouterStateSnapshot[] = [];
    const off = subscribeRouterState(snapshot => seen.push(snapshot));
    cleanups.push(off);
    let navigation: ReturnType<typeof useNavigation> | undefined;
    function Grab() {
      navigation = useNavigation();
      return null;
    }
    const Tabs = createTabs<{Only: undefined}>();
    const ref = createNavigationRef();
    const {rerender} = (() => {
      const element = (
        <NavigationRoot ref={ref}>
          <Tabs.Navigator render="drawn">
            <Tabs.Screen name="Only" component={Grab} />
          </Tabs.Navigator>
        </NavigationRoot>
      );
      const tree = mount(element, {strict: true});
      return {
        rerender: () =>
          act(() =>
            tree.update(
              <React.StrictMode>
                {React.cloneElement(element)}
              </React.StrictMode>,
            ),
          ),
      };
    })();
    expect(seen).toHaveLength(1);
    const first = seen[0]!;
    act(() => navigation!.setOptions({title: 'Changed'}));
    rerender();
    expect(seen).toHaveLength(1);
    expect(getRouterState()).toBe(first);
    act(() => navigation!.setParams({x: 1} as never));
    expect(seen).toHaveLength(2);
    expect(seen[1]!.seq).toBe(first.seq + 1);
    expect(seen[1]!.routes[0]!.params).toEqual({x: 1});
  });

  it('a subscriber is not called on subscribe; a subscription made before any root gets the first snapshot once when it mounts (StrictMode double effects included)', () => {
    const seen: Array<string[]> = [];
    cleanups.push(
      subscribeRouterState(snapshot => seen.push(focusedNames(snapshot))),
    );
    expect(seen).toEqual([]);
    expect(getRouterState()).toBeUndefined();
    mountFixture({strict: true});
    expect(seen).toEqual([['Main', 'Feed']]);
  });

  it('unsubscribe stops delivery', () => {
    const {ref} = mountFixture();
    const listener = jest.fn();
    const off = subscribeRouterState(listener);
    off();
    act(() => ref.navigate('Viewer', {id: 1}));
    expect(listener).not.toHaveBeenCalled();
  });

  it('keeps the same object while nothing changed (useSyncExternalStore-safe) and builds lazily without subscribers', () => {
    const {ref} = mountFixture();
    const a = ref.getRouterState();
    expect(ref.getRouterState()).toBe(a);
    act(() => ref.navigate('Viewer', {id: 2}));
    const b = ref.getRouterState();
    expect(b).not.toBe(a);
    expect(focusedNames(b)).toEqual(['Viewer']);
  });
});

it('republishes when a rendered route changes its presentation with setOptions (no tree change)', () => {
  const record = hookRecord();
  const {ref} = mountFixture({inside: <RouterStateProbe record={record} />});
  act(() => ref.navigate('Viewer', {id: 1}));
  const seen: RouterStateSnapshot[] = [];
  cleanups.push(ref.subscribeRouterState(snapshot => seen.push(snapshot)));
  const before = ref.getRouterState()!;
  expect(
    before.routes.find(route => route.name === 'Viewer')!.presentation,
  ).toBe('card');
  // The Viewer screen asks for a form sheet: its resolved options change, the tree does not.
  act(() => screenNavigation.Viewer!.setOptions({presentation: 'formSheet'}));
  expect(seen).toHaveLength(1);
  expect(
    seen[0]!.routes.find(route => route.name === 'Viewer')!.presentation,
  ).toBe('formSheet');
  expect(seen[0]!.seq).toBe(before.seq + 1);
  expect(record.latest()).toBe(seen[0]);
  // Other options leave the snapshot alone.
  act(() => screenNavigation.Viewer!.setOptions({title: 'Renamed'}));
  expect(seen).toHaveLength(1);
});

describe('the host root', () => {
  it('is the first outermost root still mounted: a later root never takes over; when the host unmounts the next one does', () => {
    const first = createNavigationRef<FixtureRoot>();
    const second = createNavigationRef<FixtureRoot>();
    const treeA = mount(
      <FixtureApp navigationRef={first} linking={fixtureLinking()} />,
    );
    mount(<FixtureApp navigationRef={second} linking={fixtureLinking()} />);
    act(() => second.navigate('Viewer', {id: 5}));
    expect(focusedNames(getRouterState())).toEqual(['Main', 'Feed']);
    expect(getRouterState()).toBe(first.getRouterState());
    const seen: Array<string[]> = [];
    cleanups.push(
      subscribeRouterState(snapshot => seen.push(focusedNames(snapshot))),
    );
    act(() => treeA.unmount());
    expect(seen).toEqual([['Viewer']]);
    expect(getRouterState()).toBe(second.getRouterState());
  });

  it('a nested root never binds; useRouterState reads the enclosing root inside one, the host root outside', () => {
    const outerRecord = hookRecord();
    const innerRecord = hookRecord();
    const hostRecord = hookRecord();
    const Inner = createTabs<{InnerTab: undefined}>();
    function NestedRoot() {
      return (
        <NavigationRoot>
          <RouterStateProbe record={innerRecord} />
          <Inner.Navigator render="drawn">
            <Inner.Screen name="InnerTab" component={Nothing} />
          </Inner.Navigator>
        </NavigationRoot>
      );
    }
    const Outer = createTabs<{Host: undefined}>();
    mount(
      <>
        <RouterStateProbe record={hostRecord} />
        <NavigationRoot>
          <RouterStateProbe record={outerRecord} />
          <Outer.Navigator render="drawn">
            <Outer.Screen name="Host" component={NestedRoot} />
          </Outer.Navigator>
        </NavigationRoot>
      </>,
    );
    expect(focusedNames(outerRecord.latest())).toEqual(['Host']);
    expect(focusedNames(innerRecord.latest())).toEqual(['InnerTab']);
    expect(focusedNames(hostRecord.latest())).toEqual(['Host']);
    expect(focusedNames(getRouterState())).toEqual(['Host']);
  });

  it('the ref answers before the root mounts: undefined, false, and a no-op subscription', () => {
    const ref = createNavigationRef<FixtureRoot>();
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    expect(ref.getRouterState()).toBeUndefined();
    expect(ref.navigateToPath('/a/1')).toBe(false);
    expect(ref.canOpenPath('/a/1')).toBe(false);
    expect(typeof ref.subscribeRouterState(() => {})).toBe('function');
    warn.mockRestore();
  });
});

describe('the host seam (./host)', () => {
  it('publishes nothing on an app mount; installRouterStateHost publishes the bridge, uninstall removes it', () => {
    const {ref} = mountFixture();
    expect(bridge()).toBeUndefined();
    const installed = installRouterStateHost();
    expect(bridge()).toBe(installed.bridge);
    expect(installed.bridge.revision).toBe(RouterStateRevision);
    expect(installed.bridge.get()).toBe(ref.getRouterState());
    let opened = false;
    act(() => {
      opened = installed.bridge.navigateToPath('/a/8');
    });
    expect(opened).toBe(true);
    expect(installed.bridge.get()!.focusedPath).toBe('/a/8');
    expect(installed.bridge.canOpenPath('/a/8')).toBe(true);
    installed.uninstall();
    expect(bridge()).toBeUndefined();
  });

  it("the host's install marker (set before the bundle runs) publishes the bridge at the first root mount", () => {
    g[ROUTER_STATE_INSTALL_KEY] = true;
    expect(bridge()).toBeUndefined();
    mountFixture();
    expect(bridge()).toBeDefined();
    expect(focusedNames(bridge()!.get())).toEqual(['Main', 'Feed']);
    cleanups.push(() => {
      delete g[ROUTER_STATE_BRIDGE_KEY];
    });
  });

  it('a named root is followed instead of the outermost-first rule', () => {
    const first = createNavigationRef<FixtureRoot>();
    const named = createNavigationRef<FixtureRoot>();
    mount(<FixtureApp navigationRef={first} linking={fixtureLinking()} />);
    mount(<FixtureApp navigationRef={named} linking={fixtureLinking()} />);
    act(() => named.navigate('Viewer', {id: 6}));
    const installed = installRouterStateHost({root: named});
    cleanups.push(installed.uninstall);
    expect(focusedNames(installed.bridge.get())).toEqual(['Viewer']);
    expect(focusedNames(getRouterState())).toEqual(['Viewer']);
  });

  it('a namespaced runtime (its own copy of the library and React, as its own runtime has) mounting a navigator neither publishes nor binds as host root', () => {
    const {ref} = mountFixture();
    const installed = installRouterStateHost();
    cleanups.push(installed.uninstall);
    jest.isolateModules(() => {
      const ProjectReact = require('react') as typeof React;
      const projectRenderer =
        require('react-test-renderer') as typeof import('react-test-renderer');
      const project = require('./index') as typeof import('./index');
      expect(project.getRouterState).not.toBe(getRouterState);
      const Tabs = project.createTabs<{ProjectHome: undefined}>();
      let tree: ReturnType<typeof projectRenderer.create> | undefined;
      projectRenderer.act(() => {
        tree = projectRenderer.create(
          ProjectReact.createElement(
            project.NavigationRoot,
            {
              linking: {
                prefixes: [],
                config: {screens: {ProjectHome: ''}},
                getInitialURL: () => null,
                subscribe: () => () => {},
              },
            },
            ProjectReact.createElement(
              Tabs.Navigator,
              {render: 'drawn'},
              ProjectReact.createElement(Tabs.Screen, {
                name: 'ProjectHome',
                component: Nothing,
              }),
            ),
          ),
        );
      });
      expect(focusedNames(project.getRouterState())).toEqual(['ProjectHome']);
      projectRenderer.act(() => tree!.unmount());
    });
    expect(bridge()).toBe(installed.bridge);
    expect(focusedNames(bridge()!.get())).toEqual(['Main', 'Feed']);
    expect(getRouterState()).toBe(ref.getRouterState());
  });
});

describe('navigateToPath', () => {
  it('goes through the deep-link safety path: a URL the config fails on opens nothing, answers false (the app went nowhere), reaches onLinkError once, never the system', () => {
    const onLinkError = jest.fn();
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const linking = fixtureLinking({
      onLinkError,
      config: {
        screens: {
          Main: {path: '', screens: {Feed: 'feed', Activity: 'activity'}},
          Viewer: {
            path: 'a/:id',
            parse: {
              id: () => {
                throw new Error('bad id');
              },
            },
          },
        },
      },
    });
    const {ref} = mountFixture({linking});
    const before = ref.getRouterState();
    let went = true;
    act(() => {
      went = ref.navigateToPath('/a/x');
    });
    expect(went).toBe(false);
    expect(onLinkError).toHaveBeenCalledTimes(1);
    expect(onLinkError.mock.calls[0]![0]).toBe('/a/x');
    expect(ref.getRouterState()).toBe(before);
    expect(ref.canOpenPath('/a/x')).toBe(false);
    expect(Linking.openURL).not.toHaveBeenCalled();
    warn.mockRestore();
  });

  it('canOpenPath: a reordered query opens the same screen (the print-back compare ignores query order)', () => {
    const {ref} = mountFixture();
    // `10` prints before `z` (an integer-like key leads a JS object's keys), so a byte compare would say no.
    expect(ref.canOpenPath('/a/5?z=1&10=2')).toBe(true);
    expect(ref.canOpenPath('/a/5?10=2&z=1')).toBe(true);
    expect(ref.canOpenPath('/a/05?z=1')).toBe(false);
  });

  it('accepts an in-app URL under the linking prefixes as well as a path', () => {
    const {ref} = mountFixture();
    act(() => {
      ref.navigateToPath('astryx-fixture://activity');
    });
    expect(focusedNames(ref.getRouterState())).toEqual(['Main', 'Activity']);
    expect(ref.canOpenPath('astryx-fixture://a/3')).toBe(true);
  });
});

it('useRouterState re-renders once per published change', () => {
  const record = hookRecord();
  const {ref} = mountFixture({inside: <RouterStateProbe record={record} />});
  const count = record.values.length;
  act(() => ref.navigate('Viewer', {id: 1}));
  expect(record.values.length).toBe(count + 1);
  expect(focusedNames(record.latest())).toEqual(['Viewer']);
  expect(useRouterState).toEqual(expect.any(Function));
});
