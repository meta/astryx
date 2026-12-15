// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxSwipeRow: the native swipe row behind the library's `gestures` engine (study
// docs/research/native-vs-js-tradeoff-2026-11-06.md section 6, based on its AstryxDragView prototype).
//
// - Children: the component's panels and row (it draws none of them). The view itself stays put; it owns the row's
//   offset (pt, + right) and emits it every frame for Animated's native driver (AstryxSwipeEmitFrame), so the row and
//   its panels move with no frame crossing to JavaScript. JavaScript hears the milestones: onSwipeBegin {side},
//   onSwipeThreshold {armed}, onSwipeSettle {index}, onSwipeCommit {side}.
// - Gesture: a UIPanGestureRecognizer whose start is gated on the axis (more horizontal than vertical, toward a side
//   with a panel, or either way while the row is open or moving; UIKit's pan hysteresis is the axis lock here, the
//   `axisLock` prop is Android's); every enclosing pan (a scroll view's, iOS 26+'s full-width back swipe) waits for it
//   to fail, so a vertical drag stays the list's and a drag toward a side without entries still goes back. The
//   screen-edge back swipe wins over it: the classic edge recognizer is waited for, and a back-direction drag that starts
//   in the leading edge strip (AstryxSwipeRowRules.h) is refused while the stack can pop, open or closed, because iOS 26
//   drives the edge swipe with the full-width pop, which waits for the row. When it starts it cancels React
//   Native's touch (the row's press does not fire). The release follows the library's numbers (props): fire past the
//   commit point or on a fling, rest open past the rest fraction (`reveal`), else close; travel past the commit point
//   is resisted. The settle is a critically damped, clamped spring that starts from the release velocity; a fire
//   slides the row out (ease-out over slideOutMs) and then emits onSwipeCommit.
// - Interruptible: a touch-down stops a settle where the row is (a recognizer that only watches touches); a drag then
//   continues from there, and a touch that ends without a drag resumes the settle.
// - Reduce Motion (the prop, or the system setting): every settle and slide is a jump. RTL (prop): the panels and
//   directions mirror (leading is uncovered by a drag toward the inline end).
// - snapTo(index): 0 closed, 1 leading open, 2 trailing open, 3/4 out past the inline-end/start edge; then onSwipeSettle.
// a11y-alternative: React Native's accessibilityActions prop — this RCTViewComponentView builds the VoiceOver custom actions
// from it, so the library component passes the actions that run what the gesture runs (docs/architecture/gesture-accessibility.md).
// - Per side (revision 2, `leadingDrag` / `trailingDrag`): `panel` (above), `none` — a closed row's drag toward the side
//   fails the pan, so the enclosing gesture (iOS 26's full-width back swipe) has it; snapTo still opens the side and a
//   row open on it still drags closed — or `hold` — the pan is taken without a panel and the row stays put, so no
//   enclosing pan begins. A component maps its back-gesture contract onto the leading side (the back direction).
#import "AstryxSwipeRow.h"
#import <AstryxPlatform/AstryxViewControllerBoundary.h>
#import "AstryxSwipeRowRules.h"
#import <AstryxPlatform/AstryxGestureOwnerClaims.h>
#import <AstryxPlatform/AstryxScrollEdgeRelease.h>

#import <React/RCTConversions.h>
#import <React/RCTEventDispatcherProtocol.h>
#import <UIKit/UIGestureRecognizerSubclass.h>
#import <react/featureflags/ReactNativeFeatureFlags.h>
#import <react/renderer/components/AstryxPlatformSpec/ComponentDescriptors.h>
#import <react/renderer/components/AstryxPlatformSpec/EventEmitters.h>
#import <react/renderer/components/AstryxPlatformSpec/Props.h>
#import <react/renderer/components/AstryxPlatformSpec/RCTComponentViewHelpers.h>

#import "AstryxSpring.h"
#import "AstryxSpringDriver.h"

using namespace facebook::react;

#pragma mark - Frame delivery (the one place the legacy route lives)

/** The frame event Animated's default native driver observes: [viewTag, "topSwipeFrame", {offset}]. */
@interface AstryxSwipeFrameEvent : NSObject <RCTEvent>
- (instancetype)initWithTag:(NSNumber *)tag offset:(CGFloat)offset;
@end

