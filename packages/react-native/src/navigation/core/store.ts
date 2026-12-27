// Copyright (c) Meta Platforms, Inc. and affiliates.
/**
 * The root's store: the committed state tree, the mounted navigators' configs, route event listeners,
 * `usePreventRemove` registrations (the one removal veto), page-owned overlays, per-route
 * `setOptions` overrides and the screens' `navigation` objects. One per `NavigationRoot`; React reads it with
 * `useSyncExternalStore`. Dispatch is pure tree routing (router/tree.ts) plus the prevent check and commit.
 */
import {
  collectRoutes,
  dispatchInTree,
  findNavigatorOfRoute,
  findPath,
  focusedChain,
  focusedNavigator,
  isNavigatorState,
  removedRoutes,
} from '../router/tree';
import {NATIVE_POP} from '../router/actions';
import type {
  NavigationAction,
  NavigatorState,
  RouterConfig,
} from '../router/types';
import type {AnyNavigationProp, EventArg} from './types';

type AnyListener = (event: EventArg<string, unknown>) => void;
type Preventer = (event: {data: {action: NavigationAction}}) => void;

/**
 * One `usePreventRemove` hook's guard: its committed `preventRemove` and callback, written by the hook's insertion
 * effects. Unlike layout and passive effects, insertion effects keep running while a screen renders under
 * `<Activity mode="hidden">`, and their cleanup runs when the component unmounts there, so a hidden screen's guard
 * follows its latest commit: one whose `prevent` turned false, or whose component unmounted, no longer holds anything.
 */
export type PreventGuard = {prevent: boolean; onPrevented: Preventer};

/**
 * Routes whose prevent callback already ran for an action, carried ON the action (an own enumerable symbol key, so
 * every `{...action}` copy keeps it): re-dispatching `data.action` from any entry — a screen, the ref, the root,
 * Android back — goes ahead past them.
 */
const CONFIRMED = Symbol('astryx.navigation.confirmedRemovals');
type Confirmed = {readonly [CONFIRMED]?: readonly string[]};

export type NavigatorMeta = {
  config: RouterConfig;
  id: string | undefined;
  parentRouteKey: string | undefined;
};

export class NavigationStore {
  private tree: NavigatorState | undefined;
  private readonly navigators = new Map<string, NavigatorMeta>();
  private readonly listeners = new Map<string, Map<string, Set<AnyListener>>>();
  private readonly subscribers = new Set<() => void>();
  /** usePreventRemove guards: per route, one per mounted hook (several hooks may guard one screen), in mount order. */
  private readonly preventers = new Map<string, Set<PreventGuard>>();
  /** Per route, whether it was prevented when readers (the stack's `canPop`, `popToRootEnabled`) last re-rendered. */
  private readonly announcedPrevented = new Map<string, boolean>();
  /** A tree replaced from outside (resetRoot): what is forgotten is decided once navigators have rehydrated it. */
  private forgetBase: NavigatorState | undefined | null = null;
  private readonly overlays = new Map<string, Set<() => void>>();
  private readonly options = new Map<string, object>();
  private readonly overrides = new Map<string, object>();
  private readonly navigations = new Map<string, AnyNavigationProp>();
  private readonly warnedParams = new Set<string>();
  private dirty = false;
  private lastFocused: string[] = [];
  private lastReported: NavigatorState | undefined;
  private reportedOnce = false;
  /**
   * The tree's version: bumped when the committed tree changes (commit, replace, a navigator's first write settling).
   * The root and the tree readers (`useIsFocused`, `useNavigationState`, each navigator's own node) follow it. Changes
   * that belong to one navigator (`setOptions`, a prevent-remove toggle) bump only that navigator's owner version
   * (`subscribeOwner`), and the inspector's action log has its own (`subscribeInspector`).
   */
  version = 0;
  /** Per navigator key: the sequence number of its last owner notification (setOptions, prevent-remove). */
  private readonly ownerVersions = new Map<string, number>();
  private readonly ownerSubscribers = new Map<string, Set<() => void>>();
  private ownerSequence = 0;
  /** Route key → the key of the navigator holding it (fixed for the route's lifetime; filled with its navigation). */
  private readonly owners = new Map<string, string>();
  private readonly inspectorSubscribers = new Set<() => void>();
  private inspectorVersion = 0;
  onStateChange: ((state: NavigatorState | undefined) => void) | undefined;
  onUnhandledAction: ((action: NavigationAction) => void) | undefined;
  /** Set while the tree came from saved state and the navigators have not all mounted yet. */
  restoring = false;
  /** A navigator found different screen names than the restored state had: the app changed; start over. */
  restoreMismatch = false;
  /** Development inspector: the action log, kept only while an inspector is open. */
  private inspectors = 0;
  private actionLog: Array<{
    action: NavigationAction;
    handled: boolean;
    at: number;
  }> = [];
  /** Root-level listeners (the navigation ref's `state` / `ready`). */
  readonly rootListeners = new Map<string, Set<(data: unknown) => void>>();
  /** Observers of every handled action that changed the tree (performance marks): the action with both trees. */
  readonly commitListeners = new Set<
    (commit: {
      action: NavigationAction;
      previous: NavigatorState;
      next: NavigatorState;
    }) => void
  >();

