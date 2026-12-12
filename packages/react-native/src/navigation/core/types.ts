// Copyright (c) Meta Platforms, Inc. and affiliates.
/**
 * Public types of the Astryx router: navigation and route props typed by ParamList generics, screen and
 * navigator props, events. A global `Astryx.RootParamList` declaration types `useNavigation()` without generics:
 *
 * ```ts
 * declare global { namespace Astryx { interface RootParamList extends MyRootParams {} } }
 * ```
 */
import type React from 'react';
import type {
  NavigationAction,
  NavigatorState,
  ParamListBase,
  PartialNavigatorState,
  Route,
  RouteParams,
} from '../router/types';
import type {Astryx} from '../../theme/useAstryx';

declare global {
  namespace Astryx {
    interface RootParamList {}
  }
}

/** The app's root ParamList when declared (`Astryx.RootParamList`), else any screen name. */
export type RootParamList = keyof Astryx.RootParamList extends never
  ? ParamListBase
  : Astryx.RootParamList & ParamListBase;

/** Params that open a screen of a nested navigator: `navigate('Main', {screen: 'Activity', params})`. */
export type NavigatorScreenParams<ParamList extends ParamListBase> =
  | {
      [Name in keyof ParamList]: undefined extends ParamList[Name]
        ? {
            screen: Name;
            params?: ParamList[Name];
            initial?: boolean;
            path?: string;
            state?: never;
          }
        : {
            screen: Name;
            params: ParamList[Name];
            initial?: boolean;
            path?: string;
            state?: never;
          };
    }[keyof ParamList]
  | {
      state: PartialNavigatorState;
      screen?: never;
      params?: never;
      initial?: never;
      path?: never;
    };

/** `[name]` when the screen takes no required params, else `[name, params]`. */
export type NavigateArgs<
  ParamList extends ParamListBase,
  Name extends keyof ParamList = keyof ParamList,
> = Name extends unknown
  ? undefined extends ParamList[Name]
    ? [
        name: Name,
        params?: ParamList[Name],
        options?: {merge?: boolean; pop?: boolean},
      ]
    : [
        name: Name,
        params: ParamList[Name],
        options?: {merge?: boolean; pop?: boolean},
      ]
  : never;

export type RouteProp<
  ParamList extends ParamListBase = ParamListBase,
  Name extends keyof ParamList = keyof ParamList,
> = Route<Extract<Name, string>, ParamList[Name]>;

/**
 * An event. Notifications only: nothing is vetoed through an event — `usePreventRemove` is the one removal
 * veto, and a tab's selectability is the static `tabBarSelectionEnabled` option (a system tab bar cannot wait for JS).
 */
export type EventArg<Type extends string, Data = unknown> = {
  readonly type: Type;
  readonly target?: string;
  readonly data: Data;
};

/** Events every screen gets. `beforeRemove` reports a JS removal about to happen (it cannot stop it). */
export type NavigationEventMap = {
  focus: undefined;
  blur: undefined;
  beforeRemove: {action: NavigationAction};
  state: {state: NavigatorState};
};

/**
 * Events of screens in a stack. `popStart` goes to the LEAVING screen when the native stack starts a pop the router did
 * not ask for (system back, the back gesture, the header's back button), before the pop's transition begins; a cancelled
 * gesture then gets `gestureCancel`. `source`: `gesture` (the back gesture's start), `key` (system back without a gesture,
 * iOS's VoiceOver escape) or `button` (the header's back button). An older binary (and a drawn stack) never sends it.
 * @experimental In `./unstable/navigation` until the web's `NavigationStack` leaves Lab; may change in any release.
 */
export type StackEventMap = NavigationEventMap & {
  transitionStart: {closing: boolean};
  transitionEnd: {closing: boolean};
  gestureCancel: undefined;
  popStart: {source: 'gesture' | 'key' | 'button'; routeKey: string};
};

/** Events of screens in tabs (the tab's own route). */
export type TabsEventMap = NavigationEventMap & {
  tabPress: undefined;
  tabLongPress: undefined;
};

/** Every event name any navigator emits. */
export type AnyEventMap = StackEventMap & TabsEventMap;
export type EventName = keyof AnyEventMap;
export type EventListener<
  Map extends object,
  Name extends keyof Map & string,
> = (event: EventArg<Name, Map[Name]>) => void;
export type ScreenListeners<Map extends object = AnyEventMap> = {
  [Name in keyof Map & string]?: EventListener<Map, Name>;
};

