// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxGestureOwnerView: a View with one pan recognizer (the owner recognizer) that never moves anything.
//
// The owner recognizer is a minimal pan recognizer (a UIGestureRecognizer subclass) that decides at a small slop
// (AstryxOwnerSlop), before the pop recognizers reach their own begin point. Measured on the iOS 27 simulator
// (react-native-screens 5.0.0-beta.1): making the pops wait for the owner kept them from beginning, but React's drag
// was still cut off after ~25 pt — with a plain UIPanGestureRecognizer and with this one alike — because the pop still
// reached its begin point and react-native-screens' delegate cancels React's touches there
// (gestureRecognizerShouldBegin: → cancelTouchesInParent) before UIKit applies the failure requirement. So when the
// owner begins it also takes the pops out of that touch (disable + re-enable fails a recognizer still in Possible;
// it rejoins from the next touch). With the pop disabled outright (gestureEnabled false) the same drag ran its full
// length, which isolates the cause to the pop path.
//
// Owner mode (default). The recognizer begins only when a drag's initial direction (past the slop) is one the props
// own, and fails otherwise. iOS 26+'s content-wide back swipe (interactiveContentPopGestureRecognizer) of every enclosing
// UINavigationController is made to wait for it to fail, so an owned drag keeps its touches and an unowned one pops as
// usual. The classic screen-edge back swipe (interactivePopGestureRecognizer) waits only for an `ownsEdge` owner (a
// control that can be dragged right at the screen edge: a Resizable handle, a Slider): otherwise the edge swipe wins, as
// UIKit lets it win over content (Mail's swipe rows; the platform's own drag-and-snap view, swipe row and zoomable pager
// do the same). They wait through our delegate: gestureRecognizer:shouldBeRequiredToFailByGestureRecognizer: answers YES
// for those recognizers. UIKit asks it per touch, so the relation exists only while this view is in the touch and
// disappears with the view; nothing is ever installed on a pop recognizer. (A retired `strategy: 'requireToFail'` probe
// made the pops wait with [pop requireGestureRecognizerToFail:owner], a relation UIKit cannot remove; the prop is now
// ignored.)
// releasesScroll mode (a frame around a horizontal scroller). The descendant scroller's pan waits for the recognizer
// (same delegate method), which never begins here: at the slop, a horizontal drag the props do NOT own (the scroller
// cannot scroll that way, e.g. a carousel at its leading edge dragged toward it) fails the scroller's pan for this
// touch (disable + re-enable), then the recognizer fails too. react-native-screens makes the pop wait for a
// horizontal scroller's pan; with that pan failed the pop takes the drag, as UIKit does at a scroller's edge. An owned
// direction just fails the recognizer and the scroller scrolls. (Measured: when the recognizer itself began instead,
// the scroller's pan failed but the pop did not start either.) The pop recognizers are not related to it in this mode.
// Inside the platform's own navigation stack the screen's back-swipe gate decides pop-or-scroll for every horizontal
// scroll view per touch (from the nearest `backGesture` declaration, which this frame carries), so there this mode
// stands aside: one arbiter, never two that disagree (AstryxIsUnderBackSwipeGate).
//
// backGesture: the frame's declaration (AstryxBackSwipe, or undeclared), read by AstryxDeclaredBackGesture.
//
// Inner owners (owner mode, owning something). Every enclosing pan — a scroll view's (a vertical Slider in a sheet's
// list), UIKit's own sheet drag (UISheetPresentationController's pan on its drop shadow view), the native interaction
// primitives' (drag-and-snap, swipe row, zoomable pager) — waits for the owner recognizer, through the same delegate
// method as the pops (asked per touch, no stored relation; the window's own recognizers and screen-edge pans excluded).
// The owner decides at AstryxOwnerSlop: a drag it owns begins it, and at that moment it fails the waiting pans still in
// Possible for this touch (failWaitingEnclosingPans), as UIKit keeps a tracking control's touch from a scroll view; a
// drag it does not own (a vertical drag on a horizontal Slider) fails it within those few points and the pans go on as
// before. Both halves are needed. Without the wait, UIKit's sheet pan begins at the first movement, before the owner
// decides. Without failing them, a waiting pan still tries to begin in the same touch event: UIKit then asks React
// Native's touch handler whether it recognizes alongside, and the handler cancels React's touches for any outside
// recognizer that cancels touches in view (RCTSurfaceTouchHandler), so the Slider lost its drag after ~10 pt in UIKit's
// sheet although the sheet never moved (logged: the sheet pan ended Failed, the handler's _cancelTouches ran). The primitives also ask
// AstryxInnerGestureOwnerClaims in gestureRecognizerShouldBegin: (the owner's state for this touch, or its rule while it
// is still deciding). An earlier attempt with permanent requireGestureRecognizerToFail: edges between the owner and the
// sheet's and list's pans read as flaky after a sheet drag only because the test's drags then started off the Slider's
// thumb, which the Slider never drags from (by design); it also stored one edge per pair.
//
// cancelsTouchesInView/delaysTouchesBegan/delaysTouchesEnded are NO and the recognizer recognizes simultaneously
// with everything, so React's touch handler still sees every touch. Simulator evidence only.
#import "AstryxGestureOwnerView.h"
#import "AstryxViewControllerBoundary.h"

