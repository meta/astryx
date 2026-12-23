// Copyright (c) Meta Platforms, Inc. and affiliates.
/**
 * Android back: the root takes the hardware back press after every registered consumer (the library's
 * overlays and `useBackHandler`; the library-root BackRegistry orders them) and goes back from the focused navigator;
 * when nothing can go back it lets the system finish (the app moves to the background). A root nested in another
 * root's screen only answers while that screen is focused. `useBackEnabled(canPop)` is what a native stack publishes
 * as `backEnabled`: `canPop` and no registered consumer. Each root also tells the registry whether it can go back
 * (guards counted as going back), which keeps the Android shell's root back gate on (BackRegistry).
 */
import {useEffect, useSyncExternalStore} from 'react';
import {BackRegistry, rootsChanged} from '../../platform/backRegistry';
import {CommonActions} from '../router/actions';
import {isNavigatorState, isRouteFocused} from '../router/tree';
import type {NavigationStore} from './store';

export function useAndroidBack(
  store: NavigationStore,
  outer: {store: NavigationStore; routeKey: string} | undefined,
  depth: number,
  enabled: boolean,
): void {
  useEffect(() => {
    if (!enabled) {
      return undefined;
    }
    /** A root nested in another root's screen answers only while that screen is focused. */
    const active = (): boolean => {
      if (!outer) {
        return true;
      }
      const tree = outer.store.getTree();
      return isNavigatorState(tree) && isRouteFocused(tree, outer.routeKey);
    };
    // Whether a back would go back now. `wouldHandle` ignores usePreventRemove guards on purpose: a removal a guard
    // holds still counts, so the root back gate stays on and back reaches the guard instead of leaving the app.
    const canGoBack = (): boolean =>
      active() && store.wouldHandle(CommonActions.goBack(), undefined, true);
    // Through the registry (the one BackHandler subscriber): after every consumer, innermost roots first.
    const removeRoot = BackRegistry.addRoot(
      () => {
        if (!canGoBack()) {
          return false;
        }
        store.dispatch(CommonActions.goBack());
        return true;
      },
      depth,
      canGoBack,
    );
    // The gate follows the state (every commit) and, for a nested root, its outer screen's focus.
    const offState = store.subscribe(rootsChanged);
    const offOuter = outer ? outer.store.subscribe(rootsChanged) : undefined;
    rootsChanged();
    return () => {
      offState();
      offOuter?.();
      removeRoot();
    };
  }, [store, outer, depth, enabled]);
}

/** `backEnabled` for a native stack: it can pop and no back consumer is registered. */
export function useBackEnabled(canPop: boolean): boolean {
  const consumers = useSyncExternalStore(
    BackRegistry.subscribe,
    BackRegistry.size,
    BackRegistry.size,
  );
  return canPop && consumers === 0;
}
