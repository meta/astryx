// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxTabsHostSurfaceView: Astryx's iOS tabs (the navigation design §3.4, iOS floors §3.5, host contract §3.6), free
// of any engine: an engine sets its props through the seam (AstryxTabsHostHost), hands it its tabs and accessory and
// hears it through the seam's events (AstryxTabsHostView.mm is React Native's).
//
// The host owns an AstryxTabBarController. Containment is the stack host's: when the host reaches a window the
// controller becomes a child of the nearest view controller above it (the responder chain; the project boundary is a
// controller of its own, §9) and its view goes inside the host, at its bounds; leaving the window undoes it; the engine
// deleting the host (-tearDown) tears it down. Each tab screen the engine hands over is one tab (the host does not add it
// as a subview: the tab holds the screen's view controller, AstryxTabScreenSurfaceView.mm); the accessory it hands over
// is the bottom accessory.
//
// Tabs: iOS 18+ uses the UITab API — a UITab per screen (a UISearchTab for `tabBarRole: 'search'`: the iOS 26 floating
// search tab), each with the screen's view controller (the adopted stack's navigation controller, else its container),
// title (`tabBarLabel` or `title`), image, badge, accessibility label and identifier; `tabBarControllerMode` is the
// controller's `mode` (the iPad sidebar). Below 18: classic `viewControllers` with a UITabBarItem each (no search tab, no
// sidebar; a search-role tab is a plain tab with a magnifying glass unless it has an icon). A tab's UITab is rebuilt only
// when its view controller changes (a stack left, or arrived before UIKit asked for the tab's container), keeping the
// selection; a stack that arrives after UIKit holds the container lives in that container (AstryxTabScreenSurfaceView.mm), so
// the UITab, its bar item and the selection stay as they are.
// Known gap (iOS 26): UIKit gives a rebuilt tab's button no accessibility identifier (docs/capabilities/navigation.md).
//
// Selection: `selectedRouteKey` is applied when it (or `selectionNonce`) changes, never on an unrelated update, so a
// native selection the router has not answered is not undone. A tap on another tab selects it natively and reports
// onTabSelect {reselected: false}. A tap on a tab with `tabBarSelectionEnabled: false` keeps the selection and still
// reports onTabSelect {reselected: false} (the router emits tabPress and does not follow it). A tap on the selected tab
// reports onTabSelect {reselected: true}; then, unless its `tabBarRepeatedPressBehavior` is `none` (lead's ruling: the
// native host owns re-select under the system tab bar), an adopted stack deeper than its root pops to its root
// natively when its host's `popToRootEnabled` (router-published) allows it — the stack host reports the pop with
// onNativePop as for any native pop — and otherwise the stack host reports onBackPrevented {source: 'reselect'} (JS
// pops through usePreventRemove); a tab at its root (or without a stack) scrolls its scroll view to the top. UIKit's own re-select handling
// is held off (the host answers NO for the selected tab) so the outcome never depends on the iOS version.
//
// Long press: a long press on a tab button (the tab bar's accessibility elements: matched by the tab's identifier, then
// its label, then by position) reports onTabLongPress and, like a long press on a React pressable, does not select: the
// tap that ends it (within 0.35 s) is refused without a report (measured: the bar selected after a long press).
// Its screen-reader path: each tab button element carries one VoiceOver custom action ("Hold") reporting the same
// onTabLongPress (the Android host's long-clickable items get TalkBack's long-click action by themselves).
//
// iOS 26: `tabBarMinimizeBehavior` is the controller's (it reads the selected tab's content scroll view: the stack's top
// screen's, or a stack-less tab's scroll target). UIKit minimizes on scroll down but stops expanding on the way back up
// once the observed scroll view changed (the library's former useExpandTabBarOnScrollUp), so the host
// follows that scroll view's pan and expands the bar on a drag back past 8 pt, when a tab's page is shown at its top
// (a pop or push in its stack), and on a re-select scroll to the top (expanding = `never` for 0.4 s); the accessory is the controller's `bottomAccessory` (a UITabAccessory
// whose content view holds the accessory's subtree; its `isChromeHidden` removes that UITabAccessory and keeps the same
// content view on screen, see "Accessory chrome" below). Below 26: no minimize; the accessory is docked above the tab bar
// and every tab's safe area grows by its height. `tabBarHidden` animates the bar out (iOS 18+; hidden below);
// `tabBarActiveTintColor`/`tabBarInactiveTintColor` tint the bar's items.
//
// Status bar and home indicator: the tab bar controller forwards to the selected tab's controller (a navigation
// controller forwards to its top screen); it registers with core's AstryxStatusBarForwarding like the stack host.
//
// Simulator evidence only; not a device, accessibility or support claim.
// a11y-alternative: each tab button element carries the VoiceOver custom action AstryxSetTabHoldAction installs ("Hold"),
// reporting the same onTabLongPress (docs/architecture/gesture-accessibility.md).
#import "AstryxTabHoldAction.h"
#import "AstryxTabsHostSurfaceView.h"
#import "AstryxTabScreenSurfaceView.h"
#import "AstryxTabAccessorySurfaceView.h"
#import "AstryxStackHostSurfaceView.h"
#import "AstryxStackScreenSurfaceView.h"
#import "AstryxNavigationWarmUp.h"
#import "AstryxScreenAppearance.h"
#import "AstryxVerticalBar.h"
#import "AstryxTabsHostHost.h"
#import "AstryxSeamColor.h"

#import <AstryxPlatform/AstryxStatusBarForwarding.h>
#import <AstryxPlatform/AstryxViewControllerBoundary.h>
#import <os/log.h>

#include <string>


// BEGIN AstryxTabsDecisions (pure C: packages/react-native/platform/src/__tests__/tabsDecisions.test.ts compiles it)
#include <stdbool.h>

typedef enum {
  AstryxTabTapSelect,   /* another tab: UIKit selects it, the host reports it */
  AstryxTabTapReselect, /* the selected tab again: reported as reselected, then the re-select action */
  AstryxTabTapRefuse,   /* `tabBarSelectionEnabled: false`: not selected, still reported */
} AstryxTabTap;

static AstryxTabTap AstryxTabTapDecide(bool isSelected, bool selectionEnabled)
{
  if (isSelected) return AstryxTabTapReselect;
  return selectionEnabled ? AstryxTabTapSelect : AstryxTabTapRefuse;
}

typedef enum {
  AstryxTabReselectNothing,
  AstryxTabReselectPopToRoot,   /* the tab's stack is deeper than its root and nothing above the root guards removal */
  AstryxTabReselectPrevented,   /* deeper, but a route above the root guards removal: the stack reports it (JS asks) */
  AstryxTabReselectScrollToTop, /* at the root, or no stack */
} AstryxTabReselect;

/** `stackDepth`: screens in the tab's adopted stack (0 = no stack); `popToRootEnabled`: the stack host's (router-
 *  published). Mid-transition does nothing; `none` does nothing at all. */
static AstryxTabReselect AstryxTabReselectDecide(bool repeatedPressNone, int stackDepth, bool popToRootEnabled, bool transitioning)
{
  if (repeatedPressNone) return AstryxTabReselectNothing;
  if (stackDepth > 1) {
    if (transitioning) return AstryxTabReselectNothing;
    return popToRootEnabled ? AstryxTabReselectPopToRoot : AstryxTabReselectPrevented;
  }
  return AstryxTabReselectScrollToTop;
}

/** The router's selection is applied when it asked (the key or the nonce changed), its tab is mounted, and the tab is
 *  not the native selection already. Until its tab mounts the request stays pending. */
static bool AstryxTabsAppliesSelection(bool requested, bool targetMounted, bool alreadySelected)
{
  return requested && targetMounted && !alreadySelected;
}

/** Of `count` tab buttons sorted by their left edge, the one at index `sortedIndex` is tab `sortedIndex` (left to right),
 *  or tab `count - 1 - sortedIndex` under right-to-left; -1 when the counts disagree (no guess). */
static int AstryxTabsButtonTab(int sortedIndex, int buttonCount, int tabCount, bool rtl)
{
  if (buttonCount != tabCount || sortedIndex < 0 || sortedIndex >= buttonCount) return -1;
  return rtl ? buttonCount - 1 - sortedIndex : sortedIndex;
}
/** Scroll-up expansion (UIKit minimizes on scroll down but, for a scroll view it did not observe from the start, does
 *  not expand on the way back up): during one drag, `*from` is the furthest offset in the minimizing direction; a
 *  drag back past `slop` from it expands the bar (once per drag). `invert`: onScrollUp (minimizes scrolling up). */
static bool AstryxTabsDragExpands(double *from, double y, double slop, bool invert)
{
  double toward = invert ? -y : y; /* how far in the minimizing direction */
  double furthest = invert ? -*from : *from;
  if (toward > furthest) {
    *from = y;
    return false;
  }
  return furthest - toward > slop;
}

/** Whether the selected tab's page, shown again (a settled push or pop) or given a new scroll view (its screen's scroll
 *  target moved to another list, or the list re-mounted), shows the whole bar: when that scroll view rests at its top
 *  (`y` within 1 pt of `-adjustedTop`). Scrolled, the bar stays as it is. No scroll view: nothing to follow. */
static bool AstryxTabsShowsBarForPage(bool hasScrollView, double y, double adjustedTop)
{
  return hasScrollView && y <= -adjustedTop + 1;
}

/** Whether replacing a screen's controller would replace its tab: the screen has a tab and UIKit already asked that
 *  tab's provider for the controller the screen has now (recorded by the provider — reading UITab.viewController would
 *  call the provider). The first build (no tab, or one UIKit has not asked) installs a stack directly. */
static bool AstryxTabsTabInstalled(bool selected, bool hasTab, bool providerResolved)
{
  return selected && hasTab && providerResolved;
}

/** Whether a screen keeps its tab: same role (search or not) and UIKit has not resolved the tab's controller yet (the
 *  provider will hand out the current one) or resolved the controller the screen has now. */
static bool AstryxTabsReusesTab(bool sameRole, bool providerResolved, bool sameController)
{
  return sameRole && (!providerResolved || sameController);
}

/** Whether the tabs' first build would select the first tab before the wanted one: no tabs yet, and a wanted tab that is
 *  not the first. Then the wanted tab goes in alone first (UIKit selects it), so UIKit switches tabs once. */
static bool AstryxTabsFirstBuildSelectsFirst(bool noTabsYet, bool hasSelection, bool selectionIsFirst)
{
  return noTabsYet && hasSelection && !selectionIsFirst;
}
// END AstryxTabsDecisions

/** The tab bar's button elements and their left-to-right order (defined with the long press, below; used by the
 *  VoiceOver Hold action too). */
static void AstryxCollectTabButtons(id element, NSMutableArray *buttons, int depth);
static NSArray *AstryxSortedTabButtons(NSArray *buttons, BOOL vertical);

static os_log_t AstryxTabsLog(void)
{
  static os_log_t log;
  static dispatch_once_t once;
  dispatch_once(&once, ^{
    log = os_log_create("org.astryx.platform", "tabs");
  });
  return log;
}

/** How long the bar is held at `never` to expand it before the minimize behaviour returns (the library's former
 *  TAB_BAR_EXPAND_HOLD_MS), and the drag back that expands it (the library's `space.s2`). */
static const NSTimeInterval AstryxTabExpandHold = 0.4;
static const CGFloat AstryxTabExpandSlop = 8;
/** A tap that ends a long press within this time does not select (the long press already acted). */
static const NSTimeInterval AstryxTabLongPressQuiet = 0.35;

/** The docked accessory's height below iOS 26 (UITabAccessory's own height on iOS 26.2, measured). */
static const CGFloat AstryxDockedAccessoryHeight = 48;

@class AstryxTabsHostSurfaceView;

@interface AstryxTabsHostSurfaceView ()
- (void)tabBarControllerDidLayout;
- (void)stack:(UINavigationController *)navigation didSwitchTopScreenStyle:(UIUserInterfaceStyle)style;
@end

