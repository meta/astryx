// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxStackHostSurfaceView: Astryx's iOS stack (the navigation design §3.2, host contract §3.6), free of any engine:
// an engine sets its props through the seam (AstryxStackHostHost), hands it its screens and hears it through the seam's
// events (AstryxStackHostView.mm is React Native's).
//
// The host owns an AstryxNavigationController. When the host reaches a window it adds that controller as a child of the
// nearest view controller above it (the responder chain) and puts its view inside itself, at its bounds; when the host
// leaves the window without being deleted the containment is undone, and redone at the controller then above it when it
// comes back; when the engine deletes the host (-tearDown) it is torn down with every screen's controller. (The project
// boundary is a view controller of its own, AstryxViewControllerBoundary.h: the walk stops at the first controller, so a
// host in a namespaced runtime attaches under the project's container controller, never the app's controller.)
// Each screen is an AstryxStackScreenSurfaceView the engine hands over (-insertScreen:atIndex:); the host does not add
// it as a subview: it keeps it in `_screens` (the router's order) and the stack holds the screen's controller.
//
// The router owns the list. After every batch of the engine's view-tree changes (-contentDidChange) the host reconciles the navigation controller with its active,
// not natively popped screens: one more at the end is a push, a prefix is a pop to its last screen, anything else one
// setViewControllers (animated when the top changes). While the navigation controller's OWN transition runs (a push, a pop,
// an animated set, an interactive pop) the reconcile waits for its end (finished or cancelled), then re-diffs against the
// ACTUAL stack — never a queued diff. An ancestor's transition (UIKit hands a child controller its parent's or presenter's
// coordinator: the presentation of the full-screen modal route a nested stack sits in, a tab switch) defers only an
// animated change; the first screens of an empty stack and a reset go in at once, so the route's content draws in the
// presentation's first frame instead of after it.
//
// Events: onWillShow/onDidShow (the navigation controller's delegate) at a transition's start and end (an interactive pop's
// onWillShow when its gesture commits, with its chrome; none for a cancelled one); onGestureCancel
// when an interactive pop is cancelled (no pop is reported); when the stack settles, the routes UIKit removed that the
// router still lists (back button, its menu, edge or iOS 26 content swipe) are marked natively popped (never pushed
// again) and reported together in one onNativePop; every inactive screen out of the stack is reported once with
// onScreenDismissed (also one pushed and removed within one transition); a controller that left whose screen the
// engine already deleted is released. onBackPrevented: the back button or the VoiceOver escape while `canPop` is false.
// onPopStart: a pop UIKit starts (not one the router asked for: a reconcile marks the controllers it removes)
// is announced on the LEAVING controller's screen in the navigation controller's willShow (UIKit's transition start, at the
// layout pass after the pop call), before onWillShow and before the transition draws a frame:
// `gesture` when the transition is interactive (the edge or content pop's began state, the full-width pan's), `key` for
// the VoiceOver escape, otherwise `button` (the back button, its long-press menu). A cancelled gesture then gets
// onGestureCancel.
//
// Gestures: the edge pop (interactivePopGestureRecognizer) is enabled iff depth > 1, `swipeEnabled` and the top screen's
// `gestureEnabled` (the iOS 26 content pop too). Below iOS 26 a top screen with `fullScreenGestureEnabled` gets the ported
// full-width pan instead (AstryxFullWidthPop, the host's delegate returns its slide animator and percent-driven
// interaction while it drives a pop; the edge pop is off then, the pan covers the edge too). `enabled`,
// never a refusing delegate:
// recognizers that wait for a pop (and AstryxContentPopCanBegin) then see a pop that cannot begin. They are set only when
// the stack is settled (disabling a recognizer mid-pop cancels it). Both pops' delegate is the host's
// (gestureRecognizerShouldBegin: enabled, depth > 1, no transition; never a per-touch refusal) because UIKit's refuses them
// while the bar is hidden; horizontal scroll views are arbitrated by each screen's AstryxBackSwipeGate (§5.7.2).
//
// Adopted: a tab whose only child is this stack installs the navigation controller as the tab's view controller
// (the tabs host owns the containment and the view); the host then skips its own containment, reconciles off-window
// (this view is outside the window; the navigation controller's view is in the tab bar controller's), and reads
// "on screen" from the navigation controller's view.
//
// Simulator evidence only; not a device, accessibility or support claim.
// a11y-alternative: the header's back button and each screen's accessibilityPerformEscape (AstryxStackScreenSurfaceView) pop the
// same screen the swipe pops; the touch-origin recorder only records where a touch began (docs/architecture/gesture-accessibility.md).
#import "AstryxStackHostSurfaceView.h"
#import "AstryxStackScreenSurfaceView.h"
#import "AstryxFullWidthPop.h"
#import "AstryxNavigationWarmUp.h"
#import "AstryxScreenAppearance.h"
#import "AstryxVerticalBar.h"
#import "AstryxStackHostHost.h"

#import <AstryxPlatform/AstryxDisplayLinkPolicy.h>
#import <AstryxPlatform/AstryxScrollEdgeRelease.h>
#import <AstryxPlatform/AstryxStatusBarForwarding.h>
#import <AstryxPlatform/AstryxViewControllerBoundary.h>
#import <os/log.h>

#include <vector>

// BEGIN AstryxStackDecisions (pure C: packages/react-native/platform/src/__tests__/stackDecisions.test.ts compiles it)
#include <stdbool.h>
#include <math.h>

typedef enum {
  AstryxStackChangeNone,
  AstryxStackChangePush,    /* desired = current + one more on top */
  AstryxStackChangePop,     /* desired is a shorter prefix of current */
  AstryxStackChangeReplace, /* same depth, same screens below, a new top that was not in the stack */
  AstryxStackChangeSet,     /* anything else: one setViewControllers */
} AstryxStackChange;

/** How the stack goes from `current` to `desired` (screen identities, bottom to top). */
static AstryxStackChange AstryxStackClassify(const long *current, int currentCount, const long *desired, int desiredCount)
{
  int common = 0;
  while (common < currentCount && common < desiredCount && current[common] == desired[common]) common++;
  if (common == currentCount && common == desiredCount) return AstryxStackChangeNone;
  if (desiredCount == currentCount + 1 && common == currentCount) return AstryxStackChangePush;
  if (desiredCount > 0 && desiredCount < currentCount && common == desiredCount) return AstryxStackChangePop;
  if (desiredCount > 0 && desiredCount == currentCount && common == desiredCount - 1) {
    bool wasInStack = false;
    for (int i = 0; i < currentCount; i++) wasInStack = wasInStack || current[i] == desired[desiredCount - 1];
    if (!wasInStack) return AstryxStackChangeReplace;
  }
  return AstryxStackChangeSet;
}

/** A push, pop or replace animates when the host is on screen and already showed a screen; a reset (set) never does. */
static bool AstryxStackChangeAnimates(AstryxStackChange change, bool onScreen, int currentCount)
{
  if (!onScreen || currentCount == 0) return false;
  return change == AstryxStackChangePush || change == AstryxStackChangePop || change == AstryxStackChangeReplace;
}

/** The content pop's pan begins only for a mostly horizontal drag toward the trailing side (right; left under RTL). */
static bool AstryxContentPopDirectionBegins(double dx, double dy, bool rtl)
{
  double trailing = rtl ? -dx : dx;
  return trailing > 0 && fabs(dx) > fabs(dy);
}
typedef enum {
  AstryxBackTitleCustom, /* the screen's own `headerBackTitle` ('' included: the chevron only) */
  AstryxBackTitleBelow,  /* the title of the screen below, set explicitly (as react-native-screens does) */
  AstryxBackTitleSystem, /* nothing to show: UIKit's default ("Back") */
} AstryxBackTitleSource;

/**
 * Where the back button's title comes from. The title of the screen below is written as the item's backButtonTitle rather
 * than left to UIKit's own fallback to that item's title: a screen whose bar is hidden (`headerShown: false`, e.g. a root
 * holding a drawn header) showed the chevron only on the screen pushed over it (simulator, iOS 26.2), where an explicit
 * back title shows "< Title". The default display mode still shortens it to "Back" or the chevron when space is short.
 */