  readonly lookup = (key: string): RouterConfig | undefined =>
    this.navigators.get(key)?.config;

  getTree(): NavigatorState | undefined {
    return this.tree;
  }

  subscribe = (listener: () => void): (() => void) => {
    this.subscribers.add(listener);
    return () => {
      this.subscribers.delete(listener);
    };
  };

  getVersion = (): number => this.version;

  private notify(): void {
    this.version += 1;
    for (const listener of [...this.subscribers]) {
      listener();
    }
  }

  // Owner notifications: what one navigator renders from besides its node (its routes' overrides and guards).

  subscribeOwner(navigatorKey: string, listener: () => void): () => void {
    let set = this.ownerSubscribers.get(navigatorKey);
    if (!set) {
      this.ownerSubscribers.set(navigatorKey, (set = new Set()));
    }
    set.add(listener);
    return () => {
      set.delete(listener);
      if (set.size === 0 && this.ownerSubscribers.get(navigatorKey) === set) {
        this.ownerSubscribers.delete(navigatorKey);
      }
    };
  }

  /** Changes whenever navigator `navigatorKey` is notified as an owner (0 before its first notification). */
  ownerVersion(navigatorKey: string): number {
    return this.ownerVersions.get(navigatorKey) ?? 0;
  }

  /** The navigator holding route `routeKey`: recorded with its navigation object, else found in the tree. */
  private ownerOf(routeKey: string): string | undefined {
    const known = this.owners.get(routeKey);
    if (known !== undefined) {
      return known;
    }
    return isNavigatorState(this.tree)
      ? findNavigatorOfRoute(this.tree, routeKey)?.key
      : undefined;
  }

  /**
   * Re-renders the navigator holding `routeKey`; with `ancestors`, also every navigator above it (a stack's
   * `popToRootEnabled` reads the guards of routes nested in its routes). Nothing else renders.
   */
  private notifyOwners(routeKey: string, ancestors: boolean): void {
    const keys: string[] = [];
    let route: string | undefined = routeKey;
    while (route !== undefined) {
      const owner = this.ownerOf(route);
      if (owner === undefined || keys.includes(owner)) {
        break;
      }
      keys.push(owner);
      if (!ancestors) {
        break;
      }
      route = this.navigators.get(owner)?.parentRouteKey;
    }
    for (const key of keys) {
      this.ownerSequence += 1;
      this.ownerVersions.set(key, this.ownerSequence);
    }
    for (const key of keys) {
      for (const listener of [...(this.ownerSubscribers.get(key) ?? [])]) {
        listener();
      }
    }
  }

  // The inspector's action log (its own channel: logging an action re-renders no navigator).

  subscribeInspector = (listener: () => void): (() => void) => {
    this.inspectorSubscribers.add(listener);
    return () => {
      this.inspectorSubscribers.delete(listener);
    };
  };

  getInspectorVersion = (): number => this.inspectorVersion;

