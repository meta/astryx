// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxModalHostSurfaceView: the modal host's presentation, free of any engine. A modal window presents from the TOP of
// the presentation stack that starts at its page's view controller instead of from the page itself.
//
// Why: an engine that presents a Modal from its page's controller fails when that controller already presents another
// Modal (a drawn sheet open, a second one opened from elsewhere in the tree — another tab's stack, a modal route): UIKit
// refuses the second presentation, so the library had to draw every drawn sheet of a tree in ONE shared window, whose
// content then renders at the first sheet's place and reads its providers. Presenting from the top (AstryxTopPresenter:
// the page's controller, then each controller it presents, skipping one being dismissed) makes sibling windows legal: each
// sheet keeps its own window at its own place in the tree. The walk starts at the page's own controller, so it never
// leaves a project host's container (a project's windows present inside it).
//
// Dismissal order: UIKit dismisses a controller together with everything it presents. Closing a window that has other
// windows above it goes through AstryxModalCloseWindow (AstryxModalHandDown.mm): its own controllers (an alert it showed)
// go with it, the other modal-host windows above (and what they present) are presented again in order without visible
// movement. Each surviving host ends in exactly one state: presented again (registry entry, controller, presentation
// delegate re-set) or ended (registry entry removed, `onDismiss` sent to its engine). A host whose controller is no
// longer presented when its engine closes it completes at once. A closed window that UIKit cannot dismiss yet lets every
// touch through to the page below (AstryxModalCloseWindow).
//
// The own-controller path (an engine without a modal controller of its own): `visible` presents a plain controller whose
// view holds `contentView`, styled from `presentationStyle` (`transparent`: over full screen), `animationType` (none,
// slide: cover vertical, fade: cross dissolve), `supportedOrientations` and `allowSwipeDismissal`; the window is
// VoiceOver-modal. It sends onShow once presented, onDismiss once gone (closed by `visible`, swiped down, or ended by a
// hand-down), onRequestClose when a swipe down is refused, and onOrientationChange as the window turns.
// `statusBarTranslucent`, `navigationBarTranslucent` and `hardwareAccelerated` are Android's; `identifier` is the
// engine's.
//
// Main queue only. Simulator evidence only; not a device, accessibility or support claim.
#import "AstryxModalHostSurfaceView.h"
#import "AstryxModalHandDown.h"

#import <AstryxPlatform/AstryxSurfacePresenter.h>
#import <AstryxPlatform/AstryxViewControllerBoundary.h>

/** The controller each presented modal host presents (to recognise ours above a closing one). */
static NSMapTable<UIViewController *, AstryxModalHostSurfaceView *> *AstryxPresentedModalHosts(void)
{
  static NSMapTable *presentedHosts;
  static dispatch_once_t once;
  dispatch_once(&once, ^{
    presentedHosts = [NSMapTable weakToWeakObjectsMapTable];
  });
  return presentedHosts;
}

/** Whether a transition runs where a window presented from `top` would go: `top` itself, or a window it is dismissing. */
static BOOL AstryxPresenterBusy(UIViewController *top)
{
  if (top.isBeingPresented || top.isBeingDismissed) return YES;
  UIViewController *presented = top.presentedViewController;
  return presented != nil && (presented.isBeingDismissed || presented.isBeingPresented);
}

/** Calls `go` once nothing moves at the top presenter of `base`: on its transition coordinator, else a frame later. */
static void AstryxWhenPresenterSettles(UIViewController *base, void (^go)(void))
{
  UIViewController *top = AstryxTopPresenter(base);
  if (top == nil || !AstryxPresenterBusy(top)) {
    go();
    return;
  }
  UIViewController *moving = top.presentedViewController.isBeingDismissed || top.presentedViewController.isBeingPresented ? top.presentedViewController : top;
  __block BOOL looked = NO;
  void (^lookAgain)(void) = ^{
    if (looked) return;
    looked = YES;
    dispatch_async(dispatch_get_main_queue(), ^{
      AstryxWhenPresenterSettles(base, go);
    });
  };
  id<UIViewControllerTransitionCoordinator> coordinator = moving.transitionCoordinator;
  if (coordinator != nil) {
    [coordinator animateAlongsideTransition:nil completion:^(__unused id<UIViewControllerTransitionCoordinatorContext> context) {
      lookAgain();
    }];
  }
  const int64_t later = (coordinator != nil ? 250 : 16) * (int64_t)NSEC_PER_MSEC;
  dispatch_after(dispatch_time(DISPATCH_TIME_NOW, later), dispatch_get_main_queue(), lookAgain);
}

