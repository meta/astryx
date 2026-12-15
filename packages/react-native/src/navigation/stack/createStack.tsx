// Copyright (c) Meta Platforms, Inc. and affiliates.
/**
 * `createStack<ParamList>()`: `{Navigator, Screen, Group}` over `stackRouter`, rendered through the platform's
 * native stack host (`AstryxStackHost`). `render` is a Navigator prop: `system` shows the native bar
 * from the options; `drawn` hides it and places each screen's `header`. Without the `navigation` capability in the
 * binary the navigator throws at first render, naming the config line.
 */
import React, {useContext, useEffect} from 'react';
import {StackActions} from '../router/actions';
import {stackRouter} from '../router/stackRouter';
import {
  collectRoutes,
  findNavigatorOfRoute,
  isNavigatorState,
  isRouteFocused,
  popability,
} from '../router/tree';
import type {ParamListBase} from '../router/types';
import {RouteContext} from '../core/contexts';
import {Group, Screen} from '../core/screens';
import type {
  GroupProps,
  NavigatorCommonProps,
  ScreenConfigProps,
} from '../core/types';
import {useNavigator} from '../core/useNavigator';
import {stackHostViews} from '../../../platform/src/navigation/hostViews';
import {navigationHostsHint} from '../core/linkHint';
import {HostUnavailable, showsUnavailableHost} from '../core/hostsUnavailable';
import {StackHostView} from './StackHostView';
import type {StackOptions} from './options';
import {resolveRender} from '../core/render';
import type {NavigatorRender} from '../core/render';

/** @experimental In `./unstable/navigation` until the web's `NavigationStack` leaves Lab; may change in any release. */
export type StackNavigatorProps<ParamList extends ParamListBase> =
  NavigatorCommonProps<ParamList, StackOptions> & {
    /** `system`: the platform's navigation bar; `drawn`: no native bar, screens draw theirs (`header`). Default from the theme. */
    render?: NavigatorRender;
  };

/** @experimental In `./unstable/navigation` until the web's `NavigationStack` leaves Lab; may change in any release. */
export type StackNavigatorSet<ParamList extends ParamListBase> = {
  Navigator: (props: StackNavigatorProps<ParamList>) => React.JSX.Element;
  Screen: <Name extends keyof ParamList & string>(
    props: ScreenConfigProps<ParamList, Name, StackOptions>,
  ) => null;
  Group: (props: GroupProps<ParamList, StackOptions>) => null;
};

function StackNavigator(
  props: StackNavigatorProps<ParamListBase>,
): React.JSX.Element {
  // Capability rule: the stack needs the platform's native stack host in both render modes. In a Preview project whose
  // host serves none (Android Preview today) the project shows a message naming it; elsewhere it is the app's config.
  const views = stackHostViews();
  if (!views) {
    if (showsUnavailableHost()) {
      return <HostUnavailable navigator="stack" />;
    }
    throw new Error(`createStack: ${navigationHostsHint()}.`);
  }
  return <StackNavigatorWithHost {...props} views={views} />;
}

function StackNavigatorWithHost({
  views,
  ...props
}: StackNavigatorProps<ParamListBase> & {
  views: NonNullable<ReturnType<typeof stackHostViews>>;
}): React.JSX.Element {
  const core = useNavigator<ParamListBase, StackOptions>(stackRouter, props);
  const {state, descriptors, store} = core;
  const parentRoute = useContext(RouteContext);

  // Pop-ability for the host: recomputed on every render — the navigator renders on its own state changes and when a
  // guard in or under it toggles (the store notifies the guard's navigator and every navigator above it).
  const {canPop, swipeEnabled} = popability(
    state,
    store.isPrevented,
    route => descriptors[route.key]?.options.gestureEnabled !== false,
  );
  // A native pop-to-root on tab re-selection is allowed only while nothing above the root (or inside it) is guarded.
  const popToRootEnabled = !state.routes
    .slice(1)
    .some(
      route =>
        store.isPrevented(route.key) ||
        [
          ...collectRoutes(
            isNavigatorState(route.state) ? route.state : undefined,
          ).keys(),
        ].some(store.isPrevented),
    );

  // Re-selecting the tab that holds this stack pops it to its root (only this branch): drawn tabs pop here;
  // the system tabs host pops natively when popToRootEnabled, else reports onBackPrevented {source: 'reselect'}.
  const stateKey = state.key;
  const depth = state.index;
  useEffect(() => {
    if (!parentRoute) {
      return undefined;
    }
    return store.addListener(parentRoute.key, 'tabPress', () => {
      const tree = store.getTree();
      // Under the system tab bar the native host pops a re-selected tab's stack to its root itself (the pop reaches the
      // router as a native pop); JavaScript pops only for drawn tabs.
      const tabs = tree
        ? findNavigatorOfRoute(tree, parentRoute.key)
        : undefined;
      if (tabs && store.isSystemTabs(tabs.key)) {
        return;
      }
      const tab = store.optionsOf(parentRoute.key) as
        {tabBarRepeatedPressBehavior?: string} | undefined;
      if (tab?.tabBarRepeatedPressBehavior === 'none') {
        return;
      }
      if (tree && isRouteFocused(tree, parentRoute.key) && depth > 0) {
        store.dispatch({...StackActions.popToTop(), target: stateKey});
      }
    });
  }, [store, parentRoute, stateKey, depth]);

  return (
    <StackHostView
      views={views}
      store={store}
      render={resolveRender(props.render)}
      defaultChrome={props.render === undefined}
      state={state}
      descriptors={descriptors}
      canPop={canPop}
      swipeEnabled={swipeEnabled}
      popToRootEnabled={popToRootEnabled}
      isPrevented={store.isPrevented}
      ownerVersion={core.ownerVersion}
      emit={core.emit}
      dispatch={core.dispatch}
      optionsNow={core.optionsNow}
    />
  );
}

/** @experimental In `./unstable/navigation` until the web's `NavigationStack` leaves Lab; may change in any release. */
export function createStack<
  ParamList extends ParamListBase = ParamListBase,
>(): StackNavigatorSet<ParamList> {
  return {
    Navigator:
      StackNavigator as unknown as StackNavigatorSet<ParamList>['Navigator'],
    Screen: Screen as unknown as StackNavigatorSet<ParamList>['Screen'],
    Group: Group as unknown as StackNavigatorSet<ParamList>['Group'],
  };
}
