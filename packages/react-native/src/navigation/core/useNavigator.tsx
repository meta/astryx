// Copyright (c) Meta Platforms, Inc. and affiliates.
/**
 * The navigator core every Astryx navigator renders through: reads its screens from its children, reads (or
 * initialises / rehydrates) its node in the root's tree, builds a descriptor per route (resolved options, navigation,
 * render), and registers its config so the root can route actions through it. Views (stack host, tabs host, drawn
 * tabs, plain fallbacks) only decide how descriptors appear.
 *
 * Concurrent-safe: nothing mutates a ref during render. State is read with
 * `useSyncExternalStore`; a navigator's first write of its node happens in its layout effect (a nested navigator's
 * layout effect runs first and composes into its parent's state as rendered, so one write carries both); the only
 * render-time side effect is the store's idempotent per-route-key cache of `navigation` objects.
 *
 * Re-render scope (README "Re-render scope"): a navigator renders when its own node changes in the tree or when it is
 * notified as the owner of a route (`setOptions`, a prevent-remove toggle). Its scenes get only stable values besides
 * their route (the context nested navigators receive is a stable getter/setter pair), so a scene renders when its own
 * route object changes and otherwise skips.
 */
import React, {
  useCallback,
  useContext,
  useEffect,
  useInsertionEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useSyncExternalStore,
} from 'react';
import {findRoute, isNavigatorState, isRouteFocused} from '../router/tree';
import {sameNames} from '../router/shared';
import type {
  AnyNavigatorState,
  BackBehavior,
  NavigatorState,
  NestedNavigateParams,
  ParamListBase,
  Route,
  Router,
  RouterConfig,
} from '../router/types';
import {ChromeScrollProvider} from '../../platform/chromeScroll';
import {ScreenFocusProvider} from '../../platform/screenFocus';
import {
  NavigationContext,
  NavigatorKeyContext,
  ParentNavigatorContext,
  RootContext,
  RouteContext,
} from './contexts';
import type {ParentNavigatorContextValue} from './contexts';
import {useAstryx} from '../../theme/useAstryx';
import type {Astryx} from '../../theme/useAstryx';
import {createRouteNavigation} from './navigationObject';
import {collectScreens} from './screens';
import type {CollectedScreen} from './screens';
import type {NavigatorMeta, NavigationStore} from './store';
import {inTheme} from './themed';
import type {
  AnyNavigationProp,
  Descriptor,
  ListenersInput,
  NavigationProp,
  NavigatorCommonProps,
  OptionsInput,
  ScreenLayoutArgs,
  ScreenListeners,
} from './types';

export type NavigatorCore<Options extends object> = {
  state: NavigatorState;
  descriptors: Readonly<Record<string, Descriptor<Options>>>;
  store: NavigationStore;
  /** This navigator's owner version as rendered (changes with its routes' setOptions overrides and guards). */
  ownerVersion: number;
  /** Dispatches from this navigator (bubbling as usual). */
  dispatch(action: Parameters<NavigationStore['dispatch']>[0]): boolean;
  /** Emits an event to a route's listeners (tabPress, transitionStart, …). */
  emit(routeKey: string, type: string, data?: unknown): void;
  /**
   * A descriptor's options as its inputs resolve NOW — the navigator's `screenOptions`, its group's and its screen's
   * `options` (theme colours read at render time live there) — with the `setOptions` overrides it was built with (the store
   * forgets a removed route's). For a route that already left the state (a stack's leaving screen); a screen no longer
   * declared, or inputs that throw for it, keep the options it was built with. `theme`: the Astryx value to resolve them
   * with (a stack screen's own appearance); the navigator's by default.
   */
  optionsNow(descriptor: Descriptor<Options>, theme?: Astryx): Options;
};

export function useRootContext() {
  const root = useContext(RootContext);
  if (!root) {
    throw new Error('Navigators must be rendered inside a NavigationRoot.');
  }
  return root;
}