  private notifyInspector(): void {
    this.inspectorVersion += 1;
    for (const listener of [...this.inspectorSubscribers]) {
      listener();
    }
  }

  // Navigators

  registerNavigator(key: string, meta: NavigatorMeta): void {
    this.navigators.set(key, meta);
  }

  unregisterNavigator(key: string, meta: NavigatorMeta): void {
    if (this.navigators.get(key) === meta) {
      this.navigators.delete(key);
    }
  }

  navigatorMeta(key: string): NavigatorMeta | undefined {
    return this.navigators.get(key);
  }

  /** The current state of navigator `key`, when it is in the committed tree. */
  navigatorState(key: string): NavigatorState | undefined {
    if (!isNavigatorState(this.tree)) {
      return undefined;
    }
    const path = findPath(this.tree, key);
    return path?.[path.length - 1];
  }

  /**
   * A navigator's first write of its own node (initialised, rehydrated or renamed screens), from its layout effect.
   * The rendered output already shows it, so no re-render is forced here; `settle()` (each navigator's and the root's
   * passive effect) then notifies once, so the root emits focus and reports the change.
   */
  writeQuietly(tree: NavigatorState | undefined): void {
    if (tree === this.tree) {
      return;
    }
    const previous = this.tree;
    this.tree = tree;
    this.dirty = true;
    // A screen-names change can drop routes; a replaced tree is compared once rehydrated (settle).
    if (this.forgetBase === null) {
      this.forgetRemoved(previous, tree);
    }
  }

  settle(): void {
    if (this.forgetBase !== null && isNavigatorState(this.tree)) {
      this.forgetRemoved(this.forgetBase, this.tree);
      this.forgetBase = null;
    }
    if (!this.dirty) {
      return;
    }
    this.dirty = false;
    this.notify();
  }

  /** A new tree from outside dispatch (resetRoot): re-renders. Removed routes are forgotten against the rehydrated tree. */
  replace(tree: NavigatorState | undefined): void {
    if (this.forgetBase === null) {
      this.forgetBase = isNavigatorState(this.tree) ? this.tree : undefined;
    }
    this.tree = tree;
    this.notify();
  }

  // Dispatch

  /**
   * Routes `action` from navigator `startKey` (default: the deepest focused navigator). Returns whether a navigator
   * handled it (a removal held by `usePreventRemove` counts as handled, with no change).
   */
  dispatch(action: NavigationAction, startKey?: string): boolean {
    const tree = this.tree;
    if (!isNavigatorState(tree)) {
      if (__DEV__) {
        console.error(
          `Navigation: the ${action.type} action was dispatched before the navigation root was ready.`,
        );
      }
      return false;
    }
    const start =
      startKey !== undefined && findPath(tree, startKey)
        ? startKey
        : focusedNavigator(tree).key;
    const next = dispatchInTree(tree, action, start, this.lookup);
    if (this.inspectors > 0) {
      this.actionLog = [
        ...this.actionLog,
        {action, handled: next !== null, at: Date.now()},
      ];
      this.notifyInspector();
    }
    if (next === null) {
      if (this.onUnhandledAction) {
        this.onUnhandledAction(action);
      } else if (__DEV__) {
        console.error(
          `Navigation: the ${action.type} action${describe(action)} was not handled by any navigator.`,
        );
      }
      return false;
    }
    if (next === tree) {
      return true;
    }
    const removed = removedRoutes(tree, next);
    // Native pops already happened on screen: nothing may hold them (the host had swipes off anyway).
    if (action.type !== NATIVE_POP && this.isHeld(removed, action)) {
      return true;
    }
    for (const route of removed) {
      this.emit(route.key, 'beforeRemove', {action});
    }
    this.commit(next);
    if (this.commitListeners.size) {
      for (const listener of [...this.commitListeners]) {
        listener({action, previous: tree, next});
      }
    }
    return true;
  }

  /** Whether `action` would be handled, without changing anything (canGoBack, back handling). */
  wouldHandle(
    action: NavigationAction,
    startKey: string | undefined,
    noChildren: boolean,
  ): boolean {
    const tree = this.tree;
    if (!isNavigatorState(tree)) {
      return false;
    }
    const start =
      startKey !== undefined && findPath(tree, startKey)
        ? startKey
        : focusedNavigator(tree).key;
    return (
      dispatchInTree(tree, action, start, this.lookup, {noChildren}) !== null
    );
  }

