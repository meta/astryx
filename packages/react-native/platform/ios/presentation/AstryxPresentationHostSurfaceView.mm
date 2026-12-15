// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxPresentationHostSurfaceView: presents its engine's content in a UIKit container, free of any engine (an engine
// sets its props through the seam, AstryxPresentationHostHost; AstryxPresentationHostView.mm is React Native's).
// Kind `sheet` is built (UIKit's own sheet); `popover`, `dialog`, `alert` and `overlay` are reserved and present nothing yet.
//
// Presentation styles (revision 2, `presentationStyle`, read when the presentation starts): `sheet` is the detent sheet
// described below; `pageSheet` and `formSheet` are UIModalPresentationPageSheet / FormSheet as UIKit configures them (no
// detents, grabber or radius of ours; UIKit makes a form sheet a page sheet in a compact width), dismissed by the swipe
// down; `fullScreen` (UIModalPresentationFullScreen) has no dismissal gesture and the system background; `overFullScreen`
// (UIModalPresentationOverFullScreen) leaves the presenter drawn behind a clear container. Every style is modal for
// VoiceOver while `isModal` (the sibling containers below lowered and hidden; the full-screen styles also mark the
// presented view accessibilityViewIsModal, sheets keep UIKit's own confinement and their grabber). A VoiceOver escape
// the content does not handle reaches the presented view: it dismisses (onUserDismiss `escape`) when `canDismiss`,
// else it emits onDismissAttempt (`escape`; a resisted swipe reports `swipe`), so the caller decides. `animation`
// (revision 2, read at presentation): `none` presents and dismisses without animation, `fade` cross-dissolves
// (UIModalTransitionStyleCrossDissolve); the dismissal mirrors the presentation. `isModal` NO (an
// undimmed page) applies to the detent sheet only: the other styles always block what is behind.
//
// The view sits in the page with no size and takes no touches. The engine's content is mounted into a plain container
// view (`contentView`); when it presents, a view controller of its own (AstryxPresentationViewController, created then and released
// after dismissal, so a closed host holds no controller) adopts that container as its view and is presented, so the
// system draws the sheet: its spring, grabber, corner radius and material (iOS 26 glass on partial heights), dimming,
// interactive dismissal with rubber-banding, scroll-to-expand, keyboard avoidance, and the card effect behind a
// full-height page sheet. The presented view's bounds go to the engine's layout of the content (`engine`),
// synchronously, so the first presented frame is laid out at the real size; the engine gives the container its own
// touch handling (React Native: a surface touch handler, as its Modal's).
//
// Why a host of its own and not React Native's Modal with a configurator inside it: Modal presents from the view
// controller that holds the Modal in the page, so a second sheet opened beside the first (a stack of sibling sheets)
// is refused by UIKit while the first is presented, and two presentations in one update collide. It also sets the
// presentation controller's delegate itself at presentation time. Here every presentation goes through one queue
// shared by all hosts: it waits for any other host's transition and is made from the topmost presented controller, so
// sibling, nested and deep-linked surfaces stack in request order.
//
// Sheet stops: `sheetTallest` is the system large detent, the content's measured height (`sheetFitHeight`, measured in
// JavaScript), or `sheetHeights[0]`; the other `sheetHeights` are custom detents (iOS 16+). A height is the visible
// height in points from the screen's bottom edge; UIKit's detent values leave out the bottom safe area, so it is
// subtracted.
//
// Stacking: a modal sheet presented over another (`sheetCovered` on the one beneath, from the library's sheet stack)
// is presented from it, so UIKit stacks them: from the large detent the covered sheet steps back behind the new one
// (scaled, dimmed, its top edge showing above it), the system's look for stacked page sheets. From a smaller detent
// UIKit tucks the covered sheet down out of view instead (iOS 27 simulator), which reads as one sheet switching to
// another, so while it is covered a sheet rests at the large detent (added for the time if its stops lack it) and goes
// back to the stop it had when it is uncovered. A stop change the person makes is reported only for the library's own
// stops, never for that borrowed large detent.
//
// Replace (core's replace handoff, decided in the library's sheet stack): a sheet replaced by another is not dismissed
// first. The replacer is presented from it, so UIKit's present animation runs with the dimming held (a sheet at a
// partial detent tucks down out of view, one at the large detent steps back), and once the replacer is up the
// replaced sheet gets `sheetRetained` and fades out, out of the accessibility tree, still presented beneath. Back
// (the replaced sheet opens again as the replacer closes) clears `sheetRetained` and dismisses the replacer, so the
// sheet beneath comes forward with UIKit's own motion. When the flow closes both leave in one update: dismissals wait
// for the end of the mount transaction, and a sheet presented from one that is leaving lets that one dismiss from its
// own presenter, which takes both down in one motion.
//
// Dismissal: `canDismiss` NO sets isModalInPresentation (UIKit resists the swipe) and a resisted swipe emits
// onDismissAttempt. A swipe that dismisses emits onUserDismiss (`swipe`); the view then stays down until `isPresented`
// goes false. Focus: UIKit moves VoiceOver into the presented view; on dismissal the element focused before it opened
// is focused again (as Modal does). Simulator evidence only; not a device or support claim.
#import "AstryxPresentationHostSurfaceView.h"
#import "AstryxAppearanceRelay.h"
#import "AstryxPresentationStatusBar.h"
#import "AstryxStatusBarForwarding.h"
#import "AstryxSurfacePresenter.h"
#import "AstryxModalHandDown.h"
#import "AstryxModalOwnerGone.h"
#import "AstryxViewControllerBoundary.h"
#import "AstryxPresentationHostHost.h"

#import <os/log.h>

static os_log_t AstryxPresentationLog(void)
{
  static os_log_t log;
  static dispatch_once_t once;
  dispatch_once(&once, ^{
    log = os_log_create("org.astryx.platform", "presentation");
  });
  return log;
}

@interface AstryxPresentationHostSurfaceView () <UISheetPresentationControllerDelegate>
- (void)presentedBoundsDidChange:(CGRect)bounds;
- (void)presentedDidLayout;
- (void)presentedDidDisappear;
- (void)updatePresentation;
- (BOOL)requestsStatusBar;
- (BOOL)requestedStatusBarHidden;
- (BOOL)requestsStatusBarStyle;
- (UIStatusBarStyle)requestedStatusBarStyle;
- (BOOL)presentedEscape;
@end

