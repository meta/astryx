// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxBackSwipeGate (the navigation design §5.7.2): one recognizer on each screen's root view decides, per touch, who takes a
// horizontal drag that starts on a horizontal scroll view — the scroll view, or the back swipe (the edge pop and the
// iOS 26 content pop). Nothing is installed on the navigation controller's shared recognizers:
//
// - The pops and every horizontal scroll view's pan on the screen WAIT for the gate on every touch, through the gate's
//   own delegate (gestureRecognizer:shouldBeRequiredToFailByGestureRecognizer:) — the AstryxGestureOwnerView pattern;
//   UIKit may ask that before the touch reaches the gate, so it is not tied to the touched view. The gate never
//   recognizes: it always ends Failed, so nothing waits long (it decides within a few points of travel, below a scroll
//   view pan's own begin distance; a touch with no horizontal scroll view under it fails at touchesBegan).
// - The policy is the touched view's nearest `backGesture` declaration (AstryxDeclaredBackGesture: a gesture-owner frame
//   — the library's BackGestureView or a component's touch frame — between the touched view and the screen), read once
//   at touch begin; undeclared horizontal scroll views are `AtLeadingEdge`. A touch on a view that declares `Never` but
//   does not scroll horizontally is decided too (the content pop must not take its drag); any other touch with no
//   horizontal scroll view under it fails at touchesBegan.
// - Its decision, at `AstryxBackSwipeSlop` points: a mostly vertical drag: `vertical`, nothing changes. A trailing drag
//   (right; left under RTL) that began in the leading edge strip, while a pop can begin: `edge` (under every policy:
//   the strip stays the back swipe's); one on a scroll view showing its leading edge (`AtLeadingEdge`), on an `Always`
//   view, or on a declared view that does not scroll horizontally and is not `Never`: `pop` — for both, the scroll view's
//   pan (and those of the vertical scroll views around it) is failed for this touch (disable + re-enable fails a
//   recognizer still waiting), so the waiting pop takes the drag (on iOS 26 UIKit drives the edge swipe with the content
//   pop too). Any other horizontal drag, from the edge strip included: `scroll` — the pops are failed for this touch the
//   same way, so the scroll view keeps it. A touch that ends before the slop: `none`.
// - Disable + re-enable restores the recognizer's `enabled` as it was: nothing persists past the touch, and the gate
//   leaves with its screen. It is the one arbiter on its screen: the scroll-releasing helpers (a `releasesScroll`
//   gesture owner, AstryxScrollEdgeRelease) stand aside under it (AstryxIsUnderBackSwipeGate, found by its `name`).
//
// Measured against UIKit on iOS 26.2 (a spike): without it a trailing swipe on a Fabric pager
// scrolled off its leading edge popped, and at its leading edge it did not pop.
#import "AstryxBackSwipeGate.h"
#import "AstryxFullWidthPop.h"

#import <UIKit/UIGestureRecognizerSubclass.h>
#import <os/log.h>

/** Travel (points) after which the gate decides: above touch jitter, below a scroll view pan's begin distance. */
static const CGFloat AstryxBackSwipeSlop = 4;
/** Width of the leading-edge zone the edge pop owns. */
static const CGFloat AstryxBackSwipeEdgeZone = 20;

static os_log_t AstryxBackSwipeLog(void)
{
  static os_log_t log;
  static dispatch_once_t once;
  dispatch_once(&once, ^{
    log = os_log_create("org.astryx.platform", "stack");
  });
  return log;
}

// BEGIN AstryxBackSwipeDecision (pure C: packages/react-native/platform/src/__tests__/stackDecisions.test.ts compiles it)
#include <stdbool.h>
#include <math.h>

typedef enum {
  AstryxGateVertical, /* a mostly vertical drag: nothing changes */
  AstryxGatePop,      /* the back swipe takes it: the scroll view's pan is failed for this touch */
  AstryxGateScroll,   /* the scroll view keeps it: the pops are failed for this touch */
  AstryxGateEdge,     /* a trailing drag from the edge strip: the back swipe takes it (whatever the scroll view shows) */
} AstryxGateDecision;

