// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxTabScreenSurfaceView: one tab of the iOS tabs host (the navigation design §3.4, host contract §3.6), free of any
// engine: an engine sets its props through the seam (AstryxTabScreenHost), mounts the tab's content inside it and
// answers what that content is (AstryxTabScreenView.mm is React Native's).
//
// The tab's view controller is one of two (the tabs host installs it as the UITab's, or the classic tab's, controller):
// - Adopted stack: the screen's content is exactly one AstryxStackHost plus any number of AstryxPresentationHost views
//   (they present modally and lay out nothing in place; lead's ruling). The stack's navigation controller is the tab's
//   controller itself, so minimize, the accessory, the status bar and the back swipe see the real navigation
//   controller, and the back swipe pops only that stack (§5.7.4). The stack host is told it is adopted (it skips its own
//   containment). This view then sits at the back of the navigation controller's view, at its size and without touch
//   handling, so it and its children stay in the window: the presentation hosts present only from a view in a window
//   (and find the navigation controller as their presenter through the responder chain).
// - Container: anything else (plain content, a stack beside other views, nothing yet for a tab not visited, or a stack
//   that arrived after UIKit took the container: that stack stays inside it, so the tab keeps its UITab). An
//   AstryxTabContainerController whose view holds this view at (0, 0). It forwards the status bar and home indicator to
//   the controller it holds (a stack host inside the content attaches its navigation controller as its child), and its
//   content scroll view is the screen's scroll target (`scrollViewNativeID` when mounted, else the first vertical scroll view; else the
//   child's), which the tab bar's minimize behaviour reads.
//
// Size: the tab controller's view bounds go to the engine's layout of the tab (`layoutHandler`) synchronously at its every
// layout (seeded with the tabs host's size at mount), and — stack-less or not —
// onScreenInsetsChange carries that view's size and safe area (tab bar and accessory included), so `useScreenInsets()`
// works in a stack-less tab (an adopted stack's own screens report theirs).
//
// Button data: `tabBarLabel` (else `title`), `tabBarIcon` (`sf`: an SF Symbol; `image`: a URI; `glyph`: an SF Symbol of
// that name, else up to two characters drawn) — through AstryxNavigationIconImage, as the stack's bar items: the image
// passes core's icon cache and its project boundary for the tab's runtime namespace (a project: a bundled name, data:, or
// a file the project may read, never a remote image; the app: any), and a remote image loads through the cache's own
// session (no app cookies); this file reads no file and makes no request of its own. Also `tabBarBadge` ('' = none),
// `tabBarAccessibilityLabel`, `tabBarButtonTestID`; the tabs host applies them.
//
// Simulator evidence only; not a device, accessibility or support claim.
#import "AstryxTabScreenSurfaceView.h"
#import <AstryxPlatform/AstryxViewControllerBoundary.h>
#import "AstryxTabsHostSurfaceView.h"
#import "AstryxStackHostSurfaceView.h"
#import "AstryxBackSwipeGate.h"
#import "AstryxContentScrollRule.h"
#import "AstryxNavigationIcon.h"
#import "AstryxVerticalBar.h"
#import "AstryxTabScreenHost.h"
#import "AstryxSeamColor.h"

#import <AstryxPlatform/AstryxPlatformRegistry.h>

// BEGIN AstryxTabContentDecision (pure C: packages/react-native/platform/src/__tests__/tabsDecisions.test.ts compiles it)
#include <stdbool.h>

/** A tab adopts its stack (the navigation controller is the tab's controller) iff it holds exactly one stack host and
 *  nothing else but presentation hosts. */
static bool AstryxTabAdoptsStack(int stackHosts, int presentationHosts, int otherChildren)
{
  return stackHosts == 1 && otherChildren == 0 && presentationHosts >= 0;
}

/** Whether a stack arriving in a tab that shows its container stays in that container instead of being adopted: once
 *  UIKit holds the container (its UITab resolved it — selected or not; iOS 26.2 resolves every tab at setTabs:),
 *  adopting would replace the tab: a replaced selected UITab can stay blank or bounce the selection, and any new UITab's
 *  bar item animates in from zero size. The stack then lives in the container (the stack host's own containment, as a
 *  stack beside other content) for as long as UIKit holds it. A stack replacing an adopted stack, and every give-back,
 *  apply at once. */