#pragma mark - The presented content

/** The view the React children live in (the presented controller's view): the last stop of the VoiceOver escape. */
@interface AstryxPresentationContentView : UIView
@property (nonatomic, weak) AstryxPresentationHostSurfaceView *host;
@end

#pragma mark - The presented controller

@interface AstryxPresentationViewController : UIViewController
@property (nonatomic, weak) AstryxPresentationHostSurfaceView *host;
@property (nonatomic, strong) UIView *content;
- (void)takeAccessibilityModality:(BOOL)modal;
- (void)restoreAccessibilityModality;
@end

@implementation AstryxPresentationViewController {
  CGRect _lastBounds;
  NSHashTable<UIView *> *_loweredModalViews;
  NSHashTable<UIView *> *_hiddenViews;
  /** Tells React Native's Appearance module about a live light/dark switch while this controller is on screen. */
  AstryxAppearanceRelay *_appearanceRelay;
}

#pragma mark Status bar (revision 3)

/** The presentation's child controller: a navigation host inside the content (a stack's or tabs' controller), if any. */
- (UIViewController *)contentController
{
  return self.childViewControllers.lastObject;
}

- (AstryxPresentationStatusBarSource)hiddenSource
{
  AstryxPresentationHostSurfaceView *host = self.host;
  return AstryxPresentationStatusBarHiddenSource(host != nil && [host requestedStatusBarHidden], [self contentController] != nil);
}

- (AstryxPresentationStatusBarSource)styleSource
{
  AstryxPresentationHostSurfaceView *host = self.host;
  return AstryxPresentationStatusBarStyleSource(host != nil && [host requestsStatusBarStyle], [self contentController] != nil);
}

- (BOOL)prefersStatusBarHidden
{
  return [self hiddenSource] == AstryxPresentationStatusBarSelf;
}

// Never UIKit's automatic answer, which follows the SYSTEM's appearance (dark glyphs over a dark full-screen route with
// the app set Dark and the system Light): the route's request, else the content's resolved answer, else the content
// colour of the appearance this presentation is drawn in (its `colorScheme`, else the app window's). The style is
// answered here rather than through a child (childViewControllerForStatusBarStyle is nil) so a content screen's
// automatic answer is resolved too (AstryxStatusBarResolvedStyle).
- (UIStatusBarStyle)preferredStatusBarStyle
{
  switch ([self styleSource]) {
    case AstryxPresentationStatusBarSelf:
      return AstryxStatusBarExplicitStyle([self.host requestedStatusBarStyle], self);
    case AstryxPresentationStatusBarChild:
      return AstryxStatusBarResolvedStyle([self contentController]);
    default:
      return AstryxStatusBarExplicitStyle(UIStatusBarStyleDefault, self);
  }
}

- (void)traitCollectionDidChange:(UITraitCollection *)previousTraitCollection
{
  [super traitCollectionDidChange:previousTraitCollection];
  if ([self.traitCollection hasDifferentColorAppearanceComparedToTraitCollection:previousTraitCollection]) {
    [self setNeedsStatusBarAppearanceUpdate];
  }
}

- (UIStatusBarAnimation)preferredStatusBarUpdateAnimation
{
  return UIStatusBarAnimationFade;
}

- (UIViewController *)childViewControllerForStatusBarHidden
{
  return [self hiddenSource] == AstryxPresentationStatusBarChild ? [self contentController] : nil;
}

- (UIViewController *)childViewControllerForStatusBarStyle
{
  return nil;  // preferredStatusBarStyle asks the content itself and resolves its automatic answer
}

- (UIViewController *)childViewControllerForHomeIndicatorAutoHidden
{
  return AstryxPresentationHomeIndicatorSource([self contentController] != nil) == AstryxPresentationStatusBarChild
             ? [self contentController]
             : nil;
}

#if defined(__IPHONE_27_1) && __IPHONE_OS_VERSION_MAX_ALLOWED >= __IPHONE_27_1
/** iOS 27.1: a presentation is where UIKit stops asking up the chain, so a navigation host inside the sheet's content
 *  (it joins this controller as its child) must answer for it, as it would at the window's root. */
- (UIViewController *)childViewControllerForPreferredVerticalBarBehavior API_AVAILABLE(ios(27.1))
{
  return self.childViewControllers.lastObject;
}
#endif

/**
 * M3: a sheet presented over a full-screen route (a Showcase app, react-native-screens' `fullScreenModal`) was missing
 * from the accessibility tree, grabber and all: the full-screen presentation's container view, a sibling of this
 * sheet's container in the window, reports `accessibilityViewIsModal`, so VoiceOver kept to the app under the sheet
 * (iOS 27 simulator: idb describe-all, and the flags read in the debugger). Over the doc site's tabs UIKit itself
 * confines VoiceOver to the sheet; over the full-screen route it did neither. While the sheet is up, a modal sibling
 * container under it stops being modal, and for a modal sheet (`isModal`, a scrim) the containers under it are hidden
 * from accessibility, so VoiceOver reads only the sheet. The controller restores both when it leaves the screen by any
 * route (its host may be gone by then: a row that leaves the app unmounts the route that holds the host).
 */
- (void)takeAccessibilityModality:(BOOL)modal
{
  UIView *container = self.presentationController.containerView;
  UIView *parent = container.superview;
  if (container == nil || parent == nil) return;
  if (_loweredModalViews == nil) _loweredModalViews = [NSHashTable weakObjectsHashTable];
  if (_hiddenViews == nil) _hiddenViews = [NSHashTable weakObjectsHashTable];
  for (UIView *sibling in parent.subviews) {
    if (sibling == container) break; // only what lies under the sheet
    if (sibling.accessibilityViewIsModal) {
      sibling.accessibilityViewIsModal = NO;
      [_loweredModalViews addObject:sibling];
    }
    if (modal && !sibling.accessibilityElementsHidden) {
      sibling.accessibilityElementsHidden = YES;
      [_hiddenViews addObject:sibling];
    }
  }
  // Focus moves into the sheet.
  UIAccessibilityPostNotification(UIAccessibilityScreenChangedNotification, self.view);
}

