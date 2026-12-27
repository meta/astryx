// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxFullWidthPop: the full-width back swipe below iOS 26. iOS 26 has UIKit's content
// pop (interactiveContentPopGestureRecognizer); below it only the edge pop exists, and apps (an image viewer, for one) rely on a
// swipe from anywhere on the page — react-native-screens ports it with RNSPanGestureRecognizer + RNSScreenStackAnimator.
// This is that port:
//
// - A pan on the navigation controller's view, enabled iff the host allows it (below 26, the top screen's
//   `fullScreenGestureEnabled`, depth > 1, `swipeEnabled`, `gestureEnabled`; the host then disables the edge pop, which
//   this pan covers too, so an edge swipe does not start UIKit's own animation instead).
// - It begins only for a mostly horizontal drag toward the trailing side (right; left under RTL) with no transition
//   running; then it pops (popViewControllerAnimated:) and, while it drives, the navigation controller's delegate (the
//   host) returns this file's slide animator and a UIPercentDrivenInteractiveTransition, which the pan updates with its
//   trailing travel ÷ width. On release it finishes when past half the width or flung toward the trailing side faster
//   than 300 pt/s (react-native-screens' thresholds), else cancels; a cancelled pop is UIKit's (the host reports
//   onGestureCancel, no onNativePop).
// - Vertical scroll views' pans wait for it (it fails at its begin distance for a vertical drag, so scrolling starts at
//   once); horizontal scroll views are arbitrated by each screen's AstryxBackSwipeGate, which counts this pan among the
//   pops (AstryxFullWidthPopProvider). A horizontal gesture handled in JavaScript (a responder or Gesture Handler pan
//   that is not a UIScrollView) is not arbitrated: on such a screen a trailing drag goes to this pan — set
//   `fullScreenGestureEnabled: false` there, or put the gesture in a horizontal scroll view.
// - The slide: the leaving page moves out to the trailing side, the page below comes in from 30% of the width behind
//   it under a dimming that fades (UIKit's pop, approximated); the navigation bar's own transition runs alongside (UIKit
//   animates the bar for custom transitions too). Linear timing while interactive.
//
// No iOS < 26 runtime is available to the simulator runs (iOS 26.2 only): this path has no simulator evidence; on iOS 26
// it never engages (`allowed` is always false there).
// a11y-alternative: the stack's back button and the screen's accessibilityPerformEscape (AstryxStackScreenView) pop the same
// screen; this only widens where the system's edge pop starts (docs/architecture/gesture-accessibility.md).
#import "AstryxFullWidthPop.h"

#import <os/log.h>

// BEGIN AstryxFullWidthPopDecision (pure C: packages/react-native/platform/src/__tests__/stackDecisions.test.ts compiles it)
#include <stdbool.h>
#include <math.h>

/** The pan begins for a drag of (dx, dy) that is mostly horizontal and toward the trailing side. */
static bool AstryxFullWidthPopBegins(double dx, double dy, bool rtl)
{
  double trailing = rtl ? -dx : dx;
  return trailing > 0 && fabs(dx) > fabs(dy);
}

/** Progress of a pop from the trailing travel over the width, within [0, 1]. */
static double AstryxFullWidthPopProgress(double dx, double width, bool rtl)
{
  if (width <= 0) return 0;
  double progress = (rtl ? -dx : dx) / width;
  return progress < 0 ? 0 : (progress > 1 ? 1 : progress);
}

/** A released pop finishes past half the width or when flung toward the trailing side faster than 300 pt/s. */
static bool AstryxFullWidthPopFinishes(double progress, double velocityX, bool rtl)
{
  double trailing = rtl ? -velocityX : velocityX;
  if (trailing < -300) return false;
  return progress > 0.5 || trailing > 300;
}
// END AstryxFullWidthPopDecision

static os_log_t AstryxFullWidthPopLog(void)
{
  static os_log_t log;
  static dispatch_once_t once;
  dispatch_once(&once, ^{
    log = os_log_create("org.astryx.platform", "stack");
  });
  return log;
}

#pragma mark - The slide animator

@interface AstryxFullWidthPopAnimator : NSObject <UIViewControllerAnimatedTransitioning>
@end

@implementation AstryxFullWidthPopAnimator

- (NSTimeInterval)transitionDuration:(id<UIViewControllerContextTransitioning>)context
{
  return 0.35;
}

- (void)animateTransition:(id<UIViewControllerContextTransitioning>)context
{
  UIView *container = context.containerView;
  UIViewController *toController = [context viewControllerForKey:UITransitionContextToViewControllerKey];
  UIView *from = [context viewForKey:UITransitionContextFromViewKey];
  UIView *to = [context viewForKey:UITransitionContextToViewKey];
  if (from == nil || to == nil || toController == nil) {
    [context completeTransition:!context.transitionWasCancelled];
    return;
  }
  BOOL rtl = container.effectiveUserInterfaceLayoutDirection == UIUserInterfaceLayoutDirectionRightToLeft;
  CGFloat direction = rtl ? -1 : 1;
  CGFloat width = container.bounds.size.width;
  CGRect toFinal = [context finalFrameForViewController:toController];
  CGRect fromStart = from.frame;

  [container insertSubview:to belowSubview:from];
  to.frame = CGRectOffset(toFinal, -direction * width * 0.3, 0);
  UIView *dim = [[UIView alloc] initWithFrame:to.bounds];
  dim.autoresizingMask = UIViewAutoresizingFlexibleWidth | UIViewAutoresizingFlexibleHeight;
  dim.backgroundColor = [UIColor colorWithWhite:0 alpha:0.1];
  dim.userInteractionEnabled = NO;
  [to addSubview:dim];
  // The shadow has an explicit path (the page's bounds), so it is not recomputed from the page's content every frame.
  from.layer.shadowPath = [UIBezierPath bezierPathWithRect:from.bounds].CGPath;
  from.layer.shadowColor = UIColor.blackColor.CGColor;
  from.layer.shadowOpacity = 0.15;
  from.layer.shadowRadius = 6;
  from.layer.shadowOffset = CGSizeMake(-direction * 2, 0);

  UIViewAnimationOptions options = context.isInteractive ? UIViewAnimationOptionCurveLinear : UIViewAnimationOptionCurveEaseOut;
  [UIView animateWithDuration:[self transitionDuration:context]
      delay:0
      options:options
      animations:^{
        to.frame = toFinal;
        from.frame = CGRectOffset(fromStart, direction * width, 0);
        dim.alpha = 0;
      }
      completion:^(BOOL finished) {
        [dim removeFromSuperview];
        from.layer.shadowOpacity = 0;
        from.layer.shadowPath = NULL;
        BOOL cancelled = context.transitionWasCancelled;
        if (cancelled) {
          from.frame = fromStart;
          [to removeFromSuperview];
        }
        [context completeTransition:!cancelled];
      }];
}