#import <UIKit/UIGestureRecognizerSubclass.h>
#import <os/log.h>
#import <react/renderer/components/AstryxPlatformSpec/ComponentDescriptors.h>
#import <react/renderer/components/AstryxPlatformSpec/Props.h>
#import <react/renderer/components/AstryxPlatformSpec/RCTComponentViewHelpers.h>

using namespace facebook::react;

typedef NS_OPTIONS(NSUInteger, AstryxDirections) {
  AstryxDirectionLeft = 1 << 0,
  AstryxDirectionRight = 1 << 1,
  AstryxDirectionUp = 1 << 2,
  AstryxDirectionDown = 1 << 3,
};

static os_log_t AstryxGestureLog(void)
{
  static os_log_t log;
  static dispatch_once_t once;
  dispatch_once(&once, ^{
    log = os_log_create("org.astryx.platform", "gesture-owner");
  });
  return log;
}

/** Travel (points) after which the owner recognizer decides: above touch jitter, below the pop's own begin point. */
static const CGFloat AstryxOwnerSlop = 4;

static AstryxDirections AstryxDirectionOf(CGPoint translation)
{
  if (fabs(translation.x) >= fabs(translation.y)) return translation.x >= 0 ? AstryxDirectionRight : AstryxDirectionLeft;
  return translation.y >= 0 ? AstryxDirectionDown : AstryxDirectionUp;
}

/** Decides at AstryxOwnerSlop: `shouldOwn(direction)` begins it (then it follows the touch to the end) or fails it. */
@interface AstryxOwnerPanRecognizer : UIGestureRecognizer
@property (nonatomic, copy, nullable) BOOL (^shouldOwn)(AstryxDirections direction, CGPoint travel);
@end

@implementation AstryxOwnerPanRecognizer {
  CGPoint _start;
}

- (void)touchesBegan:(NSSet<UITouch *> *)touches withEvent:(UIEvent *)event
{
  [super touchesBegan:touches withEvent:event];
  if (touches.count != 1 || event.allTouches.count != 1) {
    self.state = UIGestureRecognizerStateFailed;
    return;
  }
  _start = [touches.anyObject locationInView:nil];
}

- (void)touchesMoved:(NSSet<UITouch *> *)touches withEvent:(UIEvent *)event
{
  [super touchesMoved:touches withEvent:event];
  CGPoint now = [touches.anyObject locationInView:nil];
  if (self.state != UIGestureRecognizerStatePossible) {
    if (self.state == UIGestureRecognizerStateBegan || self.state == UIGestureRecognizerStateChanged) {
      self.state = UIGestureRecognizerStateChanged;
    }
    return;
  }
  CGPoint travel = CGPointMake(now.x - _start.x, now.y - _start.y);
  if (hypot(travel.x, travel.y) < AstryxOwnerSlop) return;
  BOOL own = self.shouldOwn != nil && self.shouldOwn(AstryxDirectionOf(travel), travel);
  self.state = own ? UIGestureRecognizerStateBegan : UIGestureRecognizerStateFailed;
}

