// Copyright (c) Meta Platforms, Inc. and affiliates.

// No modal window outlives its owner (AstryxModalOwnerGone.h).
//
// What went wrong (an app's save sheet, iOS 26 simulator): the owner of a drawn sheet unmounted while the sheet's window
// was still up. React Native's host (RCTModalHostViewComponentView.mm) reacts to leaving its superview by snapshotting the
// window's content, adding the snapshot over it "to animate dismissal" and asking for a dismissal; Fabric then recycles the
// host, whose prepareForRecycle drops its controller and resets `_isPresented`. Nothing waits for the dismissal to finish
// or retries it, so a dismissal that does not complete (UIKit refuses one while a transition runs; a hand-down's re-present
// is pending) leaves the window — the snapshot of a half-gone sheet — over the app, taking every tap, until something
// else happens to dismiss it (16–25 s in the evidence).
//
// The rule here, for the library's own Modal hosts (the platform's modal host and the project host's project host, subclasses
// of React Native's class that call AstryxModalHostOwnerGone from their own didMoveToSuperview, prepareForRecycle and
// invalidate; nothing changes React Native's class at runtime, and its own Modal keeps its behaviour, filed upstream):
// when the host leaves its superview, or is recycled or invalidated, a window it still presents goes —
// the snapshot at once, every touch to the page below at once (AstryxModalLetTouchesThrough), the window without animation (through the host's dismissal, so the platform host's hand-down keeps
// the windows above it), a presentation still entering when its transition ends, and a window still attached after a short
// bound directly from its presenter. React Native's reading of its private state is by name, checked once: if a later
// React Native renames it, the guard reports it (os_log fault) and does nothing rather than guess.
#import "AstryxModalOwnerGone.h"
#import "AstryxModalHandDown.h"

#import <React/RCTComponentViewProtocol.h>
#import <objc/runtime.h>
#import <os/log.h>

static os_log_t AstryxModalOwnerLog(void)
{
  static os_log_t log;
  static dispatch_once_t once;
  dispatch_once(&once, ^{
    log = os_log_create("org.astryx.platform", "modal");
  });
  return log;
}

/** How long a window may stay attached after its owner left before it is dismissed directly (s). */
static const NSTimeInterval kAstryxModalOwnerGoneBound = 0.5;

/** React Native's private name for the host's controller (RCTModalHostViewComponentView.mm); tests may name another. */
static const char *sControllerIvarName = "_viewController";
static Ivar sControllerIvar;
static BOOL sControllerIvarLooked;

/** The controller ivar, looked up once by name. Missing (a later React Native renamed it): a fault, and the guard does nothing. */
static Ivar AstryxModalControllerIvar(void)
{
  if (!sControllerIvarLooked) {
    sControllerIvarLooked = YES;
    sControllerIvar = class_getInstanceVariable(RCTModalHostViewComponentView.class, sControllerIvarName);
    if (sControllerIvar == NULL) os_log_fault(AstryxModalOwnerLog(), "modal host: React Native's %{public}s is gone; the owner-gone guard does nothing", sControllerIvarName);
  }
  return sControllerIvar;
}

void AstryxModalOwnerGoneSetControllerIvarNameForTesting(const char *name)
{
  sControllerIvarName = name != NULL ? name : "_viewController";
  sControllerIvarLooked = NO;
  sControllerIvar = NULL;
}

UIViewController *AstryxModalHostController(RCTModalHostViewComponentView *host)
{
  Ivar ivar = AstryxModalControllerIvar();
  if (ivar == NULL) return nil;
  id value = object_getIvar(host, ivar);
  return [value isKindOfClass:UIViewController.class] ? (UIViewController *)value : nil;
}

/** Removes what is not React content from the controller's view: React Native's dismissal snapshot. */
static void AstryxRemoveDismissalSnapshots(UIViewController *controller)
{
  if (!controller.isViewLoaded) return;
  for (UIView *subview in [controller.view.subviews copy]) {
    if (![subview conformsToProtocol:@protocol(RCTComponentViewProtocol)]) [subview removeFromSuperview];
  }
}

/** A live window presented above `controller` (a sheet opened from it, another Modal, an alert, a hosted project's window). */
static BOOL AstryxHasLiveWindowAbove(UIViewController *controller)
{
  UIViewController *above = controller.presentedViewController;
  return above != nil && !above.isBeingDismissed;
}

/**
 * The orphan neither shows nor takes touches nor reads to VoiceOver while a live window above keeps it presented. Its
 * touches go to the page below, its presentation's container included (AstryxModalLetTouchesThrough: a hidden window's
 * container still took every tap, e.g. right after the live window above closed, until the watch dismissed the orphan).
 */
