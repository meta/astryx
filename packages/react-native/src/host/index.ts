// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * `@astryxdesign/react-native/host`: internal, no compatibility promise. What a host implements and what the library's
 * composition and the platform's capabilities share beyond the public API (the library's host seams, formerly
 * `./platform`, and the platform's host entry, formerly `./native/host`). Not for apps: they use `.` and the capability
 * subpaths.
 */
export * from '../platform/seam';
export * from '../../platform/src/host';
// The navigation capability's faces (the navigation design §3.6) for the library's navigators: `./navigation` is the router
// itself, so the platform's navigation entry reaches the library here. `ScrollEdgeEffect` is the seam's (the same
// four values).
export {
  isStackHostAvailable,
  isTabsHostAvailable,
  stackHostViews,
  tabsHostViews,
} from '../../platform/src/navigation';
export type {
  AstryxMenuSpec,
  AstryxMenuSpecRow,
  NativeBarItem,
  NativeEvent,
  NativeTitleStyle,
  NavigationIcon,
  ScreenInsetsEvent,
  StackHeaderSlotNativeProps,
  StackHostNativeProps,
  StackHostViews,
  StackScreenNativeProps,
  TabAccessoryNativeProps,
  TabScreenNativeProps,
  TabsHostNativeProps,
  TabsHostViews,
} from '../../platform/src/navigation';
// The router state host seam (docs/navigation/router-state-api.html; README "Router state host seam"): Preview chrome
// and the doc app publish the router state bridge at `globalThis[Symbol.for('astryx.routerState')]` with this call
// (or a host's install marker); an app's mount never publishes it.
export {
  ROUTER_STATE_BRIDGE_KEY,
  ROUTER_STATE_INSTALL_KEY,
  installRouterStateHost,
} from '../navigation/routerState';
export type {
  RouterStateBridge,
  RouterStateHostOptions,
} from '../navigation/routerState';
// Whether a host's `onTouchStart` is the shared press controller's: a test tells a controlled press target from a raw
// one (formerly reached through the deprecated `./platform` entry).
export {isPressControlled} from '../platform/pressController';