static bool AstryxTabDefersAdoption(bool fromContainerToStack, bool containerHeld)
{
  return fromContainerToStack && containerHeld;
}
// END AstryxTabContentDecision

/** A view carrying an engine's scroll target id (React Native's component views answer it). */
@protocol AstryxTabScreenNativeIDCarrier <NSObject>
- (nullable NSString *)nativeId;
@end

@interface AstryxTabScreenSurfaceView ()
- (void)containerDidLayout;
- (nullable UIScrollView *)resolvedScrollTarget;
- (BOOL)prefersVerticalBarDisabled;
@end

#pragma mark - The container controller

@interface AstryxTabContainerController : UIViewController
@property (nonatomic, weak) AstryxTabScreenSurfaceView *screen;
@end

@implementation AstryxTabContainerController


- (void)loadView
{
  UIView *view = [UIView new];
  view.backgroundColor = UIColor.systemBackgroundColor;
  self.view = view;
}

- (void)viewDidLayoutSubviews
{
  [super viewDidLayoutSubviews];
  [self.screen containerDidLayout];
}

- (void)viewSafeAreaInsetsDidChange
{
  [super viewSafeAreaInsetsDidChange];
  [self.screen containerDidLayout];
}

- (void)viewWillAppear:(BOOL)animated
{
  [super viewWillAppear:animated];
  [self.screen containerDidLayout];
}

- (UIViewController *)childViewControllerForStatusBarStyle
{
  return self.childViewControllers.lastObject;
}

- (UIViewController *)childViewControllerForStatusBarHidden
{
  return self.childViewControllers.lastObject;
}

- (UIViewController *)childViewControllerForHomeIndicatorAutoHidden
{
  return self.childViewControllers.lastObject;
}

- (UIScrollView *)contentScrollViewForEdge:(NSDirectionalRectEdge)edge
{
  UIScrollView *own = [super contentScrollViewForEdge:edge];
  if (own != nil) return own;
  return [self.childViewControllers.lastObject contentScrollViewForEdge:edge];
}

- (void)viewDidLoad
{
  [super viewDidLoad];
  AstryxVerticalBarObserveEdge(self);
}

#if defined(__IPHONE_27_1) && __IPHONE_OS_VERSION_MAX_ALLOWED >= __IPHONE_27_1
/** A stack-less tab's `verticalBarBehavior: 'disabled'` keeps the bars horizontal while it is selected (iOS 27.1; the
 *  tab bar controller forwards to its selected tab). A tab holding an adopted stack answers through the stack's top
 *  screen (the navigation controller is the tab's controller then). */
- (UIVerticalBarBehavior)preferredVerticalBarBehavior API_AVAILABLE(ios(27.1))
{
  return self.screen != nil && [self.screen prefersVerticalBarDisabled] ? UIVerticalBarBehaviorDisabled : UIVerticalBarBehaviorAutomatic;
}

/** A stack living inside the container (one waiting to be adopted while the tab is selected, or one beside other
 *  content) answers for the tab, as for the status bar — unless the tab itself asked for horizontal bars. */
- (UIViewController *)childViewControllerForPreferredVerticalBarBehavior API_AVAILABLE(ios(27.1))
{
  if (self.screen != nil && [self.screen prefersVerticalBarDisabled]) return nil;
  return self.childViewControllers.lastObject;
}
#endif

@end

#pragma mark - Images

/** At most this many points on the long side: a tab bar image is about 25 pt; a larger image would overflow the bar. */
static const CGFloat AstryxTabImageMaxSide = 28;

#pragma mark - The screen