  /** The first removed route with an active `usePreventRemove` gets the action instead; the removal is held. */
  private isHeld(
    removed: ReturnType<typeof removedRoutes>,
    action: NavigationAction,
  ): boolean {
    const confirmed = (action as Confirmed)[CONFIRMED] ?? [];
    for (const route of removed) {
      if (confirmed.includes(route.key)) {
        continue;
      }
      // The most recently mounted guard of that screen that prevents now asks.
      const guard = this.activeGuard(route.key);
      if (!guard) {
        continue;
      }
      const carried = {
        ...action,
        [CONFIRMED]: [...confirmed, route.key],
      } as NavigationAction;
      guard.onPrevented({data: {action: carried}});
      return true;
    }
    return false;
  }

  private commit(next: NavigatorState): void {
    const previous = this.tree;
    if (__DEV__) {
      this.checkSerialisable(previous, next);
    }
    this.tree = next;
    this.forgetRemoved(previous, next);
    this.notify();
  }

  /** Development: params must be JSON-safe (the tree is persisted, linked and inspected). Warns once per route. */
  private checkSerialisable(
    previous: NavigatorState | undefined,
    next: NavigatorState,
  ): void {
    const before = collectRoutes(previous);
    for (const route of collectRoutes(next).values()) {
      if (before.get(route.key) === route || this.warnedParams.has(route.key)) {
        continue;
      }
      const where = nonSerialisable(route.params, 'params');
      if (where === undefined) {
        continue;
      }
      this.warnedParams.add(route.key);
      console.warn(
        `Navigation: the params of "${route.name}" are not JSON-safe at ${where}: the state tree is persisted, linked and inspected, so pass data (ids, strings, numbers), not functions, class instances or dates.`,
      );
    }
  }

  // After every change (the root's passive effect, so new screens' listeners exist): focus/blur, `state`, onStateChange.

  afterCommit(): void {
    const tree = isNavigatorState(this.tree) ? this.tree : undefined;
    const chain = focusedChain(tree).map(route => route.key);
    const blurred = this.lastFocused.filter(key => !chain.includes(key));
    const focused = chain.filter(key => !this.lastFocused.includes(key));
    this.lastFocused = chain;
    for (const key of blurred.reverse()) {
      this.emit(key, 'blur', undefined);
    }
    for (const key of focused) {
      this.emit(key, 'focus', undefined);
    }
    if (tree === this.lastReported) {
      return;
    }
    this.lastReported = tree;
    if (tree) {
      for (const [routeKey, types] of this.listeners) {
        if (!types.get('state')?.size) {
          continue;
        }
        const state = findNavigatorOfRoute(tree, routeKey);
        if (state) {
          this.emit(routeKey, 'state', {state});
        }
      }
    }
    for (const listener of [...(this.rootListeners.get('state') ?? [])]) {
      listener({state: tree});
    }
    if (this.reportedOnce) {
      this.onStateChange?.(tree);
    }
    this.reportedOnce = true;
  }

  // Development inspector (the example app's dev menu): the tree and the actions dispatched while it is open.

  openInspector(): () => void {
    this.inspectors += 1;
    return () => {
      this.inspectors -= 1;
      if (this.inspectors === 0) {
        this.actionLog = [];
      }
    };
  }

  inspectedActions(): ReadonlyArray<{
    action: NavigationAction;
    handled: boolean;
    at: number;
  }> {
    return this.actionLog;
  }

  clearInspectedActions(): void {
    this.actionLog = [];
    this.notifyInspector();
  }

  // Events (notifications only)

  addListener(
    routeKey: string,
    type: string,
    listener: (event: EventArg<any, any>) => void,
  ): () => void {
    let types = this.listeners.get(routeKey);
    if (!types) {
      this.listeners.set(routeKey, (types = new Map()));
    }
    let set = types.get(type);
    if (!set) {
      types.set(type, (set = new Set()));
    }
    const entry = listener as AnyListener;
    set.add(entry);
    return () => {
      set.delete(entry);
      if (set.size === 0) {
        types.delete(type);
      }
      if (types.size === 0) {
        this.listeners.delete(routeKey);
      }
    };
  }