@implementation AstryxSwipeFrameEvent {
  NSDictionary *_body;
}
@synthesize viewTag = _viewTag;
@synthesize eventName = _eventName;

- (instancetype)initWithTag:(NSNumber *)tag offset:(CGFloat)offset
{
  if (self = [super init]) {
    _viewTag = tag;
    _eventName = @"onSwipeFrame";
    _body = @{@"offset" : @(offset)};
  }
  return self;
}

- (BOOL)canCoalesce
{
  return NO;
}

+ (NSString *)moduleDotMethod
{
  return @"RCTEventEmitter.receiveEvent";
}

- (NSArray *)arguments
{
  return @[ _viewTag, RCTNormalizeInputEventName(_eventName), _body ];
}
@end

/**
 * Hands one frame of the row's offset to Animated's native driver. React Native 0.88's default Animated backend
 * (RCTNativeAnimatedTurboModule) observes only the legacy RCTEventDispatcher, never Fabric's C++ events, so the frame is
 * posted through RCTNotifyEventDispatcherObserversOfEvent_DEPRECATED: the route Fabric's ScrollView uses for
 * `onScroll` with the native driver. RCTEventDispatcher only notifies its observers for it, so nothing reaches
 * JavaScript. Once the C++ Animated backend is on (cxxNativeAnimatedEnabled and, on iOS, useSharedAnimatedBackend),
 * its UIManager listener takes any Fabric event, so the frame goes out as the view's direct event instead.
 */
static void AstryxSwipeEmitFrame(UIView *view, const std::shared_ptr<const AstryxSwipeRowEventEmitter> &emitter, CGFloat offset)
{
  if (ReactNativeFeatureFlags::cxxNativeAnimatedEnabled() && ReactNativeFeatureFlags::useSharedAnimatedBackend()) {
    if (emitter) emitter->onSwipeFrame(AstryxSwipeRowEventEmitter::OnSwipeFrame{.offset = offset});
    return;
  }
  AstryxSwipeFrameEvent *event = [[AstryxSwipeFrameEvent alloc] initWithTag:@(view.tag) offset:offset];
  [[NSNotificationCenter defaultCenter] postNotificationName:RCTNotifyEventDispatcherObserversOfEvent_DEPRECATED
                                                      object:nil
                                                    userInfo:@{@"event" : event}];
}

#pragma mark - Touch-down watcher

/** Reports a touch's start and end on the row and never recognizes, so it takes nothing from anyone. */
@interface AstryxTouchWatcher : UIGestureRecognizer
@property (nonatomic, copy) void (^onDown)(void);
@property (nonatomic, copy) void (^onUp)(void);
@end

@implementation AstryxTouchWatcher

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
  if (self.onDown) self.onDown();
}

- (void)touchesEnded:(NSSet<UITouch *> *)touches withEvent:(UIEvent *)event
{
  if (self.onUp) self.onUp();
  self.state = UIGestureRecognizerStateFailed;
}

- (void)touchesCancelled:(NSSet<UITouch *> *)touches withEvent:(UIEvent *)event
{
  if (self.onUp) self.onUp();
  self.state = UIGestureRecognizerStateFailed;
}

- (BOOL)canPreventGestureRecognizer:(UIGestureRecognizer *)preventedGestureRecognizer
{
  return NO;
}

- (BOOL)canBePreventedByGestureRecognizer:(UIGestureRecognizer *)preventingGestureRecognizer
{
  return NO;
}

@end

#pragma mark - The row

typedef NS_ENUM(NSInteger, AstryxSwipeMotion) { AstryxSwipeMotionNone, AstryxSwipeMotionSpring, AstryxSwipeMotionSlide };

static const NSInteger kClosed = 0, kLeading = 1, kTrailing = 2, kLeadingOut = 3, kTrailingOut = 4;

@interface AstryxSwipeRow () <RCTAstryxSwipeRowViewProtocol, UIGestureRecognizerDelegate>
@end

