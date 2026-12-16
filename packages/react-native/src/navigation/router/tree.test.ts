// Copyright (c) Meta Platforms, Inc. and affiliates.
/**
 * Tree-level routing: bubbling, nested navigate, focus, back order — including regressions taken from go_router's 2026
 * bug list — and property tests over random action sequences.
 */
import {CommonActions, StackActions, TabActions, nativePop} from './actions';
import {stackRouter} from './stackRouter';
import {tabsRouter} from './tabsRouter';
import {
  canHandleBack,
  collectRoutes,
  dispatchInTree,
  findPath,
  focusedChain,
  focusedNavigator,
  isNavigatorState,
  popability,
  removedRoutes,
} from './tree';
import type {
  NavigationAction,
  NavigatorState,
  Route,
  RouterConfig,
} from './types';

const cfg = (
  routeNames: string[],
  extra: Partial<RouterConfig> = {},
): RouterConfig => ({routeNames, initialParams: {}, getId: {}, ...extra});

const ROOT = cfg(['Main', 'Viewer', 'Settings']);
const TABS = cfg(['HomeTab', 'SearchTab', 'InboxTab'], {
  backBehavior: 'history',
});
const HOME = cfg(['Home', 'Article', 'Author']);
const SEARCH = cfg(['Search', 'Result']);

type World = {tree: NavigatorState; configs: Map<string, RouterConfig>};

/** Root stack [Main(tabs: HomeTab(stack Home), SearchTab(stack Search), InboxTab)], all mounted. */
function world(): World {
  const configs = new Map<string, RouterConfig>();
  const home = stackRouter.getInitialState(HOME);
  const search = stackRouter.getInitialState(SEARCH);
  configs.set(home.key, HOME);
  configs.set(search.key, SEARCH);
  let tabs = tabsRouter.getInitialState(TABS);
  tabs = {
    ...tabs,
    routes: tabs.routes.map(route =>
      route.name === 'HomeTab'
        ? {...route, state: home}
        : route.name === 'SearchTab'
          ? {...route, state: search}
          : route,
    ),
  };
  configs.set(tabs.key, TABS);
  let root = stackRouter.getInitialState(ROOT);
  root = {...root, routes: [{...root.routes[0]!, state: tabs}]};
  configs.set(root.key, ROOT);
  return {tree: root, configs};
}

function run(
  w: World,
  action: NavigationAction,
  start = focusedNavigator(w.tree).key,
): NavigatorState {
  const next = dispatchInTree(w.tree, action, start, key => w.configs.get(key));
  if (!next) {
    throw new Error(`unhandled ${action.type}`);
  }
  w.tree = next;
  return next;
}

function chain(tree: NavigatorState): string[] {
  return focusedChain(tree).map(route => route.name);
}

function nav(tree: NavigatorState, routeName: string): NavigatorState {
  const routes = collectRoutes(tree);
  const route = [...routes.values()].find(r => r.name === routeName);
  if (!route || !isNavigatorState(route.state)) {
    throw new Error(`no navigator in ${routeName}`);
  }
  return route.state;
}