  removeListener(routeKey: string, type: string, listener: unknown): void {
    this.listeners
      .get(routeKey)
      ?.get(type)
      ?.delete(listener as AnyListener);
  }

  emit(routeKey: string, type: string, data: unknown): void {
    const event: EventArg<string, unknown> = {type, target: routeKey, data};
    for (const listener of [
      ...(this.listeners.get(routeKey)?.get(type) ?? []),
    ]) {
      listener(event);
    }
  }

  // usePreventRemove (declarative)

  /**
   * Adds one hook's guard to a route, from the hook's insertion effect; the returned function removes it (the effect's
   * cleanup, which also runs for a component unmounted under `<Activity mode="hidden">`). Neither notifies: an
   * insertion effect may not schedule updates (`syncPreventedSoon` and the hook's passive `syncPrevented` re-render
   * readers).
   */
  attachGuard(routeKey: string, guard: PreventGuard): () => void {
    let guards = this.preventers.get(routeKey);
    if (!guards) {
      this.preventers.set(routeKey, (guards = new Set()));
    }
    guards.add(guard);
    return () => {
      const current = this.preventers.get(routeKey);
      if (!current?.delete(guard)) {
        return;
      }
      if (current.size === 0) {
        this.preventers.delete(routeKey);
      }
    };
  }

  /**
   * Re-adds a still-mounted hook's guard whose route left the tree (forgetRemoved dropped it) and came back under the
   * same key — a reset during the leaving screen's exit animation. Only while the route is in the tree; a no-op when
   * the guard is there. Returns whether it re-added it. From the hook's insertion effect, on every commit.
   */
  keepGuard(routeKey: string, guard: PreventGuard): boolean {
    if (this.preventers.get(routeKey)?.has(guard)) {
      return false;
    }
    if (
      !isNavigatorState(this.tree) ||
      !collectRoutes(this.tree).has(routeKey)
    ) {
      return false;
    }
    let guards = this.preventers.get(routeKey);
    if (!guards) {
      this.preventers.set(routeKey, (guards = new Set()));
    }
    guards.add(guard);
    return true;
  }

  /**
   * Re-renders readers when whether `routeKey` is prevented changed since they last heard: from a visible screen's
   * passive effects, when its `preventRemove` changes, on mount and unmount, and when a hidden screen is shown again.
   */
  syncPrevented(routeKey: string): void {
    if (this.announce(routeKey)) {
      this.notifyOwners(routeKey, true);
    }
  }

  /**
   * `syncPrevented` after the current commit (a microtask), from the hook's insertion effects: a hidden screen runs no
   * passive effects, so a guard turned on (or off), attached or detached there would otherwise leave the stack's
   * `popToRootEnabled` stale until the screen is shown — and a native re-select pop to the root would go past it.
   * Removals read the guards directly either way. A visible screen's passive effect usually got there first: no-op.
   */
  syncPreventedSoon(routeKey: string): void {
    this.pendingPrevented.add(routeKey);
    if (this.preventedSyncScheduled) {
      return;
    }
    this.preventedSyncScheduled = true;
    // A promise job, not queueMicrotask: Jest's fake timers fake queueMicrotask, never promises.
    Promise.resolve().then(() => {
      this.preventedSyncScheduled = false;
      const keys = [...this.pendingPrevented];
      this.pendingPrevented.clear();
      for (const key of keys) {
        if (this.announce(key)) {
          this.notifyOwners(key, true);
        }
      }
    });
  }

  private readonly pendingPrevented = new Set<string>();
  private preventedSyncScheduled = false;

  /** Records whether `routeKey` is prevented now; returns whether that changed since readers last heard. */
  private announce(routeKey: string): boolean {
    const prevented = this.isPrevented(routeKey);
    if ((this.announcedPrevented.get(routeKey) ?? false) === prevented) {
      return false;
    }
    if (prevented) {
      this.announcedPrevented.set(routeKey, true);
    } else {
      this.announcedPrevented.delete(routeKey);
    }
    return true;
  }