/**
 * What every screen's `navigation` can do, whatever its navigator. Stack-only actions are on
 * `StackNavigationProp`, `jumpTo` on `TabsNavigationProp`: type `useNavigation<StackNavigationProp<…>>()` to push.
 */
export interface NavigationProp<
  ParamList extends ParamListBase = RootParamList,
  Options extends object = object,
  EventMap extends object = NavigationEventMap,
> {
  navigate<Name extends keyof ParamList>(
    ...args: NavigateArgs<ParamList, Name>
  ): void;
  navigate(route: {
    name: keyof ParamList & string;
    key?: string;
    params?: RouteParams;
    merge?: boolean;
    pop?: boolean;
  }): void;
  goBack(): void;
  canGoBack(): boolean;
  reset(state: PartialNavigatorState | NavigatorState): void;
  dispatch(
    action: NavigationAction | ((state: NavigatorState) => NavigationAction),
  ): void;
  setParams(params: Partial<NonNullable<ParamList[keyof ParamList]>>): void;
  replaceParams(params: NonNullable<ParamList[keyof ParamList]>): void;
  setOptions(options: Partial<Options>): void;
  /** The navigation of the route holding this navigator; with `id`, the nearest ancestor navigator with that `id`. */
  getParent<
    Parent extends NavigationProp<ParamListBase> =
      NavigationProp<ParamListBase>,
  >(
    id?: string,
  ): Parent | undefined;
  getState(): NavigatorState;
  /** The navigator's `id` prop. */
  getId(): string | undefined;
  isFocused(): boolean;
  addListener<Name extends keyof EventMap & string>(
    type: Name,
    listener: EventListener<EventMap, Name>,
  ): () => void;
  removeListener<Name extends keyof EventMap & string>(
    type: Name,
    listener: EventListener<EventMap, Name>,
  ): void;
}

export type ScreenProps<
  ParamList extends ParamListBase = ParamListBase,
  Name extends keyof ParamList = keyof ParamList,
  Options extends object = object,
> = {
  navigation: NavigationProp<ParamList, Options>;
  route: RouteProp<ParamList, Name>;
};

export type OptionsArgs<
  ParamList extends ParamListBase,
  Options extends object,
> = {
  route: RouteProp<ParamList>;
  navigation: NavigationProp<ParamList, Options>;
  /**
   * The Astryx theme of the scope the options resolve in: the navigator's, or a stack screen's own `appearance` (its
   * nested provider). Read colours from it, not from a theme captured outside, so they follow the screen (`themed`).
   */
  theme: Astryx;
};

export type OptionsInput<
  ParamList extends ParamListBase,
  Options extends object,
> = Options | ((args: OptionsArgs<ParamList, Options>) => Options);

export type ListenersInput<ParamList extends ParamListBase> =
  | ScreenListeners
  | ((args: {
      route: RouteProp<ParamList>;
      navigation: NavigationProp<ParamList>;
    }) => ScreenListeners);

export type ScreenConfigProps<
  ParamList extends ParamListBase,
  Name extends keyof ParamList,
  Options extends object,
> = {
  name: Name;
  options?: OptionsInput<ParamList, Options>;
  initialParams?: Partial<NonNullable<ParamList[Name]>>;
  /** Routes of this screen with the same id are the same route (navigate/push reuse it). */
  getId?: (args: {params: ParamList[Name]}) => string | undefined;
  listeners?: ListenersInput<ParamList>;
  /** Wraps this screen (overrides the navigator's `screenLayout`). */
  layout?: (props: ScreenLayoutArgs<ParamList, Options>) => React.ReactElement;
} & (
  | {
      component: React.ComponentType<any>;
      getComponent?: never;
      children?: never;
    }
  | {
      getComponent: () => React.ComponentType<any>;
      component?: never;
      children?: never;
    }
  | {
      children: (
        props: ScreenProps<ParamList, Name, Options>,
      ) => React.ReactNode;
      component?: never;
      getComponent?: never;
    }
);

export type GroupProps<
  ParamList extends ParamListBase,
  Options extends object,
> = {
  screenOptions?: OptionsInput<ParamList, Options>;
  children?: React.ReactNode;
};

export type ScreenLayoutArgs<
  ParamList extends ParamListBase,
  Options extends object,
> = {
  route: RouteProp<ParamList>;
  navigation: NavigationProp<ParamList, Options>;
  options: Options;
  children: React.ReactElement;
};

export type NavigatorCommonProps<
  ParamList extends ParamListBase,
  Options extends object,