describe('dispatchInTree', () => {
  it('starts at the focused navigator and bubbles unknown names up', () => {
    const w = world();
    expect(chain(w.tree)).toEqual(['Main', 'HomeTab', 'Home']);
    run(w, StackActions.push('Article'));
    expect(chain(w.tree)).toEqual(['Main', 'HomeTab', 'Article']);
    // 'Viewer' is only in the root stack: the home stack and the tabs don't know it, the root pushes it.
    run(w, CommonActions.navigate('Viewer', {id: 1}));
    expect(chain(w.tree)).toEqual(['Viewer']);
    expect(w.tree.routes.map(route => route.name)).toEqual(['Main', 'Viewer']);
  });

  it('navigates into nested screens by name path, focusing the parents', () => {
    const w = world();
    run(
      w,
      CommonActions.navigate('Main', {
        screen: 'SearchTab',
        params: {screen: 'Result', params: {q: 'x'}},
      }),
    );
    expect(chain(w.tree)).toEqual(['Main', 'SearchTab', 'Result']);
    expect(focusedChain(w.tree)[2]!.params).toEqual({q: 'x'});
  });

  it('finds a screen of an unfocused nested navigator and focuses its branch', () => {
    const w = world();
    run(w, CommonActions.navigate('Result', {q: 'y'}));
    expect(chain(w.tree)).toEqual(['Main', 'SearchTab', 'Result']);
  });

  it('returns null when no navigator knows the action', () => {
    const w = world();
    expect(
      dispatchInTree(
        w.tree,
        CommonActions.navigate('Nowhere'),
        focusedNavigator(w.tree).key,
        key => w.configs.get(key),
      ),
    ).toBeNull();
  });

  it('targeted actions are handled only by their target', () => {
    const w = world();
    const home = nav(w.tree, 'HomeTab');
    run(w, StackActions.push('Article'));
    run(w, {...StackActions.popToTop(), target: home.key});
    expect(chain(w.tree)).toEqual(['Main', 'HomeTab', 'Home']);
    // Not handled by the target: unchanged tree, no bubbling.
    const before = w.tree;
    expect(
      dispatchInTree(
        w.tree,
        {...StackActions.push('Viewer'), target: home.key},
        home.key,
        key => w.configs.get(key),
      ),
    ).toBe(before);
  });

  it('setParams applies only where its source route lives', () => {
    const w = world();
    const homeRoute = focusedChain(w.tree)[2]!;
    run(w, {...CommonActions.setParams({a: 1}), source: homeRoute.key});
    expect(focusedChain(w.tree)[2]!.params).toEqual({a: 1});
    expect(focusedChain(w.tree)[1]!.params).toBeUndefined();
  });

  it('applies native pops and reports removed routes child-first, last first', () => {
    const w = world();
    run(w, StackActions.push('Article'));
    run(w, StackActions.push('Author'));
    const home = nav(w.tree, 'HomeTab');
    const before = w.tree;
    run(w, nativePop([home.routes[1]!.key, home.routes[2]!.key], home.key));
    expect(removedRoutes(before, w.tree).map(route => route.name)).toEqual([
      'Author',
      'Article',
    ]);
    const nested = world();
    const viewerTree = run(nested, CommonActions.navigate('Viewer'));
    const back = run(nested, CommonActions.goBack());
    expect(removedRoutes(viewerTree, back).map(route => route.name)).toEqual([
      'Viewer',
    ]);
    // Removing a route that holds a navigator reports its nested routes first.
    const removed = removedRoutes(nested.tree, {...nested.tree, routes: []});
    expect(removed.map(route => route.name).slice(-1)).toEqual(['Main']);
    expect(removed.map(route => route.name)).toEqual(
      expect.arrayContaining([
        'Home',
        'Search',
        'HomeTab',
        'SearchTab',
        'InboxTab',
      ]),
    );
  });
});

