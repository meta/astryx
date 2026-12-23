// Copyright (c) Meta Platforms, Inc. and affiliates.
import {CommonActions, StackActions, nativePop} from './actions';
import {stackRouter} from './stackRouter';
import type {NavigatorState, RouterConfig} from './types';

const config: RouterConfig = {
  routeNames: ['Home', 'Detail', 'Profile', 'Settings'],
  initialRouteName: 'Home',
  initialParams: {Detail: {tab: 'info'}},
  getId: {Profile: ({params}) => (params as {id?: string} | undefined)?.id},
};

function names(state: NavigatorState): string[] {
  return state.routes.map(route => route.name);
}

function act(
  state: NavigatorState,
  action: Parameters<typeof stackRouter.getStateForAction>[1],
): NavigatorState {
  const next = stackRouter.getStateForAction(state, action, config);
  if (!next) {
    throw new Error(`not handled: ${action.type}`);
  }
  return next;
}

describe('stackRouter', () => {
  it('starts at the initial route with its initial params', () => {
    const state = stackRouter.getInitialState({
      ...config,
      initialRouteName: 'Detail',
    });
    expect(names(state)).toEqual(['Detail']);
    expect(state.routes[0]!.params).toEqual({tab: 'info'});
    expect(state.index).toBe(0);
    expect(state.stale).toBe(false);
    expect(state.type).toBe('stack');
  });

  it('opens a nested screen from parent params, keeping the initial route under it with initial: false', () => {
    expect(
      names(
        stackRouter.getInitialState(config, {
          screen: 'Detail',
          params: {id: 1},
        }),
      ),
    ).toEqual(['Detail']);
    const kept = stackRouter.getInitialState(config, {
      screen: 'Detail',
      params: {id: 1},
      initial: false,
    });
    expect(names(kept)).toEqual(['Home', 'Detail']);
    expect(kept.routes[1]!.params).toEqual({tab: 'info', id: 1});
    expect(kept.index).toBe(1);
  });

  it('push always adds a route; navigate reuses the focused route of the same name', () => {
    let state = stackRouter.getInitialState(config);
    state = act(state, StackActions.push('Detail', {n: 1}));
    state = act(state, StackActions.push('Detail', {n: 2}));
    expect(names(state)).toEqual(['Home', 'Detail', 'Detail']);
    const key = state.routes[2]!.key;
    state = act(state, CommonActions.navigate('Detail', {n: 3}));
    expect(names(state)).toEqual(['Home', 'Detail', 'Detail']);
    expect(state.routes[2]!.key).toBe(key);
    // Reuse: the screen's initial params plus the new ones.
    expect(state.routes[2]!.params).toEqual({tab: 'info', n: 3});
    state = act(state, CommonActions.navigate('Detail', {m: 4}, {merge: true}));
    expect(state.routes[2]!.params).toEqual({tab: 'info', n: 3, m: 4});
  });

  it('navigate to a name that is not focused pushes it', () => {
    let state = stackRouter.getInitialState(config);
    state = act(state, StackActions.push('Detail'));
    state = act(state, CommonActions.navigate('Home'));
    expect(names(state)).toEqual(['Home', 'Detail', 'Home']);
  });

  it('getId: navigate and push pop back to the route with the same id', () => {
    let state = stackRouter.getInitialState(config);
    state = act(state, StackActions.push('Profile', {id: 'a'}));
    const a = state.routes[1]!.key;
    state = act(state, StackActions.push('Profile', {id: 'b'}));
    state = act(state, StackActions.push('Detail'));
    const navigated = act(
      state,
      CommonActions.navigate('Profile', {id: 'a', extra: true}),
    );
    expect(names(navigated)).toEqual(['Home', 'Profile']);
    expect(navigated.routes[1]!.key).toBe(a);
    expect(navigated.routes[1]!.params).toEqual({id: 'a', extra: true});
    const pushed = act(state, StackActions.push('Profile', {id: 'b'}));
    expect(
      pushed.routes.map(
        route => (route.params as {id?: string} | undefined)?.id,
      ),
    ).toEqual([undefined, 'a', 'b']);
    // A new id pushes.
    expect(names(act(state, StackActions.push('Profile', {id: 'c'})))).toEqual([
      'Home',
      'Profile',
      'Profile',
      'Detail',
      'Profile',
    ]);
  });

  it('navigate with pop: true goes back to the last route of that name when it has no getId', () => {
    let state = stackRouter.getInitialState(config);
    state = act(state, StackActions.push('Detail'));
    state = act(state, StackActions.push('Settings'));
    expect(
      names(
        act(state, CommonActions.navigate('Detail', undefined, {pop: true})),
      ),
    ).toEqual(['Home', 'Detail']);
  });

  it('reused routes take initial params plus the new ones; merge lays them over the route', () => {
    let state = stackRouter.getInitialState(config);
    state = act(state, StackActions.push('Detail', {a: 1}));
    // Focused route, same name: initialParams + new params (the old {a} goes).
    expect(
      act(state, CommonActions.navigate('Detail', {b: 2})).routes[1]!.params,
    ).toEqual({tab: 'info', b: 2});
    // No params: the initial params.
    expect(
      act(state, CommonActions.navigate('Detail')).routes[1]!.params,
    ).toEqual({tab: 'info'});
    expect(
      act(state, CommonActions.navigate('Detail', {b: 2}, {merge: true}))
        .routes[1]!.params,
    ).toEqual({tab: 'info', a: 1, b: 2});
    // A screen without initial params and no new params: none.
    let plain = act(
      stackRouter.getInitialState(config),
      StackActions.push('Settings', {x: 1}),
    );
    plain = act(plain, CommonActions.navigate('Settings'));
    expect(plain.routes[1]!.params).toBeUndefined();
  });

  it('popTo honours getId and accepts a key', () => {
    let state = stackRouter.getInitialState(config);
    state = act(state, StackActions.push('Profile', {id: 'a'}));
    state = act(state, StackActions.push('Profile', {id: 'b'}));
    state = act(state, StackActions.push('Detail'));
    const a = state.routes[1]!.key;
    expect(
      act(state, StackActions.popTo('Profile', {id: 'a'})).routes.map(
        route => route.key,
      ),
    ).toEqual([state.routes[0]!.key, a]);
    expect(names(act(state, StackActions.popTo('Profile', {id: 'b'})))).toEqual(
      ['Home', 'Profile', 'Profile'],
    );
    expect(
      act(state, StackActions.popTo('Profile', undefined, {key: a})).routes.map(
        route => route.key,
      ),
    ).toEqual([state.routes[0]!.key, a]);
  });

  it('rehydrating clamps the index against the given list before dropping unknown screens', () => {
    const state = stackRouter.getRehydratedState(
      {
        routes: [
          {name: 'Gone'},
          {name: 'Home'},
          {name: 'Detail'},
          {name: 'Settings'},
        ],
        index: 2,
      },
      config,
    );
    expect(names(state)).toEqual(['Home', 'Detail']);
  });

  it('navigate by key moves that route to the top (or pops back to it with pop: true)', () => {
    let state = stackRouter.getInitialState(config);
    state = act(state, StackActions.push('Detail'));
    state = act(state, StackActions.push('Settings'));
    const detail = state.routes[1]!.key;
    expect(
      names(act(state, CommonActions.navigate({name: 'Detail', key: detail}))),
    ).toEqual(['Home', 'Settings', 'Detail']);
    expect(
      names(
        act(
          state,
          CommonActions.navigate({name: 'Detail', key: detail, pop: true}),
        ),
      ),
    ).toEqual(['Home', 'Detail']);
  });

  it('navigate with pop: true goes back to the existing route', () => {
    let state = stackRouter.getInitialState(config);
    state = act(state, StackActions.push('Profile', {id: 'a'}));
    state = act(state, StackActions.push('Detail'));
    state = act(
      state,
      CommonActions.navigate('Profile', {id: 'a'}, {pop: true}),
    );
    expect(names(state)).toEqual(['Home', 'Profile']);
  });

  it('pop removes n routes ending at the source and is not handled at the root', () => {
    let state = stackRouter.getInitialState(config);
    expect(
      stackRouter.getStateForAction(state, StackActions.pop(), config),
    ).toBeNull();
    state = act(state, StackActions.push('Detail'));
    state = act(state, StackActions.push('Profile'));
    state = act(state, StackActions.push('Settings'));
    expect(names(act(state, StackActions.pop(2)))).toEqual(['Home', 'Detail']);
    expect(names(act(state, StackActions.pop(10)))).toEqual(['Home']);
    // From a screen under the top: that screen goes, the ones above it stay.
    const source = state.routes[2]!.key;
    expect(names(act(state, {...StackActions.pop(), source}))).toEqual([
      'Home',
      'Detail',
      'Settings',
    ]);
  });

  it('goBack pops the source route; at the root it bubbles (null)', () => {
    let state = stackRouter.getInitialState(config);
    expect(
      stackRouter.getStateForAction(state, CommonActions.goBack(), config),
    ).toBeNull();
    state = act(state, StackActions.push('Detail'));
    expect(names(act(state, CommonActions.goBack()))).toEqual(['Home']);
    expect(
      stackRouter.getStateForAction(
        state,
        {...CommonActions.goBack(), source: 'elsewhere'},
        config,
      ),
    ).toBeNull();
  });

  it('popToTop and popTo', () => {
    let state = stackRouter.getInitialState(config);
    expect(
      stackRouter.getStateForAction(state, StackActions.popToTop(), config),
    ).toBeNull();
    state = act(state, StackActions.push('Detail', {a: 1}));
    state = act(state, StackActions.push('Profile'));
    state = act(state, StackActions.push('Settings'));
    expect(names(act(state, StackActions.popToTop()))).toEqual(['Home']);
    const popped = act(
      state,
      StackActions.popTo('Detail', {b: 2}, {merge: true}),
    );
    expect(names(popped)).toEqual(['Home', 'Detail']);
    expect(popped.routes[1]!.params).toEqual({tab: 'info', a: 1, b: 2});
    expect(
      act(state, StackActions.popTo('Detail', {b: 2})).routes[1]!.params,
    ).toEqual({tab: 'info', b: 2});
    // Not in the stack: replaces the source (top) route.
    const fresh = stackRouter.getInitialState(config);
    expect(
      names(
        act(
          act(fresh, StackActions.push('Detail')),
          StackActions.popTo('Settings'),
        ),
      ),
    ).toEqual(['Home', 'Settings']);
  });

  it('replace swaps the source route with a new key', () => {
    let state = stackRouter.getInitialState(config);
    state = act(state, StackActions.push('Detail'));
    const old = state.routes[1]!.key;
    state = act(state, StackActions.replace('Settings', {x: 1}));
    expect(names(state)).toEqual(['Home', 'Settings']);
    expect(state.routes[1]!.key).not.toBe(old);
    expect(state.routes[1]!.params).toEqual({x: 1});
  });

  it('unknown screen names are not handled (they bubble)', () => {
    const state = stackRouter.getInitialState(config);
    for (const action of [
      CommonActions.navigate('Nope'),
      StackActions.push('Nope'),
      StackActions.replace('Nope'),
      StackActions.popTo('Nope'),
    ]) {
      expect(stackRouter.getStateForAction(state, action, config)).toBeNull();
    }
    expect(
      stackRouter.getStateForAction(state, {type: 'SOMETHING'}, config),
    ).toBeNull();
  });

  it('not-found matrix: what each action does when its target is missing', () => {
    const root = stackRouter.getInitialState(config);
    const deep = act(
      act(root, StackActions.push('Detail')),
      StackActions.push('Profile', {id: 'p'}),
    );
    const rows: Array<
      [
        string,
        NavigatorState,
        Parameters<typeof stackRouter.getStateForAction>[1],
        string[] | null,
      ]
    > = [
      // Unknown screen name: never handled here (bubbles to the parent; unhandled at the root warns).
      ['navigate unknown', deep, CommonActions.navigate('Nope'), null],
      ['push unknown', deep, StackActions.push('Nope'), null],
      ['replace unknown', deep, StackActions.replace('Nope'), null],
      ['popTo unknown', deep, StackActions.popTo('Nope'), null],
      // Known name, no route of it in the stack.
      [
        'navigate known, not focused',
        deep,
        CommonActions.navigate('Settings'),
        ['Home', 'Detail', 'Profile', 'Settings'],
      ],
      [
        'navigate known, pop: true, absent',
        deep,
        CommonActions.navigate('Settings', undefined, {pop: true}),
        ['Home', 'Detail', 'Profile', 'Settings'],
      ],
      [
        'popTo known, absent: replaces the top',
        deep,
        StackActions.popTo('Settings'),
        ['Home', 'Detail', 'Settings'],
      ],
      [
        'navigate by missing key with a name: pushes with that key',
        deep,
        CommonActions.navigate({name: 'Settings', key: 'k1'}),
        ['Home', 'Detail', 'Profile', 'Settings'],
      ],
      [
        'navigate by missing key, no name',
        deep,
        {type: 'NAVIGATE', payload: {key: 'missing'}},
        null,
      ],
      // Nothing to pop.
      ['pop at the root', root, StackActions.pop(), null],
      ['popToTop at the root', root, StackActions.popToTop(), null],
      ['goBack at the root', root, CommonActions.goBack(), null],
      [
        'pop from a source not in this stack',
        deep,
        {...StackActions.pop(), source: 'other'},
        null,
      ],
      [
        'replace from a source not in this stack',
        deep,
        {...StackActions.replace('Home'), source: 'other'},
        null,
      ],
    ];
    for (const [label, state, action, expected] of rows) {
      const next = stackRouter.getStateForAction(state, action, config);
      expect([label, next ? names(next) : null]).toEqual([label, expected]);
    }
  });

  it('setParams merges into the source route; replaceParams replaces', () => {
    let state = stackRouter.getInitialState(config);
    state = act(state, StackActions.push('Detail', {a: 1}));
    const source = state.routes[0]!.key;
    state = act(state, {...CommonActions.setParams({b: 2}), source});
    expect(state.routes[0]!.params).toEqual({b: 2});
    state = act(state, CommonActions.setParams({c: 3}));
    expect(state.routes[1]!.params).toEqual({tab: 'info', a: 1, c: 3});
    state = act(state, CommonActions.replaceParams({d: 4}));
    expect(state.routes[1]!.params).toEqual({d: 4});
    expect(
      stackRouter.getStateForAction(
        state,
        {...CommonActions.setParams({}), source: 'missing'},
        config,
      ),
    ).toBeNull();
  });

  it('reset rehydrates partial state, keeps the navigator key and refuses unknown names', () => {
    const state = stackRouter.getInitialState(config);
    const reset = act(
      state,
      CommonActions.reset({
        routes: [{name: 'Home'}, {name: 'Detail', params: {q: 1}}],
      }),
    );
    expect(reset.key).toBe(state.key);
    expect(names(reset)).toEqual(['Home', 'Detail']);
    expect(reset.routes.every(route => typeof route.key === 'string')).toBe(
      true,
    );
    expect(reset.routes[1]!.params).toEqual({tab: 'info', q: 1});
    expect(
      stackRouter.getStateForAction(
        state,
        CommonActions.reset({routes: [{name: 'Nope'}]}),
        config,
      ),
    ).toBeNull();
    expect(
      stackRouter.getStateForAction(
        state,
        CommonActions.reset({routes: []}),
        config,
      ),
    ).toBeNull();
  });

  it('native pops drop exactly the reported keys, once', () => {
    let state = stackRouter.getInitialState(config);
    state = act(state, StackActions.push('Detail'));
    state = act(state, StackActions.push('Profile'));
    const keys = [state.routes[1]!.key, state.routes[2]!.key];
    const popped = act(state, nativePop(keys, state.key));
    expect(names(popped)).toEqual(['Home']);
    // Reported again (JS already removed them): no change.
    expect(act(popped, nativePop(keys, state.key))).toBe(popped);
  });

  it('rehydrates partial state: keys, index cut, unknown routes dropped', () => {
    const state = stackRouter.getRehydratedState(
      {
        routes: [
          {name: 'Home'},
          {name: 'Gone'},
          {name: 'Detail'},
          {name: 'Profile'},
        ],
        index: 2,
      },
      config,
    );
    expect(names(state)).toEqual(['Home', 'Detail']);
    expect(state.index).toBe(1);
    expect(stackRouter.getRehydratedState(state, config)).toBe(state);
    expect(
      names(stackRouter.getRehydratedState({routes: [{name: 'Gone'}]}, config)),
    ).toEqual(['Home']);
  });

  it('route names changing drops routes of removed screens', () => {
    let state = stackRouter.getInitialState(config);
    state = act(state, StackActions.push('Detail'));
    const next = stackRouter.getStateForRouteNamesChange(state, {
      ...config,
      routeNames: ['Home', 'Settings'],
    });
    expect(names(next)).toEqual(['Home']);
    expect(next.key).toBe(state.key);
    const empty = stackRouter.getStateForRouteNamesChange(state, {
      ...config,
      routeNames: ['Settings'],
      initialRouteName: 'Settings',
    });
    expect(names(empty)).toEqual(['Settings']);
  });

  it('route focus pops to the focused route', () => {
    let state = stackRouter.getInitialState(config);
    state = act(state, StackActions.push('Detail'));
    state = act(state, StackActions.push('Profile'));
    expect(
      names(
        stackRouter.getStateForRouteFocus(state, state.routes[1]!.key, config),
      ),
    ).toEqual(['Home', 'Detail']);
  });
});