static AstryxBackTitleSource AstryxBackTitleSourceFor(bool hasCustom, bool belowHasTitle)
{
  if (hasCustom) return AstryxBackTitleCustom;
  return belowHasTitle ? AstryxBackTitleBelow : AstryxBackTitleSystem;
}

/** Whether a stack screen's new content scroll view is the tabs host's to follow now: only the top screen's, and only
 *  once the stack has settled (a transition re-reads it when it settles). */
static bool AstryxStackReportsScrollViewChange(bool isTopScreen, bool isMoving)
{
  return isTopScreen && !isMoving;
}
// END AstryxStackDecisions

static os_log_t AstryxStackLog(void)
{
  static os_log_t log;
  static dispatch_once_t once;
  dispatch_once(&once, ^{
    log = os_log_create("org.astryx.platform", "stack");
  });
  return log;
}

#pragma mark - The back button item

/**
 * The back button UIKit builds from the item below the top, with its long-press history menu held off when `menuHidden`:
 * UIKit hands the menu over through setMenu:, which is ignored then (react-native-screens' RNSBackBarButtonItem does the
 * same; UIKit has no public switch for it).
 */
@interface AstryxBackBarButtonItem : UIBarButtonItem
@property (nonatomic) BOOL menuHidden;
@end

@implementation AstryxBackBarButtonItem

- (void)setMenu:(UIMenu *)menu
{
  if (!_menuHidden) [super setMenu:menu];
}

@end

#pragma mark - The navigation controller

/**
 * Status bar and home indicator follow the top screen. As an AstryxPopGestureOwner it answers core's
 * AstryxContentPopCanBegin (the zoom pager, web and PDF hand-offs) without a delegate query.
 */
@interface AstryxNavigationController : UINavigationController <AstryxPopGestureOwner, AstryxFullWidthPopProvider>
/** The full-width pan below iOS 26 (the host owns it). */
@property (nonatomic, weak, nullable) AstryxFullWidthPop *fullWidthPop;
/**
 * During an interactive back between screens where either has its own appearance: the screen being left, while its
 * page still covers the status bar's time (AstryxStackStatusBarHoldsLeaving); nil otherwise.
 */
@property (nonatomic, weak, nullable) UIViewController *heldStatusBarChild;
/** The coordinator of this controller's own push, pop or animated set; nil for an ancestor's transition. */
- (nullable id<UIViewControllerTransitionCoordinator>)astryx_ownTransitionCoordinator;
@end

@implementation AstryxNavigationController

- (BOOL)astryx_contentPopWouldBeginForTouch:(UITouch *)touch
{
  if (self.viewControllers.count < 2 || self.transitionCoordinator != nil) return NO;
#if defined(__IPHONE_26_0) && __IPHONE_OS_VERSION_MAX_ALLOWED >= __IPHONE_26_0
  if (@available(iOS 26.0, *)) {
    UIGestureRecognizer *pop = self.interactiveContentPopGestureRecognizer;
    return pop != nil && pop.enabled;
  }
#endif
  // Below iOS 26 the ported full-width pan stands for the content pop (web, PDF and pager hand-offs).
  return self.fullWidthPop.recognizer.enabled;
}

/**
 * The coordinator of this controller's OWN transition (a push, a pop, an animated set), else nil. UIKit's
 * `transitionCoordinator` also answers a parent's or presenting controller's transition: a stack attached under a
 * full-screen modal route while it is presented reads the presentation's coordinator, whose ends are the presenting and
 * presented controllers (never controllers of this stack). A transition is this controller's own when one of its ends is
 * one of its children or in its stack; a coordinator with neither end known counts as own (wait, as usual).
 */
- (nullable id<UIViewControllerTransitionCoordinator>)astryx_ownTransitionCoordinator
{
  id<UIViewControllerTransitionCoordinator> coordinator = self.transitionCoordinator;
  if (coordinator == nil) return nil;
  UIViewController *from = [coordinator viewControllerForKey:UITransitionContextFromViewControllerKey];
  UIViewController *to = [coordinator viewControllerForKey:UITransitionContextToViewControllerKey];
  if (from == nil && to == nil) return coordinator;
  NSArray<UIViewController *> *stack = self.viewControllers;
  BOOL (^inThisStack)(UIViewController *) = ^BOOL(UIViewController *end) {
    return end != nil && end != self && (end.parentViewController == self || [stack containsObject:end]);
  };
  return inThisStack(from) || inThisStack(to) ? coordinator : nil;
}

- (UIGestureRecognizer *)astryx_fullWidthPopRecognizer
{
  if (@available(iOS 26.0, *)) return nil;
  return self.fullWidthPop.recognizer;
}


// The status bar asks the top screen, except while an interactive back's leaving page still covers the time
// (heldStatusBarChild, AstryxScreenAppearance.h).
- (UIViewController *)childViewControllerForStatusBarStyle
{
  return AstryxStackStatusBarChild(self.topViewController, self.heldStatusBarChild);
}

- (UIViewController *)childViewControllerForStatusBarHidden
{
  return self.topViewController;
}

- (UIViewController *)childViewControllerForHomeIndicatorAutoHidden
{
  return self.topViewController;
}

@end

#pragma mark - Touch origin

/**
 * Records where the current touch began in the navigation controller's view and fails at once (it takes no part): the
 * content pop's direction check reads the drag from there. A fast flick reaches the pop's should-begin with no
 * translation or velocity yet (measured: every 2000 pt/s flick was refused that way).
 */
@interface AstryxTouchOriginRecorder : UIGestureRecognizer
@property (nonatomic, readonly) CGPoint origin;
@property (nonatomic, readonly) BOOL hasOrigin;
@end

@implementation AstryxTouchOriginRecorder

- (instancetype)initWithTarget:(id)target action:(SEL)action
{
  if ((self = [super initWithTarget:target action:action])) {
    self.cancelsTouchesInView = NO;
    self.delaysTouchesBegan = NO;
    self.delaysTouchesEnded = NO;
  }
  return self;
}

- (void)touchesBegan:(NSSet<UITouch *> *)touches withEvent:(UIEvent *)event
{
  [super touchesBegan:touches withEvent:event];
  if (event.allTouches.count == 1) {
    _origin = [touches.anyObject locationInView:self.view];
    _hasOrigin = YES;
  } else {
    _hasOrigin = NO;
  }
  self.state = UIGestureRecognizerStateFailed;
}

@end

#pragma mark - The host

/** A display-link target that holds its host weakly (a CADisplayLink retains its target). */
@interface AstryxStatusBarHandoverLinkTarget : NSObject
@property (nonatomic, weak) AstryxStackHostSurfaceView *host;
@end

@interface AstryxStackHostSurfaceView () <UINavigationControllerDelegate, UIGestureRecognizerDelegate>
- (void)statusBarHandoverTick:(CADisplayLink *)link;
@end

/**
 * The launch warm-up's navigation controllers (AstryxNavigationWarmUp.mm): created as initWithFrame: creates one, with the
 * view loaded (prepareNavigationView loads it anyway, before anything reads the pops' delegates), taken by the first hosts.
 */
static NSMutableArray<AstryxNavigationController *> *gWarmNavigationControllers;

static AstryxNavigationController *AstryxNewNavigationController(void)
{
  AstryxNavigationController *navigation = [AstryxNavigationController new];
  navigation.navigationBar.prefersLargeTitles = YES;
  return navigation;
}

void AstryxStackHostWarmControllers(NSUInteger count)
{
  if (gWarmNavigationControllers == nil) gWarmNavigationControllers = [NSMutableArray array];
  while (gWarmNavigationControllers.count < count) {
    AstryxNavigationController *navigation = AstryxNewNavigationController();
    [navigation loadViewIfNeeded];
    [gWarmNavigationControllers addObject:navigation];
  }
}

void AstryxStackHostDrainWarmControllers(void)
{
  [gWarmNavigationControllers removeAllObjects];
}

@implementation AstryxStatusBarHandoverLinkTarget
- (void)tick:(CADisplayLink *)link
{
  AstryxStackHostSurfaceView *host = self.host;
  if (host == nil) {
    [link invalidate];
    return;
  }
  [host statusBarHandoverTick:link];
}
@end