@implementation AstryxTabScreenSurfaceView {
  AstryxTabContainerController *_container;
  __weak AstryxStackHostSurfaceView *_adoptedStack;
  /** A stack waiting to be adopted until the tab is not selected (AstryxTabDefersAdoption); it lives in the container. */
  __weak AstryxStackHostSurfaceView *_deferredStack;
  CGSize _reportedSize;
  UIEdgeInsets _reportedInsets;
  AstryxVerticalBarEdge _reportedVerticalBarEdge;
  __weak UIScrollView *_contentScrollView;
  /** The React tag of the view carrying `_contentScrollView` when it was taken (a recycled view mounted again has a new one). */
  NSInteger _contentScrollTag;
  BOOL _noScrollViewUntilMount;
  /** The content scroll view came from the whole-screen fallback while the screen names a scroll target. */
  BOOL _contentFromFallback;
  /** The named scroll target was looked for since the last mount transaction. */
  BOOL _targetLookedUpSinceMount;
  NSString *_routeKey;
  UIImage *_image;
  /** The runtime namespace `_image` was loaded for (nil: the app's), once loaded. */
  NSString *_imageNamespace;
  BOOL _imageNamespaceKnown;
  // The props, as set through the seam (AstryxTabScreenHost); didUpdateProps applies them.
  NSString *_scrollViewNativeID;
  NSString *_title;
  NSString *_tabBarLabel;
  AstryxTabScreenSeamTabBarIcon *_tabBarIcon;
  NSString *_tabBarBadge;
  AstryxSeamOptionalColor _tabBarBadgeColor;
  AstryxSeamOptionalColor _tabBarBadgeTextColor;
  NSString *_tabBarAccessibilityLabel;
  NSString *_tabBarButtonTestID;
  AstryxTabScreenSeamTabBarRole _tabBarRole;
  BOOL _tabBarSelectionEnabled;
  AstryxTabScreenSeamTabBarRepeatedPressBehavior _tabBarRepeatedPressBehavior;
  AstryxTabScreenSeamVerticalBarBehavior _verticalBarBehavior;
  __weak id<AstryxTabScreenEvents> _eventSink;
  /** The badge's colours as UIKit colours (the engine's own, or the seam's converted). */
  UIColor *_badgeUIColor;
  UIColor *_badgeTextUIColor;
  /** Changed since the last didUpdateProps: the icon's source (sf, image, glyph), the rest of the button, the bar preference. */
  BOOL _iconChanged;
  BOOL _buttonChanged;
  BOOL _verticalBarChanged;
}

- (instancetype)initWithFrame:(CGRect)frame
{
  if ((self = [super initWithFrame:frame])) {
    _container = [AstryxTabContainerController new];
    _container.screen = self;
    [_container.view addSubview:self];
    _routeKey = @"";
    _tabBarSelectionEnabled = YES;
  }
  return self;
}

- (NSString *)routeKey
{
  return _routeKey;
}

- (UIViewController *)tabViewController
{
  AstryxStackHostSurfaceView *stack = _adoptedStack;
  if (stack != nil) return stack.stackNavigationController;
  return _container;
}

- (AstryxStackHostSurfaceView *)adoptedStack
{
  return _adoptedStack;
}

- (AstryxStackHostSurfaceView *)tabStack
{
  return _adoptedStack ?: _deferredStack;
}

- (void)adoptDeferredStackIfHidden
{
  if (_deferredStack == nil || [self.host holdsControllerOf:self]) return;
  [self contentDidChange];
}

- (NSString *)buttonTitle
{
  return (_tabBarLabel.length > 0 ? _tabBarLabel : _title) ?: @"";
}

- (UIImage *)buttonImage
{
  return _image;
}

- (NSString *)badgeValue
{
  return _tabBarBadge.length == 0 ? nil : _tabBarBadge;
}

- (UIColor *)badgeColor
{
  return _badgeUIColor;
}

- (UIColor *)badgeTextColor
{
  return _badgeTextUIColor;
}

- (NSString *)buttonAccessibilityLabel
{
  return _tabBarAccessibilityLabel.length == 0 ? nil : _tabBarAccessibilityLabel;
}

- (NSString *)buttonTestID
{
  return _tabBarButtonTestID.length == 0 ? nil : _tabBarButtonTestID;
}

- (BOOL)isSearchTab
{
  return _tabBarRole == AstryxTabScreenSeamTabBarRoleSearch;
}

- (BOOL)selectionEnabled
{
  return _tabBarSelectionEnabled;
}

- (BOOL)reselectScrollsToTop
{
  return _tabBarRepeatedPressBehavior != AstryxTabScreenSeamTabBarRepeatedPressBehaviorNone;
}

- (NSUInteger)stackDepth
{
  AstryxStackHostSurfaceView *stack = [self tabStack];
  return stack != nil ? stack.stackNavigationController.viewControllers.count : 0;
}

static BOOL AstryxTabSameString(NSString *_Nullable a, NSString *_Nullable b)
{
  return [a ?: @"" isEqualToString:b ?: @""];
}

