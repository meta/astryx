// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxStackScreenSurfaceView: one screen of the iOS stack host (the navigation design §3.2–§3.3, host contract §3.6),
// free of any engine: an engine sets its props through the seam (AstryxStackScreenHost), mounts its content inside it and
// hears it through the seam's events and `layoutHandler` (AstryxStackScreenView.mm is React Native's).
//
// Containment: the screen owns a view controller (AstryxScreenController), made with the screen and released by
// `releaseController` once the engine deleted the screen and the controller is out of any stack (the two hold each
// other: the screen the controller, the controller's view this view). The controller's view is a plain UIView that
// UIKit owns — the navigation controller sizes it, moves it during a push or pop and puts it under the bars — and this
// view sits inside it at (0, 0). The engine lays the screen out at the controller view's size: the controller reports
// its view's bounds (and insets, and the screen's window origin) through `layoutHandler`, synchronously, at every
// layout, and a new screen is seeded with the host's size, so the engine's size for the content and UIKit's bounds for
// the controller's view agree before a push's first frame. UIKit animates the controller's view, never this one, so an
// engine's frame update during a push cannot fight the animation.
//
// The host never adds this view as its subview; it puts the controller in its navigation controller. Touches still reach
// the engine's content: the navigation controller's view lives inside the host.
//
// Navigation item (core): title, large title mode (`headerLargeTitleEnabled`), back button visibility
// (`headerBackVisible`), and, while `canPop` is false, a back action that reports onBackPrevented instead of popping
// (iOS 16+). The back title, its display mode and the long-press menu (`headerBackButtonMenuEnabled` and `canPop`)
// belong to the item below (the host applies them). Bar visibility (`headerShown`) follows the top screen in
// viewWillAppear, so UIKit animates it alongside the transition (interactive pops included). The bar chrome — title
// and title view, bar items, menus, badges, header slots, appearance, tint — is AstryxStackScreenChrome's;
// presses and menu rows come back as onBarItemPress / onMenuSelect.
//
// VoiceOver escape (two-finger Z): on the top screen with a screen below, the host pops when `canPop`, else it reports
// onBackPrevented (`escape`).
//
// Back swipe vs horizontal scroll views: AstryxBackSwipeGate on this view decides per touch (§5.7.2; nothing is installed
// on the navigation controller's shared recognizers).
//
// Scroll view: the scroll target (§7) — the view carrying the screen's `scrollViewNativeID` — else the first vertical scroll
// view (breadth first) is the controller's content scroll view (setContentScrollView:forEdge:), so a large title collapses
// with the engine's scroll view (React Native's ScrollView: its UIScrollView is not the controller's view).
//
// Status bar and home indicator: the controller answers the screen's `statusBarStyle`, `statusBarHidden`,
// `statusBarAnimation` and `autoHideHomeIndicator`; the navigation controller forwards to its top screen, and core's
// AstryxRootViewController (the app's root controller) forwards to the navigation controller (AstryxStatusBarForwarding).
//
// Simulator evidence only; not a device, accessibility or support claim.
#import "AstryxStackScreenSurfaceView.h"
#import "AstryxStackHostSurfaceView.h"
#import "AstryxBackSwipeGate.h"
#import "AstryxContentScrollRule.h"
#import "AstryxLargeTitleRule.h"
#import "AstryxScreenLayoutRule.h"
#import "AstryxHeaderSlotSurfaceView.h"
#import "AstryxNavigationWarmUp.h"
#import "AstryxStackScreenChrome.h"
#import "AstryxScreenAppearance.h"
#import "AstryxVerticalBar.h"
#import "AstryxStackScreenHost.h"
#import "AstryxSeamColor.h"

#import <AstryxPlatform/AstryxStatusBarForwarding.h>
#import <AstryxPlatform/AstryxDisplayLinkPolicy.h>
#import <AstryxPlatform/AstryxViewControllerBoundary.h>


/** A view carrying an engine's scroll target id (React Native's component views answer it). */
@protocol AstryxStackScreenNativeIDCarrier <NSObject>
- (nullable NSString *)nativeId;
@end

static BOOL AstryxScreenSameString(NSString *_Nullable a, NSString *_Nullable b)
{
  return [a ?: @"" isEqualToString:b ?: @""];
}

@interface AstryxStackScreenSurfaceView ()
- (void)controllerDidLayout;
- (void)controllerWillAppear:(BOOL)animated;
- (void)controllerDidAppear:(BOOL)animated;
- (void)layoutDirectionDidChange;
- (void)controllerDidDisappear:(BOOL)animated;
- (UIStatusBarStyle)preferredStatusBarStyle;
- (BOOL)prefersStatusBarHidden;
- (UIStatusBarAnimation)preferredStatusBarUpdateAnimation;
- (BOOL)prefersHomeIndicatorAutoHidden;
- (BOOL)prefersVerticalBarDisabled;
- (void)contentSizeCategoryDidChange;
- (void)traitsDidChange;
@end

#pragma mark - Large title metrics

// Measured on an iPhone 17 Pro simulator, iOS 26.2 only (other devices, Dynamic Type sizes and iOS versions
// unmeasured): the bar is 54 pt collapsed and 106 pt with its large title, so the large title adds 52 pt; a bar taller
// than halfway between the two already shows it.
static const CGFloat AstryxCollapsedBarHeight = 54;
static const CGFloat AstryxLargeTitleHeight = 106 - AstryxCollapsedBarHeight;

CGFloat AstryxStackCollapsedLargeTitleExtra(UINavigationController *navigation)
{
  if (navigation == nil || navigation.navigationBarHidden || !navigation.navigationBar.prefersLargeTitles) return 0;
  // Only a large title below the bar row (`Always`) collapses into it; an inline one (iOS 17+) is already in the row.
  if (navigation.topViewController.navigationItem.largeTitleDisplayMode != UINavigationItemLargeTitleDisplayModeAlways) return 0;
  if (navigation.navigationBar.frame.size.height > AstryxCollapsedBarHeight + AstryxLargeTitleHeight / 2) return 0;
  return AstryxLargeTitleHeight;
}

#pragma mark - The screen's controller

/** A display-link target that holds its screen weakly (a CADisplayLink retains its target). */
@interface AstryxBarEdgeLinkTarget : NSObject
@property (nonatomic, weak) AstryxStackScreenSurfaceView *screen;
@end

@interface AstryxStackScreenSurfaceView ()
- (void)barEdgeTick:(CADisplayLink *)link;
@end

@implementation AstryxBarEdgeLinkTarget
- (void)tick:(CADisplayLink *)link
{
  AstryxStackScreenSurfaceView *screen = self.screen;
  if (screen == nil) {
    [link invalidate];
    return;
  }
  [screen barEdgeTick:link];
}
@end

@interface AstryxScreenController : UIViewController <AstryxScreenAppearanceCarrier>
@property (nonatomic, weak) AstryxStackScreenSurfaceView *screen;
@end

@implementation AstryxScreenController

- (void)loadView
{
  UIView *view = [UIView new];
  view.backgroundColor = UIColor.systemBackgroundColor;
  self.view = view;
}

/** The screen's own `appearance` (its overrideUserInterfaceStyle may be a pin to the host's: AstryxScreenStyleOf). */
- (UIUserInterfaceStyle)astryx_screenAppearanceStyle
{
  return self.screen != nil ? self.screen.appearanceStyle : UIUserInterfaceStyleUnspecified;
}

- (void)viewDidLoad
{
  [super viewDidLoad];
  AstryxVerticalBarObserveEdge(self);
}

- (void)viewDidLayoutSubviews
{
  [super viewDidLayoutSubviews];
  [self.screen controllerDidLayout];
}

- (void)viewSafeAreaInsetsDidChange
{
  [super viewSafeAreaInsetsDidChange];
  [self.screen controllerDidLayout];
}

- (void)viewWillTransitionToSize:(CGSize)size withTransitionCoordinator:(id<UIViewControllerTransitionCoordinator>)coordinator
{
  [super viewWillTransitionToSize:size withTransitionCoordinator:coordinator];
  // A rotation moves the screen in the window: re-read its origin once the new size has settled.
  __weak AstryxScreenController *weakSelf = self;
  [coordinator animateAlongsideTransition:nil
                               completion:^(id<UIViewControllerTransitionCoordinatorContext> context) {
                                 [weakSelf.screen refreshWindowOrigin];
                               }];
}

- (void)viewWillAppear:(BOOL)animated
{
  [super viewWillAppear:animated];
  [self.screen controllerWillAppear:animated];
}

- (void)viewDidAppear:(BOOL)animated
{
  [super viewDidAppear:animated];
  [self.screen controllerDidAppear:animated];
}

- (void)viewDidDisappear:(BOOL)animated
{
  [super viewDidDisappear:animated];
  [self.screen controllerDidDisappear:animated];
}