@implementation AstryxStackHostSurfaceView {
  AstryxNavigationController *_navigation;
  NSMutableArray<AstryxStackScreenSurfaceView *> *_screens;
  /** The stack as the host last saw it settled: what a native removal is measured against. */
  NSArray<UIViewController *> *_shownStack;
  /** The screen of each controller the host put in the stack (a screen the engine deleted is still found here). */
  NSMapTable<UIViewController *, AstryxStackScreenSurfaceView *> *_screenOf;
  BOOL _waitingForTransition;
  /** A reconcile is applying a change: the delegate callbacks it triggers synchronously must not start another. */
  BOOL _reconciling;
  AstryxTouchOriginRecorder *_touchOrigin;
  /** A container (the tabs host) holds the navigation controller: no containment of our own. */
  BOOL _adopted;
  /** The full-width back swipe below iOS 26 (nil on 26+). */
  AstryxFullWidthPop *_fullWidthPop;
  /** `colorScheme` as a style (applyColorScheme), and the top screen's appearance the chrome carries (Unspecified: none). */
  UIUserInterfaceStyle _hostStyle;
  BOOL _hostStyleApplied;
  UIUserInterfaceStyle _chromeStyle;
  /** An interactive back's status bar handover: the page being left, followed frame by frame while the back runs. */
  __weak UIViewController *_handoverLeaving;
  CADisplayLink *_handoverLink;
  /**
   * onPopStart bookkeeping. UIKit starts a pop's transition (and calls willShow) at its next layout pass, after
   * popViewControllerAnimated: returns, so what a pop's caller knows is kept by controller until that willShow:
   * the controllers a reconcile (the router) is removing — never announced — and the controller the VoiceOver escape
   * pops with its source (`key`). Both are cleared when the stack settles.
   */
  NSHashTable<UIViewController *> *_routerRemoving;
  __weak UIViewController *_escapeLeaving;
  // The props, as set through the seam (AstryxStackHostHost); didUpdateProps applies them.
  NSString *_navigatorKey;
  BOOL _canPop;
  BOOL _swipeEnabled;
  BOOL _backEnabled;
  BOOL _popToRootEnabled;
  AstryxStackHostSeamColorScheme _colorScheme;
  double _estimatedWidth;
  double _estimatedHeight;
  /** `canPop` changed since the last didUpdateProps (the screens' back affordances follow it). */
  BOOL _canPopChanged;
  __weak id<AstryxStackHostEvents> _eventSink;
}

- (instancetype)initWithFrame:(CGRect)frame
{
  if ((self = [super initWithFrame:frame])) {
    _screens = [NSMutableArray new];
    _shownStack = @[];
    _screenOf = [NSMapTable weakToWeakObjectsMapTable];
    // A controller the launch warm-up made, else a new one (the same object either way: never configured beyond this).
    _navigation = gWarmNavigationControllers.firstObject;
    if (_navigation != nil) {
      [gWarmNavigationControllers removeObjectAtIndex:0];
    } else {
      _navigation = AstryxNewNavigationController();
    }
    _navigation.delegate = self;
    AstryxNavigationLaunchNote(AstryxNavigationLaunchChromeStack);
  }
  return self;
}

/** `navigatorKey` for logs and events ('' when unset). */
- (NSString *)navigatorKeyOrEmpty
{
  return _navigatorKey ?: @"";
}

/**
 * Linear in the stack's depth; reconcile asks it for every screen, so O(depth²) per reconcile — a few dozen comparisons
 * for any real stack, and no allocation.
 */
- (BOOL)hasScreenBelow:(AstryxStackScreenSurfaceView *)screen
{
  for (AstryxStackScreenSurfaceView *candidate in _screens) {
    if (candidate == screen) return NO;
    if (candidate.isActive && !candidate.nativelyPopped && candidate.controller != nil) return YES;
  }
  return NO;
}

#pragma mark AstryxStackHostHost

@synthesize eventSink = _eventSink;

- (NSString *)navigatorKey
{
  return _navigatorKey;
}

- (void)setNavigatorKey:(NSString *)navigatorKey
{
  _navigatorKey = [navigatorKey copy];
}

- (BOOL)canPop
{
  return _canPop;
}

- (void)setCanPop:(BOOL)canPop
{
  if (canPop == _canPop) return;
  _canPop = canPop;
  _canPopChanged = YES;
}

- (BOOL)swipeEnabled
{
  return _swipeEnabled;
}

- (void)setSwipeEnabled:(BOOL)swipeEnabled
{
  _swipeEnabled = swipeEnabled;
}

- (BOOL)backEnabled
{
  return _backEnabled;
}

- (void)setBackEnabled:(BOOL)backEnabled
{
  _backEnabled = backEnabled;
}

- (BOOL)popToRootEnabled
{
  return _popToRootEnabled;
}

- (void)setPopToRootEnabled:(BOOL)popToRootEnabled
{
  _popToRootEnabled = popToRootEnabled;
}

- (AstryxStackHostSeamColorScheme)colorScheme
{
  return _colorScheme;
}

- (void)setColorScheme:(AstryxStackHostSeamColorScheme)colorScheme
{
  _colorScheme = colorScheme;
}

- (double)estimatedWidth
{
  return _estimatedWidth;
}

- (void)setEstimatedWidth:(double)estimatedWidth
{
  _estimatedWidth = estimatedWidth;
}

- (double)estimatedHeight
{
  return _estimatedHeight;
}

- (void)setEstimatedHeight:(double)estimatedHeight
{
  _estimatedHeight = estimatedHeight;
}

/** One update: a changed `canPop` reaches the screens and back buttons, then the gestures and the colour scheme. */
- (void)didUpdateProps
{
  if (_canPopChanged) {
    _canPopChanged = NO;
    for (AstryxStackScreenSurfaceView *screen in _screens) [screen hostPopabilityDidChange];
    [self applyBackButtonsTo:_navigation.viewControllers];
  }
  if ([_navigation astryx_ownTransitionCoordinator] == nil) [self updateGestures];
  [self applyColorScheme];
}

- (BOOL)hasScreenBelowTop
{
  return _navigation.viewControllers.count > 1;
}

- (UINavigationController *)stackNavigationController
{
  return _navigation;
}

- (BOOL)isAdopted
{
  return _adopted;
}

- (void)setAdopted:(BOOL)adopted
{
  if (adopted == _adopted) return;
  if (adopted) {
    [self leaveParentController];
    _adopted = YES;
    [self prepareNavigationView];
    [self reconcile];
  } else {
    _adopted = NO;
    [self attachIfInWindow];
  }
}

/** The navigation controller's view is on screen (inside this view, or in the tab bar controller when adopted). */
- (BOOL)isOnScreen
{
  return _navigation.isViewLoaded && _navigation.view.window != nil;
}

/**
 * `colorScheme` → the navigation controller's interface style: its bars' system material (Liquid Glass on iOS 26), bar
 * buttons and search field follow it, and every screen controller in it inherits it. A dark page theme on a light system
 * appearance (the router sends `dark` when the page fill is dark) gets dark bars instead of light glass over a dark page.
 */
- (void)applyColorScheme
{
  UIUserInterfaceStyle style = UIUserInterfaceStyleUnspecified;
  switch (_colorScheme) {
    case AstryxStackHostSeamColorSchemeLight: style = UIUserInterfaceStyleLight; break;
    case AstryxStackHostSeamColorSchemeDark: style = UIUserInterfaceStyleDark; break;
    default: break;
  }
  if (_hostStyle == style && _hostStyleApplied) return;
  _hostStyle = style;
  _hostStyleApplied = YES;
  // While a screen's appearance is on the stack the navigation controller carries it (switchChromeToStyleOf) and the
  // pins take the new host style; otherwise the controller takes `colorScheme` as usual.
  if (_chromeStyle == UIUserInterfaceStyleUnspecified) {
    if (_navigation.overrideUserInterfaceStyle != style) _navigation.overrideUserInterfaceStyle = style;
  } else {
    [self applyPins];
  }
  // A screen whose status bar style is the default reads the interface style.
  AstryxStatusBarSetNeedsUpdate(_navigation.isViewLoaded ? _navigation.view : self);
  // A tabs host that pins its tabs' controllers while a screen's appearance is on its bar re-reads this host's style
  // (outside a transition: during one, the transition's moment decides).
  if ([_navigation astryx_ownTransitionCoordinator] == nil) [self switchChromeToStyleOf:_navigation.topViewController];
}