#pragma mark - The tab bar controller

@interface AstryxTabBarController : UITabBarController <AstryxScreenStyleFollower>
@property (nonatomic, weak) AstryxTabsHostSurfaceView *host;
@end

@implementation AstryxTabBarController

/** Revision 6: a tab's stack switched its bar to its top screen's `appearance` (AstryxScreenAppearance.h). */
- (void)astryx_stack:(UINavigationController *)navigation didSwitchTopScreenStyle:(UIUserInterfaceStyle)style
{
  [self.host stack:navigation didSwitchTopScreenStyle:style];
}


- (void)viewDidLayoutSubviews
{
  [super viewDidLayoutSubviews];
  [self.host tabBarControllerDidLayout];
}

- (UIViewController *)childViewControllerForStatusBarStyle
{
  return self.selectedViewController;
}

- (UIViewController *)childViewControllerForStatusBarHidden
{
  return self.selectedViewController;
}

- (UIViewController *)childViewControllerForHomeIndicatorAutoHidden
{
  return self.selectedViewController;
}

@end

#pragma mark - The host

@interface AstryxTabsHostSurfaceView () <UITabBarControllerDelegate, UIGestureRecognizerDelegate>
@end

/** Revision 7: a tab's badge fill and words on its bar item (defined below). */
static void AstryxApplyBadgeColors(UITabBarItem *item, AstryxTabScreenSurfaceView *screen);

@implementation AstryxTabsHostSurfaceView {
  AstryxTabBarController *_tabBar;
  NSMutableArray<AstryxTabScreenSurfaceView *> *_screens;
  __weak AstryxTabAccessorySurfaceView *_accessory;
  /** Each screen's UITab (iOS 18+), and back. */
  NSMapTable<AstryxTabScreenSurfaceView *, id> *_tabOfScreen;
  NSMapTable<id, AstryxTabScreenSurfaceView *> *_screenOfTab;
  /** The controller each tab's provider handed to UIKit (absent: UIKit has not asked). Never read UITab.viewController to
   *  test this: the read calls the provider and resolves the tab. */
  NSMapTable<id, UIViewController *> *_resolvedOfTab;
  /**
   * The UITab each controller was handed to (weak controller → its tab). UIKit binds a controller to the first UITab that
   * resolved it ("UIViewController cannot be shared between multiple UITab": a screen's container,
   * resolved by its first tab, came back after its stack left and a new tab asked for it). A controller that already
   * has a tab gets that tab again.
   */
  NSMapTable<UIViewController *, id> *_tabOfController;
  /** The tab controllers (and search roles) as last applied: a change rebuilds the tabs. */
  NSArray<UIViewController *> *_appliedControllers;
  NSArray<NSNumber *> *_appliedRoles;
  /** The screen the tab bar shows (native selection), kept across rebuilds. */
  __weak AstryxTabScreenSurfaceView *_selectedScreen;
  /** The router asked for `selectedRouteKey` (it or the nonce changed) and it is not applied yet. */
  BOOL _selectionRequested;
  /** Rebuilding tabs or selecting programmatically: UIKit's delegate callbacks are not taps. */
  BOOL _applying;
  /** A re-select already handled in should-select (UIKit's did-select must not handle it again). */
  BOOL _reselectHandled;
  UILongPressGestureRecognizer *_longPress;
  /** The engine's child order (screens and the accessory), for the screens' relative order. */
  NSMutableArray<UIView *> *_childOrder;
  /** The docked accessory's container below iOS 26. */
  UIView *_dockedAccessory;
  /** iOS 26, the accessory's chrome hidden: its content view, held in the tab bar controller's view (no UITabAccessory). */
  UIView *_heldAccessoryContent;
  /** iOS 26, the accessory's chrome hidden: the bottom safe area the removed accessory gave the tabs, kept for them. */
  CGFloat _heldAccessoryInset;
  /** iOS 26, held: the content's place relative to the holder (left and right insets, gap above the bar's top or the
   *  safe-area bottom, height), so a resize, rotation or a hidden bar re-places it with the same geometry. */
  UIEdgeInsets _heldAccessoryPlace;
  CGFloat _heldAccessoryHeight;
  /** iOS 26, a chrome toggle in a window (see "Accessory chrome"): the glass that materializes or dematerializes under
   *  the held content, whether it is going to shown glass, when its current animation started and for how long, and
   *  the transition's generation (a finished or replaced animation's completion does nothing). */
  UIVisualEffectView *_chromeGlass;
  BOOL _chromeGlassShowing;
  CFTimeInterval _chromeGlassStart;
  NSTimeInterval _chromeGlassDuration;
  NSUInteger _chromeGlassGeneration;
  /** The selected tab's scroll view the bar's minimize follows, its drag's furthest offset, and the expansion hold. */
  __weak UIScrollView *_observedScrollView;
  double _dragFrom;
  BOOL _dragExpanded;
  NSUInteger _expandGeneration;
  BOOL _expandHolding;
  /** A long press recognized (or ended within AstryxTabLongPressQuiet): a tap that ends it does not select. */
  BOOL _longPressQuiet;
  NSUInteger _longPressGeneration;
  /** A tab-button accessibility-action pass is queued for the next main-queue turn. */
  BOOL _buttonActionsPending;
  /** Each UITab's identifier is unique: a screen's first tab takes its route key, a rebuilt one the key + a generation. */
  NSUInteger _tabGeneration;
  NSMutableSet<NSString *> *_usedTabIdentifiers;
  /**
   * Inside a mount transaction (between will- and did-mount): UIKit's tabs are never rebuilt there — a tab screen that
   * un-adopts a stack mid-transaction (the stack unmounting while this host stays) would hand setTabs: a tab whose
   * controller is in flight (UITab's viewController assert). The end of the transaction syncs once.
   */
  BOOL _inMountTransaction;
  /** A sync is queued for the next main-queue turn (a change outside a mount transaction). */
  BOOL _syncQueued;
  /** Work that must follow the next tabs rebuild (a released stack learns it is no longer adopted only after UIKit let go of it). */
  NSMutableArray<dispatch_block_t> *_afterSync;
  /** The tab bar has been on screen with its tabs (the frame after it first did has been drawn); before that its layout
   *  runs without UIKit's animations (layOutTabBarBeforeFirstFrame). */
  BOOL _tabBarDrawn;
  BOOL _tabBarDrawnPending;
  /** Revision 6: the selected stack's top screen's own style (Unspecified: none), which the tab bar takes over `colorScheme`. */
  UIUserInterfaceStyle _screenStyle;
  /** Revision 6: tab controllers pinned to the host's style while the tab bar controller carries a screen's (value: the pin). */
  NSMapTable<UIViewController *, NSNumber *> *_stylePins;
  // The props, as set through the seam (AstryxTabsHostHost); didUpdateProps applies them.
  NSString *_navigatorKey;
  NSString *_selectedRouteKey;
  int32_t _selectionNonce;
  AstryxTabsHostSeamTabBarMinimizeBehavior _tabBarMinimizeBehavior;
  AstryxTabsHostSeamTabBarControllerMode _tabBarControllerMode;
  BOOL _tabBarHidden;
  AstryxSeamOptionalColor _tabBarActiveTintColor;
  AstryxSeamOptionalColor _tabBarInactiveTintColor;
  AstryxSeamOptionalColor _tabBarBackgroundColor;
  AstryxSeamOptionalColor _tabBarActiveIndicatorColor;
  AstryxTabsHostSeamColorScheme _colorScheme;
  __weak id<AstryxTabsHostEvents> _eventSink;
  /** The tab bar's tints as UIKit colours (the engine's own, or the seam's colours converted). */
  UIColor *_activeTint;
  UIColor *_inactiveTint;
  /** Changed since the last didUpdateProps: the minimize behaviour (ends an expansion hold), `tabBarHidden`. */
  BOOL _minimizeBehaviorChanged;
  BOOL _tabBarHiddenChanged;
}

- (instancetype)initWithFrame:(CGRect)frame
{
  if ((self = [super initWithFrame:frame])) {
    _screens = [NSMutableArray new];
    _childOrder = [NSMutableArray new];
    _tabOfScreen = [NSMapTable weakToStrongObjectsMapTable];
    _screenOfTab = [NSMapTable strongToWeakObjectsMapTable];
    _resolvedOfTab = [NSMapTable weakToWeakObjectsMapTable];
    _tabOfController = [NSMapTable weakToStrongObjectsMapTable];
    _appliedControllers = @[];
    _appliedRoles = @[];
    _tabBar = [AstryxTabBarController new];
    // The launch warm-up's record (AstryxNavigationWarmUp.mm); a host starting also ends the warm-up.
    AstryxNavigationLaunchNote(AstryxNavigationLaunchChromeTabs);
    _tabBar.host = self;
    _tabBar.delegate = self;
    _longPress = [[UILongPressGestureRecognizer alloc] initWithTarget:self action:@selector(tabBarLongPressed:)];
    _longPress.delegate = self;
    _longPress.delaysTouchesBegan = NO;
    // Recognized, it cancels the tab button's touch: a long press does not also select (a React pressable's rule).
    _longPress.cancelsTouchesInView = YES;
    [_tabBar.tabBar addGestureRecognizer:_longPress];
  }
  return self;
}

- (BOOL)usesTabs
{
  if (@available(iOS 18.0, *)) return YES;
  return NO;
}

#pragma mark AstryxTabsHostHost

- (void)setActiveTintUIColor:(UIColor *)active inactiveTintUIColor:(UIColor *)inactive
{
  _activeTint = active;
  _inactiveTint = inactive;
}

@synthesize eventSink = _eventSink;

- (NSString *)navigatorKey
{
  return _navigatorKey;
}

- (void)setNavigatorKey:(NSString *)navigatorKey
{
  _navigatorKey = [navigatorKey copy];
}

- (NSString *)selectedRouteKey
{
  return _selectedRouteKey;
}

// Only a change asks: an unrelated update must not undo a native selection the router has not answered yet.
- (void)setSelectedRouteKey:(NSString *)selectedRouteKey
{
  _selectedRouteKey = [selectedRouteKey copy];
  _selectionRequested = YES;
}

- (int32_t)selectionNonce
{
  return _selectionNonce;
}

- (void)setSelectionNonce:(int32_t)selectionNonce
{
  _selectionNonce = selectionNonce;
  _selectionRequested = YES;
}

- (AstryxTabsHostSeamTabBarMinimizeBehavior)tabBarMinimizeBehavior
{
  return _tabBarMinimizeBehavior;
}

- (void)setTabBarMinimizeBehavior:(AstryxTabsHostSeamTabBarMinimizeBehavior)tabBarMinimizeBehavior
{
  _tabBarMinimizeBehavior = tabBarMinimizeBehavior;
  _minimizeBehaviorChanged = YES;
}

- (AstryxTabsHostSeamTabBarControllerMode)tabBarControllerMode
{
  return _tabBarControllerMode;
}

- (void)setTabBarControllerMode:(AstryxTabsHostSeamTabBarControllerMode)tabBarControllerMode
{
  _tabBarControllerMode = tabBarControllerMode;
}

- (BOOL)tabBarHidden
{
  return _tabBarHidden;
}

- (void)setTabBarHidden:(BOOL)tabBarHidden
{
  _tabBarHidden = tabBarHidden;
  _tabBarHiddenChanged = YES;
}

- (AstryxSeamOptionalColor)tabBarActiveTintColor
{
  return _tabBarActiveTintColor;
}

- (void)setTabBarActiveTintColor:(AstryxSeamOptionalColor)tabBarActiveTintColor
{
  _tabBarActiveTintColor = tabBarActiveTintColor;
  _activeTint = AstryxSeamOptionalUIColor(tabBarActiveTintColor);
}

- (AstryxSeamOptionalColor)tabBarInactiveTintColor
{
  return _tabBarInactiveTintColor;
}