#pragma mark - The own-controller path's controller

@interface AstryxModalHostSurfaceController : UIViewController
@property (nonatomic) UIInterfaceOrientationMask orientations;
@property (nonatomic, copy, nullable) void (^onOrientation)(BOOL landscape);
@end

@implementation AstryxModalHostSurfaceController

- (UIInterfaceOrientationMask)supportedInterfaceOrientations
{
  return _orientations != 0 ? _orientations : UIInterfaceOrientationMaskPortrait;
}

- (void)viewWillTransitionToSize:(CGSize)size withTransitionCoordinator:(id<UIViewControllerTransitionCoordinator>)coordinator
{
  [super viewWillTransitionToSize:size withTransitionCoordinator:coordinator];
  if (_onOrientation) _onOrientation(size.width > size.height);
}

@end

#pragma mark - The surface

@implementation AstryxModalHostSurfaceView {
  /** The controller this host presented (its engine's, or its own), while presented. */
  __weak UIViewController *_presented;
  /** A presentation waiting for a transition where it would go to finish (nil when none, or once a close cancelled it). */
  __weak UIViewController *_pendingPresent;
  /** The own-controller path: its controller (made on first show) and whether it is shown. */
  AstryxModalHostSurfaceController *_ownController;
  BOOL _ownShown;
  UIView *_contentView;
}

@synthesize animationType = _animationType;
@synthesize presentationStyle = _presentationStyle;
@synthesize transparent = _transparent;
@synthesize statusBarTranslucent = _statusBarTranslucent;
@synthesize navigationBarTranslucent = _navigationBarTranslucent;
@synthesize hardwareAccelerated = _hardwareAccelerated;
@synthesize visible = _visible;
@synthesize allowSwipeDismissal = _allowSwipeDismissal;
@synthesize supportedOrientations = _supportedOrientations;
@synthesize identifier = _identifier;
@synthesize eventSink = _eventSink;

- (instancetype)initWithFrame:(CGRect)frame
{
  if (self = [super initWithFrame:frame]) {
    _supportedOrientations = @[];
    _contentView = [[UIView alloc] initWithFrame:UIScreen.mainScreen.bounds];
    _contentView.autoresizingMask = UIViewAutoresizingFlexibleWidth | UIViewAutoresizingFlexibleHeight;
  }
  return self;
}

- (UIView *)contentView
{
  return _contentView;
}

#pragma mark Presenting from the top

- (BOOL)presentController:(UIViewController *)controller fromBase:(UIViewController *)base animated:(BOOL)animated completion:(void (^)(void))completion
{
  UIViewController *top = AstryxTopPresenter(base);
  if (top == nil) return NO;
  _presented = controller;
  [AstryxPresentedModalHosts() setObject:self forKey:controller];
  // Shown again after a close that let its touches through (an engine may reuse the controller): it takes them again.
  AstryxModalTakeTouchesAgain(controller);
  if (AstryxPresenterBusy(top)) {
    // A transition still runs where this window would go (a system picker still leaving when the sheet opens): UIKit
    // refuses or defers a presentation then, and the window came up late or empty, out of step with the engine. It
    // presents once that transition has finished; a close meanwhile cancels it.
    _pendingPresent = controller;
    __weak AstryxModalHostSurfaceView *weakSelf = self;
    __weak UIViewController *weakBase = base;
    AstryxWhenPresenterSettles(base, ^{
      [weakSelf presentPending:controller fromBase:weakBase animated:animated completion:completion];
    });
    return YES;
  }
  [top presentViewController:controller animated:animated completion:completion];
  return YES;
}

/** The deferred presentation, unless a close cancelled it or the host has left its window meanwhile. */
- (void)presentPending:(UIViewController *)controller fromBase:(UIViewController *)base animated:(BOOL)animated completion:(void (^)(void))completion
{
  if (_pendingPresent != controller) return;
  _pendingPresent = nil;
  UIViewController *top = AstryxTopPresenter(base);
  if (top == nil || (self.hostView ?: self).window == nil || controller.presentingViewController != nil) {
    [AstryxPresentedModalHosts() removeObjectForKey:controller];
    if (_presented == controller) _presented = nil;
    return;
  }
  [top presentViewController:controller animated:animated completion:completion];
}