- (void)traitCollectionDidChange:(UITraitCollection *)previousTraitCollection
{
  [super traitCollectionDidChange:previousTraitCollection];
  if (![previousTraitCollection.preferredContentSizeCategory isEqualToString:self.traitCollection.preferredContentSizeCategory]) {
    [self.screen contentSizeCategoryDidChange];
  }
  if (previousTraitCollection.layoutDirection != self.traitCollection.layoutDirection) [self.screen layoutDirectionDidChange];
  if (previousTraitCollection.userInterfaceStyle != self.traitCollection.userInterfaceStyle) {
    [self.screen traitsDidChange];
    AstryxStatusBarSetNeedsUpdate(self.viewIfLoaded);  // an automatic style follows the new appearance
  }
}

// Explicit, never UIKit's automatic answer (it follows the SYSTEM's appearance, not the app's): `statusBarStyle` auto is
// the content colour of the appearance the screen is drawn in (AstryxStatusBarExplicitStyle).
- (UIStatusBarStyle)preferredStatusBarStyle
{
  return AstryxStatusBarExplicitStyle(self.screen != nil ? [self.screen preferredStatusBarStyle] : UIStatusBarStyleDefault, self);
}

- (BOOL)prefersStatusBarHidden
{
  return self.screen != nil && [self.screen prefersStatusBarHidden];
}

- (UIStatusBarAnimation)preferredStatusBarUpdateAnimation
{
  return self.screen != nil ? [self.screen preferredStatusBarUpdateAnimation] : UIStatusBarAnimationFade;
}

- (BOOL)prefersHomeIndicatorAutoHidden
{
  return self.screen != nil && [self.screen prefersHomeIndicatorAutoHidden];
}

#if defined(__IPHONE_27_1) && __IPHONE_OS_VERSION_MAX_ALLOWED >= __IPHONE_27_1
/** `verticalBarBehavior: 'disabled'` keeps this screen's bars horizontal (iOS 27.1 presents nav items, toolbar items and
 *  the tab bar vertically in some window poses); the containers forward to their active child, so the screen's answer
 *  reaches the window. A stable per-screen choice, as UIKit asks. */
- (UIVerticalBarBehavior)preferredVerticalBarBehavior API_AVAILABLE(ios(27.1))
{
  return self.screen != nil && [self.screen prefersVerticalBarDisabled] ? UIVerticalBarBehaviorDisabled : UIVerticalBarBehaviorAutomatic;
}

/** A stack host inside this screen's content (a nested navigator) joins this controller as its child; its top screen
 *  answers for this one, as for the status bar — unless this screen itself asked for horizontal bars. */
- (UIViewController *)childViewControllerForPreferredVerticalBarBehavior API_AVAILABLE(ios(27.1))
{
  if (self.screen != nil && [self.screen prefersVerticalBarDisabled]) return nil;
  return self.childViewControllers.lastObject;
}
#endif

@end

#pragma mark - The screen

@interface AstryxStackScreenSurfaceView () <AstryxStackScreenChromeDelegate>
@end

@implementation AstryxStackScreenSurfaceView {
  AstryxScreenController *_controller;
  AstryxStackScreenChrome *_chrome;
  CGSize _reportedSize;
  UIEdgeInsets _reportedInsets;
  CGFloat _reportedBarBottom;
  AstryxVerticalBarEdge _reportedVerticalBarEdge;
  /** onBarEdge: the last value sent (-1: none yet, or the screen appeared since), the frame-by-frame follower, how long
   *  it keeps following after the content last moved, and the scroll view whose offset is observed. */
  double _reportedBarEdge;
  CADisplayLink *_barEdgeLink;
  CFTimeInterval _barEdgeActiveUntil;
  CFTimeInterval _barEdgeLastTrigger;
  __weak UIScrollView *_barEdgeObserved;
  __weak UIScrollView *_contentScrollView;
  /** The React tag of the view carrying `_contentScrollView` when it was taken (a recycled view mounted again has a new one). */
  NSInteger _contentScrollTag;
  /** The content scroll view whose right-to-left mirror the screen took off (its indicator side then follows UIKit). */
  __weak UIScrollView *_unmirroredScrollView;
  AstryxBackSwipeGate *_backSwipeGate;
  UIBarButtonItem *_preventedBackItem;
  /** refreshWindowOriginAfter: queued one re-read on a running transition. */
  BOOL _originRefreshPending;
  /** applyExtendedLayout waits for a running transition to settle (one completion queued). */
  BOOL _extendedLayoutPending;
  /** The subtree had no scroll view at the last lookup; looked up again only after a content change (contentDidChange). */
  BOOL _noScrollViewUntilMount;
  /** The content scroll view came from the whole-screen fallback while the screen names a scroll target. */
  BOOL _contentFromFallback;
  /** The named scroll target was looked for since the last content change. */
  BOOL _targetLookedUpSinceMount;
  /** The first-screen large-title check ran with the screen in its navigation controller (once per scroll view). */
  BOOL _largeTitleChecked;
  /** How the screen first appeared (AstryxLargeTitleFirstShowEligible): -1 not yet, 0 without an animation, 1 with one. */
  int _firstAppearance;
  /** The nudge moved the scroll view past its top; settled at its rest on a later layout unless the person scrolls. */
  BOOL _largeTitleSettlePending;
  /** The person touched the content scroll view since it was handed over (no nudge or settle after that). */
  BOOL _largeTitleTouched;
  /** The bar height the settle saw at its previous layout (it waits for two equal ones). */
  CGFloat _largeTitleSettleBarHeight;
  NSString *_routeKey;
  __weak id<AstryxStackScreenEvents> _eventSink;
  // The colour props: the seam's values, and as UIKit colours (the seam's converted, or the engine's own:
  // headerTintUIColor and the others).
  AstryxSeamOptionalColor _headerTintColor;
  AstryxStackScreenSeamStackTitleStyle *_headerTitleStyle;
  AstryxStackScreenSeamStackTitleStyle *_headerLargeTitleStyle;
  AstryxStackScreenSeamHeaderStyle *_headerStyle;
  AstryxStackScreenSeamHeaderSearchBarOptions *_headerSearchBarOptions;
  /** The values the last didUpdateProps applied, for what reacts to a change only (bar visibility, status bar, the
   *  vertical bar preference, the appearance, the scroll target). */
  BOOL _appliedHeaderShown;
  BOOL _appliedSearchActive;
  AstryxStackScreenSeamStatusBarStyle _appliedStatusBarStyle;
  BOOL _appliedStatusBarHidden;
  BOOL _appliedAutoHideHomeIndicator;
  AstryxStackScreenSeamVerticalBarBehavior _appliedVerticalBarBehavior;
  AstryxStackScreenSeamAppearance _appliedAppearance;
  NSString *_appliedScrollViewNativeID;
}

- (instancetype)initWithFrame:(CGRect)frame
{
  if ((self = [super initWithFrame:frame])) {
    _firstAppearance = -1;
    _controller = [AstryxScreenController new];
    _controller.screen = self;
    [_controller.view addSubview:self];
    __weak AstryxScreenController *weakController = _controller;
    _backSwipeGate = [[AstryxBackSwipeGate alloc] initWithRoot:self
                                                    navigation:^UINavigationController *_Nullable {
                                                      return weakController.navigationController;
                                                    }];
    _routeKey = @"";
    _chrome = [[AstryxStackScreenChrome alloc] initWithController:_controller view:self delegate:self];
    // The seam's values start at the spec's defaults (an engine then writes only what differs).
    self.active = YES;
    self.headerShown = YES;
    self.headerBackVisible = YES;
    self.headerBackButtonMenuEnabled = YES;
    self.headerShadowVisible = YES;
    self.gestureEnabled = YES;
    self.headerLeftItems = @[];
    self.headerRightItems = @[];
    self.toolbarItems = @[];
    self.safeAreaEdges = @[];
    [self recordAppliedProps];
    _reportedBarEdge = -1;
    // A sheet UIKit lifts for the keyboard moves this screen without a layout of its own (keyboardFrameDidChange:).
    [NSNotificationCenter.defaultCenter addObserver:self
                                           selector:@selector(keyboardFrameDidChange:)
                                               name:UIKeyboardDidChangeFrameNotification
                                             object:nil];
  }
  return self;
}

- (void)dealloc
{
  [NSNotificationCenter.defaultCenter removeObserver:self name:UIKeyboardDidChangeFrameNotification object:nil];
  // A gesture recognizer does not retain its targets, and an engine may recycle the scroll view: never leave this screen on it.
  [self dropLargeTitlePanTarget];
  [self stopFollowingBarEdge];
}

/** Removes this screen from the content scroll view's pan recognizer (before the reference is dropped or changes). */
- (void)dropLargeTitlePanTarget
{
  [_contentScrollView.panGestureRecognizer removeTarget:self action:@selector(largeTitlePanChanged:)];
  [self observeBarEdgeScrollView:nil];
}

#pragma mark The bar's edge (onBarEdge)

static void *AstryxBarEdgeOffsetContext = &AstryxBarEdgeOffsetContext;

/**
 * The navigation bar's bottom edge in this view's coordinates, as drawn now (the presentation layer while UIKit animates
 * the bar: the large title's snap, a push or pop, the bar hiding); 0 with the bar hidden or off the window.
 */