- (void)setTabBarInactiveTintColor:(AstryxSeamOptionalColor)tabBarInactiveTintColor
{
  _tabBarInactiveTintColor = tabBarInactiveTintColor;
  _inactiveTint = AstryxSeamOptionalUIColor(tabBarInactiveTintColor);
}

// The bar's background and active indicator colours are Android's (the drawn and Material bars); iOS keeps them.
- (AstryxSeamOptionalColor)tabBarBackgroundColor
{
  return _tabBarBackgroundColor;
}

- (void)setTabBarBackgroundColor:(AstryxSeamOptionalColor)tabBarBackgroundColor
{
  _tabBarBackgroundColor = tabBarBackgroundColor;
}

- (AstryxSeamOptionalColor)tabBarActiveIndicatorColor
{
  return _tabBarActiveIndicatorColor;
}

- (void)setTabBarActiveIndicatorColor:(AstryxSeamOptionalColor)tabBarActiveIndicatorColor
{
  _tabBarActiveIndicatorColor = tabBarActiveIndicatorColor;
}

- (AstryxTabsHostSeamColorScheme)colorScheme
{
  return _colorScheme;
}

- (void)setColorScheme:(AstryxTabsHostSeamColorScheme)colorScheme
{
  _colorScheme = colorScheme;
}

/** One update: the bar's minimize behaviour, mode, visibility, style and tints, then a requested selection last. */
- (void)didUpdateProps
{
  BOOL minimizeChanged = _minimizeBehaviorChanged;
  BOOL hiddenChanged = _tabBarHiddenChanged;
  _minimizeBehaviorChanged = NO;
  _tabBarHiddenChanged = NO;
  if (@available(iOS 26.0, *)) {
    UITabBarMinimizeBehavior behavior = [self restingMinimizeBehavior];
    // A changed prop ends an expansion hold (expandTabBar); an unrelated update leaves the hold alone.
    if (minimizeChanged) {
      ++_expandGeneration;
      _expandHolding = NO;
    }
    if (!_expandHolding && _tabBar.tabBarMinimizeBehavior != behavior) _tabBar.tabBarMinimizeBehavior = behavior;
  }
  if (@available(iOS 18.0, *)) {
    UITabBarControllerMode mode = UITabBarControllerModeAutomatic;
    switch (_tabBarControllerMode) {
      case AstryxTabsHostSeamTabBarControllerModeTabBar: mode = UITabBarControllerModeTabBar; break;
      case AstryxTabsHostSeamTabBarControllerModeTabSidebar: mode = UITabBarControllerModeTabSidebar; break;
      default: break;
    }
    if (_tabBar.mode != mode) _tabBar.mode = mode;
  }
  if (hiddenChanged || _tabBarHidden != _tabBar.tabBar.hidden) [self applyTabBarHidden:_tabBarHidden];
  // `colorScheme` → the tab bar controller's interface style: the tab bar's material, the accessory and every tab's
  // controllers (a stack tab's navigation controller included) follow it — unless the selected stack's top screen has
  // its own appearance (revision 6, applyTabBarStyle).
  [self applyTabBarStyle];
  UIColor *active = _activeTint;
  UIColor *inactive = _inactiveTint;
  if (_tabBar.tabBar.tintColor != active && ![_tabBar.tabBar.tintColor isEqual:active]) _tabBar.tabBar.tintColor = active;
  if (_tabBar.tabBar.unselectedItemTintColor != inactive && ![_tabBar.tabBar.unselectedItemTintColor isEqual:inactive]) {
    _tabBar.tabBar.unselectedItemTintColor = inactive;
  }
  [self applySelectionIfRequested];
}

#pragma mark Screen appearance

- (UIUserInterfaceStyle)hostStyle
{
  switch (_colorScheme) {
    case AstryxTabsHostSeamColorSchemeLight: return UIUserInterfaceStyleLight;
    case AstryxTabsHostSeamColorSchemeDark: return UIUserInterfaceStyleDark;
    default: return UIUserInterfaceStyleUnspecified;
  }
}

/**
 * The tab bar controller's style: the selected stack's top screen's own (`_screenStyle`), else `colorScheme`. Measured on
 * iOS 26.2 (AstryxScreenAppearance.h): only the CONTROLLER's style moves the Liquid Glass tab bar with
 * a push (the tab bar view's own override leaves it in the other style ~30 frames, then the unselected glyph vanishes and
 * returns). The controller's style would reach every tab's content too, so while a screen's style is on the bar each tab's
 * own controller that sets none is pinned to the host's style (resolved for the context when the host follows it), and
 * the pins go when it leaves. Called inside the stack's alongside animation, so glyphs and tints cross-fade with the push.
 */
- (void)applyTabBarStyle
{
  if (_tabBar == nil) return;
  UIUserInterfaceStyle host = [self hostStyle];
  UIUserInterfaceStyle style = AstryxTabBarStyleFor(host, _screenStyle);
  UIUserInterfaceStyle resolvedHost = host != UIUserInterfaceStyleUnspecified ? host : self.traitCollection.userInterfaceStyle;
  if (_stylePins == nil) _stylePins = [NSMapTable weakToStrongObjectsMapTable];
  // Pins first, so a tab's content never takes the screen's style for a frame (and unpinned after the bar goes back).
  BOOL clearing = _screenStyle == UIUserInterfaceStyleUnspecified;
  if (clearing && _tabBar.overrideUserInterfaceStyle != style) _tabBar.overrideUserInterfaceStyle = style;
  for (UIViewController *child in _appliedControllers ?: @[]) {
    NSNumber *mine = [_stylePins objectForKey:child];
    UIUserInterfaceStyle current = child.overrideUserInterfaceStyle;
    // Its owner (a stack host's `colorScheme`) changed it since: the pin is no longer ours.
    if (mine != nil && current != (UIUserInterfaceStyle)mine.integerValue) {
      [_stylePins removeObjectForKey:child];
      mine = nil;
    }
    UIUserInterfaceStyle own = mine != nil ? UIUserInterfaceStyleUnspecified : current;
    UIUserInterfaceStyle pin = AstryxTabChildPinFor(_screenStyle, own, resolvedHost);
    if (pin != UIUserInterfaceStyleUnspecified) {
      if (current != pin) child.overrideUserInterfaceStyle = pin;
      [_stylePins setObject:@(pin) forKey:child];
    } else if (mine != nil) {
      child.overrideUserInterfaceStyle = UIUserInterfaceStyleUnspecified;
      [_stylePins removeObjectForKey:child];
    }
  }
  if (_tabBar.overrideUserInterfaceStyle != style) {
    _tabBar.overrideUserInterfaceStyle = style;
    AstryxStatusBarSetNeedsUpdate(_tabBar.isViewLoaded ? _tabBar.view : self);
  }
}

/** The tab of `navigation` (its own controller, or the tab controller it sits in), when that tab is the selected one. */
- (BOOL)isSelectedTabStack:(UINavigationController *)navigation
{
  // The tab's controller is the stack's own (adopted) or the container holding it (no walk up the controller tree).
  UIViewController *selected = _tabBar.selectedViewController;
  return selected != nil && (selected == navigation || [selected.childViewControllers containsObject:navigation]);
}

- (void)stack:(UINavigationController *)navigation didSwitchTopScreenStyle:(UIUserInterfaceStyle)style
{
  if (![self isSelectedTabStack:navigation]) return;
  if (_screenStyle == style) {
    // The same screen style: a stack host's own style may have changed (its pins are re-read).
    if (_screenStyle != UIUserInterfaceStyleUnspecified) [self applyTabBarStyle];
    return;
  }
  _screenStyle = style;
  [self applyTabBarStyle];
}

/** A tab switch (or a rebuild): the newly selected tab's stack top decides. */
- (void)followSelectedTabStyle
{
  UIUserInterfaceStyle style = AstryxTopScreenStyleIn(_tabBar.selectedViewController);
  if (style == _screenStyle && style == UIUserInterfaceStyleUnspecified) return;
  _screenStyle = style;
  [self applyTabBarStyle];
}

- (void)traitCollectionDidChange:(UITraitCollection *)previousTraitCollection
{
  [super traitCollectionDidChange:previousTraitCollection];
  // The context's appearance changed: pins made for a host that follows it are re-resolved.
  if (_screenStyle != UIUserInterfaceStyleUnspecified && previousTraitCollection.userInterfaceStyle != self.traitCollection.userInterfaceStyle) [self applyTabBarStyle];
}

- (void)applyTabBarHidden:(BOOL)hidden
{
  BOOL animated = _tabBar.isViewLoaded && _tabBar.view.window != nil;
  if (@available(iOS 18.0, *)) {
    if (_tabBar.isTabBarHidden != hidden) [_tabBar setTabBarHidden:hidden animated:animated];
  } else {
    _tabBar.tabBar.hidden = hidden;
  }
  [self layoutDockedAccessory];
}

#pragma mark Containment (the stack host's)

/** The nearest view controller above the host; in a namespaced runtime, its container (the walk never goes further). */
- (UIViewController *)parentController
{
  return AstryxEnclosingViewController(self);
}

- (void)didMoveToWindow
{
  [super didMoveToWindow];
  if (self.window == nil) {
    [self leaveParentController];
    return;
  }
  // Every tab's icon (a tab not selected has no window of its own): an image URI that waited for the host to be on screen
  // loads now, with the namespace known.
  for (AstryxTabScreenSurfaceView *screen in [_screens copy]) [screen reloadImageIfNamespaceChanged];
  UIViewController *parent = [self parentController];
  if (_tabBar.parentViewController != nil && _tabBar.parentViewController != parent) [self leaveParentController];
  if (_tabBar.parentViewController == nil && parent != nil) {
    os_log_debug(AstryxTabsLog(), "tabs host joins %{public}@", NSStringFromClass(parent.class));
    [parent addChildViewController:_tabBar];
    _tabBar.view.frame = self.bounds;
    _tabBar.view.autoresizingMask = UIViewAutoresizingFlexibleWidth | UIViewAutoresizingFlexibleHeight;
    [self addSubview:_tabBar.view];
    [_tabBar didMoveToParentViewController:parent];
    // Inside a namespaced runtime the tabs never decide the app's status bar (the forwarding skips them anyway).
    if (AstryxBoundaryForController(_tabBar) == nil) {
      AstryxStatusBarRegisterController(_tabBar);
      AstryxStatusBarSetNeedsUpdate(self);
    }
  }
  [self syncTabs];
  // Tabs built before the host had a window (React Native mounts a surface's first screen before it joins the window).
  [self layOutTabBarBeforeFirstFrame];
}

- (void)layoutSubviews
{
  [super layoutSubviews];
  if (_tabBar.view.superview == self && !CGRectEqualToRect(_tabBar.view.frame, self.bounds)) {
    // The host's size arriving after the first build (a later layout pass of the surface) moves the bar's items; before
    // the bar was ever drawn the pill takes its place at once instead of sliding there (the frame change itself starts
    // UIKit's lens animation, so it goes inside too).
    if ([self tabBarLaysOutBeforeFirstFrame]) {
      [self layOutTabBarBeforeFirstFrame];
    } else {
      _tabBar.view.frame = self.bounds;
    }
  }
  [self setNeedsTabButtonAccessibilityActions];
}

- (void)leaveParentController
{
  [self stopObservingScrollView];
  AstryxStatusBarUnregisterController(_tabBar);
  if (_tabBar.parentViewController == nil) return;
  [_tabBar willMoveToParentViewController:nil];
  [_tabBar.view removeFromSuperview];
  [_tabBar removeFromParentViewController];
}