- (void)dismissController:(UIViewController *)controller animated:(BOOL)animated completion:(void (^)(void))completion dismiss:(void (^)(void (^)(void)))dismiss
{
  NSMapTable<UIViewController *, AstryxModalHostSurfaceView *> *hosts = AstryxPresentedModalHosts();
  [hosts removeObjectForKey:controller];
  if (_presented == controller) _presented = nil;
  // Closed while its presentation still waited for a transition: it is never presented.
  if (_pendingPresent == controller) {
    _pendingPresent = nil;
    if (completion) completion();
    return;
  }
  // Closed while a window below hands it down, still attached (a replaced sheet's window closed a moment before its
  // replacer's, which the hand-down was about to present again): it is not presented again. Once the hand-down is over
  // it is gone — or, if UIKit still holds it, dismissed then. Otherwise the hand-down would present it again after this
  // close: an invisible window its engine no longer knows about, taking every tap.
  if (controller.presentingViewController != nil && AstryxModalIsHandingDown(controller)) {
    AstryxModalCancelHandDown(controller);
    __weak AstryxModalHostSurfaceView *weakSelf = self;
    AstryxModalWhenHandDownEnds(controller, ^{
      AstryxModalHostSurfaceView *host = weakSelf;
      // A host gone meanwhile leaves a still-attached window to the owner-gone guard, which ran at its engine's teardown
      // (AstryxModalOwnerGone.mm).
      if (controller.presentingViewController == nil || host == nil) {
        if (completion) completion();
        return;
      }
      // Re-entering is safe: the registry removal above is idempotent, and the window no longer hands down.
      [host dismissController:controller animated:NO completion:completion dismiss:dismiss];
    });
    return;
  }
  // Already gone (ended by a hand-down, or never shown): UIKit would do nothing and the engine's completion (onDismiss,
  // VoiceOver focus) would never run.
  if (controller.presentingViewController == nil) {
    // Closed while being handed down: not presented again (the engine's completion below reports it).
    AstryxModalCancelHandDown(controller);
    if (completion) completion();
    return;
  }
  AstryxModalHandDownHooks *hooks = [AstryxModalHandDownHooks new];
  hooks.isHost = ^BOOL(UIViewController *presented) {
    return [hosts objectForKey:presented] != nil;
  };
  hooks.willPresentAgain = ^(UIViewController *presented) {
    AstryxModalHostSurfaceView *host = [hosts objectForKey:presented];
    if (host == nil) return;
    host->_presented = presented;
    // UIKit makes a new presentation controller for each presentation: the engine set its delegate only before the
    // first one, so set it again — else a re-presented page or form sheet swiped down reports neither
    // presentationControllerDidAttemptToDismiss: (onRequestClose) nor presentationControllerDidDismiss:.
    presented.presentationController.delegate = host.presentationDelegate ?: host;
  };
  hooks.ended = ^(UIViewController *presented) {
    AstryxModalHostSurfaceView *host = [hosts objectForKey:presented];
    [hosts removeObjectForKey:presented];
    [host presentationEnded];
  };
  AstryxModalCloseWindow(controller, animated, hooks, dismiss, completion);
}

/** A hand-down could not present this host's window again: its engine learns it is gone. */
- (void)presentationEnded
{
  _presented = nil;
  _ownShown = NO;
  [self.eventSink onDismiss];
}

#pragma mark The own-controller path

- (UIInterfaceOrientationMask)orientationMask
{
  UIInterfaceOrientationMask mask = 0;
  for (NSNumber *item in _supportedOrientations) {
    switch ((AstryxModalHostSeamSupportedOrientationsItem)item.integerValue) {
      case AstryxModalHostSeamSupportedOrientationsItemPortrait:
        mask |= UIInterfaceOrientationMaskPortrait;
        break;
      case AstryxModalHostSeamSupportedOrientationsItemPortraitUpsideDown:
        mask |= UIInterfaceOrientationMaskPortraitUpsideDown;
        break;
      case AstryxModalHostSeamSupportedOrientationsItemLandscape:
        mask |= UIInterfaceOrientationMaskLandscape;
        break;
      case AstryxModalHostSeamSupportedOrientationsItemLandscapeLeft:
        mask |= UIInterfaceOrientationMaskLandscapeLeft;
        break;
      case AstryxModalHostSeamSupportedOrientationsItemLandscapeRight:
        mask |= UIInterfaceOrientationMaskLandscapeRight;
        break;
    }
  }
  return mask != 0 ? mask : UIInterfaceOrientationMaskPortrait;
}