- (void)setBadgeUIColor:(UIColor *)badgeColor textUIColor:(UIColor *)textColor
{
  _badgeUIColor = badgeColor;
  _badgeTextUIColor = textColor;
  _buttonChanged = YES;
}

#pragma mark AstryxTabScreenHost

@synthesize eventSink = _eventSink;

- (void)setRouteKey:(NSString *)routeKey
{
  _routeKey = [routeKey copy] ?: @"";
}

- (NSString *)scrollViewNativeID
{
  return _scrollViewNativeID;
}

- (void)setScrollViewNativeID:(NSString *)scrollViewNativeID
{
  _scrollViewNativeID = [scrollViewNativeID copy];
  [self resetContentScrollView];
}

- (NSString *)title
{
  return _title;
}

- (void)setTitle:(NSString *)title
{
  _title = [title copy];
  _buttonChanged = YES;
}

- (NSString *)tabBarLabel
{
  return _tabBarLabel;
}

- (void)setTabBarLabel:(NSString *)tabBarLabel
{
  _tabBarLabel = [tabBarLabel copy];
  _buttonChanged = YES;
}

- (AstryxTabScreenSeamTabBarIcon *)tabBarIcon
{
  return _tabBarIcon;
}

// The scene alone (the glyph's paint) does not reload: the image follows its source (sf, image, glyph).
- (void)setTabBarIcon:(AstryxTabScreenSeamTabBarIcon *)tabBarIcon
{
  AstryxTabScreenSeamTabBarIcon *before = _tabBarIcon;
  _tabBarIcon = tabBarIcon;
  if (!AstryxTabSameString(before.sf, tabBarIcon.sf) || !AstryxTabSameString(before.glyph, tabBarIcon.glyph) || !AstryxTabSameString(before.image, tabBarIcon.image)) {
    _iconChanged = YES;
  }
}

- (NSString *)tabBarBadge
{
  return _tabBarBadge;
}

- (void)setTabBarBadge:(NSString *)tabBarBadge
{
  _tabBarBadge = [tabBarBadge copy];
  _buttonChanged = YES;
}

- (AstryxSeamOptionalColor)tabBarBadgeColor
{
  return _tabBarBadgeColor;
}

- (void)setTabBarBadgeColor:(AstryxSeamOptionalColor)tabBarBadgeColor
{
  _tabBarBadgeColor = tabBarBadgeColor;
  _badgeUIColor = AstryxSeamOptionalUIColor(tabBarBadgeColor);
  _buttonChanged = YES;
}

- (AstryxSeamOptionalColor)tabBarBadgeTextColor
{
  return _tabBarBadgeTextColor;
}

- (void)setTabBarBadgeTextColor:(AstryxSeamOptionalColor)tabBarBadgeTextColor
{
  _tabBarBadgeTextColor = tabBarBadgeTextColor;
  _badgeTextUIColor = AstryxSeamOptionalUIColor(tabBarBadgeTextColor);
  _buttonChanged = YES;
}

- (NSString *)tabBarAccessibilityLabel
{
  return _tabBarAccessibilityLabel;
}

- (void)setTabBarAccessibilityLabel:(NSString *)tabBarAccessibilityLabel
{
  _tabBarAccessibilityLabel = [tabBarAccessibilityLabel copy];
  _buttonChanged = YES;
}

- (NSString *)tabBarButtonTestID
{
  return _tabBarButtonTestID;
}

- (void)setTabBarButtonTestID:(NSString *)tabBarButtonTestID
{
  _tabBarButtonTestID = [tabBarButtonTestID copy];
  _buttonChanged = YES;
}

- (AstryxTabScreenSeamTabBarRole)tabBarRole
{
  return _tabBarRole;
}

- (void)setTabBarRole:(AstryxTabScreenSeamTabBarRole)tabBarRole
{
  _tabBarRole = tabBarRole;
  _buttonChanged = YES;
}

- (BOOL)tabBarSelectionEnabled
{
  return _tabBarSelectionEnabled;
}

- (void)setTabBarSelectionEnabled:(BOOL)tabBarSelectionEnabled
{
  _tabBarSelectionEnabled = tabBarSelectionEnabled;
}

- (AstryxTabScreenSeamTabBarRepeatedPressBehavior)tabBarRepeatedPressBehavior
{
  return _tabBarRepeatedPressBehavior;
}