- (void)tearDown
{
  [self leaveParentController];
  ++_expandGeneration;
  ++_longPressGeneration;
  _tabBar.delegate = nil;
  _applying = YES;
  if (@available(iOS 18.0, *)) {
    _tabBar.tabs = @[];
  } else {
    _tabBar.viewControllers = @[];
  }
  _applying = NO;
  ++_chromeGlassGeneration;
  [_chromeGlass removeFromSuperview];
  _chromeGlass = nil;
  if (@available(iOS 26.0, *)) _tabBar.bottomAccessory = nil;
  [_dockedAccessory removeFromSuperview];
  [_heldAccessoryContent removeFromSuperview];
  _heldAccessoryContent = nil;
  _heldAccessoryInset = 0;
  for (AstryxTabScreenSurfaceView *screen in _screens) {
    screen.stackDidShowHandler = nil;
    [screen releaseController];
  }
  [_screens removeAllObjects];
  [_tabOfScreen removeAllObjects];
  [_screenOfTab removeAllObjects];
  _appliedControllers = @[];
  _appliedRoles = @[];
}

#pragma mark Children

- (void)insertScreen:(AstryxTabScreenSurfaceView *)screen atChildIndex:(NSInteger)index
{
  screen.host = self;
  // The engine's index counts the accessory too; the screens keep its relative order.
  NSUInteger position = 0;
  for (NSUInteger i = 0; i < _screens.count; i++) {
    if ([self childIndexOf:_screens[i]] < index) position = i + 1;
  }
  [_screens insertObject:screen atIndex:position];
  [screen seedWithHostSize:self.bounds.size];
  __weak AstryxTabsHostSurfaceView *weakSelf = self;
  __weak AstryxTabScreenSurfaceView *weakScreen = screen;
  screen.stackDidShowHandler = ^{
    [weakSelf tabStackDidShow:weakScreen];
  };
  [self placeChild:screen atIndex:index];
}

- (void)insertAccessory:(AstryxTabAccessorySurfaceView *)accessory atChildIndex:(NSInteger)index
{
  accessory.host = self;
  _accessory = accessory;
  [self placeChild:accessory atIndex:index];
}

- (void)placeChild:(UIView *)child atIndex:(NSInteger)index
{
  [_childOrder removeObject:child];
  [_childOrder insertObject:child atIndex:MIN((NSUInteger)MAX((NSInteger)0, index), _childOrder.count)];
}

- (void)removeScreen:(AstryxTabScreenSurfaceView *)screen
{
  [_childOrder removeObject:screen];
  [_screens removeObject:screen];
  screen.host = nil;
  screen.stackDidShowHandler = nil;
  id tab = [_tabOfScreen objectForKey:screen];
  if (tab != nil) [_screenOfTab removeObjectForKey:tab];
  [_tabOfScreen removeObjectForKey:screen];
  if (_selectedScreen == screen) _selectedScreen = nil;
}

- (void)removeAccessory:(AstryxTabAccessorySurfaceView *)accessory
{
  [_childOrder removeObject:accessory];
  if (accessory != _accessory) return;
  _accessory.host = nil;
  _accessory = nil;
}

- (NSInteger)childIndexOf:(UIView *)child
{
  NSUInteger index = [_childOrder indexOfObject:child];
  return index == NSNotFound ? NSIntegerMax : (NSInteger)index;
}

#pragma mark Content changes

- (void)beginContentChanges
{
  _inMountTransaction = YES;
}

- (void)endContentChanges
{
  _inMountTransaction = NO;
  for (AstryxTabScreenSurfaceView *screen in [_screens copy]) [screen contentDidChange];
  [self syncTabs];
  [self syncAccessory];
  // After the stacks reconciled in this transaction (their own observers): the selected tab's scroll view.
  __weak AstryxTabsHostSurfaceView *weakSelf = self;
  dispatch_async(dispatch_get_main_queue(), ^{
    [weakSelf observeSelectedScrollView];
  });
}

- (BOOL)holdsControllerOf:(AstryxTabScreenSurfaceView *)screen
{
  if (screen == nil) return NO;
  UIViewController *current = screen.tabViewController;
  // Selected or not: UIKit binds a UITab's controller once (its provider runs once), so a changed controller means a new
  // UITab, and setTabs: with a new UITab animates its bar item in from zero size
  // (iOS 26.2's setTabs: resolves every tab's provider at once, so a
  // stack mounting later in a tab not selected replaced its UITab and the bar drew "Ap"/"Them" for ~0.8 s). The first
  // build (no tab yet, or one whose controller UIKit has not asked for) adopts directly.
  if (@available(iOS 18.0, *)) {
    UITab *tab = [_tabOfScreen objectForKey:screen];
    UIViewController *resolved = tab != nil ? [_resolvedOfTab objectForKey:tab] : nil;
    return AstryxTabsTabInstalled(true, tab != nil, resolved != nil && resolved == current);
  }
  return current != nil && current.parentViewController == _tabBar;
}

/** After a selection change: a tab that holds its stack in its container re-checks whether it may adopt it (outside
 *  UIKit's selection callback, so the tabs are not rebuilt inside it); while UIKit holds the container it stays there. */
- (void)adoptDeferredStacks
{
  __weak AstryxTabsHostSurfaceView *weakSelf = self;
  dispatch_async(dispatch_get_main_queue(), ^{
    AstryxTabsHostSurfaceView *host = weakSelf;
    if (host == nil) return;
    for (AstryxTabScreenSurfaceView *screen in [host->_screens copy]) [screen adoptDeferredStackIfHidden];
  });
}

- (void)tabScreenDidChange:(AstryxTabScreenSurfaceView *)screen
{
  if (![_screens containsObject:screen]) return;
  // Inside a mount transaction the end of the transaction syncs once; outside (an image arrived, a deferred adoption),
  // on the next main-queue turn, coalesced — never from inside the caller (a mount instruction, a UIKit callback).
  if (_inMountTransaction) return;
  [self queueSync];
}

/** One sync on the next main-queue turn (coalesced). */
- (void)queueSync
{
  if (_syncQueued) return;
  _syncQueued = YES;
  __weak AstryxTabsHostSurfaceView *weakSelf = self;
  dispatch_async(dispatch_get_main_queue(), ^{
    AstryxTabsHostSurfaceView *host = weakSelf;
    if (host == nil) return;
    host->_syncQueued = NO;
    if (host->_inMountTransaction) return;  // the transaction's end syncs
    [host syncTabs];
  });
}

- (void)afterNextSync:(dispatch_block_t)block
{
  if (_afterSync == nil) _afterSync = [NSMutableArray array];
  [_afterSync addObject:[block copy]];
  if (!_inMountTransaction) [self queueSync];
}

/** Runs the work that waited for the tabs rebuild (after UIKit let go of the old controllers). */
- (void)flushAfterSync
{
  if (_afterSync.count == 0) return;
  NSArray<dispatch_block_t> *blocks = [_afterSync copy];
  [_afterSync removeAllObjects];
  for (dispatch_block_t block in blocks) block();
}

- (void)accessoryDidChange:(AstryxTabAccessorySurfaceView *)accessory
{
  [self layoutDockedAccessory];
}

- (void)accessoryChromeDidChange:(AstryxTabAccessorySurfaceView *)accessory
{
  // A prop update arrives inside a mount transaction; its did-mount syncs. Outside one (a test), sync now.
  if (accessory == _accessory && !_inMountTransaction) [self syncAccessory];
}

/**
 * Until the tab bar has first been drawn with its tabs, its layout runs here, at once and without animation, so the first
 * frame already shows the selection pill on the selected tab. On a cold deep link React Native mounts the first screen
 * before its surface joins the window, so syncTabs builds the tabs off window: the launch tab goes in alone first, and
 * UIKit places its liquid lens (the pill) where one tab sits; the full set changes nothing off window, and the first
 * layout in the window, when the host joins it, moved the lens to the launch tab with UIKit's animation — a slide on the
 * first frames (measured: 74 ms to Apps, 182 ms to Themes). The same holds
 * for a host that gets its size after the first build. After the first frame a change animates as UIKit does (a warm
 * deep link's switch).
 */
- (BOOL)tabBarLaysOutBeforeFirstFrame
{
  return !_tabBarDrawn && !_inMountTransaction && _tabBar.isViewLoaded && _tabBar.view.window != nil && _appliedControllers.count > 0;
}

- (void)layOutTabBarBeforeFirstFrame
{
  if (![self tabBarLaysOutBeforeFirstFrame]) return;
  UITabBarController *tabBar = _tabBar;
  BOOL hosted = tabBar.view.superview == self;
  CGRect bounds = self.bounds;
  [UIView performWithoutAnimation:^{
    if (hosted && !CGRectEqualToRect(tabBar.view.frame, bounds)) tabBar.view.frame = bounds;
    // Never laid out at no size (the host before its layout metrics): the lens would start there and grow into place.
    if (CGRectIsEmpty(tabBar.view.bounds)) return;
    [tabBar.view setNeedsLayout];
    [tabBar.tabBar setNeedsLayout];
    [tabBar.view layoutIfNeeded];
  }];
  if (CGRectIsEmpty(tabBar.view.bounds) || _tabBarDrawnPending) return;
  _tabBarDrawnPending = YES;
  // Two main-queue turns: the current turn's Core Animation commit (the first frame with the bar) has gone out.
  __weak AstryxTabsHostSurfaceView *weakSelf = self;
  dispatch_async(dispatch_get_main_queue(), ^{
    dispatch_async(dispatch_get_main_queue(), ^{
      AstryxTabsHostSurfaceView *host = weakSelf;
      if (host == nil) return;
      host->_tabBarDrawnPending = NO;
      if (host->_tabBar.view.window != nil && !CGRectIsEmpty(host->_tabBar.view.bounds)) host->_tabBarDrawn = YES;
    });
  });
}

#pragma mark Tabs

- (AstryxTabScreenSurfaceView *)screenForRouteKey:(NSString *)key
{
  if (key.length == 0) return nil;
  for (AstryxTabScreenSurfaceView *screen in _screens) {
    if ([screen.routeKey isEqualToString:key]) return screen;
  }
  return nil;
}

/** The screen the tab bar shows. */
- (AstryxTabScreenSurfaceView *)nativeSelectedScreen
{
  if (@available(iOS 18.0, *)) {
    UITab *tab = _tabBar.selectedTab;
    return tab != nil ? [_screenOfTab objectForKey:tab] : nil;
  }
  UIViewController *selected = _tabBar.selectedViewController;
  for (AstryxTabScreenSurfaceView *screen in _screens) {
    if (screen.tabViewController == selected) return screen;
  }
  return nil;
}

/** Rebuilds the tabs when a tab's controller or role changed, then applies every button's data and the selection. */
- (void)syncTabs
{
  // Never rebuilt from inside a mount transaction (didMount runs it once the transaction is applied).
  if (_inMountTransaction) return;
  NSMutableArray<UIViewController *> *controllers = [NSMutableArray array];
  NSMutableArray<NSNumber *> *roles = [NSMutableArray array];
  NSMutableArray<AstryxTabScreenSurfaceView *> *screens = [NSMutableArray array];
  for (AstryxTabScreenSurfaceView *screen in _screens) {
    UIViewController *controller = screen.tabViewController;
    if (controller == nil) continue;
    [controllers addObject:controller];
    [roles addObject:@(screen.isSearchTab)];
    [screens addObject:screen];
  }
  BOOL rebuild = ![controllers isEqualToArray:_appliedControllers] || ![roles isEqualToArray:_appliedRoles];
  if (rebuild) {
    AstryxTabScreenSurfaceView *keep = _selectedScreen;
    if (keep == nil || ![screens containsObject:keep]) keep = [self screenForRouteKey:_selectedRouteKey];
    if (keep == nil) keep = screens.firstObject;
    os_log_debug(AstryxTabsLog(), "tabs rebuilt (%lu)", (unsigned long)screens.count);
    _applying = YES;
    if (@available(iOS 18.0, *)) {
      NSMutableArray<UITab *> *tabs = [NSMutableArray array];
      for (AstryxTabScreenSurfaceView *screen in screens) [tabs addObject:[self tabForScreen:screen]];
      UITab *selected = keep != nil ? [_tabOfScreen objectForKey:keep] : nil;
      if (AstryxTabsFirstBuildSelectsFirst(_tabBar.tabs.count == 0, selected != nil, selected == tabs.firstObject)) {
        // The first build selecting a tab other than the first (a deep link's launch tab): UIKit's setTabs: selects the
        // first tab — resolving its controller and switching to it — before the selection below switches again. The
        // selected tab alone goes in first (UIKit selects it), then every tab (the selection stays), so the first tab
        // is never resolved or shown and UIKit switches once.
        [_tabBar setTabs:@[ selected ] animated:NO];
      }
      if (![tabs isEqualToArray:_tabBar.tabs]) [_tabBar setTabs:tabs animated:NO];
      if (selected != nil && _tabBar.selectedTab != selected) _tabBar.selectedTab = selected;
    } else {
      if (![controllers isEqualToArray:_tabBar.viewControllers ?: @[]]) [_tabBar setViewControllers:controllers animated:NO];
      if (keep.tabViewController != nil && _tabBar.selectedViewController != keep.tabViewController) {
        _tabBar.selectedViewController = keep.tabViewController;
      }
    }
    _applying = NO;
    _selectedScreen = [self nativeSelectedScreen];
    _appliedControllers = [controllers copy];
    _appliedRoles = [roles copy];
    [self layoutDockedAccessory];
    [self layOutTabBarBeforeFirstFrame];
  }
  for (AstryxTabScreenSurfaceView *screen in screens) [self applyButtonOf:screen];
  [self applySelectionIfRequested];
  if (rebuild) [self followSelectedTabStyle];
  [self setNeedsTabButtonAccessibilityActions];
  [self flushAfterSync];
}

