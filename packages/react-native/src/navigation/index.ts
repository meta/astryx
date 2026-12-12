// Copyright (c) Meta Platforms, Inc. and affiliates.
/**
 * `@astryxdesign/react-native/navigation` — the Astryx router and navigators: no third-party navigation dependency
 * (peers React and React Native only). This file is the one place its public names are chosen: a rename is a change
 * to this file (and its re-export names) only. The library's root entry stays router-free.
 */

// Navigators and root
export {createTabs} from './tabs/createTabs';
export type {TabsNavigatorProps, TabsNavigatorSet} from './tabs/createTabs';
export type {NavigatorRender} from './core/render';
export type {TabsOptions} from './tabs/options';
export type {TabBarNavigation, TabBarProps} from './tabs/TabsView';
export {NavigationRoot} from './core/NavigationRoot';
export type {
  NavigationRootHandle,
  NavigationRootProps,
} from './core/NavigationRoot';
export {createNavigationRef} from './core/navigationRef';
export type {NavigationRef} from './core/navigationRef';

// Insets (useScreenInsets is the screen hook; useHeaderHeight/useTabBarHeight are one-release aliases)
export {
  useContentWidth,
  useHeaderHeight,
  useReportChromeInset,
  useScreenInsets,
  useTabBarHeight,
  useVerticalBarEdge,
} from './core/insets';
export type {VerticalBarEdge} from './core/insets';
export type {InsetEdge} from './core/insets';

// Screen helpers and the docked bar
export {DockedBarBand, useDockedBar} from './chrome/dockedBar';
export type {
  DockedBarBandProps,
  DockedBarOptions,
  DockedBarPlacement,
} from './chrome/dockedBar';
export {ScreenFill} from './chrome/screen';

// Option helpers from tokens
export {
  TAB_BAR_MINIMIZE_BEHAVIOR,
  tabIcon,
  tabOptions,
  useNavigationOptions,
} from './chrome/options';
export {themed} from './core/themed';
export type {ThemeOptionSet} from './core/themed';
export type {NavigationOptionsSet, NavigationTheme} from './chrome/options';
export type {NavigationIcon} from './stack/options';
export type {TabBarIconProps} from './tabs/options';

// Hooks
export {
  useFocusEffect,
  useIsFocused,
  useNavigation,
  useNavigationState,
  useOptionalNavigation,
  useOptionalRoute,
  usePreventRemove,
  useRoute,
  useScrollToTop,
} from './core/hooks';
export {useOverlayOwner} from './core/overlays';
export type {OverlayOwner} from './core/overlays';

// Linking, persistence, development
export {
  Link,
  LinkingContext,
  useLinkBuilder,
  useLinkTo,
} from './linking/linking';
export type {
  LinkProps,
  LinkTarget,
  LinkingContextValue,
  LinkingOptions,
} from './linking/linking';
export {
  getActionFromState,
  getPathFromState,
  getStateFromPath,
} from './linking/pathConfig';
export type {
  LinkingConfig,
  PathConfig,
  PathConfigMap,
} from './linking/pathConfig';
export type {PersistenceOptions, PersistenceStorage} from './persistence';
export {useNavigationInspector} from './core/inspector';
export type {NavigationInspection} from './core/inspector';

// Router state: the public, revisioned snapshot host-facing UI reads (address bar, inspector, route list). The global
// host bridge is not here: it is the host seam (`./host`, installRouterStateHost).
export {
  RouterStateRevision,
  canOpenPath,
  getRouterState,
  navigateToPath,
  subscribeRouterState,
  useRouterState,
} from './routerState';
export type {
  RouterStateListener,
  RouterStatePresentation,
  RouterStateRoute,
  RouterStateSnapshot,
  RouterStateSource,
} from './routerState';

// Actions and routers
export {CommonActions, TabActions} from './router/actions';
export type {NavigateOptions} from './router/actions';
/** @experimental */
export {tabsRouter} from './router/tabsRouter';

// Types
export type {
  BackBehavior,
  NavigationAction,
  NavigatorState,
  NavigatorType,
  ParamListBase,
  PartialNavigatorState,
  PartialRoute,
  Route,
  RouteParams,
  Router,
  RouterConfig,
} from './router/types';
export type {
  AnyEventMap,
  CompositeScreenProps,
  Descriptor,
  EventArg,
  EventName,
  GroupProps,
  NavigationEventMap,
  NavigationProp,
  NavigatorScreenParams,
  RootParamList,
  RouteProp,
  ScreenConfigProps,
  ScreenListeners,
  ScreenProps,
  TabScreenProps,
  TabsActionsProp,
  TabsEventMap,
  TabsNavigationProp,
} from './core/types';