#pragma mark Screen appearance

/**
 * The shared navigation bar and a following tabs host take `controller`'s own style (a screen's `appearance`; Unspecified
 * = none, the bar then inherits this host's `colorScheme` as usual). Measured (AstryxScreenAppearance.h): the screen
 * controller's style alone leaves iOS 26's glass bar buttons and tab bar in the other style for ~30 frames.
 */
- (void)switchChromeToStyleOf:(UIViewController *)controller
{
  UIUserInterfaceStyle style = AstryxScreenStyleOf(controller);
  // The navigation controller itself carries the top screen's appearance — its bar, bar buttons and their glass resolve
  // from it (measured: with the controller left in the host's style and only the bar's override
  // set, the back button's glass re-materialized, its glyph blurred, for 13 frames after a push) — while every screen
  // without an appearance of its own is pinned to the host's style first, so it never shows the other style for a frame
  // (the structure measured clean in the plain-UIKit reference, `tabvc`).
  _chromeStyle = style;
  if (style != UIUserInterfaceStyleUnspecified) {
    [self applyPins];
    if (_navigation.overrideUserInterfaceStyle != style) _navigation.overrideUserInterfaceStyle = style;
  } else {
    if (_navigation.overrideUserInterfaceStyle != _hostStyle) _navigation.overrideUserInterfaceStyle = _hostStyle;
    [self applyPins];
  }
  UINavigationBar *bar = _navigation.navigationBar;
  if (bar.overrideUserInterfaceStyle != style) bar.overrideUserInterfaceStyle = style;
  UITabBarController *tabs = _navigation.tabBarController;
  if ([tabs conformsToProtocol:@protocol(AstryxScreenStyleFollower)]) {
    [(id<AstryxScreenStyleFollower>)tabs astryx_stack:_navigation didSwitchTopScreenStyle:style];
  }
}

/** Screens without an appearance are pinned to the host's style while the navigation controller carries a screen's. */
- (void)applyPins
{
  UIUserInterfaceStyle resolvedHost = _hostStyle != UIUserInterfaceStyleUnspecified ? _hostStyle : self.traitCollection.userInterfaceStyle;
  for (AstryxStackScreenSurfaceView *screen in _screens) {
    UIUserInterfaceStyle pin = AstryxStackScreenPinFor(_chromeStyle, screen.appearanceStyle, resolvedHost);
    if (screen.pinnedStyle != pin) screen.pinnedStyle = pin;
  }
}

- (void)traitCollectionDidChange:(UITraitCollection *)previousTraitCollection
{
  [super traitCollectionDidChange:previousTraitCollection];
  // The context's appearance changed: pins made for a host that follows it are re-resolved.
  if (_chromeStyle != UIUserInterfaceStyleUnspecified && previousTraitCollection.userInterfaceStyle != self.traitCollection.userInterfaceStyle) [self applyPins];
}

/** Every screen resolves its titles in its own style while any screen of the stack has an appearance (none: as usual). */
- (void)updateTitleColorResolution
{
  BOOL any = NO;
  for (AstryxStackScreenSurfaceView *screen in _screens) {
    if (screen.appearanceStyle != UIUserInterfaceStyleUnspecified) {
      any = YES;
      break;
    }
  }
  for (AstryxStackScreenSurfaceView *screen in _screens) {
    if (screen.resolvesTitleColors != any) screen.resolvesTitleColors = any;
  }
}

- (void)screenContentScrollViewDidChange:(AstryxStackScreenSurfaceView *)screen
{
  BOOL isTop = screen.controller != nil && screen.controller == _navigation.topViewController;
  if (!AstryxStackReportsScrollViewChange(isTop, [_navigation astryx_ownTransitionCoordinator] != nil)) return;
  // The tabs host follows the top screen's scroll view (minimize, expansion at the page's top) as after a settled transition.
  if (_didShowHandler) _didShowHandler();
}

- (void)screenAppearanceDidChange:(AstryxStackScreenSurfaceView *)screen
{
  [self updateTitleColorResolution];
  // During a transition the moment is the transition's (willShow and its completion); a settled top follows at once.
  if (screen.controller == nil || screen.controller != _navigation.topViewController || [_navigation astryx_ownTransitionCoordinator] != nil) return;
  [self switchChromeToStyleOf:screen.controller];
  AstryxStatusBarSetNeedsUpdate(_navigation.isViewLoaded ? _navigation.view : self);
}

/**
 * The chrome follows the screen coming on top at the transition's own moment (AstryxScreenStyleMomentFor): at once
 * without a transition; inside the coordinator's alongside animation for a push or pop (a cancelled one puts back the
 * top's); for an interactive back only once it commits — until then the screen being left keeps the bar, the tab bar
 * and the status bar, and a cancel changes nothing.
 */
- (void)followStyleOfIncoming:(UIViewController *)incoming coordinator:(id<UIViewControllerTransitionCoordinator>)coordinator
{
  __weak AstryxStackHostSurfaceView *weakSelf = self;
  switch (AstryxScreenStyleMomentFor(coordinator != nil, coordinator.isInteractive)) {
    case AstryxScreenStyleMomentNow:
      [self switchChromeToStyleOf:incoming];
      return;
    case AstryxScreenStyleMomentAlongside: {
      UIViewController *leaving = [coordinator viewControllerForKey:UITransitionContextFromViewControllerKey];
      BOOL involved = AstryxScreenStyleOf(leaving) != UIUserInterfaceStyleUnspecified || AstryxScreenStyleOf(incoming) != UIUserInterfaceStyleUnspecified;
      BOOL queued = [coordinator animateAlongsideTransition:^(id<UIViewControllerTransitionCoordinatorContext> context) {
        AstryxStackHostSurfaceView *host = weakSelf;
        [host switchChromeToStyleOf:incoming];
        if (involved && host != nil) AstryxStatusBarSetNeedsUpdate(host->_navigation.view);
      }
          completion:^(id<UIViewControllerTransitionCoordinatorContext> context) {
            AstryxStackHostSurfaceView *host = weakSelf;
            if (host != nil && context.isCancelled) [host switchChromeToStyleOf:host->_navigation.topViewController];
          }];
      if (!queued) [self switchChromeToStyleOf:incoming];
      return;
    }
    case AstryxScreenStyleMomentOnCommit: {
      UIViewController *leaving = [coordinator viewControllerForKey:UITransitionContextFromViewControllerKey];
      BOOL involved = AstryxScreenStyleOf(leaving) != UIUserInterfaceStyleUnspecified || AstryxScreenStyleOf(incoming) != UIUserInterfaceStyleUnspecified;
      if (!involved) {
        // Neither screen has an appearance: the bar stays Unspecified, nothing to hold (today's behaviour).
        [self switchChromeToStyleOf:incoming];
        return;
      }
      // The status bar follows the leaving page frame by frame (until the transition completes): the leaving screen
      // while its page covers the time, the destination once it has uncovered it, the leaving screen again if a cancel
      // brings the page back over it.
      [self beginStatusBarHandoverFrom:leaving];
      [coordinator notifyWhenInteractionChangesUsingBlock:^(id<UIViewControllerTransitionCoordinatorContext> context) {
        AstryxStackHostSurfaceView *host = weakSelf;
        // A cancel keeps the bars until the cancel animation completes: UIKit still reports the destination as the top
        // controller while it runs.
        if (host == nil || context.isCancelled) return;
        [host switchChromeToStyleOf:incoming];
      }];
      [coordinator animateAlongsideTransition:nil
                                   completion:^(id<UIViewControllerTransitionCoordinatorContext> context) {
                                     AstryxStackHostSurfaceView *host = weakSelf;
                                     if (host == nil) return;
                                     [host endStatusBarHandover];
                                     [host switchChromeToStyleOf:host->_navigation.topViewController];
                                     AstryxStatusBarSetNeedsUpdate(host->_navigation.view);
                                   }];
      return;
    }
  }
}

#pragma mark Status bar during an interactive back

