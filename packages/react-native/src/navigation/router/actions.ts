// Copyright (c) Meta Platforms, Inc. and affiliates.
/**
 * Action creators: the familiar `CommonActions`, `StackActions` and `TabActions` shapes, so app code that
 * builds actions migrates by import swap. Every action is plain data.
 */
import type {
  NavigationAction,
  PartialNavigatorState,
  RouteParams,
  NavigatorState,
} from './types';

export type NavigateOptions = Readonly<{
  /** Merge the params into the existing route's instead of replacing them. */
  merge?: boolean;
  /** Stacks: go back to an existing route of that name (by key/id) instead of moving it to the top. */
  pop?: boolean;
}>;

export type NavigatePayload = Readonly<{
  name: string;
  key?: string;
  params?: RouteParams;
  path?: string;
  merge?: boolean;
  pop?: boolean;
}>;

export type NavigateAction = Readonly<{
  type: 'NAVIGATE';
  payload: NavigatePayload;
  source?: string;
  target?: string;
}>;

function navigate(
  name: string,
  params?: RouteParams,
  options?: NavigateOptions,
): NavigateAction;
function navigate(route: NavigatePayload): NavigateAction;
function navigate(
  nameOrRoute: string | NavigatePayload,
  params?: RouteParams,
  options?: NavigateOptions,
): NavigateAction {
  if (typeof nameOrRoute === 'string') {
    return {
      type: 'NAVIGATE',
      payload: {
        name: nameOrRoute,
        ...(params !== undefined ? {params} : null),
        ...options,
      },
    };
  }
  return {type: 'NAVIGATE', payload: nameOrRoute};
}

export const CommonActions = {
  navigate,
  goBack: (): NavigationAction => ({type: 'GO_BACK'}),
  /** Replaces the navigator's state; partial state (no keys) is rehydrated. */
  reset: (state: PartialNavigatorState | NavigatorState): NavigationAction => ({
    type: 'RESET',
    payload: state,
  }),
  /** Merges params into the source route's (or the focused route's). */
  setParams: (params: object): NavigationAction => ({
    type: 'SET_PARAMS',
    payload: {params},
  }),
  /** Replaces the source route's params. */
  replaceParams: (params: object): NavigationAction => ({
    type: 'REPLACE_PARAMS',
    payload: {params},
  }),
} as const;

/** @experimental In `./unstable/navigation` until the web's `NavigationStack` leaves Lab; may change in any release. */
export const StackActions = {
  push: (name: string, params?: RouteParams): NavigationAction => ({
    type: 'PUSH',
    payload: {name, ...(params !== undefined ? {params} : null)},
  }),
  pop: (count = 1): NavigationAction => ({type: 'POP', payload: {count}}),
  popToTop: (): NavigationAction => ({type: 'POP_TO_TOP'}),
  popTo: (
    name: string,
    params?: RouteParams,
    options?: {merge?: boolean; key?: string},
  ): NavigationAction => ({
    type: 'POP_TO',
    payload: {name, ...(params !== undefined ? {params} : null), ...options},
  }),
  replace: (name: string, params?: RouteParams): NavigationAction => ({
    type: 'REPLACE',
    payload: {name, ...(params !== undefined ? {params} : null)},
  }),
} as const;

export const TabActions = {
  jumpTo: (name: string, params?: RouteParams): NavigationAction => ({
    type: 'JUMP_TO',
    payload: {name, ...(params !== undefined ? {params} : null)},
  }),
} as const;

/** Internal: the stack host reported that UIKit/FragmentManager already removed these routes (native pops). */
export const NATIVE_POP = 'ASTRYX_NATIVE_POP';
export function nativePop(
  keys: readonly string[],
  target: string,
): NavigationAction {
  return {type: NATIVE_POP, payload: {keys: [...keys]}, target};
}