  private activeGuard(routeKey: string): PreventGuard | undefined {
    const guards = this.preventers.get(routeKey);
    if (!guards) {
      return undefined;
    }
    let active: PreventGuard | undefined;
    for (const guard of guards) {
      if (guard.prevent) {
        active = guard;
      }
    }
    return active;
  }

  isPrevented = (routeKey: string): boolean =>
    this.activeGuard(routeKey) !== undefined;

  /** Tabs navigators drawn by the system tab bar (it scrolls a re-selected tab to its top natively). */
  private readonly systemTabs = new Set<string>();

  setSystemTabs(navigatorKey: string, isSystem: boolean): void {
    if (isSystem) {
      this.systemTabs.add(navigatorKey);
    } else {
      this.systemTabs.delete(navigatorKey);
    }
  }

  isSystemTabs(navigatorKey: string): boolean {
    return this.systemTabs.has(navigatorKey);
  }

  // Pageless overlays: dismissed when their page leaves the tree; never persisted or linked.

  attachOverlay(pageKey: string, dismiss: () => void): () => void {
    let set = this.overlays.get(pageKey);
    if (!set) {
      this.overlays.set(pageKey, (set = new Set()));
    }
    set.add(dismiss);
    return () => {
      set.delete(dismiss);
      if (set.size === 0) {
        this.overlays.delete(pageKey);
      }
    };
  }

  /** Overlays of removed pages are dismissed; their navigation objects, overrides and options are forgotten. */
  private forgetRemoved(
    previous: NavigatorState | undefined,
    next: NavigatorState | undefined,
  ): void {
    for (const route of removedRoutes(
      isNavigatorState(previous) ? previous : undefined,
      isNavigatorState(next) ? next : undefined,
    )) {
      this.navigations.delete(route.key);
      this.owners.delete(route.key);
      if (isNavigatorState(route.state)) {
        this.ownerVersions.delete(route.state.key);
      }
      this.preventers.delete(route.key);
      this.announcedPrevented.delete(route.key);
      this.overrides.delete(route.key);
      this.options.delete(route.key);
      const set = this.overlays.get(route.key);
      if (!set) {
        continue;
      }
      this.overlays.delete(route.key);
      for (const dismiss of [...set]) {
        dismiss();
      }
    }
  }

  // Screens' navigation objects: one per route key for the route's lifetime (an idempotent cache, safe to fill
  // during render: the same key always yields the same object).

  navigationFor(
    routeKey: string,
    navigatorKey: string,
    create: () => AnyNavigationProp,
  ): AnyNavigationProp {
    let navigation = this.navigations.get(routeKey);
    if (!navigation) {
      this.navigations.set(routeKey, (navigation = create()));
      this.owners.set(routeKey, navigatorKey);
    }
    return navigation;
  }

  cachedNavigation(routeKey: string): AnyNavigationProp | undefined {
    return this.navigations.get(routeKey);
  }

  // setOptions overrides, and resolved options (the ref's getCurrentOptions)

  setOverride(routeKey: string, options: object): void {
    const previous = this.overrides.get(routeKey) as
      Record<string, unknown> | undefined;
    // Nothing new (a screen setting the same options each render, inline data included): no re-render. Functions and
    // elements compare by identity: a new callback must reach the host.
    if (
      previous &&
      Object.entries(options).every(([name, value]) =>
        sameOptionValue(previous[name], value),
      )
    ) {
      return;
    }
    // A key set to undefined removes the override (React Navigation's idiom), so the screen's, group's or navigator's
    // own value shows again rather than being masked by undefined.
    const next: Record<string, unknown> = {...previous};
    for (const [name, value] of Object.entries(options)) {
      if (value === undefined) {
        delete next[name];
      } else {
        next[name] = value;
      }
    }
    this.overrides.set(routeKey, next);
    // Only the route's navigator resolves its options.
    this.notifyOwners(routeKey, false);
  }

