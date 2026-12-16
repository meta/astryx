// Copyright (c) Meta Platforms, Inc. and affiliates.
/**
 * Pure operations over the whole state tree: finding navigators, dispatching an action with the bubbling order
 * apps rely on (the source navigator, then each parent up to the root, then nested navigators below — focused
 * branch first), nested `navigate('Parent', {screen})`, parent focus after a nested navigate, and the diffs the root
 * needs after a change (removed routes, the focused chain). No React; unit- and property-tested.
 */
import {stackRouter} from './stackRouter';
import {tabsRouter} from './tabsRouter';
import type {
  AnyNavigatorState,
  NavigationAction,
  NavigatorState,
  NavigatorType,
  NestedNavigateParams,
  Route,
  Router,
  RouterConfig,
} from './types';

/** Routers by state `type`: the built-ins, plus any a custom navigator registers (`state.type` is an open string). */
const ROUTERS = new Map<string, Router>([
  [stackRouter.type, stackRouter],
  [tabsRouter.type, tabsRouter],
]);

export function registerRouter(router: Router): void {
  const existing = ROUTERS.get(router.type);
  if (existing && existing !== router) {
    throw new Error(
      `A router for navigator type "${router.type}" is already registered.`,
    );
  }
  ROUTERS.set(router.type, router);
}

export function routerFor(type: NavigatorType): Router | undefined {
  return ROUTERS.get(type);
}

/** Navigator configs by navigator key (the mounted navigators register theirs). */
export type ConfigLookup = (navigatorKey: string) => RouterConfig | undefined;

export function isNavigatorState(
  state: AnyNavigatorState | undefined,
): state is NavigatorState {
  return (
    state != null &&
    state.stale === false &&
    typeof state.key === 'string' &&
    state.type !== undefined
  );
}

/** Root → navigator, or undefined when the key is not in the tree. */
export function findPath(
  tree: NavigatorState,
  navigatorKey: string,
): NavigatorState[] | undefined {
  if (tree.key === navigatorKey) {
    return [tree];
  }
  for (const route of tree.routes) {
    if (isNavigatorState(route.state)) {
      const below = findPath(route.state, navigatorKey);
      if (below) {
        return [tree, ...below];
      }
    }
  }
  return undefined;
}

/** The navigator whose routes include this route key. */
export function findNavigatorOfRoute(
  tree: NavigatorState,
  routeKey: string,
): NavigatorState | undefined {
  if (tree.routes.some(route => route.key === routeKey)) {
    return tree;
  }
  for (const route of tree.routes) {
    if (isNavigatorState(route.state)) {
      const found = findNavigatorOfRoute(route.state, routeKey);
      if (found) {
        return found;
      }
    }
  }
  return undefined;
}

export function findRoute(
  tree: NavigatorState,
  routeKey: string,
): Route | undefined {
  return findNavigatorOfRoute(tree, routeKey)?.routes.find(
    route => route.key === routeKey,
  );
}

/** Replaces the last node of `path` with `next`, rebuilding its ancestors. */
export function replaceAtPath(
  path: readonly NavigatorState[],
  next: NavigatorState,
): NavigatorState {
  let child = next;
  for (let i = path.length - 2; i >= 0; i -= 1) {
    const parent = path[i]!;
    const oldChild = path[i + 1]!;
    child = {
      ...parent,
      routes: parent.routes.map(route =>
        route.state === oldChild ? {...route, state: child} : route,
      ),
    };
  }
  return child;
}

/** The routes from the root to the focused leaf. */
export function focusedChain(tree: NavigatorState | undefined): Route[] {
  const chain: Route[] = [];
  let node: AnyNavigatorState | undefined = tree;
  while (node && node.routes.length) {
    const index = Math.min(
      Math.max(node.index ?? node.routes.length - 1, 0),
      node.routes.length - 1,
    );
    const route: Route | undefined = node.routes[index] as Route | undefined;
    if (!route) {
      break;
    }
    chain.push(route);
    node = route.state;
  }
  return chain;
}

/** The deepest navigator on the focused chain (where root-level actions start). */
export function focusedNavigator(tree: NavigatorState): NavigatorState {
  let node = tree;
  for (;;) {
    const route = node.routes[node.index];
    if (route && isNavigatorState(route.state)) {
      node = route.state;
    } else {
      return node;
    }
  }
}

/** Whether the route is focused in its navigator and every ancestor route is focused too. */
export function isRouteFocused(
  tree: NavigatorState | undefined,
  routeKey: string,
): boolean {
  return focusedChain(tree).some(route => route.key === routeKey);
}

/** Every route key in the tree, with the key of the navigator holding it. */
export function collectRoutes(
  tree: NavigatorState | undefined,
  into = new Map<string, Route>(),
): Map<string, Route> {
  if (!tree) {
    return into;
  }
  for (const route of tree.routes) {
    into.set(route.key, route);
    if (isNavigatorState(route.state)) {
      collectRoutes(route.state, into);
    }
  }
  return into;
}

