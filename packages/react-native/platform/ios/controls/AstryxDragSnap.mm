// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxDragSnap: the native drag-and-snap view behind the library's `gestures` engine (stage 2). It
// ports the library's rules (platform/gestures/dragSnap: dragSnapBand, dragSnapRelease, dragSnapHandoff), as the
// Android twin does (android/…/gestures/AstryxDragSnap.kt), so it behaves as the drawn BottomSheet and Toast do with
// every frame on the UI thread.
//
// - Children: the component's surface (it draws nothing). The view owns a position along one axis (pt: + down,
//   + right) and emits it every frame for Animated's native driver (AstryxDragEmitFrame: the legacy event-dispatcher
//   post unless the C++ Animated backend is on, as AstryxSwipeRow), so the surface moves with no frame crossing to
//   JavaScript. JavaScript hears onDragStateChange, onDragSnap {index, chosen}, onDragDismiss {axis, direction, velocity}, onDragDismissAttempt and
//   (r2) onDragThreshold {target, axis} when the release target changes during a drag (AstryxDragThreshold.h).
// - Gesture: a UIPanGestureRecognizer that begins on UIKit's movement, on the view's axis (for `either`, sideways or
//   vertical by `verticalIntent`; a vertical drag away from the only dismiss side is not taken). Its translation is
//   read in the window, since the view moves under the finger. When it begins, the finger's travel since touch-down
//   (from the touch's own point: UIKit's translation leaves out its threshold) is the first step (AstryxDragTravel.h), so
//   the surface catches up and stays under the finger. `claim` is Android's (its
//   own threshold); here UIKit's pan threshold decides. When the view starts to move it cancels React Native's
//   touch (a press inside does not fire). Past the ends the position is free, held or rubber-banded (dragSnapBand).
// - Large content viewer: a UILargeContentViewerInteraction on the view or a row inside (React Native's
//   `accessibilityShowsLargeContentViewer`) runs with the pan (its gestureRecognizerForExclusionRelationship is
//   simultaneous), so a stationary hold shows the viewer and a drag past the threshold begins and ends the viewer, as
//   a tab bar's items do (tests/hosted/AstryxDragSnapLargeContentTests.mm).
// - Scroll hand-off (`scrollHandoff`, vertical): over a vertical UIScrollView inside, the view's pan recognizes with the
//   scroll view's, and each step is shared by dragSnapSplit: the view while it is below its first detent, or at it
//   pulling down with the content at its top (the content is then held where it is: its offset and its pan's
//   translation are reset, so it does not jump when it takes over); otherwise the content scrolls itself. So a drag
//   raises the sheet and then scrolls the content, and content scrolled back to its top hands the drag back. The step
//   that crosses the boundary is split (view to the detent, the rest to the content), so no travel is lost. A release
//   the view owned stops the content's own deceleration from the same fling (it never coasts or bounces under the
//   moving sheet; tests/hosted/AstryxDragSnapScrollHandoffTests.mm). The view also follows the scroll view's own pan:
//   whichever pan begins first drives the drag (on a slow drag UIKit often begins only the scroll view's), so a drag on
//   the list below the first detent grows the sheet whatever its speed.
// - Release: dragSnapRelease — the detent nearest where it would coast (a sheet, with a projection, settles where
//   UIKit's sheet settles: AstryxSheetTarget; otherwise one stop per fling from the last stop the release has passed),
//   or a dismiss past a line (or a flick); with canDismiss false it settles back and reports an attempt. The settle is a critically damped,
//   clamped spring from the release velocity (AstryxSpring.h on the view's AstryxSpringDriver, 1/240 s substeps). A touch-down stops it (interruptible); a
//   touch that ends without a drag resumes it. Reduce Motion (prop, or the system setting): jumps. RTL (prop): a
//   horizontal axis's edges mirror.
// - Commands: snapTo(index, animated), placeAt(position, index).
// a11y-alternative: React Native's accessibilityActions prop — this RCTViewComponentView builds the VoiceOver custom actions
// from it, so the library component passes the actions that run what the gesture runs (docs/architecture/gesture-accessibility.md).
#import "AstryxDragSnap.h"
#import <AstryxPlatform/AstryxViewControllerBoundary.h>
#import <AstryxPlatform/AstryxGestureOwnerClaims.h>

#import <React/RCTConversions.h>
#import <React/RCTEventDispatcherProtocol.h>
#import <UIKit/UIGestureRecognizerSubclass.h>
#import <react/featureflags/ReactNativeFeatureFlags.h>
#import <react/renderer/components/AstryxPlatformSpec/ComponentDescriptors.h>
#import <react/renderer/components/AstryxPlatformSpec/EventEmitters.h>
#import <react/renderer/components/AstryxPlatformSpec/Props.h>
#import <react/renderer/components/AstryxPlatformSpec/RCTComponentViewHelpers.h>

#include <vector>

#import "AstryxDragRelease.h"
#import "AstryxDragThreshold.h"
#import "AstryxDragTravel.h"
#import "AstryxSpring.h"
#import "AstryxSpringDriver.h"

using namespace facebook::react;

/** A dismiss line at or beyond this is none. */
static const double kNone = 1e8;

/**
 * Where UIKit's sheet settles a release (a sheet: one stop per fling with a projection): the stop nearest the judged
 * position among the stops from the drag's start on in its direction, any number of stops away. The judged position is
 * the release plus a coast of its velocity, less a return margin of points against the drag (at most
 * kSheetReturnMarginShare of the gap between the two stops around the release): kSheetCoast ms and kSheetReturnMargin
 * pt while the release is short of the next stop; kSheetPassedCoast ms and kSheetPassedReturnMargin pt once it is
 * kSheetPastStop past a stop between the drag's start and it, so a fast fling well past the middle stop carries on to the
 * far stop while the same speed short of it, or just past it, keeps it. A drag moving up that began within
 * kSheetBottomBand of the window's bottom edge (a low stop's grabber) returns kSheetBottomReturnMargin short of the next
 * stop: UIKit's sheet there trails the finger by about 20 pt (stops 80-88 pt above the edge; about 6 pt from 145 pt), so
 * its go-back boundary follows where on screen the drag starts, not its direction or stop as such (SheetProbe P1/P2
 * dense grids, 100-200 pt x 400-1000 pt/s x 8, Maps' spacing in two places and 353/314). Measured on a non-modal UISheetPresentationController under the
 * XCUITest finger (the example app's uitests SheetProbe, iPhone 17 Pro iOS 26.2, InlineSheetDragTests e-n: fraction and
 * point grids from every stop and both ways from the middle stop at 50-2500 pt/s with the pan's own release velocity and
 * translation), over stop spacings 353/314, 75/112, 365/325 (Showcase Maps'), 390/342 and 131/81 pt (the doc card):
 * 1,514 of 1,560 releases alike. The release position is the pan's: its translation from where it recognized (the
 * view's position less _preRecognition, the travel before it, which the view takes as its first step). kSheetCoast is
 * UIScrollView's FAST deceleration (0.99 per ms: 99 ms).
 * JS mirror: src/platform/gestures/iosSheetRelease (dragSnapRelease, sheetRelease).
 */
static const double kSheetCoast = 0.99 / (1 - 0.99);
static const double kSheetReturnMargin = 10;
static const double kSheetPassedCoast = 170;
static const double kSheetPassedReturnMargin = 30;
/** How far past a stop on the way a release must be for kSheetPassedCoast (just past it, a fast fling keeps it). */
static const double kSheetPastStop = 25;
static const double kSheetReturnMarginShare = 0.45;
/** A touch-down this near the window's bottom edge, moving up: kSheetBottomReturnMargin short of the next stop. */
static const double kSheetBottomBand = 120;
static const double kSheetBottomReturnMargin = 30;
/** Within this of the drag's start, a stop is the start. */
static const double kSheetOnStop = 0.5;