static void AstryxMakeInert(UIViewController *controller)
{
  AstryxModalLetTouchesThrough(controller);
  if (!controller.isViewLoaded) return;
  controller.view.hidden = YES;
  controller.view.accessibilityElementsHidden = YES;
}

/**
 * Dismisses the orphan from its presenter without animation, unless something must not go with it: a dismissal or a
 * hand-down already running, or a live window above (dismissing from the presenter would take that down too): then it is
 * made inert and the watch goes on. Returns whether the watch is over (the window is gone or its dismissal was asked).
 */
static BOOL AstryxDismissOrphan(UIViewController *controller)
{
  AstryxRemoveDismissalSnapshots(controller);
  AstryxModalLetTouchesThrough(controller);
  UIViewController *presenter = controller.presentingViewController;
  if (presenter == nil) return YES;
  if (controller.isBeingDismissed || controller.isBeingPresented || AstryxModalIsHandingDown(controller)) return NO;
  if (AstryxHasLiveWindowAbove(controller)) {
    AstryxMakeInert(controller);
    return NO;
  }
  os_log_error(AstryxModalOwnerLog(), "modal host: a window was still up after its owner left; dismissing it from its presenter");
  [presenter dismissViewControllerAnimated:NO completion:nil];
  return NO; // the next look confirms it went
}

/** Looks again until the orphan is gone (it holds the controller weakly: a dismissed one is released at once). */
static void AstryxWatchOrphan(UIViewController *controller, NSUInteger attempt)
{
  __weak UIViewController *weakController = controller;
  const NSTimeInterval delay = attempt < 8 ? kAstryxModalOwnerGoneBound : kAstryxModalOwnerGoneBound * 4;
  dispatch_after(dispatch_time(DISPATCH_TIME_NOW, (int64_t)(delay * NSEC_PER_SEC)), dispatch_get_main_queue(), ^{
    UIViewController *orphan = weakController;
    if (orphan == nil || orphan.presentingViewController == nil) return;
    AstryxDismissOrphan(orphan);
    AstryxWatchOrphan(orphan, attempt + 1);
  });
}

BOOL AstryxWindowOwnerGone(UIViewController *controller, BOOL dismissKeepsWindowsAbove, void (^dismiss)(UIViewController *controller))
{
  if (controller == nil || (controller.presentingViewController == nil && !controller.isBeingPresented)) return NO;
  AstryxRemoveDismissalSnapshots(controller);
  // Its owner is gone: nothing of it is the person's any more, so from now on every touch goes to the page below, also
  // while the window waits to leave.
  AstryxModalLetTouchesThrough(controller);
  __weak UIViewController *weakController = controller;
  void (^leave)(void) = ^{
    UIViewController *orphan = weakController;
    if (orphan == nil || orphan.presentingViewController == nil || orphan.isBeingDismissed || AstryxModalIsHandingDown(orphan)) return;
    // A dismissal that would take a live window above down with it waits (inert) until that window is gone.
    if (AstryxHasLiveWindowAbove(orphan) && !(dismiss != nil && dismissKeepsWindowsAbove)) {
      AstryxMakeInert(orphan);
      return;
    }
    if (dismiss != nil) dismiss(orphan);
    else [orphan.presentingViewController dismissViewControllerAnimated:NO completion:nil];
  };
  if (controller.isBeingPresented && controller.transitionCoordinator != nil) {
    [controller.transitionCoordinator animateAlongsideTransition:nil completion:^(__unused id<UIViewControllerTransitionCoordinatorContext> context) {
      // After UIKit has finished the presentation's bookkeeping (a dismissal inside its completion is refused).
      dispatch_async(dispatch_get_main_queue(), leave);
    }];
  } else {
    leave();
  }
  // Whatever happened above, the window goes: looked at again until it is gone (UIKit refused a dismissal while another
  // transition ran, or a live window above has to close first).
  AstryxWatchOrphan(controller, 0);
  return YES;
}

BOOL AstryxModalHostOwnerGone(RCTModalHostViewComponentView *host)
{
  __weak RCTModalHostViewComponentView *weakHost = host;
  // The platform's modal host hands the windows above down; React Native's own (and the project host's) would take them along.
  BOOL handsDown = [host isKindOfClass:NSClassFromString(@"AstryxModalHostView")];
  return AstryxWindowOwnerGone(AstryxModalHostController(host), handsDown, ^(UIViewController *controller) {
    // The host's own dismissal while it exists (the platform host's hand-down keeps the windows above it).
    RCTModalHostViewComponentView *owner = weakHost;
    if (owner != nil) [owner dismissViewController:controller animated:NO completion:nil];
    else [controller.presentingViewController dismissViewControllerAnimated:NO completion:nil];
  });
}
