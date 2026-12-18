// Copyright (c) Meta Platforms, Inc. and affiliates.
/**
 * The router state API: the one public, revisioned view of a root's routes for host-facing UI (an address bar, the
 * navigation inspector, a route list, host chrome). It is a serialisable snapshot built from the committed tree
 * and published on commits only; nothing of the store, the tree or a navigation object leaks through it. Consumers
 * declare what they read in `contracts/consumers/` and `routerStateConsumers.test.tsx` verifies every declaration.
 *
 * Revision rule: `RouterStateRevision` bumps on ANY change to the snapshot's shape or meaning or to the bridge's
 * members (see docs/navigation/router-state-api.html); `routerState.test.tsx` pins the shape's fingerprint. The
 * contracts generator reads the constant from this module as the `AstryxRouter` protocol's revision: keep it here.
 *
 * The global host bridge is the host seam (`./host`, internal): published only after
 * `installRouterStateHost()` or the host's install marker, never by an app's mount. Apps use the functions and the hook.
 */
import {useCallback, useContext, useSyncExternalStore} from 'react';
import {RootContext} from './core/contexts';
import {getPathFromState} from './linking/pathConfig';
import {inAppPath, openURLOutcome, readURL} from './linking/linking';
import type {LinkingOptions} from './linking/linking';
import {focusedChain, isNavigatorState} from './router/tree';
import type {
  NavigatorState,
  PartialNavigatorState,
  Route,
} from './router/types';
import type {NavigationStore} from './core/store';

/** The shape revision of `RouterStateSnapshot` and the host bridge. */
export const RouterStateRevision = 1 as const;

export type RouterStatePresentation =
  | 'card'
  | 'modal'
  | 'fullScreenModal'
  | 'formSheet'
  | 'transparentModal'
  | 'tab';

export type RouterStateRoute = Readonly<{
  /** Stable for the route's lifetime. */
  key: string;
  name: string;
  /** A JSON-safe copy of the route's params; null when it has none. */
  params: Readonly<Record<string, unknown>> | null;
  /** The deep link that opens this route (the root's linking config), else the URL it was opened from, else null. */
  path: string | null;
  /** Stack routes: the screen's `presentation` option (default `'card'`); tabs routes: `'tab'`. */
  presentation: RouterStatePresentation;
  /** On the focused chain, root to leaf. */
  focused: boolean;
  /** The type of the navigator holding the route. */
  navigator: 'stack' | 'tabs' | (string & Record<never, never>);
  /** 0 = the root navigator's routes. */
  depth: number;
  /** The route the holding navigator renders in; null for the root navigator's routes. */
  parentKey: string | null;
}>;

/** One published state. Treat it as immutable: it is shared by every reader (and frozen in development). */
export type RouterStateSnapshot = Readonly<{
  revision: typeof RouterStateRevision;
  /**
   * +1 per published change of the root it came from. Per root: through the module functions, the hook outside a root
   * or the host bridge it may go back (or restart) when the host root changes; compare `routes` keys, not `seq`, then.
   */
  seq: number;
  /** Depth-first: a route, then the routes of the navigator nested in it; siblings in index order. */
  routes: readonly RouterStateRoute[];
  /** The focused leaf route. */
  focusedKey: string | null;
  /** The deep link of the whole state under the root's linking, else the leaf's `path`; null when neither exists. */
  focusedPath: string | null;
  canGoBack: boolean;
  /**
   * Whether the root has enabled linking with a `config`: paths come from it and `canOpenPath` can answer true. False:
   * `focusedPath` and `path` are only the URLs routes were opened from (or null). Linking with only a custom
   * `getStateFromPath` / `getPathFromState` and no `config` reports false, though `navigateToPath` may still open its
   * URLs. A change to the `linking` prop alone shows here at the next commit.
   */
  hasLinking: boolean;
}>;

export type RouterStateListener = (snapshot: RouterStateSnapshot) => void;

/** What one root (and the host bridge) offers host UI. */
export type RouterStateSource = {
  getRouterState(): RouterStateSnapshot | undefined;
  subscribeRouterState(listener: RouterStateListener): () => void;
  /**
   * Opens a path or in-app URL through the root's linking. True only when the app went somewhere; false when it is not
   * in-app, nothing matches, the root has no linking, or the config fails on it (then reported through
   * `linking.onLinkError`; never handed to the system).
   */
  navigateToPath(pathOrURL: string): boolean;
  /** Whether `path` parses under the root's linking and prints back to the same path; never dispatches. */
  canOpenPath(path: string): boolean;
};