@implementation AstryxSwipeRow {
  UIPanGestureRecognizer *_pan;
  __weak UIView *_touchView; // the view the current touch hit (inner gesture owners are asked about it)
  __weak UITouch *_panTouch; // the current touch (the enclosing stack is asked whether its pop would begin for it)
  AstryxTouchWatcher *_watcher;
  AstryxSpringDriver *_driver;
  // Props.
  CGFloat _leadingWidth, _trailingWidth, _axisLock, _commitPastPanel, _commitFraction, _restFraction, _resistance;
  CGFloat _flingVelocity, _flingMin, _slideOutOvershoot, _slideOutMs, _stiffness, _damping, _mass;
  BOOL _reveal, _rtl, _reduceMotionProp, _enabled;
  AstryxSwipeRowLeadingDrag _leadingDrag;
  AstryxSwipeRowTrailingDrag _trailingDrag;
  // State: the row's offset and velocity (pt, pt/s), the drag (side, base, raw travel, armed), the settle.
  CGFloat _offset, _velocity;
  BOOL _leadingSide;
  CGFloat _base, _raw;
  BOOL _armed;
  AstryxSwipeMotion _motion;
  CGFloat _target, _slideFrom;
  CFTimeInterval _slideStart;
  NSInteger _targetIndex;
  BOOL _commitAfterSlide;
  NSInteger _restIndex;
  BOOL _interrupted;
}

+ (ComponentDescriptorProvider)componentDescriptorProvider
{
  return concreteComponentDescriptorProvider<AstryxSwipeRowComponentDescriptor>();
}

+ (BOOL)shouldBeRecycled
{
  // Not recycled: the row's offset, velocity, rest index and a settle in flight on the display link are per instance;
  // a recycled view could show another row's open state. Each mount is a fresh view (AstryxViewRecyclingTests).
  return NO;
}

- (instancetype)initWithFrame:(CGRect)frame
{
  if (self = [super initWithFrame:frame]) {
    static const auto defaultProps = std::make_shared<const AstryxSwipeRowProps>();
    _props = defaultProps;
    _enabled = YES;
    _reveal = YES;
    _restIndex = kClosed;
    _pan = [[UIPanGestureRecognizer alloc] initWithTarget:self action:@selector(onPan:)];
    _pan.delegate = self;
    _pan.maximumNumberOfTouches = 1;
    [self addGestureRecognizer:_pan];
    __weak __typeof(self) weakSelf = self;
    _watcher = [[AstryxTouchWatcher alloc] initWithTarget:nil action:nil];
    _watcher.delegate = self;
    _watcher.onDown = ^{
      [weakSelf touchDown];
    };
    _watcher.onUp = ^{
      [weakSelf touchUp];
    };
    [self addGestureRecognizer:_watcher];
  }
  return self;
}

- (std::shared_ptr<const AstryxSwipeRowEventEmitter>)rowEmitter
{
  if (!_eventEmitter) return nullptr;
  return std::static_pointer_cast<const AstryxSwipeRowEventEmitter>(_eventEmitter);
}

- (void)updateProps:(const Props::Shared &)props oldProps:(const Props::Shared &)oldProps
{
  const auto &next = *std::static_pointer_cast<const AstryxSwipeRowProps>(props);
  _leadingWidth = next.leadingWidth;
  _trailingWidth = next.trailingWidth;
  _reveal = next.swipeBehavior == AstryxSwipeRowSwipeBehavior::Reveal;
  _rtl = next.rtl;
  _reduceMotionProp = next.reduceMotion;
  _enabled = next.swipeEnabled;
  _leadingDrag = next.leadingDrag;
  _trailingDrag = next.trailingDrag;
  _axisLock = next.axisLock;
  _commitPastPanel = next.commitPastPanel;
  _commitFraction = next.commitFraction;
  _restFraction = next.restFraction;
  _resistance = next.overshootResistance;
  _flingVelocity = next.flingVelocity;
  _flingMin = next.flingMin;
  _slideOutOvershoot = next.slideOutOvershoot;
  _slideOutMs = next.slideOutMs;
  _stiffness = next.springStiffness;
  _damping = next.springDamping;
  _mass = MAX(0.01, next.springMass);
  _pan.enabled = _enabled;
  [super updateProps:props oldProps:oldProps];
}

#pragma mark Geometry

/** +1 when the leading panel is uncovered by a move to the right (LTR), -1 in RTL. */
- (CGFloat)leadingSign
{
  return _rtl ? -1 : 1;
}

- (CGFloat)sideSign:(BOOL)leading
{
  return leading ? [self leadingSign] : -[self leadingSign];
}