/**
 * A UITab identifier: the route key plus a generation. UIKit keys its tab state by identifier, and a rebuilt tab (the
 * screen's controller changed: a stack adopted or given back) that reused the route key was taken for the tab it replaced
 * — selecting it reached that tab's released controller ("Attempting to select a view controller that isn't a child!
 * (null)"). A screen's first tab keeps the plain route key (stable across launches; no customizationIdentifier is set, so no
 * saved sidebar customization depends on it), a rebuilt one takes "key#n". Nothing reads the identifier back: the
 * router's key lives on the screen, the button's test id on the tab. UISearchTab's identifier is UIKit's own (no
 * identifier argument), so a rebuilt search tab cannot be given one.
 */
static NSString *AstryxTabIdentifier(NSString *routeKey, NSUInteger generation)
{
  return generation == 0 ? (routeKey ?: @"") : [NSString stringWithFormat:@"%@#%lu", routeKey ?: @"", (unsigned long)generation];
}

/** The identifier for a new UITab of `routeKey`: the key itself the first time this host uses it, else key#n. */
- (NSString *)nextTabIdentifierFor:(NSString *)routeKey
{
  if (_usedTabIdentifiers == nil) _usedTabIdentifiers = [NSMutableSet set];
  NSString *key = routeKey ?: @"";
  NSString *identifier = [_usedTabIdentifiers containsObject:key] ? AstryxTabIdentifier(key, ++_tabGeneration) : key;
  [_usedTabIdentifiers addObject:key];
  return identifier;
}

/** The screen's UITab: kept while its controller and role are the same (a tab whose controller UIKit has not asked for
 *  yet takes the current one), else a new one. */
- (UITab *)tabForScreen:(AstryxTabScreenSurfaceView *)screen API_AVAILABLE(ios(18.0))
{
  UITab *existing = [_tabOfScreen objectForKey:screen];
  BOOL search = screen.isSearchTab;
  UIViewController *resolved = existing != nil ? [_resolvedOfTab objectForKey:existing] : nil;
  if (existing != nil &&
      AstryxTabsReusesTab([existing isKindOfClass:UISearchTab.class] == search, resolved != nil, resolved == screen.tabViewController)) {
    return existing;
  }
  // The screen's controller is already bound to a UITab (it resolved there before, e.g. the container before the stack
  // was adopted): that tab again, never a second one for the same controller.
  UIViewController *current = screen.tabViewController;
  UITab *owner = current != nil ? [_tabOfController objectForKey:current] : nil;
  if (owner != nil && owner != existing && [owner isKindOfClass:UISearchTab.class] == search) {
    if (existing != nil) [_screenOfTab removeObjectForKey:existing];
    AstryxTabScreenSurfaceView *previousScreen = [_screenOfTab objectForKey:owner];
    if (previousScreen != nil && previousScreen != screen) [_tabOfScreen removeObjectForKey:previousScreen];
    [_tabOfScreen setObject:owner forKey:screen];
    [_screenOfTab setObject:screen forKey:owner];
    return owner;
  }
  __weak AstryxTabScreenSurfaceView *weakScreen = screen;
  __weak AstryxTabsHostSurfaceView *weakSelf = self;
  UIViewController * (^provider)(UITab *) = ^UIViewController *(UITab *tab) {
    UIViewController *controller = weakScreen.tabViewController ?: [UIViewController new];
    AstryxTabsHostSurfaceView *host = weakSelf;
    if (host != nil) {
      // A controller another UITab already holds is never handed to this one: a fresh one stands in.
      UITab *bound = [host->_tabOfController objectForKey:controller];
      if (bound != nil && bound != tab) {
        os_log_error(AstryxTabsLog(), "tab provider: %{public}@ is bound to another UITab; a blank stand-in is handed instead", NSStringFromClass(controller.class));
        controller = [UIViewController new];
      }
      [host->_tabOfController setObject:tab forKey:controller];
    }
    // Revision 7: a tab opened after the last sync shows its badge colours at once.
    AstryxTabScreenSurfaceView *owner = weakScreen;
    if (owner != nil) AstryxApplyBadgeColors(controller.tabBarItem, owner);
    // Never hand UIKit a controller another parent still holds (a stack's own containment, a previous tab's container):
    // UITab asserts on it. It leaves that parent first.
    UIViewController *parent = controller.parentViewController;
    // The tab bar itself, or one of its own children (UIKit's containment of a tab), keeps it.
    BOOL insideTabBar = host != nil && (parent == host->_tabBar || [host->_tabBar.childViewControllers containsObject:parent]);
    // Never a controller inside a navigation controller (an adopted stack's page during a swap).
    if (parent != nil && !insideTabBar && ![parent isKindOfClass:UINavigationController.class]) {
      os_log_error(AstryxTabsLog(), "tab provider: %{public}@ left its parent %{public}@ before UIKit took it", NSStringFromClass(controller.class), NSStringFromClass(parent.class));
      [controller willMoveToParentViewController:nil];
      if (controller.isViewLoaded) [controller.view removeFromSuperview];
      [controller removeFromParentViewController];
    }
    if (host != nil) [host->_resolvedOfTab setObject:controller forKey:tab];
    return controller;
  };
  UITab *tab = search ? [[UISearchTab alloc] initWithViewControllerProvider:provider]
                      : [[UITab alloc] initWithTitle:screen.buttonTitle image:screen.buttonImage identifier:[self nextTabIdentifierFor:screen.routeKey] viewControllerProvider:provider];
  if (existing != nil) [_screenOfTab removeObjectForKey:existing];
  [_tabOfScreen setObject:tab forKey:screen];
  [_screenOfTab setObject:screen forKey:tab];
  return tab;
}

- (void)applyButtonOf:(AstryxTabScreenSurfaceView *)screen
{
  NSString *title = screen.buttonTitle;
  UIImage *image = screen.buttonImage;
  if (@available(iOS 18.0, *)) {
    UITab *tab = [_tabOfScreen objectForKey:screen];
    if (tab == nil) return;
    BOOL search = [tab isKindOfClass:UISearchTab.class];
    // The search tab keeps the system's title and magnifying glass unless the app gave its own.
    if ((!search || title.length > 0) && ![tab.title isEqualToString:title]) tab.title = title;
    if ((!search || image != nil) && tab.image != image) tab.image = image;
    if (tab.badgeValue != screen.badgeValue && ![tab.badgeValue isEqualToString:screen.badgeValue]) tab.badgeValue = screen.badgeValue;
    // Revision 7: UITab carries no badge colour of its own: the bar item of the controller its provider already handed
    // out (never `tab.viewController`, which would run the provider and defeat lazy tabs); a tab not yet created waits
    // for its next sync. Nil restores systemRed and white.
    AstryxApplyBadgeColors([self handedOutControllerOfTab:tab].tabBarItem, screen);
    tab.accessibilityIdentifier = screen.buttonTestID;
    // UITab declares no accessibility label of its own; NSObject's (UIAccessibility) is what UIKit may read.
    tab.accessibilityLabel = screen.buttonAccessibilityLabel;
    return;
  }
  UIViewController *controller = screen.tabViewController;
  if (controller == nil) return;
  UITabBarItem *item = controller.tabBarItem;
  if (image == nil && screen.isSearchTab) image = [UIImage systemImageNamed:@"magnifyingglass"];
  if (![item.title isEqualToString:title]) item.title = title;
  if (item.image != image) item.image = image;
  if (item.badgeValue != screen.badgeValue && ![item.badgeValue isEqualToString:screen.badgeValue]) item.badgeValue = screen.badgeValue;
  AstryxApplyBadgeColors(item, screen);
  item.accessibilityLabel = screen.buttonAccessibilityLabel;
  item.accessibilityIdentifier = screen.buttonTestID;
}

/** The controller a UITab's provider already handed out (`_tabOfController`), or nil if it has not run. */
- (UIViewController *)handedOutControllerOfTab:(UITab *)tab API_AVAILABLE(ios(18.0))
{
  for (UIViewController *controller in _tabOfController.keyEnumerator) {
    if ([_tabOfController objectForKey:controller] == tab) return controller;
  }
  return nil;
}

/** Revision 7: a tab's badge fill and words on its bar item (nil: UIKit's systemRed and white). */
static void AstryxApplyBadgeColors(UITabBarItem *item, AstryxTabScreenSurfaceView *screen)
{
  if (item == nil) return;
  UIColor *fill = screen.badgeColor;
  if (item.badgeColor != fill && ![item.badgeColor isEqual:fill]) item.badgeColor = fill;
  UIColor *words = screen.badgeTextColor;
  NSDictionary<NSAttributedStringKey, id> *attributes = words != nil ? @{NSForegroundColorAttributeName: words} : nil;
  for (NSNumber *state in @[@(UIControlStateNormal), @(UIControlStateSelected)]) {
    [item setBadgeTextAttributes:attributes forState:(UIControlState)state.unsignedIntegerValue];
  }
}

#pragma mark Selection

- (void)applySelectionIfRequested
{
  AstryxTabScreenSurfaceView *target = [self screenForRouteKey:_selectedRouteKey];
  BOOL mounted = target != nil && target.tabViewController != nil && [_appliedControllers containsObject:target.tabViewController];
  AstryxTabScreenSurfaceView *current = [self nativeSelectedScreen];
  if (!AstryxTabsAppliesSelection(_selectionRequested, mounted, current == target)) {
    if (_selectionRequested && mounted) _selectionRequested = NO; // already selected
    return;
  }
  _selectionRequested = NO;
  os_log_debug(AstryxTabsLog(), "select %{public}@ (router)", target.routeKey);
  _applying = YES;
  if (@available(iOS 18.0, *)) {
    UITab *tab = [_tabOfScreen objectForKey:target];
    if (tab != nil) _tabBar.selectedTab = tab;
  } else {
    _tabBar.selectedViewController = target.tabViewController;
  }
  _applying = NO;
  _selectedScreen = [self nativeSelectedScreen];
  [self followSelectedTabStyle];
  AstryxStatusBarSetNeedsUpdate(_tabBar.view);
  [self observeSelectedScrollView];
  [self adoptDeferredStacks];
}

- (void)emitSelectOf:(AstryxTabScreenSurfaceView *)screen reselected:(BOOL)reselected
{
  os_log_debug(AstryxTabsLog(), "tab select %{public}@ reselected %d", screen.routeKey, reselected);
  [_eventSink onTabSelect:_navigatorKey ?: @"" routeKey:screen.routeKey ?: @"" reselected:reselected];
}