/** The policies, in AstryxBackSwipe's order (AstryxGestureOwnerClaims.h). */
enum { AstryxGatePolicyAlways = 0, AstryxGatePolicyAtLeadingEdge = 1, AstryxGatePolicyNever = 2 };

/**
 * The decision for a drag of (dx, dy) that began on a horizontal scroll view. One that began in the edge strip goes to the
 * back swipe only if it is a trailing horizontal drag; any other drag from there is decided as anywhere else.
 */
static AstryxGateDecision AstryxBackSwipeDecide(double dx, double dy, bool rtl, int policy, bool atLeadingEdge, bool popCanBegin, bool inEdgeStrip)
{
  if (fabs(dy) >= fabs(dx)) return AstryxGateVertical;
  bool trailing = (rtl ? -dx : dx) > 0;
  if (inEdgeStrip && trailing && popCanBegin) return AstryxGateEdge;
  bool toPop = trailing && popCanBegin &&
      (policy == AstryxGatePolicyAlways || (policy == AstryxGatePolicyAtLeadingEdge && atLeadingEdge));
  return toPop ? AstryxGatePop : AstryxGateScroll;
}

/**
 * Whether the gate fails `recognizer` for this touch when it decides against it: while it is still waiting — Possible,
 * or Began-but-held (a recognizer that waits for the gate already reports Began when its own threshold passed in the same
 * touch event the gate decides in; skipping those let a pager's pan win over the pop, and the pop
 * over a pager scrolled off its edge). Not once it is Changed (really running) or done; not when it is off.
 * States as UIGestureRecognizerState: 0 Possible, 1 Began, 2 Changed, 3 Ended, 4 Cancelled, 5 Failed.
 */
static bool AstryxGateShouldFail(int state, bool enabled)
{
  return enabled && (state == 0 || state == 1);
}

/**
 * A horizontal scroller: its content is wider than its view and not taller by more than a point (a seeded first layout
 * can leave a fractional-point difference; the review's reading).
 */
static bool AstryxScrollsHorizontallySizes(double contentWidth, double contentHeight, double width, double height, bool scrollEnabled)
{
  return scrollEnabled && contentWidth > width + 0.5 && contentHeight <= height + 1.0;
}
/**
 * Whether a horizontal scroll view at offset `x` shows its leading edge. `rtl`: the screen's layout direction (leading
 * is the right side); `mirrored`: the scroll view is drawn flipped (React Native's Fabric scroll view mirrors itself under
 * right-to-left, so its offset 0 is the visual right edge). The leading edge is the end of the offset range exactly when
 * one of the two holds.
 */
static bool AstryxAtLeadingEdgeOffsets(double x, double insetLeft, double insetRight, double contentWidth, double width, bool rtl, bool mirrored)
{
  if (rtl == mirrored) return x <= -insetLeft + 0.5;
  double end = contentWidth - width + insetRight;
  return x >= fmax(-insetLeft, end) - 0.5;
}
// END AstryxBackSwipeDecision

BOOL AstryxBackSwipeIsHorizontalShape(UIScrollView *scrollView)
{
  return AstryxScrollsHorizontallySizes(scrollView.contentSize.width, scrollView.contentSize.height, scrollView.bounds.size.width,
                                        scrollView.bounds.size.height, true);
}

static BOOL AstryxScrollsHorizontally(UIScrollView *scrollView)
{
  return scrollView.isScrollEnabled && AstryxBackSwipeIsHorizontalShape(scrollView);
}

/** Whether `scrollView` is drawn mirrored relative to `root` (its local x grows leftward on screen). */
static BOOL AstryxIsMirrored(UIScrollView *scrollView, UIView *root)
{
  UIView *space = root ?: scrollView.window;
  CGFloat zero = [scrollView convertPoint:CGPointMake(0, 0) toView:space].x;
  CGFloat one = [scrollView convertPoint:CGPointMake(1, 0) toView:space].x;
  return one < zero;
}