- (void)touchesEnded:(NSSet<UITouch *> *)touches withEvent:(UIEvent *)event
{
  [super touchesEnded:touches withEvent:event];
  BOOL active = self.state == UIGestureRecognizerStateBegan || self.state == UIGestureRecognizerStateChanged;
  self.state = active ? UIGestureRecognizerStateEnded : UIGestureRecognizerStateFailed;
}

- (void)touchesCancelled:(NSSet<UITouch *> *)touches withEvent:(UIEvent *)event
{
  [super touchesCancelled:touches withEvent:event];
  BOOL active = self.state == UIGestureRecognizerStateBegan || self.state == UIGestureRecognizerStateChanged;
  self.state = active ? UIGestureRecognizerStateCancelled : UIGestureRecognizerStateFailed;
}

@end

@interface AstryxGestureOwnerView () <UIGestureRecognizerDelegate>
- (BOOL)claimsTranslation:(CGPoint)translation;
@property (nonatomic, readonly) NSInteger declaredBackGesture;
@end

@implementation AstryxGestureOwnerView {
  AstryxOwnerPanRecognizer *_owner;
  AstryxDirections _owns;
  BOOL _releasesScroll;
  BOOL _ownsEdge;
  NSInteger _backGesture; // AstryxBackSwipe, or AstryxBackSwipeUndeclared
  NSHashTable<UIGestureRecognizer *> *_pops; // the enclosing navigation controllers' back-swipe recognizers (weak)
  NSHashTable<UIGestureRecognizer *> *_edgePops; // the screen-edge ones among them (weak)
}

+ (ComponentDescriptorProvider)componentDescriptorProvider
{
  return concreteComponentDescriptorProvider<AstryxGestureOwnerViewComponentDescriptor>();
}

- (instancetype)initWithFrame:(CGRect)frame
{
  if (self = [super initWithFrame:frame]) {
    static const auto defaultProps = std::make_shared<const AstryxGestureOwnerViewProps>();
    _props = defaultProps;
    _pops = [NSHashTable weakObjectsHashTable];
    _edgePops = [NSHashTable weakObjectsHashTable];
    _backGesture = AstryxBackSwipeUndeclared;
    _owner = [[AstryxOwnerPanRecognizer alloc] initWithTarget:nil action:nil];
    _owner.name = @"AstryxGestureOwner";
    _owner.cancelsTouchesInView = NO;
    _owner.delaysTouchesBegan = NO;
    _owner.delaysTouchesEnded = NO;
    _owner.enabled = NO;
    _owner.delegate = self;
    __weak AstryxGestureOwnerView *weakSelf = self;
    _owner.shouldOwn = ^BOOL(AstryxDirections direction, CGPoint travel) {
      return [weakSelf shouldOwn:direction travel:travel];
    };
    [self addGestureRecognizer:_owner];
  }
  return self;
}

