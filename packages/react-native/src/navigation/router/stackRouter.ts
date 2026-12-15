// Copyright (c) Meta Platforms, Inc. and affiliates.
/**
 * `stackRouter`: a pure reducer over a stack navigator's node. Semantics follow the stack conventions apps
 * already use, so code migrates by import swap:
 * - `navigate(name)` (React Navigation 7/8 semantics): the focused route when it has that name (and no `getId`)
 *   gets the new params; a route with the same `getId` id is popped back to; `navigate({key})` reuses
 *   that route (moved to the top, or popped back to with `pop: true`); otherwise a new route is pushed.
 * - `push`: always a new route, unless `getId` finds the same route, which is popped back to.
 * - `pop(n)`: removes n routes ending at the source route (default the top); not handled at the root (bubbles).
 * - `popTo(name)`: pops back to the last route of that name; when there is none, replaces the source route with it.
 * - `popToTop`, `replace`, `goBack` (= pop of the source route), `setParams`, `reset`, and the hosts' native pops.
 */
import {NATIVE_POP} from './actions';
import {createKey} from './keys';
import {
  commonAction,
  idOf,
  isRehydrated,
  newRoute,
  payloadOf,
  rehydrateRoute,
  reuseParams,
  sourceIndex,
} from './shared';
import type {
  NavigatorState,
  Route,
  RouteParams,
  Router,
  RouterConfig,
} from './types';

function initialName(config: RouterConfig): string {
  const name =
    config.initialRouteName !== undefined &&
    config.routeNames.includes(config.initialRouteName)
      ? config.initialRouteName
      : config.routeNames[0];
  if (name === undefined) {
    throw new Error('A stack navigator needs at least one screen.');
  }
  return name;
}

function make(
  key: string,
  routes: readonly Route[],
  config: RouterConfig,
  index = routes.length - 1,
): NavigatorState {
  return {
    key,
    type: 'stack',
    index,
    routeNames: config.routeNames.slice(),
    routes,
    stale: false,
  };
}

function withParams(route: Route, params: RouteParams): Route {
  if (params === route.params) {
    return route;
  }
  if (params === undefined) {
    const copy: {-readonly [K in keyof Route]: Route[K]} = {...route};
    delete copy.params;
    return copy;
  }
  return {...route, params};
}

/** The last route of `name` that `getId` identifies as the same as `params` (or, without getId, the last by name). */
function findSame(
  state: NavigatorState,
  config: RouterConfig,
  name: string,
  params: RouteParams,
): number {
  const id = idOf(config, name, params);
  if (id !== undefined) {
    return findLastIndex(
      state.routes,
      route => route.name === name && idOf(config, name, route.params) === id,
    );
  }
  return findLastIndex(state.routes, route => route.name === name);
}

/** Keeps routes 0..index inclusive, the given route last. */
function popToIndex(
  state: NavigatorState,
  index: number,
  replacement?: Route,
): NavigatorState {
  const routes = state.routes.slice(0, index + 1);
  if (replacement) {
    routes[index] = replacement;
  }
  return {...state, index: routes.length - 1, routes};
}