- (void)restoreAccessibilityModality
{
  for (UIView *view in _loweredModalViews) view.accessibilityViewIsModal = YES;
  for (UIView *view in _hiddenViews) view.accessibilityElementsHidden = NO;
  [_loweredModalViews removeAllObjects];
  [_hiddenViews removeAllObjects];
}

- (void)dealloc
{
  [self restoreAccessibilityModality];
}

- (void)loadView
{
  self.view = self.content ?: [UIView new];
}

- (void)viewDidLayoutSubviews
{
  [super viewDidLayoutSubviews];
  if (!CGRectEqualToRect(_lastBounds, self.view.bounds)) {
    _lastBounds = self.view.bounds;
    [self.host presentedBoundsDidChange:self.view.bounds];
  }
  [self.host presentedDidLayout];
}

#pragma mark Live light/dark switch

/**
 * React Native learns of a light/dark switch only from its root view, and UIKit takes a full-screen presenter's view
 * out of the window, so under a full-screen presentation (and a sheet over one) `Appearance` and `useColorScheme` never
 * fired: the route's mode was never sent again and its content kept the old theme (an app's
 * Showcase apps and gallery previews stayed light after a live switch to dark). While on screen this controller reports
 * its window's style instead (AstryxAppearanceRelay.h), whatever style the route pins on the controller.
 */
- (void)viewDidAppear:(BOOL)animated
{
  [super viewDidAppear:animated];
  if (_appearanceRelay == nil) _appearanceRelay = [AstryxAppearanceRelay new];
  [_appearanceRelay followWindow:self.view.window];
}

- (void)viewDidDisappear:(BOOL)animated
{
  [super viewDidDisappear:animated];
  [_appearanceRelay followWindow:nil];
  [self restoreAccessibilityModality];
  _lastBounds = CGRectZero;
  [self.host presentedDidDisappear];
}

@end

@implementation AstryxPresentationContentView

/** Reached only when no element inside handles the escape (a component's own Close wins). */
- (BOOL)accessibilityPerformEscape
{
  AstryxPresentationHostSurfaceView *host = self.host;
  return host != nil && [host presentedEscape];
}

@end

/** The UIKit style for `style` (`sheet` is a page sheet whose detents the host configures). */
static UIModalPresentationStyle AstryxModalStyle(AstryxPresentationHostSeamPresentationStyle style)
{
  switch (style) {
    case AstryxPresentationHostSeamPresentationStyleFormSheet:
      return UIModalPresentationFormSheet;
    case AstryxPresentationHostSeamPresentationStyleFullScreen:
      return UIModalPresentationFullScreen;
    case AstryxPresentationHostSeamPresentationStyleOverFullScreen:
      return UIModalPresentationOverFullScreen;
    case AstryxPresentationHostSeamPresentationStyleSheet:
    case AstryxPresentationHostSeamPresentationStylePageSheet:
      return UIModalPresentationPageSheet;
  }
  return UIModalPresentationPageSheet;
}

#pragma mark - The presentation queue

// One transition at a time across every presentation host: UIKit refuses a presentation while another is in progress.
static NSInteger AstryxPresentationTransitions = 0;

static NSPointerArray *AstryxPresentationWaiting(void)
{
  static NSPointerArray *waiting;
  static dispatch_once_t once;
  dispatch_once(&once, ^{
    waiting = [NSPointerArray weakObjectsPointerArray];
  });
  return waiting;
}

static void AstryxPresentationWait(AstryxPresentationHostSurfaceView *host)
{
  NSPointerArray *waiting = AstryxPresentationWaiting();
  for (NSUInteger i = 0; i < waiting.count; i++) {
    if ([waiting pointerAtIndex:i] == (__bridge void *)host) return;
  }
  [waiting addPointer:(__bridge void *)host];
}

/** A transition ended: the waiting hosts try again, in the order they asked. */
static void AstryxPresentationFlush(void)
{
  NSPointerArray *waiting = AstryxPresentationWaiting();
  [waiting compact];
  NSArray *hosts = waiting.allObjects;
  waiting.count = 0;
  for (AstryxPresentationHostSurfaceView *host in hosts) {
    if (AstryxPresentationTransitions > 0) {
      AstryxPresentationWait(host);
    } else {
      [host updatePresentation];
    }
  }
}

#pragma mark - The host view

@implementation AstryxPresentationHostSurfaceView {
  BOOL _retryScheduled;
  UIView *_content;
  AstryxPresentationViewController *_controller;
  /** The engine placed this view in its page. */
  BOOL _placed;
  BOOL _presented;
  BOOL _transitioning;
  BOOL _userDismissed;
  NSString *_detentSignature;
  NSArray<UISheetPresentationControllerDetentIdentifier> *_identifiers;
  int _appliedSelection;
  BOOL _coveredApplied;
  BOOL _retainedApplied;
  BOOL _dismissScheduled;
  /** The style the current presentation was made with (UIKit fixes it at presentation). */
  AstryxPresentationHostSeamPresentationStyle _presentedStyle;
  __weak id<AstryxPresentationHostEvents> _eventSink;
  /** The values the last didUpdateProps applied (a stop is selected again only when `sheetSelectedIndex` changes; the
   *  status bar updates when its request changes). */
  int32_t _appliedSheetSelectedIndex;
  BOOL _appliedStatusBarHidden;
  AstryxPresentationHostSeamStatusBarStyle _appliedStatusBarStyle;
  /** Whether the current presentation animates (`animation` not `none`); its dismissal mirrors it. */
  BOOL _presentedAnimated;
  UISheetPresentationControllerDetentIdentifier _selectionBeforeCover;
  __weak UIView *_focusToRestore;
  __weak UIScrollView *_contentScrollView;
}

- (instancetype)initWithFrame:(CGRect)frame
{
  if ((self = [super initWithFrame:frame])) {
    _appliedSelection = -1;
    // The seam's values start at the spec's defaults (an engine then writes only what differs).
    _kind = AstryxPresentationHostSeamKindFromWire(@"sheet");
    _presentationStyle = AstryxPresentationHostSeamPresentationStyleFromWire(@"sheet");
    _isModal = YES;
    _canDismiss = YES;
    _sheetTallest = AstryxPresentationHostSeamSheetTallestFromWire(@"large");
    _sheetHeights = @[];
    _sheetGrabber = YES;
    _sheetScrollExpands = YES;
    _sheetCornerRadius = -1;
    _appliedSheetSelectedIndex = _sheetSelectedIndex;
    _appliedStatusBarHidden = _statusBarHidden;
    _appliedStatusBarStyle = _statusBarStyle;
  }
  return self;
}

