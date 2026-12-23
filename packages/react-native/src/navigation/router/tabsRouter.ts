// Copyright (c) Meta Platforms, Inc. and affiliates.
/**
 * `tabsRouter`: a pure reducer over a tabs navigator's node. Every tab is always a route (in screen order);
 * `history` records visits for back per `backBehavior` (default `firstRoute`).
 * - `jumpTo(name)` / `navigate(name)`: focuses that tab; params replace the tab's (merge with `merge: true`). A `getId`
 *   change gives the tab a new key (it remounts).
 * - `goBack`: the previous history entry; not handled when there is none (bubbles to the parent).
 * - `setParams`, `reset`.
 */
import {createKey} from './keys';
import {
  commonAction,
  idOf,
  isRehydrated,
  newRoute,
  payloadOf,
  rehydrateRoute,
  reuseParams,
} from './shared';
import type {
  BackBehavior,
  HistoryEntry,
  NavigatorState,
  Route,
  RouteParams,
  Router,
  RouterConfig,
} from './types';

const DEFAULT_BACK: BackBehavior = 'firstRoute';

function behavior(config: RouterConfig): BackBehavior {
  return config.backBehavior ?? DEFAULT_BACK;
}

function initialIndex(config: RouterConfig): number {
  const index =
    config.initialRouteName !== undefined
      ? config.routeNames.indexOf(config.initialRouteName)
      : -1;
  return index === -1 ? 0 : index;
}

/** The history implied by focusing `index` for the back behaviours that do not record visits. */
function impliedHistory(
  routes: readonly Route[],
  index: number,
  config: RouterConfig,
): HistoryEntry[] {
  const entry = (i: number): HistoryEntry => ({
    type: 'route',
    key: routes[i]!.key,
  });
  const history = [entry(index)];
  switch (behavior(config)) {
    case 'order':
      for (let i = index; i > 0; i -= 1) {
        history.unshift(entry(i - 1));
      }
      break;
    case 'firstRoute':
      if (index !== 0) {
        history.unshift(entry(0));
      }
      break;
    case 'initialRoute': {
      const initial = initialIndex(config);
      if (index !== initial) {
        history.unshift(entry(initial));
      }
      break;
    }
    default:
      break;
  }
  return history;
}

function changeIndex(
  state: NavigatorState,
  index: number,
  config: RouterConfig,
): NavigatorState {
  const key = state.routes[index]!.key;
  let history: HistoryEntry[];
  switch (behavior(config)) {
    case 'history':
      history = [
        ...(state.history ?? []).filter(entry => entry.key !== key),
        {type: 'route', key},
      ];
      break;
    case 'fullHistory': {
      const previous = state.history ?? [];
      history =
        previous[previous.length - 1]?.key === key
          ? previous.slice()
          : [...previous, {type: 'route', key}];
      break;
    }
    case 'none':
      history = [{type: 'route', key}];
      break;
    default:
      history = impliedHistory(state.routes, index, config);
  }
  return {...state, index, history};
}

function make(
  key: string,
  routes: readonly Route[],
  index: number,
  history: readonly HistoryEntry[],
  config: RouterConfig,
): NavigatorState {
  return {
    key,
    type: 'tabs',
    index,
    routeNames: config.routeNames.slice(),
    routes,
    history,
    stale: false,
  };
}

/** Keeps history entries whose routes still exist; never empty. */
function cleanHistory(
  history: readonly HistoryEntry[] | undefined,
  routes: readonly Route[],
  index: number,
  config: RouterConfig,
): HistoryEntry[] {
  const keys = new Set(routes.map(route => route.key));
  const kept = (history ?? []).filter(entry => keys.has(entry.key));
  const focused = routes[index]!.key;
  if (kept.length === 0 || kept[kept.length - 1]!.key !== focused) {
    return impliedHistory(routes, index, config);
  }
  return kept;
}