- (void)setTabBarRepeatedPressBehavior:(AstryxTabScreenSeamTabBarRepeatedPressBehavior)tabBarRepeatedPressBehavior
{
  _tabBarRepeatedPressBehavior = tabBarRepeatedPressBehavior;
}

- (AstryxTabScreenSeamVerticalBarBehavior)verticalBarBehavior
{
  return _verticalBarBehavior;
}

- (void)setVerticalBarBehavior:(AstryxTabScreenSeamVerticalBarBehavior)verticalBarBehavior
{
  _verticalBarBehavior = verticalBarBehavior;
  _verticalBarChanged = YES;
}

/** One update: the icon reloads (also while none is loaded), the host hears of a changed button, UIKit of the bar preference. */
- (void)didUpdateProps
{
  BOOL iconChanged = _iconChanged || _image == nil;
  BOOL buttonChanged = iconChanged || _buttonChanged;
  BOOL verticalBarChanged = _verticalBarChanged;
  _iconChanged = NO;
  _buttonChanged = NO;
  _verticalBarChanged = NO;
  if (iconChanged) [self loadImage];
  if (buttonChanged) [self.host tabScreenDidChange:self];
  // The vertical bar preference (iOS 27.1) is UIKit's to animate: tell the container the answer changed.
  if (verticalBarChanged) AstryxVerticalBarConfigurationDidChange(_container);
}

/** `verticalBarBehavior: 'disabled'` (iOS 27.1: the bars stay horizontal while this stack-less tab is selected). */
- (BOOL)prefersVerticalBarDisabled
{
  return _verticalBarBehavior == AstryxTabScreenSeamVerticalBarBehaviorDisabled;
}

/**
 * The icon: `sf` first, then `image`, then `glyph` — AstryxNavigationIconImage, with this tab's runtime namespace (the
 * Project boundary: a project's tab draws only what its namespace may read; no remote image). A remote image (the app's
 * runtime only) arrives later: the tab takes it if it still asks for that URI and no SF Symbol took over.
 */
- (void)loadImage
{
  AstryxTabScreenSeamTabBarIcon *icon = _tabBarIcon;
  NSString *sf = icon.sf ?: @"";
  NSString *uri = icon.image ?: @"";
  NSString *glyph = icon.glyph ?: @"";
  NSString *scene = icon.scene ?: @"";
  __weak AstryxTabScreenSurfaceView *weakSelf = self;
  NSString *ns = [self runtimeNamespace];
  // Not on screen yet (no tabs host in a window, no window of its own) and resolved to the app: the namespace may simply
  // not be known yet, so an image URI waits — nothing is read or requested — and the reload when the tab gets its host or
  // a window does the first load. An SF Symbol or glyph draws at once.
  if (uri.length > 0 && ns == nil && (self.host == nil || self.host.window == nil) && self.window == nil) {
    _imageNamespaceKnown = NO;
    _image = AstryxNavigationIconImage(sf, glyph, nil, scene, AstryxTabImageMaxSide, self.traitCollection.displayScale, nil, nil);
    return;
  }
  _imageNamespace = ns;
  _imageNamespaceKnown = YES;
  _image = AstryxNavigationIconImage(sf, glyph, uri, scene, AstryxTabImageMaxSide, self.traitCollection.displayScale, ns, ^(UIImage *loaded) {
    AstryxTabScreenSurfaceView *screen = weakSelf;
    if (screen == nil) return;
    AstryxTabScreenSeamTabBarIcon *current = screen->_tabBarIcon;
    if (![current.image ?: @"" isEqualToString:uri] || current.sf.length > 0) return;
    screen->_image = loaded;
    [screen.host tabScreenDidChange:screen];
  });
}

/** The tab's runtime namespace (a namespaced runtime's), or nil for the app's — as the stack screen's bar chrome. The
 *  tabs host is the view in the surface tree (a tab screen not shown yet lives in a container outside it). */
- (NSString *)runtimeNamespace
{
  UIView *host = self.host;
  return AstryxNavigationRuntimeNamespace(host ?: self);
}

/** The namespace the current icon was loaded for (re-loaded when the tab learns a different one: mounted into its host,
 *  or moved into a window inside an embedder view). */