/**
 * The engine deletes the host: a window it still has up leaves with it (no window outlives its owner). Leaving its page
 * already asked for the dismissal, but a host removed mid-transition, or waiting in the presentation queue, would answer
 * only from a completion that finds it deallocated; the window must not wait for that. Its own `wentAway` bookkeeping
 * is moot once it is gone.
 */
- (void)engineDidDelete
{
  AstryxWindowOwnerGone(_controller, NO, nil);
}

- (void)dealloc
{
  AstryxWindowOwnerGone(_controller, NO, nil);
}

/** The host itself is never a touch target: the page under it stays interactive. */
- (UIView *)hitTest:(CGPoint)point withEvent:(UIEvent *)event
{
  return nil;
}

/** Where the engine's content lives: a plain view (the engine gives it touch handling) that the controller adopts
 *  when presented. Made on first use. */
- (UIView *)content
{
  if (!_content) {
    AstryxPresentationContentView *content = [AstryxPresentationContentView new];
    content.host = self;
    _content = content;
    [_engine presentationHost:self didCreateContentView:content];
  }
  return _content;
}

- (UIView *)contentView
{
  return [self content];
}

- (BOOL)isPlaced
{
  return _placed;
}

- (void)setPlaced:(BOOL)placed
{
  _placed = placed;
  [self updatePresentation];
}

#pragma mark AstryxPresentationHostHost

@synthesize eventSink = _eventSink;
@synthesize kind = _kind, presentationStyle = _presentationStyle, animationProp = _animationProp, statusBarHidden = _statusBarHidden,
            statusBarStyle = _statusBarStyle, isPresented = _isPresented, isModal = _isModal, canDismiss = _canDismiss,
            appearance = _appearance, colorScheme = _colorScheme, estimatedWidth = _estimatedWidth, estimatedHeight = _estimatedHeight,
            sheetTallest = _sheetTallest, sheetHeights = _sheetHeights, sheetFitHeight = _sheetFitHeight,
            sheetSelectedIndex = _sheetSelectedIndex, sheetGrabber = _sheetGrabber, sheetScrollExpands = _sheetScrollExpands,
            sheetCornerRadius = _sheetCornerRadius, sheetCovered = _sheetCovered, sheetRetained = _sheetRetained;

/** One update: the status bar request, the stop selection, the controller and sheet, then presenting or dismissing. */
- (void)didUpdateProps
{
  int previousSelection = _appliedSheetSelectedIndex;
  BOOL previousHidden = _appliedStatusBarHidden;
  auto previousStyle = _appliedStatusBarStyle;
  _appliedSheetSelectedIndex = _sheetSelectedIndex;
  _appliedStatusBarHidden = _statusBarHidden;
  _appliedStatusBarStyle = _statusBarStyle;
  if ((_statusBarHidden != previousHidden || _statusBarStyle != previousStyle) && _controller != nil) {
    AstryxPresentationViewController *controller = _controller;
    // The capture follows the request (an over-full-screen route that starts asking while shown); UIKit honours it on
    // the next appearance update.
    controller.modalPresentationCapturesStatusBarAppearance =
        AstryxPresentationCapturesStatusBar(controller.modalPresentationStyle == UIModalPresentationOverFullScreen, [self requestsStatusBar]);
    // Visibility animates; a style-only change (a light/dark switch) lands in the content's frame, unfaded.
    AstryxStatusBarApplyChange(_statusBarHidden != previousHidden, ^{
      [controller setNeedsStatusBarAppearanceUpdate];
      // Through the window's root (and, in a project host, the chrome window over it, which decides the bars while it shows).
      AstryxStatusBarSetNeedsUpdate(controller.view);
    });
  }
  if (!_isPresented) _userDismissed = NO;
  // A stop is selected when the prop changes or the sheet opens, never re-asserted over the user's drag.
  if (_sheetSelectedIndex != previousSelection) _appliedSelection = -1;
  [self configureAnimated:YES];
  if (!_isPresented && _presented) {
    // A dismissal waits for the rest of this mount transaction: a replaced sheet and its replacer can both leave in one
    // update, and the one beneath must decide (it dismisses both at once) after both have their new props.
    if (_dismissScheduled) return;
    _dismissScheduled = YES;
    __weak AstryxPresentationHostSurfaceView *weakSelf = self;
    dispatch_async(dispatch_get_main_queue(), ^{
      AstryxPresentationHostSurfaceView *host = weakSelf;
      if (host == nil) return;
      host->_dismissScheduled = NO;
      [host updatePresentation];
    });
    return;
  }
  [self updatePresentation];
}

- (void)didMoveToWindow
{
  [super didMoveToWindow];
  [self updatePresentation];
}

#pragma mark Sheet configuration

/**
 * UIKit's detent values leave out the bottom safe area; JavaScript passes visible heights from the screen edge. The
 * safe area is the host's own window's (its surface), the engine's fallback window's (React Native: the key window) only
 * when the host has left its window.
 */
static CGFloat AstryxDetentValue(CGFloat visibleHeight, CGFloat maximum, UIWindow *window)
{
  CGFloat bottom = window.safeAreaInsets.bottom;
  return MAX(1, MIN(visibleHeight - bottom, maximum));
}

- (NSString *)currentDetentSignature
{
  NSMutableString *signature = [NSMutableString stringWithFormat:@"%d|%.1f|%d", (int)_sheetTallest, _sheetFitHeight, (int)[self isCovered]];
  for (NSNumber *height in _sheetHeights) [signature appendFormat:@"|%.1f", height.doubleValue];
  return signature;
}

