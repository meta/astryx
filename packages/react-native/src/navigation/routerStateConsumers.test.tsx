// Copyright (c) Meta Platforms, Inc. and affiliates.
/**
 * Consumer contracts for the router state API (Pact-style; docs/navigation/router-state-api.html §5). Every file in
 * `contracts/consumers/` declares what one host-facing consumer reads: the surface it reads through, the bridge or
 * source members it calls, the snapshot fields it reads (with their types) and the router behaviours it relies on.
 * This suite loads every declaration and verifies it against the live API on the fixture app, so a router or host
 * change that would break a declared consumer fails here before it merges. An unknown surface, call or behaviour fails
 * too: a consumer can only rely on what the router verifies.
 */
import fs from 'fs';
import path from 'path';
import React from 'react';
import {Linking} from 'react-native';
import {act} from 'react-test-renderer';
import {mockNavigationHosts} from '../../platform/src/testing';
import type {NavigationHostsMock} from '../../platform/src/testing';
import {
  RouterStateRevision,
  canOpenPath,
  getRouterState,
  navigateToPath,
  subscribeRouterState,
} from './index';
import type {RouterStateSnapshot} from './index';
import {ROUTER_STATE_BRIDGE_KEY, installRouterStateHost} from '../host';
import type {RouterStateBridge} from '../host';
import {
  InspectorProbe,
  RouterStateProbe,
  fixtureLinking,
  focusedNames,
  hookRecord,
  mountFixture,
  unmountAll,
} from '../../test/routerStateFixture';
import type {FixtureRoot} from '../../test/routerStateFixture';
import type {NavigationRef} from './index';

const CONSUMERS_DIR = path.join(__dirname, 'contracts', 'consumers');

type Declaration = {
  consumer: string;
  description: string;
  owner: string;
  status: 'active' | 'planned';
  revision: number;
  surface: Surface;
  calls: string[];
  reads: Record<string, string>;
  behaviours: string[];
};

type Surface = 'bridge' | 'module' | 'handle' | 'hook' | 'inspector';
const SURFACE_CALLS: Record<Surface, readonly string[]> = {
  bridge: ['get', 'subscribe', 'navigateToPath', 'canOpenPath'],
  module: [
    'getRouterState',
    'subscribeRouterState',
    'navigateToPath',
    'canOpenPath',
  ],
  handle: [
    'getRouterState',
    'subscribeRouterState',
    'navigateToPath',
    'canOpenPath',
  ],
  hook: [],
  inspector: [],
};
const TYPES = new Set([
  'string',
  'number',
  'boolean',
  'object',
  'array',
  'null',
]);

/** What a behaviour gets: the app's ref (to drive it), the consumer's reading, and the consumer's members. */
type Context = {
  ref: NavigationRef<FixtureRoot>;
  read(): RouterStateSnapshot | undefined;
  /** The consumer surface's path entry points when it has them, else the root's (for hook surfaces). */
  navigateToPath(path: string): boolean;
  canOpenPath(path: string): boolean;
  rerender(): void;
};

function leaf(snapshot: RouterStateSnapshot | undefined) {
  return snapshot?.routes.find(route => route.key === snapshot.focusedKey);
}