- (CGFloat)panelWidth:(BOOL)leading
{
  return leading ? _leadingWidth : _trailingWidth;
}

/** The two sides' widths and drag rules for the shared decisions (AstryxSwipeRowRules.h). */
- (astryx::controls::SwipeRowSides)sides
{
  using astryx::controls::SwipeDragRule;
  astryx::controls::SwipeRowSides sides;
  sides.leadingWidth = _leadingWidth;
  sides.trailingWidth = _trailingWidth;
  sides.leading = _leadingDrag == AstryxSwipeRowLeadingDrag::None ? SwipeDragRule::None : _leadingDrag == AstryxSwipeRowLeadingDrag::Hold ? SwipeDragRule::Hold : SwipeDragRule::Panel;
  sides.trailing = _trailingDrag == AstryxSwipeRowTrailingDrag::None ? SwipeDragRule::None : _trailingDrag == AstryxSwipeRowTrailingDrag::Hold ? SwipeDragRule::Hold : SwipeDragRule::Panel;
  sides.isRTL = _rtl;
  return sides;
}

- (CGFloat)commitPoint:(BOOL)leading
{
  return MAX([self panelWidth:leading] + _commitPastPanel, self.bounds.size.width * _commitFraction);
}

- (CGFloat)offsetForIndex:(NSInteger)index
{
  CGFloat out = self.bounds.size.width + _slideOutOvershoot;
  switch (index) {
    case kLeading: return [self leadingSign] * _leadingWidth;
    case kTrailing: return -[self leadingSign] * _trailingWidth;
    case kLeadingOut: return [self leadingSign] * out;
    case kTrailingOut: return -[self leadingSign] * out;
    default: return 0;
  }
}

- (BOOL)reduceMotion
{
  return _reduceMotionProp || UIAccessibilityIsReduceMotionEnabled();
}

#pragma mark Gesture relations

- (BOOL)gestureRecognizer:(UIGestureRecognizer *)recognizer shouldReceiveTouch:(UITouch *)touch
{
  if (recognizer == _pan) {
    _touchView = touch.view;
    _panTouch = touch;
  }
  return YES;
}

- (BOOL)gestureRecognizerShouldBegin:(UIGestureRecognizer *)recognizer
{
  if (recognizer != _pan) return YES;
  if (!_enabled) return NO;
  // The pan starts once UIKit sees movement (its own hysteresis): the direction is the travel so far, or the velocity
  // while the travel is still a point or two.
  CGPoint t = [_pan translationInView:self];
  if (hypot(t.x, t.y) < 2) t = [_pan velocityInView:self];
  if (fabs(t.x) <= fabs(t.y)) return NO;
  // The leading edge strip of the enclosing stack (measured in its navigation controller's view, so a stack in a form
  // sheet or a split column yields at its own edge) is the back swipe's under every rule, open or closed, when its pop
  // would begin for this touch. On iOS 26 UIKit drives that swipe with the full-width content pop, which waits for this
  // row, so the row refuses it here. Below iOS 26 the classic edge pop is waited for (below) and the core answers NO.
  UIView *stack = [self enclosingNavigation].view;
  if (stack != nil) {
    CGPoint now = [_pan locationInView:stack];
    CGPoint moved = [_pan translationInView:stack];
    CGFloat dx = hypot(moved.x, moved.y) < 2 ? [_pan velocityInView:stack].x : moved.x;
    BOOL stackRTL = stack.effectiveUserInterfaceLayoutDirection == UIUserInterfaceLayoutDirectionRightToLeft;
    BOOL inStrip = astryx::controls::swipeYieldsToEdge(now.x - moved.x, stack.bounds.size.width, dx, stackRTL, true);
    if (inStrip && AstryxContentPopCanBegin(self, _panTouch)) return NO;
  }
  // A gesture owner inside the row that owns this drag (a horizontal Slider in the row's content) keeps it.
  if (AstryxInnerGestureOwnerClaims(_touchView, self, t)) return NO;
  // An open or moving row takes either direction (it closes first); a closed one goes by the side's rule: `none` fails
  // here, at UIKit's first movement, so the enclosing gesture begins at once; `hold` is taken.
  return astryx::controls::swipePanBegins(t.x, t.y, _offset, _motion != AstryxSwipeMotionNone, [self sides]);
}