- (void)updateProps:(const Props::Shared &)props oldProps:(const Props::Shared &)oldProps
{
  const auto &next = *std::static_pointer_cast<const AstryxGestureOwnerViewProps>(props);
  AstryxDirections owns = 0;
  if (next.ownsLeft) owns |= AstryxDirectionLeft;
  if (next.ownsRight) owns |= AstryxDirectionRight;
  if (next.ownsUp) owns |= AstryxDirectionUp;
  if (next.ownsDown) owns |= AstryxDirectionDown;
  // `strategy` is ignored: the pops always wait through the delegate (the file comment).
  BOOL modeChanged = next.releasesScroll != _releasesScroll || next.ownsEdge != _ownsEdge;
  _owns = owns;
  _ownsEdge = next.ownsEdge;
  _releasesScroll = next.releasesScroll;
  switch (next.backGesture) {
    case AstryxGestureOwnerViewBackGesture::Always:
      _backGesture = AstryxBackSwipeAlways;
      break;
    case AstryxGestureOwnerViewBackGesture::AtLeadingEdge:
      _backGesture = AstryxBackSwipeAtLeadingEdge;
      break;
    case AstryxGestureOwnerViewBackGesture::Never:
      _backGesture = AstryxBackSwipeNever;
      break;
    default:
      _backGesture = AstryxBackSwipeUndeclared;
      break;
  }
  // Owning nothing in owner mode: the recognizer sits out (a disabled recognizer takes no part in any touch).
  BOOL enabled = _releasesScroll || _owns != 0;
  if (_owner.enabled != enabled) _owner.enabled = enabled;
  if (modeChanged && self.window) [self attachToNavigation];
  [super updateProps:props oldProps:oldProps];
}

- (void)didMoveToWindow
{
  [super didMoveToWindow];
  if (self.window) {
    [self attachToNavigation];
  } else {
    [self detachFromNavigation];
  }
}

- (void)prepareForRecycle
{
  [super prepareForRecycle];
  [self detachFromNavigation];
  _owns = 0;
  _releasesScroll = NO;
  _ownsEdge = NO;
  _backGesture = AstryxBackSwipeUndeclared;
  _owner.enabled = NO;
}

#pragma mark - Navigation controllers

- (nullable UIViewController *)enclosingViewController
{
  return AstryxEnclosingViewController(self);
}

/** Collects the back-swipe recognizers of every enclosing navigation controller (react-native-screens'
 * RNSNavigationController is a UINavigationController). Nothing is installed on them. The walk stops at a
 * view-controller boundary: an owner inside a namespaced runtime never relates itself to the app's back swipes. */
- (void)attachToNavigation
{
  [self detachFromNavigation];
  for (UIViewController *controller = [self enclosingViewController]; controller; controller = AstryxParentControllerWithinBoundary(controller)) {
    if (![controller isKindOfClass:[UINavigationController class]]) continue;
    UINavigationController *navigation = (UINavigationController *)controller;
    [self addPop:navigation.interactivePopGestureRecognizer edge:YES];
#if defined(__IPHONE_26_0) && __IPHONE_OS_VERSION_MAX_ALLOWED >= __IPHONE_26_0
    if (@available(iOS 26.0, *)) {
      if ([navigation respondsToSelector:@selector(interactiveContentPopGestureRecognizer)]) {
        [self addPop:navigation.interactiveContentPopGestureRecognizer edge:NO];
      }
    }
#endif
  }
}

- (void)addPop:(nullable UIGestureRecognizer *)pop edge:(BOOL)edge
{
  if (!pop || [_pops containsObject:pop]) return;
  [_pops addObject:pop];
  if (edge) [_edgePops addObject:pop];
}

/** Whether a back-swipe recognizer waits for this owner: the content-wide one always, the screen-edge one only for an
 * `ownsEdge` owner (UIKit's rule: the edge swipe wins over content). */
- (BOOL)popWaits:(UIGestureRecognizer *)pop
{
  return _ownsEdge || ![_edgePops containsObject:pop];
}

- (void)detachFromNavigation
{
  [_pops removeAllObjects];
  [_edgePops removeAllObjects];
}

#pragma mark - UIGestureRecognizerDelegate

