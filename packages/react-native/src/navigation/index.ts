// Copyright (c) Meta Platforms, Inc. and affiliates.
/**
 * `@astryxdesign/react-native/navigation` — the Astryx router and navigators: no third-party navigation dependency
 * (peers React and React Native only). This file is the one place its public names are chosen: a rename is a change
 * to this file (and its re-export names) only. The library's root entry stays router-free.
 */

// Navigators and root
export {createStack} from './stack/createStack';
export type {StackNavigatorProps, StackNavigatorSet} from './stack/createStack';
export type {StackOptions} from './stack/options';
export {
  StackHeader,
  StackHeaderButton,
  StackHeaderLargeTitle,
  StackHeaderSearch,
  StackHeaderTitle,
  stackHeaderOptions,
} from './stack/StackHeader';
export type {
  StackHeaderButtonProps,
  StackHeaderProps,
  StackHeaderSearchProps,
  StackHeaderTitleProps,
} from './stack/StackHeader';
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
export {
  ScreenFill,
  ScreenScroll,
  ScreenView,
  useScreenContentStyle,
  useScreenScrollProps,
} from './chrome/screen';
export type {ScreenScrollFill, ScreenScrollOptions} from './chrome/screen';
export type {
  ScreenRefresh,
  ScreenScrollComponentProps,
  ScreenScrollProps,
  ScreenViewProps,
} from './chrome/screen';

// Option helpers from tokens
export {
  DEFAULT_LARGE_TITLE_TYPE,
  NO_SCROLL_EDGE_EFFECTS,
  SCROLL_EDGE_EFFECTS,
  SHEET_DETENTS,
  TAB_BAR_MINIMIZE_BEHAVIOR,
  chatScreenOptions,
  largeTitleFont,
  searchBarOptions,
  sheetOptions,
  stackOptions,
  tabIcon,
  tabOptions,
  titleMenuOptions,
  useNavigationOptions,
} from './chrome/options';
export {themed} from './core/themed';
export type {ThemeOptionSet} from './core/themed';
export type {
  LargeTitleType,
  NavigationOptionsSet,
  NavigationTheme,
  SearchBarOverrides,
  StackOptionsOverrides,
  TitleMenu,
} from './chrome/options';
export type {
  BarItem,
  HeaderProps,
  NavigationIcon,
  NavigationMenu,
  ScrollEdgeEffect,
  SearchBarOptions,
  TitleStyle,
} from './stack/options';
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
export {CommonActions, StackActions, TabActions} from './router/actions';
export type {NavigateOptions} from './router/actions';
/** @experimental The pure reducers, for tests and router adapters; apps use the navigators. */
export {stackRouter} from './router/stackRouter';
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
  StackActionsProp,
  StackEventMap,
  StackNavigationProp,
  StackScreenProps,
  TabScreenProps,
  TabsActionsProp,
  TabsEventMap,
  TabsNavigationProp,
} from './core/types';