- (void)beginStatusBarHandoverFrom:(UIViewController *)leaving
{
  [self endStatusBarHandover];
  _handoverLeaving = leaving;
  _navigation.heldStatusBarChild = leaving;
  AstryxStatusBarHandoverLinkTarget *target = [AstryxStatusBarHandoverLinkTarget new];
  target.host = self;
  _handoverLink = [CADisplayLink displayLinkWithTarget:target selector:@selector(tick:)];
  AstryxDisplayLinkApplyPolicy(_handoverLink, AstryxDisplayLinkPhaseInteracting);
  [_handoverLink addToRunLoop:NSRunLoop.mainRunLoop forMode:NSRunLoopCommonModes];
}

- (void)endStatusBarHandover
{
  [_handoverLink invalidate];
  _handoverLink = nil;
  _handoverLeaving = nil;
  _navigation.heldStatusBarChild = nil;
}

/** Where the leaving page is on screen this frame (its presentation, wherever UIKit's transition wraps it). */
- (void)statusBarHandoverTick:(CADisplayLink *)link
{
  UIViewController *leaving = _handoverLeaving;
  UIView *container = _navigation.isViewLoaded ? _navigation.view : nil;
  if (leaving == nil || !leaving.isViewLoaded || container.window == nil) {
    [self endStatusBarHandover];
    return;
  }
  CALayer *page = leaving.view.layer.presentationLayer ?: leaving.view.layer;
  CALayer *frame = container.layer.presentationLayer ?: container.layer;
  CGRect onScreen = [page convertRect:page.bounds toLayer:frame];
  BOOL hold = AstryxStackStatusBarHoldsLeaving(CGRectGetMinX(onScreen), CGRectGetWidth(frame.bounds));
  UIViewController *held = hold ? leaving : nil;
  if (_navigation.heldStatusBarChild == held) return;
  _navigation.heldStatusBarChild = held;
  // At once, in this frame: a cross-fade would leave the glyphs half on the wrong page.
  [UIView performWithoutAnimation:^{
    AstryxStatusBarSetNeedsUpdate(container);
  }];
}

#pragma mark Containment

/**
 * The nearest view controller above the host (responder chain). Inside a namespaced runtime that is the project's
 * container controller (the boundary) or a controller under it: the walk never goes past the first controller.
 */
- (UIViewController *)parentController
{
  for (UIResponder *responder = self.nextResponder; responder != nil; responder = responder.nextResponder) {
    if (AstryxResponderIsViewControllerBoundary(responder)) return (UIViewController *)responder;  // a namespaced runtime's container
    if (![responder isKindOfClass:UIViewController.class]) continue;
    UIViewController *controller = (UIViewController *)responder;
    // Never the stack's own navigation controller (or one inside its view): a host view that sits inside the navigation
    // controller's view (a tab that adopted this stack parks its screen view there) would contain itself.
    if (controller == _navigation || (controller.isViewLoaded && _navigation.isViewLoaded && [controller.view isDescendantOfView:_navigation.view])) {
      continue;
    }
    return controller;
  }
  return nil;
}

- (void)didMoveToWindow
{
  [super didMoveToWindow];
  [self attachIfInWindow];
}

- (void)attachIfInWindow
{
  if (_adopted) {
    [self reconcile];
    return;
  }
  if (self.window == nil) {
    [self leaveParentController];
    return;
  }
  UIViewController *parent = [self parentController];
  if (_navigation.parentViewController != nil && _navigation.parentViewController != parent) [self leaveParentController];
  if (_navigation.parentViewController == nil) {
    if (parent == nil) return;
    os_log_debug(AstryxStackLog(), "host joins %{public}@", NSStringFromClass(parent.class));
    [parent addChildViewController:_navigation];
    _navigation.view.frame = self.bounds;
    _navigation.view.autoresizingMask = UIViewAutoresizingFlexibleWidth | UIViewAutoresizingFlexibleHeight;
    [self addSubview:_navigation.view];
    [_navigation didMoveToParentViewController:parent];
    [self prepareNavigationView];
    // Inside a namespaced runtime the stack never decides the app's status bar (the forwarding skips it anyway).
    if (AstryxBoundaryForController(_navigation) == nil) {
      AstryxStatusBarRegisterController(_navigation);
      AstryxStatusBarSetNeedsUpdate(self);
    }
    // The parent may answer the vertical bar (iOS 27.1) through its newest child: this one now.
    AstryxVerticalBarConfigurationDidChange(parent);
  }
  [self reconcile];
}

- (void)layoutSubviews
{
  [super layoutSubviews];
  if (_navigation.view.superview == self && !CGRectEqualToRect(_navigation.view.frame, self.bounds)) {
    _navigation.view.frame = self.bounds;
  }
}

/**
 * The pops' delegate and the touch-origin recorder, once the navigation controller's view exists. The view is loaded
 * first: loading it sets UIKit's own interactive-transition object as both pops' delegate again, so a delegate set
 * before (an adopted stack's controller has no view yet when a tab adopts it) was silently replaced and UIKit's delegate
 * then refused every back swipe.
 */
- (void)prepareNavigationView
{
  [_navigation loadViewIfNeeded];
  [self adoptPopRecognizers];
  if (_touchOrigin == nil) {
    _touchOrigin = [[AstryxTouchOriginRecorder alloc] initWithTarget:nil action:nil];
    [_navigation.view addGestureRecognizer:_touchOrigin];
  }
  BOOL below26 = YES;
  if (@available(iOS 26.0, *)) below26 = NO;
  if (below26 && _fullWidthPop == nil) {
    _fullWidthPop = [[AstryxFullWidthPop alloc] initWithNavigationController:_navigation];
    _navigation.fullWidthPop = _fullWidthPop;
    __weak AstryxStackHostSurfaceView *weakSelf = self;
    _fullWidthPop.onBegan = ^{
      [weakSelf cancelEngineTouches];
    };
  }
}

- (void)leaveParentController
{
  AstryxStatusBarUnregisterController(_navigation);
  // Adopted: the container owns the containment (it lets go when it rebuilds its tab).
  if (_adopted || _navigation.parentViewController == nil) return;
  UIViewController *parent = _navigation.parentViewController;
  [_navigation willMoveToParentViewController:nil];
  [_navigation.view removeFromSuperview];
  [_navigation removeFromParentViewController];
  AstryxVerticalBarConfigurationDidChange(parent);
}

- (void)tearDown
{
  [self leaveParentController];
  NSArray<UIViewController *> *controllers = _navigation.viewControllers;
  _navigation.delegate = nil;
  [_navigation setViewControllers:@[] animated:NO];
  for (UIViewController *controller in controllers) [[_screenOf objectForKey:controller] releaseController];
  for (AstryxStackScreenSurfaceView *screen in _screens) [screen releaseController];
  [_screens removeAllObjects];
  _shownStack = @[];
}

#pragma mark Screens

- (void)insertScreen:(AstryxStackScreenSurfaceView *)screen atIndex:(NSUInteger)index
{
  screen.host = self;
  [_screens insertObject:screen atIndex:MIN(index, _screens.count)];
  [screen hostPopabilityDidChange];
  // Until its controller is laid out, a new screen lays out at the host's size (its layout started at its own estimate);
  // before the host itself is laid out, at the host's estimate.
  CGSize size = self.bounds.size;
  if (size.width <= 0 || size.height <= 0) size = CGSizeMake(_estimatedWidth, _estimatedHeight);
  [screen seedWithHostSize:size];
}

- (void)removeScreen:(AstryxStackScreenSurfaceView *)screen
{
  [_screens removeObject:screen];
  screen.host = nil;
}

- (void)contentDidChange
{
  [self reconcile];
  for (AstryxStackScreenSurfaceView *screen in _screens) [screen contentDidChange];
}

#pragma mark Reconcile

/** The controllers the router wants, bottom to top. */
- (NSArray<UIViewController *> *)desiredStack
{
  NSMutableArray<UIViewController *> *stack = [NSMutableArray new];
  for (AstryxStackScreenSurfaceView *screen in _screens) {
    if (screen.isActive && !screen.nativelyPopped && screen.controller != nil) {
      [stack addObject:screen.controller];
      [_screenOf setObject:screen forKey:screen.controller];
    }
  }
  return stack;
}