/** The router-owned behaviour catalogue: each named interaction a consumer may declare. */
const BEHAVIOURS: Record<string, (context: Context) => void> = {
  'publishes-after-push': ({ref, read}) => {
    const before = read()!;
    act(() => ref.navigate('Viewer', {id: 7}));
    const after = read()!;
    expect(after.seq).toBeGreaterThan(before.seq);
    expect(focusedNames(after)).toEqual(['Viewer']);
    expect(leaf(after)).toMatchObject({
      name: 'Viewer',
      params: {id: 7},
      focused: true,
    });
  },
  'publishes-after-tab-switch': ({ref, read}) => {
    act(() => ref.navigate('Main', {screen: 'Activity'}));
    expect(focusedNames(read())).toEqual(['Main', 'Activity']);
    expect(leaf(read())).toMatchObject({name: 'Activity', presentation: 'tab'});
  },
  'publishes-presented-route': ({ref, read}) => {
    act(() => ref.navigate('Sheet'));
    expect(leaf(read())).toMatchObject({
      name: 'Sheet',
      presentation: 'formSheet',
      focused: true,
    });
    act(() => ref.navigate('Modal'));
    expect(leaf(read())).toMatchObject({
      name: 'Modal',
      presentation: 'modal',
      focused: true,
    });
    expect(read()!.routes.find(route => route.name === 'Main')).toMatchObject({
      presentation: 'card',
      focused: false,
    });
  },
  'tracks-can-go-back': ({ref, read}) => {
    expect(read()!.canGoBack).toBe(false);
    act(() => ref.navigate('Viewer', {id: 1}));
    expect(read()!.canGoBack).toBe(true);
    act(() => ref.goBack());
    expect(read()!.canGoBack).toBe(false);
  },
  'navigate-to-path-opens-tab': context => {
    let opened = false;
    act(() => {
      opened = context.navigateToPath('/activity');
    });
    expect(opened).toBe(true);
    expect(focusedNames(context.read())).toEqual(['Main', 'Activity']);
    act(() => {
      opened = context.navigateToPath('astryx-fixture://a/12');
    });
    expect(opened).toBe(true);
    expect(leaf(context.read())).toMatchObject({
      name: 'Viewer',
      params: {id: 12},
    });
    expect(context.read()!.focusedPath).toBe('/a/12');
  },
  'navigate-to-path-unmatched': context => {
    const before = context.read();
    let opened = true;
    act(() => {
      opened = context.navigateToPath('/nothing/here');
    });
    expect(opened).toBe(false);
    act(() => {
      opened = context.navigateToPath('https://elsewhere.example/a/1');
    });
    expect(opened).toBe(false);
    expect(context.read()).toBe(before);
    expect(Linking.openURL).not.toHaveBeenCalled();
  },
  'can-open-path-round-trip': context => {
    expect(context.canOpenPath('/a/5')).toBe(true);
    expect(context.canOpenPath('/activity')).toBe(true);
    expect(context.canOpenPath('/nothing/here')).toBe(false);
    // Opens, but prints back differently (the address bar cuts such a path back).
    expect(context.canOpenPath('/a/05')).toBe(false);
  },
  'unchanged-keeps-identity': ({read, rerender}) => {
    const before = read();
    rerender();
    expect(read()).toBe(before);
  },
  'route-paths-open': ({ref, read, canOpenPath: opens}) => {
    act(() => ref.navigate('Viewer', {id: 3}));
    const snapshot = read()!;
    expect(snapshot.routes.find(route => route.name === 'Viewer')!.path).toBe(
      '/a/3',
    );
    for (const route of snapshot.routes) {
      expect(route.path).not.toBeNull();
      expect(opens(route.path!)).toBe(true);
    }
  },
};

function typeOf(value: unknown): string {
  if (value === null) {
    return 'null';
  }
  if (Array.isArray(value)) {
    return 'array';
  }
  return typeof value;
}

/** The values at a declared path (`routes[].name`): each array segment fans out. Missing keys throw. */
function valuesAt(root: unknown, declared: string): unknown[] {
  let values: unknown[] = [root];
  for (const segment of declared.split('.')) {
    const fan = segment.endsWith('[]');
    const key = fan ? segment.slice(0, -2) : segment;
    const next: unknown[] = [];
    for (const value of values) {
      if (value === null || typeof value !== 'object' || !(key in value)) {
        throw new Error(`"${declared}": no field "${key}" on the snapshot`);
      }
      const child = (value as Record<string, unknown>)[key];
      if (fan) {
        if (!Array.isArray(child)) {
          throw new Error(`"${declared}": "${key}" is not an array`);
        }
        next.push(...child);
      } else {
        next.push(child);
      }
    }
    values = next;
  }
  return values;
}

function loadDeclarations(): Declaration[] {
  return fs
    .readdirSync(CONSUMERS_DIR)
    .filter(file => file.endsWith('.json'))
    .sort()
    .map(file => {
      const declaration = JSON.parse(
        fs.readFileSync(path.join(CONSUMERS_DIR, file), 'utf8'),
      ) as Declaration;
      expect(`${declaration.consumer}.json`).toBe(file);
      return declaration;
    });
}

let hosts: NavigationHostsMock;
let uninstall: (() => void) | undefined;
beforeEach(() => {
  hosts = mockNavigationHosts();
  (Linking.openURL as jest.Mock).mockClear();
});
afterEach(() => {
  unmountAll();
  uninstall?.();
  uninstall = undefined;
  hosts.restore();
});

const declarations = loadDeclarations();

it('declares the seed consumers: the inspector and the route list', () => {
  expect(declarations.map(d => d.consumer)).toEqual(
    expect.arrayContaining(['inspector', 'route-list']),
  );
});

