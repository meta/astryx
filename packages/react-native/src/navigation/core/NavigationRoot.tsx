// Copyright (c) Meta Platforms, Inc. and affiliates.
/**
 * `NavigationRoot`: holds the state tree for every navigator below it, emits focus/blur after each change,
 * reports `onStateChange`/`onReady`, and answers the navigation ref; it also owns linking, persistence and Android
 * back. A root nested in another root's screen is isolated: its navigators never see the
 * outer screen, and the outer navigation is not reachable through it. No `theme` prop: navigators take every visual
 * from the Astryx theme.
 *
 * `getRootState`, `onStateChange` and `initialState` carry the bare state tree; the versioned envelope is only the
 * persistence wire format.
 */
import React, {
  useContext,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import {Linking} from 'react-native';
import {LinkProvider} from '../../Link/LinkProvider';
import {
  claimFirstContentReport,
  platformInitialURL,
} from '../../../platform/src/performance/launchHold';
import {
  LinkingContext,
  defaultGetInitialURL,
  defaultSubscribe,
  hrefTarget,
  openURLInStore,
  readURL,
  redactFragments,
  reportLinkError,
  warnUnmatchedInitialURL,
  withHostLinkPrefixes,
} from '../linking/linking';
import type {LinkingOptions} from '../linking/linking';
import {envelope, restore, storageOf} from '../persistence';
import type {PersistenceOptions} from '../persistence';
import {useAndroidBack} from './back';
import {CommonActions} from '../router/actions';
import {focusedChain, isNavigatorState} from '../router/tree';
import type {
  NavigationAction,
  NavigatorState,
  ParamListBase,
  PartialNavigatorState,
  Route,
  RouteParams,
} from '../router/types';
import {
  NavigationContext,
  NavigatorKeyContext,
  ParentNavigatorContext,
  RootContext,
  RouteContext,
} from './contexts';
import {createRootNavigation} from './navigationObject';
import {attachNavigationPerformance} from './performance';
import {NavigationStore} from './store';
import type {NavigateArgs, RootParamList} from './types';
import {performanceNow} from '../../platform/performance/marks';
import {RouterStatePublisher, registerRouterStateRoot} from '../routerState';
import type {RouterStateSource} from '../routerState';

export type NavigationRootHandle<
  ParamList extends ParamListBase = RootParamList,
> = RouterStateSource & {
  isReady(): boolean;
  dispatch(action: NavigationAction): void;
  navigate<Name extends keyof ParamList>(
    ...args: NavigateArgs<ParamList, Name>
  ): void;
  goBack(): void;
  canGoBack(): boolean;
  /** Resets the root navigator's state (keys kept or generated). */
  reset(state: PartialNavigatorState | NavigatorState): void;
  /** Replaces the whole tree; with no state, every navigator starts over from its initial route. */
  resetRoot(state?: PartialNavigatorState | NavigatorState): void;
  getRootState(): NavigatorState | undefined;
  /** Alias of getRootState. */
  getState(): NavigatorState | undefined;
  getCurrentRoute(): Route | undefined;
  getCurrentOptions(): object | undefined;
  setParams(params: object): void;
  addListener(
    type: 'state',
    listener: (data: {state: NavigatorState | undefined}) => void,
  ): () => void;
  addListener(type: 'ready', listener: () => void): () => void;
};

export type NavigationRootProps = {
  children?: React.ReactNode;
  /** A saved or built tree to start from (partial state is fine: keys are generated). */
  initialState?: PartialNavigatorState | NavigatorState;
  /** Every committed change after the first state. */
  onStateChange?: (state: NavigatorState | undefined) => void;
  /** Once the root navigator has its first state. */
  onReady?: () => void;
  /** An action no navigator handled (default: a development error). */
  onUnhandledAction?: (action: NavigationAction) => void;
  /**
   * Deep links and in-app hrefs. The initial URL wins over restored and initial state. A URL the config fails on (a
   * `parse` or override throws) opens nothing and goes to `linking.onLinkError`: launch then uses the restored or
   * initial state, never hangs on `fallback`.
   */
  linking?: LinkingOptions<RootParamList>;
  /** Save the state and restore it on the next cold start. */
  persistence?: PersistenceOptions;
  /** Rendered while the initial URL or the saved state is being read (default nothing). */
  fallback?: React.ReactNode;
  /** false: the root does not take Android's back press (default true). */
  handlesBack?: boolean;
  ref?: React.Ref<NavigationRootHandle<any>>;
};

export function createRootHandle(
  store: NavigationStore,
  isReady: () => boolean,
  routerState: RouterStateSource,
): NavigationRootHandle<ParamListBase> {
  const currentRoute = () => {
    const chain = focusedChain(store.getTree());
    return chain[chain.length - 1];
  };
  return {
    isReady,
    // The router state API (routerState.ts): the root's public, serialisable view for host UI.
    getRouterState: routerState.getRouterState,
    subscribeRouterState: routerState.subscribeRouterState,
    navigateToPath: routerState.navigateToPath,
    canOpenPath: routerState.canOpenPath,
    dispatch: action => {
      store.dispatch(action);
    },
    navigate: ((
      ...args: [string, RouteParams?, {merge?: boolean; pop?: boolean}?]
    ) => {
      store.dispatch(CommonActions.navigate(args[0], args[1], args[2]));
    }) as NavigationRootHandle<ParamListBase>['navigate'],
    goBack: () => {
      store.dispatch(CommonActions.goBack());
    },
    canGoBack: () => store.wouldHandle({type: 'GO_BACK'}, undefined, true),
    reset: state => {
      const tree = store.getTree();
      store.dispatch(
        tree
          ? {...CommonActions.reset(state), target: tree.key}
          : CommonActions.reset(state),
      );
    },
    resetRoot: state => store.replace(state as NavigatorState | undefined),
    getRootState: () => {
      const tree = store.getTree();
      return isNavigatorState(tree) ? tree : undefined;
    },
    getState: () => {
      const tree = store.getTree();
      return isNavigatorState(tree) ? tree : undefined;
    },
    getCurrentRoute: () => currentRoute(),
    getCurrentOptions: () => store.currentOptions(),
    setParams: params => {
      const route = currentRoute();
      if (route) {
        store.dispatch({...CommonActions.setParams(params), source: route.key});
      }
    },
    addListener: ((
      type: 'state' | 'ready',
      listener: (data: never) => void,
    ) => {
      let set = store.rootListeners.get(type);
      if (!set) {
        store.rootListeners.set(type, (set = new Set()));
      }
      const entry = listener as (data: unknown) => void;
      set.add(entry);
      return () => set.delete(entry);
    }) as NavigationRootHandle<ParamListBase>['addListener'],
  };
}

type Initial = {
  resolved: boolean;
  state: PartialNavigatorState | NavigatorState | undefined;
  /** A synchronous initial URL the config failed on: reported after mount (once, StrictMode's double render included). */
  failed?: {url: string; error: unknown};
};

/**
 * The first state: the initial URL's, else the saved one, else `initialState`; read before navigators mount. A URL the
 * config fails on counts as no URL (reported through `onLinkError`), so launch always resolves.
 */
function useInitialState(
  store: NavigationStore,
  initialState: NavigationRootProps['initialState'],
  linking: LinkingOptions<any> | undefined,
  persistence: PersistenceOptions | undefined,
): boolean {
  const [initial] = useState<Initial>(() => {
    // The router reports the app's first content (its first focused screen layout): the Android shell's launch window
    // waits for that instead of going at the root's first content (claimed before this render's views mount).
    claimFirstContentReport();
    const wantsURL = linking !== undefined && linking.enabled !== false;
    if (!wantsURL && !persistence) {
      return {resolved: true, state: initialState};
    }
    // A synchronous initial URL with no saved state to read needs no wait: the app's own getInitialURL when it answers
    // synchronously, else (the default linking) the launch URL the platform hands over synchronously (Android's
    // AstryxLaunch.initialURL: the URL Linking.getInitialURL() would resolve, or null for none), so the first commit
    // already shows the linked (or default) state instead of `fallback`. Where the platform cannot say (iOS, an older
    // binary, a Preview project) the default read stays asynchronous, below.
    if (wantsURL && !persistence) {
      let url: ReturnType<NonNullable<LinkingOptions['getInitialURL']>>;
      if (linking.getInitialURL) {
        try {
          url = linking.getInitialURL();
        } catch {
          // As the asynchronous read: a getInitialURL that throws means no initial URL.
          url = null;
        }
      } else {
        const launched = platformInitialURL();
        url = launched === undefined ? Promise.resolve(undefined) : launched;
      }
      if (url === null || url === undefined || typeof url === 'string') {
        if (url) {
          warnUnmatchedInitialURL(url, linking);
        }
        const read = url ? readURL(url, linking) : undefined;
        return {
          resolved: true,
          state: read?.state ?? initialState,
          ...(url && read?.error
            ? {failed: {url, error: read.error.value}}
            : null),
        };
      }
    }
    return {resolved: false, state: undefined};
  });
  const [resolved, setResolved] = useState(() => {
    if (initial.resolved && initial.state) {
      store.replace(initial.state as NavigatorState);
    }
    return initial.resolved;
  });
  const reportedInitial = useRef(false);
  useEffect(
    () => {
      if (!initial.failed || reportedInitial.current) {
        return;
      }
      reportedInitial.current = true;
      reportLinkError(initial.failed.url, initial.failed.error, linking);
      // The initial URL is read once.
    }, // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );
  useEffect(
    () => {
      if (resolved) {
        return undefined;
      }
      let cancelled = false;
      const wantsURL = linking !== undefined && linking.enabled !== false;
      // Bounded like restoring (default 1000 ms): a URL that never comes leaves the app to start without it.
      const bound = persistence?.timeoutMs ?? 1000;
      let raceTimer: ReturnType<typeof setTimeout> | undefined;
      const url = wantsURL
        ? Promise.race([
            Promise.resolve()
              .then(() => (linking.getInitialURL ?? defaultGetInitialURL)())
              .catch(() => null),
            new Promise<null>(resolve => {
              raceTimer = setTimeout(() => resolve(null), bound);
            }),
          ]).finally(() => clearTimeout(raceTimer))
        : Promise.resolve(null);
      const saved = persistence
        ? restore(persistence)
        : Promise.resolve(undefined);
      Promise.all([url, saved])
        .then(([initialURL, restored]) => {
          if (cancelled) {
            return;
          }
          if (initialURL && linking) {
            warnUnmatchedInitialURL(initialURL, linking);
          }
          const read =
            initialURL && linking ? readURL(initialURL, linking) : undefined;
          if (initialURL && read?.error) {
            reportLinkError(initialURL, read.error.value, linking);
          }
          const linked = read?.state;
          const state = linked ?? restored ?? initialState;
          store.restoring = !linked && restored !== undefined;
          if (state) {
            store.replace(state as NavigatorState);
          }
          setResolved(true);
        })
        .catch(error => {
          // Anything else that fails here still ends the wait: navigators start from their own initial routes.
          if (cancelled) {
            return;
          }
          if (__DEV__) {
            console.error(
              'Navigation: reading the initial state failed.',
              error,
            );
          }
          setResolved(true);
        });
      return () => {
        cancelled = true;
        clearTimeout(raceTimer);
      };
      // Read once, at mount.
    }, // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );
  return resolved;
}

export function NavigationRoot({
  children,
  initialState,
  onStateChange,
  onReady,
  onUnhandledAction,
  linking: ownLinking,
  persistence,
  fallback = null,
  handlesBack = true,
  ref,
}: NavigationRootProps): React.JSX.Element {
  // Inside an Astryx Preview project the host's own prefixes count too (`withHostLinkPrefixes`); standalone, the app's alone.
  const linking = useMemo(() => withHostLinkPrefixes(ownLinking), [ownLinking]);
  const outerRoot = useContext(RootContext);
  const outerRoute = useContext(RouteContext);
  const [store] = useState(() => new NavigationStore());
  // Performance marks (core/performance): the first render is where initial screens' first-content measures start.
  const [rootAt] = useState(performanceNow);
  useLayoutEffect(
    () => attachNavigationPerformance(store, rootAt),
    [store, rootAt],
  );
  const resolved = useInitialState(store, initialState, linking, persistence);
  // The tree's version: commits only (setOptions and prevent-remove notify their navigator, never the root). The root
  // re-renders without re-rendering its children (an unchanged element), then emits focus and reports below.
  const version = useSyncExternalStore(
    store.subscribe,
    store.getVersion,
    store.getVersion,
  );
  const ready = useRef(false);
  const callbacks = useRef({onReady, onStateChange, onUnhandledAction});
  useLayoutEffect(() => {
    callbacks.current = {onReady, onStateChange, onUnhandledAction};
    store.onStateChange = state => callbacks.current.onStateChange?.(state);
    store.onUnhandledAction = onUnhandledAction
      ? action => callbacks.current.onUnhandledAction?.(action)
      : undefined;
  });

  // Linking options as last rendered (later URLs, hrefs and the router state API read them).
  const linkingRef = useRef(linking);
  useLayoutEffect(() => {
    linkingRef.current = linking;
  });
  // The router state API: published after each committed tree change (afterCommit's root `state` report).
  const [routerState] = useState(
    () =>
      new RouterStatePublisher(
        store,
        () => linkingRef.current,
        () => store.wouldHandle({type: 'GO_BACK'}, undefined, true),
      ),
  );
  const handle = useMemo(
    () => createRootHandle(store, () => ready.current, routerState),
    [store, routerState],
  );
  useImperativeHandle(ref, () => handle, [handle]);
  const rootNavigation = useMemo(() => createRootNavigation(store), [store]);
  const depth = outerRoot ? outerRoot.depth + 1 : 0;
  const value = useMemo(
    () => ({store, rootNavigation, depth, routerState}),
    [store, rootNavigation, depth, routerState],
  );
  useEffect(() => routerState.attach(), [routerState]);
  // A host root candidate when outermost (module functions, the host seam); always reachable through its handle.
  useEffect(
    () => registerRouterStateRoot(routerState, handle, depth === 0),
    [routerState, handle, depth],
  );

  useEffect(
    () => {
      if (!resolved) {
        return;
      }
      store.settle();
      if (store.restoring) {
        store.restoring = false;
        if (store.restoreMismatch) {
          // The app's screens changed since the state was saved: start over (initialState, else each navigator's default).
          store.restoreMismatch = false;
          store.replace(initialState as NavigatorState | undefined);
          return;
        }
      }
      store.afterCommit();
      if (!ready.current && isNavigatorState(store.getTree())) {
        ready.current = true;
        callbacks.current.onReady?.();
        for (const listener of [...(store.rootListeners.get('ready') ?? [])]) {
          listener(undefined);
        }
      }
      // initialState is read once.
    }, // eslint-disable-next-line react-hooks/exhaustive-deps
    [store, version, resolved],
  );

  // Persistence: save each committed change (debounced), as the versioned envelope.
  const persistenceRef = useRef(persistence);
  useLayoutEffect(() => {
    persistenceRef.current = persistence;
  });
  useEffect(() => {
    if (!persistence) {
      return undefined;
    }
    let timer: ReturnType<typeof setTimeout> | undefined;
    const off = handle.addListener('state', () => {
      const options = persistenceRef.current;
      if (!options) {
        return;
      }
      if (timer !== undefined) {
        clearTimeout(timer);
      }
      timer = setTimeout(() => {
        timer = undefined;
        const tree = store.getTree();
        if (isNavigatorState(tree)) {
          Promise.resolve(
            storageOf(options).set(
              options.key,
              JSON.stringify(envelope(tree, Date.now(), store.lookup)),
            ),
          ).catch(() => undefined);
        }
      }, options.debounceMs ?? 300);
    });
    return () => {
      off();
      if (timer !== undefined) {
        clearTimeout(timer);
      }
    };
  }, [store, handle, persistence]);

  // Linking: later URLs open screens.
  const linkingEnabled = linking !== undefined && linking.enabled !== false;
  // Subscribed from mount: a URL that arrives while the initial state is still resolving is queued, then opened.
  const pendingURLs = useRef<string[]>([]);
  const resolvedRef = useRef(resolved);
  useEffect(() => {
    if (!linkingEnabled) {
      return undefined;
    }
    const subscribe = linkingRef.current?.subscribe ?? defaultSubscribe;
    const unsubscribe = subscribe(url => {
      const options = linkingRef.current;
      if (!resolvedRef.current) {
        pendingURLs.current.push(url);
      } else if (options) {
        openURLInStore(store, url, options);
      }
    });
    return typeof unsubscribe === 'function' ? unsubscribe : undefined;
  }, [store, linkingEnabled]);
  useEffect(() => {
    resolvedRef.current = resolved;
    if (!resolved) {
      return;
    }
    const queued = pendingURLs.current.splice(0);
    const options = linkingRef.current;
    if (options) {
      for (const url of queued) {
        openURLInStore(store, url, options);
      }
    }
  }, [store, resolved]);

  const outer = useMemo(
    () =>
      outerRoot && outerRoute
        ? {store: outerRoot.store, routeKey: outerRoute.key}
        : undefined,
    [outerRoot, outerRoute],
  );
  useAndroidBack(store, outer, depth, handlesBack && resolved);

  // Every Astryx href in the tree: in-app ones navigate through the linking config, others open with the system.
  const linkingValue = useMemo(() => ({options: linking}), [linking]);
  const openURL = useMemo(
    () => async (href: string) => {
      const options = linkingRef.current;
      if (options && openURLInStore(store, href, options)) {
        return;
      }
      if (options && hrefTarget(href, options.prefixes) === 'in-app') {
        // An in-app href no screen matches: say so (as useLinkTo does) instead of handing a bare path to the system.
        if (__DEV__) {
          console.error(
            `Navigation: no screen matches the link "${redactFragments(href)}" (check the linking config).`,
          );
        }
        return;
      }
      await Linking.openURL(href);
    },
    [store],
  );

  // Isolation: an outer root's screen contexts end here.
  const content = (
    <ParentNavigatorContext.Provider value={null}>
      <RouteContext.Provider value={null}>
        <NavigationContext.Provider value={null}>
          <NavigatorKeyContext.Provider value={null}>
            {resolved ? children : fallback}
          </NavigatorKeyContext.Provider>
        </NavigationContext.Provider>
      </RouteContext.Provider>
    </ParentNavigatorContext.Provider>
  );
  return (
    <RootContext.Provider value={value}>
      <LinkingContext.Provider value={linkingValue}>
        {linkingEnabled ? (
          <LinkProvider component={openURL}>{content}</LinkProvider>
        ) : (
          content
        )}
      </LinkingContext.Provider>
    </RootContext.Provider>
  );
}