/** The host bridge host chrome (an embedder, the example app) reads: `globalThis[Symbol.for('astryx.routerState')]`. */
export type RouterStateBridge = Readonly<{
  revision: typeof RouterStateRevision;
  get: RouterStateSource['getRouterState'];
  subscribe: RouterStateSource['subscribeRouterState'];
  navigateToPath: RouterStateSource['navigateToPath'];
  canOpenPath: RouterStateSource['canOpenPath'];
}>;

export const ROUTER_STATE_BRIDGE_KEY: unique symbol = Symbol.for(
  'astryx.routerState',
) as never;

const PRESENTATIONS: ReadonlySet<string> = new Set([
  'card',
  'modal',
  'fullScreenModal',
  'formSheet',
  'transparentModal',
]);

type Inputs = {
  tree: NavigatorState | undefined;
  canGoBack: boolean;
  options: (routeKey: string) => object | undefined;
  linking: LinkingOptions<any> | undefined;
};

/** Builds a snapshot from the committed tree (pure; exported for tests). */
export function buildRouterState(
  {tree, canGoBack, options, linking}: Inputs,
  seq: number,
): RouterStateSnapshot {
  const config = linking && linking.enabled !== false ? linking : undefined;
  const chain = focusedChain(tree);
  const focusedKeys = new Set(chain.map(route => route.key));
  const routes: RouterStateRoute[] = [];
  const visit = (
    state: NavigatorState,
    depth: number,
    parentKey: string | null,
    ancestors: readonly Route[],
  ) => {
    for (const route of state.routes) {
      const lineage = [...ancestors, route];
      routes.push(
        freeze({
          key: route.key,
          name: route.name,
          params: copyParams(route.params),
          path: pathOf(lineage, config) ?? leafPath(route),
          presentation:
            state.type === 'tabs' ? 'tab' : presentationOf(options(route.key)),
          focused: focusedKeys.has(route.key),
          navigator: state.type,
          depth,
          parentKey,
        }),
      );
      if (isNavigatorState(route.state)) {
        visit(route.state, depth + 1, route.key, lineage);
      }
    }
  };
  if (tree) {
    visit(tree, 0, null, []);
  }
  const leaf = chain[chain.length - 1];
  return freeze({
    revision: RouterStateRevision,
    seq,
    routes: freeze(routes),
    focusedKey: leaf?.key ?? null,
    focusedPath:
      tree && config?.config
        ? safePath(tree, config)
        : leaf
          ? leafPath(leaf)
          : null,
    canGoBack,
    hasLinking: config?.config !== undefined,
  });
}

/**
 * One root's publisher: builds the snapshot lazily (only when read or subscribed), republishes after a commit only
 * when the snapshot differs, and keeps an unchanged snapshot's identity.
 */
export class RouterStatePublisher implements RouterStateSource {
  private snapshot: RouterStateSnapshot | undefined;
  private stale = true;
  private seq = 0;
  private readonly listeners = new Set<RouterStateListener>();
  private detach: (() => void) | undefined;

  constructor(
    private readonly store: NavigationStore,
    private readonly linking: () => LinkingOptions<any> | undefined,
    private readonly canGoBack: () => boolean,
  ) {}

  /** Starts listening to the root's commits (the adapter: the one place that knows the store's commit channel). */
  attach(): () => void {
    this.detach?.();
    const set = commitChannel(this.store);
    const onCommit = () => this.onCommit();
    set.add(onCommit);
    // A presentation changed with setOptions (no tree change) is a change of the snapshot too.
    this.store.presentationListeners.add(onCommit);
    this.detach = () => {
      set.delete(onCommit);
      this.store.presentationListeners.delete(onCommit);
    };
    // A commit that happened before attach (first render) is picked up on the next read.
    this.stale = true;
    if (this.listeners.size) {
      this.onCommit();
    }
    return () => {
      this.detach?.();
      this.detach = undefined;
    };
  }