/**
 * The options its inputs resolve to with `theme` (the Astryx value of the scope they resolve in): a function input is
 * called with it, an option set of `useNavigationOptions()` is read again from its source in it, a plain value is itself.
 */
function resolveOptions<Options extends object>(
  inputs: ReadonlyArray<OptionsInput<ParamListBase, object> | undefined>,
  route: Route,
  navigation: NavigationProp<ParamListBase>,
  theme: Astryx,
): Options {
  let options = {} as Options;
  for (const input of inputs) {
    if (input === undefined) {
      continue;
    }
    const value =
      typeof input === 'function'
        ? input({route, navigation, theme})
        : inTheme(input, theme);
    options = {...options, ...value};
  }
  return options;
}

function resolveListeners(
  input: ListenersInput<ParamListBase> | undefined,
  route: Route,
  navigation: NavigationProp<ParamListBase>,
): ScreenListeners {
  if (input === undefined) {
    return {};
  }
  return typeof input === 'function' ? input({route, navigation}) : input;
}

type SceneProps = {
  route: Route;
  navigation: AnyNavigationProp;
  navigatorKey: string;
  /** The screen's parts, not the collected object: a parent re-rendering the navigator's children collects new objects. */
  component: CollectedScreen['component'];
  getComponent: CollectedScreen['getComponent'];
  renderChildren: CollectedScreen['renderChildren'];
  childContext: ParentNavigatorContextValue;
};

/**
 * The screen's keyed chrome scroll source, provided to the screen's content: the screen's main scroll view feeds it
 * (ScreenScroll / useScreenScrollProps, by the same key), and content that places itself in the viewport (Markdown's
 * windowing) reads it with `useProvidedChromeScroll()`, with no router import in the library core.
 */
function ScreenScrollSource({
  routeKey,
  children,
}: {
  routeKey: string;
  children: React.ReactNode;
}): React.JSX.Element {
  return (
    <ChromeScrollProvider scrollKey={routeKey}>{children}</ChromeScrollProvider>
  );
}

/**
 * The screen's focus as the library's fact (platform/screenFocus), for root-barrel components that act only on the
 * focused screen (KeyboardAccessoryView): re-rendered on focus and blur, its `children` element unchanged, so the
 * screen's own tree is not re-rendered by it.
 */
function ScreenFocusBridge({
  routeKey,
  children,
}: {
  routeKey: string;
  children: React.ReactElement;
}): React.JSX.Element {
  const {store} = useRootContext();
  const read = () => {
    const tree = store.getTree();
    return isNavigatorState(tree) ? isRouteFocused(tree, routeKey) : false;
  };
  const isFocused = useSyncExternalStore(store.subscribe, read, read);
  return (
    <ScreenFocusProvider isFocused={isFocused}>{children}</ScreenFocusProvider>
  );
}

/**
 * One screen with its contexts. Memoised: every prop but `route` is stable for the route's lifetime (an inline
 * `getComponent` or children function aside), so a screen renders when its route object changes and otherwise skips.
 */
const SceneView = React.memo(function Scene({
  route,
  navigation,
  navigatorKey,
  component,
  getComponent,
  renderChildren,
  childContext,
}: SceneProps) {
  const Component = component ?? getComponent?.();
  const content = Component ? (
    <Component navigation={navigation} route={route} />
  ) : (
    <>{renderChildren?.({navigation, route})}</>
  );
  return (
    <NavigatorKeyContext.Provider value={navigatorKey}>
      <NavigationContext.Provider value={navigation}>
        <RouteContext.Provider value={route}>
          <ScreenScrollSource routeKey={route.key}>
            <ScreenFocusBridge routeKey={route.key}>
              <ParentNavigatorContext.Provider value={childContext}>
                {content}
              </ParentNavigatorContext.Provider>
            </ScreenFocusBridge>
          </ScreenScrollSource>
        </RouteContext.Provider>
      </NavigationContext.Provider>
    </NavigatorKeyContext.Provider>
  );
});

