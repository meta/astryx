// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Codegen spec for one tab of the iOS tabs host (ios/navigation/AstryxTabScreenView.mm), the navigation design §3.4 and the
 * host contract §3.6. When the screen's only child (through layout-only single-child wrappers) is an `AstryxStackHost`,
 * that stack's navigation controller is the tab's view controller itself (minimize, the accessory, the status bar and
 * the back swipe see the real navigation controller; the back swipe pops only that stack). Otherwise the tab's view
 * controller is a container holding the screen's subtree, which forwards its content scroll view, status bar and home
 * indicator to what it holds. Such a stack-less screen lays out at its controller view's size (root-kind shadow node,
 * size as state, as the stack screen) and reports `onScreenInsetsChange` so `useScreenInsets()` works in it.
 * - `routeKey`: the tab route's key.
 * - `scrollViewNativeID`: the tab's own scroll target (§7) when it has no stack: minimize on scroll and re-select to top
 *   (fallback: the first vertical scroll view).
 * - `title`, `tabBarLabel` (wins over `title`), `tabBarIcon` (`{sf}` an SF Symbol, `{image}` an image URI, `{glyph}`
 *   best effort: an SF Symbol of that name, else its characters drawn; the router resolves Astryx glyph names to
 *   `{sf}`), `tabBarBadge` ('' = none), `tabBarAccessibilityLabel`, `tabBarButtonTestID` (the tab button's
 *   accessibility identifier), `tabBarRole` (`search`: iOS 18+ `UISearchTab`, the iOS 26 floating search tab),
 *   `tabBarSelectionEnabled` (false: never selected natively; a tap is still reported): the options of those names.
 * - `tabBarRepeatedPressBehavior` (`popToTopThenScrollToTop` default | `none`): the option of that name. The tabs host owns
 *   a re-select: the default pops the tab's stack to its root natively (when its `popToRootEnabled` allows; otherwise
 *   the stack host reports `onBackPrevented` `reselect`) or scrolls a root screen to the top; `none` suppresses both.
 *   The router does not pop for a system tab bar.
 *
 * - `verticalBarBehavior` (`automatic` default | `disabled`): iOS 27.1 presents the tab bar, nav items and toolbar items
 *   vertically in some window poses (iPhone Duo and other windows that resize while the app runs); `disabled` keeps the
 *   bars horizontal while this stack-less tab is selected (a tab holding a stack answers through the stack's top screen).
 *
 * Event: `onScreenInsetsChange {routeKey, width, height, insets, verticalBarEdge}` — a stack-less tab's controller view
 * size and safe area (tab bar and accessory included), what `useScreenInsets()` returns there; `verticalBarEdge`
 * (`none` | `leading` | `trailing`) is the edge where the system places the vertical bar while this tab is selected,
 * `none` where it places none (below iOS 27.1, in a window pose without one, for a `disabled` tab, whose bars are
 * horizontal, and always on Android). The insets are the truth of the room a bar takes.
 *
 * Owner: @astryxdesign/react-native. Platforms: iOS, Android. Since: 2026-11-10. Stability:
 * exploration.
 * Version history: 1 — initial.
 */
import {codegenNativeComponent} from 'react-native';
import type {
  CodegenTypes,
  ColorValue,
  HostComponent,
  ViewProps,
} from 'react-native';

export type TabScreenInsetsEvent = Readonly<{
  routeKey: string;
  width: CodegenTypes.Double;
  height: CodegenTypes.Double;
  insets: Readonly<{
    top: CodegenTypes.Double;
    right: CodegenTypes.Double;
    bottom: CodegenTypes.Double;
    left: CodegenTypes.Double;
  }>;
  /** Revision 4: `none`, `leading`, `trailing`: where the system places the vertical bar; `none` without one (iOS 27.1). */
  verticalBarEdge: string;
}>;

export interface NativeProps extends ViewProps {
  routeKey?: string;
  scrollViewNativeID?: string;
  title?: string;
  tabBarLabel?: string;
  /** `scene` (revision 3): the glyph's drawing as a `VectorScene` (wire version 1) JSON, drawn by the bar when no image is given. */
  tabBarIcon?: Readonly<{
    sf?: string;
    glyph?: string;
    image?: string;
    scene?: string;
  }>;
  tabBarBadge?: string;
  /** Revision 7: the badge's fill (unset: the platform's red / error colour). */
  tabBarBadgeColor?: ColorValue;
  /** Revision 7: the badge's words (unset: white / on-error). */
  tabBarBadgeTextColor?: ColorValue;
  tabBarAccessibilityLabel?: string;
  tabBarButtonTestID?: string;
  tabBarRole?: CodegenTypes.WithDefault<'default' | 'search', 'default'>;
  tabBarSelectionEnabled?: CodegenTypes.WithDefault<boolean, true>;
  tabBarRepeatedPressBehavior?: CodegenTypes.WithDefault<
    'popToTopThenScrollToTop' | 'none',
    'popToTopThenScrollToTop'
  >;
  verticalBarBehavior?: CodegenTypes.WithDefault<
    'automatic' | 'disabled',
    'automatic'
  >;
  onScreenInsetsChange?: CodegenTypes.DirectEventHandler<TabScreenInsetsEvent>;
}

/** This view's behaviour revision: the latest entry of the version history above (contracts.json reads it; the native revision tables agree). */
export const REVISION = 1;

export default codegenNativeComponent<NativeProps>('AstryxTabScreen', {
  interfaceOnly: true,
}) as HostComponent<NativeProps>;