  getRouterState = (): RouterStateSnapshot | undefined => {
    if (this.stale) {
      this.refresh();
    }
    return this.snapshot;
  };

  subscribeRouterState = (listener: RouterStateListener): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  navigateToPath = (pathOrURL: string): boolean => {
    const options = this.linking();
    if (!options || !isNavigatorState(this.store.getTree())) {
      return false;
    }
    return openURLOutcome(this.store, pathOrURL, options) === 'opened';
  };

  canOpenPath = (path: string): boolean => {
    const options = this.linking();
    if (!options || options.enabled === false || !options.config) {
      return false;
    }
    try {
      const read = readURL(path, options);
      const state = read.state;
      if (!state) {
        return false;
      }
      const printed = (options.getPathFromState ?? getPathFromState)(
        state,
        options.config,
      );
      // The same path and the same query pairs: a reordered query opens the same screen.
      return samePath(printed, inAppPath(path, options.prefixes) ?? path);
    } catch {
      return false;
    }
  };

  private onCommit(): void {
    this.stale = true;
    if (!this.listeners.size) {
      return;
    }
    const before = this.snapshot;
    this.refresh();
    const after = this.snapshot;
    if (after && after !== before) {
      for (const listener of [...this.listeners]) {
        listener(after);
      }
    }
  }

  private refresh(): void {
    this.stale = false;
    const tree = this.store.getTree();
    if (!isNavigatorState(tree)) {
      this.snapshot = undefined;
      return;
    }
    const next = buildRouterState(
      {
        tree,
        canGoBack: this.canGoBack(),
        options: key => this.store.optionsOf(key),
        linking: this.linking(),
      },
      this.seq + 1,
    );
    if (this.snapshot && sameState(this.snapshot, next)) {
      return;
    }
    this.seq += 1;
    this.snapshot = next;
  }
}

// The host root: the root a host install named, else the outermost root that mounted first and is still mounted.

type Registered = {publisher: RouterStatePublisher; outermost: boolean};
const registered: Registered[] = [];
/** Root handles to their publishers (a named host root is resolved through its ref's `current`). */
const byHandle = new WeakMap<object, RouterStatePublisher>();
let namedRoot: {readonly current: object | null} | undefined;
let bound: RouterStatePublisher | undefined;
let unbind: (() => void) | undefined;
const hostListeners = new Set<RouterStateListener>();
let lastDelivered: RouterStateSnapshot | undefined;

function host(): RouterStatePublisher | undefined {
  if (namedRoot) {
    const handle = namedRoot.current;
    return handle ? byHandle.get(handle) : undefined;
  }
  return registered.find(entry => entry.outermost)?.publisher;
}

/** NavigationRoot: makes a root reachable as a host root (and through its handle). Returns the unregister. */
export function registerRouterStateRoot(
  publisher: RouterStatePublisher,
  handle: object,
  outermost: boolean,
): () => void {
  byHandle.set(handle, publisher);
  const entry = {publisher, outermost};
  registered.push(entry);
  if (
    !installed &&
    (globalThis as unknown as Record<symbol, unknown>)[
      ROUTER_STATE_INSTALL_KEY
    ] === true
  ) {
    installRouterStateHost();
  }
  rebindIfChanged();
  return () => {
    const index = registered.indexOf(entry);
    if (index >= 0) {
      registered.splice(index, 1);
    }
    rebindIfChanged();
  };
}

/** Host subscribers hear each snapshot once, whichever root it came from (a re-bind to the same state is not news). */
function deliver(snapshot: RouterStateSnapshot | undefined): void {
  if (!snapshot || snapshot === lastDelivered) {
    return;
  }
  lastDelivered = snapshot;
  for (const listener of [...hostListeners]) {
    listener(snapshot);
  }
}

function rebindIfChanged(): void {
  const current = host();
  if (current === bound) {
    return;
  }
  unbind?.();
  unbind = undefined;
  bound = current;
  if (current && hostListeners.size) {
    relay(current);
  }
}

/** Follows the bound root only while someone listens (no listener: snapshots stay lazy). */
function relay(current: RouterStatePublisher): void {
  unbind = current.subscribeRouterState(deliver);
  deliver(current.getRouterState());
}

