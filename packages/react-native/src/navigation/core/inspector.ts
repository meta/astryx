// Copyright (c) Meta Platforms, Inc. and affiliates.
/**
 * Development inspector: the root's state tree as JSON and the actions dispatched while the inspector is open
 * (handled or not), for the example app's dev menu. The action log exists only while some inspector is mounted.
 * `routerState` is the public router state snapshot (routerState.ts) — what host-facing views of the inspector read
 * (consumer declaration: contracts/consumers/inspector.json).
 */
import {useContext, useEffect, useSyncExternalStore} from 'react';
import {isNavigatorState} from '../router/tree';
import type {NavigationAction, NavigatorState} from '../router/types';
import {RootContext} from './contexts';
import {useRouterState} from '../routerState';
import type {RouterStateSnapshot} from '../routerState';

export type NavigationInspection = {
  state: NavigatorState | undefined;
  /** The root's public router state snapshot (published on commits). */
  routerState: RouterStateSnapshot | undefined;
  actions: ReadonlyArray<{
    action: NavigationAction;
    handled: boolean;
    at: number;
  }>;
  clear(): void;
};

export function useNavigationInspector(): NavigationInspection {
  const root = useContext(RootContext);
  if (!root) {
    throw new Error(
      'useNavigationInspector must be called inside a NavigationRoot.',
    );
  }
  const {store} = root;
  useEffect(() => store.openInspector(), [store]);
  // The tree (commits) and the action log (its own channel: logging re-renders no navigator).
  useSyncExternalStore(store.subscribe, store.getVersion, store.getVersion);
  useSyncExternalStore(
    store.subscribeInspector,
    store.getInspectorVersion,
    store.getInspectorVersion,
  );
  const routerState = useRouterState();
  const tree = store.getTree();
  return {
    state: isNavigatorState(tree) ? tree : undefined,
    routerState,
    actions: store.inspectedActions(),
    clear: () => store.clearInspectedActions(),
  };
}