/** The detents, smallest first (UIKit's order), and `_identifiers`, tallest first (the JavaScript stop order). */
- (NSArray<UISheetPresentationControllerDetent *> *)currentDetents
{
  NSMutableArray<UISheetPresentationControllerDetent *> *detents = [NSMutableArray new];
  NSMutableArray<UISheetPresentationControllerDetentIdentifier> *identifiers = [NSMutableArray new];
  NSUInteger count = MAX((NSUInteger)1, (NSUInteger)_sheetHeights.count);
  for (NSUInteger i = 0; i < count; i++) {
    if (i == 0 && _sheetTallest == AstryxPresentationHostSeamSheetTallestLarge) {
      [detents addObject:[UISheetPresentationControllerDetent largeDetent]];
      [identifiers addObject:UISheetPresentationControllerDetentIdentifierLarge];
      continue;
    }
    CGFloat height = i == 0 && _sheetTallest == AstryxPresentationHostSeamSheetTallestFit ? _sheetFitHeight
        : i < _sheetHeights.count                                                           ? _sheetHeights[i].doubleValue
                                                                                             : 0;
    if (@available(iOS 16.0, *)) {
      NSString *identifier = [NSString stringWithFormat:@"org.astryx.sheet.%lu", (unsigned long)i];
      __weak UIWindow *hostWindow = self.window;
      __weak AstryxPresentationHostSurfaceView *weakHost = self;
      __weak id<AstryxPresentationHostEngine> engine = _engine;
      [detents addObject:[UISheetPresentationControllerDetent
                             customDetentWithIdentifier:identifier
                                               resolver:^CGFloat(id<UISheetPresentationControllerDetentResolutionContext> context) {
                                                 UIWindow *window = hostWindow;
                                                 AstryxPresentationHostSurfaceView *host = weakHost;
                                                 if (window == nil && host != nil) window = [engine presentationHostFallbackWindow:host];
                                                 return AstryxDetentValue(height, context.maximumDetentValue, window);
                                               }]];
      [identifiers addObject:identifier];
    } else if (i == 0) {
      // iOS 15 has only the system detents: the tallest stop is large, every lower stop is medium.
      [detents addObject:[UISheetPresentationControllerDetent largeDetent]];
      [identifiers addObject:UISheetPresentationControllerDetentIdentifierLarge];
    } else if (![identifiers containsObject:UISheetPresentationControllerDetentIdentifierMedium]) {
      [detents addObject:[UISheetPresentationControllerDetent mediumDetent]];
      [identifiers addObject:UISheetPresentationControllerDetentIdentifierMedium];
    }
  }
  _identifiers = identifiers;
  // Covered: the large detent joins the stops for the time (see Stacking above); `_identifiers` keeps the library's.
  if ([self isCovered] && ![identifiers containsObject:UISheetPresentationControllerDetentIdentifierLarge]) {
    [detents insertObject:[UISheetPresentationControllerDetent largeDetent] atIndex:0];
  }
  return [[detents reverseObjectEnumerator] allObjects];
}

/** A modal sheet another modal sheet covers (a non-modal sheet never stacks). */
- (BOOL)isCovered
{
  return _sheetCovered && _isModal;
}