> = {
  /** Lets screens reach this navigator with `navigation.getParent(id)`. */
  id?: string;
  initialRouteName?: keyof ParamList & string;
  screenOptions?: OptionsInput<ParamList, Options>;
  /** Wraps every screen (e.g. an error boundary or a provider). */
  screenLayout?: (
    props: ScreenLayoutArgs<ParamList, Options>,
  ) => React.ReactElement;
  screenListeners?: ListenersInput<ParamList>;
  children?: React.ReactNode;
};

/** A screen's resolved options and how to render it. */
export type Descriptor<Options extends object = object> = {
  route: Route;
  navigation: NavigationProp<ParamListBase, Options>;
  options: Options;
  /**
   * Internal: the options the route set itself — its group's `screenOptions`, its screen's `options` and `setOptions` —
   * without the navigator's `screenOptions` (where theme defaults live). For values a host must tell apart from a default
   * (a presentation's status bar).
   */
  ownOptions?: Options;
  /** Internal: the route's `setOptions` overrides when the descriptor was built (NavigatorCore.optionsNow keeps them). */
  overrideOptions?: Options;
  /**
   * Internal: the options resolved with another Astryx theme (a stack screen's own appearance): plain values as they are,
   * function inputs and the option sets of `useNavigationOptions()` read again with it. `options` for the navigator's own
   * theme, and when an input throws for it.
   */
  optionsIn?(theme: Astryx): Options;
  render(): React.ReactElement;
  /** Wraps chrome drawn for this screen outside its scene (a drawn header, a header slot) in the screen's contexts. */
  withContexts(node: React.ReactNode): React.ReactElement;
};

// Named helpers, so screens keep today's typing after the import swap.

/** @experimental In `./unstable/navigation` until the web's `NavigationStack` leaves Lab; may change in any release. */
export type StackActionsProp<ParamList extends ParamListBase> = {
  push<Name extends keyof ParamList>(
    ...args: NavigateArgs<ParamList, Name>
  ): void;
  pop(count?: number): void;
  popTo<Name extends keyof ParamList>(
    ...args: NavigateArgs<ParamList, Name>
  ): void;
  popToTop(): void;
  replace<Name extends keyof ParamList>(
    ...args: NavigateArgs<ParamList, Name>
  ): void;
};

export type TabsActionsProp<ParamList extends ParamListBase> = {
  jumpTo<Name extends keyof ParamList>(
    ...args: NavigateArgs<ParamList, Name>
  ): void;
};

/**
 * A stack screen's navigation: the common surface, push/pop/popTo/popToTop/replace, and stack events.
 * @experimental In `./unstable/navigation` until the web's `NavigationStack` leaves Lab; may change in any release.
 */
export type StackNavigationProp<
  ParamList extends ParamListBase = RootParamList,
  Options extends object = object,
> = NavigationProp<ParamList, Options, StackEventMap> &
  StackActionsProp<ParamList>;
/** A tab screen's navigation: the common surface, jumpTo, and tab events. */
export type TabsNavigationProp<
  ParamList extends ParamListBase = RootParamList,
  Options extends object = object,
> = NavigationProp<ParamList, Options, TabsEventMap> &
  TabsActionsProp<ParamList>;
/** Internal: the runtime object every screen gets carries every method. */
export type AnyNavigationProp = NavigationProp<
  ParamListBase,
  object,
  AnyEventMap
> &
  StackActionsProp<ParamListBase> &
  TabsActionsProp<ParamListBase>;

/**
 * Props of a stack screen component: `function Viewer({navigation, route}: StackScreenProps<Root, 'Viewer'>)`.
 * @experimental In `./unstable/navigation` until the web's `NavigationStack` leaves Lab; may change in any release.
 */
export type StackScreenProps<
  ParamList extends ParamListBase,
  Name extends keyof ParamList = keyof ParamList,
  Options extends object = object,
> = {
  navigation: StackNavigationProp<ParamList, Options>;
  route: RouteProp<ParamList, Name>;
};

/** Props of a tab screen component. */
export type TabScreenProps<
  ParamList extends ParamListBase,
  Name extends keyof ParamList = keyof ParamList,
  Options extends object = object,
> = {
  navigation: TabsNavigationProp<ParamList, Options>;
  route: RouteProp<ParamList, Name>;
};

/** A screen nested in another navigator: its own route, and navigation that reaches both navigators' screens. */
export type CompositeScreenProps<
  Own extends {navigation: object; route: object},
  Parent extends {navigation: object},
> = {
  navigation: Own['navigation'] & Parent['navigation'];
  route: Own['route'];
};
