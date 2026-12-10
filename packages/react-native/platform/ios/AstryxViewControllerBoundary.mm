// Copyright (c) Meta Platforms, Inc. and affiliates.

#import "AstryxViewControllerBoundary.h"

#import <objc/runtime.h>
#import <os/log.h>

static os_log_t AstryxBoundaryLog(void)
{
  static os_log_t log;
  static dispatch_once_t once;
  dispatch_once(&once, ^{
    log = os_log_create("org.astryx.exploration.platform", "boundary");
  });
  return log;
}

/** Who a presented controller was shown for: the app, or a boundary (weak). */
@interface AstryxPresentationOwner : NSObject
@property (nonatomic, assign) BOOL app;
@property (nonatomic, weak) UIViewController *boundary;
@end

@implementation AstryxPresentationOwner
@end

static char AstryxPresentationOwnerKey;
static char AstryxBoundaryPresentedKey;

static AstryxPresentationOwner *_Nullable AstryxOwnerOf(UIViewController *controller)
{
  return objc_getAssociatedObject(controller, &AstryxPresentationOwnerKey);
}

UIViewController *AstryxEnclosingViewController(UIView *view)
{
  for (UIResponder *responder = view.nextResponder; responder != nil; responder = responder.nextResponder) {
    if ([responder isKindOfClass:UIViewController.class]) return (UIViewController *)responder;
  }
  return nil;
}

BOOL AstryxIsViewControllerBoundary(UIViewController *controller)
{
  return controller != nil && [controller conformsToProtocol:@protocol(AstryxViewControllerBoundary)];
}

UIViewController *AstryxBoundaryForController(UIViewController *controller)
{
  for (UIViewController *current = controller; current != nil; current = current.parentViewController) {
    if (AstryxIsViewControllerBoundary(current)) return current;
    AstryxPresentationOwner *owner = AstryxOwnerOf(current);
    if (owner.app) return nil;
    if (owner != nil) return owner.boundary;
  }
  return nil;
}

UIViewController *AstryxBoundaryForView(UIView *view)
{
  return AstryxBoundaryForController(AstryxEnclosingViewController(view));
}

UIViewController *AstryxParentControllerWithinBoundary(UIViewController *controller)
{
  if (AstryxIsViewControllerBoundary(controller) || AstryxOwnerOf(controller) != nil) return nil;
  return controller.parentViewController;
}

void AstryxMarkPresentedForApp(UIViewController *presented)
{
  AstryxPresentationOwner *existing = AstryxOwnerOf(presented);
  if (existing.app) return;
  AstryxPresentationOwner *owner = [AstryxPresentationOwner new];
  owner.app = YES;
  objc_setAssociatedObject(presented, &AstryxPresentationOwnerKey, owner, OBJC_ASSOCIATION_RETAIN_NONATOMIC);
}

BOOL AstryxIsPresentedForApp(UIViewController *presented)
{
  return presented != nil && AstryxOwnerOf(presented).app;
}

void AstryxMarkPresentedForBoundary(UIViewController *presented, UIViewController *boundary)
{
  if (boundary == nil || AstryxOwnerOf(presented) != nil) return;
  AstryxPresentationOwner *owner = [AstryxPresentationOwner new];
  owner.boundary = boundary;
  objc_setAssociatedObject(presented, &AstryxPresentationOwnerKey, owner, OBJC_ASSOCIATION_RETAIN_NONATOMIC);
  NSPointerArray *list = objc_getAssociatedObject(boundary, &AstryxBoundaryPresentedKey);
  if (list == nil) {
    list = [NSPointerArray weakObjectsPointerArray];
    objc_setAssociatedObject(boundary, &AstryxBoundaryPresentedKey, list, OBJC_ASSOCIATION_RETAIN_NONATOMIC);
  }
  [list compact];
  [list addPointer:(__bridge void *)presented];
  // Inside a boundary the content never decides the app's status bar, even when UIKit would let a full-screen
  // presentation capture it (the boundary's chrome owns it).
  presented.modalPresentationCapturesStatusBarAppearance = NO;
  // Whatever it presents in turn over its current context stays inside it.
  presented.definesPresentationContext = YES;
}

NSArray<UIViewController *> *AstryxPresentedControllersForBoundary(UIViewController *boundary)
{
  NSPointerArray *list = objc_getAssociatedObject(boundary, &AstryxBoundaryPresentedKey);
  [list compact];
  return list.allObjects ?: @[];
}

/** Whether a transition runs where `presenter` would present: on it, or on a window it is presenting or dismissing. */
static BOOL AstryxPresenterMoving(UIViewController *presenter)
{
  if (presenter.isBeingPresented || presenter.isBeingDismissed) return YES;
  UIViewController *presented = presenter.presentedViewController;
  return presented != nil && (presented.isBeingDismissed || presented.isBeingPresented);
}

/** How long a deferred presentation waits before it says so once (a transition that never ends; it keeps waiting). */
static const NSTimeInterval kAstryxPresentWaitNotice = 3.0;