describe.each(declarations.map(d => [d.consumer, d] as const))(
  'consumer %s',
  (_name, declaration) => {
    it('is well formed: known surface, calls on that surface, typed reads, known behaviours, the current revision', () => {
      expect(['active', 'planned']).toContain(declaration.status);
      expect(declaration.owner).toEqual(expect.any(String));
      expect(declaration.description).toEqual(expect.any(String));
      expect(Object.keys(SURFACE_CALLS)).toContain(declaration.surface);
      for (const call of declaration.calls) {
        expect(SURFACE_CALLS[declaration.surface]).toContain(call);
      }
      expect(Object.keys(declaration.reads).length).toBeGreaterThan(0);
      for (const types of Object.values(declaration.reads)) {
        for (const type of types.split('|')) {
          expect(TYPES).toContain(type);
        }
      }
      for (const behaviour of declaration.behaviours) {
        expect(Object.keys(BEHAVIOURS)).toContain(behaviour);
      }
      // A revision bump re-verifies every consumer in the same merge candidate: its owner updates this line.
      expect(declaration.revision).toBe(RouterStateRevision);
    });

    /** Mounts the fixture and builds the consumer's reading through its declared surface. */
    function setup(): Context {
      const record = hookRecord();
      if (declaration.surface === 'bridge') {
        uninstall = installRouterStateHost().uninstall;
      }
      const inside =
        declaration.surface === 'hook' ? (
          <RouterStateProbe record={record} />
        ) : declaration.surface === 'inspector' ? (
          <InspectorProbe record={record} />
        ) : null;
      const {ref, rerender} = mountFixture({inside});
      const bridge = (
        globalThis as unknown as Record<symbol, RouterStateBridge | undefined>
      )[ROUTER_STATE_BRIDGE_KEY];
      const surface = {
        bridge: () => ({
          read: () => bridge!.get(),
          navigateToPath: bridge!.navigateToPath,
          canOpenPath: bridge!.canOpenPath,
        }),
        module: () => ({read: getRouterState, navigateToPath, canOpenPath}),
        handle: () => ({
          read: () => ref.getRouterState(),
          navigateToPath: ref.navigateToPath,
          canOpenPath: ref.canOpenPath,
        }),
        hook: () => ({
          read: record.latest,
          navigateToPath: ref.navigateToPath,
          canOpenPath: ref.canOpenPath,
        }),
        inspector: () => ({
          read: record.latest,
          navigateToPath: ref.navigateToPath,
          canOpenPath: ref.canOpenPath,
        }),
      }[declaration.surface]();
      return {ref, ...surface, rerender};
    }

    it('its calls exist on the declared surface', () => {
      setup();
      if (declaration.surface === 'bridge') {
        const bridge = (
          globalThis as unknown as Record<
            symbol,
            Record<string, unknown> | undefined
          >
        )[ROUTER_STATE_BRIDGE_KEY]!;
        expect(bridge.revision).toBe(RouterStateRevision);
        for (const call of declaration.calls) {
          expect(typeof bridge[call]).toBe('function');
        }
      }
      const module: Record<string, unknown> = {
        getRouterState,
        subscribeRouterState,
        navigateToPath,
        canOpenPath,
      };
      if (declaration.surface === 'module') {
        for (const call of declaration.calls) {
          expect(typeof module[call]).toBe('function');
        }
      }
    });

    it('every declared read is present with its declared type, across the fixture (tabs, a page, a sheet, a modal)', () => {
      const context = setup();
      const snapshots: RouterStateSnapshot[] = [context.read()!];
      act(() => context.ref.navigate('Viewer', {id: 2}));
      snapshots.push(context.read()!);
      act(() => context.ref.navigate('Sheet'));
      snapshots.push(context.read()!);
      act(() => context.ref.navigate('Modal'));
      snapshots.push(context.read()!);
      for (const snapshot of snapshots) {
        expect(snapshot).toBeDefined();
        for (const [declared, types] of Object.entries(declaration.reads)) {
          const values = valuesAt(snapshot, declared);
          expect(values.length).toBeGreaterThan(0);
          for (const value of values) {
            expect(types.split('|')).toContain(typeOf(value));
          }
        }
      }
    });

    it.each(declaration.behaviours.map(b => [b]))(
      'behaviour %s holds',
      behaviour => {
        const context = setup();
        BEHAVIOURS[behaviour]!(context);
      },
    );
  },
);

it('a bridge consumer is told the bridge revision it reads', () => {
  uninstall = installRouterStateHost().uninstall;
  mountFixture({linking: fixtureLinking()});
  const bridge = (
    globalThis as unknown as Record<symbol, RouterStateBridge | undefined>
  )[ROUTER_STATE_BRIDGE_KEY]!;
  expect(bridge.revision).toBe(RouterStateRevision);
  expect(bridge.get()!.revision).toBe(RouterStateRevision);
});