- (BOOL)shouldOwn:(AstryxDirections)direction travel:(CGPoint)travel
{
  BOOL horizontal = (direction & (AstryxDirectionLeft | AstryxDirectionRight)) != 0;
  BOOL begin = _releasesScroll ? (horizontal && (_owns & direction) == 0) : (_owns & direction) != 0;
  os_log_debug(AstryxGestureLog(), "%{public}s dx=%.1f dy=%.1f direction=%lu owns=%lu -> %{public}s",
               _releasesScroll ? "scroller" : "owner", travel.x, travel.y, (unsigned long)direction, (unsigned long)_owns,
               _releasesScroll ? (begin ? "release to pop" : "scroll") : (begin ? "own" : "pass"));
  if (_releasesScroll) {
    // Inside the platform's stack the screen's gate decides (the file comment): nothing to release here.
    if (begin && AstryxIsUnderBackSwipeGate(self)) return NO;
    // Release mode never begins (a recognized recognizer of ours kept the pop from starting on the iOS 27 simulator):
    // it fails the descendant scrollers' pans for this touch, then fails itself, and the pop sees both fail.
    if (begin) [self failScrollPansIn:self];
    return NO;
  }
  if (begin) {
    [self failPendingPops];
    [self failWaitingEnclosingPans];
  }
  return begin;
}

/**
 * Fails, for the current touch, the enclosing pans waiting on the owner recognizer (isEnclosingPan) that are still in
 * Possible, the moment the owner begins. The failure requirement alone keeps them from beginning, but not from trying:
 * UIKit's sheet pan moves to Began at the same touch event, and while it is held for the owner UIKit asks the other
 * recognizers whether they recognize with it — React Native's touch handler answers by cancelling React's touches
 * (RCTSurfaceTouchHandler gestureRecognizer:shouldRecognizeSimultaneouslyWithGestureRecognizer: → _cancelTouches, for an
 * outside recognizer that cancels touches in view), so the Slider lost its drag although the sheet never moved. A pan
 * failed here never tries (disable + re-enable fails a recognizer still in Possible; it rejoins from the next touch).
 */
- (void)failWaitingEnclosingPans
{
  for (UIView *view = self.superview; view != nil && ![view isKindOfClass:[UIWindow class]]; view = view.superview) {
    for (UIGestureRecognizer *recognizer in view.gestureRecognizers) {
      if (!recognizer.enabled || recognizer.state != UIGestureRecognizerStatePossible || ![self isEnclosingPan:recognizer]) continue;
      os_log_debug(AstryxGestureLog(), "owner fails %{public}@ on %{public}@ for this touch", NSStringFromClass(recognizer.class), NSStringFromClass(view.class));
      recognizer.enabled = NO;
      recognizer.enabled = YES;
    }
  }
}

- (NSInteger)declaredBackGesture
{
  return _backGesture;
}

/** Whether this view (owner mode) claims a drag that has moved by `translation` for the current touch. */
- (BOOL)claimsTranslation:(CGPoint)translation
{
  if (_releasesScroll || _owns == 0 || !_owner.enabled) return NO;
  switch (_owner.state) {
    case UIGestureRecognizerStateBegan:
    case UIGestureRecognizerStateChanged:
      return YES;
    case UIGestureRecognizerStatePossible:
      // Still deciding (the asking recognizer saw the movement first): the same rule the owner will apply.
      return (_owns & AstryxDirectionOf(translation)) != 0;
    default:
      return NO;
  }
}

/** Fails, for the current touch, the pan of each UIScrollView in this subtree (not looking inside a scroller). */
- (void)failScrollPansIn:(UIView *)view
{
  for (UIView *subview in view.subviews) {
    if ([subview isKindOfClass:[UIScrollView class]]) {
      UIPanGestureRecognizer *pan = ((UIScrollView *)subview).panGestureRecognizer;
      if (pan.enabled && pan.state == UIGestureRecognizerStatePossible) {
        pan.enabled = NO;
        pan.enabled = YES;
      }
    } else {
      [self failScrollPansIn:subview];
    }
  }
}

/** Takes the pop recognizers out of this touch (disable/enable fails a recognizer still in Possible; a recognizer
 * re-enabled mid-touch does not rejoin that touch). The failure requirement alone kept the pop from beginning, but on
 * the iOS 27 simulator the pop still reached its begin point and react-native-screens' delegate cancelled React's
 * touches there (gestureRecognizerShouldBegin: → cancelTouchesInParent) before UIKit applied the requirement. */