- (double)currentBarEdge
{
  return [self barEdgeDrawn:YES];
}

/**
 * The bar's bottom in this view's coordinates: as drawn in this frame (`drawnNow`: the presentation layer while UIKit
 * animates the bar, else the model layer, which already holds this frame's layout) or where it will rest (the model
 * layer: an animation's end). −1 when not measurable yet, 0 with the bar hidden.
 */
- (double)barEdgeDrawn:(BOOL)drawnNow
{
  UINavigationController *navigation = _controller.navigationController;
  UINavigationBar *bar = navigation.navigationBar;
  // Not measurable yet (the screen or its bar not in a window, the bar not laid out): unknown, never a 0 edge.
  if (navigation == nil || bar == nil || bar.window == nil || self.window == nil) return -1;
  if (navigation.navigationBarHidden && ![self barIsAnimating]) return 0;
  if (bar.hidden) return 0;
  if (CGRectIsEmpty(bar.bounds)) return -1;
  // The presentation layer only while UIKit animates the bar (a snap, a push or pop, the hide): otherwise it still holds
  // the last rendered frame, a frame behind the layout this pass is committing — the row would trail the bar by one
  // display frame through a finger-driven collapse. The model layer is this frame's position.
  CALayer *drawn = drawnNow && [self barIsAnimating] ? (bar.layer.presentationLayer ?: bar.layer) : bar.layer;
  CGPoint bottomInSuper = CGPointMake(0, CGRectGetMaxY(drawn.frame));
  // A shown bar whose bottom is at or above the window's top safe-area inset is not laid out yet (a cold launch's first
  // pass): unknown, never an edge over the status bar. Measured in window coordinates, where both numbers are reliable;
  // the edge itself goes out in this view's coordinates.
  CGPoint inWindow = [bar.superview convertPoint:bottomInSuper toView:nil];
  if (inWindow.y <= self.window.safeAreaInsets.top + 0.5) return -1;
  CGPoint bottom = [bar.superview convertPoint:bottomInSuper toView:self];
  return MAX(0, bottom.y);
}

/** UIKit animating the bar or anything in it (its frame during a snap, its content during a push or pop). Only the bar's
 *  layer and its direct sublayers: the large title is hosted outside the bar on iOS 26, which the short follow window
 *  after each trigger covers; a glass bar's own long-running material animations are bounded by the follow ceiling. */
- (BOOL)barIsAnimating
{
  CALayer *layer = _controller.navigationController.navigationBar.layer;
  if (layer.animationKeys.count > 0) return YES;
  // The content settling after a release (a scroll-view bounds animation) moves the bar with it.
  if (_contentScrollView.layer.animationKeys.count > 0) return YES;
  for (CALayer *sublayer in layer.sublayers) {
    if (sublayer.animationKeys.count > 0) return YES;
  }
  return NO;
}

/** Sends the edge when it moved (AstryxBarEdgeShouldEmit), or always on the screen's appearance. Only the screen that is
 *  showing reports: the top one, or — during a push or pop — both screens moving in and out (keyed by routeKey). */
- (void)reportBarEdge
{
  [self reportBarEdgeDrawn:YES];
}

- (void)reportBarEdgeDrawn:(BOOL)drawnNow
{
  UINavigationController *navigation = _controller.navigationController;
  if (navigation == nil || self.window == nil) return;
  if (navigation.topViewController != _controller && navigation.transitionCoordinator == nil) return;
  double edge = [self barEdgeDrawn:drawnNow];
  if (edge < 0) return;  // not measurable yet: the next layout or frame reports it
  // At rest (the model read at the follow's end) the exact value goes out, however small the difference: a drawn
  // value within the half-point filter of the rest would otherwise stay (a hairline seam at 3×: row 168.33, bar 168).
  BOOL rest = !drawnNow && _reportedBarEdge >= 0 && fabs(edge - _reportedBarEdge) > 0.01;
  if (!rest && !AstryxBarEdgeShouldEmit(_reportedBarEdge, edge, _reportedBarEdge < 0)) return;
  _reportedBarEdge = edge;
  [_eventSink onBarEdge:_routeKey barBottom:edge];
}

/**
 * Follows the edge frame by frame for at least `seconds` after this trigger (a scroll, a layout, an appearance, the bar
 * shown or hidden), and while the bar animates or a push/pop runs — never longer than the ceiling after the last trigger
 * (AstryxBarEdgeKeepsFollowing): the next trigger starts it again.
 */
- (void)followBarEdgeFor:(CFTimeInterval)seconds
{
  CFTimeInterval now = CACurrentMediaTime();
  _barEdgeLastTrigger = now;
  _barEdgeActiveUntil = MAX(_barEdgeActiveUntil, now + seconds);
  if (_barEdgeLink != nil || self.window == nil) return;
  AstryxBarEdgeLinkTarget *target = [AstryxBarEdgeLinkTarget new];
  target.screen = self;
  _barEdgeLink = [CADisplayLink displayLinkWithTarget:target selector:@selector(tick:)];
  AstryxDisplayLinkApplyPolicy(_barEdgeLink, AstryxDisplayLinkPhaseAnimating);
  [_barEdgeLink addToRunLoop:NSRunLoop.mainRunLoop forMode:NSRunLoopCommonModes];
}

- (void)barEdgeTick:(CADisplayLink *)link
{
  [self reportBarEdge];
  BOOL transitioning = _controller.navigationController.transitionCoordinator != nil;
  if (self.window == nil || !AstryxBarEdgeKeepsFollowing(CACurrentMediaTime(), _barEdgeActiveUntil, _barEdgeLastTrigger,
                                                         [self barIsAnimating], transitioning)) {
    [self stopFollowingBarEdgeReporting:YES];
  }
}

- (void)stopFollowingBarEdge
{
  [self stopFollowingBarEdgeReporting:NO];
}

/** Ends the follow; `reporting` (its natural end, the screen still shown) sends where the bar rests. */
- (void)stopFollowingBarEdgeReporting:(BOOL)reporting
{
  // The last value once more to the engine as the follow ends (barEdgeRestsAt:): an animation driver attached just after
  // the screen mounted misses values sent before it existed, and nothing else would re-send an unchanged edge.
  // And where the bar rests: the follow can end while an animation (the bar's, or the content's settle after a release)
  // still runs, or the bar can come to rest between snap points (iOS 27: 165.67 after a short pan) — the model layer is
  // the resting value, sent when it differs.
  if (reporting && _barEdgeLink != nil && self.window != nil) {
    double sent = _reportedBarEdge;
    [self reportBarEdgeDrawn:NO];
    if (_reportedBarEdge == sent && _reportedBarEdge >= 0) [_layoutHandler stackScreen:self barEdgeRestsAt:_reportedBarEdge];
  }
  [_barEdgeLink invalidate];
  _barEdgeLink = nil;
}

/** Observes the content scroll view's offset (the finger-driven collapse and deceleration move the bar every frame). */
- (void)observeBarEdgeScrollView:(UIScrollView *)scrollView
{
  UIScrollView *observed = _barEdgeObserved;
  if (observed == scrollView) return;
  if (observed != nil) [observed removeObserver:self forKeyPath:@"contentOffset" context:AstryxBarEdgeOffsetContext];
  _barEdgeObserved = scrollView;
  if (scrollView != nil) [scrollView addObserver:self forKeyPath:@"contentOffset" options:0 context:AstryxBarEdgeOffsetContext];
}

- (void)observeValueForKeyPath:(NSString *)keyPath ofObject:(id)object change:(NSDictionary *)change context:(void *)context
{
  if (context != AstryxBarEdgeOffsetContext) {
    [super observeValueForKeyPath:keyPath ofObject:object change:change context:context];
    return;
  }
  [_chrome contentScrollViewDidScroll];
  // The bar lays out after the offset changes: read it this frame and the next ones (the follower), until it settles.
  [self reportBarEdge];
  [self followBarEdgeFor:0.25];
}

- (UIViewController *)controller
{
  return _controller;
}

- (NSString *)routeKey
{
  return _routeKey;
}

- (BOOL)isActive
{
  return self.active;
}

- (NSString *)backButtonTitle
{
  return self.hasHeaderBackTitle ? (self.headerBackTitle ?: @"") : nil;
}

- (BOOL)animatesReplaceAsPop
{
  return self.animationTypeForReplace == AstryxStackScreenSeamAnimationTypeForReplacePop;
}

- (UINavigationItemBackButtonDisplayMode)backButtonDisplayMode
{
  switch (self.headerBackButtonDisplayMode) {
    case AstryxStackScreenSeamHeaderBackButtonDisplayModeGeneric:
      return UINavigationItemBackButtonDisplayModeGeneric;
    case AstryxStackScreenSeamHeaderBackButtonDisplayModeMinimal:
      return UINavigationItemBackButtonDisplayModeMinimal;
    default:
      return UINavigationItemBackButtonDisplayModeDefault;
  }
}

#pragma mark Props (the seam)