/** The host root's snapshot, or undefined when no host root is mounted and ready. */
export function getRouterState(): RouterStateSnapshot | undefined {
  return host()?.getRouterState();
}

/**
 * Calls `listener` with each new snapshot of the host root, including the first one once a host root mounts and the
 * new host's when the host root changes. Not called on subscribe (read `getRouterState()`). Returns unsubscribe.
 */
export function subscribeRouterState(
  listener: RouterStateListener,
): () => void {
  hostListeners.add(listener);
  if (bound && !unbind) {
    // The first listener: what it sees from now on is news, the current snapshot is not.
    lastDelivered = bound.getRouterState();
    unbind = bound.subscribeRouterState(deliver);
  }
  return () => {
    hostListeners.delete(listener);
    if (hostListeners.size === 0) {
      unbind?.();
      unbind = undefined;
    }
  };
}

/** Opens a path or in-app URL in the host root through its linking (the address bar). See `RouterStateSource`. */
export function navigateToPath(pathOrURL: string): boolean {
  return host()?.navigateToPath(pathOrURL) ?? false;
}

/** Whether a path opens again as a deep link in the host root (parse, print back, the same path). */
export function canOpenPath(path: string): boolean {
  return host()?.canOpenPath(path) ?? false;
}

/**
 * The router state for React chrome (a route list, the inspector): inside a `NavigationRoot`, that root's; outside any,
 * the host root's. Re-renders only when a new snapshot is published.
 */
export function useRouterState(): RouterStateSnapshot | undefined {
  const source = useContext(RootContext)?.routerState;
  const subscribe = useCallback(
    (notify: () => void) =>
      source
        ? source.subscribeRouterState(notify)
        : subscribeRouterState(notify),
    [source],
  );
  const get = source ? source.getRouterState : getRouterState;
  return useSyncExternalStore(subscribe, get, get);
}

// The host seam (`./host`): the global bridge, opt-in.

/** A host that cannot call JS first (a prelude it injects) sets this to `true` before the bundle runs. */
export const ROUTER_STATE_INSTALL_KEY: unique symbol = Symbol.for(
  'astryx.routerState.install',
) as never;

const BRIDGE: RouterStateBridge = Object.freeze({
  revision: RouterStateRevision,
  get: getRouterState,
  subscribe: subscribeRouterState,
  navigateToPath,
  canOpenPath,
});
let installed = false;

export type RouterStateHostOptions = {
  /** The root host UI follows (the app's own `NavigationRoot` ref); default: the first outermost root of this runtime. */
  root?: {readonly current: object | null};
};

/**
 * Host seam: publishes the bridge at `globalThis[Symbol.for('astryx.routerState')]` and returns it. Only a host calls
 * this (host chrome, the example app); an app's mount never publishes. A namespaced runtime runs in its own
 * runtime and never reaches this runtime's bridge; within one runtime the bridge follows one root (`root`, else the
 * first outermost root), and roots mounted later never take it over.
 */
export function installRouterStateHost(options: RouterStateHostOptions = {}): {
  bridge: RouterStateBridge;
  uninstall(): void;
} {
  const g = globalThis as unknown as Record<
    symbol,
    RouterStateBridge | undefined
  >;
  const existing = g[ROUTER_STATE_BRIDGE_KEY];
  if (existing && existing !== BRIDGE) {
    if (__DEV__) {
      console.warn(
        'Navigation: another copy of the router already published the router state bridge; this copy keeps it.',
      );
    }
    return {bridge: existing, uninstall: () => {}};
  }
  if (options.root) {
    namedRoot = options.root;
  }
  if (!existing) {
    Object.defineProperty(g, ROUTER_STATE_BRIDGE_KEY, {
      value: BRIDGE,
      configurable: true,
      enumerable: false,
      writable: false,
    });
  }
  installed = true;
  rebindIfChanged();
  return {
    bridge: BRIDGE,
    uninstall: () => {
      if (g[ROUTER_STATE_BRIDGE_KEY] === BRIDGE) {
        delete g[ROUTER_STATE_BRIDGE_KEY];
      }
      if (options.root && namedRoot === options.root) {
        namedRoot = undefined;
      }
      installed = false;
      rebindIfChanged();
    },
  };
}

