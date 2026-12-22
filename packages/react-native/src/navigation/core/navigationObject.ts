// Copyright (c) Meta Platforms, Inc. and affiliates.
/** The `navigation` object each screen gets. Every method dispatches through the root store. */
import {CommonActions, StackActions, TabActions} from '../router/actions';
import {focusedChain, isNavigatorState, isRouteFocused} from '../router/tree';
import type {
  NavigationAction,
  NavigatorState,
  ParamListBase,
  RouteParams,
} from '../router/types';
import {noteNativeEventListener} from './nativeFeatures';
import type {NavigationStore} from './store';
import type {AnyNavigationProp, NavigationProp} from './types';

export type RouteNavigationDeps = {
  store: NavigationStore;
  routeKey: string;
  /** The key of the navigator holding the route (stable for the route's lifetime). */
  navigatorKey: string;
  /** The navigator's state before its first write reaches the tree. */
  initialNavigatorState: NavigatorState;
  /**
   * The route holding the navigator (its parent's screen), and the navigator's `id`, as the navigator rendered them:
   * read until the navigator registers (its layout effect), so `getParent()` / `getId()` answer during a screen's first
   * render and its children's effects too.
   */
  parentRouteKey?: string;
  navigatorId?: string;
};

type Args = [
  (
    | string
    | {
        name: string;
        key?: string;
        params?: RouteParams;
        merge?: boolean;
        pop?: boolean;
      }
  ),
  RouteParams?,
  {merge?: boolean; pop?: boolean}?,
];

/** Everything is read from the store when called, so the object stays valid (and identical) for the route's lifetime. */
export function createRouteNavigation({
  store,
  routeKey,
  navigatorKey,
  initialNavigatorState,
  parentRouteKey: renderedParentRouteKey,
  navigatorId,
}: RouteNavigationDeps): AnyNavigationProp {
  const navigatorState = () =>
    store.navigatorState(navigatorKey) ?? initialNavigatorState;
  const parent = () => {
    const meta = store.navigatorMeta(navigatorKey);
    const parentRouteKey = meta ? meta.parentRouteKey : renderedParentRouteKey;
    return parentRouteKey !== undefined
      ? store.cachedNavigation(parentRouteKey)
      : undefined;
  };
  const dispatch = (
    action: NavigationAction | ((state: NavigatorState) => NavigationAction),
  ) => {
    const resolved =
      typeof action === 'function' ? action(navigatorState()) : action;
    store.dispatch(
      resolved.source === undefined && resolved.target === undefined
        ? {...resolved, source: routeKey}
        : resolved,
      navigatorKey,
    );
  };
  const navigation: AnyNavigationProp = {
    navigate: ((...args: Args) => {
      const [first, params, options] = args;
      dispatch(
        typeof first === 'string'
          ? CommonActions.navigate(first, params, options)
          : CommonActions.navigate(first),
      );
    }) as AnyNavigationProp['navigate'],
    push: ((name: string, params?: RouteParams) =>
      dispatch(StackActions.push(name, params))) as AnyNavigationProp['push'],
    pop: (count?: number) => dispatch(StackActions.pop(count)),
    popTo: ((name: string, params?: RouteParams, options?: {merge?: boolean}) =>
      dispatch(
        StackActions.popTo(name, params, options),
      )) as AnyNavigationProp['popTo'],
    popToTop: () => dispatch(StackActions.popToTop()),
    replace: ((name: string, params?: RouteParams) =>
      dispatch(
        StackActions.replace(name, params),
      )) as AnyNavigationProp['replace'],
    jumpTo: ((name: string, params?: RouteParams) =>
      dispatch(TabActions.jumpTo(name, params))) as AnyNavigationProp['jumpTo'],
    goBack: () => dispatch(CommonActions.goBack()),
    canGoBack: () =>
      store.wouldHandle(
        {type: 'GO_BACK', source: routeKey},
        navigatorKey,
        true,
      ),
    reset: state =>
      dispatch({...CommonActions.reset(state), target: navigatorKey}),
    dispatch,
    setParams: params => dispatch(CommonActions.setParams(params)),
    replaceParams: params => dispatch(CommonActions.replaceParams(params)),
    setOptions: options => store.setOverride(routeKey, options),
    getParent: <Parent extends NavigationProp<ParamListBase>>(
      id?: string,
    ): Parent | undefined => {
      let current = parent();
      if (id === undefined) {
        return current as Parent | undefined;
      }
      while (current && current.getId() !== id) {
        current = current.getParent();
      }
      return current as Parent | undefined;
    },
    getState: () => navigatorState(),
    getId: () => {
      const meta = store.navigatorMeta(navigatorKey);
      return meta ? meta.id : navigatorId;
    },
    isFocused: () => {
      const tree = store.getTree();
      return isNavigatorState(tree)
        ? isRouteFocused(tree, routeKey)
        : navigatorState().routes[navigatorState().index]?.key === routeKey;
    },
    addListener: (type, listener) => {
      noteNativeEventListener(type);
      return store.addListener(routeKey, type, listener);
    },
    removeListener: (type: string, listener: unknown) =>
      store.removeListener(routeKey, type, listener),
  };
  return navigation;
}

