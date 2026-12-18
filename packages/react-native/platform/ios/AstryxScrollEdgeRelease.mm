// Copyright (c) Meta Platforms, Inc. and affiliates.

#import "AstryxScrollEdgeRelease.h"
#import "AstryxViewControllerBoundary.h"

#import "AstryxGestureOwnerClaims.h"

#import <UIKit/UIGestureRecognizerSubclass.h>
#import <objc/runtime.h>

/** Travel (points) after which the recognizer decides: above touch jitter, below a scroll view pan's begin point. */
static const CGFloat AstryxEdgeReleaseSlop = 4;

/**
 * Whether `delegate` is the app's own (react-native-screens' screen stack, or another host's), not one of UIKit's: a
 * system framework class, or a UI-/_UI-prefixed one. UIKit's private delegate is never queried outside UIKit's own
 * dispatch (unverified there; hosts on older react-native-screens may leave it in place).
 */
static BOOL AstryxIsAppDelegate(id _Nullable delegate)
{
  if (delegate == nil) return NO;
  Class cls = object_getClass(delegate);
  NSString *name = NSStringFromClass(cls);
  if ([name hasPrefix:@"UI"] || [name hasPrefix:@"_UI"]) return NO;
  NSString *bundle = [NSBundle bundleForClass:cls].bundlePath ?: @"";
  return ![bundle containsString:@"/System/Library/"];
}

BOOL AstryxContentPopCanBegin(UIView *view, UITouch *_Nullable touch)
{
#if defined(__IPHONE_26_0) && __IPHONE_OS_VERSION_MAX_ALLOWED >= __IPHONE_26_0
  if (@available(iOS 26.0, *)) {
    // A view-controller boundary (a namespaced runtime's edge) ends the walk: content inside never yields to a back
    // swipe outside it (the boundary's own shield decides between the project's pops and the app's).
    for (UIResponder *responder = view.nextResponder; responder; responder = responder.nextResponder) {
      if (AstryxResponderIsViewControllerBoundary(responder)) break;
      if (![responder isKindOfClass:UINavigationController.class]) continue;
      UINavigationController *navigation = (UINavigationController *)responder;
      // The platform's stack host answers for its own pops (no delegate query).
      if ([navigation conformsToProtocol:@protocol(AstryxPopGestureOwner)]) {
        return [(id<AstryxPopGestureOwner>)navigation astryx_contentPopWouldBeginForTouch:touch];
      }
      if (![navigation respondsToSelector:@selector(interactiveContentPopGestureRecognizer)]) continue;
      UIGestureRecognizer *pop = navigation.interactiveContentPopGestureRecognizer;
      if (pop == nil || !pop.enabled || navigation.viewControllers.count <= 1) continue;
      // The delegate's own refusal (react-native-screens: gestureEnabled false, a modal, full-screen swipe off), asked
      // through its touch filter only (side-effect free there; its should-begin method is not), and only when the
      // delegate is the app's own, never UIKit's.
      id<UIGestureRecognizerDelegate> delegate = pop.delegate;
      if (touch != nil && AstryxIsAppDelegate(delegate) && [delegate respondsToSelector:@selector(gestureRecognizer:shouldReceiveTouch:)] &&
          ![delegate gestureRecognizer:pop shouldReceiveTouch:touch]) {
        return NO;
      }
      return YES;
    }
  }
#endif
  return NO;
}

BOOL AstryxScrollAtLeadingEdge(UIScrollView *scrollView, BOOL rtl)
{
  UIEdgeInsets inset = scrollView.adjustedContentInset;
  CGFloat x = scrollView.contentOffset.x;
  // Read in the scroll view's own drawn direction: a scroll view drawn mirrored (React Native's Fabric scroll view under
  // right-to-left) has its leading edge at offset 0, as an unmirrored one under left-to-right. Native UIKit scroll views
  // (web, PDF) are not mirrored. Same rule as the stack's back-swipe gate.
  UIView *space = scrollView.window;
  BOOL mirrored = space != nil && [scrollView convertPoint:CGPointMake(1, 0) toView:space].x < [scrollView convertPoint:CGPointZero toView:space].x;
  if (rtl == mirrored) return x <= -inset.left + 0.5;
  CGFloat end = scrollView.contentSize.width - scrollView.bounds.size.width + inset.right;
  return x >= MAX(-inset.left, end) - 0.5;
}

BOOL AstryxScrollReleasesToPop(UIScrollView *scrollView, CGPoint travel, BOOL rtl)
{
  BOOL horizontal = fabs(travel.x) > fabs(travel.y);
  BOOL trailing = travel.x * (rtl ? -1 : 1) > 0;
  return horizontal && trailing && AstryxScrollAtLeadingEdge(scrollView, rtl);
}

/** Decides at AstryxEdgeReleaseSlop (calls `decide` once with the travel), and always fails. */
@interface AstryxEdgeReleaseRecognizer : UIGestureRecognizer
@property (nonatomic, copy, nullable) void (^decide)(CGPoint travel, UITouch *touch);
@property (nonatomic, copy, nullable) void (^down)(void);
@end

@implementation AstryxEdgeReleaseRecognizer {
  CGPoint _start;
}

- (instancetype)initWithTarget:(id)target action:(SEL)action
{
  if (self = [super initWithTarget:target action:action]) {
    self.cancelsTouchesInView = NO;
    self.delaysTouchesBegan = NO;
    self.delaysTouchesEnded = NO;
  }
  return self;
}