static BOOL AstryxAtLeadingEdge(UIScrollView *scrollView, BOOL rtl, UIView *root)
{
  UIEdgeInsets inset = scrollView.adjustedContentInset;
  return AstryxAtLeadingEdgeOffsets(scrollView.contentOffset.x, inset.left, inset.right, scrollView.contentSize.width, scrollView.bounds.size.width,
                                    rtl, AstryxIsMirrored(scrollView, root));
}

/** Fails a recognizer for this touch if it is still waiting (disable + re-enable); its `enabled` is restored. */
static void AstryxFailForThisTouch(UIGestureRecognizer *_Nullable recognizer)
{
  if (recognizer == nil || !AstryxGateShouldFail((int)recognizer.state, recognizer.enabled)) return;
  recognizer.enabled = NO;
  recognizer.enabled = YES;
}

@interface AstryxBackSwipeGate () <UIGestureRecognizerDelegate>
@end

@implementation AstryxBackSwipeGate {
  __weak UIView *_root;
  UINavigationController *_Nullable (^_navigation)(void);
  __weak UIScrollView *_scrollView;
  CGPoint _start;
  BOOL _inEdgeStrip;
  NSInteger _policy; // AstryxBackSwipe for this touch
  NSString *_lastDecision;
}

- (instancetype)initWithRoot:(UIView *)root navigation:(UINavigationController *_Nullable (^)(void))navigation
{
  if ((self = [super initWithTarget:nil action:nil])) {
    _root = root;
    _navigation = [navigation copy];
    _lastDecision = @"none";
    _policy = AstryxBackSwipeAtLeadingEdge;
    self.name = AstryxBackSwipeGateName;
    self.cancelsTouchesInView = NO;
    self.delaysTouchesBegan = NO;
    self.delaysTouchesEnded = NO;
    self.delegate = self;
    [root addGestureRecognizer:self];
  }
  return self;
}

- (NSString *)lastDecision
{
  return _lastDecision;
}

- (NSArray<UIGestureRecognizer *> *)pops
{
  UINavigationController *navigation = _navigation ? _navigation() : nil;
  if (navigation == nil) return @[];
  NSMutableArray<UIGestureRecognizer *> *pops = [NSMutableArray array];
  if (navigation.interactivePopGestureRecognizer != nil) [pops addObject:navigation.interactivePopGestureRecognizer];
#if defined(__IPHONE_26_0) && __IPHONE_OS_VERSION_MAX_ALLOWED >= __IPHONE_26_0
  if (@available(iOS 26.0, *)) {
    if (navigation.interactiveContentPopGestureRecognizer != nil) [pops addObject:navigation.interactiveContentPopGestureRecognizer];
  }
#endif
  // Below iOS 26: the stack host's full-width pan is a pop too.
  if ([navigation conformsToProtocol:@protocol(AstryxFullWidthPopProvider)]) {
    UIGestureRecognizer *fullWidth = [(id<AstryxFullWidthPopProvider>)navigation astryx_fullWidthPopRecognizer];
    if (fullWidth != nil) [pops addObject:fullWidth];
  }
  return pops;
}

- (BOOL)popCanBegin
{
  UINavigationController *navigation = _navigation ? _navigation() : nil;
  if (navigation == nil || navigation.viewControllers.count < 2 || navigation.transitionCoordinator != nil) return NO;
  for (UIGestureRecognizer *pop in [self pops]) {
    if (pop.enabled) return YES;
  }
  return NO;
}

- (BOOL)isRTL
{
  return _root.effectiveUserInterfaceLayoutDirection == UIUserInterfaceLayoutDirectionRightToLeft;
}