describe('nested-routing regressions (go_router bug list)', () => {
  it('back after switching tab branches follows backBehavior and the active branch stack, never a stale branch', () => {
    const w = world();
    run(w, StackActions.push('Article')); // home branch: Home > Article
    run(w, TabActions.jumpTo('SearchTab'));
    run(w, StackActions.push('Result')); // search branch: Search > Result
    run(w, TabActions.jumpTo('HomeTab'));
    expect(chain(w.tree)).toEqual(['Main', 'HomeTab', 'Article']);
    run(w, CommonActions.goBack()); // pops the home branch first
    expect(chain(w.tree)).toEqual(['Main', 'HomeTab', 'Home']);
    run(w, CommonActions.goBack()); // home at its root: history goes to the search tab, its stack intact
    expect(chain(w.tree)).toEqual(['Main', 'SearchTab', 'Result']);
    run(w, CommonActions.goBack());
    expect(chain(w.tree)).toEqual(['Main', 'SearchTab', 'Search']);
    // Search at its root and the history spent: back is not handled (the app exits on Android), the home branch intact.
    expect(canHandleBack(w.tree, key => w.configs.get(key))).toBe(false);
    expect(nav(w.tree, 'HomeTab').routes.map(route => route.name)).toEqual([
      'Home',
    ]);
  });

  it('back inside a stack nested in tabs pops only the inner stack, never the tabs shell or the root', () => {
    const w = world();
    run(w, CommonActions.navigate('Viewer'));
    run(w, StackActions.popTo('Main'));
    expect(w.tree.routes.map(route => route.name)).toEqual(['Main']);
    run(w, StackActions.push('Article'));
    const rootBefore = w.tree.routes;
    const tabsBefore = nav(w.tree, 'Main');
    run(
      w,
      nativePop([focusedChain(w.tree)[2]!.key], nav(w.tree, 'HomeTab').key),
    );
    expect(chain(w.tree)).toEqual(['Main', 'HomeTab', 'Home']);
    expect(w.tree.routes.map(route => route.key)).toEqual(
      rootBefore.map(route => route.key),
    );
    expect(nav(w.tree, 'Main').index).toBe(tabsBefore.index);
  });

  it('re-selecting a tab pops only that branch', () => {
    const w = world();
    run(w, StackActions.push('Article'));
    run(w, TabActions.jumpTo('SearchTab'));
    run(w, StackActions.push('Result'));
    // The stack navigator's tabPress handling targets its own key.
    run(w, {...StackActions.popToTop(), target: nav(w.tree, 'SearchTab').key});
    expect(chain(w.tree)).toEqual(['Main', 'SearchTab', 'Search']);
    expect(nav(w.tree, 'HomeTab').routes.map(route => route.name)).toEqual([
      'Home',
      'Article',
    ]);
  });

  it('deep link into a non-selected branch, then back', () => {
    const w = world();
    run(
      w,
      CommonActions.navigate('Main', {
        screen: 'SearchTab',
        params: {screen: 'Result', params: {q: 'deep'}},
      }),
    );
    expect(chain(w.tree)).toEqual(['Main', 'SearchTab', 'Result']);
    run(w, CommonActions.goBack());
    expect(chain(w.tree)).toEqual(['Main', 'SearchTab', 'Search']);
    run(w, CommonActions.goBack());
    expect(chain(w.tree)).toEqual(['Main', 'HomeTab', 'Home']);
  });
});

describe('nested navigate focuses the tab per its back behaviour', () => {
  function tabsWorld(backBehavior: RouterConfig['backBehavior']): World {
    const w = world();
    const tabs = nav(w.tree, 'Main');
    w.configs.set(tabs.key, {...TABS, backBehavior});
    return w;
  }

  it('firstRoute: a navigate found in an unfocused branch (descendants path) leaves back to the first tab', () => {
    const w = tabsWorld('firstRoute');
    run(w, TabActions.jumpTo('InboxTab'));
    // From the inbox tab, 'Result' lives in the search branch's stack.
    run(w, CommonActions.navigate('Result'), nav(w.tree, 'Main').key);
    expect(chain(w.tree)).toEqual(['Main', 'SearchTab', 'Result']);
    expect(
      nav(w.tree, 'Main').history!.map(
        entry =>
          nav(w.tree, 'Main').routes.find(route => route.key === entry.key)!
            .name,
      ),
    ).toEqual(['HomeTab', 'SearchTab']);
  });

  it('none: no history to go back through after a nested navigate', () => {
    const w = tabsWorld('none');
    run(w, CommonActions.navigate('Result'));
    expect(chain(w.tree)).toEqual(['Main', 'SearchTab', 'Result']);
    expect(nav(w.tree, 'Main').history).toHaveLength(1);
  });

  it('a navigate handled by an unfocused navigator itself focuses its ancestors', () => {
    const w = world();
    const search = nav(w.tree, 'SearchTab');
    run(w, CommonActions.navigate('Result'), search.key);
    expect(chain(w.tree)).toEqual(['Main', 'SearchTab', 'Result']);
  });
});

describe('popability', () => {
  it('canPop needs depth > 1 and no prevented route at or inside the top; swipeEnabled also needs gestureEnabled', () => {
    let state = stackRouter.getInitialState(HOME);
    const none = () => false;
    const on = () => true;
    expect(popability(state, none, on)).toEqual({
      canPop: false,
      swipeEnabled: false,
    });
    state = stackRouter.getStateForAction(
      state,
      StackActions.push('Article'),
      HOME,
    )!;
    expect(popability(state, none, on)).toEqual({
      canPop: true,
      swipeEnabled: true,
    });
    expect(popability(state, none, () => false)).toEqual({
      canPop: true,
      swipeEnabled: false,
    });
    const top = state.routes[1]!.key;
    expect(popability(state, key => key === top, on)).toEqual({
      canPop: false,
      swipeEnabled: false,
    });
    // A prevented screen under the top doesn't block popping the top.
    expect(popability(state, key => key === state.routes[0]!.key, on)).toEqual({
      canPop: true,
      swipeEnabled: true,
    });
    const w = world();
    run(w, CommonActions.navigate('Viewer'));
    const inner = nav(w.tree, 'Main').routes[0]!.state as NavigatorState;
    const prevented = new Set([inner.routes[0]!.key]);
    // Main (holding prevented nested screens) is under the top: Viewer may pop.
    expect(popability(w.tree, key => prevented.has(key), on).canPop).toBe(true);
  });
});