/** Applies the props to the controller and its sheet; nothing before a controller exists (it is made to present). */
- (void)configureAnimated:(BOOL)animated
{
  AstryxPresentationViewController *controller = _controller;
  if (controller == nil) return;
  id<AstryxPresentationHostHost> props = self;
  // `appearance` (names and a mode; README "Appearance across the bridge") wins when it carries a mode; the legacy
  // `colorScheme` serves an older JavaScript.
  NSString *mode = _appearance.colorScheme;
  UIUserInterfaceStyle style = mode.length > 0 ? ([mode isEqualToString:@"dark"] ? UIUserInterfaceStyleDark : UIUserInterfaceStyleLight)
      : _colorScheme == AstryxPresentationHostSeamColorSchemeLight ? UIUserInterfaceStyleLight
      : _colorScheme == AstryxPresentationHostSeamColorSchemeDark  ? UIUserInterfaceStyleDark
                                                                    : UIUserInterfaceStyleUnspecified;
  controller.overrideUserInterfaceStyle = style;
  // The sheet's own surface (the opaque background at the large detent, the glass at smaller ones) belongs to the
  // presentation controller, not to the presented view, so the controller's override alone left a large sheet white in
  // dark mode, under dark content (iOS 27 simulator). The presentation controller takes the same style.
  UIPresentationController *presentation = controller.presentationController;
  if (@available(iOS 17.0, *)) {
    if (style == UIUserInterfaceStyleUnspecified) {
      [presentation.traitOverrides removeTrait:UITraitUserInterfaceStyle.class];
    } else {
      presentation.traitOverrides.userInterfaceStyle = style;
    }
  } else {
    presentation.overrideTraitCollection = style == UIUserInterfaceStyleUnspecified ? nil : [UITraitCollection traitCollectionWithUserInterfaceStyle:style];
  }
  // `canDismiss: false` holds for a hosted project's sheet as for a standalone app's: the project presents in its own
  // window, under the host's chrome window, so the project host's exit control stays reachable over any sheet it holds.
  controller.modalInPresentation = !props.canDismiss;
  // Swipe dismissal and resisted swipes reach the host for every style (a page or form sheet's swipe down).
  controller.presentationController.delegate = self;
  AstryxPresentationHostSeamPresentationStyle presentedStyle = _presentedStyle;
  // The full-screen styles have no system chrome beside the content: VoiceOver keeps to it while it is modal. A sheet
  // leaves it unset, so its grabber (a sibling of the presented view) stays reachable; UIKit confines VoiceOver there.
  BOOL fullScreenStyle = presentedStyle == AstryxPresentationHostSeamPresentationStyleFullScreen || presentedStyle == AstryxPresentationHostSeamPresentationStyleOverFullScreen;
  // A project's full-screen kinds are page sheets (see present): UIKit confines VoiceOver to a sheet itself.
  // Modal to VoiceOver within the presenting window only: a project's never hides the chrome window (another window).
  controller.view.accessibilityViewIsModal = fullScreenStyle && props.isModal;
  if (presentedStyle == AstryxPresentationHostSeamPresentationStyleOverFullScreen) {
    // The presenter stays drawn behind: the container is clear and the content paints what it wants.
    controller.view.backgroundColor = UIColor.clearColor;
  } else if (presentedStyle == AstryxPresentationHostSeamPresentationStyleFullScreen) {
    controller.view.backgroundColor = UIColor.systemBackgroundColor;
  } else if (@available(iOS 26.0, *)) {
    // The container's appearance is the system's (by design): iOS 26 draws the sheet's own material (glass on
    // partial heights, opaque at full height) behind a clear view; before it, a clear view would show the dimmed page
    // through the sheet, so the system background fills it.
    controller.view.backgroundColor = nil;
  } else {
    controller.view.backgroundColor = UIColor.systemBackgroundColor;
  }
  // Page and form sheets keep UIKit's own configuration: the detents, stacking and replace below are the detent sheet's.
  if (presentedStyle != AstryxPresentationHostSeamPresentationStyleSheet) return;
  UISheetPresentationController *sheet = controller.sheetPresentationController;
  if (sheet == nil) return;
  sheet.delegate = self;
  NSString *signature = [self currentDetentSignature];
  BOOL detentsChanged = ![signature isEqualToString:_detentSignature];
  NSArray<UISheetPresentationControllerDetent *> *detents = detentsChanged ? [self currentDetents] : nil;
  int selection = MAX(0, MIN(_sheetSelectedIndex, (int)_identifiers.count - 1));
  BOOL selectionChanged = _appliedSelection < 0;
  BOOL covered = [self isCovered];
  BOOL coverChanged = covered != _coveredApplied;
  UISheetPresentationControllerDetentIdentifier coverSelection = nil;
  if (covered && coverChanged) {
    _selectionBeforeCover = sheet.selectedDetentIdentifier;
    coverSelection = UISheetPresentationControllerDetentIdentifierLarge;
  } else if (!covered && coverChanged) {
    UISheetPresentationControllerDetentIdentifier before = _selectionBeforeCover;
    coverSelection = before != nil && [_identifiers containsObject:before] ? before : (selection < (int)_identifiers.count ? _identifiers[selection] : nil);
    _selectionBeforeCover = nil;
  }
  _coveredApplied = covered;
  // Retained (replaced, its replacer up): the sheet fades out and leaves the accessibility tree; it comes back when the
  // prop goes false (Back). The fade is the system's standard 0.3 s ease (UIKit's own sheet fades use it).
  BOOL retained = _sheetRetained && _isModal;
  // A retained sheet that leaves (its flow closes: the stack releases it in the update that dismisses it) stays faded.
  // Restoring it would show the replaced step again for the length of the dismissal, under the replacer going down.
  BOOL leaving = !_isPresented && _presented;
  if (retained != _retainedApplied && !(leaving && !retained)) {
    _retainedApplied = retained;
    UIView *surface = sheet.presentedView ?: controller.view;
    controller.view.accessibilityElementsHidden = retained;
    // Faded, the surface is also hidden: UIKit sets a covered sheet's surface back to full opacity when it steps it
    // forward as the sheet above leaves (a swipe, the flow closing), which showed the replaced step again under the
    // departing one. UIKit leaves `hidden` alone.
    if (!retained) surface.hidden = NO;
    __weak AstryxPresentationHostSurfaceView *weakSelf = self;
    void (^settle)(BOOL) = ^(BOOL finished) {
      AstryxPresentationHostSurfaceView *host = weakSelf;
      if (host != nil && retained && host->_retainedApplied) surface.hidden = YES;
    };
    if (animated && _presented) {
      [UIView animateWithDuration:0.3
                            delay:0
                          options:UIViewAnimationOptionCurveEaseInOut | UIViewAnimationOptionBeginFromCurrentState
                       animations:^{
                         surface.alpha = retained ? 0 : 1;
                       }
                       completion:settle];
    } else {
      surface.alpha = retained ? 0 : 1;
      settle(YES);
    }
  }
  // The block reads the props of this update (it may run inside a later animation).
  BOOL grabber = _sheetGrabber;
  BOOL scrollExpands = _sheetScrollExpands;
  double cornerRadius = _sheetCornerRadius;
  BOOL modal = _isModal;
  void (^changes)(void) = ^{
    if (detents != nil) sheet.detents = detents;
    sheet.prefersGrabberVisible = grabber;
    sheet.prefersScrollingExpandsWhenScrolledToEdge = scrollExpands;
    sheet.preferredCornerRadius = cornerRadius >= 0 ? cornerRadius : UISheetPresentationControllerAutomaticDimension;
    sheet.largestUndimmedDetentIdentifier = modal ? nil : self->_identifiers.firstObject;
    sheet.prefersEdgeAttachedInCompactHeight = YES;
    if (coverSelection != nil) {
      sheet.selectedDetentIdentifier = coverSelection;
    } else if (selectionChanged && !covered && selection < (int)self->_identifiers.count) {
      sheet.selectedDetentIdentifier = self->_identifiers[selection];
    }
  };
  if (animated && _presented && !_transitioning) {
    [sheet animateChanges:changes];
  } else {
    changes();
  }
  _detentSignature = signature;
  if (selectionChanged) _appliedSelection = selection;
}

#pragma mark Presentation

/**
 * The view whose runtime asks for the presentation: the engine's view (React Native's component view, the one its
 * runtime's registry knows), else this view.
 */
- (UIView *)runtimeView
{
  return _ownerView ?: self;
}

/**
 * The controller to present from: the topmost one already presented above the page holding this view, in this view's
 * own window (its surface: the project host's second runtime presents over itself), never the key window's.
 */
- (UIViewController *)topPresenter
{
  UIView *asker = [self runtimeView];
  BOOL refuse = NO;
  AstryxPresentationOwnerForView(asker, &refuse);
  if (refuse) return nil;  // a project's sheet outside its boundary presents nothing
  BOOL blocked = NO;
  UIViewController *presenter = AstryxPresenterForViewWithinBoundary(asker, &blocked);
  // Inside a view-controller boundary (a hosted project) with something of the app's on top (its consent alert,
  // its menu): the sheet waits and tries again shortly, so it never presents over the app's prompt.
  if (blocked) [self retryPresentationSoon];
  return presenter;
}

- (void)retryPresentationSoon
{
  if (_retryScheduled) return;
  _retryScheduled = YES;
  __weak AstryxPresentationHostSurfaceView *weakSelf = self;
  dispatch_after(dispatch_time(DISPATCH_TIME_NOW, (int64_t)(0.25 * NSEC_PER_SEC)), dispatch_get_main_queue(), ^{
    AstryxPresentationHostSurfaceView *host = weakSelf;
    if (host == nil) return;
    host->_retryScheduled = NO;
    [host updatePresentation];
  });
}