- (void)failPendingPops
{
  for (UIGestureRecognizer *pop in _pops) {
    if (pop.state != UIGestureRecognizerStatePossible || !pop.enabled || ![self popWaits:pop]) continue;
    pop.enabled = NO;
    pop.enabled = YES;
  }
}

- (BOOL)gestureRecognizer:(UIGestureRecognizer *)gestureRecognizer
    shouldRecognizeSimultaneouslyWithGestureRecognizer:(UIGestureRecognizer *)otherGestureRecognizer
{
  return gestureRecognizer == _owner;
}

- (BOOL)gestureRecognizer:(UIGestureRecognizer *)gestureRecognizer
    shouldBeRequiredToFailByGestureRecognizer:(UIGestureRecognizer *)otherGestureRecognizer
{
  if (gestureRecognizer != _owner) return NO;
  if (_releasesScroll) {
    UIView *view = otherGestureRecognizer.view;
    if (AstryxIsUnderBackSwipeGate(self)) return NO;
    return [view isKindOfClass:[UIScrollView class]] && ((UIScrollView *)view).panGestureRecognizer == otherGestureRecognizer &&
        [view isDescendantOfView:self];
  }
  if ([_pops containsObject:otherGestureRecognizer]) return [self popWaits:otherGestureRecognizer];
  return [self isEnclosingPan:otherGestureRecognizer];
}

/** A pan between this view and its window (owner mode, owning something): it waits for the owner recognizer, which
 * decides at AstryxOwnerSlop — failing fast for a drag it does not own, beginning (and so failing the pan) for one it does.
 * Asked per touch (no stored relation). The window's own recognizers and screen-edge pans are left alone. */
- (BOOL)isEnclosingPan:(UIGestureRecognizer *)other
{
  if (_releasesScroll || _owns == 0) return NO;
  if (![other isKindOfClass:[UIPanGestureRecognizer class]] || [other isKindOfClass:[UIScreenEdgePanGestureRecognizer class]]) return NO;
  UIView *view = other.view;
  if (view == nil || view == self || [view isKindOfClass:[UIWindow class]] || ![self isDescendantOfView:view]) return NO;
  return YES;
}

@end

BOOL AstryxInnerGestureOwnerClaims(UIView *touched, UIView *container, CGPoint translation)
{
  if (touched == nil || ![touched isDescendantOfView:container]) return NO;
  for (UIView *view = touched; view != nil && view != container; view = view.superview) {
    if ([view isKindOfClass:[AstryxGestureOwnerView class]] && [(AstryxGestureOwnerView *)view claimsTranslation:translation]) {
      os_log_debug(AstryxGestureLog(), "inner owner keeps dx=%.1f dy=%.1f from %{public}@", translation.x, translation.y, NSStringFromClass(container.class));
      return YES;
    }
  }
  return NO;
}

NSString *const AstryxBackSwipeGateName = @"AstryxBackSwipeGate";

NSInteger AstryxDeclaredBackGesture(UIView *touched, UIView *container)
{
  if (touched == nil || ![touched isDescendantOfView:container]) return AstryxBackSwipeUndeclared;
  for (UIView *view = touched; view != nil; view = view.superview) {
    if ([view isKindOfClass:[AstryxGestureOwnerView class]]) {
      NSInteger declared = ((AstryxGestureOwnerView *)view).declaredBackGesture;
      if (declared != AstryxBackSwipeUndeclared) return declared;
    }
    if (view == container) break;
  }
  return AstryxBackSwipeUndeclared;
}

BOOL AstryxIsUnderBackSwipeGate(UIView *view)
{
  for (UIView *candidate = view; candidate != nil && ![candidate isKindOfClass:[UIWindow class]]; candidate = candidate.superview) {
    for (UIGestureRecognizer *recognizer in candidate.gestureRecognizers) {
      if (recognizer.enabled && [recognizer.name isEqualToString:AstryxBackSwipeGateName]) return YES;
    }
  }
  return NO;
}
