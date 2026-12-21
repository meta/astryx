// Copyright (c) Meta Platforms, Inc. and affiliates.
/**
 * `createNavigationRef()`: navigate from outside React (pass it as `NavigationRoot`'s `ref`). Its methods are
 * safe before the root mounts: reads return undefined/false and actions warn in development.
 */
import type {
  NavigationAction,
  NavigatorState,
  ParamListBase,
  PartialNavigatorState,
  Route,
} from '../router/types';
import type {NavigationRootHandle} from './NavigationRoot';
import type {RouterStateListener} from '../routerState';
import type {NavigateArgs, RootParamList} from './types';

export type NavigationRef<ParamList extends ParamListBase = RootParamList> =
  NavigationRootHandle<ParamList> & {
    current: NavigationRootHandle<ParamList> | null;
  };

export function createNavigationRef<
  ParamList extends ParamListBase = RootParamList,
>(): NavigationRef<ParamList> {
  const ref = {current: null as NavigationRootHandle<ParamList> | null};
  const act = (
    name: string,
    run: (handle: NavigationRootHandle<ParamList>) => void,
  ) => {
    if (ref.current) {
      run(ref.current);
    } else if (__DEV__) {
      console.warn(
        `Navigation: ${name} was called before the NavigationRoot mounted.`,
      );
    }
  };
  return Object.assign(ref, {
    isReady: () => ref.current?.isReady() ?? false,
    // Router state API: undefined / no-op / false until the root mounts (a subscription made earlier is not kept).
    getRouterState: () => ref.current?.getRouterState(),
    subscribeRouterState: (listener: RouterStateListener) => {
      if (ref.current) {
        return ref.current.subscribeRouterState(listener);
      }
      if (__DEV__) {
        console.warn(
          'Navigation: subscribeRouterState was called before the NavigationRoot mounted; use the module function subscribeRouterState to follow the host root from any time.',
        );
      }
      return () => {};
    },
    navigateToPath: (pathOrURL: string) =>
      ref.current?.navigateToPath(pathOrURL) ?? false,
    canOpenPath: (path: string) => ref.current?.canOpenPath(path) ?? false,
    dispatch: (action: NavigationAction) =>
      act('dispatch', handle => handle.dispatch(action)),
    navigate: <Name extends keyof ParamList>(
      ...args: NavigateArgs<ParamList, Name>
    ) =>
      act('navigate', handle =>
        (handle.navigate as (...rest: unknown[]) => void)(...args),
      ),
    goBack: () => act('goBack', handle => handle.goBack()),
    canGoBack: () => ref.current?.canGoBack() ?? false,
    reset: (state: PartialNavigatorState | NavigatorState) =>
      act('reset', handle => handle.reset(state)),
    resetRoot: (state?: PartialNavigatorState | NavigatorState) =>
      act('resetRoot', handle => handle.resetRoot(state)),
    getRootState: (): NavigatorState | undefined => ref.current?.getRootState(),
    getState: (): NavigatorState | undefined => ref.current?.getState(),
    getCurrentRoute: (): Route | undefined => ref.current?.getCurrentRoute(),
    getCurrentOptions: (): object | undefined =>
      ref.current?.getCurrentOptions(),
    setParams: (params: object) =>
      act('setParams', handle => handle.setParams(params)),
    addListener: (type: 'state' | 'ready', listener: (data: never) => void) => {
      if (ref.current) {
        return (
          ref.current.addListener as (
            t: string,
            l: (data: never) => void,
          ) => () => void
        )(type, listener);
      }
      if (__DEV__) {
        console.warn(
          'Navigation: addListener was called before the NavigationRoot mounted.',
        );
      }
      return () => {};
    },
  }) as NavigationRef<ParamList>;
}