export const tabsRouter: Router = {
  type: 'tabs',

  getInitialState(config, nested) {
    if (config.routeNames.length === 0) {
      throw new Error('A tabs navigator needs at least one screen.');
    }
    const screen = nested?.state === undefined ? nested?.screen : undefined;
    const routes = config.routeNames.map(name =>
      newRoute(
        name,
        name === screen ? nested?.params : undefined,
        config,
        name === screen ? nested?.path : undefined,
      ),
    );
    const target =
      screen !== undefined ? config.routeNames.indexOf(screen) : -1;
    const index = target !== -1 ? target : initialIndex(config);
    const history =
      target !== -1 && nested?.initial === false
        ? impliedHistory(routes, index, {
            ...config,
            backBehavior: 'initialRoute',
          })
        : impliedHistory(routes, index, config);
    return make(createKey('tabs'), routes, index, history, config);
  },

  getRehydratedState(partial, config) {
    if (isRehydrated(partial, config, 'tabs')) {
      return partial;
    }
    const given = partial.routes.filter(route =>
      config.routeNames.includes(route.name),
    );
    const routes = config.routeNames.map(name => {
      const existing = given.find(route => route.name === name);
      return existing
        ? rehydrateRoute(existing, config)
        : newRoute(name, undefined, config);
    });
    const focusedName =
      partial.routes[Math.min(partial.index ?? 0, partial.routes.length - 1)]
        ?.name;
    const found =
      focusedName !== undefined ? config.routeNames.indexOf(focusedName) : -1;
    const index = found !== -1 ? found : initialIndex(config);
    return make(
      partial.key ?? createKey('tabs'),
      routes,
      index,
      cleanHistory(partial.history, routes, index, config),
      config,
    );
  },

  getStateForRouteNamesChange(state, config) {
    const routes = config.routeNames.map(
      name =>
        state.routes.find(route => route.name === name) ??
        newRoute(name, undefined, config),
    );
    const focusedName = state.routes[state.index]?.name;
    const found =
      focusedName !== undefined ? config.routeNames.indexOf(focusedName) : -1;
    const index = found !== -1 ? found : initialIndex(config);
    return make(
      state.key,
      routes,
      index,
      cleanHistory(state.history, routes, index, config),
      config,
    );
  },

  getStateForRouteFocus(state, key, config) {
    const index = state.routes.findIndex(route => route.key === key);
    if (index === -1 || index === state.index) {
      return state;
    }
    // Focusing a tab from below (a nested navigate) records the visit as the back behaviour says.
    return changeIndex(state, index, config);
  },

  shouldActionChangeFocus(action) {
    return action.type === 'NAVIGATE';
  },

  getStateForAction(state, action, config) {
    const common = commonAction(state, action, config, (partial, c) =>
      tabsRouter.getRehydratedState(partial, c),
    );
    if (common !== undefined) {
      return common;
    }
    const payload = payloadOf(action);
    switch (action.type) {
      case 'JUMP_TO':
      case 'NAVIGATE': {
        const key = payload.key as string | undefined;
        const name = payload.name as string | undefined;
        let index =
          key !== undefined
            ? state.routes.findIndex(route => route.key === key)
            : -1;
        if (index === -1) {
          if (name === undefined || !config.routeNames.includes(name)) {
            return null;
          }
          index = state.routes.findIndex(route => route.name === name);
        }
        if (index === -1) {
          return null;
        }
        const params = payload.params as RouteParams;
        let route = state.routes[index]!;
        if (params !== undefined) {
          const nextParams =
            reuseParams(config, route, params, payload.merge === true) ?? {};
          const id = idOf(config, route.name, nextParams);
          const changedId =
            config.getId[route.name] !== undefined &&
            id !== idOf(config, route.name, route.params);
          route = changedId
            ? {key: createKey(route.name), name: route.name, params: nextParams}
            : {...route, params: nextParams};
        }
        let next: NavigatorState = state;
        if (route !== state.routes[index]) {
          const routes = state.routes.slice();
          const oldKey = state.routes[index]!.key;
          routes[index] = route;
          const history = (state.history ?? []).map(entry =>
            entry.key === oldKey
              ? {type: 'route' as const, key: route.key}
              : entry,
          );
          next = {...state, routes, history};
        }
        return index === state.index ? next : changeIndex(next, index, config);
      }
      case 'GO_BACK': {
        const history = state.history ?? [];
        if (history.length <= 1) {
          return null;
        }
        const rest = history.slice(0, -1);
        const previous = rest[rest.length - 1]!.key;
        const index = state.routes.findIndex(route => route.key === previous);
        if (index === -1) {
          return null;
        }
        return {...state, index, history: rest};
      }
      default:
        return null;
    }
  },
};