@synthesize eventSink = _eventSink;
@synthesize active = _active, title = _title, headerShown = _headerShown, headerTransparent = _headerTransparent,
            headerLargeTitleEnabled = _headerLargeTitleEnabled, headerLargeTitleInRow = _headerLargeTitleInRow,
            headerSubtitle = _headerSubtitle, headerLargeSubtitle = _headerLargeSubtitle, headerBackTitle = _headerBackTitle,
            hasHeaderBackTitle = _hasHeaderBackTitle, headerBackVisible = _headerBackVisible,
            headerBackButtonDisplayMode = _headerBackButtonDisplayMode, headerBackButtonMenuEnabled = _headerBackButtonMenuEnabled,
            headerShadowVisible = _headerShadowVisible, headerLeftItems = _headerLeftItems, headerRightItems = _headerRightItems,
            headerTitleMenu = _headerTitleMenu, toolbarItems = _toolbarItems, toolbarShown = _toolbarShown,
            toolbarHidesOnScroll = _toolbarHidesOnScroll, hidesTabBarWhenPushed = _hidesTabBarWhenPushed,
            scrollEdgeEffects = _scrollEdgeEffects, gestureEnabled = _gestureEnabled,
            fullScreenGestureEnabled = _fullScreenGestureEnabled, animationProp = _animationProp,
            animationTypeForReplace = _animationTypeForReplace, backPreview = _backPreview, appearance = _appearance,
            statusBarStyle = _statusBarStyle, statusBarHidden = _statusBarHidden, statusBarAnimation = _statusBarAnimation,
            autoHideHomeIndicator = _autoHideHomeIndicator, verticalBarBehavior = _verticalBarBehavior,
            verticalBarCompression = _verticalBarCompression, safeAreaEdges = _safeAreaEdges, estimatedWidth = _estimatedWidth,
            estimatedHeight = _estimatedHeight, scrollViewNativeID = _scrollViewNativeID, searchActive = _searchActive,
            searchRowInset = _searchRowInset;

- (AstryxStackScreenSeamHeaderSearchBarOptions *)headerSearchBarOptions
{
  return _headerSearchBarOptions;
}

- (void)setHeaderSearchBarOptions:(AstryxStackScreenSeamHeaderSearchBarOptions *)headerSearchBarOptions
{
  _headerSearchBarOptions = headerSearchBarOptions;
  _searchTextUIColor = AstryxSeamOptionalUIColor(headerSearchBarOptions.textColor);
  _searchPlaceholderUIColor = AstryxSeamOptionalUIColor(headerSearchBarOptions.placeholderColor);
  _searchTintUIColor = AstryxSeamOptionalUIColor(headerSearchBarOptions.tintColor);
  _searchFieldUIColor = AstryxSeamOptionalUIColor(headerSearchBarOptions.fieldColor);
}

- (void)setRouteKey:(NSString *)routeKey
{
  _routeKey = [routeKey copy] ?: @"";
}

- (AstryxSeamOptionalColor)headerTintColor
{
  return _headerTintColor;
}

- (void)setHeaderTintColor:(AstryxSeamOptionalColor)headerTintColor
{
  _headerTintColor = headerTintColor;
  _headerTintUIColor = AstryxSeamOptionalUIColor(headerTintColor);
}

- (AstryxStackScreenSeamStackTitleStyle *)headerTitleStyle
{
  return _headerTitleStyle;
}

- (void)setHeaderTitleStyle:(AstryxStackScreenSeamStackTitleStyle *)headerTitleStyle
{
  _headerTitleStyle = headerTitleStyle;
  _titleUIColor = AstryxSeamOptionalUIColor(headerTitleStyle.color);
}

- (AstryxStackScreenSeamStackTitleStyle *)headerLargeTitleStyle
{
  return _headerLargeTitleStyle;
}

- (void)setHeaderLargeTitleStyle:(AstryxStackScreenSeamStackTitleStyle *)headerLargeTitleStyle
{
  _headerLargeTitleStyle = headerLargeTitleStyle;
  _largeTitleUIColor = AstryxSeamOptionalUIColor(headerLargeTitleStyle.color);
}

- (AstryxStackScreenSeamHeaderStyle *)headerStyle
{
  return _headerStyle;
}

// The scrolled colours are the drawn header's (Android); iOS draws the bar's background only.
- (void)setHeaderStyle:(AstryxStackScreenSeamHeaderStyle *)headerStyle
{
  _headerStyle = headerStyle;
  _headerBackgroundUIColor = AstryxSeamOptionalUIColor(headerStyle.backgroundColor);
}

/** What the last didUpdateProps applied (the next one compares with it). */
- (void)recordAppliedProps
{
  _appliedHeaderShown = _headerShown;
  _appliedSearchActive = _searchActive;
  _appliedStatusBarStyle = _statusBarStyle;
  _appliedStatusBarHidden = _statusBarHidden;
  _appliedAutoHideHomeIndicator = _autoHideHomeIndicator;
  _appliedVerticalBarBehavior = _verticalBarBehavior;
  _appliedAppearance = _appearance;
  _appliedScrollViewNativeID = [_scrollViewNativeID copy];
}

/** One update: the scroll target first, then the controller, the bar chrome, layout and the bars, as one step. */
- (void)didUpdateProps
{
  BOOL headerShownChanged = _appliedHeaderShown != _headerShown || _appliedSearchActive != _searchActive;
  BOOL statusBarChanged = _appliedStatusBarStyle != _statusBarStyle || _appliedStatusBarHidden != _statusBarHidden;
  BOOL statusBarHiddenChanged = _appliedStatusBarHidden != _statusBarHidden;
  BOOL homeIndicatorChanged = _appliedAutoHideHomeIndicator != _autoHideHomeIndicator;
  BOOL verticalBarChanged = _appliedVerticalBarBehavior != _verticalBarBehavior;
  BOOL appearanceChanged = _appliedAppearance != _appearance;
  if (!AstryxScreenSameString(_appliedScrollViewNativeID, _scrollViewNativeID)) {
    [self dropLargeTitlePanTarget];
    _contentScrollView = nil;
    _noScrollViewUntilMount = NO;
    _targetLookedUpSinceMount = NO;
  }
  [self recordAppliedProps];
  if (_active) _dismissReported = NO;

  UINavigationItem *item = _controller.navigationItem;
  // `appearance`: the controller's own style carries its content, status bar and presented surfaces; the
  // host makes the shared bar and a tabs host's tab bar follow the top screen's (AstryxScreenAppearance.h).
  [self applyControllerStyle];
  // Title, title view, bar items, appearance.
  [_chrome setSearchTextColor:_searchTextUIColor placeholderColor:_searchPlaceholderUIColor tintColor:_searchTintUIColor fieldColor:_searchFieldUIColor];
  [_chrome applyProps:self tint:_headerTintUIColor background:_headerBackgroundUIColor titleColor:_titleUIColor largeTitleColor:_largeTitleUIColor];
  // `hidesTabBarWhenPushed` (revision 11): UIKit reads it when the screen is pushed (the tabs host's tab bar slides away
  // with the push and comes back on the pop, the interactive back swipe included); a root is never pushed.
  _controller.hidesBottomBarWhenPushed = _hidesTabBarWhenPushed;
  [self applyExtendedLayout];
  item.hidesBackButton = !_headerBackVisible || _preventedBackItem != nil;
  [self applyLargeTitleMode];
  [self hostPopabilityDidChange];

  UINavigationController *navigation = _controller.navigationController;
  BOOL isTop = navigation.topViewController == _controller;
  if (headerShownChanged && isTop && navigation.transitionCoordinator == nil) {
    // `searchActive` uses UIKit's own animation for a search presentation (hidesNavigationBarDuringPresentation).
    [navigation setNavigationBarHidden:[self barHidden] animated:YES];
    [self followBarEdgeFor:0.1];
  }
  if ((statusBarChanged || homeIndicatorChanged) && isTop) {
    // Visibility animates (`statusBarAnimation`); a style-only change (a light/dark switch) lands in the page's frame.
    AstryxStatusBarApplyChange(statusBarHiddenChanged || homeIndicatorChanged, ^{
      AstryxStatusBarSetNeedsUpdate(self);
    });
  }
  // The vertical bar preference (iOS 27.1) is UIKit's to animate: tell it the answer changed.
  if (verticalBarChanged) AstryxVerticalBarConfigurationDidChange(_controller);
  [self applySearchRowInset];
  if (appearanceChanged) [self.host screenAppearanceDidChange:self];
}

- (UIUserInterfaceStyle)appearanceStyle
{
  switch (_appearance) {
    case AstryxStackScreenSeamAppearanceLight: return UIUserInterfaceStyleLight;
    case AstryxStackScreenSeamAppearanceDark: return UIUserInterfaceStyleDark;
    default: return UIUserInterfaceStyleUnspecified;
  }
}

/** The controller's style: the screen's own appearance, else the host's pin (Unspecified: it inherits, as usual). */
- (void)applyControllerStyle
{
  UIUserInterfaceStyle own = [self appearanceStyle];
  UIUserInterfaceStyle style = own != UIUserInterfaceStyleUnspecified ? own : _pinnedStyle;
  if (_controller != nil && _controller.overrideUserInterfaceStyle != style) _controller.overrideUserInterfaceStyle = style;
}

