# The `navigation` capability

The native hosts the Astryx router's navigators render through: a stack on iOS (`AstryxStackHost`/`AstryxStackScreen`,
a UINavigationController with the system navigation bar and back gestures) and tabs on iOS
(`AstryxTabsHost`/`AstryxTabScreen`/`AstryxTabAccessory`, a UITabBarController with the system tab bar); on Android the
same components over a FragmentManager back stack with a Material 3 app bar (the stack) and a Material 3 navigation bar
or rail (the tabs) — docs/navigation/android-status.md at the repository root has their status and evidence. Part of `@astryxdesign/react-native`'s platform layer (one package, native capabilities opted
in per app).

## Use

- JavaScript: `import … from '@astryxdesign/react-native/host'` — for router authors (the library's navigators), never an
  app import; the `./navigation` subpath is the library's router itself. `isStackHostAvailable()` is true only when both stack views are registered;
  `stackHostViews()` returns them (or null); `isTabsHostAvailable()`/`tabsHostViews()` the same for the tabs host. Names and the capability hint are on `/host`; the test seam
  (`setNavigationHostViewsForTesting`) on `/testing`.
- Opt the native code in — Expo: list `"navigation"` in the config plugin's `capabilities`; without Expo:
  `astryx_capabilities(%w[navigation])` in the Podfile (subspec `AstryxPlatform/Navigation`; with React Native's Swift Package Manager integration, product `AstryxPlatform-Navigation` through `platform/plugin/swiftpm.js`) and `navigation`
  in `astryxCapabilities` (android/gradle.properties; Android registers the stack and tabs hosts, see below).
- Native sources: `ios/navigation/`, `android/src/navigation/`; specs: `src/specs/navigation/`; host declarations:
  `declarations/navigation.json`. Privacy manifest: its native code calls no required-reason API, so the capability ships no `PrivacyInfo.xcprivacy` and its declaration's `ios.privacy.accessedApiTypes` is `[]` (README "Privacy manifest"; `npm run platform:check:privacy` holds it to the sources).

## Host contract (the stack)

The specs' doc comments are the contract; in short:

- Host props: `navigatorKey`, `canPop`, `swipeEnabled`, `backEnabled`, `popToRootEnabled` (all published by the router;
  default false, so an adapter router must publish them), `estimatedWidth`/`estimatedHeight`.
- Host events: `onWillShow`/`onDidShow` `{navigatorKey, routeKey, animated}`, `onGestureCancel {navigatorKey, routeKey}`,
  `onNativePop {navigatorKey, keys}` (once per settled transition; the router removes exactly those routes in one
  action), `onScreenDismissed {navigatorKey, routeKey}` (once per inactive screen out of the stack),
  `onBackPrevented {navigatorKey, routeKey, source}` (back button or VoiceOver escape while `canPop` is false; `reselect`:
  a system tab re-select while `popToRootEnabled` is false — the router runs popToTop through `usePreventRemove`). The
  back button's prevented action (iOS 16+ `backAction`) goes only on a screen with one below it: UIKit shows a back
  button for any item that has one, so a stack's root (a tab root, a full-screen app's root) never shows a back button.
- Screen props: `routeKey`, `active` (false: the route is being removed; the screen stays mounted until
  `onScreenDismissed`), then the stack options of the same name (`title`, `headerShown`, `headerLargeTitleEnabled`,
  `headerBackTitle`, `headerBackVisible`, …, `gestureEnabled`, `fullScreenGestureEnabled`, `statusBar*`,
  `autoHideHomeIndicator`, `safeAreaEdges`, (iOS, revision 7) `searchActive`: the top screen's bar hides while the
  router's drawn search field is edited; Android: unavailable, a no-op; and (iOS, revision 9) `verticalBarBehavior`,
  `verticalBarCompression`; see "Vertical bars"; and (iOS, revision 10) `searchRowInset`: the drawn search row's height as
  the screen's additional top safe area — the content rests below the row; Android: unavailable; and (iOS, revision 11)
  `toolbarHidesOnScroll` (Safari's toolbar: hides on a downward drag, back on an upward one, at the top and the end) and
  `hidesTabBarWhenPushed` (read when pushed: the tabs host's tab bar slides away with the push, back on pop); Android:
  unavailable). Bar items gain kind `status` (revision 11, iOS): non-interactive centred `title` + `subtitle`. `appearance` (iOS and Android; the named contract feature `screen-appearance`) (`unspecified` | `light` | `dark`): while the screen is on top its navigation bar, status bar (Android: and navigation bar) glyphs, background and presented surfaces are in it, and so is the tab bar of the tabs it sits in, switched inside the push and pop transitions (iOS: the transition coordinator; Android: the incoming fragment's first drawn frame; on an interactive back the bars only once it commits, a cancel changes nothing, while the iOS status bar glyphs hand over during the gesture as UIKit's own do). Revision 18 (Android): `headerStyle.scrolledBackgroundColor` (the bar's colour once content scrolls under it: the small bar lifted, the medium bar collapsed; the router sends the theme's surface) and `headerStyle.scrolledBorderColor` (a hairline at its bottom edge then; the theme's border where the surface is the page colour). Revision 17 (iOS and Android): `headerLargeTitleInRow` (the composed header's large title in the bar row, no collapse; iOS 17+ UIKit's inline large title; Android the small Material 3 bar with a headline-size title). Revision 15 (iOS): `headerSearchBarOptions.integratedAsButton` (with `integrated`: iOS 26's search button that expands into the top field; router placement `integratedButton`). Revision 13 (iOS): `headerSearchBarOptions` puts the system search field (UISearchController) on the screen —
  placement, placeholder, capitalization, hide-on-scroll, dimming, controlled text, Cancel's title, autoFocus, scopes —
  with the onSearch* and onScopeChange events; Android keeps the router's drawn row. Screen events: `onBarItemPress`, `onMenuSelect {routeKey, barItemId, menuItemId}` (a menu row; `barItemId` '' = the
  title menu; revision 2), `onScreenInsetsChange` (size, safe area and the system's `verticalBarEdge`), and (iOS, revision 7) `onBarEdge {routeKey, barBottom}` — the bar's live
  bottom edge in the screen's coordinates for the drawn search row, also delivered to Animated's native driver. The header's search field is the router's, not the host's: the router
  draws the library's SearchField under the bar for a screen's `headerSearchBarOptions`, and the native screen receives
  no search option and emits no search event.
- Back button and escape show iff depth > 1 and pop iff `canPop`; the pop recognizers run iff depth > 1, `swipeEnabled`
  and the top screen's `gestureEnabled` (the iOS 26 content pop follows `gestureEnabled` alone;
  `fullScreenGestureEnabled` governs only the ported full-width pan below iOS 26).
- Content scroll view (stack and tab screens alike, `ios/navigation/AstryxContentScrollRule.h`): the one UIKit's large
  title, scroll-edge effects, the tab bar's minimize and re-select-to-top follow. With `scrollViewNativeID` it is the
  scroll view inside the mounted view carrying that id; while no such view is mounted (or it holds no scroll view with
  content yet), the screen falls back to its first vertical scroll view, breadth first, and looks for the target again
  after each mount. The fallback can pick an unrelated scroll view (a short vertical scroller above the real list), as
  React Navigation's native stack did; name the target to be exact.

Built: the reconciler (with re-diff after a transition), seeded sizing and safe-area state, native pops and
show events, gestures, prevent-remove's back routing, status bar and home indicator, the VoiceOver escape. The bar chrome (screen and
header slot revision 2): bar items (icons, labels, prominent, badges incl. a dot, selected, disabled, hidden, spacers,
iOS 26 glass grouping, menus through the system menu's builder), header slots (React title view and custom bar items,
fit-content size), `headerTransparent`, `headerStyle`, `headerTintColor`, `headerShadowVisible`, title styles (the large
title scales with Dynamic Type), title menu (iOS 16+), subtitle and large subtitle (iOS 26), toolbar (`toolbarItems` +
`toolbarShown`), scroll edge effects on the scroll target (iOS 26). Search is not the bar's: the router draws the library's
SearchField in a row under the bar (the Astryx design; the content inset, hide-when-scrolling, dimming — default on,
set `obscureBackground: false` when results render in the screen itself — `text` applied when it changes and `autoFocus`
are the router's), so the screen builds no UISearchController.
Not built: `animation` (`fade`/`none` push as `default`). Below iOS 26, `fullScreenGestureEnabled` swipes back from
anywhere on the page through a ported full-width pan (AstryxFullWidthPop: UIPercentDrivenInteractiveTransition with a
slide approximating UIKit's pop; finishes past half the width or on a trailing fling > 300 pt/s; the edge pop is off on
such a screen, the pan covers the edge; vertical scroll views wait for it, horizontal ones go through the back-swipe
gate; a horizontal gesture handled in JavaScript outside a scroll view loses trailing drags to the pan — turn
`fullScreenGestureEnabled` off on such a screen). On iOS 26 UIKit's content pop is used and the port never engages. Gap: no iOS < 26 simulator runtime was
available, so the port has no simulator evidence yet.

Bar items on both sides are in visual order (leading → trailing; react-native-screens' `unstable_headerRightItems` lists
the trailing-most first). iOS floors: badge, `prominent`,
`sharesBackground`/`hidesSharedBackground` need iOS 26 (below: plain items, no badge — the badge text becomes the item's
accessibility value), `hidden` iOS 16 (below: the item is left out). Header slots: the slot's shadow node carries where
the bar shows its content (reported after the bar lays it out) as its content origin offset, so `measure` and press
regions inside it are the bar's. A title view wider than the room between the bar items is placed by UIKit within that
room and its content may be clipped: keep `headerTitle` content compact (or use a string title). Images on bar items go
through core's icon cache and its project boundary. `headerStyle.backgroundColor` makes the bar opaque in that colour
(replacing Liquid Glass on iOS 26); `headerTransparent` wins over it. Under an opaque bar without a large title the
screen's content starts at the bar's bottom, as react-native-screens lays it out (a ScrollView there has no top inset;
a full-height layout ends at the screen's bottom); with the system (glass) background, a transparent header, a hidden
bar or a large title it lays out under the bar (a large title's collapse would otherwise resize the screen every frame).

## Vertical bars (iOS 27.1)

Where a window resizes while the app runs (iPhone Duo folding and unfolding, iPhone Mirroring, iPad windowing), the
iOS 27.1 SDK presents a screen's navigation items, its toolbar items and the tab bar together in **one vertical bar
below the status bar** in some window poses (always on iPhone Duo's closed outer display). The rules the hosts and the
library's drawn chrome share are in `docs/architecture/duo-readiness.md`; what the hosts do:

- **The edge is reported, never derived.** Both screen hosts read UIKit's `verticalBarEdge` trait in the layout pass
  that measures a screen's safe area (and again whenever the traits deciding it change) and send it with
  `onScreenInsetsChange` as `verticalBarEdge: 'none' | 'leading' | 'trailing'`: the edge where the system places that
  screen's vertical bar, `none` where it places none — below iOS 27.1, in a window pose without one, for a
  `verticalBarBehavior: 'disabled'` screen (its bars are horizontal: the trait follows the placement, measured on the
  iPhone Duo simulator; a bar hidden for the moment keeps its edge, per the SDK), and from a binary that predates the field. The insets are the truth of the room a bar takes: the bar's own
  room arrives in the same event as a larger `left` or `right` inset; `useScreenInsets()` keeps its four edges. Nothing
  in the hosts derives "vertical" from orientation, size, size class or device.
- **UIKit moves the native bars.** Data items with an icon join the vertical bar; UIKit adds Back, orders primary
  navigation first, and overflows the rest into a menu. UIKit never shows a **title-only item** or a **custom view**
  (a header slot: `headerTitle` / `headerLeft` / `headerRight` content) vertically, so give every item an icon and keep
  the slots to content that may be absent in that pose.
- **Options mirrored from UIKit** (ignored below their floor): bar item `axis` (`automatic` | `horizontalOnly` |
  `verticalPreferred`) and `visibilityPriority` (`standard` | `low` | `high`; iOS 27, the overflow order); stack screen
  `verticalBarBehavior` (`automatic` | `disabled`: the screen's bars stay horizontal; the navigation controller and the
  tab bar controller forward to their active child, so the answer reaches the window) and `verticalBarCompression`
  (`automatic` | `prefersBarItems` | `prefersTabBar`: what compresses first when the tab bar shares the vertical bar);
  tab screen `verticalBarBehavior` for a stack-less tab. `disabled` is a stable per-screen choice (a fullscreen player,
  a calculator), never toggled with the screen's state.
- **The tabs host follows the bar's geometry.** A long press maps to its tab by position along the bar's axis (top to
  bottom when the bar is taller than wide, else left to right; right to left under RTL on a horizontal bar).
- **Sizing comes from views and windows.** No host reads the main screen, an orientation or an idiom; display scale is
  each view's `traitCollection.displayScale`. The stack's large-title heuristics compare the bar's measured heights and
  were measured on an iPhone simulator only; a vertical pose may differ.
- **Android:** no vertical bars — the Material app bar and tab bar stay horizontal. `verticalBarBehavior` and
  `verticalBarCompression` are documented no-ops there (`ScreenOptions.UNAVAILABLE`), a bar item's `axis` and
  `visibilityPriority` are not read, and the screens send no `verticalBarEdge` (the router reads it as `none`); the
  Android hosts stay below the vertical-bar revisions.

## Host contract (tabs, iOS)

- Host props: `navigatorKey`, `selectedRouteKey` (applied when it changes, never on an unrelated update), `selectionNonce`
  (bumped by the router to re-assert `selectedRouteKey` after a native selection it did not follow),
  `tabBarMinimizeBehavior` (iOS 26), `tabBarControllerMode` (iOS 18: the iPad sidebar), `tabBarHidden`,
  `tabBarActiveTintColor`, `tabBarInactiveTintColor`.
- Host events: `onTabSelect {navigatorKey, routeKey, reselected}`; `onTabLongPress {navigatorKey, routeKey}` (a long press
  does not also select).
- Screen props: `routeKey`, `scrollViewNativeID`, `title`, `tabBarLabel` (wins), `tabBarIcon` (`{sf}`, `{image}` URI,
  `{glyph}` best effort: the router resolves Astryx glyph names to `{sf}`; an `{image}` goes through core's icon cache
  and its project boundary like a bar item's: a project's tab draws a bundled name, data: or a file it may read, never
  a remote image; the app's draws any, remote ones through the cache's own session), `tabBarBadge` ('' = none),
  `tabBarAccessibilityLabel`, `tabBarButtonTestID`, `tabBarRole` (`search`: UISearchTab), `tabBarSelectionEnabled`,
  `tabBarRepeatedPressBehavior`, `verticalBarBehavior` (iOS 27.1, a stack-less tab; see "Vertical bars"). Screen event:
  `onScreenInsetsChange` (the tab controller's size and safe area, tab bar and accessory included, and the system's
  `verticalBarEdge`: `useScreenInsets()` in a stack-less tab).
- Accessory: no props; `onTabAccessoryPlacementChange {placement: 'expanded' | 'inline'}` (from the tab accessory
  environment trait; once known, then on every change).
- A tab screen whose only child is an `AstryxStackHost` installs that stack's navigation controller as the tab's view
  controller (the router renders a stack's modal routes inside its top screen, never beside the stack host, so a
  single-stack tab's only child is its `AstryxStackHost`) (the back swipe pops only that stack); anything else gets a
  container controller that forwards its content scroll view, status bar and home indicator. A stack that arrives in the
  selected, installed tab (a lazy tab's first tap) stays in the container, shown, and is adopted once the tab is left
  (tab screen revision 2: no selected tab is replaced or blank).
- Selection: a tap on another tab selects it natively and reports it; on a tab with `tabBarSelectionEnabled: false` it
  is reported (`reselected: false`) but not selected (the router must not follow it); on the selected tab it reports
  `reselected: true`, then — unless `tabBarRepeatedPressBehavior: 'none'` — pops the tab's stack to its root natively
  when `popToRootEnabled` (reported by the stack host as `onNativePop`; otherwise the stack host reports
  `onBackPrevented` `reselect`), or scrolls a tab at its root to the top.
- iOS floors: UITab/UISearchTab/`mode` 18 (below: classic tab bar items; a search-role tab is a plain tab);
  `tabBarMinimizeBehavior` and the UITabAccessory 26 (below: no minimize; the accessory docks above the tab bar and
  the tabs' safe area grows by its height).

## Android stack

The same props and events as iOS (the specs are shared), over AndroidX fragments and Material 3
(android/src/navigation/…/stack; the decisions are pure functions in `StackPlan.kt` and `AppBarData.kt` with JVM tests;
the full behaviour list is in docs/navigation/android-status.md):

- Screens are fragments on a FragmentManager back stack in a headless host fragment (no MainActivity change); the host
  reconciles the router's routes after each mount (push, pop, replace, rebuild) and reports native pops once.
- Back: system back, the predictive back gesture (scrubbing Material's shared-axis transition, or with
  `backPreview: 'shrink'` shrinking the screen over the one it returns to) and TalkBack's back, only while the router's `backEnabled`, the depth, the top screen's `gestureEnabled` and visibility allow; otherwise
  React Native's back handling runs (sheets, menus, the router).
- The app bar: title, subtitle and title styles, the back arrow, bar items with badges and menus, the title menu, a
  large title collapsing with the screen's scroll, header slots as React views, `headerStyle`, `headerTintColor`,
  `headerTransparent`, `headerShadowVisible`.
- Status bar per top screen; process death (the remounted JavaScript rebuilds the stack); insets as shared shadow-node
  state. Below a shown opaque small bar the screen starts at the bar's bottom (top inset 0); under a transparent bar or a
  large title it lies under the bar, whose height is its top inset. The screen's shared state carries its window
  origin (`contentOffset`), so `measureInWindow` inside a screen below an opaque small bar gives window coordinates, as
  on iOS (with edge-to-edge on, a precondition of the Android hosts).
- Unavailable on Android (documented, no-ops): the back title and its menu, `headerLargeSubtitle`, the toolbar,
  scroll-edge effects, `fullScreenGestureEnabled`, `statusBarAnimation`, `autoHideHomeIndicator`.

## Android tabs

The same props and events as iOS (the specs are shared), over Material 3 (android/src/navigation/…/tabs,
`AstryxTabsHostView.kt`; the decisions are pure functions in `AstryxTabsLogic.kt` with JVM tests):

- Destinations: a `NavigationBarView` (bottom) on compact windows, a `NavigationRailView` (start edge) on windows at
  least 600dp wide (Material's medium size class), switched on rotation and resize; `tabBarControllerMode: 'tabBar'`
  keeps the bar on any width and `'tabSidebar'` asks for the rail on any width (Android's nearest to the iPad sidebar).
  Labels always shown. The content extends under the bar (its insets include the bar, as on iOS) and starts after the
  rail.
- More: above five tabs on the bar (seven on the rail) the first four (six) get destinations and a "More" destination
  opens a native list of the rest — UIKit's More-tab model; no tab is refused or dropped. Picking a row follows the tap
  rules below (selection, refusal, re-select); the More destination stays checked while a listed tab is selected and
  carries a dot badge while a listed tab has a badge (each row shows and reads its badge).
- Icons: the navigation hosts' shared loader (`NavigationIcons`, shared with the Android stack's bar items): for an Astryx glyph the
  router sends the theme's own mask as `image` (`resolveIcon(icon, a.icons)`), loaded through core's icon cache under
  the Icon view's project boundary rule (a project draws local images only); else the glyph as an app drawable; else its
  (or the label's) first character drawn; `{sf}` is iOS only. Material tints them.
- Badges: `BadgeDrawable` with the text shown whole (no truncation; '' = none), read by TalkBack with the destination.
- Selection, refusal (`tabBarSelectionEnabled: false`), re-select (`onTabSelect {reselected: true}`, then — unless
  `tabBarRepeatedPressBehavior: 'none'` — the tab's stack pops to its root through `AstryxTabReselectTarget`, which the
  Android stack host implements (`popToRootEnabled`, else `onBackPrevented` `reselect`), or a tab at its root scrolls to
  the top), `selectedRouteKey` + `selectionNonce`, `onTabLongPress` (a long press on a destination; Material's tooltip
  gives way; More list rows have none): as on iOS.
- Unselected tabs are `GONE` (mounted, never shown), so a background tab's stack never takes system back.
- Hide-on-scroll: `tabBarMinimizeBehavior` `onScrollDown`/`onScrollUp` slide the bar (and the accessory) away and back,
  driven by the selected tab's scroll target (core's `AstryxScrollTarget`, `scroll/AstryxScrollTarget.kt`: the
  `scrollViewNativeID`, else the first vertical scroll view) after 8dp of travel; reaching the top shows it. `automatic`
  = `never` on Android (Material's bar does not hide by default). The rail never hides. The insets do not change while
  the bar slides. `HideViewOnScrollBehavior` is not used (React Native's scroll views do not nested-scroll reliably).
- Accessory: a docked view (48dp, the bar's surface colour) above the bar, or above the bottom system inset on the rail
  or with the bar hidden — Android has no system equivalent; placement is always `expanded` (no inline placement),
  reported once.
- Insets: the system bars and cut-out within the host with the bar (or rail) and accessory folded in reach every tab as
  WindowInsets (a nested stack reads them normally) and a stack-less tab as `onScreenInsetsChange`; the router's
  estimate before the first report is 80dp (Material's bar). `tabBarHidden` removes the bar and its inset.
- Unavailable on Android (documented, no-ops): `tabBarRole: 'search'` (a plain destination), the inline accessory
  placement, `tabBarMinimizeBehavior: 'automatic'` as a system behaviour.

## Appearance

The stack host and the tabs host take `colorScheme` (`'unspecified' | 'light' | 'dark'`): the navigation controller's
and the tab bar controller's interface style, which the system bars' material (Liquid Glass on iOS 26), bar buttons,
search field, tab bar and accessory follow. The router sends the theme's chrome appearance — dark when the page fill is
dark, from its luminance, as the status bar follows it — so a dark page theme in light system appearance gets dark
bars; a modal route's sheet takes the same scheme. When the provider follows the system and the theme's chrome
appearance is the system's, the router sends `'unspecified'`, so the bars flip with the system natively, in the same
frame. Apps don't set it. On Android the scheme sets the night mode of the bars' Material context (the app bar, its
menus, the navigation bar or rail and the accessory's surface); a change rebuilds those bars, and `'unspecified'`
follows the system.

## Status bar and home indicator (app integration)

React Native's root view controller decides neither for its child controllers, so the stack's top screen
(`statusBarStyle`, `statusBarHidden`, `statusBarAnimation`, `autoHideHomeIndicator`) reaches UIKit only when the app's
window root is core's `AstryxRootViewController` (ios/AstryxStatusBarForwarding.h): the app's React Native factory
delegate returns it from `createRootViewController` (the doc app's SceneDelegate does). Forwarding is opportunistic:
without it the stack works and the status bar stays the app's. Writing it from the config plugin's generated
AppDelegate is a follow-up for the config plugin. The forwarding never picks a controller inside a view-controller
boundary (`ios/AstryxViewControllerBoundary.h`; the project host's container), so a hosted project never steers the
app's status bar or home indicator.

## Gaps

- Modal routes (`modal`, `fullScreenModal`, `transparentModal`) present as a large-detent sheet through the presentation
  host until it gains page-sheet, full-screen and over-full-screen kinds.
- Hosted projects: the stack and tabs hosts are served on iOS behind the project host's view-controller boundary (README
  § project boundary) and on Android behind the project host's fragment host (a host-owned child FragmentManager the
  project's stacks attach under, removed with the project and never restored; back reaches the app only at the project's
  root); their icons load through the navigation icon loader with the project's namespace.
- Tabs: a stack that arrives while its tab is selected and already installed (a lazy tab's first visit, also
  under a full-screen modal) is adopted only after the tab is left once (the host never replaces the selected tab);
  until then it lives in the tab's container, so re-select still pops it to its root and scrolls to the top, and
  minimize reads its top screen.
- Tabs: UITab has no accessibility-label API; the label is set through NSObject's accessibility label and the title
  otherwise (simulator evidence decides). The long press finds the tab from the tab bar's accessibility elements
  (identifier, then label, then position); the iPad floating tab bar and the sidebar have no long press yet. The
  docked accessory below iOS 26 has a fixed 48 pt height. The paths below iOS 26 (no minimize, docked accessory) and
  below iOS 18 (classic tab bar items) are compile- and Jest-only so far (the simulator runs iOS 26.2); below 18 a
  hidden tab bar keeps its safe area (UITabBar `hidden`). More than five tabs on iPhone: UIKit's own overflow (the More
  list with classic items) — not evidenced, and its More screen is UIKit's. A minimized iOS 26 bar's first tap only
  expands it (UIKit's).
- Tabs, known gap: on iOS 26 a tab whose view controller changes after the tab bar is installed (a stack arriving in
  or leaving a tab: the first visit of a lazy stack tab, a stack swapped for plain content, a remounted stack) gets a
  new UITab, and UIKit gives that tab's button no accessibility identifier (`tabBarButtonTestID`); its label, selection
  and VoiceOver behaviour are unaffected. Seven host-side approaches failed on the simulator (the identifier set before
  or after `setTabs:`, unique tab identifiers, writing it onto the button's accessibility element or view, reinstalling
  every tab, a title nudge). UI tests target tabs by their accessibility label. The scroll target uses this capability's own finder until
  core's AstryxScrollTargetResolver is available to it.
- Android: emulator evidence and the remaining gaps are in docs/navigation/android-status.md; like iOS, the hosts are
  not served to hosted projects until the project host's boundary lands.

Host declarations and the footprint row: the package README's "Host declarations" and "One package, opt-in
capabilities" tables (generated from `declarations/`). Simulator evidence only; not a device, accessibility or support
claim.

Android verification: no emulator or device run on record; JVM suites cover the stack (StackPlan, ScreenOptions, AppBarData, StatusBarRequests, FragmentBackBridge, AppBarOffsetBridge) and the tabs (TabsLogic) — the package README's "Android verification" table.