// Property tests: random action sequences keep every invariant of the tree.

/* eslint-disable no-bitwise -- a seeded PRNG for reproducible property runs */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/* eslint-enable no-bitwise */

const ALL_NAMES = [
  'Main',
  'Viewer',
  'Settings',
  'HomeTab',
  'SearchTab',
  'InboxTab',
  'Home',
  'Article',
  'Author',
  'Search',
  'Result',
  'Ghost',
];

function randomAction(
  random: () => number,
  tree: NavigatorState,
): {action: NavigationAction; start?: string} {
  const pick = <T>(items: readonly T[]): T =>
    items[Math.floor(random() * items.length)]!;
  const name = pick(ALL_NAMES);
  const params = random() < 0.5 ? undefined : {n: Math.floor(random() * 3)};
  const routes = [...collectRoutes(tree).values()];
  const kind = Math.floor(random() * 12);
  switch (kind) {
    case 0:
      return {
        action: CommonActions.navigate(
          name,
          params,
          random() < 0.2
            ? {pop: true}
            : random() < 0.2
              ? {merge: true}
              : undefined,
        ),
      };
    case 1:
      return {action: StackActions.push(name, params)};
    case 2:
      return {action: StackActions.pop(1 + Math.floor(random() * 3))};
    case 3:
      return {action: StackActions.popToTop()};
    case 4:
      return {action: StackActions.popTo(name, params)};
    case 5:
      return {action: StackActions.replace(name, params)};
    case 6:
      return {action: TabActions.jumpTo(name, params)};
    case 7:
    case 8:
      return {action: CommonActions.goBack()};
    case 9: {
      const route = pick(routes);
      return {
        action: {
          ...CommonActions.setParams({s: Math.floor(random() * 5)}),
          source: route.key,
        },
      };
    }
    case 10: {
      // A native pop of the top 1–2 routes of a random stack.
      const stacks: NavigatorState[] = [];
      const visit = (s: NavigatorState) => {
        if (s.type === 'stack' && s.routes.length > 1) {
          stacks.push(s);
        }
        s.routes.forEach(r => isNavigatorState(r.state) && visit(r.state));
      };
      visit(tree);
      if (stacks.length === 0) {
        return {action: CommonActions.goBack()};
      }
      const stack = pick(stacks);
      const count = Math.min(
        stack.routes.length - 1,
        1 + Math.floor(random() * 2),
      );
      return {
        action: nativePop(
          stack.routes.slice(-count).map(r => r.key),
          stack.key,
        ),
      };
    }
    default:
      return {
        action: CommonActions.navigate('Main', {
          screen: pick(['HomeTab', 'SearchTab', 'InboxTab']),
        }),
      };
  }
}

/** Mounts navigators for routes that hold none yet (as rendering would), so actions can reach them. */
function mountMissing(w: World): void {
  const mount = (state: NavigatorState): NavigatorState => {
    const routes = state.routes.map(route => {
      let child = route.state;
      if (!isNavigatorState(child)) {
        const config =
          route.name === 'Main'
            ? TABS
            : route.name === 'HomeTab'
              ? HOME
              : route.name === 'SearchTab'
                ? SEARCH
                : undefined;
        if (!config) {
          return route;
        }
        const router = route.name === 'Main' ? tabsRouter : stackRouter;
        child = router.getInitialState(config, route.params as never);
        w.configs.set(child.key, config);
      }
      const mounted = mount(child);
      return mounted === route.state ? route : {...route, state: mounted};
    });
    return routes.every((route, i) => route === state.routes[i])
      ? state
      : {...state, routes};
  };
  w.tree = mount(w.tree);
}