- (void)setPinnedStyle:(UIUserInterfaceStyle)pinnedStyle
{
  if (_pinnedStyle == pinnedStyle) return;
  _pinnedStyle = pinnedStyle;
  [self applyControllerStyle];
}

- (BOOL)resolvesTitleColors
{
  return _chrome.resolvesTitleColors;
}

- (void)setResolvesTitleColors:(BOOL)resolves
{
  _chrome.resolvesTitleColors = resolves;
}

/**
 * The router's drawn search row under the bar (`searchRowInset`, revision 10): its height joins the screen controller's
 * safe area as additional top inset, so UIKit counts it everywhere the safe area counts — the content scroll view's
 * automatic adjustment (the content rests below the row, the indicator starts there, the soft top edge covers it), the
 * screen's reported insets and its layout — with one source of truth. The bar, the large title's collapse and onBarEdge
 * are unaffected (they follow the bar's own frame). 0 removes it; only the top edge is ours (the tabs host owns bottom).
 */
- (void)applySearchRowInset
{
  if (_controller == nil) return;
  CGFloat top = MAX(0, (CGFloat)_searchRowInset);
  UIEdgeInsets extra = _controller.additionalSafeAreaInsets;
  if (fabs(extra.top - top) < 0.5) return;
  extra.top = top;
  _controller.additionalSafeAreaInsets = extra;
}

/**
 * Under the bar or below it (AstryxScreenExtendsUnderBar): an opaque header without a large title starts the content at
 * the bar's bottom, as react-native-screens does. Each screen's controller carries its own setting, so a push or pop
 * between an opaque and a glass screen lays each out its own way, with nothing changing mid-transition.
 */
- (void)applyExtendedLayout
{
  // During a push, pop or interactive back swipe the change waits for the transition to settle (or cancel), then reads
  // the props of that moment: the controller's frame never changes under a running transition.
  id<UIViewControllerTransitionCoordinator> coordinator = _controller.navigationController.transitionCoordinator;
  if (coordinator != nil) {
    if (_extendedLayoutPending) return;
    _extendedLayoutPending = YES;
    __weak AstryxStackScreenSurfaceView *weakSelf = self;
    // The re-run goes to the next main-queue turn: inside the completion UIKit may still report the finishing
    // coordinator, and a re-run there would queue on it again and never run, leaving the flag set for good.
    void (^reapply)(void) = ^{
      AstryxStackScreenSurfaceView *screen = weakSelf;
      if (screen == nil) return;
      screen->_extendedLayoutPending = NO;
      [screen applyExtendedLayout];
    };
    BOOL queued = [coordinator animateAlongsideTransition:nil
                                               completion:^(id<UIViewControllerTransitionCoordinatorContext> context) {
                                                 dispatch_async(dispatch_get_main_queue(), reapply);
                                               }];
    if (!queued) dispatch_async(dispatch_get_main_queue(), reapply);
    return;
  }
  UIColor *background = _headerBackgroundUIColor;
  // A dynamic colour resolves for the controller's traits (re-read on a trait change: traitsDidChange).
  bool opaque = background != nil && CGColorGetAlpha([background resolvedColorWithTraitCollection:_controller.traitCollection].CGColor) >= 1.0;
  bool under = AstryxScreenExtendsUnderBar(_headerShown, _headerTransparent, opaque, _headerLargeTitleEnabled);
  UIRectEdge edges = under ? UIRectEdgeAll : (UIRectEdgeAll & ~UIRectEdgeTop);
  if (_controller.edgesForExtendedLayout == edges) return;
  _controller.edgesForExtendedLayout = edges;
  // The navigation controller places its child's view from this setting at its next layout.
  [_controller.navigationController.view setNeedsLayout];
}

- (void)traitsDidChange
{
  [self applyExtendedLayout];
  [_chrome traitsDidChange];
}

/** Without the router's `canPop` the back button reports onBackPrevented (the long-press menu is the host's, on the
 *  item below). */
- (void)hostPopabilityDidChange
{
  UINavigationItem *item = _controller.navigationItem;
  BOOL canPop = self.host == nil || self.host.canPop;
  if (@available(iOS 16.0, *)) {
    // Only a screen with one below it in the router's stack takes the back action: UIKit (iOS 26 and later) shows a back
    // button for any item with a back action, even a stack's root, where nothing can pop (a dead Back on every tab root
    // and full-screen app root; the root's `canPop` is false).
    if (canPop || ![self.host hasScreenBelow:self]) {
      // Runs on every reconcile: write only a change (UIKit's setter may refresh the bar).
      if (item.backAction != nil) item.backAction = nil;
    } else if (item.backAction == nil) {
      __weak AstryxStackScreenSurfaceView *weakSelf = self;
      item.backAction = [UIAction actionWithHandler:^(__kindof UIAction *action) {
        AstryxStackScreenSurfaceView *screen = weakSelf;
        [screen.host backRequestedFromScreen:screen source:@"button"];
      }];
    }
  } else {
    // iOS 15 has no backAction: while `canPop` is false the system back button is hidden and a back-styled left item
    // reports onBackPrevented instead; it goes when `canPop` returns. Only on a screen with one below it. The chrome puts
    // it first on the leading side, before the screen's own left items and left slot, so they never replace it.
    UINavigationController *navigation = _controller.navigationController;
    BOOL hasScreenBelow = navigation != nil && navigation.viewControllers.firstObject != _controller && [navigation.viewControllers containsObject:_controller];
    BOOL prevent = !canPop && _headerBackVisible && hasScreenBelow;
    if (prevent && _preventedBackItem == nil) {
      UIImage *chevron = [UIImage systemImageNamed:@"chevron.backward"];
      _preventedBackItem = [[UIBarButtonItem alloc] initWithImage:chevron style:UIBarButtonItemStylePlain target:self action:@selector(preventedBackPressed)];
      _preventedBackItem.accessibilityLabel = NSLocalizedString(@"Back", nil);
      item.hidesBackButton = YES;
      [_chrome leadingBackItemDidChange];
    } else if (!prevent && _preventedBackItem != nil) {
      _preventedBackItem = nil;
      item.hidesBackButton = !_headerBackVisible;
      [_chrome leadingBackItemDidChange];
    }
  }
}

- (void)preventedBackPressed
{
  [self.host backRequestedFromScreen:self source:@"button"];
}

#pragma mark Header slots

/** Header slots are the bar's: the chrome puts each in the bar (title view, custom bar item). */
- (void)addHeaderSlot:(AstryxHeaderSlotSurfaceView *)slot
{
  [_chrome addSlot:slot];
}

- (void)removeHeaderSlot:(AstryxHeaderSlotSurfaceView *)slot
{
  [_chrome removeSlot:slot];
}

- (AstryxStackTitleFontResolver)titleFontResolver
{
  return _chrome.titleFontResolver;
}

- (void)setTitleFontResolver:(AstryxStackTitleFontResolver)titleFontResolver
{
  _chrome.titleFontResolver = titleFontResolver;
}

#pragma mark Chrome events

- (void)chromeBarItemPressed:(NSString *)itemId
{
  [_eventSink onBarItemPress:_routeKey idValue:itemId ?: @""];
}

- (void)chromeMenuRowChosen:(NSString *)rowId itemId:(NSString *)itemId
{
  [_eventSink onMenuSelect:_routeKey barItemId:itemId ?: @"" menuItemId:rowId ?: @""];
}

- (void)contentSizeCategoryDidChange
{
  [_chrome contentSizeCategoryDidChange];
}

- (UIBarButtonItem *)chromeLeadingBackItem
{
  return _preventedBackItem;
}

- (void)chromeSearchTextChanged:(NSString *)text
{
  [_eventSink onSearchChange:_routeKey text:text ?: @""];
}

- (void)chromeSearchFocused
{
  [_eventSink onSearchFocus:_routeKey];
}

- (void)chromeSearchBlurred
{
  [_eventSink onSearchBlur:_routeKey];
}

- (void)chromeSearchCancelled
{
  [_eventSink onSearchCancel:_routeKey];
}

- (void)chromeSearchButtonPressed:(NSString *)text
{
  [_eventSink onSearchButtonPress:_routeKey text:text ?: @""];
}

- (void)chromeSearchScopeChanged:(NSInteger)index
{
  [_eventSink onScopeChange:_routeKey index:(int32_t)index];
}

#pragma mark Controller callbacks

/**
 * The controller view's bounds (and, with `safeAreaEdges`, its safe area) go to the engine's layout of the screen
 * (`layoutHandler`), synchronously, at every layout, and the bounds and safe area go out as onScreenInsetsChange.
 */