  override(routeKey: string): object | undefined {
    return this.overrides.get(routeKey);
  }

  /** A route's resolved options as its navigator last rendered them. */
  optionsOf(routeKey: string): object | undefined {
    return this.options.get(routeKey);
  }

  setOptions(routeKey: string, options: object | undefined): void {
    const before = this.options.get(routeKey);
    if (options === undefined) {
      this.options.delete(routeKey);
    } else {
      this.options.set(routeKey, options);
    }
    // A route already rendered changed its presentation with no tree change (setOptions): the router state republishes.
    if (
      before !== undefined &&
      options !== undefined &&
      this.presentationListeners.size &&
      presentationOf(before) !== presentationOf(options)
    ) {
      for (const listener of [...this.presentationListeners]) {
        listener();
      }
    }
  }

  /** Called when a rendered route's resolved `presentation` changes without a commit (the router state API). */
  readonly presentationListeners = new Set<() => void>();

  currentOptions(): object | undefined {
    const chain = focusedChain(
      isNavigatorState(this.tree) ? this.tree : undefined,
    );
    const leaf = chain[chain.length - 1];
    return leaf ? this.options.get(leaf.key) : undefined;
  }
}

/**
 * Whether two option values are the same: identical, or arrays / plain objects (no prototype other than Object's, not a
 * React element) whose entries are the same, recursively. Functions, elements and class instances compare by identity.
 * A cycle counts as different (the override is then stored and its navigator renders).
 */
export function sameOptionValue(
  a: unknown,
  b: unknown,
  seen: Set<object> = new Set(),
): boolean {
  if (Object.is(a, b)) {
    return true;
  }
  if (
    typeof a !== 'object' ||
    typeof b !== 'object' ||
    a === null ||
    b === null
  ) {
    return false;
  }
  if (seen.has(a)) {
    return false;
  }
  if (Array.isArray(a)) {
    if (!Array.isArray(b) || a.length !== b.length) {
      return false;
    }
    seen.add(a);
    const same = a.every((value, index) =>
      sameOptionValue(value, b[index], seen),
    );
    seen.delete(a);
    return same;
  }
  if (!isPlainData(a) || !isPlainData(b)) {
    return false;
  }
  const keys = Object.keys(a);
  if (keys.length !== Object.keys(b).length) {
    return false;
  }
  seen.add(a);
  const same = keys.every(
    key =>
      Object.prototype.hasOwnProperty.call(b, key) &&
      sameOptionValue(
        (a as Record<string, unknown>)[key],
        (b as Record<string, unknown>)[key],
        seen,
      ),
  );
  seen.delete(a);
  return same;
}

function isPlainData(value: object): boolean {
  if (Array.isArray(value) || '$$typeof' in value) {
    return false;
  }
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

/** The path of the first value JSON cannot round-trip, or undefined. */
export function nonSerialisable(
  value: unknown,
  path: string,
  seen = new Set<unknown>(),
): string | undefined {
  if (
    value === undefined ||
    value === null ||
    typeof value === 'string' ||
    typeof value === 'boolean'
  ) {
    return undefined;
  }
  if (typeof value === 'number') {
    return Number.isFinite(value) ? undefined : path;
  }
  if (typeof value !== 'object') {
    return path;
  }
  if (seen.has(value)) {
    return path;
  }
  seen.add(value);
  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i += 1) {
      const found = nonSerialisable(value[i], `${path}[${i}]`, seen);
      if (found !== undefined) {
        return found;
      }
    }
    return undefined;
  }
  const proto = Object.getPrototypeOf(value);
  if (proto !== Object.prototype && proto !== null) {
    return path;
  }
  for (const [key, child] of Object.entries(value)) {
    const found = nonSerialisable(child, `${path}.${key}`, seen);
    if (found !== undefined) {
      return found;
    }
  }
  return undefined;
}

function presentationOf(options: object): unknown {
  return (options as {presentation?: unknown}).presentation;
}

function describe(action: NavigationAction): string {
  const name = (action.payload as {name?: unknown} | undefined)?.name;
  return typeof name === 'string' ? ` for "${name}"` : '';
}