@end

#pragma mark - The pan

@interface AstryxFullWidthPop () <UIGestureRecognizerDelegate>
@end

@implementation AstryxFullWidthPop {
  __weak UINavigationController *_navigation;
  UIPercentDrivenInteractiveTransition *_interaction;
  AstryxFullWidthPopAnimator *_animator;
  BOOL _driving;
}

- (instancetype)initWithNavigationController:(UINavigationController *)navigation
{
  if ((self = [super init])) {
    _navigation = navigation;
    _recognizer = [[UIPanGestureRecognizer alloc] initWithTarget:self action:@selector(panned:)];
    _recognizer.delegate = self;
    _recognizer.maximumNumberOfTouches = 1;
    _recognizer.enabled = NO;
    [navigation.view addGestureRecognizer:_recognizer];
  }
  return self;
}

- (void)setAllowed:(BOOL)allowed
{
  _allowed = allowed;
  if (_recognizer.enabled != allowed) _recognizer.enabled = allowed;
}

- (BOOL)isRTL
{
  return _navigation.view.effectiveUserInterfaceLayoutDirection == UIUserInterfaceLayoutDirectionRightToLeft;
}

- (void)panned:(UIPanGestureRecognizer *)pan
{
  UINavigationController *navigation = _navigation;
  UIView *view = navigation.view;
  CGFloat width = view.bounds.size.width;
  BOOL rtl = [self isRTL];
  switch (pan.state) {
    case UIGestureRecognizerStateBegan: {
      if (navigation.viewControllers.count < 2 || navigation.transitionCoordinator != nil) return;
      _interaction = [UIPercentDrivenInteractiveTransition new];
      _animator = [AstryxFullWidthPopAnimator new];
      _driving = YES;
      os_log_debug(AstryxFullWidthPopLog(), "full-width pop began");
      if (_onBegan) _onBegan();
      [navigation popViewControllerAnimated:YES];
      break;
    }
    case UIGestureRecognizerStateChanged:
      [_interaction updateInteractiveTransition:AstryxFullWidthPopProgress([pan translationInView:view].x, width, rtl)];
      break;
    case UIGestureRecognizerStateEnded:
    case UIGestureRecognizerStateCancelled:
    case UIGestureRecognizerStateFailed: {
      if (_interaction == nil) break;
      double progress = AstryxFullWidthPopProgress([pan translationInView:view].x, width, rtl);
      BOOL finish = pan.state == UIGestureRecognizerStateEnded && AstryxFullWidthPopFinishes(progress, [pan velocityInView:view].x, rtl);
      os_log_debug(AstryxFullWidthPopLog(), "full-width pop %{public}s at %.2f", finish ? "finishes" : "cancels", progress);
      if (finish) [_interaction finishInteractiveTransition];
      else [_interaction cancelInteractiveTransition];
      _interaction = nil;
      _animator = nil;
      _driving = NO;
      break;
    }
    default:
      break;
  }
}

- (id<UIViewControllerAnimatedTransitioning>)animatorForOperation:(UINavigationControllerOperation)operation
{
  return _driving && operation == UINavigationControllerOperationPop ? _animator : nil;
}

- (id<UIViewControllerInteractiveTransitioning>)interactionForAnimator:(id<UIViewControllerAnimatedTransitioning>)animator
{
  return _driving && animator == _animator ? _interaction : nil;
}

#pragma mark UIGestureRecognizerDelegate

- (BOOL)gestureRecognizerShouldBegin:(UIGestureRecognizer *)gestureRecognizer
{
  UINavigationController *navigation = _navigation;
  if (!_allowed || navigation.viewControllers.count < 2 || navigation.transitionCoordinator != nil) return NO;
  UIView *view = navigation.view;
  CGPoint drag = [_recognizer translationInView:view];
  if (hypot(drag.x, drag.y) < 1) drag = [_recognizer velocityInView:view];
  return AstryxFullWidthPopBegins(drag.x, drag.y, [self isRTL]);
}

/** Vertical scroll views' pans inside the stack wait for it (it fails at once for a vertical drag). */
- (BOOL)gestureRecognizer:(UIGestureRecognizer *)gestureRecognizer shouldBeRequiredToFailByGestureRecognizer:(UIGestureRecognizer *)other
{
  UIView *view = other.view;
  if (![view isKindOfClass:UIScrollView.class] || other != ((UIScrollView *)view).panGestureRecognizer) return NO;
  UIScrollView *scrollView = (UIScrollView *)view;
  BOOL horizontal = scrollView.contentSize.width > scrollView.bounds.size.width + 0.5;
  return !horizontal && [view isDescendantOfView:_navigation.view];
}

@end
