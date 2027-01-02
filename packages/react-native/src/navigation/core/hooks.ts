// Copyright (c) Meta Platforms, Inc. and affiliates.
/** Screen hooks: the familiar names, our implementations. */
import React, {
  useContext,
  useEffect,
  useInsertionEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from 'react';
import {isScrollTargetFed} from '../chrome/scrollTarget';
import {cancelRevealSettle, revealViewKey} from '../../internal/revealAbove';
import {findPath, isNavigatorState, isRouteFocused} from '../router/tree';
import type {
  NavigationAction,
  NavigatorState,
  ParamListBase,
  Route,
} from '../router/types';
import {
  NavigationContext,
  NavigatorKeyContext,
  RootContext,
  RouteContext,
} from './contexts';
import type {PreventGuard} from './store';
import type {NavigationProp, RootParamList, RouteProp} from './types';

/** useScrollToTop's warning about a missing scroll target under the system tab bar: once per app. */
let warnedUnfed = false;

/** The screen's navigation; outside any screen (inside `NavigationRoot`), navigation that acts on the focused navigator. */
export function useNavigation<
  T extends NavigationProp<any> = NavigationProp<RootParamList>,
>(): T {
  const navigation = useContext(NavigationContext);
  const root = useContext(RootContext);
  if (navigation) {
    return navigation as unknown as T;
  }
  if (root) {
    return root.rootNavigation as unknown as T;
  }
  throw new Error(
    "useNavigation must be called inside a screen or a NavigationRoot (is the component outside the app's NavigationRoot?).",
  );
}

export function useRoute<
  T extends RouteProp<any, any> = RouteProp<ParamListBase>,
>(): T {
  const route = useContext(RouteContext);
  if (!route) {
    throw new Error('useRoute must be called inside a screen.');
  }
  return route as unknown as T;
}

/**
 * `useNavigation` that answers `null` instead of throwing where there is no navigation: outside every NavigationRoot
 * (a component shared with a screen-less tree — a modal's content, a namespaced runtime's page, a test). Inside a screen: that
 * screen's navigation; inside a NavigationRoot but outside a screen: the root's, as `useNavigation`.
 */
export function useOptionalNavigation<
  T extends NavigationProp<any> = NavigationProp<RootParamList>,
>(): T | null {
  const navigation = useContext(NavigationContext);
  const root = useContext(RootContext);
  if (navigation) {
    return navigation as unknown as T;
  }
  if (root) {
    return root.rootNavigation as unknown as T;
  }
  return null;
}

/** `useRoute` that answers `null` outside a screen instead of throwing. */
export function useOptionalRoute<
  T extends RouteProp<any, any> = RouteProp<ParamListBase>,
>(): T | null {
  const route = useContext(RouteContext);
  return route ? (route as unknown as T) : null;
}

function useScreenStore() {
  const root = useContext(RootContext);
  const route = useContext(RouteContext);
  if (!root || !route) {
    throw new Error('This hook must be called inside a screen.');
  }
  return {store: root.store, route};
}

/** Whether this screen is focused (re-renders on focus and blur). */
export function useIsFocused(): boolean {
  const {store, route} = useScreenStore();
  const read = () => {
    const tree = store.getTree();
    return isNavigatorState(tree) ? isRouteFocused(tree, route.key) : false;
  };
  return useSyncExternalStore(store.subscribe, read, read);
}

/**
 * Runs `effect` while the screen is focused: on focus (and on mount when focused), cleaning up on blur and unmount.
 * Pass a memoised callback (`useCallback`), as the effect re-runs when its identity changes.
 */
export function useFocusEffect(
  effect: () => undefined | void | (() => void),
): void {
  const navigation = useNavigation();
  useEffect(() => {
    let focused = false;
    let cleanup: undefined | void | (() => void);
    const run = () => {
      const result = effect();
      if (result !== undefined && typeof result !== 'function' && __DEV__) {
        console.warn(
          'useFocusEffect: the effect must return nothing or a cleanup function (wrap async work inside it).',
        );
      }
      return typeof result === 'function' ? result : undefined;
    };
    if (navigation.isFocused()) {
      cleanup = run();
      focused = true;
    }
    const offFocus = navigation.addListener('focus', () => {
      if (focused) {
        return;
      }
      cleanup?.();
      cleanup = run();
      focused = true;
    });
    const offBlur = navigation.addListener('blur', () => {
      cleanup?.();
      cleanup = undefined;
      focused = false;
    });
    return () => {
      cleanup?.();
      offFocus();
      offBlur();
    };
  }, [effect, navigation]);
}

/**
 * The one removal veto. While `preventRemove` is true, every removal of this screen — the back
 * button, VoiceOver escape, Android back and JS (goBack, pop, reset, replace) — calls `onPrevented({data: {action}})`
 * instead (dispatch `data.action` to go ahead), and the host turns the back swipe off ahead of time, so the outcome
 * never depends on the trigger. Native pops that already happened are not vetoed. With several hooks on one screen, the
 * most recently mounted one whose `preventRemove` is on is asked. A covered screen (hidden off iOS) can be asked too:
 * confirm with a system Alert or a root-owned sheet, as a dialog drawn inside a hidden screen does not show.
 */
export function usePreventRemove(
  preventRemove: boolean,
  onPrevented: (event: {data: {action: NavigationAction}}) => void,
): void {
  const {store, route} = useScreenStore();
  const [guard] = useState<PreventGuard>(() => ({prevent: false, onPrevented}));
  // The guard follows every commit through insertion effects: they also run while the screen renders under
  // <Activity mode="hidden"> (layout and passive effects pause there), and their cleanup runs when the component
  // unmounts there. A hidden screen whose `preventRemove` turns false, or whose guarding component goes, no longer
  // holds a pop to the root, a link that replaces the stack or a multi-level back; one still on keeps holding them.
  // React-upgrade check: Activity's insertion-effect behaviour is not a documented contract, so on every React bump
  // the red-proof tests in navigation.test.tsx (a hidden guard turned off; a hidden guard's component unmounted) must pass.
  useInsertionEffect(() => {
    const detach = store.attachGuard(route.key, guard);
    store.syncPreventedSoon(route.key);
    return () => {
      detach();
      store.syncPreventedSoon(route.key);
    };
  }, [store, route.key, guard]);
  useInsertionEffect(() => {
    const changed = guard.prevent !== preventRemove;
    guard.prevent = preventRemove;
    guard.onPrevented = onPrevented;
    // A route back under the same key while this component stayed mounted (a reset during its exit animation).
    const readded = store.keepGuard(route.key, guard);
    // Hidden screens run no passive effects: the stack still hears of the change (popToRootEnabled), after the commit.
    if (changed || readded) {
      store.syncPreventedSoon(route.key);
    }
  });
  // Re-render the stack (canPop, the back swipe, popToRootEnabled) when a visible screen's guard turns on or off, mounts
  // or unmounts, and when a hidden screen is shown again. Insertion effects may not schedule updates themselves.
  useEffect(() => {
    store.syncPrevented(route.key);
    return () => store.syncPrevented(route.key);
  }, [store, route.key, preventRemove]);
}

/** A value selected from the state of the navigator rendering this screen (re-renders when it changes). */
export function useNavigationState<T>(
  selector: (state: NavigatorState) => T,
): T {
  const root = useContext(RootContext);
  const navigatorKey = useContext(NavigatorKeyContext);
  const navigation = useContext(NavigationContext);
  if (!root || navigatorKey === null || !navigation) {
    throw new Error('useNavigationState must be called inside a screen.');
  }
  const read = () => {
    const tree = root.store.getTree();
    const path = isNavigatorState(tree)
      ? findPath(tree, navigatorKey)
      : undefined;
    return path?.[path.length - 1] ?? navigation.getState();
  };
  const state = useSyncExternalStore(root.store.subscribe, read, read);
  return useMemo(() => selector(state), [selector, state]);
}

type ScrollableRef =
  | {scrollToTop(): void}
  | {scrollTo(options: {x?: number; y?: number; animated?: boolean}): void}
  | {scrollToOffset(options: {offset: number; animated?: boolean}): void}
  | {
      scrollResponderScrollTo(options: {
        x?: number;
        y?: number;
        animated?: boolean;
      }): void;
    }
  | {getScrollResponder(): unknown};

function scrollToTop(target: unknown): void {
  if (!target || typeof target !== 'object') {
    return;
  }
  const node = target as Record<string, unknown>;
  if (typeof node.scrollToTop === 'function') {
    (node.scrollToTop as () => void)();
  } else if (typeof node.scrollTo === 'function') {
    (node.scrollTo as (o: object) => void)({x: 0, y: 0, animated: true});
  } else if (typeof node.scrollToOffset === 'function') {
    (node.scrollToOffset as (o: object) => void)({offset: 0, animated: true});
  } else if (typeof node.scrollResponderScrollTo === 'function') {
    (node.scrollResponderScrollTo as (o: object) => void)({
      x: 0,
      y: 0,
      animated: true,
    });
  } else if (typeof node.getScrollResponder === 'function') {
    scrollToTop((node.getScrollResponder as () => unknown)());
  }
}

/**
 * Scrolls `ref` to the top when the user taps the tab that is already selected and this screen is the first in its
 * stack (or directly in the tab), for drawn tabs. Under the system tab bar it does nothing: the bar scrolls the
 * screen's scroll target (`ScreenScroll` / `useScreenScrollProps` carry it) natively. Pass a ref to a ScrollView,
 * FlatList, SectionList or anything with `scrollToTop`.
 */
export function useScrollToTop(
  ref: React.RefObject<ScrollableRef | null>,
): void {
  const root = useContext(RootContext);
  const route = useContext(RouteContext);
  if (!root || !route) {
    throw new Error('useScrollToTop must be called inside a screen.');
  }
  const {store} = root;
  useEffect(() => {
    const tree = store.getTree();
    if (!isNavigatorState(tree)) {
      return undefined;
    }
    // The tab route above this screen, and whether this screen is the first route on the way down to it.
    const found = tabAbove(tree, route.key);
    if (!found) {
      return undefined;
    }
    return store.addListener(found.tabKey, 'tabPress', () => {
      const latest = store.getTree();
      if (!isNavigatorState(latest)) {
        return;
      }
      const again = tabAbove(latest, route.key);
      const tab = again
        ? (store.optionsOf(again.tabKey) as
            {tabBarRepeatedPressBehavior?: string} | undefined)
        : undefined;
      if (tab?.tabBarRepeatedPressBehavior === 'none') {
        return;
      }
      // The system tab bar scrolls the re-selected tab's scroll target to the top itself — which
      // needs the screen's scroll view on the target (ScreenScroll / useScreenScrollProps).
      if (again && store.isSystemTabs(again.tabsKey)) {
        if (__DEV__ && !warnedUnfed && !isScrollTargetFed(route.key)) {
          warnedUnfed = true;
          console.warn(
            "Navigation: useScrollToTop does nothing under the system tab bar — the bar scrolls the screen's scroll target itself. Use ScreenScroll or useScreenScrollProps on the screen's main scroll view so it has one.",
          );
        }
        return;
      }
      // Only a screen at the root of its tab, and on screen (a pushed screen above it means the tab press pops first).
      if (!again || !again.isFirst || !isRouteFocused(latest, route.key)) {
        return;
      }
      const tabs = findPath(latest, again.tabsKey);
      const node = tabs?.[tabs.length - 1];
      const tabFocused = node
        ? node.routes[node.index]?.key === again.tabKey
        : false;
      if (!tabFocused) {
        return;
      }
      // After the tab's own handling of the press in this frame. The page scrolls itself, so a pending reveal check
      // (internal/revealAbove) stands down.
      requestAnimationFrame(() => {
        cancelRevealSettle(revealViewKey(ref.current));
        scrollToTop(ref.current);
      });
    });
  }, [store, route.key, ref]);
}

/** Walks up from `routeKey` to the nearest tabs navigator: the tab route, and whether each step down is the first route. */
function tabAbove(
  tree: NavigatorState,
  routeKey: string,
): {tabKey: string; tabsKey: string; isFirst: boolean} | undefined {
  const trail: Array<{state: NavigatorState; route: Route}> = [];
  const walk = (state: NavigatorState): boolean => {
    for (const route of state.routes) {
      trail.push({state, route});
      if (route.key === routeKey) {
        return true;
      }
      if (isNavigatorState(route.state) && walk(route.state)) {
        return true;
      }
      trail.pop();
    }
    return false;
  };
  if (!walk(tree)) {
    return undefined;
  }
  let isFirst = true;
  for (let i = trail.length - 1; i >= 0; i -= 1) {
    const {state, route} = trail[i]!;
    if (state.type === 'tabs') {
      return {tabKey: route.key, tabsKey: state.key, isFirst};
    }
    if (state.routes[0]?.key !== route.key) {
      isFirst = false;
    }
  }
  return undefined;
}