- (void)updatePresentation
{
  if (_transitioning) return;
  BOOL shouldPresent = _isPresented && !_userDismissed && self.window != nil && _placed;
  BOOL shouldDismiss = !_isPresented || !_placed;
  if (!_presented && shouldPresent) {
    [self present];
  } else if (_presented && shouldDismiss) {
    [self dismiss];
  }
}

- (void)present
{
  if (_kind != AstryxPresentationHostSeamKindSheet) {
    os_log_debug(AstryxPresentationLog(), "kind not built yet; nothing presented");
    return;
  }
  UIViewController *presenter = [self topPresenter];
  if (presenter == nil) return;
  if (AstryxPresentationTransitions > 0) {
    AstryxPresentationWait(self);
    return;
  }
  id<UIViewControllerTransitionCoordinator> coordinator = presenter.transitionCoordinator;
  if (coordinator != nil) {
    __weak AstryxPresentationHostSurfaceView *weakSelf = self;
    [coordinator animateAlongsideTransition:nil
                                 completion:^(id<UIViewControllerTransitionCoordinatorContext> context) {
                                   [weakSelf updatePresentation];
                                 }];
    return;
  }
  AstryxPresentationViewController *controller = [AstryxPresentationViewController new];
  controller.host = self;
  controller.content = [self content];
  _presentedStyle = _presentationStyle;
  controller.modalPresentationStyle = AstryxModalStyle(_presentedStyle);
  // A hosted project's full-screen kinds are full screen, as standalone: they present in the project's own window, under
  // the host's chrome window (the exit control stays above them).
  UIViewController *owner = AstryxPresentationOwnerForView([self runtimeView], NULL);
  // The status bar (revision 3): a full-screen presentation is asked by UIKit itself; an over-full-screen one takes it
  // from the screens under it only when the route asks (a project's included: its presentations are in its own window).
  controller.modalPresentationCapturesStatusBarAppearance =
      AstryxPresentationCapturesStatusBar(controller.modalPresentationStyle == UIModalPresentationOverFullScreen, [self requestsStatusBar]);
  AstryxPresentationHostSeamAnimation animation = _animationProp;
  _presentedAnimated = animation != AstryxPresentationHostSeamAnimationNone;
  if (animation == AstryxPresentationHostSeamAnimationFade) controller.modalTransitionStyle = UIModalTransitionStyleCrossDissolve;
  _controller = controller;
  _detentSignature = nil;
  _appliedSelection = -1;
  _coveredApplied = NO;
  _retainedApplied = NO;
  _selectionBeforeCover = nil;
  [self configureAnimated:NO];
  id focused = UIAccessibilityFocusedElement(nil);
  _focusToRestore = [focused isKindOfClass:[UIView class]] ? (UIView *)focused : nil;
  _transitioning = YES;
  AstryxPresentationTransitions += 1;
  os_log_debug(AstryxPresentationLog(), "present from %{public}@", NSStringFromClass([presenter class]));
  __weak AstryxPresentationHostSurfaceView *weakSelf = self;
  // Its owner is this view's runtime (a project's boundary, or the app's), never the controller it presents from.
  AstryxPresentForOwner(presenter, controller, owner, _presentedAnimated, ^{
                          if (owner != nil) AstryxLogPresentationPlacement(controller, @"presentation host");
                          AstryxPresentationTransitions -= 1;
                          AstryxPresentationHostSurfaceView *host = weakSelf;
                          if (host != nil) {
                            host->_transitioning = NO;
                            host->_presented = YES;
                            [host->_controller takeAccessibilityModality:host.isModal];
                            [host.eventSink onPresent];
                            // The window's root (and, in a project host, the chrome over it) asks again: this presentation may
                            // answer the status bar now (revision 3).
                            AstryxStatusBarSetNeedsUpdate(host->_controller.view);
                            [host updatePresentation];
                          }
                          AstryxPresentationFlush();
                        });
}

- (void)dismiss
{
  AstryxPresentationViewController *controller = _controller;
  // Closed while a window below is closing and this sheet is being presented again: it is not presented again, and it
  // goes away (onDismissed, once) when that hand-down is over, through the disappearance deferred above.
  if (controller != nil && AstryxModalIsHandingDown(controller)) {
    AstryxModalCancelHandDown(controller);
    return;
  }
  UIViewController *presenter = controller.presentingViewController;
  if (controller == nil || presenter == nil) {
    [self wentAway];
    return;
  }
  // Presented from a sheet that is leaving too (a replaced sheet kept beneath this one, the flow closing): that sheet
  // dismisses from its own presenter, which takes this one down with it in one motion (UIKit animates only the top
  // sheet). This one goes away when its view disappears (presentedDidDisappear).
  if ([presenter isKindOfClass:AstryxPresentationViewController.class]) {
    AstryxPresentationHostSurfaceView *below = ((AstryxPresentationViewController *)presenter).host;
    if (below != nil && below != self && !below.isPresented) return;
  }
  if (AstryxPresentationTransitions > 0) {
    AstryxPresentationWait(self);
    return;
  }
  _transitioning = YES;
  AstryxPresentationTransitions += 1;
  os_log_debug(AstryxPresentationLog(), "dismiss");
  __weak AstryxPresentationHostSurfaceView *weakSelf = self;
  // Ask the presenter: dismissing on this controller while it presents another surface would dismiss only that one
  // (UIKit dismisses the receiver's presented child), leaving this sheet up (seen on the simulator: "Close all").
  [presenter dismissViewControllerAnimated:_presentedAnimated
                                completion:^{
                                   AstryxPresentationTransitions -= 1;
                                   AstryxPresentationHostSurfaceView *host = weakSelf;
                                   if (host != nil) {
                                     host->_transitioning = NO;
                                     [host wentAway];
                                     [host updatePresentation];
                                   }
                                   AstryxPresentationFlush();
                                 }];
}