/**
 * The stop (index into ascending `detents`) UIKit's sheet settles a release on: at `at` moving `v` (pt/ms) in direction
 * `dir`, from a drag that began at the stop `base`, its touch-down `fromBottom` above the window's bottom edge (unknown:
 * INFINITY).
 */
static NSInteger AstryxSheetTarget(const std::vector<double> &detents, double at, double v, double dir, double base, double fromBottom)
{
  if (detents.empty()) return 0;
  const double first = detents.front(), last = detents.back();
  const double here = MAX(first, MIN(last, at));
  double below = first, above = last;
  BOOL passed = NO;
  for (double stop : detents) {
    if (stop <= here && stop > below) below = stop;
    if (stop >= here && stop < above) above = stop;
    if (dir > 0 && stop > base + kSheetOnStop && stop <= at - kSheetPastStop) passed = YES;
    if (dir < 0 && stop < base - kSheetOnStop && stop >= at + kSheetPastStop) passed = YES;
  }
  const double coast = passed ? kSheetPassedCoast : kSheetCoast;
  const BOOL nearBottom = dir < 0 && fromBottom < kSheetBottomBand;
  const double points = passed ? kSheetPassedReturnMargin : nearBottom ? kSheetBottomReturnMargin : kSheetReturnMargin;
  const double margin = MAX(0.0, MIN(points, (above - below) * kSheetReturnMarginShare));
  // Without travel there is no fling to judge: the stop nearest the release.
  const double judged = MAX(first, MIN(last, dir == 0 ? at : at + v * coast - dir * margin));
  NSInteger target = -1, nearest = 0;
  for (NSInteger i = 0; i < (NSInteger)detents.size(); i++) {
    if (fabs(detents[i] - judged) < fabs(detents[nearest] - judged)) nearest = i;
    BOOL ahead = dir > 0 ? detents[i] >= base : dir < 0 ? detents[i] <= base : YES;
    if (!ahead) continue;
    if (target < 0 || fabs(detents[i] - judged) < fabs(detents[target] - judged)) target = i;
  }
  return target >= 0 ? target : nearest;
}

#pragma mark - Frame delivery (the one place the legacy route lives)

@interface AstryxDragFrameEvent : NSObject <RCTEvent>
- (instancetype)initWithTag:(NSNumber *)tag x:(double)x y:(double)y progress:(double)progress;
@end

@implementation AstryxDragFrameEvent {
  NSDictionary *_body;
}
@synthesize viewTag = _viewTag;
@synthesize eventName = _eventName;