- (void)reconcile
{
  if ((_navigation.parentViewController == nil && !_adopted) || _reconciling) return;
  [self updateTitleColorResolution];
  if ([_navigation astryx_ownTransitionCoordinator] != nil) {
    [self waitForTransition];
    return;
  }
  // An ancestor's transition (the presentation of the modal route this stack sits in, a tab switch): only an animated
  // change waits for it. The first screens of an empty stack (never animated) go in now, so the route draws its content
  // in the presentation's first frame (iOS Showcase apps drew only the page colour for ~400 ms: the first reconcile
  // waited for the whole slide-up).
  BOOL ancestorTransition = _navigation.transitionCoordinator != nil;
  NSArray<UIViewController *> *desired = [self desiredStack];
  NSArray<UIViewController *> *current = _navigation.viewControllers;
  if (ancestorTransition) {
    std::vector<long> fromIds;
    std::vector<long> toIds;
    for (UIViewController *controller in current) fromIds.push_back((long)(__bridge void *)controller);
    for (UIViewController *controller in desired) toIds.push_back((long)(__bridge void *)controller);
    AstryxStackChange pending = AstryxStackClassify(fromIds.data(), (int)fromIds.size(), toIds.data(), (int)toIds.size());
    if (pending != AstryxStackChangeNone && AstryxStackChangeAnimates(pending, [self isOnScreen], (int)current.count)) {
      [self waitForTransition];
      return;
    }
  }
  [self applyBackButtonsTo:desired];
  // Before the change: a screen that leaves the root takes its back action now (iOS 16+), one that becomes the root
  // drops it (hostPopabilityDidChange reads hasScreenBelow:).
  if (@available(iOS 16.0, *)) {
    for (AstryxStackScreenSurfaceView *screen in _screens) [screen hostPopabilityDidChange];
  }
  std::vector<long> currentIds;
  std::vector<long> desiredIds;
  for (UIViewController *controller in current) currentIds.push_back((long)(__bridge void *)controller);
  for (UIViewController *controller in desired) desiredIds.push_back((long)(__bridge void *)controller);
  AstryxStackChange change = AstryxStackClassify(currentIds.data(), (int)currentIds.size(), desiredIds.data(), (int)desiredIds.size());
  if (change != AstryxStackChangeNone) {
    BOOL animated = AstryxStackChangeAnimates(change, [self isOnScreen], (int)current.count);
    os_log_debug(AstryxStackLog(), "reconcile %lu -> %lu (change %d, animated %d)", (unsigned long)current.count, (unsigned long)desired.count, (int)change, animated);
    AstryxStackScreenSurfaceView *incoming = [_screenOf objectForKey:desired.lastObject];
    // A replace animated as a pop is two steps (set without animation, then pop); didShow may run between them.
    _reconciling = YES;
    // The router's own removals: their (deferred) willShow announces no popStart.
    if (_routerRemoving == nil) _routerRemoving = [NSHashTable weakObjectsHashTable];
    for (UIViewController *controller in current) {
      if (![desired containsObject:controller]) [_routerRemoving addObject:controller];
    }
    // The incoming screen's window origin as it will be once the transition settles (measured during it reads it).
    if (change == AstryxStackChangePush || change == AstryxStackChangeReplace) [incoming predictWindowOriginIn:_navigation];
    if (change == AstryxStackChangePush && animated) {
      [_navigation pushViewController:desired.lastObject animated:YES];
    } else if (change == AstryxStackChangePop && animated) {
      [_navigation popToViewController:desired.lastObject animated:YES];
    } else if (change == AstryxStackChangeReplace && animated && incoming.animatesReplaceAsPop) {
      // `animationTypeForReplace: 'pop'`: the new top goes under the old one, which pops off.
      NSMutableArray<UIViewController *> *under = [desired mutableCopy];
      [under addObject:current.lastObject];
      [_navigation setViewControllers:under animated:NO];
      [_navigation popViewControllerAnimated:YES];
    } else {
      // A replace (push animation) or a reset (no animation).
      [_navigation setViewControllers:desired animated:animated];
    }
    _reconciling = NO;
    if ([_navigation astryx_ownTransitionCoordinator] != nil) {
      [self waitForTransition];
      return;
    }
  }
  [self stackDidSettle];
  // Settle again when the ancestor's transition ends (the top screen's window origin moved with it).
  if (ancestorTransition) [self waitForTransition];
}

/** Runs the reconcile again when the running transition ends (finished or cancelled). */
- (void)waitForTransition
{
  if (_waitingForTransition) return;
  id<UIViewControllerTransitionCoordinator> coordinator = _navigation.transitionCoordinator;
  if (coordinator == nil) return;
  _waitingForTransition = YES;
  __weak AstryxStackHostSurfaceView *weakSelf = self;
  // UIKit updates viewControllers after the completion: settle (re-diff against the actual stack) on the next turn.
  void (^settle)(void) = ^{
    dispatch_async(dispatch_get_main_queue(), ^{
      AstryxStackHostSurfaceView *host = weakSelf;
      if (host == nil) return;
      host->_waitingForTransition = NO;
      [host stackDidSettle];
      [host reconcile];
    });
  };
  BOOL queued = [coordinator animateAlongsideTransition:nil
                                             completion:^(id<UIViewControllerTransitionCoordinatorContext> context) {
                                               settle();
                                             }];
  if (!queued) settle();
}

/**
 * The back button's title, display mode and long-press menu on screen i live on the item of screen i - 1 (where UIKit
 * reads them). The menu shows iff the screen's `headerBackButtonMenuEnabled` and the router's `canPop` (it pops without
 * a back action); held off, the item below gets an AstryxBackBarButtonItem with the same title.
 */
- (void)applyBackButtonsTo:(NSArray<UIViewController *> *)stack
{
  for (NSUInteger i = 1; i < stack.count; i++) {
    AstryxStackScreenSurfaceView *screen = [_screenOf objectForKey:stack[i]];
    UINavigationItem *below = stack[i - 1].navigationItem;
    // The screen's own back title ('' : the chevron only, the minimal display mode), else the title of the screen below —
    // written explicitly (AstryxBackTitleSourceFor), even when that screen's bar is hidden — else UIKit's default.
    NSString *title = screen.backButtonTitle;
    NSString *belowTitle = below.title;
    NSString *backTitle = nil;
    switch (AstryxBackTitleSourceFor(title != nil, belowTitle.length > 0)) {
      case AstryxBackTitleCustom:
        backTitle = title;
        break;
      case AstryxBackTitleBelow:
        backTitle = belowTitle;
        break;
      case AstryxBackTitleSystem:
        break;
    }
    if (below.backButtonTitle != backTitle && ![below.backButtonTitle isEqualToString:backTitle]) below.backButtonTitle = backTitle;
    below.backButtonDisplayMode = screen == nil                 ? UINavigationItemBackButtonDisplayModeDefault
        : (title != nil && title.length == 0)                   ? UINavigationItemBackButtonDisplayModeMinimal
                                                                : screen.backButtonDisplayMode;
    BOOL menu = screen == nil || (screen.headerBackButtonMenuEnabled && self.canPop);
    if (menu) {
      if (below.backBarButtonItem != nil) below.backBarButtonItem = nil;
    } else {
      AstryxBackBarButtonItem *item = [below.backBarButtonItem isKindOfClass:AstryxBackBarButtonItem.class] ? (AstryxBackBarButtonItem *)below.backBarButtonItem : nil;
      NSString *shown = title ?: below.title;
      if (item == nil || ![item.title isEqualToString:shown]) {
        item = [[AstryxBackBarButtonItem alloc] initWithTitle:shown style:UIBarButtonItemStylePlain target:nil action:nil];
        item.menuHidden = YES;
        below.backBarButtonItem = item;
      }
    }
  }
}

/**
 * Debug log: which screens' views are in the window after a settled transition. UIKit takes every controller's view
 * but the top one out of the window hierarchy (the native detach, as react-native-screens relies on); expect `in
 * window 1 of N`.
 */
- (void)logWindowAttachment
{
  NSArray<UIViewController *> *stack = _navigation.viewControllers;
  NSUInteger attached = 0;
  NSMutableString *detail = [NSMutableString new];
  for (UIViewController *controller in stack) {
    BOOL inWindow = controller.isViewLoaded && controller.view.window != nil;
    if (inWindow) attached++;
    [detail appendString:inWindow ? @"W" : @"-"];
  }
  os_log_debug(AstryxStackLog(), "screens in window (%{public}s) %lu of %lu [%{public}@] (bottom to top)",
               [self navigatorKeyOrEmpty].UTF8String, (unsigned long)attached, (unsigned long)stack.count, detail);
}