/** Off the screen, by any route: report it once, give focus back and release the controller. */
- (void)wentAway
{
  if (!_presented) return;
  _presented = NO;
  // It answered the status bar: the screens under it decide again (asked through the presenter's window).
  AstryxStatusBarSetNeedsUpdate(self.window != nil ? self : _controller.view);
  [_controller restoreAccessibilityModality];
  // Release the content from the controller now: a view belongs to one controller at a time, and the next
  // presentation's controller adopts it while UIKit may still hold this one.
  _controller.host = nil;
  _controller.content = nil;
  if (_controller.isViewLoaded) _controller.view = nil;
  _controller = nil;
  _contentScrollView = nil;
  [_eventSink onDismissed];
  UIView *focus = _focusToRestore;
  _focusToRestore = nil;
  if (focus != nil && focus.window != nil) UIAccessibilityPostNotification(UIAccessibilityScreenChangedNotification, focus);
}

#pragma mark Status bar (revision 3)

/** The route asked for the status bar (hidden, or a style other than automatic). */
- (BOOL)requestsStatusBar
{
  return _statusBarHidden || _statusBarStyle != AstryxPresentationHostSeamStatusBarStyleAuto;
}

/** The route asked for a style other than automatic. */
- (BOOL)requestsStatusBarStyle
{
  return _statusBarStyle != AstryxPresentationHostSeamStatusBarStyleAuto;
}

- (BOOL)requestedStatusBarHidden
{
  return _statusBarHidden;
}

- (UIStatusBarStyle)requestedStatusBarStyle
{
  switch (_statusBarStyle) {
    case AstryxPresentationHostSeamStatusBarStyleLight:
      return UIStatusBarStyleLightContent;
    case AstryxPresentationHostSeamStatusBarStyleDark:
      return UIStatusBarStyleDarkContent;
    default:
      return UIStatusBarStyleDefault;
  }
}

#pragma mark VoiceOver escape

/**
 * The escape no element inside handled: dismiss when the person may (`canDismiss`), reported as onUserDismiss `escape`
 * once it is gone; otherwise onDismissAttempt, as for a resisted swipe, so the caller's veto decides.
 */
- (BOOL)presentedEscape
{
  if (!_presented || _transitioning || _userDismissed || _controller == nil) return NO;
  id<AstryxPresentationHostHost> props = self;
  if (!props.isPresented) return NO;
  // As standalone for a hosted project too: its presentation is in its own window, and the exit control (the chrome
  // window) stays reachable to VoiceOver, so the caller's veto decides.
  if (!props.canDismiss) {
    [_eventSink onDismissAttempt:@"escape"];
    return YES;
  }
  UIViewController *presenter = _controller.presentingViewController;
  if (presenter == nil || AstryxPresentationTransitions > 0) return NO;
  _userDismissed = YES;
  _transitioning = YES;
  AstryxPresentationTransitions += 1;
  os_log_debug(AstryxPresentationLog(), "dismiss (escape)");
  __weak AstryxPresentationHostSurfaceView *weakSelf = self;
  [presenter dismissViewControllerAnimated:_presentedAnimated
                                completion:^{
                                  AstryxPresentationTransitions -= 1;
                                  AstryxPresentationHostSurfaceView *host = weakSelf;
                                  if (host != nil) {
                                    host->_transitioning = NO;
                                    [host.eventSink onUserDismiss:@"escape"];
                                    [host wentAway];
                                    [host updatePresentation];
                                  }
                                  AstryxPresentationFlush();
                                }];
  return YES;
}

#pragma mark Controller callbacks

/** The engine's content lays out at the presented view's size, before the next frame. */
- (void)presentedBoundsDidChange:(CGRect)bounds
{
  [_engine presentationHost:self presentedSize:bounds.size];
}

/** The content's first scroll view drives scroll-to-expand (UIKit reads the controller's content scroll view). */
- (void)presentedDidLayout
{
  UIScrollView *current = _contentScrollView;
  if (_controller == nil || (current != nil && [current isDescendantOfView:_controller.view])) return;
  NSMutableArray<UIView *> *queue = [NSMutableArray arrayWithObject:_controller.view];
  while (queue.count > 0) {
    UIView *view = queue.firstObject;
    [queue removeObjectAtIndex:0];
    if ([view isKindOfClass:[UIScrollView class]] && view != _controller.view) {
      _contentScrollView = (UIScrollView *)view;
      [_controller setContentScrollView:(UIScrollView *)view forEdge:NSDirectionalRectEdgeAll];
      return;
    }
    [queue addObjectsFromArray:view.subviews];
  }
}

/** A surface below this one was dismissed, which took this one with it. */
- (void)presentedDidDisappear
{
  if (_transitioning || _controller.presentingViewController != nil) return;
  // A window below was closed and this sheet is being presented again over the new top (the modal host's hand-down):
  // decide once that is over.
  if (AstryxModalIsHandingDown(_controller)) {
    __weak AstryxPresentationHostSurfaceView *weakSelf = self;
    __weak UIViewController *weakController = _controller;
    AstryxModalWhenHandDownEnds(_controller, ^{
      AstryxPresentationHostSurfaceView *host = weakSelf;
      UIViewController *controller = weakController;
      if (host != nil && controller != nil && host->_controller == controller && controller.presentingViewController == nil) [host presentedDidDisappear];
    });
    return;
  }
  [self wentAway];
  dispatch_async(dispatch_get_main_queue(), ^{
    [self updatePresentation];
  });
}

#pragma mark UISheetPresentationControllerDelegate

- (void)presentationControllerDidAttemptToDismiss:(UIPresentationController *)presentationController
{
  [_eventSink onDismissAttempt:@"swipe"];
}

- (void)presentationControllerDidDismiss:(UIPresentationController *)presentationController
{
  _userDismissed = YES;
  [_eventSink onUserDismiss:@"swipe"];
  [self wentAway];
  AstryxPresentationFlush();
}

- (void)sheetPresentationControllerDidChangeSelectedDetentIdentifier:(UISheetPresentationController *)sheet
{
  NSUInteger index = sheet.selectedDetentIdentifier != nil ? [_identifiers indexOfObject:sheet.selectedDetentIdentifier] : NSNotFound;
  if (index == NSNotFound) return;
  _appliedSelection = (int)index;
  [_eventSink onDetentChange:(int32_t)index];
}

@end