/** The innermost horizontal scroll view under `view`, inside the root. */
- (UIScrollView *)horizontalScrollViewFrom:(UIView *)view
{
  for (UIView *candidate = view; candidate != nil && candidate != _root.superview; candidate = candidate.superview) {
    if ([candidate isKindOfClass:UIScrollView.class] && AstryxScrollsHorizontally((UIScrollView *)candidate)) return (UIScrollView *)candidate;
    if (candidate == _root) break;
  }
  return nil;
}

#pragma mark Touches

- (void)decide:(NSString *)decision
{
  _lastDecision = decision;
  os_log_debug(AstryxBackSwipeLog(), "back swipe gate: %{public}@", decision);
  self.state = UIGestureRecognizerStateFailed;
}

- (void)touchesBegan:(NSSet<UITouch *> *)touches withEvent:(UIEvent *)event
{
  [super touchesBegan:touches withEvent:event];
  // The touch's horizontal scroll view, found from the touch itself: the value shouldReceiveTouch: left can be cleared by
  // the previous touch's reset arriving after it (a pager flick saw no scroll view, `none`).
  if (touches.count == 1) _scrollView = [self horizontalScrollViewFrom:touches.anyObject.view];
  UIView *root = _root;
  NSInteger declared = touches.count == 1 && root != nil ? AstryxDeclaredBackGesture(touches.anyObject.view, root) : AstryxBackSwipeUndeclared;
  _policy = declared == AstryxBackSwipeUndeclared ? AstryxBackSwipeAtLeadingEdge : declared;
  if (os_log_type_enabled(AstryxBackSwipeLog(), OS_LOG_TYPE_DEBUG)) {
    CGPoint at = [touches.anyObject locationInView:_root];
    os_log_debug(AstryxBackSwipeLog(), "gate touch at (%.1f, %.1f) on %{public}@; horizontal scroll view %{public}@; policy %ld (declared %ld)",
                 at.x, at.y, NSStringFromClass(touches.anyObject.view.class),
                 _scrollView != nil ? NSStringFromCGSize(_scrollView.contentSize) : @"none", (long)_policy, (long)declared);
  }
  // Nothing to decide: no horizontal scroll view and no view that keeps its drags from the back gesture.
  if (touches.count != 1 || event.allTouches.count != 1 || (_scrollView == nil && _policy != AstryxBackSwipeNever)) {
    [self decide:@"none"];
    return;
  }
  _start = [touches.anyObject locationInView:root];
  CGFloat fromLeading = [self isRTL] ? root.bounds.size.width - _start.x : _start.x;
  // The edge strip belongs to the back swipe for a trailing drag (on iOS 26 UIKit drives it with the content pop); the
  // gate stays undecided until the drag shows its direction, so a tap or a leftward drag there is still the scroll view's.
  _inEdgeStrip = fromLeading < AstryxBackSwipeEdgeZone;
}

- (void)touchesMoved:(NSSet<UITouch *> *)touches withEvent:(UIEvent *)event
{
  [super touchesMoved:touches withEvent:event];
  if (self.state != UIGestureRecognizerStatePossible) return;
  CGPoint now = [touches.anyObject locationInView:_root];
  CGPoint travel = CGPointMake(now.x - _start.x, now.y - _start.y);
  if (hypot(travel.x, travel.y) < AstryxBackSwipeSlop) return;
  UIScrollView *scrollView = _scrollView;
  BOOL rtl = [self isRTL];
  // A view that does not scroll horizontally always shows its leading edge (`AtLeadingEdge` then acts as `Always`).
  BOOL atLeadingEdge = scrollView == nil || AstryxAtLeadingEdge(scrollView, rtl, _root);
  switch (AstryxBackSwipeDecide(travel.x, travel.y, rtl, (int)_policy, atLeadingEdge, [self popCanBegin], _inEdgeStrip)) {
    case AstryxGateVertical:
      [self decide:@"vertical"];
      break;
    case AstryxGateEdge:
      // The scroll view under the finger lets the touch go, or its pan would begin first and win.
      [self releaseScrollViewsForPop];
      [self decide:@"edge"];
      break;
    case AstryxGatePop:
      [self releaseScrollViewsForPop];
      [self decide:@"pop"];
      break;
    case AstryxGateScroll:
      for (UIGestureRecognizer *pop in [self pops]) AstryxFailForThisTouch(pop);
      [self decide:@"scroll"];
      break;
  }
}