- (void)controllerDidLayout
{
  if (_controller == nil || !_controller.isViewLoaded) return;
  UIView *view = _controller.view;
  CGSize size = view.bounds.size;
  UIEdgeInsets insets = view.safeAreaInsets;
  if (size.width > 0 && size.height > 0) {
    // The insets pad the layout only when they pad the screen: a collapsing large title changes them every frame.
    UIEdgeInsets padding = [self padsSafeArea] ? insets : UIEdgeInsetsZero;
    // Where the screen really is in the window (below an opaque bar, inside a sheet): measurements inside the screen
    // start from it. Off the window (a covered screen) the engine keeps the last value.
    // Not during a push, pop, swipe or presentation (the view is moving): re-read once it settles (or cancels).
    id<UIViewControllerTransitionCoordinator> moving = [self movingCoordinator];
    BOOL originKnown = self.window != nil && moving == nil;
    CGPoint origin = originKnown ? [self convertPoint:CGPointZero toView:nil] : CGPointZero;
    id<AstryxStackScreenLayoutHandler> handler = _layoutHandler;
    BOOL laidOut = handler != nil && [handler stackScreen:self layoutAtSize:size insets:padding windowOrigin:origin originKnown:originKnown];
    if (laidOut && moving != nil) [self refreshWindowOriginAfter:moving];
  }
  [self findContentScrollView];
  [self unmirrorContentScrollView];
  [_chrome screenDidLayout];
  if (!_largeTitleChecked && _contentScrollView != nil && [_contentScrollView isDescendantOfView:self]) [self expandLargeTitleFor:_contentScrollView];
  if (_largeTitleSettlePending && _contentScrollView != nil) [self settleLargeTitleFor:_contentScrollView];
  // The bar's coverage: below an opaque bar the content's top inset is 0, so overlays (toasts, top menus) need the
  // bar's own edge to stay off it (AstryxScreenLayoutRule).
  UINavigationController *navigation = _controller.navigationController;
  UINavigationBar *bar = navigation.navigationBar;
  CGFloat barBottom = navigation != nil && !navigation.navigationBarHidden && bar.window != nil
      ? CGRectGetMaxY([bar convertRect:bar.bounds toView:nil])
      : 0;
  // The bar's edge for the drawn search row: on every layout (rotation, Dynamic Type, the large title's snap changing the
  // insets), followed frame by frame while UIKit animates the bar or a push/pop runs.
  [self reportBarEdge];
  if ([self barIsAnimating] || navigation.transitionCoordinator != nil) [self followBarEdgeFor:0];
  // The system's vertical bar edge (iOS 27.1): read here, in the layout pass UIKit tracks, beside the insets it changes.
  AstryxVerticalBarEdge edge = AstryxVerticalBarEdgeOf(view.traitCollection);
  if (CGSizeEqualToSize(size, _reportedSize) && UIEdgeInsetsEqualToEdgeInsets(insets, _reportedInsets) && barBottom == _reportedBarBottom && edge == _reportedVerticalBarEdge) return;
  _reportedSize = size;
  _reportedInsets = insets;
  _reportedBarBottom = barBottom;
  _reportedVerticalBarEdge = edge;
  AstryxVerticalBarLogReport(@"stack", _routeKey, size, insets, edge);
  [_eventSink onScreenInsetsChange:_routeKey
                              width:size.width
                             height:size.height
                             insets:[[AstryxStackScreenSeamInsetsEventInsets alloc] initWithTop:insets.top right:insets.right bottom:insets.bottom left:insets.left]
                       topBarBottom:barBottom
                    verticalBarEdge:AstryxVerticalBarEdgeName(edge)];
}

- (BOOL)padsSafeArea
{
  return _safeAreaEdges.count > 0;
}

- (void)seedWithHostSize:(CGSize)size
{
  if (size.width <= 0 || size.height <= 0) return;
  if (_controller.isViewLoaded && !CGSizeEqualToSize(_controller.view.bounds.size, CGSizeZero)) return;
  [_layoutHandler stackScreen:self seedSize:size];
}

- (void)refreshWindowOrigin
{
  [self controllerDidLayout];
}

- (void)predictWindowOriginIn:(UINavigationController *)navigation
{
  if (_layoutHandler == nil || navigation == nil || navigation.view.window == nil) return;
  CGPoint navOrigin = [navigation.view convertPoint:CGPointZero toView:nil];
  CGFloat y = navOrigin.y;
  // Below the bar (AstryxScreenLayoutRule: an opaque bar without a large title): the destination's bar is a collapsed
  // one, from the bar's current top. Its height is the current bar's when that shows no large title (it differs by OS
  // version and device: 44 before iOS 26, 54 on an iOS 26 iPhone, iPad's own), else the collapsed estimate.
  if (_headerShown && !(_controller.edgesForExtendedLayout & UIRectEdgeTop)) {
    UINavigationBar *bar = navigation.navigationBar;
    BOOL shown = !navigation.navigationBarHidden && bar.window != nil;
    CGFloat barTop = shown ? CGRectGetMinY(bar.frame) : navigation.view.safeAreaInsets.top;
    CGFloat current = bar.frame.size.height;
    BOOL currentIsCollapsed = shown && current > 0 && current <= AstryxCollapsedBarHeight + AstryxLargeTitleHeight / 2;
    CGFloat height = 44;
    if (currentIsCollapsed) {
      height = current;
    } else if (@available(iOS 26.0, *)) {
      height = AstryxCollapsedBarHeight;
    }
    y = navOrigin.y + barTop + height;
  }
  [_layoutHandler stackScreen:self predictedWindowOrigin:CGPointMake(navOrigin.x, y)];
}

/**
 * The transition that moves this screen right now, if any: its own controller's (a push, pop or swipe), or that of the
 * sheet or modal presenting its stack (a stack inside a sheet moves with the presentation; the sheet's own controller,
 * not ours, carries the coordinator).
 */
- (id<UIViewControllerTransitionCoordinator>)movingCoordinator
{
  if (_controller.transitionCoordinator != nil) return _controller.transitionCoordinator;
  for (UIViewController *ancestor = _controller.parentViewController; ancestor != nil; ancestor = ancestor.parentViewController) {
    if (AstryxResponderIsViewControllerBoundary(ancestor)) break; // a namespaced runtime's edge: never the app's controllers
    if (ancestor.transitionCoordinator != nil) return ancestor.transitionCoordinator;
  }
  return nil;
}

/** One re-read of the window origin once `coordinator` settles or cancels (one pending at a time). */
- (void)refreshWindowOriginAfter:(id<UIViewControllerTransitionCoordinator>)coordinator
{
  if (_originRefreshPending) return;
  _originRefreshPending = YES;
  __weak AstryxStackScreenSurfaceView *weakSelf = self;
  void (^refresh)(void) = ^{
    AstryxStackScreenSurfaceView *screen = weakSelf;
    if (screen == nil) return;
    screen->_originRefreshPending = NO;
    [screen refreshWindowOrigin];
  };
  BOOL queued = [coordinator animateAlongsideTransition:nil
                                             completion:^(id<UIViewControllerTransitionCoordinatorContext> context) {
                                               dispatch_async(dispatch_get_main_queue(), refresh);
                                             }];
  if (!queued) dispatch_async(dispatch_get_main_queue(), refresh);
}

/** A sheet UIKit lifts for the keyboard moves without resizing: re-read once the keyboard's frame change has settled. */
- (void)keyboardFrameDidChange:(NSNotification *)notification
{
  if (self.window == nil) return;
  // The did-change notification comes after the keyboard's animation: read now, then once more in case the sheet's own
  // move finishes a moment later.
  [self refreshWindowOrigin];
  NSTimeInterval duration = [notification.userInfo[UIKeyboardAnimationDurationUserInfoKey] doubleValue];
  __weak AstryxStackScreenSurfaceView *weakSelf = self;
  dispatch_after(dispatch_time(DISPATCH_TIME_NOW, (int64_t)((duration + 0.05) * NSEC_PER_SEC)), dispatch_get_main_queue(), ^{
    [weakSelf refreshWindowOrigin];
  });
}

- (void)contentDidChange
{
  _noScrollViewUntilMount = NO;
  _targetLookedUpSinceMount = NO;
  [self controllerDidLayout];
}

- (void)controllerWillAppear:(BOOL)animated
{
  if (_firstAppearance < 0) {
    // Moved in by a transition of its own (a push, an animated set), not one of an ancestor (a stack whose first screens
    // went in while its modal route was being presented appears with the presentation's coordinator).
    id<UIViewControllerTransitionCoordinator> coordinator = _controller.transitionCoordinator;
    BOOL own = coordinator != nil && ([coordinator viewControllerForKey:UITransitionContextToViewControllerKey] == _controller ||
                                      [coordinator viewControllerForKey:UITransitionContextFromViewControllerKey] == _controller);
    _firstAppearance = animated && own ? 1 : 0;
  }
  [self applyLargeTitleMode];  // its place in the stack (a back button or not) is known now
  [self findContentScrollView];
  [self unmirrorContentScrollView];
  UINavigationController *navigation = _controller.navigationController;
  BOOL hidden = [self barHidden];
  if (navigation != nil && navigation.navigationBarHidden != hidden) [navigation setNavigationBarHidden:hidden animated:animated];
  if (navigation != nil) [_chrome screenWillAppearInNavigationController:navigation animated:animated];
  // Appearing: the edge goes once even if unchanged (the router learns the binary sends it), then follows the push/pop.
  _reportedBarEdge = -1;
  // Long enough to cover the first layout and the router attaching its native-driver mapping (the stop re-sends).
  [self followBarEdgeFor:0.5];
}