/** The stack is settled: report what left it (native pops, dismissed screens), release, set the gestures. */
- (void)stackDidSettle
{
  if ([_navigation astryx_ownTransitionCoordinator] != nil) return;
  [_routerRemoving removeAllObjects];
  _escapeLeaving = nil;
  NSArray<UIViewController *> *current = _navigation.viewControllers;
  NSMutableArray<NSString *> *popped = [NSMutableArray array];
  for (UIViewController *controller in _shownStack) {
    if ([current containsObject:controller]) continue;
    AstryxStackScreenSurfaceView *screen = [_screenOf objectForKey:controller];
    if (screen == nil) continue;
    if (![_screens containsObject:screen]) {
      [screen releaseController];
    } else if (screen.isActive && !screen.nativelyPopped) {
      screen.nativelyPopped = YES;
      [popped addObject:screen.routeKey ?: @""];
    }
  }
  if (popped.count > 0) {
    os_log_debug(AstryxStackLog(), "native pop of %lu", (unsigned long)popped.count);
    [_eventSink onNativePop:[self navigatorKeyOrEmpty] keys:popped];
  }
  for (AstryxStackScreenSurfaceView *screen in _screens) {
    if (screen.isActive || screen.dismissReported || [current containsObject:screen.controller]) continue;
    screen.dismissReported = YES;
    [_eventSink onScreenDismissed:[self navigatorKeyOrEmpty] routeKey:screen.routeKey ?: @""];
  }
  _shownStack = [current copy];
  [self updateGestures];
  // The settled top's style is the chrome's (a no-op when a transition already switched it).
  [self switchChromeToStyleOf:_navigation.topViewController];
  // The settled top screen's window origin (measureInWindow inside it; skipped while the transition ran).
  [[_screenOf objectForKey:_navigation.topViewController] refreshWindowOrigin];
  if (os_log_type_enabled(AstryxStackLog(), OS_LOG_TYPE_DEBUG)) [self logWindowAttachment];
  // The iOS 15 prevented-back item depends on the depth too.
  if (@available(iOS 16.0, *)) {
  } else {
    for (AstryxStackScreenSurfaceView *screen in _screens) [screen hostPopabilityDidChange];
  }
}

- (AstryxStackScreenSurfaceView *)topScreen
{
  return [_screenOf objectForKey:_navigation.topViewController];
}

- (void)updateGestures
{
  // UIKit can put its own delegate back on the pops (view loading, containment changes): the host must stay their
  // delegate, or UIKit's refuses the swipe on a bar-hidden or adopted stack.
  if (_navigation.isViewLoaded) {
    for (UIGestureRecognizer *pop in [self popRecognizers]) {
      if (pop.delegate != self) {
        os_log_debug(AstryxStackLog(), "pop delegates re-claimed from %{public}@", pop.delegate ? NSStringFromClass([(NSObject *)pop.delegate class]) : @"nil");
        [self adoptPopRecognizers];
        break;
      }
    }
  }
  AstryxStackScreenSurfaceView *top = [self topScreen];
  BOOL swipe = _navigation.viewControllers.count > 1 && _swipeEnabled && (top == nil || top.gestureEnabled);
  // Below iOS 26 a `fullScreenGestureEnabled` top screen swipes back from anywhere through the ported pan (which covers the
  // edge too); _fullWidthPop exists only below 26.
  BOOL fullWidth = _fullWidthPop != nil && top != nil && top.fullScreenGestureEnabled;
  _fullWidthPop.allowed = swipe && fullWidth;
  _navigation.interactivePopGestureRecognizer.enabled = swipe && !fullWidth;
#if defined(__IPHONE_26_0) && __IPHONE_OS_VERSION_MAX_ALLOWED >= __IPHONE_26_0
  if (@available(iOS 26.0, *)) {
    // The content pop follows `gestureEnabled` (UIKit's default on); `fullScreenGestureEnabled` is the ported pan's
    // below iOS 26.
    _navigation.interactiveContentPopGestureRecognizer.enabled = swipe;
  }
#endif
}

#pragma mark Back requests (button under prevent-remove, VoiceOver escape)

- (void)backRequestedFromScreen:(AstryxStackScreenSurfaceView *)screen source:(NSString *)source
{
  if (screen == nil || screen.controller != _navigation.topViewController || _navigation.viewControllers.count < 2) return;
  if (self.canPop) {
    if (_navigation.transitionCoordinator == nil) {
      _escapeLeaving = [source isEqualToString:@"escape"] ? _navigation.topViewController : nil;
      [_navigation popViewControllerAnimated:YES];
    }
    return;
  }
  [_eventSink onBackPrevented:[self navigatorKeyOrEmpty]
                     routeKey:screen.routeKey ?: @""
                       source:[source isEqualToString:@"escape"] ? AstryxStackHostSeamStackBackPreventedEventSourceEscape
                                                                 : AstryxStackHostSeamStackBackPreventedEventSourceButton];
}

- (void)reportReselectPrevented
{
  AstryxStackScreenSurfaceView *top = [self topScreen];
  if (top == nil || _navigation.viewControllers.count < 2) return;
  [_eventSink onBackPrevented:[self navigatorKeyOrEmpty] routeKey:top.routeKey ?: @"" source:AstryxStackHostSeamStackBackPreventedEventSourceReselect];
}

#pragma mark The pop recognizers' delegate

- (NSArray<UIGestureRecognizer *> *)popRecognizers
{
  NSMutableArray<UIGestureRecognizer *> *pops = [NSMutableArray array];
  if (_navigation.interactivePopGestureRecognizer != nil) [pops addObject:_navigation.interactivePopGestureRecognizer];
#if defined(__IPHONE_26_0) && __IPHONE_OS_VERSION_MAX_ALLOWED >= __IPHONE_26_0
  if (@available(iOS 26.0, *)) {
    if (_navigation.interactiveContentPopGestureRecognizer != nil) [pops addObject:_navigation.interactiveContentPopGestureRecognizer];
  }
#endif
  return pops;
}

/**
 * The host is the delegate of both pops. UIKit's own refuses them while the bar is hidden (a spike, iOS 26.2:
 * neither the edge nor the content swipe popped a bar-hidden screen with UIKit's delegate on the content pop), which
 * apps that hide the bar need. UIKit's content-pop delegate also arbitrated with scroll views; that is the
 * per-screen AstryxBackSwipeGate's job now (the pops wait for it). Each recognizer's state changes go to the debug log.
 */
- (void)adoptPopRecognizers
{
  for (UIGestureRecognizer *pop in [self popRecognizers]) {
    pop.delegate = self;
    [pop removeTarget:self action:@selector(popRecognizerChanged:)];
    [pop addTarget:self action:@selector(popRecognizerChanged:)];
  }
  NSArray<UIGestureRecognizer *> *pops = [self popRecognizers];
  os_log_debug(AstryxStackLog(), "pop delegates: interactive=%{public}@ content=%{public}@ (adopted %d)",
               pops.count > 0 ? NSStringFromClass([(NSObject *)pops[0].delegate class]) : @"none",
               pops.count > 1 ? NSStringFromClass([(NSObject *)pops[1].delegate class]) : @"none", _adopted);
}

- (void)popRecognizerChanged:(UIGestureRecognizer *)recognizer
{
  os_log_debug(AstryxStackLog(), "%{public}s pop state %ld", recognizer == _navigation.interactivePopGestureRecognizer ? "edge" : "content",
               (long)recognizer.state);
  if (recognizer.state == UIGestureRecognizerStateBegan) [self cancelEngineTouches];
}

/** A back swipe that begins cancels the engine's touch (as a scroll view's drag does), so a press under the finger does
 *  not fire. From the navigation controller's view: inside this view, or (adopted) inside the tab bar controller's. */
- (void)cancelEngineTouches
{
  [_engine stackHost:self cancelTouchesIn:_navigation.view];
}

/**
 * Begin iff enabled (see updateGestures), a screen to pop to and no transition — bar shown or hidden; the content pop
 * also only for a mostly horizontal drag toward the trailing side (UIKit's own delegate checked the direction; a
 * leftward or vertical drag on a screen without scroll views must not start a pop). Never a per-touch refusal (no
 * gestureRecognizer:shouldReceiveTouch:), never a cancelled touch.
 */