- (void)touchesBegan:(NSSet<UITouch *> *)touches withEvent:(UIEvent *)event
{
  [super touchesBegan:touches withEvent:event];
  if (self.down) self.down();
  if (touches.count != 1 || event.allTouches.count != 1) {
    self.state = UIGestureRecognizerStateFailed;
    return;
  }
  _start = [touches.anyObject locationInView:nil];
}

- (void)touchesMoved:(NSSet<UITouch *> *)touches withEvent:(UIEvent *)event
{
  [super touchesMoved:touches withEvent:event];
  if (self.state != UIGestureRecognizerStatePossible) return;
  CGPoint now = [touches.anyObject locationInView:nil];
  CGPoint travel = CGPointMake(now.x - _start.x, now.y - _start.y);
  if (hypot(travel.x, travel.y) < AstryxEdgeReleaseSlop) return;
  if (self.decide) self.decide(travel, touches.anyObject);
  self.state = UIGestureRecognizerStateFailed;
}

- (void)touchesEnded:(NSSet<UITouch *> *)touches withEvent:(UIEvent *)event
{
  [super touchesEnded:touches withEvent:event];
  self.state = UIGestureRecognizerStateFailed;
}

- (void)touchesCancelled:(NSSet<UITouch *> *)touches withEvent:(UIEvent *)event
{
  [super touchesCancelled:touches withEvent:event];
  self.state = UIGestureRecognizerStateFailed;
}

@end

@interface AstryxScrollEdgeRelease () <UIGestureRecognizerDelegate>
@end

@implementation AstryxScrollEdgeRelease {
  __weak UIView *_host;
  UIScrollView *_Nullable (^_scrollView)(void);
  AstryxEdgeReleaseRecognizer *_recognizer;
  __weak UIGestureRecognizer *_related; // the scroll view pan made to wait for the recognizer
}

- (instancetype)initWithHost:(UIView *)host scrollView:(UIScrollView *_Nullable (^)(void))scrollView
{
  if (self = [super init]) {
    _host = host;
    _scrollView = [scrollView copy];
    _recognizer = [[AstryxEdgeReleaseRecognizer alloc] initWithTarget:nil action:nil];
    _recognizer.delegate = self;
    __weak AstryxScrollEdgeRelease *weakSelf = self;
    _recognizer.decide = ^(CGPoint travel, UITouch *touch) {
      [weakSelf decide:travel touch:touch];
    };
    _recognizer.down = ^{
      [weakSelf relate];
    };
    [host addGestureRecognizer:_recognizer];
    _enabled = YES;
  }
  return self;
}

- (void)setEnabled:(BOOL)enabled
{
  _enabled = enabled;
  _recognizer.enabled = enabled;
}

/**
 * Makes the scroll view's pan wait for the recognizer with a stored relation (requireGestureRecognizerToFail:). The
 * delegate form (gestureRecognizer:shouldBeRequiredToFailByGestureRecognizer:) alone was not honoured for WKScrollView
 * and PDFScrollView on the iOS 26.2 simulator: on a fresh page the pan reached Began in the same touch event the
 * recognizer decided in, so the content pop (which waits for that pan) never started. The stored relation costs the pan
 * at most the recognizer's first move (it always fails there, or when the touch ends).
 */
- (void)relate
{
  UIScrollView *scrollView = _scrollView ? _scrollView() : nil;
  UIGestureRecognizer *pan = scrollView.panGestureRecognizer;
  if (pan == nil || pan == _related) return;
  [pan requireGestureRecognizerToFail:_recognizer];
  _related = pan;
}

- (void)decide:(CGPoint)travel touch:(UITouch *)touch
{
  UIView *host = _host;
  UIScrollView *scrollView = _scrollView ? _scrollView() : nil;
  if (host == nil || scrollView == nil) return;
  // A view that declares `backGesture: 'never'` keeps its drags: nothing to release (the platform stack's gate then fails
  // the pops for this touch). Web and PDF scroll views scroll both ways, which the gate leaves to this helper otherwise.
  UIWindow *window = host.window;
  if (window != nil && AstryxDeclaredBackGesture(scrollView, window) == AstryxBackSwipeNever) return;
  BOOL rtl = host.effectiveUserInterfaceLayoutDirection == UIUserInterfaceLayoutDirectionRightToLeft;
  if (!AstryxScrollReleasesToPop(scrollView, travel, rtl) || !AstryxContentPopCanBegin(host, touch)) return;
  UIGestureRecognizer *pan = scrollView.panGestureRecognizer;
  // Possible: failed for this touch, so the waiting pop takes the drag. Already begun (a relation made too late for this
  // touch): cancelled, which ends it without scrolling (the view shows its leading edge), as a pop that began proceeds.
  if (pan.enabled && (pan.state == UIGestureRecognizerStatePossible || pan.state == UIGestureRecognizerStateBegan || pan.state == UIGestureRecognizerStateChanged)) {
    pan.enabled = NO;
    pan.enabled = YES;
  }
}

#pragma mark UIGestureRecognizerDelegate

- (BOOL)gestureRecognizer:(UIGestureRecognizer *)gestureRecognizer shouldRecognizeSimultaneouslyWithGestureRecognizer:(UIGestureRecognizer *)other
{
  return YES;
}

- (BOOL)gestureRecognizer:(UIGestureRecognizer *)gestureRecognizer shouldBeRequiredToFailByGestureRecognizer:(UIGestureRecognizer *)other
{
  // The inner scroll view's pan waits for the decision (a few points, before its own begin point).
  UIScrollView *scrollView = _scrollView ? _scrollView() : nil;
  return scrollView != nil && other == scrollView.panGestureRecognizer;
}

@end
