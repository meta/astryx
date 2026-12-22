// Copyright (c) Meta Platforms, Inc. and affiliates.
import {CommonActions, TabActions} from './actions';
import {tabsRouter} from './tabsRouter';
import type {BackBehavior, NavigatorState, RouterConfig} from './types';

const base: RouterConfig = {
  routeNames: ['Feed', 'Search', 'Inbox', 'Me'],
  initialRouteName: 'Search',
  initialParams: {Inbox: {filter: 'all'}},
  getId: {},
};

function cfg(backBehavior?: BackBehavior): RouterConfig {
  return {...base, backBehavior};
}

function focused(state: NavigatorState): string {
  return state.routes[state.index]!.name;
}

function act(
  state: NavigatorState,
  action: Parameters<typeof tabsRouter.getStateForAction>[1],
  config = cfg(),
): NavigatorState {
  const next = tabsRouter.getStateForAction(state, action, config);
  if (!next) {
    throw new Error(`not handled: ${action.type}`);
  }
  return next;
}

/** Back presses until not handled; the focused names on the way. */
function backs(state: NavigatorState, config: RouterConfig): string[] {
  const out: string[] = [];
  let current: NavigatorState | null = state;
  for (let i = 0; i < 10; i += 1) {
    current = tabsRouter.getStateForAction(
      current,
      CommonActions.goBack(),
      config,
    );
    if (!current) {
      break;
    }
    out.push(focused(current));
  }
  return out;
}

describe('tabsRouter', () => {
  it('has one route per screen, focused on the initial route', () => {
    const state = tabsRouter.getInitialState(cfg());
    expect(state.routes.map(route => route.name)).toEqual(base.routeNames);
    expect(focused(state)).toBe('Search');
    expect(state.routes[2]!.params).toEqual({filter: 'all'});
    expect(state.type).toBe('tabs');
  });

  it('jumpTo and navigate focus a tab; params replace unless merged', () => {
    let state = tabsRouter.getInitialState(cfg());
    state = act(state, TabActions.jumpTo('Inbox', {unread: true}));
    expect(focused(state)).toBe('Inbox');
    expect(state.routes[2]!.params).toEqual({filter: 'all', unread: true});
    state = act(
      state,
      CommonActions.navigate('Inbox', {page: 2}, {merge: true}),
    );
    expect(state.routes[2]!.params).toEqual({
      filter: 'all',
      unread: true,
      page: 2,
    });
    expect(
      tabsRouter.getStateForAction(state, TabActions.jumpTo('Nope'), cfg()),
    ).toBeNull();
  });

  const visits = (config: RouterConfig) => {
    let state = tabsRouter.getInitialState(config);
    for (const name of ['Inbox', 'Me', 'Inbox', 'Feed']) {
      state = act(state, TabActions.jumpTo(name), config);
    }
    return state;
  };

  it.each<[BackBehavior, string[]]>([
    ['firstRoute', ['Feed']],
    ['initialRoute', ['Search']],
    ['order', []],
    ['history', ['Inbox', 'Me', 'Search']],
    ['fullHistory', ['Inbox', 'Me', 'Inbox', 'Search']],
    ['none', []],
  ])('back behaviour %s', (behavior, expected) => {
    const config = cfg(behavior);
    const state = visits(config);
    expect(focused(state)).toBe('Feed');
    // 'firstRoute' at the first tab has nowhere to go; jump elsewhere first to see it.
    if (behavior === 'firstRoute') {
      expect(backs(state, config)).toEqual([]);
      expect(
        backs(act(state, TabActions.jumpTo('Me'), config), config),
      ).toEqual(['Feed']);
    } else if (behavior === 'order') {
      expect(
        backs(act(state, TabActions.jumpTo('Inbox'), config), config),
      ).toEqual(['Search', 'Feed']);
    } else {
      expect(backs(state, config)).toEqual(expected);
    }
  });

  it('a changed getId id remounts the tab (new key)', () => {
    const config: RouterConfig = {
      ...base,
      getId: {Me: ({params}) => (params as {user?: string} | undefined)?.user},
    };
    let state = tabsRouter.getInitialState(config);
    state = act(state, TabActions.jumpTo('Me', {user: 'a'}), config);
    const a = state.routes[3]!.key;
    state = act(state, TabActions.jumpTo('Me', {user: 'a', x: 1}), config);
    expect(state.routes[3]!.key).toBe(a);
    state = act(state, TabActions.jumpTo('Me', {user: 'b'}), config);
    expect(state.routes[3]!.key).not.toBe(a);
    expect(state.history!.map(entry => entry.key)).toContain(
      state.routes[3]!.key,
    );
  });

  it('opens a nested screen from parent params', () => {
    const state = tabsRouter.getInitialState(cfg(), {
      screen: 'Me',
      params: {tab: 1},
    });
    expect(focused(state)).toBe('Me');
    expect(state.routes[3]!.params).toEqual({tab: 1});
    // Back goes to the first tab (the default behaviour).
    expect(backs(state, cfg())).toEqual(['Feed']);
  });

  it('rehydrates partial state with every tab, the focused name and valid history', () => {
    const state = tabsRouter.getRehydratedState(
      {routes: [{name: 'Me', params: {x: 1}}, {name: 'Gone'}], index: 0},
      cfg(),
    );
    expect(state.routes.map(route => route.name)).toEqual(base.routeNames);
    expect(focused(state)).toBe('Me');
    expect(state.routes[3]!.params).toEqual({x: 1});
    expect(state.history![state.history!.length - 1]!.key).toBe(
      state.routes[3]!.key,
    );
    expect(tabsRouter.getRehydratedState(state, cfg())).toBe(state);
  });

  it('route names changing keeps existing tabs and the focused one', () => {
    let state = tabsRouter.getInitialState(cfg());
    state = act(state, TabActions.jumpTo('Inbox'));
    const next = tabsRouter.getStateForRouteNamesChange(state, {
      ...base,
      routeNames: ['Inbox', 'New'],
    });
    expect(next.routes.map(route => route.name)).toEqual(['Inbox', 'New']);
    expect(focused(next)).toBe('Inbox');
    expect(next.routes[0]!.key).toBe(state.routes[2]!.key);
  });

  it('reset keeps the key; setParams targets the source tab', () => {
    const state = tabsRouter.getInitialState(cfg());
    const reset = act(
      state,
      CommonActions.reset({index: 1, routes: [{name: 'Feed'}, {name: 'Me'}]}),
    );
    expect(reset.key).toBe(state.key);
    expect(focused(reset)).toBe('Me');
    const source = state.routes[0]!.key;
    expect(
      act(state, {...CommonActions.setParams({a: 1}), source}).routes[0]!
        .params,
    ).toEqual({a: 1});
  });
});