/**
 * The back swipe takes this touch: the scroll views under the finger let it go — the horizontal one, and the vertical
 * ones around it, whose pans may begin while the pop waits for this decision (a pager inside a vertical page did not pop
 * on a measured run while the same pager on a page without a large title did).
 */
- (void)releaseScrollViewsForPop
{
  if (_scrollView == nil) return;
  UIView *root = _root;
  for (UIView *view = _scrollView; view != nil && view != root.superview; view = view.superview) {
    if ([view isKindOfClass:UIScrollView.class]) AstryxFailForThisTouch(((UIScrollView *)view).panGestureRecognizer);
    if (view == root) break;
  }
  [self logRecognizersAround:_scrollView];
}

/** Debug log (only when debug logging is on): every recognizer from the touched scroll view up to the window. */
- (void)logRecognizersAround:(UIView *)view
{
  if (!os_log_type_enabled(AstryxBackSwipeLog(), OS_LOG_TYPE_DEBUG)) return;
  for (UIView *candidate = view; candidate != nil; candidate = candidate.superview) {
    for (UIGestureRecognizer *recognizer in candidate.gestureRecognizers) {
      os_log_debug(AstryxBackSwipeLog(), "gate sees %{public}@ on %{public}@: state %ld enabled %d", NSStringFromClass(recognizer.class),
                   NSStringFromClass(candidate.class), (long)recognizer.state, recognizer.enabled);
    }
  }
}

- (void)touchesEnded:(NSSet<UITouch *> *)touches withEvent:(UIEvent *)event
{
  [super touchesEnded:touches withEvent:event];
  if (self.state == UIGestureRecognizerStatePossible) [self decide:@"none"];
}

- (void)touchesCancelled:(NSSet<UITouch *> *)touches withEvent:(UIEvent *)event
{
  [super touchesCancelled:touches withEvent:event];
  if (self.state == UIGestureRecognizerStatePossible) [self decide:@"none"];
}

- (void)reset
{
  [super reset];
  _scrollView = nil;
  _inEdgeStrip = NO;
  _policy = AstryxBackSwipeAtLeadingEdge;
}

#pragma mark UIGestureRecognizerDelegate (the gate's own)

/** Finds the touch's horizontal scroll view before the touch begins (failure requirements are asked from here on). */
- (BOOL)gestureRecognizer:(UIGestureRecognizer *)gestureRecognizer shouldReceiveTouch:(UITouch *)touch
{
  _scrollView = [self horizontalScrollViewFrom:touch.view];
  return YES;
}

- (BOOL)gestureRecognizer:(UIGestureRecognizer *)gestureRecognizer shouldRecognizeSimultaneouslyWithGestureRecognizer:(UIGestureRecognizer *)other
{
  return YES;
}

/**
 * The pops and every horizontal scroll view's pan on this screen wait for the gate's decision. Not tied to the touched
 * scroll view: UIKit may ask before gestureRecognizer:shouldReceiveTouch: (measured: a right flick on a pager
 * at its leading edge saw the pop ask to begin before the gate decided). Where the touch has no horizontal scroll view
 * the gate fails in touchesBegan, so nothing waits.
 */
- (BOOL)gestureRecognizer:(UIGestureRecognizer *)gestureRecognizer shouldBeRequiredToFailByGestureRecognizer:(UIGestureRecognizer *)other
{
  if ([[self pops] containsObject:other]) return YES;
  UIView *view = other.view;
  return [view isKindOfClass:UIScrollView.class] && other == ((UIScrollView *)view).panGestureRecognizer &&
      AstryxScrollsHorizontally((UIScrollView *)view) && [view isDescendantOfView:_root];
}

@end