/**
 * Calls `go` once nothing moves at `presenter`: on the moving controller's transition coordinator, else a frame later.
 * Unbounded (a transition that never completes leaves the request pending, which presents nothing), with one log line
 * past a few seconds so a stuck request is visible.
 */
static void AstryxWhenPresenterStill(UIViewController *presenter, NSDate *since, void (^go)(void))
{
  if (!AstryxPresenterMoving(presenter)) {
    go();
    return;
  }
  static const void *kNoticed = &kNoticed;
  if (-since.timeIntervalSinceNow > kAstryxPresentWaitNotice && objc_getAssociatedObject(go, kNoticed) == nil) {
    objc_setAssociatedObject(go, kNoticed, @YES, OBJC_ASSOCIATION_RETAIN_NONATOMIC);
    os_log_error(AstryxBoundaryLog(), "a presentation has waited %.1f s for %{public}@'s transition to end", -since.timeIntervalSinceNow, NSStringFromClass(presenter.class));
  }
  UIViewController *presented = presenter.presentedViewController;
  UIViewController *moving = presented != nil && (presented.isBeingDismissed || presented.isBeingPresented) ? presented : presenter;
  __block BOOL looked = NO;
  void (^lookAgain)(void) = ^{
    if (looked) return;
    looked = YES;
    dispatch_async(dispatch_get_main_queue(), ^{
      AstryxWhenPresenterStill(presenter, since, go);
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

/** The top of the presentation stack from `base` (skipping a controller that is leaving), or nil when `base` is off screen. */
static UIViewController *AstryxTopPresenterFrom(UIViewController *base)
{
  if (base == nil || base.viewIfLoaded.window == nil) return nil;
  UIViewController *top = base;
  while (true) {
    UIViewController *next = top.presentedViewController;
    if (next == nil || next.isBeingDismissed) break;
    top = next;
  }
  return top;
}

void AstryxPresentForOwner(UIViewController *presenter, UIViewController *controller, UIViewController *owner, BOOL animated, void (^completion)(void))
{
  AstryxPresentForOwnerOrFail(presenter, controller, owner, animated, completion, nil);
}

void AstryxPresentForOwnerOrFail(UIViewController *presenter, UIViewController *controller, UIViewController *owner, BOOL animated, void (^completion)(void),
                                 void (^failed)(void))
{
  if (owner != nil) {
    AstryxMarkPresentedForBoundary(controller, owner);
  } else {
    AstryxMarkPresentedForApp(controller);
  }
  // The library's one presentation rule: a presentation asked for while a transition runs where it
  // would go (a sheet still leaving, a system picker dismissing) waits for it, on its coordinator, instead of racing
  // UIKit (which refuses or defers it, and the window came up late or empty). The modal host's sibling windows follow
  // the same rule (AstryxModalHostView).
  if (!AstryxPresenterMoving(presenter)) {
    [presenter presentViewController:controller animated:animated completion:completion];
    return;
  }
  // After the wait it presents only if it still can and is still wanted (review dc2682a0): the presenter still on
  // screen, or, when the presenter itself was leaving, the top of what it leaves; the owner (a project's boundary) still
  // there; the controller not already up. Otherwise the owner hears it failed (a picker's promise settles) instead of
  // waiting forever, and nothing comes up over whatever is on screen by then.
  __weak UIViewController *weakPresenter = presenter;
  __weak UIViewController *weakBelow = presenter.isBeingDismissed ? presenter.presentingViewController : nil;
  __weak UIViewController *weakOwner = owner;
  const BOOL hadOwner = owner != nil;
  AstryxWhenPresenterStill(presenter, [NSDate date], ^{
    if (controller.presentingViewController != nil) return;
    UIViewController *target = weakPresenter;
    if (target.viewIfLoaded.window == nil || target.isBeingDismissed) target = AstryxTopPresenterFrom(weakBelow);
    if (hadOwner && weakOwner == nil) target = nil;
    if (target == nil) {
      os_log_error(AstryxBoundaryLog(), "a deferred presentation of %{public}@ was dropped: its presenter or owner left meanwhile", NSStringFromClass(controller.class));
      if (failed != nil) failed();
      return;
    }
    [target presentViewController:controller animated:animated completion:completion];
  });
}

void AstryxLogPresentationPlacement(UIViewController *presented, NSString *who)
{
  if (presented == nil) return;
  NSMutableArray<NSString *> *chain = [NSMutableArray array];
  UIView *container = presented.presentationController.containerView;
  for (UIView *view = container; view != nil && chain.count < 8; view = view.superview) [chain addObject:NSStringFromClass(view.class)];
  UIViewController *presenting = presented.presentingViewController;
  os_log_debug(AstryxBoundaryLog(), "placement of a project's %{public}@: presented by %{public}@ (above it before: %{public}@), style %ld, container chain %{public}@",
         who, NSStringFromClass(presenting.class), NSStringFromClass(presenting.presentedViewController == presented ? Nil : presenting.presentedViewController.class),
         (long)presented.modalPresentationStyle, [chain componentsJoinedByString:@" < "]);
}