/** A tap on `screen`'s button: whether UIKit may select it. */
- (BOOL)shouldSelectScreen:(AstryxTabScreenSurfaceView *)screen
{
  if (screen == nil || _applying) return YES;
  // The tap that ends a long press: the long press already acted (onTabLongPress); a React pressable does not also
  // fire its press.
  if (_longPressQuiet) return NO;
  switch (AstryxTabTapDecide(screen == [self nativeSelectedScreen], screen.selectionEnabled)) {
    case AstryxTabTapReselect: {
      _reselectHandled = YES;
      __weak AstryxTabsHostSurfaceView *weakSelf = self;
      dispatch_async(dispatch_get_main_queue(), ^{
        AstryxTabsHostSurfaceView *host = weakSelf;
        if (host != nil) host->_reselectHandled = NO;
      });
      [self reselect:screen];
      return NO;
    }
    case AstryxTabTapRefuse:
      [self emitSelectOf:screen reselected:NO];
      return NO;
    case AstryxTabTapSelect:
      return YES;
  }
  return YES;
}

- (void)didSelectScreen:(AstryxTabScreenSurfaceView *)screen previous:(AstryxTabScreenSurfaceView *)previous
{
  if (_applying || screen == nil) return;
  if (screen == previous) {
    // UIKit re-selected without asking first: handle it once.
    if (!_reselectHandled) [self reselect:screen];
    return;
  }
  _selectedScreen = screen;
  [self emitSelectOf:screen reselected:NO];
  [self adoptDeferredStacks];
  [self followSelectedTabStyle];
  AstryxStatusBarSetNeedsUpdate(_tabBar.view);
  [self observeSelectedScrollView];
}

- (void)reselect:(AstryxTabScreenSurfaceView *)screen
{
  [self emitSelectOf:screen reselected:YES];
  // The tab's stack, adopted or waiting to be (a lazily mounted stack lives in the container until the tab is left once).
  AstryxStackHostSurfaceView *stack = screen.tabStack;
  UINavigationController *navigation = stack.stackNavigationController;
  AstryxTabReselect action = AstryxTabReselectDecide(!screen.reselectScrollsToTop, (int)screen.stackDepth, stack != nil && stack.popToRootEnabled,
                                                     navigation.transitionCoordinator != nil);
  if (action == AstryxTabReselectPopToRoot) {
    // The stack host reports the screens UIKit removed with onNativePop when the pop settles.
    [navigation popToRootViewControllerAnimated:YES];
  } else if (action == AstryxTabReselectPrevented) {
    // A guarded route above the root (usePreventRemove): JavaScript runs popToTop through its guard.
    [stack reportReselectPrevented];
  } else if (action == AstryxTabReselectScrollToTop) {
    UIScrollView *scrollView = [screen scrollViewForTop];
    if (scrollView != nil) {
      // A collapsed large title comes back as a pull-down past the top brings it (UIKit then settles the offset at the
      // new top); the top alone left the title inline.
      CGFloat extra = AstryxStackCollapsedLargeTitleExtra(navigation);
      CGPoint top = CGPointMake(scrollView.contentOffset.x, -scrollView.adjustedContentInset.top - extra);
      [scrollView setContentOffset:top animated:YES];
    }
    [self expandTabBar];
  }
}

#pragma mark UITabBarControllerDelegate

- (BOOL)tabBarController:(UITabBarController *)tabBarController shouldSelectTab:(UITab *)tab API_AVAILABLE(ios(18.0))
{
  return [self shouldSelectScreen:[_screenOfTab objectForKey:tab]];
}

- (void)tabBarController:(UITabBarController *)tabBarController didSelectTab:(UITab *)selectedTab previousTab:(UITab *)previousTab
    API_AVAILABLE(ios(18.0))
{
  AstryxTabScreenSurfaceView *previous = previousTab != nil ? [_screenOfTab objectForKey:previousTab] : nil;
  [self didSelectScreen:[_screenOfTab objectForKey:selectedTab] previous:previous];
}

- (BOOL)tabBarController:(UITabBarController *)tabBarController shouldSelectViewController:(UIViewController *)viewController
{
  if ([self usesTabs]) return YES;
  return [self shouldSelectScreen:[self screenForController:viewController]];
}

- (void)tabBarController:(UITabBarController *)tabBarController didSelectViewController:(UIViewController *)viewController
{
  if ([self usesTabs]) return;
  [self didSelectScreen:[self screenForController:viewController] previous:_selectedScreen];
}

- (AstryxTabScreenSurfaceView *)screenForController:(UIViewController *)controller
{
  for (AstryxTabScreenSurfaceView *screen in _screens) {
    if (screen.tabViewController == controller) return screen;
  }
  return nil;
}

#pragma mark Long press

- (BOOL)gestureRecognizer:(UIGestureRecognizer *)gestureRecognizer shouldRecognizeSimultaneouslyWithGestureRecognizer:(UIGestureRecognizer *)other
{
  return gestureRecognizer == _longPress;
}

- (void)tabBarLongPressed:(UILongPressGestureRecognizer *)recognizer
{
  if (recognizer.state == UIGestureRecognizerStateEnded || recognizer.state == UIGestureRecognizerStateCancelled ||
      recognizer.state == UIGestureRecognizerStateFailed) {
    if (!_longPressQuiet) return;
    NSUInteger generation = ++_longPressGeneration;
    __weak AstryxTabsHostSurfaceView *weakSelf = self;
    dispatch_after(dispatch_time(DISPATCH_TIME_NOW, (int64_t)(AstryxTabLongPressQuiet * NSEC_PER_SEC)), dispatch_get_main_queue(), ^{
      AstryxTabsHostSurfaceView *host = weakSelf;
      if (host != nil && host->_longPressGeneration == generation) host->_longPressQuiet = NO;
    });
    return;
  }
  if (recognizer.state != UIGestureRecognizerStateBegan) return;
  _longPressQuiet = YES;
  ++_longPressGeneration;
  AstryxTabScreenSurfaceView *screen = [self screenAtTabBarPoint:[recognizer locationInView:_tabBar.tabBar]];
  os_log_debug(AstryxTabsLog(), "tab long press %{public}@", screen.routeKey ?: @"(none)");
  if (screen == nil) return;
  [self reportTabLongPress:screen];
}

- (void)reportTabLongPress:(AstryxTabScreenSurfaceView *)screen
{
  [_eventSink onTabLongPress:_navigatorKey ?: @"" routeKey:screen.routeKey ?: @""];
}

#pragma mark Long press without the gesture (VoiceOver)

/** The long press's screen-reader path: every tab button element (UIKit's, found as the long press finds them) carries
 *  one VoiceOver custom action that reports the same onTabLongPress for its tab (docs/architecture/gesture-accessibility.md).
 *  Set after each layout and each button update, since UIKit rebuilds its buttons; setting the same action again is
 *  idempotent (one Hold action per button, replaced), and an element's other custom actions are never touched. */
- (void)applyTabButtonAccessibilityActions
{
  UITabBar *bar = _tabBar.tabBar;
  if (bar == nil || bar.window == nil) return;
  NSMutableArray *buttons = [NSMutableArray array];
  AstryxCollectTabButtons(bar, buttons, 0);
  NSArray *sorted = AstryxSortedTabButtons(buttons, [self tabBarIsVertical]);
  NSArray<AstryxTabScreenSurfaceView *> *screens = [self screensWithControllers];
  for (id button in sorted) {
    AstryxTabScreenSurfaceView *screen = [self screenForTabButton:button amongSorted:sorted screens:screens];
    if (screen == nil) {
      // Not a tab (the search, accessory, "More" or sidebar button): only our Hold action goes; UIKit's own actions stay.
      AstryxSetTabHoldAction(button, nil);
      continue;
    }
    __weak AstryxTabsHostSurfaceView *weakSelf = self;
    __weak AstryxTabScreenSurfaceView *weakScreen = screen;
    AstryxSetTabHoldAction(button, ^BOOL {
      AstryxTabScreenSurfaceView *target = weakScreen;
      AstryxTabsHostSurfaceView *host = weakSelf;
      if (host == nil || target == nil) return NO;
      [host reportTabLongPress:target];
      return YES;
    });
  }
}

/** Coalesces the button-action pass to the next main-queue turn (layouts arrive in bursts). */
- (void)setNeedsTabButtonAccessibilityActions
{
  if (_buttonActionsPending) return;
  _buttonActionsPending = YES;
  __weak AstryxTabsHostSurfaceView *weakSelf = self;
  dispatch_async(dispatch_get_main_queue(), ^{
    AstryxTabsHostSurfaceView *host = weakSelf;
    if (host == nil) return;
    host->_buttonActionsPending = NO;
    [host applyTabButtonAccessibilityActions];
  });
}

/** The tab bar's button elements (accessibility elements with the button trait), in no particular order. */
static void AstryxCollectTabButtons(id element, NSMutableArray *buttons, int depth)
{
  if (element == nil || depth > 12) return;
  if ([element isKindOfClass:UIView.class] && (((UIView *)element).hidden || ((UIView *)element).alpha < 0.01)) return;
  if ([element isAccessibilityElement]) {
    if (([element accessibilityTraits] & UIAccessibilityTraitButton) != 0) [buttons addObject:element];
    return;
  }
  NSArray *children = [element accessibilityElements];
  if (children == nil && [element isKindOfClass:UIView.class]) children = ((UIView *)element).subviews;
  for (id child in children) AstryxCollectTabButtons(child, buttons, depth + 1);
}

/** The tab buttons in bar order: by their left edge on screen, or their top edge when the bar runs vertically. */
static NSArray *AstryxSortedTabButtons(NSArray *buttons, BOOL vertical)
{
  return [buttons sortedArrayUsingComparator:^NSComparisonResult(id a, id b) {
    CGRect fa = [a accessibilityFrame], fb = [b accessibilityFrame];
    CGFloat ax = vertical ? CGRectGetMinY(fa) : CGRectGetMinX(fa), bx = vertical ? CGRectGetMinY(fb) : CGRectGetMinX(fb);
    return ax < bx ? NSOrderedAscending : ax > bx ? NSOrderedDescending : NSOrderedSame;
  }];
}

/** Whether the tab bar runs vertically (iOS 27.1 presents it so in some window poses): its own geometry says
 *  (AstryxBarIsVertical, the shared rule: taller than wide; an unlaid-out bar is horizontal), never an orientation. */
- (BOOL)tabBarIsVertical
{
  CGSize size = _tabBar.tabBar.bounds.size;
  return AstryxBarIsVertical(size.width, size.height);
}

/** The screens UIKit has a controller for (the ones with a button). */
- (NSArray<AstryxTabScreenSurfaceView *> *)screensWithControllers
{
  return [_screens filteredArrayUsingPredicate:[NSPredicate predicateWithBlock:^BOOL(AstryxTabScreenSurfaceView *screen, NSDictionary *bindings) {
    return screen.tabViewController != nil;
  }]];
}

- (AstryxTabScreenSurfaceView *)screenAtTabBarPoint:(CGPoint)point
{
  UITabBar *bar = _tabBar.tabBar;
  UIWindow *window = bar.window;
  if (window == nil) return nil;
  // Accessibility frames are in screen coordinates: the screen is the window's scene's (a window can be on a display
  // other than the main one).
  UIScreen *screen = window.windowScene.screen ?: window.screen;
  CGPoint onScreen = [bar convertPoint:point toCoordinateSpace:screen.coordinateSpace];
  NSMutableArray *buttons = [NSMutableArray array];
  AstryxCollectTabButtons(bar, buttons, 0);
  id hit = nil;
  for (id button in buttons) {
    if (CGRectContainsPoint([button accessibilityFrame], onScreen)) hit = button;
  }
  if (hit == nil) return nil;
  return [self screenForTabButton:hit amongSorted:AstryxSortedTabButtons(buttons, [self tabBarIsVertical]) screens:[self screensWithControllers]];
}