/**
 * Routes in `previous` that are gone from `next`, in the order `beforeRemove` is asked: the last removed screens first,
 * and a removed route's nested routes before the route itself.
 */
export function removedRoutes(
  previous: NavigatorState | undefined,
  next: NavigatorState | undefined,
): Route[] {
  const kept = collectRoutes(next);
  const out: Route[] = [];
  const visit = (state: NavigatorState) => {
    for (let i = state.routes.length - 1; i >= 0; i -= 1) {
      const route = state.routes[i]!;
      if (isNavigatorState(route.state)) {
        visit(route.state);
      }
      if (!kept.has(route.key)) {
        out.push(route);
      }
    }
  };
  if (previous) {
    visit(previous);
  }
  return out;
}

type Attempt = {path: NavigatorState[]; state: NavigatorState};

function nestedParams(route: Route): NestedNavigateParams | undefined {
  const params = route.params as NestedNavigateParams | undefined;
  return params &&
    (typeof params.screen === 'string' || params.state !== undefined)
    ? params
    : undefined;
}

/**
 * After a navigator handled a navigate to a route that holds a mounted nested navigator, carry the action's
 * `{screen, params}` down (as the nested navigator would on its own). Unmounted nested navigators read the params when
 * they initialise. Nested params are consumed once: a later navigate or jump to the route that brings no nested params
 * (a tab press, coming back after a link to another tab) never replays the `{screen}` the route still holds from an
 * earlier link — that pushed the linked screen again over what the person left in that tab (a fresh list at its top).
 * React Navigation 7 applies a route's nested params once per params object (useNavigationBuilder, ConsumedParamsContext).
 */
function applyNested(
  state: NavigatorState,
  action: NavigationAction,
  configs: ConfigLookup,
): NavigatorState {
  if (action.type !== 'NAVIGATE' && action.type !== 'JUMP_TO') {
    return state;
  }
  const payload = action.payload as
    {name?: string; params?: unknown} | undefined;
  const route = state.routes[state.index];
  if (
    !route ||
    route.name !== payload?.name ||
    !isNavigatorState(route.state)
  ) {
    return state;
  }
  // The route's stored nested params were applied when they arrived; only the ones this action brings go down.
  const brought = payload.params as NestedNavigateParams | undefined;
  if (
    !brought ||
    (typeof brought.screen !== 'string' && brought.state === undefined)
  ) {
    return state;
  }
  const nested = nestedParams(route);
  if (!nested || nested.screen === undefined) {
    return state;
  }
  const child = route.state;
  const config = configs(child.key);
  const router = routerFor(child.type);
  if (!config || !router) {
    return state;
  }
  // A navigate that goes back to an existing route (`pop: true`, as links do) goes back inside the nested stacks too.
  const pop = (action.payload as {pop?: boolean} | undefined)?.pop === true;
  const childAction: NavigationAction = {
    type: 'NAVIGATE',
    payload: {
      name: nested.screen,
      ...(nested.params !== undefined ? {params: nested.params} : null),
      ...(nested.path !== undefined ? {path: nested.path} : null),
      ...(pop ? {pop: true} : null),
    },
  };
  const handled = router.getStateForAction(child, childAction, config);
  if (!handled) {
    return state;
  }
  const deeper = applyNested(handled, childAction, configs);
  const routes = state.routes.slice();
  routes[state.index] = {...route, state: deeper};
  return {...state, routes};
}

function attempt(
  path: NavigatorState[],
  action: NavigationAction,
  configs: ConfigLookup,
): Attempt | null {
  const node = path[path.length - 1]!;
  const config = configs(node.key);
  const router = routerFor(node.type);
  if (!config || !router) {
    return null;
  }
  const handled = router.getStateForAction(node, action, config);
  if (!handled) {
    return null;
  }
  return {path, state: applyNested(handled, action, configs)};
}

/** Nested navigators of `node` (focused route first, then the others in order), depth-first, skipping `visited`. */
function* descendants(
  path: NavigatorState[],
  visited: ReadonlySet<string>,
): Generator<NavigatorState[]> {
  const node = path[path.length - 1]!;
  const order = node.routes
    .map((_, i) => i)
    .sort((a, b) => (a === node.index ? -1 : b === node.index ? 1 : a - b));
  for (const i of order) {
    const child = node.routes[i]!.state;
    if (!isNavigatorState(child)) {
      continue;
    }
    const childPath = [...path, child];
    if (!visited.has(child.key)) {
      yield childPath;
    }
    yield* descendants(childPath, visited);
  }
}