- (BOOL)gestureRecognizerShouldBegin:(UIGestureRecognizer *)gestureRecognizer
{
  if (![[self popRecognizers] containsObject:gestureRecognizer]) return YES;
  BOOL begin = gestureRecognizer.enabled && _navigation.viewControllers.count > 1 && _navigation.transitionCoordinator == nil;
  if (begin && gestureRecognizer != _navigation.interactivePopGestureRecognizer) {
    // The drag so far: from the touch's origin to where the pop is now; else its translation, else its velocity. With
    // none known the pop is let through (UIKit's own recognizer then decides).
    UIView *view = _navigation.view;
    CGPoint drag = CGPointZero;
    CGPoint now = [gestureRecognizer locationInView:view];
    if (_touchOrigin.hasOrigin) drag = CGPointMake(now.x - _touchOrigin.origin.x, now.y - _touchOrigin.origin.y);
    if (hypot(drag.x, drag.y) < 1 && [gestureRecognizer isKindOfClass:UIPanGestureRecognizer.class]) {
      drag = [(UIPanGestureRecognizer *)gestureRecognizer translationInView:view];
      if (hypot(drag.x, drag.y) < 1) drag = [(UIPanGestureRecognizer *)gestureRecognizer velocityInView:view];
    }
    BOOL rtl = view.effectiveUserInterfaceLayoutDirection == UIUserInterfaceLayoutDirectionRightToLeft;
    if (hypot(drag.x, drag.y) >= 1) begin = AstryxContentPopDirectionBegins(drag.x, drag.y, rtl);
    os_log_debug(AstryxStackLog(), "content pop drag (%.1f, %.1f)", drag.x, drag.y);
  }
  os_log_debug(AstryxStackLog(), "%{public}s pop should begin: %d", gestureRecognizer == _navigation.interactivePopGestureRecognizer ? "edge" : "content",
               begin);
  return begin;
}

/**
 * The edge pop wins over scroll views (UIKit's own delegate arranged it; react-native-screens does the same): a scroll
 * view's pan inside the stack waits for the edge pop, asked per touch. Never for the content pop (each screen's
 * AstryxBackSwipeGate arbitrates that one).
 */
- (BOOL)gestureRecognizer:(UIGestureRecognizer *)gestureRecognizer shouldBeRequiredToFailByGestureRecognizer:(UIGestureRecognizer *)other
{
  if (gestureRecognizer != _navigation.interactivePopGestureRecognizer) return NO;
  UIView *view = other.view;
  return [view isKindOfClass:UIScrollView.class] && other == ((UIScrollView *)view).panGestureRecognizer && [view isDescendantOfView:_navigation.view];
}

#pragma mark Pop start

- (void)emitPopStart:(AstryxStackScreenSurfaceView *)screen source:(NSString *)source
{
  if (screen == nil) return;
  os_log(AstryxStackLog(), "popStart %{public}@ source=%{public}@ t=%.3f", screen.routeKey, source, CACurrentMediaTime() * 1000);
  if (_popEventHandler != nil) _popEventHandler(@"popStart", screen.routeKey, source);
  AstryxStackHostSeamStackPopStartEventSource value = AstryxStackHostSeamStackPopStartEventSourceButton;
  if ([source isEqualToString:@"gesture"]) value = AstryxStackHostSeamStackPopStartEventSourceGesture;
  else if ([source isEqualToString:@"key"]) value = AstryxStackHostSeamStackPopStartEventSourceKey;
  [_eventSink onPopStart:[self navigatorKeyOrEmpty] routeKey:screen.routeKey ?: @"" source:value];
}

#pragma mark UINavigationControllerDelegate

/** The full-width pan's slide while it drives a pop (below iOS 26); UIKit's own transitions otherwise. */
- (id<UIViewControllerAnimatedTransitioning>)navigationController:(UINavigationController *)navigationController
                                  animationControllerForOperation:(UINavigationControllerOperation)operation
                                               fromViewController:(UIViewController *)fromVC
                                                 toViewController:(UIViewController *)toVC
{
  return [_fullWidthPop animatorForOperation:operation];
}

- (id<UIViewControllerInteractiveTransitioning>)navigationController:(UINavigationController *)navigationController
                         interactionControllerForAnimationController:(id<UIViewControllerAnimatedTransitioning>)animationController
{
  return [_fullWidthPop interactionForAnimator:animationController];
}

- (void)navigationController:(UINavigationController *)navigationController
      willShowViewController:(UIViewController *)viewController
                    animated:(BOOL)animated
{
  AstryxStackScreenSurfaceView *screen = [_screenOf objectForKey:viewController];
  id<UIViewControllerTransitionCoordinator> coordinator = navigationController.transitionCoordinator;
  // A pop UIKit started (never the router's own: a reconcile marked those), announced on the leaving screen first.
  if (coordinator != nil) {
    UIViewController *from = [coordinator viewControllerForKey:UITransitionContextFromViewControllerKey];
    if (from != nil && from != viewController && ![navigationController.viewControllers containsObject:from]) {
      if ([_routerRemoving containsObject:from]) {
        [_routerRemoving removeObject:from];
      } else {
        NSString *source = coordinator.isInteractive ? @"gesture" : (from == _escapeLeaving ? @"key" : @"button");
        [self emitPopStart:[_screenOf objectForKey:from] source:source];
      }
      if (from == _escapeLeaving) _escapeLeaving = nil;
    }
  }
  if (screen != nil) {
    if (coordinator.isInteractive) {
      // An interactive pop's transition start goes out when the gesture commits, the moment its chrome switches
      // (followStyleOfIncoming, AstryxScreenStyleMomentOnCommit): a listener that follows it (the router's tab bar colours)
      // keeps the top's while the finger is down, and a cancelled gesture sends none (onGestureCancel only).
      NSString *routeKey = screen.routeKey ?: @"";
      BOOL wasAnimated = animated;
      __weak AstryxStackHostSurfaceView *weakSelf = self;
      [coordinator notifyWhenInteractionChangesUsingBlock:^(id<UIViewControllerTransitionCoordinatorContext> context) {
        AstryxStackHostSurfaceView *host = weakSelf;
        if (host == nil || context.isCancelled) return;
        [host.eventSink onWillShow:[host navigatorKeyOrEmpty] routeKey:routeKey animated:wasAnimated];
      }];
    } else {
      [_eventSink onWillShow:[self navigatorKeyOrEmpty] routeKey:screen.routeKey ?: @"" animated:animated];
    }
  }
  [self followStyleOfIncoming:viewController coordinator:coordinator];
  if (coordinator.isInteractive) {
    UIViewController *leaving = [coordinator viewControllerForKey:UITransitionContextFromViewControllerKey];
    __weak AstryxStackHostSurfaceView *weakSelf = self;
    [coordinator notifyWhenInteractionChangesUsingBlock:^(id<UIViewControllerTransitionCoordinatorContext> context) {
      AstryxStackHostSurfaceView *host = weakSelf;
      if (host == nil || !context.isCancelled) return;
      AstryxStackScreenSurfaceView *top = [host->_screenOf objectForKey:leaving];
      os_log(AstryxStackLog(), "gestureCancel %{public}@ t=%.3f", top.routeKey, CACurrentMediaTime() * 1000);
      if (host.popEventHandler != nil && top != nil) host.popEventHandler(@"gestureCancel", top.routeKey, nil);
      if (top != nil) [host.eventSink onGestureCancel:[host navigatorKeyOrEmpty] routeKey:top.routeKey ?: @""];
    }];
  }
  if (coordinator != nil) [self waitForTransition];
}

- (void)navigationController:(UINavigationController *)navigationController
       didShowViewController:(UIViewController *)viewController
                    animated:(BOOL)animated
{
  AstryxStackScreenSurfaceView *screen = [_screenOf objectForKey:viewController];
  if (screen != nil) [_eventSink onDidShow:[self navigatorKeyOrEmpty] routeKey:screen.routeKey ?: @"" animated:animated];
  [self stackDidSettle];
  [self reconcile];
  AstryxStatusBarSetNeedsUpdate(navigationController.view);
  if (_didShowHandler) _didShowHandler();
}

@end