- (AstryxModalHostSurfaceController *)ownController
{
  if (_ownController == nil) {
    _ownController = [AstryxModalHostSurfaceController new];
    _contentView.frame = _ownController.view.bounds;
    [_ownController.view addSubview:_contentView];
    __weak AstryxModalHostSurfaceView *weakSelf = self;
    _ownController.onOrientation = ^(BOOL landscape) {
      [weakSelf.eventSink onOrientationChange:landscape ? AstryxModalHostSeamOrientationChangeEventOrientationLandscape : AstryxModalHostSeamOrientationChangeEventOrientationPortrait];
    };
  }
  AstryxModalHostSurfaceController *controller = _ownController;
  controller.view.backgroundColor = _transparent ? UIColor.clearColor : UIColor.systemBackgroundColor;
  controller.view.accessibilityViewIsModal = YES;
  controller.orientations = [self orientationMask];
  if (_transparent || _presentationStyle == AstryxModalHostSeamPresentationStyleOverFullScreen) controller.modalPresentationStyle = UIModalPresentationOverFullScreen;
  else if (_presentationStyle == AstryxModalHostSeamPresentationStylePageSheet) controller.modalPresentationStyle = UIModalPresentationPageSheet;
  else if (_presentationStyle == AstryxModalHostSeamPresentationStyleFormSheet) controller.modalPresentationStyle = UIModalPresentationFormSheet;
  else controller.modalPresentationStyle = UIModalPresentationFullScreen;
  controller.modalTransitionStyle = _animationType == AstryxModalHostSeamAnimationTypeFade ? UIModalTransitionStyleCrossDissolve : UIModalTransitionStyleCoverVertical;
  controller.modalInPresentation = !_allowSwipeDismissal;
  return controller;
}

- (void)didUpdateProps
{
  if (_visible && !_ownShown) {
    UIViewController *base = AstryxEnclosingViewController(self);
    if (base == nil) return; // not in a window yet: the next update (or the move to a window) shows it
    AstryxModalHostSurfaceController *controller = [self ownController];
    _ownShown = YES;
    BOOL animated = _animationType != AstryxModalHostSeamAnimationTypeNone;
    __weak AstryxModalHostSurfaceView *weakSelf = self;
    BOOL presenting = [self presentController:controller fromBase:base animated:animated completion:^{
      [weakSelf.eventSink onShow];
    }];
    if (presenting) controller.presentationController.delegate = self.presentationDelegate ?: self;
    else _ownShown = NO;
  } else if (!_visible && _ownShown) {
    AstryxModalHostSurfaceController *controller = _ownController;
    _ownShown = NO;
    BOOL animated = _animationType != AstryxModalHostSeamAnimationTypeNone;
    __weak AstryxModalHostSurfaceView *weakSelf = self;
    [self dismissController:controller
                   animated:animated
                 completion:^{
                   [weakSelf.eventSink onDismiss];
                 }
                    dismiss:^(void (^done)(void)) {
                      [controller.presentingViewController dismissViewControllerAnimated:animated completion:done];
                    }];
  }
}

- (void)didMoveToWindow
{
  [super didMoveToWindow];
  if (self.window != nil && _visible && !_ownShown) [self didUpdateProps];
}

#pragma mark UIAdaptivePresentationControllerDelegate (the own-controller path)

- (BOOL)presentationControllerShouldDismiss:(UIPresentationController *)presentationController
{
  return _allowSwipeDismissal;
}

- (void)presentationControllerDidAttemptToDismiss:(UIPresentationController *)presentationController
{
  [self.eventSink onRequestClose];
}

- (void)presentationControllerDidDismiss:(UIPresentationController *)presentationController
{
  [AstryxPresentedModalHosts() removeObjectForKey:presentationController.presentedViewController];
  if (_presented == presentationController.presentedViewController) _presented = nil;
  _ownShown = NO;
  // Swiped down: the engine learns the window closed (onRequestClose, so its `visible` follows) and is gone (onDismiss).
  [self.eventSink onRequestClose];
  [self.eventSink onDismiss];
}

@end