/** Focuses the route holding `path[i+1]` in every ancestor, from the handling navigator up. */
function focusAncestors(
  path: readonly NavigatorState[],
  next: NavigatorState,
  configs: ConfigLookup,
): NavigatorState {
  let tree = replaceAtPath(path, next);
  for (let i = path.length - 2; i >= 0; i -= 1) {
    const current = findPath(tree, path[i]!.key);
    const childKey = path[i + 1]!.key;
    if (!current) {
      break;
    }
    const node = current[current.length - 1]!;
    const route = node.routes.find(
      r => isNavigatorState(r.state) && r.state.key === childKey,
    );
    if (!route) {
      break;
    }
    const router = routerFor(node.type);
    const config = configs(node.key);
    if (!router || !config) {
      break;
    }
    const focused = router.getStateForRouteFocus(node, route.key, config);
    if (focused !== node) {
      tree = replaceAtPath(current, focused);
    }
  }
  return tree;
}

export type DispatchOptions = {
  /** Only the start navigator and its parents (canGoBack, back handling): never search nested navigators. */
  noChildren?: boolean;
};

/**
 * Dispatches `action` in the tree, starting at navigator `startKey` (or `action.target`). Returns the new tree, or null
 * when no navigator handled it. A targeted action is handled only by its target (unknown there = unchanged tree) and
 * does not focus the target's ancestors (custom routers: target a navigator only with actions that keep focus, such
 * as popToTop / reset / setParams).
 */
export function dispatchInTree(
  tree: NavigatorState,
  action: NavigationAction,
  startKey: string,
  configs: ConfigLookup,
  options: DispatchOptions = {},
): NavigatorState | null {
  if (action.target !== undefined) {
    const path = findPath(tree, action.target);
    if (!path) {
      return null;
    }
    const result = attempt(path, action, configs);
    return result ? replaceAtPath(path, result.state) : tree;
  }
  const startPath = findPath(tree, startKey);
  if (!startPath) {
    return null;
  }
  const visited = new Set<string>();
  for (let depth = startPath.length; depth >= 1; depth -= 1) {
    const path = startPath.slice(0, depth);
    visited.add(path[path.length - 1]!.key);
    // A source route only means something to the navigator that holds it.
    const own = depth === startPath.length ? action : stripSource(action);
    const result = attempt(path, own, configs);
    if (result) {
      return settle(result, own, configs);
    }
  }
  if (options.noChildren) {
    return null;
  }
  const plain = stripSource(action);
  for (let depth = 1; depth <= startPath.length; depth += 1) {
    for (const path of descendants(startPath.slice(0, depth), visited)) {
      visited.add(path[path.length - 1]!.key);
      const result = attempt(path, plain, configs);
      if (result) {
        return settle(result, plain, configs);
      }
    }
  }
  return null;
}

/** Params actions keep their source everywhere (only the navigator holding it applies them); others drop it upward. */
/** The tree after a navigator handled `action`: its new node in place, and (for navigates) its ancestors focused on it. */
function settle(
  result: Attempt,
  action: NavigationAction,
  configs: ConfigLookup,
): NavigatorState {
  const router = routerFor(result.path[result.path.length - 1]!.type);
  return router?.shouldActionChangeFocus(action)
    ? focusAncestors(result.path, result.state, configs)
    : replaceAtPath(result.path, result.state);
}

function stripSource(action: NavigationAction): NavigationAction {
  if (
    action.source === undefined ||
    action.type === 'SET_PARAMS' ||
    action.type === 'REPLACE_PARAMS'
  ) {
    return action;
  }
  const rest: {-readonly [K in keyof NavigationAction]: NavigationAction[K]} = {
    ...action,
  };
  delete rest.source;
  return rest;
}

/**
 * Pop-ability published ahead of any gesture: `canPop` = more than one route and no active
 * `usePreventRemove` on the top route or inside it (the host's back button, VoiceOver escape and JS back);
 * `swipeEnabled` = `canPop` and the top screen's `gestureEnabled` is not false (the pop recognizers and Android's native
 * `backEnabled`). Published to each stack host as props on every state change.
 */
export function popability(
  state: NavigatorState,
  isPrevented: (routeKey: string) => boolean,
  gestureEnabled: (route: Route) => boolean,
): {canPop: boolean; swipeEnabled: boolean} {
  if (state.type !== 'stack' || state.routes.length <= 1) {
    return {canPop: false, swipeEnabled: false};
  }
  const top = state.routes[state.routes.length - 1]!;
  const inside = collectRoutes(
    isNavigatorState(top.state) ? top.state : undefined,
  );
  const can = !isPrevented(top.key) && ![...inside.keys()].some(isPrevented);
  return {canPop: can, swipeEnabled: can && gestureEnabled(top)};
}

/** Whether a back action would be handled starting at the focused navigator (Android back, `canGoBack`). */
export function canHandleBack(
  tree: NavigatorState,
  configs: ConfigLookup,
  startKey = focusedNavigator(tree).key,
): boolean {
  return (
    dispatchInTree(tree, {type: 'GO_BACK'}, startKey, configs, {
      noChildren: true,
    }) !== null
  );
}