- (BOOL)gestureRecognizer:(UIGestureRecognizer *)recognizer shouldRecognizeSimultaneouslyWithGestureRecognizer:(UIGestureRecognizer *)other
{
  return recognizer == _watcher || other == _watcher;
}

/** The nearest enclosing navigation controller (the stack whose leading edge strip is its back swipe's); inside a namespaced
 *  runtime, never one above the project's boundary (the app's own stack). */
- (UINavigationController *)enclosingNavigation
{
  for (UIResponder *responder = self.nextResponder; responder; responder = responder.nextResponder) {
    if (AstryxResponderIsViewControllerBoundary(responder)) break; // a namespaced runtime's edge
    if ([responder isKindOfClass:UINavigationController.class]) return (UINavigationController *)responder;
  }
  return nil;
}

/** iOS 26+'s full-width back swipe of an enclosing navigation controller. It is a UIScreenEdgePanGestureRecognizer
 * subclass (react-native-screens notes the same), so it is told apart from the edge back swipe by identity. */
- (BOOL)isContentPop:(UIGestureRecognizer *)other
{
#if defined(__IPHONE_26_0) && __IPHONE_OS_VERSION_MAX_ALLOWED >= __IPHONE_26_0
  if (@available(iOS 26.0, *)) {
    for (UIResponder *responder = self.nextResponder; responder; responder = responder.nextResponder) {
      if (AstryxResponderIsViewControllerBoundary(responder)) break; // a namespaced runtime's edge
      if (![responder isKindOfClass:UINavigationController.class]) continue;
      UINavigationController *navigation = (UINavigationController *)responder;
      if ([navigation respondsToSelector:@selector(interactiveContentPopGestureRecognizer)] && navigation.interactiveContentPopGestureRecognizer == other) return YES;
    }
  }
#endif
  return NO;
}

- (BOOL)gestureRecognizer:(UIGestureRecognizer *)recognizer shouldBeRequiredToFailByGestureRecognizer:(UIGestureRecognizer *)other
{
  // Every enclosing pan waits for the row's to fail: an enclosing scroll view's (a vertical drag fails the row's at once
  // and stays the list's), and iOS 26+'s full-width back swipe (the navigation controller's
  // interactiveContentPopGestureRecognizer, a plain pan on the navigation view), which otherwise took a drag toward a
  // side with entries and popped the page — the drawn row defers it through the gesture-owner protocol. A drag the row
  // does not take (toward a side without entries, or vertical) fails the row's pan and the back swipe pops as usual.
  // The screen-edge back swipe is the other way round (below).
  if (recognizer != _pan) return NO;
  if ([self isContentPop:other]) return YES;
  if (![other isKindOfClass:UIPanGestureRecognizer.class] || [other isKindOfClass:UIScreenEdgePanGestureRecognizer.class]) return NO;
  return other.view != nil && other.view != self && [self isDescendantOfView:other.view];
}

- (BOOL)gestureRecognizer:(UIGestureRecognizer *)recognizer shouldRequireFailureOfGestureRecognizer:(UIGestureRecognizer *)other
{
  // The screen-edge back swipe wins over the row (not iOS 26's full-width one, which shares its class).
  return recognizer == _pan && [other isKindOfClass:UIScreenEdgePanGestureRecognizer.class] && ![self isContentPop:other];
}

/** Cancels React Native's touch for this gesture (as a scroll view's drag does), so the row's press does not fire. */
- (void)cancelReactTouches
{
  Class handler = NSClassFromString(@"RCTSurfaceTouchHandler");
  for (UIView *view = self.superview; view != nil; view = view.superview) {
    for (UIGestureRecognizer *recognizer in view.gestureRecognizers) {
      if (handler != nil && [recognizer isKindOfClass:handler]) {
        recognizer.enabled = NO;
        recognizer.enabled = YES;
        return;
      }
    }
  }
}

#pragma mark Touch and drag

- (void)touchDown
{
  if (_motion == AstryxSwipeMotionNone) return;
  // Interruptible: the settle stops here, on the UI thread, where the row is now.
  _interrupted = YES;
  [self stop];
}