// Adapter over the store's commit channel. Today: the root's `state` listeners, which `afterCommit` calls once per
// committed tree change. Moves to the render-scope lane's per-root commit channel when it lands.
function commitChannel(store: NavigationStore): Set<(data: unknown) => void> {
  let set = store.rootListeners.get('state');
  if (!set) {
    store.rootListeners.set('state', (set = new Set()));
  }
  return set;
}

// Helpers

function presentationOf(options: object | undefined): RouterStatePresentation {
  const value = (options as {presentation?: unknown} | undefined)?.presentation;
  return typeof value === 'string' && PRESENTATIONS.has(value)
    ? (value as RouterStatePresentation)
    : 'card';
}

function copyParams(
  params: object | undefined,
): Readonly<Record<string, unknown>> | null {
  if (params == null) {
    return null;
  }
  try {
    const copy = JSON.parse(JSON.stringify(params)) as unknown;
    return copy && typeof copy === 'object' && !Array.isArray(copy)
      ? deepFreeze(copy as Record<string, unknown>)
      : null;
  } catch {
    // Non-JSON params (the store already warns in development): nothing host UI could render.
    return null;
  }
}

/** Paths equal up to the order of their query pairs (`/a?x=1&y=2` = `/a?y=2&x=1`). */
function samePath(a: string, b: string): boolean {
  return normalisedQuery(a) === normalisedQuery(b);
}

function normalisedQuery(path: string): string {
  const at = path.indexOf('?');
  if (at < 0) {
    return path;
  }
  const pairs = path
    .slice(at + 1)
    .split('&')
    .filter(pair => pair !== '')
    .sort();
  return pairs.length
    ? `${path.slice(0, at)}?${pairs.join('&')}`
    : path.slice(0, at);
}

function leafPath(route: Route): string | null {
  if (typeof route.path !== 'string' || !route.path) {
    return null;
  }
  return route.path.startsWith('/') ? route.path : `/${route.path}`;
}

/** The deep link of the state cut down to `lineage` (each ancestor focused on the next), or null. */
function pathOf(
  lineage: readonly Route[],
  linking: LinkingOptions<any> | undefined,
): string | null {
  if (!linking?.config) {
    return null;
  }
  let state: PartialNavigatorState | undefined;
  for (let i = lineage.length - 1; i >= 0; i -= 1) {
    const route = lineage[i]!;
    state = {
      index: 0,
      routes: [
        {
          key: route.key,
          name: route.name,
          ...(route.params !== undefined ? {params: route.params} : null),
          ...(state ? {state} : null),
        },
      ],
    };
  }
  return state ? safePath(state, linking) : null;
}

function safePath(
  state: NavigatorState | PartialNavigatorState,
  linking: LinkingOptions<any>,
): string | null {
  try {
    return (linking.getPathFromState ?? getPathFromState)(
      state,
      linking.config,
    );
  } catch {
    return null;
  }
}

function sameState(a: RouterStateSnapshot, b: RouterStateSnapshot): boolean {
  if (
    a.focusedKey !== b.focusedKey ||
    a.focusedPath !== b.focusedPath ||
    a.canGoBack !== b.canGoBack ||
    a.hasLinking !== b.hasLinking ||
    a.routes.length !== b.routes.length
  ) {
    return false;
  }
  for (let i = 0; i < a.routes.length; i += 1) {
    const x = a.routes[i]!,
      y = b.routes[i]!;
    if (
      x.key !== y.key ||
      x.name !== y.name ||
      x.path !== y.path ||
      x.presentation !== y.presentation ||
      x.focused !== y.focused ||
      x.navigator !== y.navigator ||
      x.depth !== y.depth ||
      x.parentKey !== y.parentKey
    ) {
      return false;
    }
    if (JSON.stringify(x.params) !== JSON.stringify(y.params)) {
      return false;
    }
  }
  return true;
}

function freeze<T extends object>(value: T): T {
  return __DEV__ ? Object.freeze(value) : value;
}

function deepFreeze<T extends Record<string, unknown>>(value: T): T {
  if (!__DEV__) {
    return value;
  }
  for (const child of Object.values(value)) {
    if (child && typeof child === 'object' && !Object.isFrozen(child)) {
      deepFreeze(child as Record<string, unknown>);
    }
  }
  return Object.freeze(value);
}