- (instancetype)initWithTag:(NSNumber *)tag x:(double)x y:(double)y progress:(double)progress
{
  if (self = [super init]) {
    _viewTag = tag;
    _eventName = @"onDragFrame";
    _body = @{@"x" : @(x), @"y" : @(y), @"progress" : @(progress)};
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
 * Hands one frame to Animated's native driver: React Native 0.88's default Animated backend observes only the legacy
 * RCTEventDispatcher, so the frame is posted through RCTNotifyEventDispatcherObserversOfEvent_DEPRECATED (the route
 * Fabric's ScrollView uses for a native-driver onScroll; nothing reaches JavaScript). With the C++ Animated backend on, a
 * Fabric direct event instead.
 */
static void AstryxDragEmitFrame(UIView *view, const std::shared_ptr<const AstryxDragSnapEventEmitter> &emitter, double x, double y, double progress)
{
  if (ReactNativeFeatureFlags::cxxNativeAnimatedEnabled() && ReactNativeFeatureFlags::useSharedAnimatedBackend()) {
    if (emitter) emitter->onDragFrame(AstryxDragSnapEventEmitter::OnDragFrame{.x = x, .y = y, .progress = progress});
    return;
  }
  AstryxDragFrameEvent *event = [[AstryxDragFrameEvent alloc] initWithTag:@(view.tag) x:x y:y progress:progress];
  [[NSNotificationCenter defaultCenter] postNotificationName:RCTNotifyEventDispatcherObserversOfEvent_DEPRECATED
                                                      object:nil
                                                    userInfo:@{@"event" : event}];
}

#pragma mark - Touch-down watcher

/** Reports a touch's start and end on the view and never recognizes, so it takes nothing from anyone. */
@interface AstryxDragTouchWatcher : UIGestureRecognizer
/** The touch's point in its window (where the travel since touch-down is measured from). */
@property (nonatomic, copy) void (^onDown)(CGPoint windowPoint);
@property (nonatomic, copy) void (^onUp)(void);
@end

@implementation AstryxDragTouchWatcher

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
  UITouch *touch = touches.anyObject;
  if (self.onDown) self.onDown(touch != nil ? [touch locationInView:nil] : CGPointZero);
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

#pragma mark - The view

typedef struct {
  double before, after, dismissBefore, dismissAfter;
} AstryxDragEdges;

@interface AstryxDragSnap () <RCTAstryxDragSnapViewProtocol, UIGestureRecognizerDelegate>
@end

@implementation AstryxDragSnap {
  UIPanGestureRecognizer *_pan;
  AstryxDragTouchWatcher *_watcher;
  AstryxSpringDriver *_driver;
  // Props.
  NSInteger _axisMode; // 0 vertical, 1 horizontal, 2 either
  std::vector<double> _detents;
  NSInteger _restIndexProp;
  AstryxDragEdges _vertical, _horizontal;
  BOOL _canDismiss, _reduceMotionProp, _enabled, _rtl, _scrollHandoff, _stepPerFling;
  double _claim, _verticalIntent, _projectionFactor, _projectionMinTravel, _flickVelocity, _flickMinTravel;
  double _rubberDimension, _rubberCoefficient, _stiffness, _damping, _mass;
  double _stepFlickVelocity, _stepFlickMinTravel;
  /** The view's own moves (snapTo, an idle restIndex change) on a timed curve: ms (0: spring / anchor) and the bezier. */
  double _moveDuration;
  double _moveEasing[4];
  BOOL _moveSettles;
  /** A release exactly between two detents settles on the higher one (else the lower). */
  BOOL _nearestTieHigher;
  // State.
  BOOL _axisX;
  double _position, _velocity;
  NSInteger _restIndex;
  BOOL _anchored;
  double _base, _raw, _travel;
  // The finger's travel before the pan recognized (its threshold, more on a fast drag whose first moves arrive together):
  // the view takes it as its first step, but UIKit's sheet judges a release from its pan's translation, without it.
  double _preRecognition;
  /** How far above the window's bottom edge this drag's touch went down (vertical drags; else INFINITY): AstryxSheetTarget. */
  double _downFromBottom;
  /** The finger's travel since touch-down as view steps (the first one catches up: AstryxDragTravel.h). */
  AstryxDragTravel _steps;
  /** When the finger last moved the drag (CACurrentMediaTime): the release velocity clears after a stop. */
  CFTimeInterval _lastMoveAt;
  /** The release target during a drag, for onDragThreshold (r2: AstryxDragThreshold.h). */
  AstryxDragThreshold _threshold;
  /** Where the touch went down, in the window (the travel at recognition is measured from it); `_hasDown` while it is
   * down. `_downKnown` outlives the lift: UIKit can begin a fast pan after the finger has already lifted, and its first
   * step must still count the travel from the touch-down. */
  CGPoint _downPoint;
  BOOL _hasDown;
  BOOL _downKnown;
  BOOL _viewMoved, _lastStepView, _cancelledReact;
  __weak UIScrollView *_target;
  /** Every vertical scroll view between the touched view and this one (the tracked one included), innermost first. */
  NSPointerArray *_chain;
  /** The other scroll views of the chain held where they were while the view moves (their own pans must not scroll or
   * bounce them under a moving sheet), with the offset each is held at. */
  NSMapTable<UIScrollView *, NSNumber *> *_heldOthers;
  __weak UIView *_touchView; // the view the current touch hit (inner gesture owners are asked about it)
  BOOL _pinning;
  CGFloat _pinnedY;
  /** Counts each new hold, so a deferred halt never releases a later gesture's hold (haltContent). */
  NSUInteger _pinGeneration;
  /** The tracked scroll view's own pan, which this view also follows (onPan:): when it begins first, the view's pan may
   * never begin, and the drag is still the view's to share (dragSnapSplit). */
  __weak UIPanGestureRecognizer *_contentPan;
  /** The recognizer driving the current drag (the view's pan or the content's), the first to begin; nil between drags. */
  __weak UIGestureRecognizer *_dragDriver;
  /** The content's offset when the touch went down: below its first detent the view's drag never scrolls it. */
  CGFloat _downOffset;
  /** Latched at touch-down (UIKit's tracked scroll view): a drag that begins at the first detent with the content
   * scrolled is the content's for its whole life (it rubber-bands at its top; the view never moves). */
  BOOL _contentLatched;
  BOOL _moving;
  double _goal;
  NSInteger _goalIndex;
  BOOL _goalChosen;
  BOOL _interrupted;
  /** The current move is timed (moveDuration): from `_timedFrom` over `_moveDuration` ms, `_timedElapsed` s so far. */
  BOOL _timed;
  double _timedFrom, _timedElapsed;
  /** After a dismissal the component runs its exit on the values this view drives: until the next drag or command, a
   * prop change does not re-anchor the view (that frame would stop the exit). */
  BOOL _dismissHold;
}

+ (ComponentDescriptorProvider)componentDescriptorProvider
{
  return concreteComponentDescriptorProvider<AstryxDragSnapComponentDescriptor>();
}

+ (BOOL)shouldBeRecycled
{
  return NO;
}

- (instancetype)initWithFrame:(CGRect)frame
{
  if (self = [super initWithFrame:frame]) {
    static const auto defaultProps = std::make_shared<const AstryxDragSnapProps>();
    _props = defaultProps;
    _enabled = YES;
    _canDismiss = YES;
    _downFromBottom = INFINITY;
    _detents = {0};
    _vertical = {0, 0, -1e9, 1e9};
    _horizontal = {0, 0, -1e9, 1e9};
    _claim = 6;
    _verticalIntent = 1;
    _rubberCoefficient = 0.55;
    _stiffness = 158;
    _damping = 25;
    _mass = 1;
    _pan = [[UIPanGestureRecognizer alloc] initWithTarget:self action:@selector(onPan:)];
    _pan.delegate = self;
    _pan.maximumNumberOfTouches = 1;
    [self addGestureRecognizer:_pan];
    __weak __typeof(self) weakSelf = self;
    _watcher = [[AstryxDragTouchWatcher alloc] initWithTarget:nil action:nil];
    _watcher.delegate = self;
    _watcher.onDown = ^(CGPoint windowPoint) {
      [weakSelf touchDownAt:windowPoint];
    };
    _watcher.onUp = ^{
      [weakSelf touchUp];
    };
    [self addGestureRecognizer:_watcher];
  }
  return self;
}

- (void)dealloc
{
  [_driver stop];
  [self unpin];
  // A recognizer does not retain its targets: the content's pan must not message this view after it is gone.
  [_contentPan removeTarget:self action:@selector(onPan:)];
}

- (std::shared_ptr<const AstryxDragSnapEventEmitter>)dragEmitter
{
  if (!_eventEmitter) return nullptr;
  return std::static_pointer_cast<const AstryxDragSnapEventEmitter>(_eventEmitter);
}

- (void)updateProps:(const Props::Shared &)props oldProps:(const Props::Shared &)oldProps
{
  const auto &next = *std::static_pointer_cast<const AstryxDragSnapProps>(props);
  _axisMode = next.dragAxis == AstryxDragSnapDragAxis::Horizontal ? 1 : next.dragAxis == AstryxDragSnapDragAxis::Either ? 2 : 0;
  _detents = next.detents.empty() ? std::vector<double>{0} : next.detents;
  _restIndexProp = next.restIndex;
  _vertical = {next.verticalBefore, next.verticalAfter, next.verticalDismissBefore, next.verticalDismissAfter};
  _horizontal = {next.horizontalBefore, next.horizontalAfter, next.horizontalDismissBefore, next.horizontalDismissAfter};
  _canDismiss = next.canDismiss;
  _reduceMotionProp = next.reduceMotion;
  _enabled = next.dragEnabled;
  _rtl = next.rtl;
  _scrollHandoff = next.scrollHandoff;
  _claim = next.claim;
  _verticalIntent = next.verticalIntent;
  _projectionFactor = next.projectionFactor;
  _projectionMinTravel = next.projectionMinTravel;
  _stepPerFling = next.stepPerFling;
  _flickVelocity = next.flickVelocity;
  _flickMinTravel = next.flickMinTravel;
  _rubberDimension = next.rubberDimension;
  _rubberCoefficient = next.rubberCoefficient;
  _stiffness = next.springStiffness;
  _damping = next.springDamping;
  _mass = MAX(0.01, next.springMass);
  _stepFlickVelocity = next.stepFlickVelocity;
  _stepFlickMinTravel = next.stepFlickMinTravel;
  _moveDuration = MAX(0.0, next.moveDuration);
  _moveSettles = next.moveSettles;
  _nearestTieHigher = next.nearestTieHigher;
  if (next.moveEasing.size() == 4) {
    for (int i = 0; i < 4; i++) _moveEasing[i] = next.moveEasing[i];
  } else {
    _moveEasing[0] = 0.42; _moveEasing[1] = 0; _moveEasing[2] = 0.58; _moveEasing[3] = 1;
  }
  _pan.enabled = _enabled;
  [super updateProps:props oldProps:oldProps];
}

- (void)finalizeUpdates:(RNComponentViewUpdateMask)updateMask
{
  [super finalizeUpdates:updateMask];
  // Rest on `restIndex` (anchored without motion) while idle, and follow detents that moved.
  NSInteger wanted = MAX(0, MIN((NSInteger)_detents.size() - 1, _restIndexProp));
  // A one-axis view's frames are on that axis from the start: a command or an index change before any drag moves it there.
  if (_dragDriver == nil) {
    if (_axisMode == 1) _axisX = YES;
    else if (_axisMode == 0) _axisX = NO;
  }
  // dragSnapIdleUpdate: a quick second toggle retargets a timed move; after a dismissal the view holds (the component's
  // exit runs on the values it drives) until the next drag or command; an index change moves on the timed curve.
  switch (AstryxDragIdleUpdate(_dragDriver != nil, _moving, _timed && !_goalChosen, _goalIndex, _dismissHold, _anchored, wanted,
                               _restIndex, fabs(_position - [self detent:wanted]) > 0.01, _moveDuration > 0)) {
    case AstryxDragIdleRetarget:
    case AstryxDragIdleMove:
      [self moveToIndex:wanted chosen:NO];
      return;
    case AstryxDragIdleAnchor:
      _anchored = YES;
      _restIndex = wanted;
      _position = [self detent:wanted];
      [self emitFrame];
      return;
    case AstryxDragIdleNone:
      return;
  }
}

#pragma mark Geometry and rules (dragSnap.ts)

- (double)detent:(NSInteger)index
{
  if (_detents.empty()) return 0;
  return _detents[MAX(0, MIN((NSInteger)_detents.size() - 1, index))];
}

- (double)first
{
  return _detents.empty() ? 0 : _detents.front();
}

- (double)last
{
  return _detents.empty() ? 0 : _detents.back();
}

- (AstryxDragEdges)edges
{
  AstryxDragEdges e = _axisX ? _horizontal : _vertical;
  // RTL: a horizontal axis's inline start is on the right.
  if (_axisX && _rtl) return {e.after, e.before, -e.dismissAfter, -e.dismissBefore};
  return e;
}

- (BOOL)reduceMotion
{
  return _reduceMotionProp || UIAccessibilityIsReduceMotionEnabled();
}

- (double)rubber:(double)over
{
  if (over <= 0 || _rubberDimension <= 0) return 0;
  return (1 - 1 / ((over * _rubberCoefficient) / _rubberDimension + 1)) * _rubberDimension;
}

- (double)band:(double)at
{
  AstryxDragEdges e = [self edges];
  auto past = [&](double over, double limit) -> double { return limit < 0 ? over : limit == 0 ? 0 : MIN(limit, [self rubber:over]); };
  if (at < [self first]) return [self first] - past([self first] - at, e.before);
  if (at > [self last]) return [self last] + past(at - [self last], e.after);
  return at;
}

- (NSInteger)nearestIndex:(double)value
{
  NSInteger best = 0;
  for (NSInteger i = 0; i < (NSInteger)_detents.size(); i++) {
    if (fabs(_detents[i] - value) < fabs(_detents[best] - value)) best = i;
  }
  return best;
}

/** dragSnapRelease: *dismiss (0, 1 or -1), the settle index, and whether it was an attempt. */
- (NSInteger)releaseAt:(double)at raw:(double)rawAt velocity:(double)v travel:(double)travelled dismissible:(BOOL)dismissible dismiss:(NSInteger *)dismiss attempted:(BOOL *)attempted
{
  AstryxDragEdges e = [self edges];
  double dir = travelled > 0 ? 1 : travelled < 0 ? -1 : 0;
  auto project = [&](double p) -> double { return _projectionFactor > 0 && fabs(travelled) > _projectionMinTravel ? p + v * _projectionFactor : p; };
  double first = [self first], last = [self last];
  NSInteger count = (NSInteger)_detents.size();
  NSInteger here = [self nearestIndex:MAX(first, MIN(last, at))];
  // The stop a fling counts from (stepPerFling): the last stop the release has passed in the drag's direction (UIKit's
  // non-modal sheet, measured with the same XCUITest finger on iOS 26.2: a drag from the top stop released ON the middle
  // stop keeps it at every speed up to 2500 pt/s, as from the lowest stop; a slow long drag still reaches the far stop).
  // Counting from the stop nearest the release (Android's rule, Material's BottomSheetBehavior) let a release on the
  // middle stop at >= ~700 pt/s project past it and land on the far stop.
  NSInteger from = [self passedIndex:at direction:dir fallback:here];
  auto crossed = [&](double p) -> NSInteger {
    double projected = project(p);
    BOOL flick = _flickVelocity > 0 && fabs(travelled) >= _flickMinTravel && fabs(v) >= _flickVelocity;
    if (dir > 0 && fabs(e.dismissAfter) < kNone && (projected > e.dismissAfter || (flick && v > 0))) return 1;
    if (dir < 0 && fabs(e.dismissBefore) < kNone && (projected < e.dismissBefore || (flick && v < 0))) return -1;
    return 0;
  };
  *dismiss = 0;
  *attempted = NO;
  NSInteger side = crossed(at);
  if (side != 0) {
    if (_stepPerFling) {
      if (side > 0 && from < count - 1 && at <= last) return from + 1;
      if (side < 0 && from > 0 && at >= first) return from - 1;
    }
    if (dismissible) {
      *dismiss = side;
      return here;
    }
    *attempted = YES;
    return side > 0 ? count - 1 : 0;
  }
  if (!dismissible) {
    NSInteger rawDismiss = 0;
    BOOL ignored = NO;
    [self releaseAt:rawAt raw:rawAt velocity:v travel:travelled dismissible:YES dismiss:&rawDismiss attempted:&ignored];
    *attempted = rawDismiss != 0;
  }
  double clamped = MAX(first, MIN(last, project(at)));
  // A step flick (a switch's): the first detent beyond the release in the fling's direction, else the end detent.
  if (!_stepPerFling && _stepFlickVelocity > 0 && fabs(travelled) >= _stepFlickMinTravel && fabs(v) >= _stepFlickVelocity) {
    return AstryxDragStepFlickIndex(at, v > 0 ? 1 : -1, _detents.data(), (long)_detents.size());
  }
  if (!_stepPerFling) return AstryxDragNearestIndex(clamped, _detents.data(), (long)_detents.size(), _nearestTieHigher);
  // A sheet (with a projection): settled where UIKit's sheet settles it (AstryxSheetTarget: a short coast before the
  // release reaches the next stop, a longer one past it, as many stops as the judged position covers), not at the drag's
  // own UIScrollView projection with one stop per fling.
  // Judged where UIKit's pan places the release: its translation, without the travel before it recognized.
  if (_projectionFactor > 0) return AstryxSheetTarget(_detents, at - _preRecognition, v, dir, _base, _downFromBottom);
  NSInteger target = -1;
  for (NSInteger i = 0; i < count; i++) {
    BOOL ahead = dir > 0 ? _detents[i] >= _base : dir < 0 ? _detents[i] <= _base : YES;
    if (!ahead) continue;
    if (target < 0 || fabs(_detents[i] - clamped) < fabs(_detents[target] - clamped)) target = i;
  }
  if (target < 0) target = [self nearestIndex:clamped];
  // One stop per fling: no further than the neighbour, in the drag's direction, of the stop the fling counts from.
  NSInteger limit = MAX(0, MIN(count - 1, from + (NSInteger)dir));
  return dir > 0 ? MIN(target, limit) : dir < 0 ? MAX(target, limit) : target;
}

/**
 * The last stop the release at `at` has passed in the drag's direction (`dir` +1: the largest stop above `at`; −1: the
 * smallest stop below it); a release on a stop (within half a point) has not passed it. `fallback` without a direction
 * or when no stop lies behind the release.
 */
- (NSInteger)passedIndex:(double)at direction:(double)dir fallback:(NSInteger)fallback
{
  static const double kOnStop = 0.5;
  NSInteger passed = -1;
  for (NSInteger i = 0; i < (NSInteger)_detents.size(); i++) {
    if (dir > 0 && _detents[i] <= at - kOnStop && (passed < 0 || _detents[i] > _detents[passed])) passed = i;
    if (dir < 0 && _detents[i] >= at + kOnStop && (passed < 0 || _detents[i] < _detents[passed])) passed = i;
  }
  return passed < 0 ? fallback : passed;
}

/**
 * dragSnapSplit: the share of a finger step (+ down) the view takes (`*view`) and the content takes (`*content`, finger
 * terms: − scrolls it forward); `*view + *content == delta`. Below its first detent the view moves, going up only as far
 * as the detent (the rest scrolls the content); at it, a step up scrolls the content and a step down brings the content
 * back to its top first, then moves the view with the rest.
 */
- (void)split:(double)delta view:(double *)view content:(double *)content
{
  const double offset = MAX(0.0, _target ? _target.contentOffset.y - [self contentTop] : 0.0);
  const double above = _position - [self first];
  if (above > 0.5 || (delta > 0 && offset <= 0.5)) {
    if (delta < 0 && above + delta < 0) {
      *view = -MAX(0.0, above);
      *content = delta - *view;
    } else {
      *view = delta;
      *content = 0;
    }
    return;
  }
  if (delta > 0) {
    *content = MIN(delta, offset);
    *view = delta - *content;
    return;
  }
  *view = 0;
  *content = delta;
}

#pragma mark Scroll target

- (CGFloat)contentTop
{
  return _target ? -_target.adjustedContentInset.top : 0;
}

- (BOOL)contentAtTop
{
  if (_target != nil && _target.contentOffset.y > [self contentTop] + 0.5) return NO;
  // Every scroll view between the finger and the view is at its top too (a scrolled outer body keeps the drag).
  for (UIScrollView *scroll in [self chainOthers]) {
    if (scroll.contentOffset.y > -scroll.adjustedContentInset.top + 0.5) return NO;
  }
  return YES;
}

/** The vertical scroll views above `view`, inside this view, innermost first. */
- (NSArray<UIScrollView *> *)scrollChainFrom:(UIView *)view
{
  NSMutableArray<UIScrollView *> *chain = [NSMutableArray new];
  for (UIView *v = view; v != nil && v != self; v = v.superview) {
    if (![v isKindOfClass:UIScrollView.class]) continue;
    UIScrollView *scroll = (UIScrollView *)v;
    BOOL vertical = scroll.contentSize.height > scroll.bounds.size.height + 0.5 || scroll.alwaysBounceVertical;
    BOOL horizontalOnly = scroll.contentSize.width > scroll.bounds.size.width + 0.5 && !vertical;
    if (!horizontalOnly) [chain addObject:scroll];
  }
  return chain;
}

/**
 * The scroll view the drag hands off with: of the vertical scroll views between the finger and this view, the innermost
 * whose content is taller than it (the one that actually scrolls), else the innermost one. A list that renders its own
 * scroll view at its content's height inside a sheet's scrolling body (it bounces but never scrolls) leaves the hand-off
 * to the body, as UIKit's sheet tracks the scroll view that scrolls.
 */
- (UIScrollView *)scrollTargetIn:(NSArray<UIScrollView *> *)chain
{
  for (UIScrollView *scroll in chain) {
    if (scroll.contentSize.height + scroll.adjustedContentInset.top + scroll.adjustedContentInset.bottom > scroll.bounds.size.height + 0.5) return scroll;
  }
  return chain.firstObject;
}

/** The chain's scroll views other than the tracked one (still in a window). */
- (NSArray<UIScrollView *> *)chainOthers
{
  NSMutableArray<UIScrollView *> *others = [NSMutableArray new];
  UIScrollView *target = _target;
  for (UIScrollView *scroll in _chain.allObjects) {
    if (scroll != nil && scroll != target) [others addObject:scroll];
  }
  return others;
}

/** Whether `other` is the pan of a scroll view in the chain. */
- (BOOL)isChainPan:(UIGestureRecognizer *)other
{
  for (UIScrollView *scroll in _chain.allObjects) {
    if (scroll != nil && other == scroll.panGestureRecognizer) return YES;
  }
  return NO;
}

/** Holds the content where it is (a hold already on keeps its place) while the view moves. */
- (void)pin
{
  UIScrollView *target = _target;
  if (target == nil) return;
  [self pinAt:_pinning ? _pinnedY : target.contentOffset.y];
}

/** Holds the content at `y` (contentOffset.y): the content's own pan must not scroll it while the view moves. */
- (void)pinAt:(CGFloat)y
{
  UIScrollView *target = _target;
  if (target == nil) return;
  if (!_pinning) {
    _pinning = YES;
    _pinGeneration += 1;
    [target addObserver:self forKeyPath:@"contentOffset" options:NSKeyValueObservingOptionNew context:nil];
  }
  _pinnedY = y;
  if (target.contentOffset.y != _pinnedY) target.contentOffset = CGPointMake(target.contentOffset.x, _pinnedY);
  [target.panGestureRecognizer setTranslation:CGPointZero inView:target];
  // The chain's other scroll views stay where they were too (an inner list that bounces, an outer body).
  for (UIScrollView *other in [self chainOthers]) {
    if (_heldOthers == nil) _heldOthers = [NSMapTable weakToStrongObjectsMapTable];
    NSNumber *held = [_heldOthers objectForKey:other];
    if (held == nil) {
      held = @(other.contentOffset.y);
      [_heldOthers setObject:held forKey:other];
      [other addObserver:self forKeyPath:@"contentOffset" options:NSKeyValueObservingOptionNew context:nil];
    }
    if (other.contentOffset.y != held.doubleValue) other.contentOffset = CGPointMake(other.contentOffset.x, held.doubleValue);
    [other.panGestureRecognizer setTranslation:CGPointZero inView:other];
  }
}

- (void)unpin
{
  UIScrollView *target = _target;
  if (_pinning && target != nil) [target removeObserver:self forKeyPath:@"contentOffset"];
  _pinning = NO;
  for (UIScrollView *other in _heldOthers.keyEnumerator.allObjects) [other removeObserver:self forKeyPath:@"contentOffset"];
  [_heldOthers removeAllObjects];
}

/**
 * Stops the held content's own motion after a release the view owned: the scroll view's pan ends in the same event and
 * starts its deceleration from the fling, so the hold stays on until the next turn of the run loop, then a
 * non-animated setContentOffset (UIKit's documented stop of a scrolling animation) ends it and the hold is released.
 */
- (void)haltContent
{
  UIScrollView *target = _target;
  if (target == nil) return;
  [self pin];
  const NSUInteger generation = _pinGeneration;
  __weak __typeof(self) weakSelf = self;
  __weak UIScrollView *weakTarget = target;
  dispatch_async(dispatch_get_main_queue(), ^{
    __typeof(self) strongSelf = weakSelf;
    UIScrollView *scroll = weakTarget;
    // Only this release's hold: a new gesture that took a hold in between (a fast re-grab) keeps its own.
    if (strongSelf == nil || scroll == nil || scroll != strongSelf->_target || !strongSelf->_pinning || strongSelf->_pinGeneration != generation) return;
    [scroll setContentOffset:CGPointMake(scroll.contentOffset.x, strongSelf->_pinnedY) animated:NO];
    [strongSelf unpin];
  });
}

- (void)observeValueForKeyPath:(NSString *)keyPath ofObject:(id)object change:(NSDictionary *)change context:(void *)context
{
  NSNumber *held = [object isKindOfClass:UIScrollView.class] ? [_heldOthers objectForKey:object] : nil;
  if (held != nil) {
    UIScrollView *other = object;
    if (fabs(other.contentOffset.y - held.doubleValue) > 0.01) other.contentOffset = CGPointMake(other.contentOffset.x, held.doubleValue);
    return;
  }
  UIScrollView *target = _target;
  if (!_pinning || object != target) return;
  // Held at its top while the view moves: the content's own pan must not scroll it.
  if (fabs(target.contentOffset.y - _pinnedY) > 0.01) target.contentOffset = CGPointMake(target.contentOffset.x, _pinnedY);
}

#pragma mark Gesture relations

- (BOOL)gestureRecognizer:(UIGestureRecognizer *)recognizer shouldReceiveTouch:(UITouch *)touch
{
  if (recognizer == _pan) {
    [self unpin];
    _touchView = touch.view;
    NSArray<UIScrollView *> *chain = _scrollHandoff && _axisMode != 1 ? [self scrollChainFrom:touch.view] : @[];
    _chain = [NSPointerArray weakObjectsPointerArray];
    for (UIScrollView *scroll in chain) [_chain addPointer:(__bridge void *)scroll];
    _target = [self scrollTargetIn:chain];
    [self followContentPan:_target.panGestureRecognizer];
    if (_dragDriver == nil) {
      // Per touch (contract C5): where this touch went down, the content's offset then, and the latch (C1).
      _downPoint = [touch locationInView:self.window];
      _hasDown = YES;
      _downKnown = YES;
      _downOffset = _target ? _target.contentOffset.y : 0;
      _contentLatched = _target != nil && _position <= [self first] + 0.5 && ![self contentAtTop];
    }
  }
  return YES;
}

/**
 * Follows the tracked scroll view's own pan too (a second target on it). UIKit begins whichever pan crosses its threshold
 * first, and a scroll view's often wins on a slow drag; the view's pan then never begins (measured on iOS 26.2: a 10 pt
 * step drag at 30 or 120 Hz began only the list's pan, so the list scrolled under a sheet that never grew). Driven by
 * either pan, each step is shared by dragSnapSplit, as UISheetPresentationController follows its tracked scroll view.
 */
- (void)followContentPan:(UIPanGestureRecognizer *)contentPan
{
  UIPanGestureRecognizer *current = _contentPan;
  if (current == contentPan) return;
  if (_dragDriver != nil && _dragDriver == current) return; // never mid-drag
  [current removeTarget:self action:@selector(onPan:)];
  [contentPan addTarget:self action:@selector(onPan:)];
  _contentPan = contentPan;
}

- (BOOL)gestureRecognizerShouldBegin:(UIGestureRecognizer *)recognizer
{
  if (recognizer != _pan) return YES;
  if (!_enabled || _detents.empty()) return NO;
  CGPoint t = [self travelOf:_pan];
  BOOL x;
  switch (_axisMode) {
    case 1:
      if (fabs(t.x) <= fabs(t.y)) return NO;
      x = YES;
      break;
    case 2:
      if (fabs(t.x) > fabs(t.y)) x = YES;
      else if (fabs(t.y) > fabs(t.x) * _verticalIntent) x = NO;
      else return NO;
      break;
    default:
      if (fabs(t.y) <= fabs(t.x)) return NO;
      x = NO;
      break;
  }
  _axisX = x;
  if (_axisMode == 2 && !x) {
    // A vertical drag away from the only dismiss side (a Toast pulled away from its edge) is not taken.
    AstryxDragEdges e = [self edges];
    BOOL toward = t.y > 0 ? (fabs(e.dismissAfter) < kNone || e.after != 0) : (fabs(e.dismissBefore) < kNone || e.before != 0);
    if (!toward) return NO;
  }
  if (x && ![self hasRoomToward:(t.x > 0 ? 1 : -1) edges:[self edges]]) {
    // A horizontal drag toward a held end with nothing there (no detent beyond the view's place, no dismiss line) is
    // not taken, so it stays the system's (iOS 26's full-width back swipe) or an outer scroll view's: a horizontal
    // drag-snap over a chat transcript must not steal the back swipe.
    return NO;
  }
  // A gesture owner inside the view that owns this drag (a vertical Slider in a sheet) keeps it.
  if (AstryxInnerGestureOwnerClaims(_touchView, self, t)) return NO;
  return YES;
}

/**
 * The direction a pan has moved, for deciding its axis as it begins: the finger's travel since this touch went down.
 * UIKit's translation leaves out its threshold, so a drag that crosses it in one step begins at a translation of about
 * zero (measured: 10 pt steps began the pans at (0, 0), and the axis test then refused the drag); the velocity is the
 * last resort.
 */
- (CGPoint)travelOf:(UIPanGestureRecognizer *)pan
{
  CGPoint t = [pan translationInView:self.window];
  if (_downKnown) {
    CGPoint here = [pan locationInView:self.window];
    CGPoint since = CGPointMake(here.x - _downPoint.x, here.y - _downPoint.y);
    if (hypot(since.x, since.y) > hypot(t.x, t.y)) t = since;
  }
  if (hypot(t.x, t.y) < 2) t = [pan velocityInView:self.window];
  return t;
}

/** A content pan the view follows only when it is vertical and no inner gesture owner keeps it (as gestureRecognizerShouldBegin:). */
- (BOOL)contentPanIsVertical:(UIPanGestureRecognizer *)pan
{
  CGPoint t = [self travelOf:pan];
  if (fabs(t.y) <= fabs(t.x)) return NO;
  return !AstryxInnerGestureOwnerClaims(_touchView, self, t);
}

/** Whether a drag toward `direction` (+1 after, −1 before) has anywhere to go: a detent beyond, a dismiss line, an end that is not held. */
- (BOOL)hasRoomToward:(double)direction edges:(AstryxDragEdges)e
{
  return AstryxDragHasRoom(direction, direction > 0 ? e.after : e.before, direction > 0 ? e.dismissAfter : e.dismissBefore, _detents, _position);
}

/**
 * The large content viewer's recognizer (UILargeContentViewerInteraction.gestureRecognizerForExclusionRelationship, the
 * one UIKit exposes "to set up simultaneous recognition or failure relationships") of an interaction on this view or a
 * view inside it — React Native's `accessibilityShowsLargeContentViewer` adds one to the row's view.
 */
- (BOOL)isLargeContentViewer:(UIGestureRecognizer *)other
{
  UIView *view = other.view;
  if (view == nil || !(view == self || [view isDescendantOfView:self])) return NO;
  for (id<UIInteraction> interaction in view.interactions) {
    if ([interaction isKindOfClass:UILargeContentViewerInteraction.class] &&
        ((UILargeContentViewerInteraction *)interaction).gestureRecognizerForExclusionRelationship == other) {
      return YES;
    }
  }
  return NO;
}

/**
 * Ends the large content viewer the drag took over from: each viewer interaction from the touched view up to this one.
 * Toggling `enabled` cancels a recognizer that began (the viewer goes, with no action on the item) and fails one that
 * has not, UIKit's documented way to reset a recognizer.
 */
- (void)cancelLargeContentViewers
{
  // The touched view; without one (a pan begun by a pointer, not a touch) the view under the pan's start.
  UIView *start = _touchView;
  if (start == nil) start = [self hitTest:[_pan locationInView:self] withEvent:nil] ?: self;
  for (UIView *view = start; view != nil; view = view.superview) {
    for (id<UIInteraction> interaction in view.interactions) {
      if (![interaction isKindOfClass:UILargeContentViewerInteraction.class]) continue;
      UIGestureRecognizer *viewer = ((UILargeContentViewerInteraction *)interaction).gestureRecognizerForExclusionRelationship;
      if (viewer.enabled) {
        viewer.enabled = NO;
        viewer.enabled = YES;
      }
    }
    if (view == self) break;
  }
}

- (BOOL)gestureRecognizer:(UIGestureRecognizer *)recognizer shouldRecognizeSimultaneouslyWithGestureRecognizer:(UIGestureRecognizer *)other
{
  if (recognizer == _watcher || other == _watcher) return YES;
  // The large content viewer on a row inside (a fixed-size mini player at the accessibility text sizes) runs alongside
  // the pan, as a tab bar's items keep their viewer and their drag: its hold does not fail the pan, and a pan that
  // begins ends the viewer (cancelLargeContentViewers); a hold that never moves past UIKit's pan threshold shows it.
  if (recognizer == _pan && [self isLargeContentViewer:other]) return YES;
  // Over the content's scroll view both run: each step goes to one of them (dragSnapHandoff). So do the pans of every
  // other vertical scroll view between the finger and the view (a sheet body around a list): otherwise the one that
  // begins first owns every step and the view never moves.
  return recognizer == _pan && _target != nil && [self isChainPan:other];
}

/** iOS 26+'s full-width back swipe of an enclosing navigation controller (a UIScreenEdgePanGestureRecognizer subclass,
 * told apart from the edge back swipe by identity, as AstryxSwipeRow does). */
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
  // Enclosing pans wait for the view's: a scroll view's (a sheet in a scrolling page keeps its vertical drag) and iOS
  // 26+'s full-width back swipe (a toast swiped sideways must not pop the page). The screen-edge back swipe still wins.
  if (recognizer != _pan) return NO;
  if ([self isContentPop:other]) return YES;
  if (![other isKindOfClass:UIPanGestureRecognizer.class] || [other isKindOfClass:UIScreenEdgePanGestureRecognizer.class]) return NO;
  return other.view != nil && other.view != self && [self isDescendantOfView:other.view];
}

- (BOOL)gestureRecognizer:(UIGestureRecognizer *)recognizer shouldRequireFailureOfGestureRecognizer:(UIGestureRecognizer *)other
{
  return recognizer == _pan && [other isKindOfClass:UIScreenEdgePanGestureRecognizer.class] && ![self isContentPop:other];
}

/** Cancels React Native's touch for this gesture (as a scroll view's drag does), so a press inside does not fire. */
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

- (void)touchDownAt:(CGPoint)windowPoint
{
  if (!_hasDown) {
    _hasDown = YES;
    _downKnown = YES;
    _downPoint = windowPoint;
  }
  if (!_moving) return;
  _interrupted = YES;
  [self stop];
}

- (void)touchUp
{
  _hasDown = NO;
  if (!_interrupted) return;
  _interrupted = NO;
  if (_dragDriver == nil) [self moveToIndex:_goalIndex chosen:_goalChosen];
}

- (void)onPan:(UIPanGestureRecognizer *)pan
{
  // One drag, one driver: the first pan to begin (the view's or the content's); the other is ignored until it ends.
  if (pan.state == UIGestureRecognizerStateBegan) {
    if (_dragDriver != nil && _dragDriver != pan) return;
    if (pan != _pan && (pan != _contentPan || _target == nil || !_enabled || _detents.empty() || _axisMode == 1)) return;
    if (pan != _pan && ![self contentPanIsVertical:pan]) return;
    _dragDriver = pan;
    if (pan != _pan) _axisX = NO;
  } else if (_dragDriver != pan) {
    return;
  }
  double finger;
  if (pan == _pan) {
    CGPoint t = [pan translationInView:self.window];
    finger = _axisX ? t.x : t.y;
  } else {
    // The content's pan translation is reset while the view holds the content (pin): read the finger from its place.
    CGPoint here = [pan locationInView:self.window];
    finger = _downKnown ? here.y - _downPoint.y : [pan translationInView:self.window].y;
  }
  if (pan.state == UIGestureRecognizerStateEnded || pan.state == UIGestureRecognizerStateCancelled || pan.state == UIGestureRecognizerStateFailed) _dragDriver = nil;
  switch (pan.state) {
    case UIGestureRecognizerStateBegan: {
      [self cancelLargeContentViewers];
      [self stop];
      _interrupted = NO;
      if (_dismissHold) {
        // The first drag after a dismissal starts from rest (the component has put its values back by then).
        _dismissHold = NO;
        _position = [self detent:_restIndex];
      }
      _base = [self detent:_restIndex];
      _position = [self band:_position];
      _raw = _position;
      _travel = 0;
      {
        // The travel since touch-down, from the touch itself: UIKit's translation at .began leaves out its threshold.
        CGPoint here = [pan locationInView:self.window];
        double sinceDown = _downKnown ? (_axisX ? here.x - _downPoint.x : here.y - _downPoint.y) : finger;
        _steps.begin(sinceDown, finger);
        _preRecognition = sinceDown - finger;
        const double downY = _downKnown ? _downPoint.y : here.y - finger;
        _downFromBottom = !_axisX && self.window != nil ? self.window.bounds.size.height - downY : INFINITY;
      }
      _viewMoved = NO;
      _lastStepView = NO;
      _cancelledReact = NO;
      _threshold.begin((int)_restIndex);
      [self emitState:@"dragging"];
      // Catch up: UIKit recognizes the pan only after its movement threshold (about 10 pt); the travel since touch-down
      // is the first step, so the surface stays under the finger from here on (UIKit's sheet does the same).
      [self step:_steps.step(finger)];
      break;
    }
    case UIGestureRecognizerStateChanged: {
      [self step:_steps.step(finger)];
      break;
    }
    case UIGestureRecognizerStateEnded:
    case UIGestureRecognizerStateCancelled:
    case UIGestureRecognizerStateFailed: {
      CGPoint vel = [pan velocityInView:self.window];
      double v = [self panReleaseVelocity:(_axisX ? vel.x : vel.y) now:CACurrentMediaTime()]; // pt/s
      if (pan.state != UIGestureRecognizerStateEnded) {
        [self unpin];
        _velocity = 0;
        [self moveToIndex:_restIndex chosen:NO];
        break;
      }
      if (_lastStepView && _target != nil && !_axisX) {
        // The view owned the last step: it settles, and the content does not coast (or bounce) under it on the same
        // fling: still held at its top, its deceleration is stopped once UIKit has started it (after this event).
        [self haltContent];
        [self releaseWithVelocity:v];
        break;
      }
      [self unpin];
      if (!_viewMoved && _position <= [self first] + 0.5 && _target != nil) {
        // The content scrolled through the whole drag: it decelerates itself; the view rests where it is.
        [self emitState:@"idle"];
        break;
      }
      if (_lastStepView == NO && _target != nil && _position <= [self first] + 0.5) {
        // Let go while scrolling the content: it coasts on by itself; the view rests at its first detent.
        _velocity = 0;
        [self moveToIndex:0 chosen:_restIndex != 0];
        break;
      }
      [self releaseWithVelocity:v];
      break;
    }
    default:
      break;
  }
}

/** One step of the finger (pt along the axis): to the view (moved, banded) or, over a scroll view, shared with the content (dragSnapSplit). */
- (void)step:(double)delta
{
  if (_target == nil || _axisX) {
    _lastStepView = YES;
    [self moveViewBy:delta];
    return;
  }
  if (delta == 0) return;
  double view = 0, content = 0;
  if (_contentLatched) {
    // A drag that began with the content scrolled at the first detent stays the content's (it rubber-bands at its top).
    _lastStepView = NO;
    [self unpin];
    return;
  }
  [self split:delta view:&view content:&content];
  if (view == 0) {
    // The content's own pan scrolls it (its deceleration on release stays UIKit's).
    _lastStepView = NO;
    [self unpin];
    return;
  }
  _lastStepView = YES;
  // Held where it is while the view moves; a step down that first brings the content back to its top lands it there.
  if (content > 0) [self pinAt:[self contentTop]];
  else if (!_pinning && _position > [self first] + 0.5) [self pinAt:_downOffset]; // a pan that began first may have nudged it
  else [self pin];
  [self moveViewBy:view];
  if (content < 0) {
    // The step that carries the view onto its first detent: the rest of it scrolls the content on, so finger travel =
    // view travel + content travel (no hitch at the boundary). The content owns the drag from here.
    UIScrollView *target = _target;
    const CGFloat from = _pinnedY;
    [self unpin];
    // Clamped at the content's far end, as its own scrolling is.
    const UIEdgeInsets inset = target.adjustedContentInset;
    const CGFloat maxY = MAX([self contentTop], target.contentSize.height + inset.bottom - target.bounds.size.height);
    target.contentOffset = CGPointMake(target.contentOffset.x, MIN(maxY, from - content));
    [target.panGestureRecognizer setTranslation:CGPointZero inView:target];
    _lastStepView = NO;
  }
}

/** Moves the view by `delta` (pt; banded past its ends), emitting the frame. */
- (void)moveViewBy:(double)delta
{
  if (delta == 0) return;
  if (!_cancelledReact) {
    _cancelledReact = YES;
    [self cancelReactTouches];
  }
  _viewMoved = YES;
  _lastMoveAt = CACurrentMediaTime();
  _travel += delta;
  double next = _raw + delta;
  // Over the content, the view stops at its first detent going up: the rest of the step is the content's (split).
  if (_target != nil && !_axisX && next < [self first] && delta < 0) next = [self first];
  _raw = next;
  _position = [self band:_raw];
  [self emitFrame];
  [self reportThreshold];
}

/** onDragThreshold (r2): the release target changed, past the hysteresis (AstryxDragThreshold.h). */
- (void)reportThreshold
{
  AstryxDragEdges e = [self edges];
  // With stepPerFling the dismiss line on the drag's side is a step line, as releaseAt treats it: the drag's direction from
  // its base decides which.
  const int stepDirection = _stepPerFling ? (_position > _base ? 1 : _position < _base ? -1 : 0) : 0;
  const int target = _threshold.update(_position, _detents, e.dismissBefore, e.dismissAfter, _canDismiss, stepDirection);
  if (target == kAstryxDragThresholdNone) return;
  if (auto emitter = [self dragEmitter]) {
    emitter->onDragThreshold(AstryxDragSnapEventEmitter::OnDragThreshold{.target = target, .axis = _axisX ? "x" : "y"});
  }
}

/** UIKit's release velocity, or none once the finger has been still before lifting (dragSnapReleaseVelocity). */
- (double)panReleaseVelocity:(double)vPtPerS now:(CFTimeInterval)now
{
  return AstryxDragReleaseVelocity(vPtPerS, (now - _lastMoveAt) * 1000.0);
}

- (void)releaseWithVelocity:(double)vPtPerS
{
  NSInteger dismiss = 0;
  BOOL attempted = NO;
  NSInteger index = [self releaseAt:_position raw:_raw velocity:vPtPerS / 1000.0 travel:_travel dismissible:_canDismiss dismiss:&dismiss attempted:&attempted];
  auto emitter = [self dragEmitter];
  if (dismiss != 0) {
    _velocity = 0;
    [self emitState:@"idle"];
    // The release velocity (pt/ms along the axis) rides along, so the component's exit continues at the finger's speed.
    _dismissHold = YES;
    if (emitter) emitter->onDragDismiss(AstryxDragSnapEventEmitter::OnDragDismiss{.axis = _axisX ? "x" : "y", .direction = (int)dismiss, .velocity = AstryxDragDismissVelocity(vPtPerS)});
    return;
  }
  if (attempted && emitter) emitter->onDragDismissAttempt(AstryxDragSnapEventEmitter::OnDragDismissAttempt{});
  _velocity = vPtPerS;
  [self moveToIndex:index chosen:YES];
}

#pragma mark Motion

- (void)snapTo:(NSInteger)index animated:(BOOL)animated
{
  _dismissHold = NO;
  if (_detents.empty()) return;
  _velocity = 0;
  NSInteger to = MAX(0, MIN((NSInteger)_detents.size() - 1, index));
  if (!animated) {
    [self stop];
    _goalIndex = to;
    _goalChosen = NO;
    _position = [self detent:to];
    [self emitFrame];
    [self finish];
    return;
  }
  [self moveToIndex:to chosen:NO];
}

- (void)placeAt:(double)position index:(NSInteger)index
{
  _dismissHold = NO;
  [self stop];
  _position = position;
  _restIndex = MAX(0, MIN((NSInteger)_detents.size() - 1, index));
  [self emitFrame];
}

- (void)handleCommand:(const NSString *)commandName args:(const NSArray *)args
{
  RCTAstryxDragSnapHandleCommand(self, commandName, args);
}

- (void)moveToIndex:(NSInteger)index chosen:(BOOL)chosen
{
  [self stop];
  _goalIndex = index;
  _goalChosen = chosen;
  _goal = [self detent:index];
  if ([self reduceMotion] || fabs(_position - _goal) < 0.5) {
    _position = _goal;
    _velocity = 0;
    [self emitFrame];
    [self finish];
    return;
  }
  _moving = YES;
  // The view's own moves (not a release's settle) run on the timed curve when it has one (moveDuration).
  _timed = (!chosen || _moveSettles) && _moveDuration > 0;
  _timedFrom = _position;
  _timedElapsed = 0;
  [self emitState:@"settling"];
  [[self driver] start];
}

/** The view's display-link driver (AstryxSpringDriver: one per view), made on first use. */
- (AstryxSpringDriver *)driver
{
  if (_driver == nil) {
    _driver = [[AstryxSpringDriver alloc] initWithOwner:self frameHandler:^(id owner, CFTimeInterval dt) {
      [(AstryxDragSnap *)owner tick:dt];
    }];
  }
  return _driver;
}

- (void)stop
{
  [_driver stop];
  _moving = NO;
  _timed = NO;
}

- (void)tick:(CFTimeInterval)dt
{
  if (_timed) {
    _timedElapsed += dt;
    const double share = MIN(1.0, _timedElapsed * 1000.0 / _moveDuration);
    _position = _timedFrom + (_goal - _timedFrom) * AstryxDragCubicBezier(_moveEasing[0], _moveEasing[1], _moveEasing[2], _moveEasing[3], share);
    _velocity = 0;
    if (share >= 1) {
      _position = _goal;
      [self stop];
      [self emitFrame];
      [self finish];
      return;
    }
    [self emitFrame];
    return;
  }
  // The spring from the release velocity, clamped at the goal (AstryxSpring.h: 1/240 s substeps).
  astryx::motion::SpringState spring{_position, _velocity};
  BOOL landed = astryx::motion::stepClamped(spring, _goal, {_stiffness, _damping, _mass}, dt);
  _position = spring.position;
  _velocity = spring.velocity;
  if (landed) {
    [self stop];
    [self emitFrame];
    [self finish];
    return;
  }
  [self emitFrame];
}

- (void)finish
{
  _restIndex = _goalIndex;
  [self emitState:@"idle"];
  auto emitter = [self dragEmitter];
  if (emitter) emitter->onDragSnap(AstryxDragSnapEventEmitter::OnDragSnap{.index = (int)_goalIndex, .chosen = (bool)_goalChosen});
}

#pragma mark Events

- (void)emitFrame
{
  CGFloat size = _axisX ? self.bounds.size.width : self.bounds.size.height;
  double progress = size > 0 ? MIN(1.0, fabs(_position - [self first]) / size) : 0;
  AstryxDragEmitFrame(self, [self dragEmitter], _axisX ? _position : 0, _axisX ? 0 : _position, progress);
}

- (void)emitState:(NSString *)state
{
  auto emitter = [self dragEmitter];
  if (emitter) emitter->onDragStateChange(AstryxDragSnapEventEmitter::OnDragStateChange{.state = state.UTF8String, .axis = _axisX ? "x" : "y"});
}

- (void)didMoveToWindow
{
  [super didMoveToWindow];
  if (self.window == nil && _moving) {
    [self stop];
    _position = _goal;
    _velocity = 0;
    [self emitFrame];
    [self finish];
  }
  if (self.window == nil) {
    _interrupted = NO;
    _dismissHold = NO;
    [self unpin];
    // A detached view holds nothing on a list that may outlive it (its pan's target is re-taken on the next touch).
    [_contentPan removeTarget:self action:@selector(onPan:)];
    _contentPan = nil;
    _dragDriver = nil;
  }
}

@end

Class<RCTComponentViewProtocol> AstryxDragSnapCls(void)
{
  return AstryxDragSnap.class;
}