export function useNavigator<
  ParamList extends ParamListBase,
  Options extends object,
>(
  router: Router,
  props: NavigatorCommonProps<ParamList, Options> & {
    backBehavior?: BackBehavior;
  },
): NavigatorCore<Options> {
  const {store} = useRootContext();
  // The theme option functions are called with (a stack screen with its own appearance resolves them again in its own).
  const theme = useAstryx();
  const parentContext = useContext(ParentNavigatorContext);
  const parentRoute = useContext(RouteContext);

  const screens = useMemo(
    () => collectScreens(props.children),
    [props.children],
  );
  const namesKey = screens.map(screen => screen.name).join('\u0000');
  const config: RouterConfig = useMemo(
    () => ({
      routeNames: screens.map(screen => screen.name),
      initialRouteName: props.initialRouteName,
      initialParams: Object.fromEntries(
        screens.map(screen => [screen.name, screen.initialParams]),
      ),
      getId: Object.fromEntries(
        screens.map(screen => [screen.name, screen.getId]),
      ),
      backBehavior: props.backBehavior,
    }),
    [screens, props.initialRouteName, props.backBehavior],
  );

  // This navigator's node: in the tree (the route holding it, or the root), else as the parent rendered it (the route
  // object the parent's scene gave this screen).
  const parentRouteKey = parentRoute?.key;
  const parentRouteState = parentRoute?.state;
  const readStored = (): AnyNavigatorState | undefined => {
    const tree = store.getTree();
    if (parentRouteKey === undefined) {
      return tree;
    }
    const inTree = isNavigatorState(tree)
      ? findRoute(tree, parentRouteKey)
      : undefined;
    if (inTree) {
      return inTree.state;
    }
    return parentRouteState;
  };
  const stored = useSyncExternalStore(store.subscribe, readStored, readStored);

  const nested = parentRoute?.params as NestedNavigateParams | undefined;
  const state = useMemo(
    (): NavigatorState => {
      if (stored === undefined) {
        if (nested?.state !== undefined) {
          return router.getRehydratedState(
            {...nested.state, type: router.type},
            config,
          );
        }
        return router.getInitialState(config, nested);
      }
      // Restored state for other screens or another navigator type: the app changed since it was saved. This
      // navigator starts from its default at once (its stale screens never mount); the root then drops the saved state.
      if (
        store.restoring &&
        isNavigatorState(stored) &&
        (stored.type !== router.type ||
          !sameNames(stored.routeNames, config.routeNames))
      ) {
        return {...router.getInitialState(config, nested), key: stored.key};
      }
      if (!isNavigatorState(stored) || stored.type !== router.type) {
        return router.getRehydratedState(
          {...stored, type: router.type, stale: undefined},
          config,
        );
      }
      if (!sameNames(stored.routeNames, config.routeNames)) {
        return router.getStateForRouteNamesChange(stored, config);
      }
      return stored;
      // Keyed on the stored node and the screen names only: a re-render before the first write reuses the same initial
      // state (same keys); `nested` and initial params are read only when initialising.
    }, // eslint-disable-next-line react-hooks/exhaustive-deps
    [stored, namesKey, router],
  );

  // Re-render when notified as the owner of a route (setOptions overrides, prevent-remove toggles): only this navigator.
  const navigatorKey = state.key;
  const subscribeOwner = useCallback(
    (listener: () => void) => store.subscribeOwner(navigatorKey, listener),
    [store, navigatorKey],
  );
  const readOwnerVersion = useCallback(
    () => store.ownerVersion(navigatorKey),
    [store, navigatorKey],
  );
  const ownerVersion = useSyncExternalStore(
    subscribeOwner,
    readOwnerVersion,
    readOwnerVersion,
  );

  // The latest node: the tree's once written (same navigator key), else the last committed render's. The committed
  // render is recorded in an insertion effect (commit phase, before any layout effect: a nested navigator's first
  // write, from its layout effect, composes into it), so the getter is stable and scenes never see a new context.
  const committed = useRef(state);
  useInsertionEffect(() => {
    committed.current = state;
  });
  const getSelf = useCallback(
    (): NavigatorState =>
      store.navigatorState(committed.current.key) ?? committed.current,
    [store],
  );
  const setSelf = useMemo(
    () => (next: NavigatorState) => {
      if (parentContext) {
        if (parentRouteKey !== undefined) {
          parentContext.setChildState(parentRouteKey, next);
        }
      } else {
        store.writeQuietly(next);
      }
    },
    [store, parentContext, parentRouteKey],
  );

  // First write of this node (initialised, rehydrated, screens renamed), unless something newer is already there.
  useLayoutEffect(() => {
    if (state === stored || readStored() !== stored) {
      return;
    }
    // Restored state whose screens no longer match: the app changed since it was saved.
    if (
      store.restoring &&
      isNavigatorState(stored) &&
      (stored.type !== router.type ||
        !sameNames(stored.routeNames, config.routeNames))
    ) {
      store.restoreMismatch = true;
    }
    setSelf(state);
  });

  // Stable for the navigator's lifetime: a push or pop gives no scene a new context value.
  const childContext = useMemo<ParentNavigatorContextValue>(
    () => ({
      setChildState: (routeKey, childState) => {
        // The stored node, else (the route is new in this commit) the committed render's: a nested navigator's first
        // write runs in its layout effect, before this navigator's own (children's layout effects run first). When this
        // navigator's routes changed in the same commit (its screens switched: Sign in → Main), the stored node does not
        // hold the route yet; dropping the write left the child's state out of the tree for good (nothing re-renders the
        // child to write again), so a tab screen never read as focused — Android Back then left the app from a search.
        const stored = getSelf();
        const self = stored.routes.some(route => route.key === routeKey)
          ? stored
          : committed.current.routes.some(route => route.key === routeKey)
            ? committed.current
            : undefined;
        if (!self) {
          return;
        }
        setSelf({
          ...self,
          routes: self.routes.map(route =>
            route.key === routeKey ? {...route, state: childState} : route,
          ),
        });
      },
    }),
    [getSelf, setSelf],
  );

  const meta = useMemo<NavigatorMeta>(
    () => ({config, id: props.id, parentRouteKey}),
    [config, props.id, parentRouteKey],
  );
  useLayoutEffect(() => {
    store.registerNavigator(state.key, meta);
    return () => store.unregisterNavigator(state.key, meta);
  }, [store, state.key, meta]);
  useEffect(() => {
    store.settle();
  });

  const screenByName = new Map(screens.map(screen => [screen.name, screen]));
  const descriptors: Record<string, Descriptor<Options>> = {};
  for (const route of state.routes) {
    const screen = screenByName.get(route.name);
    if (!screen) {
      continue;
    }
    const navigation = store.navigationFor(route.key, state.key, () =>
      createRouteNavigation({
        store,
        routeKey: route.key,
        navigatorKey: state.key,
        initialNavigatorState: state,
        ...(parentRouteKey !== undefined ? {parentRouteKey} : null),
        ...(props.id !== undefined ? {navigatorId: props.id} : null),
      }),
    );
    const inputs = [
      props.screenOptions as OptionsInput<ParamListBase, object> | undefined,
      ...screen.groupOptions,
      screen.options,
      store.override(route.key),
    ];
    const options = resolveOptions<Options>(inputs, route, navigation, theme);
    // The route's own (its group's, its screen's, setOptions; not the navigator's screenOptions, where theme defaults
    // live): a host that answers for the route reads explicit requests from these.
    const ownOptions = resolveOptions<Options>(
      [...screen.groupOptions, screen.options, store.override(route.key)],
      route,
      navigation,
      theme,
    );
    const optionsIn = (scope: Astryx): Options => {
      if (scope === theme) {
        return options;
      }
      try {
        return resolveOptions<Options>(inputs, route, navigation, scope);
      } catch {
        return options;
      }
    };
    const layout =
      screen.layout ??
      (props.screenLayout as
        | ((
            args: ScreenLayoutArgs<ParamListBase, object>,
          ) => React.ReactElement)
        | undefined);
    const withContexts = (node: React.ReactNode): React.ReactElement => (
      <NavigatorKeyContext.Provider value={state.key}>
        <NavigationContext.Provider value={navigation}>
          <RouteContext.Provider value={route}>
            <ScreenScrollSource routeKey={route.key}>
              <ScreenFocusBridge routeKey={route.key}>
                <>{node}</>
              </ScreenFocusBridge>
            </ScreenScrollSource>
          </RouteContext.Provider>
        </NavigationContext.Provider>
      </NavigatorKeyContext.Provider>
    );
    const overrideOptions = store.override(route.key) as Options | undefined;
    descriptors[route.key] = {
      route,
      navigation: navigation as NavigationProp<ParamListBase, Options>,
      options,
      ownOptions,
      optionsIn,
      ...(overrideOptions !== undefined ? {overrideOptions} : null),
      render: () => {
        const scene = (
          <SceneView
            route={route}
            navigation={navigation}
            navigatorKey={state.key}
            component={screen.component}
            getComponent={screen.getComponent}
            renderChildren={screen.renderChildren}
            childContext={childContext}
          />
        );
        // A screen layout is its screen's: hooks inside it (useRoute, useIsFocused, useNavigation) read this route.
        return layout
          ? withContexts(layout({route, navigation, options, children: scene}))
          : scene;
      },
      withContexts,
    };
  }

  // Resolved options for the ref's getCurrentOptions.
  useLayoutEffect(() => {
    for (const [key, descriptor] of Object.entries(descriptors)) {
      store.setOptions(key, descriptor.options);
    }
  });

  // Screen listeners: the navigator's `screenListeners` and each screen's `listeners`, both called. Resubscribes when
  // routes or the inputs change (inline inputs: every render).
  const routes = state.routes;
  const screenListeners = props.screenListeners;
  useEffect(() => {
    const unsubscribers: Array<() => void> = [];
    for (const route of routes) {
      const navigation = store.cachedNavigation(route.key);
      if (!navigation) {
        continue;
      }
      for (const input of [
        screenListeners as ListenersInput<ParamListBase> | undefined,
        screens.find(s => s.name === route.name)?.listeners,
      ]) {
        for (const [type, listener] of Object.entries(
          resolveListeners(input, route, navigation),
        )) {
          if (typeof listener === 'function') {
            unsubscribers.push(
              store.addListener(
                route.key,
                type,
                listener as (event: unknown) => void,
              ),
            );
          }
        }
      }
    }
    return () => unsubscribers.forEach(unsubscribe => unsubscribe());
  }, [store, routes, screens, screenListeners]);

  const screenOptionsInput = props.screenOptions as
    OptionsInput<ParamListBase, object> | undefined;
  const optionsNow = (
    descriptor: Descriptor<Options>,
    scope: Astryx = theme,
  ): Options => {
    const screen = screenByName.get(descriptor.route.name);
    if (!screen) {
      return descriptor.options;
    }
    try {
      return resolveOptions<Options>(
        [
          screenOptionsInput,
          ...screen.groupOptions,
          screen.options,
          descriptor.overrideOptions as
            OptionsInput<ParamListBase, object> | undefined,
        ],
        descriptor.route,
        descriptor.navigation as NavigationProp<ParamListBase>,
        scope,
      );
    } catch {
      return descriptor.options;
    }
  };
  return {
    state,
    descriptors,
    store,
    ownerVersion,
    optionsNow,
    dispatch: action => store.dispatch(action, state.key),
    emit: (routeKey, type, data) => store.emit(routeKey, type, data),
  };
}