- (void)reloadImageIfNamespaceChanged
{
  NSString *ns = [self runtimeNamespace];
  if (_imageNamespaceKnown && (ns == _imageNamespace || [ns isEqualToString:_imageNamespace])) return;
  if (_tabBarIcon.image.length == 0) return;
  [self loadImage];
  [self.host tabScreenDidChange:self];
}

- (void)setHost:(AstryxTabsHostSurfaceView *)host
{
  _host = host;
  if (host != nil) [self reloadImageIfNamespaceChanged];
}

- (void)didMoveToWindow
{
  [super didMoveToWindow];
  if (self.window != nil) [self reloadImageIfNamespaceChanged];
}

#pragma mark Content

- (void)contentWillMountFirstStack:(AstryxStackHostSurfaceView *)stack
{
  [self adoptStack:stack];
}

- (void)contentWillUnmountStack:(AstryxStackHostSurfaceView *)stack
{
  if (stack == _adoptedStack) [self adoptStack:nil];
  if (stack == _deferredStack) {
    _deferredStack.didShowHandler = nil;
    _deferredStack = nil;
  }
}

- (void)contentDidChange
{
  _noScrollViewUntilMount = NO;
  _targetLookedUpSinceMount = NO;
  NSUInteger stacks = 0, presentations = 0, others = 0;
  AstryxStackHostSurfaceView *only = nil;
  [_layoutHandler tabScreen:self contentStacks:&stacks stack:&only presentations:&presentations others:&others];
  [self adoptStack:AstryxTabAdoptsStack((int)stacks, (int)presentations, (int)others) ? only : nil];
  [self tabControllerDidLayout];
}

/**
 * Makes `stack` (or nothing) the adopted stack. Giving a stack back goes in this order: this view
 * returns to the container, the tabs host rebuilds the tab with the container (UIKit lets go of the navigation
 * controller), and only then is the stack told it is no longer adopted — told first, it would look for a parent from
 * inside the navigation controller's view and add the navigation controller to itself. Adopting: the stack is told
 * first (it leaves any containment of its own), this view moves to the back of the navigation controller's view, and
 * the tabs host rebuilds the tab with the navigation controller.
 */
- (void)adoptStack:(AstryxStackHostSurfaceView *)stack
{
  AstryxStackHostSurfaceView *previous = _adoptedStack;
  if (previous == stack) return;
  if (stack != nil && AstryxTabDefersAdoption(previous == nil, [self.host holdsControllerOf:self])) {
    // Held in the container (the tab keeps its UITab): the stack keeps its own containment under the container, and
    // its settled transitions still reach the tabs host (scroll view to follow, bar expansion at a page's top).
    if (_deferredStack != stack) {
      _deferredStack.didShowHandler = nil;
      _deferredStack = stack;
      __weak AstryxTabScreenSurfaceView *weakSelf = self;
      stack.didShowHandler = ^{
        AstryxTabScreenSurfaceView *screen = weakSelf;
        if (screen.stackDidShowHandler) screen.stackDidShowHandler();
      };
    }
    return;
  }
  if (_deferredStack != nil && _deferredStack != stack) _deferredStack.didShowHandler = nil;
  _deferredStack = nil;
  _adoptedStack = stack;
  [self resetContentScrollView];
  if (stack != nil) {
    stack.adopted = YES;
    __weak AstryxTabScreenSurfaceView *weakSelf = self;
    stack.didShowHandler = ^{
      AstryxTabScreenSurfaceView *screen = weakSelf;
      if (screen.stackDidShowHandler) screen.stackDidShowHandler();
    };
    UIView *navigationView = stack.stackNavigationController.view;
    self.userInteractionEnabled = NO;
    [navigationView insertSubview:self atIndex:0];
  } else if (_container != nil) {
    self.userInteractionEnabled = YES;
    [_container.view addSubview:self];
  } else {
    [self removeFromSuperview];
  }
  if (previous != nil) {
    // The released stack learns it is no longer adopted only after the tabs host rebuilt the tab with the container
    // (UIKit let go of its navigation controller) — the rebuild now waits for the end of a mount
    // transaction, so this waits for it too.
    void (^release)(void) = ^{
      previous.didShowHandler = nil;
      previous.adopted = NO;
    };
    AstryxTabsHostSurfaceView *host = self.host;
    if (host != nil) {
      [host afterNextSync:release];
    } else {
      release();
    }
  }
  [self.host tabScreenDidChange:self];
}