- (void)touchUp
{
  if (!_interrupted) return;
  _interrupted = NO;
  // A touch that ended without a drag: finish the interrupted settle.
  if (_pan.state != UIGestureRecognizerStateBegan && _pan.state != UIGestureRecognizerStateChanged) [self moveToIndex:_targetIndex commit:_commitAfterSlide];
}

- (void)onPan:(UIPanGestureRecognizer *)pan
{
  CGPoint t = [pan translationInView:self];
  switch (pan.state) {
    case UIGestureRecognizerStateBegan: {
      [self stop];
      _interrupted = NO;
      _commitAfterSlide = NO;
      [self cancelReactTouches];
      // The side: where an open or moving row is; else the drag's direction.
      CGFloat direction = fabs(t.x) > 0.5 ? t.x : [pan velocityInView:self].x;
      _leadingSide = astryx::controls::swipeDragIsLeading(_offset, direction, _rtl);
      _base = MAX(0, _offset * [self sideSign:_leadingSide]);
      _armed = NO;
      _raw = MAX(0, _base);
      auto emitter = [self rowEmitter];
      if (emitter) emitter->onSwipeBegin(AstryxSwipeRowEventEmitter::OnSwipeBegin{.side = _leadingSide ? "leading" : "trailing"});
      break;
    }
    case UIGestureRecognizerStateChanged: {
      CGFloat sign = [self sideSign:_leadingSide];
      // A side without a panel, or one whose rule keeps it shut, does not open: the row stops at closed (a held side
      // rubber-bands, capped at the slide-out overshoot); travel never crosses past closed into the other side.
      auto sides = [self sides];
      BOOL opens = astryx::controls::swipeDragOpens(_leadingSide, _base, sides);
      BOOL holds = astryx::controls::swipeDragHolds(_leadingSide, _base, sides);
      _raw = opens ? MAX(0, t.x * sign + _base) : 0;
      CGFloat commit = [self commitPoint:_leadingSide];
      CGFloat travel = astryx::controls::swipeDragTravel(t.x * sign, _base, opens, holds, commit, _resistance, _slideOutOvershoot);
      _offset = sign * travel;
      AstryxSwipeEmitFrame(self, [self rowEmitter], _offset);
      BOOL armed = _raw >= commit;
      if (armed != _armed) {
        _armed = armed;
        auto emitter = [self rowEmitter];
        if (emitter) emitter->onSwipeThreshold(AstryxSwipeRowEventEmitter::OnSwipeThreshold{.armed = armed});
      }
      break;
    }
    case UIGestureRecognizerStateEnded:
    case UIGestureRecognizerStateCancelled:
    case UIGestureRecognizerStateFailed: {
      CGFloat vx = [pan velocityInView:self].x;
      _velocity = vx;
      if (pan.state != UIGestureRecognizerStateEnded) {
        [self moveToIndex:kClosed commit:NO];
        break;
      }
      CGFloat toward = vx * [self sideSign:_leadingSide] / 1000.0; // dp/ms toward the side
      BOOL opens = astryx::controls::swipeDragOpens(_leadingSide, _base, [self sides]);
      switch (astryx::controls::swipeRelease(opens, [self panelWidth:_leadingSide], _raw, [self commitPoint:_leadingSide], toward, _flingVelocity, _flingMin, _reveal, _restFraction)) {
        case astryx::controls::SwipeRelease::Out:
          [self moveToIndex:_leadingSide ? kLeadingOut : kTrailingOut commit:YES];
          break;
        case astryx::controls::SwipeRelease::Open:
          [self moveToIndex:_leadingSide ? kLeading : kTrailing commit:NO];
          break;
        case astryx::controls::SwipeRelease::Closed:
          [self moveToIndex:kClosed commit:NO];
          break;
      }
      break;
    }
    default:
      break;
  }
}

#pragma mark Motion

- (void)snapTo:(NSInteger)index
{
  if (index < kClosed || index > kTrailingOut) return;
  if ((index == kLeading && _leadingWidth <= 0) || (index == kTrailing && _trailingWidth <= 0)) return;
  _velocity = 0;
  [self moveToIndex:index commit:NO];
}

- (void)handleCommand:(const NSString *)commandName args:(const NSArray *)args
{
  RCTAstryxSwipeRowHandleCommand(self, commandName, args);
}