/** @experimental In `./unstable/navigation` until the web's `NavigationStack` leaves Lab; may change in any release. */
export const stackRouter: Router = {
  type: 'stack',

  getInitialState(config, nested) {
    const key = createKey('stack');
    const screen = nested?.screen;
    if (
      nested?.state === undefined &&
      screen !== undefined &&
      config.routeNames.includes(screen)
    ) {
      const target = newRoute(screen, nested?.params, config, nested?.path);
      const base = initialName(config);
      // `initial: false` keeps the navigator's own initial route under the screen.
      if (nested?.initial === false && base !== screen) {
        return make(key, [newRoute(base, undefined, config), target], config);
      }
      return make(key, [target], config);
    }
    return make(
      key,
      [newRoute(initialName(config), undefined, config)],
      config,
    );
  },

  getRehydratedState(partial, config) {
    if (isRehydrated(partial, config, 'stack')) {
      return partial;
    }
    // The index refers to the given list: routes above it are dropped first, then unknown screens (the focused route
    // is the top of a stack).
    const focused = Math.min(
      Math.max(partial.index ?? partial.routes.length - 1, 0),
      partial.routes.length - 1,
    );
    const routes = partial.routes
      .slice(0, focused + 1)
      .filter(route => config.routeNames.includes(route.name))
      .map(route => rehydrateRoute(route, config));
    if (routes.length === 0) {
      return stackRouter.getInitialState(config);
    }
    return make(partial.key ?? createKey('stack'), routes, config);
  },

  getStateForRouteNamesChange(state, config) {
    const routes = state.routes.filter(route =>
      config.routeNames.includes(route.name),
    );
    if (routes.length === 0) {
      return {...stackRouter.getInitialState(config), key: state.key};
    }
    return make(state.key, routes, config);
  },

  getStateForRouteFocus(state, key) {
    const index = state.routes.findIndex(route => route.key === key);
    if (index === -1 || index === state.index) {
      return state;
    }
    return popToIndex(state, index);
  },

  shouldActionChangeFocus(action) {
    return action.type === 'NAVIGATE';
  },

  getStateForAction(state, action, config) {
    const common = commonAction(state, action, config, (partial, c) =>
      stackRouter.getRehydratedState(partial, c),
    );
    if (common !== undefined) {
      return common;
    }
    const payload = payloadOf(action);
    switch (action.type) {
      case 'NAVIGATE': {
        const name = payload.name as string | undefined;
        const key = payload.key as string | undefined;
        const params = payload.params as RouteParams;
        const merge = payload.merge === true;
        let index = -1;
        if (key !== undefined) {
          index = state.routes.findIndex(route => route.key === key);
        }
        if (index === -1 && name === undefined) {
          return null;
        }
        if (name !== undefined && !config.routeNames.includes(name)) {
          return null;
        }
        if (index === -1 && name !== undefined) {
          const id = idOf(config, name, params);
          if (id !== undefined) {
            index = findLastIndex(
              state.routes,
              route =>
                route.name === name && idOf(config, name, route.params) === id,
            );
          } else if (
            key === undefined &&
            state.routes[state.index]?.name === name
          ) {
            index = state.index;
          } else if (payload.pop === true) {
            index = findLastIndex(state.routes, route => route.name === name);
          }
        }
        if (index === -1) {
          const route =
            key !== undefined
              ? {
                  ...newRoute(
                    name!,
                    params,
                    config,
                    payload.path as string | undefined,
                  ),
                  key,
                }
              : newRoute(
                  name!,
                  params,
                  config,
                  payload.path as string | undefined,
                );
          return make(state.key, [...state.routes, route], config);
        }
        const route = withParams(
          state.routes[index]!,
          reuseParams(config, state.routes[index]!, params, merge),
        );
        const byId =
          key === undefined &&
          name !== undefined &&
          idOf(config, name, params) !== undefined;
        if (payload.pop === true || byId || index === state.index) {
          return popToIndex(state, index, route);
        }
        return make(
          state.key,
          [...state.routes.filter((_, i) => i !== index), route],
          config,
        );
      }
      case 'PUSH': {
        const name = payload.name as string;
        if (!config.routeNames.includes(name)) {
          return null;
        }
        const params = payload.params as RouteParams;
        const id = idOf(config, name, params);
        if (id !== undefined) {
          const index = findLastIndex(
            state.routes,
            route =>
              route.name === name && idOf(config, name, route.params) === id,
          );
          if (index !== -1) {
            return popToIndex(
              state,
              index,
              withParams(
                state.routes[index]!,
                reuseParams(config, state.routes[index]!, params, false),
              ),
            );
          }
        }
        return make(
          state.key,
          [...state.routes, newRoute(name, params, config)],
          config,
        );
      }
      case 'POP': {
        const index = sourceIndex(state, action);
        if (index <= 0) {
          return null;
        }
        const count = Math.max(1, Math.floor(Number(payload.count ?? 1)) || 1);
        const keep = Math.max(index - count + 1, 1);
        const routes = [
          ...state.routes.slice(0, keep),
          ...state.routes.slice(index + 1),
        ];
        return make(state.key, routes, config);
      }
      case 'GO_BACK': {
        const index = sourceIndex(state, action);
        if (index <= 0) {
          return null;
        }
        return make(
          state.key,
          state.routes.filter((_, i) => i !== index),
          config,
        );
      }
      case 'POP_TO_TOP': {
        if (state.routes.length <= 1) {
          return null;
        }
        return popToIndex(state, 0);
      }
      case 'POP_TO': {
        const name = payload.name as string;
        if (!config.routeNames.includes(name)) {
          return null;
        }
        const params = payload.params as RouteParams;
        const key = payload.key as string | undefined;
        // By key, else by getId (same id), else the last route of that name.
        let index =
          key !== undefined
            ? state.routes.findIndex(route => route.key === key)
            : -1;
        if (index === -1) {
          index = findSame(state, config, name, params);
        }
        if (index !== -1) {
          return popToIndex(
            state,
            index,
            withParams(
              state.routes[index]!,
              reuseParams(
                config,
                state.routes[index]!,
                params,
                payload.merge === true,
              ),
            ),
          );
        }
        // Not in the stack: the source route is replaced by it (as if it had been under it).
        const at = sourceIndex(state, action);
        if (at === -1) {
          return null;
        }
        return popToIndex(state, at, newRoute(name, params, config));
      }
      case 'REPLACE': {
        const name = payload.name as string;
        if (!config.routeNames.includes(name)) {
          return null;
        }
        const at = sourceIndex(state, action);
        if (at === -1) {
          return null;
        }
        const routes = state.routes.slice();
        routes[at] = newRoute(name, payload.params as RouteParams, config);
        return make(state.key, routes, config, state.index);
      }
      case NATIVE_POP: {
        const keys = new Set((payload.keys as string[] | undefined) ?? []);
        const routes = state.routes.filter(route => !keys.has(route.key));
        // Already gone (JS removed them first) or would empty the stack: nothing to do.
        if (routes.length === state.routes.length || routes.length === 0) {
          return state;
        }
        return make(state.key, routes, config);
      }
      default:
        return null;
    }
  },
};

export function findLastIndex<T>(
  items: readonly T[],
  test: (item: T) => boolean,
): number {
  for (let i = items.length - 1; i >= 0; i -= 1) {
    if (test(items[i]!)) {
      return i;
    }
  }
  return -1;
}
