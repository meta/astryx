// Copyright (c) Meta Platforms, Inc. and affiliates.
/** Helpers shared by the stack and tabs routers. Pure. */
import {createKey} from './keys';
import type {
  AnyNavigatorState,
  NavigationAction,
  NavigatorState,
  PartialRoute,
  Route,
  RouteParams,
  RouterConfig,
} from './types';

export function routeKey(name: string): string {
  return createKey(name);
}

export function newRoute(
  name: string,
  params: RouteParams,
  config: RouterConfig,
  path?: string,
): Route {
  const initial = config.initialParams[name];
  const merged =
    initial !== undefined || params !== undefined
      ? {...initial, ...params}
      : undefined;
  return {
    key: routeKey(name),
    name,
    ...(merged !== undefined ? {params: merged} : null),
    ...(path !== undefined ? {path} : null),
  };
}

/** A route from outside the router: keeps its key, or gets one; initial params under its own. */
export function rehydrateRoute(
  route: PartialRoute,
  config: RouterConfig,
): Route {
  const initial = config.initialParams[route.name];
  const params =
    initial !== undefined || route.params !== undefined
      ? {...initial, ...route.params}
      : undefined;
  return {
    key: route.key ?? routeKey(route.name),
    name: route.name,
    ...(params !== undefined ? {params} : null),
    ...(route.state !== undefined ? {state: route.state} : null),
    ...(route.path !== undefined ? {path: route.path} : null),
  };
}

export function sameNames(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((name, i) => name === b[i]);
}

export function isRehydrated(
  state: AnyNavigatorState | undefined,
  config: RouterConfig,
  type: string,
): state is NavigatorState {
  return (
    state != null &&
    state.stale === false &&
    state.type === type &&
    state.key !== undefined &&
    state.routeNames !== undefined &&
    sameNames(state.routeNames, config.routeNames)
  );
}

export function payloadOf(action: NavigationAction): Record<string, unknown> {
  return (action.payload ?? {}) as Record<string, unknown>;
}

/** The index of the action's source route, or the focused route. -1 when the source is not in this navigator. */
export function sourceIndex(
  state: NavigatorState,
  action: NavigationAction,
): number {
  if (action.source === undefined) {
    return state.index;
  }
  return state.routes.findIndex(route => route.key === action.source);
}

export function idOf(
  config: RouterConfig,
  name: string,
  params: RouteParams,
): string | undefined {
  return config.getId[name]?.({params});
}

/** Handles SET_PARAMS / REPLACE_PARAMS / RESET for any router. `undefined` = not one of these actions. */
export function commonAction(
  state: NavigatorState,
  action: NavigationAction,
  config: RouterConfig,
  rehydrate: (
    partial: AnyNavigatorState,
    config: RouterConfig,
  ) => NavigatorState,
): NavigatorState | null | undefined {
  switch (action.type) {
    case 'SET_PARAMS':
    case 'REPLACE_PARAMS': {
      const index = sourceIndex(state, action);
      if (index === -1) {
        return null;
      }
      const route = state.routes[index]!;
      const next = (payloadOf(action).params ?? {}) as object;
      const params =
        action.type === 'SET_PARAMS' ? {...route.params, ...next} : next;
      const routes = state.routes.slice();
      routes[index] = {...route, params};
      return {...state, routes};
    }
    case 'RESET': {
      const input = action.payload as AnyNavigatorState | undefined;
      if (
        !input ||
        input.routes.length === 0 ||
        input.routes.some(route => !config.routeNames.includes(route.name))
      ) {
        return null;
      }
      // A reset keeps the navigator's identity (its key), whatever the input says.
      const next = rehydrate(
        {...input, stale: undefined, key: state.key},
        config,
      );
      return {...next, key: state.key};
    }
    default:
      return undefined;
  }
}

/**
 * A reused route's params, as React Navigation 8 computes them: `merge` lays the new params over the route's (and its
 * initial params); otherwise the route takes its initial params plus the new ones (no params and no initial params:
 * none).
 */
export function reuseParams(
  config: RouterConfig,
  route: Route,
  params: RouteParams,
  merge: boolean,
): RouteParams {
  const initial = config.initialParams[route.name];
  if (merge) {
    return params !== undefined || initial !== undefined
      ? {...initial, ...route.params, ...params}
      : route.params;
  }
  return initial !== undefined ? {...initial, ...params} : params;
}