/** Navigation for code outside any screen (inside `NavigationRoot`): acts on the focused navigator. */
export function createRootNavigation(
  store: NavigationStore,
): AnyNavigationProp {
  const currentRouteKey = () => {
    const chain = focusedChain(store.getTree());
    return chain[chain.length - 1]?.key;
  };
  const dispatch = (
    action: NavigationAction | ((state: NavigatorState) => NavigationAction),
  ) => {
    const tree = store.getTree();
    if (!tree) {
      store.dispatch(typeof action === 'function' ? {type: 'UNKNOWN'} : action);
      return;
    }
    store.dispatch(typeof action === 'function' ? action(tree) : action);
  };
  return {
    navigate: ((...args: Args) => {
      const [first, params, options] = args;
      dispatch(
        typeof first === 'string'
          ? CommonActions.navigate(first, params, options)
          : CommonActions.navigate(first),
      );
    }) as AnyNavigationProp['navigate'],
    push: ((name: string, params?: RouteParams) =>
      dispatch(StackActions.push(name, params))) as AnyNavigationProp['push'],
    pop: (count?: number) => dispatch(StackActions.pop(count)),
    popTo: ((name: string, params?: RouteParams) =>
      dispatch(StackActions.popTo(name, params))) as AnyNavigationProp['popTo'],
    popToTop: () => dispatch(StackActions.popToTop()),
    replace: ((name: string, params?: RouteParams) =>
      dispatch(
        StackActions.replace(name, params),
      )) as AnyNavigationProp['replace'],
    jumpTo: ((name: string, params?: RouteParams) =>
      dispatch(TabActions.jumpTo(name, params))) as AnyNavigationProp['jumpTo'],
    goBack: () => dispatch(CommonActions.goBack()),
    canGoBack: () => store.wouldHandle({type: 'GO_BACK'}, undefined, true),
    reset: state => {
      const tree = store.getTree();
      dispatch(
        tree
          ? {...CommonActions.reset(state), target: tree.key}
          : CommonActions.reset(state),
      );
    },
    dispatch,
    setParams: params => {
      const key = currentRouteKey();
      if (key !== undefined) {
        dispatch({...CommonActions.setParams(params), source: key});
      }
    },
    replaceParams: params => {
      const key = currentRouteKey();
      if (key !== undefined) {
        dispatch({...CommonActions.replaceParams(params), source: key});
      }
    },
    setOptions: () => {
      if (__DEV__) {
        console.warn('Navigation: setOptions only works inside a screen.');
      }
    },
    getParent: () => undefined,
    getState: () => {
      const tree = store.getTree();
      if (!tree) {
        throw new Error('Navigation: the navigation root is not ready yet.');
      }
      return tree;
    },
    getId: () => undefined,
    isFocused: () => true,
    addListener: (type, listener) => {
      const key = currentRouteKey();
      return key !== undefined
        ? store.addListener(key, type, listener)
        : () => {};
    },
    removeListener: (type: string, listener: unknown) => {
      const key = currentRouteKey();
      if (key !== undefined) {
        store.removeListener(key, type, listener);
      }
    },
  };
}