- (void)controllerDidAppear:(BOOL)animated
{
  [_chrome screenDidAppear];
}

- (void)controllerDidDisappear:(BOOL)animated
{
  [_chrome screenDidDisappear];
}

- (void)chromeBarContentDidChange
{
  [self applyLargeTitleMode];
}

/**
 * The large title's mode (revision 17): off → `Never`; under the bar row → `Always` (collapsing into it on scroll); in the
 * row (`headerLargeTitleInRow`, the composed header's `heading`) → `Inline` on iOS 17+ (trailing items beside it, leading
 * items in UIKit's overflow; with a back button UIKit shows it below the row again), not collapsing. Below iOS 17: `Always`.
 */
- (void)applyLargeTitleMode
{
  UINavigationItem *item = _controller.navigationItem;
  UINavigationItemLargeTitleDisplayMode mode = _headerLargeTitleEnabled ? UINavigationItemLargeTitleDisplayModeAlways : UINavigationItemLargeTitleDisplayModeNever;
  if (@available(iOS 17.0, *)) {
    if (_headerLargeTitleEnabled && _headerLargeTitleInRow) mode = UINavigationItemLargeTitleDisplayModeInline;
  }
  if (item.largeTitleDisplayMode != mode) item.largeTitleDisplayMode = mode;
  if (mode != UINavigationItemLargeTitleDisplayModeNever) AstryxNavigationLaunchNote(AstryxNavigationLaunchChromeLargeTitle);
}

/** The bar hides with the header off, or while the router's drawn search field is being edited (`searchActive`). */
- (BOOL)barHidden
{
  return !_headerShown || _searchActive;
}

#pragma mark Status bar, home indicator

- (UIStatusBarStyle)preferredStatusBarStyle
{
  switch (_statusBarStyle) {
    case AstryxStackScreenSeamStatusBarStyleLight:
      return UIStatusBarStyleLightContent;
    case AstryxStackScreenSeamStatusBarStyleDark:
      return UIStatusBarStyleDarkContent;
    default:
      return UIStatusBarStyleDefault;
  }
}

- (BOOL)prefersStatusBarHidden
{
  return _statusBarHidden;
}

- (UIStatusBarAnimation)preferredStatusBarUpdateAnimation
{
  switch (_statusBarAnimation) {
    case AstryxStackScreenSeamStatusBarAnimationSlide:
      return UIStatusBarAnimationSlide;
    case AstryxStackScreenSeamStatusBarAnimationNone:
      return UIStatusBarAnimationNone;
    default:
      return UIStatusBarAnimationFade;
  }
}

- (BOOL)prefersHomeIndicatorAutoHidden
{
  return _autoHideHomeIndicator;
}

/** `verticalBarBehavior: 'disabled'` (iOS 27.1: the bars stay horizontal for this screen). */
- (BOOL)prefersVerticalBarDisabled
{
  return _verticalBarBehavior == AstryxStackScreenSeamVerticalBarBehaviorDisabled;
}

#pragma mark Accessibility

/** VoiceOver's escape on the top screen with a screen below: the host pops, or reports onBackPrevented. */
- (BOOL)accessibilityPerformEscape
{
  AstryxStackHostSurfaceView *host = self.host;
  UINavigationController *navigation = _controller.navigationController;
  if (host == nil || navigation.topViewController != _controller || !host.hasScreenBelowTop || !_headerBackVisible) {
    return NO;
  }
  [host backRequestedFromScreen:self source:@"escape"];
  return YES;
}

#pragma mark Scroll view (fallback until core's scroll target, §7)

// TODO: resolve through core's AstryxScrollTargetResolver
// (+resolveNativeID:fromView:owner:, <AstryxPlatform/AstryxScrollTarget.h>) — one resolver for ScrollEdgeView and
// the hosts — and call its setNeedsResolve from the host's willShow/didShow.
- (void)findContentScrollView
{
  if (_controller == nil || _noScrollViewUntilMount) return;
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
  // The scroll target (§7): the view carrying the screen's `scrollViewNativeID` (a ScrollView's component view, whose
  // UIScrollView is inside it) — searched inside it; without it, the whole screen.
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
      // A pager is never the content scroll view of the screen-wide search (the gate's shape rule, ≤ 1 pt tolerance).
      if (AstryxContentScrollAccepts(where, AstryxBackSwipeIsHorizontalShape(scrollView))) {
        NSInteger tag = [self carrierOf:scrollView].tag;
        BOOL changed = AstryxContentScrollChanged(_contentScrollView == scrollView, (long)_contentScrollTag, (long)tag);
        _contentScrollTag = tag;
        if (changed) {
          // A re-registered scroll view (a list re-mount) keeps the screen's decision and touch: first appearance only.
          _largeTitleSettlePending = NO;
          [self dropLargeTitlePanTarget];
          [scrollView.panGestureRecognizer addTarget:self action:@selector(largeTitlePanChanged:)];
          [self observeBarEdgeScrollView:scrollView];
        }
        _contentScrollView = scrollView;
        _contentFromFallback = where == AstryxContentScrollInScreen && hasNativeID;
        [_controller setContentScrollView:scrollView forEdge:NSDirectionalRectEdgeAll];
        [self unmirrorContentScrollView];
        [_chrome contentScrollViewDidChange:scrollView];
        [self expandLargeTitleFor:scrollView];
        if (changed) [self.host screenContentScrollViewDidChange:self];
        return;
      }
    }
    [queue addObjectsFromArray:view.subviews];
  }
  // A mounted target with no scroll view showing content yet (an empty list, not laid out): keep the fallback until the
  // next mount looks again, rather than leaving UIKit with none while the screen still holds it.
  if (AstryxContentScrollOnMiss(holdsOne) == AstryxContentScrollKeepHeld) return;
  // Nothing found: the subtree changes only with the engine's content (contentDidChange clears this).
  _noScrollViewUntilMount = YES;
}

/**
 * Right to left: React Native (Fabric's RCTScrollViewComponentView -updateLayoutMetrics:oldLayoutMetrics:) mirrors every
 * scroll view in a right-to-left layout — scaleX −1 on the UIScrollView and on its content container, which cancel out
 * for the content — and UIKit lays the iOS 26+ large title out against the content scroll view the screen hands it, so
 * every large title drew mirrored on the leading side (Arabic, Hebrew). The screen owns that scroll view, so it puts both
 * transforms back to identity while it scrolls vertically (AstryxContentScrollUnmirrors); horizontal lists and pagers keep
 * the mirror. The content container is the scroll view's subview carrying the same mirror. Without the flip, the vertical
 * indicator takes UIKit's right-to-left side (React Native forces the scroll view left to right and relied on the flip).
 * React Native sets the flip again only when the layout direction changes; the screen looks at every layout, when it
 * adopts a scroll view, before it appears and on a layout-direction trait change. No React Native class is touched.
 */
- (void)unmirrorContentScrollView
{
  UIScrollView *scrollView = _contentScrollView;
  if (scrollView == nil || ![scrollView isDescendantOfView:self]) return;
  CGAffineTransform t = scrollView.transform;
  BOOL mirrored = AstryxContentScrollIsMirror(t.a, t.b, t.c, t.d);
  if (!mirrored) {
    // Back to left to right after a flip this screen took off: React Native's own indicator setup again.
    if (_unmirroredScrollView == scrollView && self.effectiveUserInterfaceLayoutDirection == UIUserInterfaceLayoutDirectionLeftToRight) {
      scrollView.semanticContentAttribute = UISemanticContentAttributeForceLeftToRight;
      _unmirroredScrollView = nil;
    }
    return;
  }
  if (!AstryxContentScrollUnmirrors(mirrored, scrollView.alwaysBounceHorizontal, scrollView.contentSize.width, scrollView.bounds.size.width)) return;
  scrollView.transform = CGAffineTransformIdentity;
  for (UIView *child in scrollView.subviews) {
    CGAffineTransform c = child.transform;
    if (AstryxContentScrollIsMirror(c.a, c.b, c.c, c.d)) child.transform = CGAffineTransformIdentity;
  }
  scrollView.semanticContentAttribute = UISemanticContentAttributeForceRightToLeft;
  _unmirroredScrollView = scrollView;
}

/** The layout direction changed (a trait change): React Native mirrors again on its next layout; look then too. */
- (void)layoutDirectionDidChange
{
  [self unmirrorContentScrollView];
}

/** The first view under `view` (breadth first) that answers `nativeId` with `nativeID` (an engine view carrying the screen's scroll target id). */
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
    if ([candidate respondsToSelector:@selector(nativeId)] && [[(id<AstryxStackScreenNativeIDCarrier>)candidate nativeId] isEqualToString:nativeID]) return candidate;
    [queue addObjectsFromArray:candidate.subviews];
  }
  return nil;
}