/** Settles at `index` (spring; a slide for the out points); `commit` emits onSwipeCommit instead of onSwipeSettle. */
- (void)moveToIndex:(NSInteger)index commit:(BOOL)commit
{
  [self stop];
  _targetIndex = index;
  _commitAfterSlide = commit;
  _target = [self offsetForIndex:index];
  if ([self reduceMotion]) {
    _offset = _target;
    _velocity = 0;
    AstryxSwipeEmitFrame(self, [self rowEmitter], _offset);
    [self finish];
    return;
  }
  if (index == kLeadingOut || index == kTrailingOut) {
    _motion = AstryxSwipeMotionSlide;
    _slideFrom = _offset;
    _slideStart = CACurrentMediaTime();
  } else {
    _motion = AstryxSwipeMotionSpring;
  }
  [[self driver] start];
}

/** The row's display-link driver (AstryxSpringDriver: one per view), made on first use. */
- (AstryxSpringDriver *)driver
{
  if (_driver == nil) {
    _driver = [[AstryxSpringDriver alloc] initWithOwner:self frameHandler:^(id owner, CFTimeInterval dt) {
      [(AstryxSwipeRow *)owner step:dt];
    }];
  }
  return _driver;
}

- (void)stop
{
  [_driver stop];
  _motion = AstryxSwipeMotionNone;
}

- (void)step:(CFTimeInterval)dt
{
  CFTimeInterval now = CACurrentMediaTime();
  if (_motion == AstryxSwipeMotionSlide) {
    double p = _slideOutMs > 0 ? MIN(1.0, (now - _slideStart) * 1000.0 / _slideOutMs) : 1.0;
    double eased = 1 - pow(1 - p, 3); // ease-out
    _offset = _slideFrom + (_target - _slideFrom) * eased;
    AstryxSwipeEmitFrame(self, [self rowEmitter], _offset);
    if (p >= 1) {
      [self stop];
      [self finish];
    }
    return;
  }
  // The spring from the release velocity, clamped at the target (no overshoot; AstryxSpring.h: 1/240 s substeps); at rest
  // within half a point and nearly still, or past the target.
  astryx::motion::SpringState spring{_offset, _velocity};
  BOOL landed = astryx::motion::stepClamped(spring, _target, {_stiffness, _damping, _mass}, dt);
  _offset = spring.position;
  _velocity = spring.velocity;
  if (landed) {
    [self stop];
    AstryxSwipeEmitFrame(self, [self rowEmitter], _offset);
    [self finish];
    return;
  }
  AstryxSwipeEmitFrame(self, [self rowEmitter], _offset);
}

- (void)finish
{
  _restIndex = _targetIndex;
  auto emitter = [self rowEmitter];
  if (!emitter) return;
  if (_commitAfterSlide) {
    _commitAfterSlide = NO;
    emitter->onSwipeCommit(AstryxSwipeRowEventEmitter::OnSwipeCommit{.side = _targetIndex == kLeadingOut ? "leading" : "trailing"});
    return;
  }
  emitter->onSwipeSettle(AstryxSwipeRowEventEmitter::OnSwipeSettle{.index = (int)_targetIndex});
}

- (void)dealloc
{
  // A view released mid-motion (an animated command issued off-window, then dropped) stops its link now.
  [_driver stop];
}

- (void)didMoveToWindow
{
  [super didMoveToWindow];
  // A row that leaves the window mid-settle (unmounted, or its screen popped) lands where it was going and reports it:
  // its driver's display link stops now instead of running on off screen.
  if (self.window == nil && _motion != AstryxSwipeMotionNone) {
    [self stop];
    _offset = _target;
    _velocity = 0;
    AstryxSwipeEmitFrame(self, [self rowEmitter], _offset);
    [self finish];
  }
  if (self.window == nil) _interrupted = NO;
}

// Dormant while `shouldBeRecycled` is NO (React Native calls it only for a view it pools): the reset the view would
// need if recycling were ever turned on.
- (void)prepareForRecycle
{
  [self stop];
  _offset = 0;
  _velocity = 0;
  _restIndex = kClosed;
  [super prepareForRecycle];
}

@end

Class<RCTComponentViewProtocol> AstryxSwipeRowCls(void)
{
  return AstryxSwipeRow.class;
}