/** The tab's content scroll view is looked up again (and UIKit's registration of the old one is dropped). */
- (void)resetContentScrollView
{
  _contentScrollView = nil;
  _noScrollViewUntilMount = NO;
  _targetLookedUpSinceMount = NO;
  if (_container.isViewLoaded) [_container setContentScrollView:nil forEdge:NSDirectionalRectEdgeAll];
}

#pragma mark Layout

- (void)containerDidLayout
{
  [self tabControllerDidLayout];
}

- (void)layoutSubviews
{
  [super layoutSubviews];
  // Adopted: the view sits behind the navigation controller's content at its size (its frame is React's otherwise).
  AstryxStackHostSurfaceView *stack = _adoptedStack;
  if (stack != nil && self.superview == stack.stackNavigationController.view) [self tabControllerDidLayout];
}

/**
 * The tab controller's view bounds go to the engine's layout of the tab, synchronously, and its bounds and safe area go
 * out as onScreenInsetsChange.
 */
- (void)tabControllerDidLayout
{
  UIViewController *controller = self.tabViewController;
  if (controller == nil || !controller.isViewLoaded) return;
  UIView *view = controller.view;
  CGSize size = view.bounds.size;
  UIEdgeInsets insets = view.safeAreaInsets;
  if (size.width > 0 && size.height > 0) [_layoutHandler tabScreen:self layoutAtSize:size];
  if (_adoptedStack == nil) [self findContentScrollView];
  if (size.width <= 0 || size.height <= 0) return;
  // The system's vertical bar edge (iOS 27.1): read in the layout pass UIKit tracks, beside the insets it changes.
  AstryxVerticalBarEdge edge = AstryxVerticalBarEdgeOf(view.traitCollection);
  if (CGSizeEqualToSize(size, _reportedSize) && UIEdgeInsetsEqualToEdgeInsets(insets, _reportedInsets) && edge == _reportedVerticalBarEdge) return;
  _reportedSize = size;
  _reportedInsets = insets;
  _reportedVerticalBarEdge = edge;
  AstryxVerticalBarLogReport(@"tab", _routeKey, size, insets, edge);
  [_eventSink onScreenInsetsChange:_routeKey
                              width:size.width
                             height:size.height
                             insets:[[AstryxTabScreenSeamInsetsEventInsets alloc] initWithTop:insets.top right:insets.right bottom:insets.bottom left:insets.left]
                    verticalBarEdge:AstryxVerticalBarEdgeName(edge)];
}

- (void)seedWithHostSize:(CGSize)size
{
  if (size.width <= 0 || size.height <= 0) return;
  UIViewController *controller = self.tabViewController;
  if (controller.isViewLoaded && !CGSizeEqualToSize(controller.view.bounds.size, CGSizeZero)) return;
  [_layoutHandler tabScreen:self seedSize:size];
}

#pragma mark Scroll view (fallback until core's scroll target, §7)

- (UIScrollView *)scrollViewForTop
{
  AstryxStackHostSurfaceView *stack = [self tabStack];
  if (stack != nil) {
    UINavigationController *navigation = stack.stackNavigationController;
    return [navigation.topViewController contentScrollViewForEdge:NSDirectionalRectEdgeTop];
  }
  return [self resolvedScrollTarget] ?: [_container contentScrollViewForEdge:NSDirectionalRectEdgeTop];
}

- (UIScrollView *)resolvedScrollTarget
{
  [self findContentScrollView];
  return _contentScrollView;
}