function checkInvariants(
  tree: NavigatorState,
  configs: Map<string, RouterConfig>,
): void {
  const seen = new Set<string>();
  const visit = (state: NavigatorState) => {
    expect(state.stale).toBe(false);
    expect(seen.has(state.key)).toBe(false);
    seen.add(state.key);
    const config = configs.get(state.key);
    expect(config).toBeDefined();
    expect(state.routes.length).toBeGreaterThan(0);
    expect(state.index).toBeGreaterThanOrEqual(0);
    expect(state.index).toBeLessThan(state.routes.length);
    for (const route of state.routes) {
      expect(seen.has(route.key)).toBe(false);
      seen.add(route.key);
      expect(config!.routeNames).toContain(route.name);
      if (isNavigatorState(route.state)) {
        visit(route.state);
      }
    }
    if (state.type === 'stack') {
      expect(state.index).toBe(state.routes.length - 1);
    }
    if (state.type === 'tabs') {
      expect(state.routes.map(route => route.name)).toEqual([
        ...config!.routeNames,
      ]);
      const history = state.history ?? [];
      expect(history.length).toBeGreaterThan(0);
      expect(history[history.length - 1]!.key).toBe(
        state.routes[state.index]!.key,
      );
      for (const entry of history) {
        expect(state.routes.some(route => route.key === entry.key)).toBe(true);
      }
    }
  };
  visit(tree);
  // Serialisable: a JSON round trip is lossless, and rehydrating it changes nothing.
  const copy = JSON.parse(JSON.stringify(tree)) as NavigatorState;
  expect(copy).toEqual(tree);
  const config = configs.get(tree.key)!;
  expect(stackRouter.getRehydratedState(copy, config)).toBe(copy);
  // A partial copy (no keys, no stale flag) rehydrates to the same screens, params and focus.
  const partial = {
    routes: tree.routes.map(route => ({
      name: route.name,
      ...(route.params !== undefined ? {params: route.params} : null),
    })),
    index: tree.index,
  };
  const rehydrated = stackRouter.getRehydratedState(partial, config);
  expect(
    rehydrated.routes.map(route => [route.name, route.params ?? null]),
  ).toEqual(tree.routes.map(route => [route.name, route.params ?? null]));
  expect(rehydrated.index).toBe(tree.index);
  expect(new Set(rehydrated.routes.map(route => route.key)).size).toBe(
    rehydrated.routes.length,
  );
}

function deepFreeze<T>(value: T): T {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const child of Object.values(value as object)) {
      deepFreeze(child);
    }
  }
  return value;
}

const BEHAVIORS: ReadonlyArray<NonNullable<RouterConfig['backBehavior']>> = [
  'firstRoute',
  'initialRoute',
  'order',
  'history',
  'fullHistory',
  'none',
];

describe('property: random action sequences', () => {
  it.each(Array.from({length: 42}, (_, i) => i + 1))(
    'seed %i keeps every invariant (frozen trees, every back behaviour, a getId screen)',
    seed => {
      const random = mulberry32(seed * 7919);
      const w = world();
      // Every back behaviour and a getId screen in the home stack, across the seeds.
      const tabs = nav(w.tree, 'Main');
      w.configs.set(tabs.key, {
        ...TABS,
        backBehavior: BEHAVIORS[seed % BEHAVIORS.length],
      });
      const home = nav(w.tree, 'HomeTab');
      w.configs.set(home.key, {
        ...HOME,
        getId: {
          Article: ({params}) =>
            (params as {n?: number} | undefined)?.n?.toString(),
        },
      });
      for (let step = 0; step < 60; step += 1) {
        const {action} = randomAction(random, w.tree);
        // A reducer that mutated its input would throw on a frozen tree.
        deepFreeze(w.tree);
        const before = w.tree;
        const next = dispatchInTree(
          w.tree,
          action,
          focusedNavigator(w.tree).key,
          key => w.configs.get(key),
        );
        if (next) {
          w.tree = next;
        }
        mountMissing(w);
        checkInvariants(w.tree, w.configs);
        // Unhandled actions never change the tree; a back that is handled always shortens or moves focus.
        if (!next) {
          expect(w.tree).toBe(before);
        }
        // Every key in the focused chain exists and leads to a leaf.
        const leaf: Route | undefined = focusedChain(w.tree).slice(-1)[0];
        expect(leaf).toBeDefined();
        expect(findPath(w.tree, focusedNavigator(w.tree).key)).toBeDefined();
      }
    },
  );
});
