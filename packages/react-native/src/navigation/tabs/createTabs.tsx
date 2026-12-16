// Copyright (c) Meta Platforms, Inc. and affiliates.
/**
 * `createTabs<ParamList>()`: `{Navigator, Screen, Group}` over `tabsRouter`. `render` is a Navigator prop, default
 * from the theme:
 * - `render="drawn"`: the app draws the bar with the `tabBar` render prop (for example the library's `TabBar`); screens sit in
 *   a plain container. Needs no platform capability.
 * - `render="system"`: the platform's tab bar host (`AstryxTabsHost`); throws at first render without the
 *   `navigation` capability, naming the config line.
 * Only visited tabs render (`lazy: false` renders a tab up front); visited tabs are never hidden with `<Activity>` —
 * unfocused ones are laid out and drawn, just not shown or reachable.
 */
import React, {useEffect, useRef} from 'react';
import {StackActions} from '../router/actions';
import {tabsRouter} from '../router/tabsRouter';
import {isNavigatorState} from '../router/tree';
import type {BackBehavior, ParamListBase} from '../router/types';
import {Group, Screen} from '../core/screens';
import type {
  GroupProps,
  NavigatorCommonProps,
  ScreenConfigProps,
} from '../core/types';
import {useNavigator} from '../core/useNavigator';
import {tabsHostViews} from '../../../platform/src/navigation/hostViews';
import {navigationHostsHint} from '../core/linkHint';
import {HostUnavailable, showsUnavailableHost} from '../core/hostsUnavailable';
import {TabsHostView} from './TabsHostView';
import {TabsView} from './TabsView';
import {resolveRender} from '../core/render';
import type {NavigatorRender} from '../core/render';
import type {TabBarProps} from './TabsView';
import {renderDefaultDrawnTabBar} from '../chrome/drawnDefaults';
import type {TabsOptions} from './options';

export type TabsNavigatorProps<ParamList extends ParamListBase> =
  NavigatorCommonProps<ParamList, TabsOptions> & {
    /** `system`: the platform's tab bar; `drawn`: the app's `tabBar`. Default from the theme. */
    render?: NavigatorRender;
    /** Which tab back goes to (default `firstRoute`). */
    backBehavior?: BackBehavior;
    /** The drawn tab bar (`render="drawn"`), given the navigator's state, descriptors and navigation. */
    tabBar?: (props: TabBarProps) => React.ReactNode;
  };

export type TabsNavigatorSet<ParamList extends ParamListBase> = {
  Navigator: (props: TabsNavigatorProps<ParamList>) => React.JSX.Element;
  Screen: <Name extends keyof ParamList & string>(
    props: ScreenConfigProps<ParamList, Name, TabsOptions>,
  ) => null;
  Group: (props: GroupProps<ParamList, TabsOptions>) => null;
};

function TabsNavigator(
  props: TabsNavigatorProps<ParamListBase>,
): React.JSX.Element {
  const render = resolveRender(props.render);
  // Capability rule: system tabs need the platform's tab bar host; drawn tabs need nothing. In a Preview project whose
  // host serves none (Android Preview today) system tabs show a message naming it; elsewhere it is the app's config.
  const views = render === 'system' ? tabsHostViews() : null;
  if (render === 'system' && !views) {
    if (showsUnavailableHost()) {
      return <HostUnavailable navigator="tabs" />;
    }
    throw new Error(`createTabs (render="system"): ${navigationHostsHint()}.`);
  }
  return (
    <TabsNavigatorWithHost {...props} resolvedRender={render} views={views} />
  );
}

function TabsNavigatorWithHost({
  views,
  resolvedRender: render,
  ...props
}: TabsNavigatorProps<ParamListBase> & {
  resolvedRender: ReturnType<typeof resolveRender>;
  views: ReturnType<typeof tabsHostViews>;
}): React.JSX.Element {
  const core = useNavigator<ParamListBase, TabsOptions>(tabsRouter, props);
  const {state, descriptors, store} = core;

  // popToTopOnBlur: leaving a tab pops the stack inside it to its root.
  const previousIndex = useRef(state.index);
  useEffect(() => {
    const previous = previousIndex.current;
    previousIndex.current = state.index;
    if (previous === state.index) {
      return;
    }
    const left = state.routes[previous];
    if (!left || descriptors[left.key]?.options.popToTopOnBlur !== true) {
      return;
    }
    const nested = left.state;
    if (
      isNavigatorState(nested) &&
      nested.type === 'stack' &&
      nested.index > 0
    ) {
      store.dispatch({...StackActions.popToTop(), target: nested.key});
    }
  }, [state.index, state.routes, descriptors, store]);

  if (render === 'system') {
    return (
      <TabsHostView
        views={views!}
        store={store}
        state={state}
        descriptors={descriptors}
        emit={core.emit}
        dispatch={core.dispatch}
      />
    );
  }
  // No `render` prop and no `tabBar`: the library's default drawn tab bar (render="system" is the opt-in to the native bar).
  const tabBar =
    props.tabBar ??
    (props.render === undefined ? renderDefaultDrawnTabBar : undefined);
  return (
    <TabsView
      render={render}
      state={state}
      descriptors={descriptors}
      emit={core.emit}
      dispatch={core.dispatch}
      tabBar={tabBar}
      barDrawsAccessory={tabBar === renderDefaultDrawnTabBar}
    />
  );
}

export function createTabs<
  ParamList extends ParamListBase = ParamListBase,
>(): TabsNavigatorSet<ParamList> {
  return {
    Navigator:
      TabsNavigator as unknown as TabsNavigatorSet<ParamList>['Navigator'],
    Screen: Screen as unknown as TabsNavigatorSet<ParamList>['Screen'],
    Group: Group as unknown as TabsNavigatorSet<ParamList>['Group'],
  };
}