// TODO: resolve through core's AstryxScrollTargetResolver
// (+resolveNativeID:fromView:owner:, <AstryxPlatform/AstryxScrollTarget.h>) as the stack screen will.
- (void)findContentScrollView
{
  if (_container == nil || _noScrollViewUntilMount) return;
  NSString *nativeID = _scrollViewNativeID ?: @"";
  BOOL hasNativeID = nativeID.length > 0;
  BOOL holdsOne = _contentScrollView != nil && [_contentScrollView isDescendantOfView:self];
  // A held scroll view whose target moved (the id is on another list now) or whose view was mounted again for another
  // list (a new React tag) is looked up again.
  UIView *heldCarrier = holdsOne ? [self carrierOf:_contentScrollView] : nil;
  BOOL heldInTarget = heldCarrier != nil && [[(id)heldCarrier nativeId] isEqualToString:nativeID];
  holdsOne = AstryxContentScrollStillHeld(holdsOne, hasNativeID, _contentFromFallback, heldInTarget) &&
             !(heldCarrier != nil && heldCarrier.tag != _contentScrollTag);
  if (!AstryxContentScrollLooksAgain(holdsOne, _contentFromFallback, hasNativeID, _targetLookedUpSinceMount)) return;
  // The scroll target (§7) when it is mounted; otherwise the whole tab (AstryxContentScrollRule.h).
  UIView *target = hasNativeID ? [self descendantWithNativeID:nativeID from:self] : nil;
  if (hasNativeID) _targetLookedUpSinceMount = YES;
  if (holdsOne && target == nil) return; // still the fallback's
  AstryxContentScrollSearch where = AstryxContentScrollWhere(hasNativeID, target != nil);
  NSMutableArray<UIView *> *queue = [NSMutableArray arrayWithObject:where == AstryxContentScrollInTarget ? target : self];
  while (queue.count > 0) {
    UIView *view = queue.firstObject;
    [queue removeObjectAtIndex:0];
    if ([view isKindOfClass:UIScrollView.class] && !CGSizeEqualToSize(((UIScrollView *)view).contentSize, CGSizeZero)) {
      UIScrollView *scrollView = (UIScrollView *)view;
      if (AstryxContentScrollAccepts(where, AstryxBackSwipeIsHorizontalShape(scrollView))) {
        NSInteger tag = [self carrierOf:scrollView].tag;
        BOOL changed = AstryxContentScrollChanged(_contentScrollView == scrollView, (long)_contentScrollTag, (long)tag);
        _contentScrollTag = tag;
        _contentScrollView = scrollView;
        _contentFromFallback = where == AstryxContentScrollInScreen && hasNativeID;
        // The tab bar's minimize behaviour (iOS 26) and scroll-edge appearance read the selected tab's content scroll view.
        [_container setContentScrollView:scrollView forEdge:NSDirectionalRectEdgeAll];
        // A new scroll view (the target moved to another list, or the list re-mounted): the tabs host follows it as
        // after a settled transition (expansion at the page's top).
        if (changed && self.stackDidShowHandler) self.stackDidShowHandler();
        return;
      }
    }
    // A nested host's screens own their scroll views.
    if ([view isKindOfClass:AstryxStackHostSurfaceView.class]) continue;
    [queue addObjectsFromArray:view.subviews];
  }
  // A mounted target with no scroll view showing content yet (an empty list, not laid out): keep the fallback until the
  // next mount looks again, rather than leaving UIKit with none while the screen still holds it.
  if (AstryxContentScrollOnMiss(holdsOne) == AstryxContentScrollKeepHeld) return;
  [_container setContentScrollView:nil forEdge:NSDirectionalRectEdgeAll];
  _noScrollViewUntilMount = YES;
}

/** The nearest view at or above `scrollView` (inside this screen) that carries a native id: the React component view of
 *  the scroll view (its `nativeId` is the screen's scroll target when it is the target; its `tag` is its React tag). */
- (UIView *)carrierOf:(UIView *)scrollView
{
  for (UIView *view = scrollView; view != nil && view != self; view = view.superview) {
    if ([view respondsToSelector:@selector(nativeId)]) return view;
  }
  return nil;
}

- (UIView *)descendantWithNativeID:(NSString *)nativeID from:(UIView *)view
{
  NSMutableArray<UIView *> *queue = [NSMutableArray arrayWithObject:view];
  while (queue.count > 0) {
    UIView *candidate = queue.firstObject;
    [queue removeObjectAtIndex:0];
    if ([candidate respondsToSelector:@selector(nativeId)] && [[(id<AstryxTabScreenNativeIDCarrier>)candidate nativeId] isEqualToString:nativeID]) return candidate;
    [queue addObjectsFromArray:candidate.subviews];
  }
  return nil;
}

#pragma mark Lifecycle

- (void)releaseController
{
  [self adoptStack:nil];
  [self removeFromSuperview];
  // The engine's content holds this view (an engine's view keeps its UIKit half): let go of it, so neither outlives the other.
  for (UIView *content in [self.subviews copy]) [content removeFromSuperview];
  _container.screen = nil;
  _container = nil;
}

@end