/** The tab a button element stands for: matched by the tab's identifier, then its label, then by position. */
- (AstryxTabScreenSurfaceView *)screenForTabButton:(id)hit amongSorted:(NSArray *)sorted screens:(NSArray<AstryxTabScreenSurfaceView *> *)screens
{
  NSString *identifier = [hit respondsToSelector:@selector(accessibilityIdentifier)] ? [hit accessibilityIdentifier] : nil;
  NSString *label = [hit accessibilityLabel];
  for (AstryxTabScreenSurfaceView *screen in screens) {
    if (identifier.length > 0 && [identifier isEqualToString:screen.buttonTestID]) return screen;
  }
  // The button's label: exactly a tab's label; else the tab whose label starts it — followed by ',' (UIKit appends the
  // badge, ", 3") or, among several, the longest ("Home" vs "Home Feed").
  AstryxTabScreenSurfaceView *prefixed = nil;
  NSUInteger prefixLength = 0;
  for (AstryxTabScreenSurfaceView *screen in screens) {
    NSString *name = screen.buttonAccessibilityLabel ?: screen.buttonTitle;
    if (label.length == 0 || name.length == 0) continue;
    if ([label isEqualToString:name]) return screen;
    if (![label hasPrefix:name]) continue;
    BOOL commaFollows = [[label substringFromIndex:name.length] hasPrefix:@","];
    NSUInteger strength = name.length + (commaFollows ? 100000 : 0);
    if (strength > prefixLength) {
      prefixLength = strength;
      prefixed = screen;
    }
  }
  if (prefixed != nil) return prefixed;
  // Right-to-left reverses a horizontal bar's order only; a vertical bar reads top to bottom either way (iOS 27.1
  // presents the bar vertically in some window poses; the bar's own geometry says which).
  BOOL rtl = ![self tabBarIsVertical] && _tabBar.tabBar.effectiveUserInterfaceLayoutDirection == UIUserInterfaceLayoutDirectionRightToLeft;
  int tab = AstryxTabsButtonTab((int)[sorted indexOfObject:hit], (int)sorted.count, (int)screens.count, rtl);
  return tab >= 0 ? screens[(NSUInteger)tab] : nil;
}

#pragma mark Minimize (iOS 26)

/** The selected tab's minimize behaviour from the props, as UIKit's. */
- (UITabBarMinimizeBehavior)restingMinimizeBehavior API_AVAILABLE(ios(26.0))
{
  switch (_tabBarMinimizeBehavior) {
    case AstryxTabsHostSeamTabBarMinimizeBehaviorNever: return UITabBarMinimizeBehaviorNever;
    case AstryxTabsHostSeamTabBarMinimizeBehaviorOnScrollDown: return UITabBarMinimizeBehaviorOnScrollDown;
    case AstryxTabsHostSeamTabBarMinimizeBehaviorOnScrollUp: return UITabBarMinimizeBehaviorOnScrollUp;
    default: return UITabBarMinimizeBehaviorAutomatic;
  }
}

/**
 * Follows the selected tab's scroll view (the adopted stack's top screen's, or a stack-less tab's scroll target): its
 * pan reports to the host, which expands the bar on a drag back (UIKit's own expansion stops after the observed scroll
 * view changed: the library's former useExpandTabBarOnScrollUp, measured on the iOS 26/27 simulators:
 * the bar stayed minimized scrolling back up). Adding a target to the scroll view's own pan changes nothing in
 * its recognition.
 */
- (void)stopObservingScrollView
{
  [_observedScrollView.panGestureRecognizer removeTarget:self action:@selector(observedScrollViewPanned:)];
  _observedScrollView = nil;
}

- (void)observeSelectedScrollView
{
  UIScrollView *scrollView = [_selectedScreen scrollViewForTop];
  UIScrollView *previous = _observedScrollView;
  if (scrollView == previous) return;
  [previous.panGestureRecognizer removeTarget:self action:@selector(observedScrollViewPanned:)];
  _observedScrollView = scrollView;
  [scrollView.panGestureRecognizer addTarget:self action:@selector(observedScrollViewPanned:)];
}

- (void)observedScrollViewPanned:(UIPanGestureRecognizer *)pan
{
  UIScrollView *scrollView = _observedScrollView;
  if (scrollView == nil || pan != scrollView.panGestureRecognizer) return;
  if (@available(iOS 26.0, *)) {
    UITabBarMinimizeBehavior resting = [self restingMinimizeBehavior];
    if (resting != UITabBarMinimizeBehaviorOnScrollDown && resting != UITabBarMinimizeBehaviorOnScrollUp) return;
    double y = scrollView.contentOffset.y;
    if (pan.state == UIGestureRecognizerStateBegan) {
      _dragFrom = y;
      _dragExpanded = NO;
    } else if (pan.state == UIGestureRecognizerStateChanged && !_dragExpanded) {
      if (AstryxTabsDragExpands(&_dragFrom, y, AstryxTabExpandSlop, resting == UITabBarMinimizeBehaviorOnScrollUp)) {
        _dragExpanded = YES;
        [self expandTabBar];
      }
    }
  }
}

/** A tab's stack settled a transition, or the tab's page took another scroll view (its scroll target moved to another
 *  list, or the list re-mounted): the scroll view to follow may be new; a page shown at its top shows the whole bar
 *  (UIKit leaves the bar as the covering page, or the scroll view it followed before, left it). */
- (void)tabStackDidShow:(AstryxTabScreenSurfaceView *)screen
{
  if (screen == nil || screen != _selectedScreen) return;
  [self observeSelectedScrollView];
  UIScrollView *scrollView = _observedScrollView;
  if (AstryxTabsShowsBarForPage(scrollView != nil, scrollView.contentOffset.y, scrollView.adjustedContentInset.top)) [self expandTabBar];
}

/** Expands a minimized bar: UIKit has no call for it, but `never` expands it, and the resting behaviour returns after
 *  AstryxTabExpandHold (the bar stays expanded until the page scrolls again). */
- (void)expandTabBar
{
  if (@available(iOS 26.0, *)) {
    UITabBarMinimizeBehavior resting = [self restingMinimizeBehavior];
    if (resting == UITabBarMinimizeBehaviorNever) return;
    _tabBar.tabBarMinimizeBehavior = UITabBarMinimizeBehaviorNever;
    _expandHolding = YES;
    NSUInteger generation = ++_expandGeneration;
    __weak AstryxTabsHostSurfaceView *weakSelf = self;
    dispatch_after(dispatch_time(DISPATCH_TIME_NOW, (int64_t)(AstryxTabExpandHold * NSEC_PER_SEC)), dispatch_get_main_queue(), ^{
      AstryxTabsHostSurfaceView *host = weakSelf;
      if (host == nil || host->_expandGeneration != generation) return;
      host->_expandHolding = NO;
      host->_tabBar.tabBarMinimizeBehavior = [host restingMinimizeBehavior];
    });
  }
}

#pragma mark Accessory

/**
 * Accessory chrome (revision 4, iOS 26). UIKit draws the accessory's glass platter and its press bloom (a smaller inset
 * while pressed) around the content view, outside anything the app renders, and offers no public way to hide only them:
 * UITabAccessory has a content view and nothing else, and UITabBarController only sets or clears `bottomAccessory`.
 * So while the accessory's `isChromeHidden` is true the host clears `bottomAccessory` and keeps the SAME content view
 * instance on screen: first it moves the content view into the tab bar controller's view at the frame it had (a move
 * inside one window: the view never leaves it, so a touch or a drag in progress in it continues), then it clears the
 * accessory without animation. The bottom safe area the accessory gave the tabs is kept for them meanwhile (their
 * additional safe area), so pages do not move. false puts the same content view in a new UITabAccessory, without
 * animation. While held, every layout of the tab bar controller puts the content back at the place it was held at
 * (its side insets and its gap above the bar's top, or the safe-area bottom when the bar is hidden), re-adding it if
 * UIKit took it out in a later pass; UIKit's inline placement beside a minimized bar does not apply (the placement stays
 * as last reported). Mounted hidden, it is held where the docked accessory would be (full width, on the bar).
 *
 * In a window, a toggle is a short native transition of the glass (AstryxAccessoryChromeFadeDuration, ease-in-out, on
 * the UI thread): UIKit's platter does not fade with opacity (glass is drawn whole or not at all below opacity 1; an
 * opacity fade measured on the iOS 26.2 simulator still changed in one frame), so the host shows its own capsule of
 * system glass (UIGlassEffect, regular) at the accessory's place, under the held content, and animates its `effect`:
 * UIKit's own materialize / dematerialize. Hidden: the accessory goes at once as above and the glass dematerializes
 * from shown; shown: the content stays held while the glass materializes, then goes into a new UITabAccessory without
 * animation (UIKit's platter takes the materialized glass's place). The glass takes no touches and is hidden from
 * accessibility; the content is held throughout (touches, layout and accessibility as when held) and never removed
 * mid-transition. A toggle during one turns it around from where it is (in the time already spent). It is a change of
 * material, not movement, so Reduce Motion keeps it. Out of a window there is no transition.
 */
- (void)syncAccessory
{
  AstryxTabAccessorySurfaceView *accessory = _accessory;
  BOOL animated = _tabBar.isViewLoaded && _tabBar.view.window != nil;
  if (@available(iOS 26.0, *)) {
    UITabAccessory *current = _tabBar.bottomAccessory;
    UIView *content = accessory;
    if (accessory != nil && accessory.isChromeHidden && _tabBar.isViewLoaded) {
      BOOL wasShown = current != nil && current.contentView == content;
      [self holdAccessoryContent:content];
      if (animated && (wasShown || (_chromeGlass != nil && _chromeGlassShowing))) {
        [self transitionAccessoryGlassShowing:NO];
      } else if (_chromeGlass != nil && !animated) {
        [self endAccessoryGlass];
      }
      return;
    }
    if (animated && accessory != nil && _heldAccessoryContent != nil && _heldAccessoryContent == content &&
        content.superview == _tabBar.view && current == nil) {
      // Shown from held: the glass materializes under the held content first (finishAccessoryGlass installs it).
      [self transitionAccessoryGlassShowing:YES];
      return;
    }
    [self endAccessoryGlass];
    if (_heldAccessoryContent != nil && _heldAccessoryContent != content) [_heldAccessoryContent removeFromSuperview];
    BOOL wasHeld = _heldAccessoryContent != nil;
    _heldAccessoryContent = nil;
    if (accessory != nil && current.contentView != content) {
      // From held: no animation (the content is already where the accessory puts it).
      [_tabBar setBottomAccessory:[[UITabAccessory alloc] initWithContentView:content] animated:animated && !wasHeld];
    } else if (accessory == nil && current != nil) {
      [_tabBar setBottomAccessory:nil animated:animated];
    }
    if (_heldAccessoryInset != 0) {
      _heldAccessoryInset = 0;
      [self layoutDockedAccessory];
    }
    return;
  }
  // Below 26: docked above the tab bar.
  if (accessory != nil && accessory.superview != _tabBar.view) {
    [_dockedAccessory removeFromSuperview];
    _dockedAccessory = accessory;
    [_tabBar.view addSubview:_dockedAccessory];
  } else if (accessory == nil && _dockedAccessory != nil) {
    [_dockedAccessory removeFromSuperview];
    _dockedAccessory = nil;
  }
  [self layoutDockedAccessory];
}

/** UIKit fades a removed accessory's content view out (alpha 0, measured on the iOS 27.0 simulator, also with
 *  `animated:NO`): the held content is our own view, so it is shown again, at once, without UIKit's fade. */
static void AstryxShowHeldAccessory(UIView *content)
{
  // Only UIKit's fade (an opacity animation) goes; anything else animating the layer is left alone.
  if (content.alpha >= 1 && !content.hidden && [content.layer animationForKey:@"opacity"] == nil) return;
  [content.layer removeAnimationForKey:@"opacity"];
  [UIView performWithoutAnimation:^{
    content.hidden = NO;
    content.alpha = 1;
  }];
}