/**
 * The first screen (installed without a push) showed an inline title where pushed screens show a large one (a
 * spike, iOS 26.2): its scroll view arrives resting at the collapsed bar's top, which UIKit reads as scrolled. When a
 * large-title screen's scroll view is handed over at rest at its top while the bar is collapsed, it is moved past its
 * top by the large title's height, which makes UIKit expand the title (and then settle the offset at the new top), as
 * a pull-down would. Once per scroll view.
 */
/**
 * The bar's form from what it contains (AstryxLargeTitleRule.h): a system search field in the bar's layout adds its row
 * (114 collapsed on an iOS 26 iPhone, which read as large without it). "In the bar" by window position: iOS 26 may host
 * the field outside the bar's subtree. The field's row counts only while it shows (hidesSearchBarWhenScrolling).
 */
- (AstryxLargeTitleState)largeTitleStateIn:(UINavigationController *)navigation
{
  UINavigationBar *bar = navigation.navigationBar;
  CGRect barFrame = [bar convertRect:bar.bounds toView:nil];
  UISearchBar *searchBar = _controller.navigationItem.searchController.searchBar;
  CGFloat searchRow = 0;
  if (searchBar != nil && searchBar.window != nil && !searchBar.isHidden && searchBar.alpha > 0.01) {
    CGRect field = [searchBar convertRect:searchBar.bounds toView:nil];
    if (CGRectGetMidY(field) >= CGRectGetMinY(barFrame) && CGRectGetMidY(field) <= CGRectGetMaxY(barFrame)) searchRow = field.size.height;
  }
  return AstryxLargeTitleStateOf(bar.frame.size.height, AstryxCollapsedBarHeight, AstryxLargeTitleHeight, searchRow, searchBar != nil,
                                 searchBar.window != nil);
}

/** The person's first pan on the content scroll view: no nudge or settle after it (exact, between layouts too). */
- (void)largeTitlePanChanged:(UIPanGestureRecognizer *)pan
{
  if (pan.state != UIGestureRecognizerStateBegan) return;
  _largeTitleTouched = YES;
  _largeTitleSettlePending = NO;
}

- (void)expandLargeTitleFor:(UIScrollView *)scrollView
{
  UINavigationController *navigation = _controller.navigationController;
  // Not in the stack yet (a screen given a real first-layout estimate has its scroll view before the host adds it):
  // checked again from the controller's layout once it is (controllerDidLayout).
  if (navigation == nil || _largeTitleChecked) return;
  // Decided for good only when it is not this screen's case, the person has touched the content, or the nudge ran; a
  // screen whose bar or offset has not settled yet (the first layouts of a tab's root on iOS 26) is checked again on
  // its next layout instead of being decided from one early shot.
  // The top screen, when it is the root or first appeared without a push animation (a stack mounted with several
  // screens, as a cold-start deep link mounts it: UIKit leaves that top screen's large title collapsed too).
  int eligible = AstryxLargeTitleFirstShowEligible(navigation.topViewController == _controller,
                                                   navigation.viewControllers.firstObject == _controller, _firstAppearance);
  if (eligible < 0) return; // not appeared yet: its appearance decides, on a later layout
  if (eligible == 0 || !_headerLargeTitleEnabled || navigation.navigationBarHidden || !navigation.navigationBar.prefersLargeTitles) {
    _largeTitleChecked = YES;
    return;
  }
  // An inline large title (nothing else in the bar row, iOS 17+) is already in the row: nothing to expand. Not decided
  // for good — bar items arriving later move it below the row again (applyLargeTitleMode), and the next layout looks.
  if (_controller.navigationItem.largeTitleDisplayMode != UINavigationItemLargeTitleDisplayModeAlways) return;
  if (scrollView.isTracking || scrollView.isDragging || scrollView.isDecelerating) _largeTitleTouched = YES;
  // An inverted list (React Native's `inverted`: flipped by a transform) rests at its end, not under the title.
  if (_largeTitleTouched || scrollView.transform.d < 0) {
    _largeTitleChecked = YES;
    return;
  }
  if (scrollView.window == nil) return; // not shown yet: its first visible layout looks again
  UINavigationBar *bar = navigation.navigationBar;
  CGRect barFrame = [bar convertRect:bar.bounds toView:nil];
  AstryxLargeTitleState state = [self largeTitleStateIn:navigation];
  if (state != AstryxLargeTitleCollapsed) return; // large already, or its field not mounted: the next layout looks again
  CGFloat top = -scrollView.adjustedContentInset.top;
  CGFloat y = scrollView.contentOffset.y;
  if (fabs(y - top) > 0.5 && fabs(y) > 0.5) return; // not at a rest yet: the next layout looks again
  // The adjusted inset already counts the large title (UIKit expands it on its own at hand-over): no nudge, which would
  // only stretch the title for a frame.
  CGFloat barBottomInScreen = CGRectGetMaxY(barFrame) - [self convertPoint:CGPointZero toView:nil].y;
  // The search row's additional safe area (searchRowInset) is not the large title's: left out of the comparison.
  CGFloat rowInset = _controller.additionalSafeAreaInsets.top;
  if (scrollView.adjustedContentInset.top - scrollView.contentInset.top - rowInset >= barBottomInScreen + AstryxLargeTitleHeight / 2) {
    _largeTitleChecked = YES;
    _largeTitleSettlePending = YES;
    _largeTitleSettleBarHeight = -1;
    return;
  }
  _largeTitleChecked = YES;
  _largeTitleSettlePending = YES;
  _largeTitleSettleBarHeight = -1;
  [scrollView setContentOffset:CGPointMake(scrollView.contentOffset.x, top - AstryxLargeTitleHeight) animated:NO];
  // UIKit's expansion may end without another controller layout: two later looks settle it (each needs a steady bar).
  __weak AstryxStackScreenSurfaceView *weakSelf = self;
  for (NSNumber *delay in @[ @0.15, @0.35 ]) {
    dispatch_after(dispatch_time(DISPATCH_TIME_NOW, (int64_t)(delay.doubleValue * NSEC_PER_SEC)), dispatch_get_main_queue(), ^{
      AstryxStackScreenSurfaceView *screen = weakSelf;
      if (screen != nil && screen->_largeTitleSettlePending && screen->_contentScrollView != nil) [screen settleLargeTitleFor:screen->_contentScrollView];
      if (screen != nil && delay.doubleValue > 0.3) {
        screen->_largeTitleSettlePending = NO; // bounded: the last look ends it
        [screen followBarEdgeFor:0.3];         // the bar's edge once the first-show expand is over (re-sent when it ends)
      }
    });
  }
}

/**
 * After the nudge: UIKit expands the title but (iOS 26.2) can leave the offset past the new top, so the first frame shows
 * the large title stretched below its place until the person scrolls. Once the bar has expanded, an untouched scroll
 * view past its top is put back at its rest (minus the adjusted inset), once.
 */
- (void)settleLargeTitleFor:(UIScrollView *)scrollView
{
  UINavigationController *navigation = _controller.navigationController;
  // Touched, or the screen left the top (a push over it, a pop back to it never nudges): nothing more to settle.
  if (scrollView.isTracking || scrollView.isDragging || scrollView.isDecelerating || navigation == nil ||
      navigation.topViewController != _controller) {
    _largeTitleSettlePending = NO;
    return;
  }
  CGFloat barHeight = navigation.navigationBar.frame.size.height;
  // Not while UIKit is still moving it: the bar's height unchanged since the previous layout, no animation on the scroll
  // view's bounds.
  BOOL barSteady = fabs(barHeight - _largeTitleSettleBarHeight) < 0.5;
  _largeTitleSettleBarHeight = barHeight;
  if (!barSteady || scrollView.layer.animationKeys.count > 0) return;
  if ([self largeTitleStateIn:navigation] != AstryxLargeTitleShown) return;
  _largeTitleSettlePending = NO;
  // The first-show settle is over: report the bar's edge as it rests now (re-sent to the native driver when it ends).
  [self followBarEdgeFor:0.3];
  CGFloat top = -scrollView.adjustedContentInset.top;
  CGFloat y = scrollView.contentOffset.y;
  // Only the nudge's own overscroll (at most the title band past the top); anything else is someone's scroll.
  if (y < top - 0.5 && y >= top - AstryxLargeTitleHeight - 0.5) [scrollView setContentOffset:CGPointMake(scrollView.contentOffset.x, top) animated:NO];
}

#pragma mark Lifecycle

- (void)releaseController
{
  [self dropLargeTitlePanTarget];
  [self stopFollowingBarEdge];
  [self removeFromSuperview];
  // The engine's content holds this view (an engine's view keeps its UIKit half): let go of it, so neither outlives the other.
  for (UIView *content in [self.subviews copy]) [content removeFromSuperview];
  _controller.screen = nil;
  _controller = nil;
}

- (void)engineDidDeleteScreen
{
  if (_controller.navigationController == nil) [self releaseController];
}

@end