/** Where a held accessory's bottom gap counts from: the tab bar's top, or the safe-area bottom when the bar is hidden. */
- (CGFloat)heldAccessoryAnchor API_AVAILABLE(ios(26.0))
{
  UIView *holder = _tabBar.view;
  return _tabBar.isTabBarHidden ? CGRectGetMaxY(holder.bounds) - holder.safeAreaInsets.bottom : CGRectGetMinY(_tabBar.tabBar.frame);
}

/** iOS 26, held: at every layout of the tab bar controller (a resize, a rotation, a tab rebuild, the bar hiding) the
 *  content is (back) in the holder, in front, at the place it was held at. A content view UIKit took out in a later pass
 *  comes back (it left the window then). */
- (void)placeHeldAccessory API_AVAILABLE(ios(26.0))
{
  UIView *content = _heldAccessoryContent;
  if (content == nil || !_tabBar.isViewLoaded) return;
  UIView *holder = _tabBar.view;
  if (content.superview != holder) [holder addSubview:content];
  AstryxShowHeldAccessory(content);
  CGFloat bottom = [self heldAccessoryAnchor] - _heldAccessoryPlace.bottom;
  CGRect frame = CGRectMake(_heldAccessoryPlace.left, bottom - _heldAccessoryHeight,
                            MAX(0, CGRectGetWidth(holder.bounds) - _heldAccessoryPlace.left - _heldAccessoryPlace.right), _heldAccessoryHeight);
  CGRect current = content.frame;
  if (fabs(CGRectGetMinX(current) - CGRectGetMinX(frame)) > 0.5 || fabs(CGRectGetMinY(current) - CGRectGetMinY(frame)) > 0.5 ||
      fabs(CGRectGetWidth(current) - CGRectGetWidth(frame)) > 0.5 || fabs(CGRectGetHeight(current) - CGRectGetHeight(frame)) > 0.5) {
    content.frame = frame;
  }
  [holder bringSubviewToFront:content];
  [self placeAccessoryGlass];
}

/** The chrome transition's length: UIKit-like (a bar item or accessory cross-fade). */
static const NSTimeInterval AstryxAccessoryChromeFadeDuration = 0.22;

/** iOS 26: materializes (`showing`) or dematerializes the host's glass under the held content, from where it is: a new
 *  transition starts from the opposite end; one turning around takes the time already spent. */
- (void)transitionAccessoryGlassShowing:(BOOL)showing API_AVAILABLE(ios(26.0))
{
  UIView *content = _heldAccessoryContent;
  UIView *holder = _tabBar.view;
  if (content == nil || content.superview != holder) {
    [self endAccessoryGlass];
    return;
  }
  CFTimeInterval now = CACurrentMediaTime();
  if (_chromeGlass == nil) {
    UIVisualEffectView *glass = [[UIVisualEffectView alloc] initWithEffect:showing ? nil : [UIGlassEffect effectWithStyle:UIGlassEffectStyleRegular]];
    glass.userInteractionEnabled = NO;
    glass.isAccessibilityElement = NO;
    glass.accessibilityElementsHidden = YES;
    glass.accessibilityIdentifier = @"AstryxTabAccessoryChromeGlass";
    glass.cornerConfiguration = [UICornerConfiguration capsuleConfiguration];
    _chromeGlass = glass;
    [holder insertSubview:glass belowSubview:content];
    [self placeAccessoryGlass];
    _chromeGlassShowing = showing;
    _chromeGlassStart = now;
    NSUInteger generation = ++_chromeGlassGeneration;
    // The glass is drawn in its start state first (committed with the accessory's removal in this frame, so the
    // platter is never missing), and the effect animates from the next turn of the run loop: an effect change in the
    // same transaction as the view's first appearance has no drawn start to animate from, and lands in one frame.
    __weak AstryxTabsHostSurfaceView *weakSelf = self;
    dispatch_async(dispatch_get_main_queue(), ^{
      AstryxTabsHostSurfaceView *strongSelf = weakSelf;
      if (strongSelf != nil && strongSelf->_chromeGlassGeneration == generation) {
        strongSelf->_chromeGlassStart = CACurrentMediaTime();
        [strongSelf animateAccessoryGlassFor:AstryxAccessoryChromeFadeDuration];
      }
    });
    return;
  }
  if (_chromeGlassShowing == showing) return;  // Already going there.
  // Turning around: back in the time spent so far (the effect animates from where it is drawn).
  NSTimeInterval duration = MIN(AstryxAccessoryChromeFadeDuration, MAX(0, now - _chromeGlassStart));
  _chromeGlassShowing = showing;
  _chromeGlassStart = now - (AstryxAccessoryChromeFadeDuration - duration);
  [self animateAccessoryGlassFor:duration];
}

/** iOS 26: animates the glass's effect to its current target (`_chromeGlassShowing`) over `duration`. */
- (void)animateAccessoryGlassFor:(NSTimeInterval)duration API_AVAILABLE(ios(26.0))
{
  NSUInteger generation = ++_chromeGlassGeneration;
  _chromeGlassDuration = duration;
  UIVisualEffectView *glass = _chromeGlass;
  UIVisualEffect *target = _chromeGlassShowing ? [UIGlassEffect effectWithStyle:UIGlassEffectStyleRegular] : nil;
  if (duration < 0.01) {
    [UIView performWithoutAnimation:^{
      glass.effect = target;
    }];
    [self finishAccessoryGlass];
    return;
  }
  __weak AstryxTabsHostSurfaceView *weakSelf = self;
  [UIView animateWithDuration:duration
                        delay:0
                      options:UIViewAnimationOptionBeginFromCurrentState | UIViewAnimationOptionCurveEaseInOut |
                              UIViewAnimationOptionAllowUserInteraction
                   animations:^{
                     glass.effect = target;
                   }
                   completion:^(__unused BOOL finished) {
                     AstryxTabsHostSurfaceView *strongSelf = weakSelf;
                     if (strongSelf != nil && strongSelf->_chromeGlassGeneration == generation) [strongSelf finishAccessoryGlass];
                   }];
}

/** iOS 26: the glass reached its end: dematerialized, it goes; materialized, it goes and the held content goes into a
 *  new UITabAccessory (the normal path from held, without animation). */
- (void)finishAccessoryGlass API_AVAILABLE(ios(26.0))
{
  BOOL showing = _chromeGlassShowing;
  [self endAccessoryGlass];
  if (!showing) return;
  AstryxTabAccessorySurfaceView *accessory = _accessory;
  UIView *content = _heldAccessoryContent;
  if (accessory == nil || accessory.isChromeHidden || content == nil || accessory != content) {
    [self syncAccessory];
    return;
  }
  _heldAccessoryContent = nil;
  [_tabBar setBottomAccessory:[[UITabAccessory alloc] initWithContentView:content] animated:NO];
  _heldAccessoryInset = 0;
  [self layoutDockedAccessory];
}

/** iOS 26: no glass transition any more (it finished, the accessory left or changed, or the host left its window). */
- (void)endAccessoryGlass
{
  ++_chromeGlassGeneration;
  [_chromeGlass removeFromSuperview];
  _chromeGlass = nil;
  _chromeGlassShowing = NO;
}

/** iOS 26: the glass sits exactly where the held content is, just under it. */
- (void)placeAccessoryGlass API_AVAILABLE(ios(26.0))
{
  UIVisualEffectView *glass = _chromeGlass;
  UIView *content = _heldAccessoryContent;
  if (glass == nil || content == nil || content.superview == nil) return;
  if (glass.superview != content.superview) [content.superview insertSubview:glass belowSubview:content];
  if (!CGRectEqualToRect(glass.frame, content.frame)) glass.frame = content.frame;
  [content.superview insertSubview:glass belowSubview:content];
}

/** iOS 26: clears `bottomAccessory` and keeps `content` on screen in the tab bar controller's view (see above). */
- (void)holdAccessoryContent:(UIView *)content API_AVAILABLE(ios(26.0))
{
  UIView *holder = _tabBar.view;
  UITabAccessory *current = _tabBar.bottomAccessory;
  if (_heldAccessoryContent == content && content.superview == holder && current == nil) {
    [holder bringSubviewToFront:content];
    return;
  }
  if (_heldAccessoryContent != content) [_heldAccessoryContent removeFromSuperview];
  CGRect frame;
  if (content.superview != nil && content.window != nil && content.window == holder.window) {
    frame = [content.superview convertRect:content.frame toView:holder];
  } else {
    // Never shown in an accessory: where the docked accessory sits (on the tab bar, full width).
    // (UIKit's accessory is a fixed height at every text size, so the held height stays right across Dynamic Type.)
    frame = CGRectMake(0, [self heldAccessoryAnchor] - AstryxDockedAccessoryHeight, CGRectGetWidth(holder.bounds), AstryxDockedAccessoryHeight);
  }
  CGFloat anchor = [self heldAccessoryAnchor];
  _heldAccessoryPlace = UIEdgeInsetsMake(0, CGRectGetMinX(frame), anchor - CGRectGetMaxY(frame), CGRectGetMaxX(holder.bounds) - CGRectGetMaxX(frame));
  _heldAccessoryHeight = CGRectGetHeight(frame);
  UIViewController *selected = _tabBar.selectedViewController;
  CGFloat before = selected.isViewLoaded ? selected.view.safeAreaInsets.bottom : 0;
  // Moved first (inside the window), then the accessory goes: the content view never leaves the window.
  [holder addSubview:content];
  content.frame = frame;
  _heldAccessoryContent = content;
  if (current != nil) [_tabBar setBottomAccessory:nil animated:NO];
  if (content.superview != holder) {
    // UIKit took the content view out with the accessory: put it back (it left the window; a touch in it ended).
    [holder addSubview:content];
    content.frame = frame;
  }
  AstryxShowHeldAccessory(content);
  [holder bringSubviewToFront:content];
  if (current != nil && selected.isViewLoaded) {
    [holder setNeedsLayout];
    [holder layoutIfNeeded];
    CGFloat after = selected.view.safeAreaInsets.bottom - _heldAccessoryInset;
    _heldAccessoryInset = MAX(0, before - after);
    [self layoutDockedAccessory];
  }
}

- (void)tabBarControllerDidLayout
{
  [self layoutDockedAccessory];
}

/** Below 26 the docked accessory sits on the tab bar (or the bottom safe area when the bar is hidden), and every tab's
 *  safe area grows by its height. */
- (void)layoutDockedAccessory
{
  if (@available(iOS 26.0, *)) {
    // iOS 26: the tabs keep the bottom safe area of an accessory whose chrome is hidden (else none is added).
    [self applyAccessoryInset:_heldAccessoryInset];
    [self placeHeldAccessory];
    return;
  }
  CGFloat height = _dockedAccessory != nil ? AstryxDockedAccessoryHeight : 0;
  if (_dockedAccessory != nil && _tabBar.isViewLoaded) {
    UIView *view = _tabBar.view;
    BOOL barHidden = _tabBar.tabBar.hidden;
    if (@available(iOS 18.0, *)) barHidden = _tabBar.isTabBarHidden;
    CGFloat bottom = barHidden ? CGRectGetMaxY(view.bounds) - view.safeAreaInsets.bottom : CGRectGetMinY(_tabBar.tabBar.frame);
    CGRect frame = CGRectMake(0, bottom - height, CGRectGetWidth(view.bounds), height);
    if (!CGRectEqualToRect(_dockedAccessory.frame, frame)) _dockedAccessory.frame = frame;
    [view bringSubviewToFront:_dockedAccessory];
  }
  [self applyAccessoryInset:height];
}

/** Every tab's extra bottom safe area: the docked accessory's height (below 26), a held accessory's inset (iOS 26). */
- (void)applyAccessoryInset:(CGFloat)height
{
  for (UIViewController *controller in _appliedControllers) {
    UIEdgeInsets extra = controller.additionalSafeAreaInsets;
    if (extra.bottom != height) {
      extra.bottom = height;
      controller.additionalSafeAreaInsets = extra;
    }
  }
}

@end
