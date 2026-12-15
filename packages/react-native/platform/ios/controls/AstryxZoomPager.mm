// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxZoomPager: the native zoomable pager behind the library's `gestures` engine (stage 3), the twin of
// android/…/gestures/AstryxZoomPager.kt. It ports the library's rules (platform/gestures/zoomPager), which the drawn
// pager uses too.
//
// - Children: the component's strip and pages (it draws nothing). The view owns the strip's x, the current page's zoom
//   (scale, x, y) and the dismiss drag (x, y), in pt, and emits them every frame for Animated's native driver
//   (AstryxPagerEmitFrame: the legacy event-dispatcher post unless the C++ Animated backend is on, as AstryxSwipeRow).
//   JavaScript hears onPagerIndexChange, onPagerZoom, onPagerDismiss, onPagerTap and onPagerSwipeUp.
// - Gestures: a one-finger UIPanGestureRecognizer decides its gesture when it begins (zoomPagerMode: pan when zoomed,
//   page when horizontal, dismiss or swipe-up when vertical; with dismissRight a drag toward the trailing side — right,
//   left under RTL — at 1× is a dismiss too, whose progress is the larger of its two distances); a UIPinchGestureRecognizer runs with it and zooms about the
//   fingers' midpoint (pinchAnchor, pinchZoom), putting a page drag back to its page and a dismiss drag back in place; a
//   pinch that ends zoomed hands on to the pan from where it is. A double-tap recognizer zooms to the tapped point or back
//   out (doubleTapZoom); the single tap waits for it to fail (UIKit's double-tap window). Enclosing pans and iOS 26+'s
//   full-width back swipe wait for the pager's pan; a swipe toward the trailing side on the first page with nothing to
//   do (at 1× without dismissRight, or zoomed at the page's leading edge) fails the pan, so the back swipe takes it
//   (yieldsToContentPop). React Native's touch is cancelled when a gesture begins.
// - panRequiresTwoFingers (a single-image viewer, as a native reference app's): one finger never pans or pages, at any
//   zoom. The only one-finger drag that does anything is one toward the trailing side (oneFingerCloses): iOS 26+'s
//   full-width back swipe takes it when it can begin (the pan fails, the content pop proceeds: UIKit's own feel, threshold
//   and flick), else the pager's own close (dismissRight) at any zoom. Two fingers zoom and pan (the pinch follows the
//   fingers' midpoint, rubber-banded at the edges) and never hand on to a one-finger pan.
// - Motion: timed page settles (pageMs) and zoom changes (zoomMs) with ease-out, a spring back for the dismiss drag from the
//   release speed (AstryxSpring.h), and a zoomed pan's release glide (AstryxZoomGlide.h, revision 3: UIScrollView's decay
//   at `decelerationRate`, a spring back past an edge; as direct manipulation it glides under Reduce Motion too), on the
//   view's AstryxSpringDriver. A touch-down stops a page settle or a glide where it is; a page drag continues from there, a touch that
//   ends without one resumes it. Reduce Motion (prop or the system setting): jumps. RTL (prop): the next page is on the
//   left.
// - Commands: setIndex(index, animated), resetZoom(animated), toggleZoom(x, y), zoomTo(scale, x, y, animated).
// a11y-alternative: React Native's accessibilityActions prop — this RCTViewComponentView builds the VoiceOver custom actions
// from it, so the library component passes the actions that run what the gesture runs (docs/architecture/gesture-accessibility.md).
#import "AstryxZoomPager.h"
#import <AstryxPlatform/AstryxViewControllerBoundary.h>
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
#import "AstryxZoomGlide.h"
#import "AstryxSpringDriver.h"

using namespace facebook::react;

#pragma mark - Frame delivery (the one place the legacy route lives)

@interface AstryxPagerFrameEvent : NSObject <RCTEvent>
- (instancetype)initWithTag:(NSNumber *)tag body:(NSDictionary *)body;
@end

@implementation AstryxPagerFrameEvent {
  NSDictionary *_body;
}
@synthesize viewTag = _viewTag;
@synthesize eventName = _eventName;

- (instancetype)initWithTag:(NSNumber *)tag body:(NSDictionary *)body
{
  if (self = [super init]) {
    _viewTag = tag;
    _eventName = @"onPagerFrame";
    _body = body;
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

typedef struct {
  double strip, scale, x, y, dragX, dragY, progress;
} AstryxPagerFrame;

/**
 * Hands one frame to Animated's native driver: the default backend observes only the legacy RCTEventDispatcher, so the
 * frame is posted through RCTNotifyEventDispatcherObserversOfEvent_DEPRECATED (Fabric ScrollView's native-driver
 * onScroll route; nothing reaches JavaScript); with the C++ Animated backend on, a Fabric direct event instead.
 */
static void AstryxPagerEmitFrame(UIView *view, const std::shared_ptr<const AstryxZoomPagerEventEmitter> &emitter, AstryxPagerFrame f)
{
  if (ReactNativeFeatureFlags::cxxNativeAnimatedEnabled() && ReactNativeFeatureFlags::useSharedAnimatedBackend()) {
    if (emitter) {
      emitter->onPagerFrame(AstryxZoomPagerEventEmitter::OnPagerFrame{
          .strip = f.strip, .scale = f.scale, .x = f.x, .y = f.y, .dragX = f.dragX, .dragY = f.dragY, .progress = f.progress});
    }
    return;
  }
  NSDictionary *body = @{@"strip" : @(f.strip), @"scale" : @(f.scale), @"x" : @(f.x), @"y" : @(f.y), @"dragX" : @(f.dragX), @"dragY" : @(f.dragY), @"progress" : @(f.progress)};
  AstryxPagerFrameEvent *event = [[AstryxPagerFrameEvent alloc] initWithTag:@(view.tag) body:body];
  [[NSNotificationCenter defaultCenter] postNotificationName:RCTNotifyEventDispatcherObserversOfEvent_DEPRECATED
                                                      object:nil
                                                    userInfo:@{@"event" : event}];
}

#pragma mark - Touch-down watcher

@interface AstryxPagerTouchWatcher : UIGestureRecognizer
@property (nonatomic, copy) void (^onDown)(void);
@property (nonatomic, copy) void (^onUp)(void);
/** A second (or later) finger came down on the view while one was already there. */
@property (nonatomic, copy) void (^onMoreTouches)(void);
/** The current touch's first finger (for asking the system back swipe's delegate about it). */
@property (nonatomic, weak, readonly, nullable) UITouch *firstTouch;
@end

@implementation AstryxPagerTouchWatcher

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
  if (self.numberOfTouches <= touches.count) _firstTouch = touches.anyObject;
  if (self.numberOfTouches <= touches.count && self.onDown) self.onDown();
  if (self.numberOfTouches >= 2 && self.onMoreTouches) self.onMoreTouches();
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

typedef NS_ENUM(NSInteger, AstryxPagerMode) { AstryxPagerModeIdle, AstryxPagerModePage, AstryxPagerModeDismiss, AstryxPagerModeUp, AstryxPagerModePan, AstryxPagerModePinch };

/** A timed value: from → to over `ms` with ease-out cubic. */
typedef struct {
  BOOL active;
  double from, to, ms;
  CFTimeInterval start;
} AstryxTimed;

static void AstryxTimedBegin(AstryxTimed *t, double current, double target, double ms)
{
  t->from = current;
  t->to = target;
  t->ms = ms;
  t->start = CACurrentMediaTime();
  t->active = ms > 0 && fabs(target - current) > 0.01;
}

static double AstryxTimedValue(AstryxTimed *t, CFTimeInterval now)
{
  if (!t->active) return t->to;
  double p = MIN(1.0, (now - t->start) * 1000.0 / t->ms);
  if (p >= 1) t->active = NO;
  double eased = 1 - pow(1 - p, 3);
  return t->from + (t->to - t->from) * eased;
}

@interface AstryxZoomPager () <RCTAstryxZoomPagerViewProtocol, UIGestureRecognizerDelegate>
@end

@implementation AstryxZoomPager {
  UIPanGestureRecognizer *_pan;
  UIPanGestureRecognizer *_pan2; // panRequiresTwoFingers: a two-finger slide pans a zoomed page (no spread change needed)
  __weak UIView *_touchView; // the view the current touch hit (inner gesture owners are asked about it)
  UIPinchGestureRecognizer *_pinch;
  UITapGestureRecognizer *_doubleTap;
  UITapGestureRecognizer *_singleTap;
  AstryxPagerTouchWatcher *_watcher;
  AstryxSpringDriver *_driver;
  // Props.
  NSInteger _count, _indexProp;
  double _viewportWidth, _viewportHeight, _contentWidth, _contentHeight;
  BOOL _rtl, _reduceMotionProp, _enabled;
  double _zoomMax, _doubleTapZoom, _pinchSlack, _rubber, _pageShare, _pageFling, _dismissDistance, _dismissFling, _panPageShare, _pageMs, _zoomMs;
  BOOL _dismissRight;
  double _dismissDistanceRight;
  double _dismissFlingRight;
  BOOL _dismissTrailing; // the dismiss drag started toward the trailing side (dismissAxisOf), not down
  BOOL _twoFingerPan;    // panRequiresTwoFingers
  BOOL _doubleTapCenters; // doubleTapCenters
  BOOL _twoFingerTouch;   // panRequiresTwoFingers: a second finger came down during this touch (never the one-finger close)
  // State.
  NSInteger _index, _seatedIndex;
  double _seatedWidth;
  double _strip, _zs, _zx, _zy, _dragX, _dragY, _dragVX, _dragVY;
  AstryxPagerMode _mode;
  double _stripFrom, _panX, _panY;
  CGPoint _panOrigin;
  double _pinchS0, _anchorX, _anchorY;
  BOOL _cancelledReact;
  // Motion.
  AstryxTimed _stripAnim, _sAnim, _xAnim, _yAnim;
  NSInteger _stripTarget;
  BOOL _stripInterrupted, _dragSpring;
  // The zoomed pan's release glide on each axis (AstryxZoomGlide.h: UIScrollView's decay, then the edge spring).
  astryx::controls::ZoomGlideAxis _glideX, _glideY;
  double _decelerationRate; // decelerationRate (revision 3): the share of the glide's velocity kept per ms
}

+ (ComponentDescriptorProvider)componentDescriptorProvider
{
  return concreteComponentDescriptorProvider<AstryxZoomPagerComponentDescriptor>();
}

+ (BOOL)shouldBeRecycled
{
  return NO;
}

- (instancetype)initWithFrame:(CGRect)frame
{
  if (self = [super initWithFrame:frame]) {
    static const auto defaultProps = std::make_shared<const AstryxZoomPagerProps>();
    _props = defaultProps;
    _count = 1;
    _enabled = YES;
    _zs = 1;
    _seatedIndex = -1;
    _seatedWidth = -1;
    _zoomMax = 4;
    _doubleTapZoom = 2.5;
    _pinchSlack = 0.6;
    _rubber = 0.35;
    _pageShare = 0.18;
    _pageFling = 0.45;
    _dismissDistance = 96;
    _dismissFling = 0.6;
    _panPageShare = 0.22;
    _pageMs = 300;
    _zoomMs = 250;
    _decelerationRate = astryx::controls::kZoomDecelerationFast;
    _pan = [[UIPanGestureRecognizer alloc] initWithTarget:self action:@selector(onPan:)];
    _pan.delegate = self;
    _pan.maximumNumberOfTouches = 1;
    [self addGestureRecognizer:_pan];
    _pan2 = [[UIPanGestureRecognizer alloc] initWithTarget:self action:@selector(onPan2:)];
    _pan2.delegate = self;
    _pan2.minimumNumberOfTouches = 2;
    _pan2.maximumNumberOfTouches = 2;
    [self addGestureRecognizer:_pan2];
    _pinch = [[UIPinchGestureRecognizer alloc] initWithTarget:self action:@selector(onPinch:)];
    _pinch.delegate = self;
    [self addGestureRecognizer:_pinch];
    _doubleTap = [[UITapGestureRecognizer alloc] initWithTarget:self action:@selector(onDoubleTap:)];
    _doubleTap.numberOfTapsRequired = 2;
    _doubleTap.delegate = self;
    [self addGestureRecognizer:_doubleTap];
    _singleTap = [[UITapGestureRecognizer alloc] initWithTarget:self action:@selector(onSingleTap:)];
    _singleTap.delegate = self;
    [_singleTap requireGestureRecognizerToFail:_doubleTap];
    [self addGestureRecognizer:_singleTap];
    __weak __typeof(self) weakSelf = self;
    _watcher = [[AstryxPagerTouchWatcher alloc] initWithTarget:nil action:nil];
    _watcher.delegate = self;
    _watcher.onDown = ^{
      [weakSelf touchDown];
    };
    _watcher.onUp = ^{
      [weakSelf touchUp];
    };
    _watcher.onMoreTouches = ^{
      [weakSelf moreTouchesDown];
    };
    [self addGestureRecognizer:_watcher];
  }
  return self;
}

- (std::shared_ptr<const AstryxZoomPagerEventEmitter>)pagerEmitter
{
  if (!_eventEmitter) return nullptr;
  return std::static_pointer_cast<const AstryxZoomPagerEventEmitter>(_eventEmitter);
}

- (void)updateProps:(const Props::Shared &)props oldProps:(const Props::Shared &)oldProps
{
  const auto &next = *std::static_pointer_cast<const AstryxZoomPagerProps>(props);
  _count = MAX(1, next.count);
  _indexProp = next.pagerIndex;
  _viewportWidth = next.viewportWidth;
  _viewportHeight = next.viewportHeight;
  _contentWidth = next.contentWidth;
  _contentHeight = next.contentHeight;
  _rtl = next.rtl;
  _reduceMotionProp = next.reduceMotion;
  _enabled = next.pagerEnabled;
  _zoomMax = next.zoomMax;
  _doubleTapZoom = next.doubleTapZoom;
  _pinchSlack = next.pinchSlack;
  _rubber = next.rubber;
  _pageShare = next.pageShare;
  _pageFling = next.pageFling;
  _dismissDistance = next.dismissDistance;
  _dismissFling = next.dismissFling;
  _dismissRight = next.dismissRight;
  _twoFingerPan = next.panRequiresTwoFingers;
  _doubleTapCenters = next.doubleTapCenters;
  _dismissDistanceRight = next.dismissDistanceRight > 0 ? next.dismissDistanceRight : next.dismissDistance;
  _dismissFlingRight = next.dismissFlingRight;
  _panPageShare = next.panPageShare;
  _pageMs = next.pageMs;
  _zoomMs = next.zoomMs;
  _decelerationRate = astryx::controls::zoomDecelerationRate(next.decelerationRate == AstryxZoomPagerDecelerationRate::Normal);
  for (UIGestureRecognizer *recognizer in @[ _pan, _pinch, _doubleTap, _singleTap ]) recognizer.enabled = _enabled;
  [super updateProps:props oldProps:oldProps];
}

- (void)finalizeUpdates:(RNComponentViewUpdateMask)updateMask
{
  [super finalizeUpdates:updateMask];
  // An outside index change or a new width re-seats the strip at 1×.
  NSInteger wanted = MAX(0, MIN(_count - 1, _indexProp));
  if (_mode == AstryxPagerModePage || _stripAnim.active) return;
  if (wanted != _seatedIndex || [self width] != _seatedWidth) {
    _seatedIndex = wanted;
    _seatedWidth = [self width];
    _index = wanted;
    _stripTarget = wanted;
    _strip = [self stripAt:wanted];
    [self stopZoomAnimation];
    _zs = 1;
    _zx = 0;
    _zy = 0;
    _dragX = 0;
    _dragY = 0;
    [self emitFrame];
  }
}

#pragma mark Geometry and rules (zoomPager.ts)

- (double)width
{
  return _viewportWidth > 0 ? _viewportWidth : self.bounds.size.width;
}

- (double)height
{
  return _viewportHeight > 0 ? _viewportHeight : self.bounds.size.height;
}

- (double)dir
{
  return _rtl ? -1 : 1;
}

- (double)stripAt:(NSInteger)i
{
  return -i * [self width] * [self dir];
}

- (BOOL)reduceMotion
{
  return _reduceMotionProp || UIAccessibilityIsReduceMotionEnabled();
}

/**
 * panRequiresTwoFingers' one-finger rule, in one place: only a drag mostly horizontal toward the trailing side (right;
 * left under RTL) does anything (the back swipe, or the pager's close). Vertical and leading-side drags do nothing.
 */
static BOOL AstryxOneFingerCloses(CGPoint d, double dir)
{
  return fabs(d.x) > fabs(d.y) && d.x * dir > 0;
}

static double AstryxClamp(double v, double lo, double hi)
{
  return MIN(hi, MAX(lo, v));
}

- (double)rubberBand:(double)v lo:(double)lo hi:(double)hi
{
  if (v < lo) return lo + (v - lo) * _rubber;
  if (v > hi) return hi + (v - hi) * _rubber;
  return v;
}

- (double)boundsX:(double)s
{
  return MAX(0, (_contentWidth * s - [self width]) / 2);
}

- (double)boundsY:(double)s
{
  return MAX(0, (_contentHeight * s - [self height]) / 2);
}

#pragma mark Gesture relations

- (BOOL)gestureRecognizer:(UIGestureRecognizer *)recognizer shouldReceiveTouch:(UITouch *)touch
{
  if (recognizer == _pan) _touchView = touch.view;
  return YES;
}

- (BOOL)gestureRecognizerShouldBegin:(UIGestureRecognizer *)recognizer
{
  if (!_enabled) return NO;
  // The two-finger pan: only with panRequiresTwoFingers, and only zoomed (two fingers at 1× move nothing).
  if (recognizer == _pan2) return _twoFingerPan && _zs > 1.01;
  if (recognizer == _pan) {
    // A gesture owner inside the pager that owns this drag keeps it (the pages themselves take no touches).
    CGPoint t = [_pan translationInView:self];
    if (hypot(t.x, t.y) < 2) t = [_pan velocityInView:self];
    if (AstryxInnerGestureOwnerClaims(_touchView, self, t)) return NO;
    if ([self oneFingerOnly]) {
      // One finger never pans: a drag toward the trailing side is the system back swipe's when it can begin (this pan
      // fails, the content pop that waits for it proceeds), else the pager's own close; any other drag does nothing.
      // A touch that had two fingers at any point: never the close.
      if (!AstryxOneFingerCloses(t, [self dir])) return NO;
      if (_twoFingerTouch || _watcher.numberOfTouches >= 2) return NO;
      // The pop only when it will really begin for this touch (its delegate asked too); else the pager's own close.
      if (AstryxContentPopCanBegin(self, _watcher.firstTouch)) return NO;
      return _dismissRight;
    }
    // A swipe toward the trailing side with nothing for the pager to do goes to the full-width back swipe (which waits
    // for this pan): the pan fails, the content pop proceeds.
    if ([self yieldsToContentPop:t]) return NO;
  }
  return YES;
}

/** panRequiresTwoFingers on a single page: one finger never pans or pages. */
- (BOOL)oneFingerOnly
{
  return _twoFingerPan && _count <= 1;
}

/**
 * Whether a drag starting with `d` is the full-width back swipe's (iOS 26+'s content pop, when one can pop): mostly
 * horizontal toward the trailing side (right; left under RTL), on the first page (no page in that direction), and with
 * nothing to pan there: at 1× without dismissRight (which makes that drag the viewer's own dismiss), or zoomed with the
 * page already panned to its leading edge — a zoomed page pans until that edge, and the next swipe goes back, as Photos
 * hands on. Before this, one page at 1× never failed the pan, so the back swipe was dead on pictures.
 */
- (BOOL)yieldsToContentPop:(CGPoint)d
{
  if (!(fabs(d.x) > fabs(d.y) && d.x * [self dir] > 0) || _index > 0) return NO;
  if (_zs > 1.01) {
    if (_zx * [self dir] < [self boundsX:_zs] - 0.5) return NO;
  } else if (_dismissRight) {
    return NO;
  }
  return AstryxContentPopCanBegin(self, _watcher.firstTouch);
}


- (BOOL)gestureRecognizer:(UIGestureRecognizer *)recognizer shouldRecognizeSimultaneouslyWithGestureRecognizer:(UIGestureRecognizer *)other
{
  if (recognizer == _watcher || other == _watcher) return YES;
  // The pinch runs with the pan (a pinch that ends zoomed hands on to the pan).
  if ((recognizer == _pan2 && other == _pinch) || (recognizer == _pinch && other == _pan2)) return YES;
  return (recognizer == _pan && other == _pinch) || (recognizer == _pinch && other == _pan);
}

/** iOS 26+'s full-width back swipe (a UIScreenEdgePanGestureRecognizer subclass, told apart by identity). */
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
  // The viewer owns every drag in it: enclosing pans (and the full-width back swipe) wait for the pager's. The back
  // swipe waits for the pan only (yieldsToContentPop fails it for the drags that are the back swipe's): a one-finger
  // drag never ends the pinch, which would hold the back swipe for the whole touch.
  if (recognizer != _pan && recognizer != _pinch) return NO;
  if ([self isContentPop:other]) return recognizer == _pan;
  if (![other isKindOfClass:UIPanGestureRecognizer.class] || [other isKindOfClass:UIScreenEdgePanGestureRecognizer.class]) return NO;
  return other.view != nil && other.view != self && [self isDescendantOfView:other.view];
}

- (void)cancelReactTouches
{
  if (_cancelledReact) return;
  _cancelledReact = YES;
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

#pragma mark Touch

- (void)touchDown
{
  _cancelledReact = NO;
  // A new touch (its first finger): the two-finger mark starts over.
  _twoFingerTouch = NO;
  // A touch-down stops a release glide where it is (UIScrollView's): a pan from here starts at the picture's place.
  [self stopGlide];
  if (!_stripAnim.active) return;
  // Interruptible: a page settle stops where the strip is. The page it was heading to becomes the current one now
  // (onPagerIndexChange), so a drag from here is judged against it — a second flick turns one page further, not to the
  // same page again — and the component mounts that page's neighbours while the finger is down.
  _strip = AstryxTimedValue(&_stripAnim, CACurrentMediaTime());
  _stripAnim.active = NO;
  _stripInterrupted = YES;
  [self finishPage];
}

- (void)touchUp
{
  if (!_stripInterrupted) return;
  if (_pan.state == UIGestureRecognizerStateBegan || _pan.state == UIGestureRecognizerStateChanged) return;
  _stripInterrupted = NO;
  [self goTo:_stripTarget animated:YES];
}

/**
 * panRequiresTwoFingers: a second finger on the pager makes this touch a two-finger gesture (zoom and pan), never the
 * system back swipe. The navigation controller's back swipes still in Possible fail for this touch (disable + re-enable
 * fails a recognizer that has not begun; it rejoins from the next touch); one that already began — a one-finger back
 * swipe under way — keeps going.
 */
- (void)moreTouchesDown
{
  if (!_twoFingerPan) return;
  // Sticky for the touch: after a pinch the finger left behind never becomes the one-finger close (the watcher fails on
  // the first lift and stops counting).
  _twoFingerTouch = YES;
  for (UIResponder *responder = self.nextResponder; responder; responder = responder.nextResponder) {
    if (AstryxResponderIsViewControllerBoundary(responder)) break; // a namespaced runtime's edge
    if (![responder isKindOfClass:UINavigationController.class]) continue;
    UINavigationController *navigation = (UINavigationController *)responder;
    NSMutableArray<UIGestureRecognizer *> *swipes = [NSMutableArray array];
    if (navigation.interactivePopGestureRecognizer != nil) [swipes addObject:navigation.interactivePopGestureRecognizer];
#if defined(__IPHONE_26_0) && __IPHONE_OS_VERSION_MAX_ALLOWED >= __IPHONE_26_0
    if (@available(iOS 26.0, *)) {
      if ([navigation respondsToSelector:@selector(interactiveContentPopGestureRecognizer)] && navigation.interactiveContentPopGestureRecognizer != nil) {
        [swipes addObject:navigation.interactiveContentPopGestureRecognizer];
      }
    }
#endif
    for (UIGestureRecognizer *swipe in swipes) {
      if (swipe.enabled && swipe.state == UIGestureRecognizerStatePossible) {
        swipe.enabled = NO;
        swipe.enabled = YES;
      }
    }
    return;
  }
}

/** The two-finger pan (panRequiresTwoFingers, zoomed): a slide with no spread change; the pinch takes over once it begins. */
- (void)onPan2:(UIPanGestureRecognizer *)pan
{
  CGPoint t = [pan translationInView:self];
  switch (pan.state) {
    case UIGestureRecognizerStateBegan:
      [self cancelReactTouches];
      if (_mode == AstryxPagerModePinch) return;
      if (_mode == AstryxPagerModeDismiss) [self springDragBack];
      _mode = AstryxPagerModePan;
      _panX = _zx;
      _panY = _zy;
      _panOrigin = t;
      [self stopZoomAnimation];
      break;
    case UIGestureRecognizerStateChanged:
      if (_mode != AstryxPagerModePan) return;
      // zoomPan, from the fingers' midpoint travel.
      _zx = [self rubberBand:_panX + t.x - _panOrigin.x lo:-[self boundsX:_zs] hi:[self boundsX:_zs]];
      _zy = [self rubberBand:_panY + t.y - _panOrigin.y lo:-[self boundsY:_zs] hi:[self boundsY:_zs]];
      [self emitFrame];
      break;
    case UIGestureRecognizerStateEnded:
    case UIGestureRecognizerStateCancelled:
    case UIGestureRecognizerStateFailed:
      if (_mode != AstryxPagerModePan) return;
      _mode = AstryxPagerModeIdle;
      [self settleZoom];
      break;
    default:
      break;
  }
}

- (void)onPan:(UIPanGestureRecognizer *)pan
{
  CGPoint t = [pan translationInView:self];
  switch (pan.state) {
    case UIGestureRecognizerStateBegan: {
      [self cancelReactTouches];
      if (_mode == AstryxPagerModePinch) return;
      CGPoint d = hypot(t.x, t.y) < 2 ? [pan velocityInView:self] : t;
      // zoomPagerMode. With panRequiresTwoFingers the pan began only as the pager's own close (gestureRecognizerShouldBegin),
      // at any zoom.
      if ([self oneFingerOnly]) _mode = AstryxPagerModeDismiss;
      else if (_zs > 1.01) _mode = AstryxPagerModePan;
      // With dismissRight only on the first page: from a later page a drag toward the trailing side goes back a page.
      else if (fabs(d.x) > fabs(d.y)) _mode = _dismissRight && d.x * [self dir] > 0 && _index <= 0 ? AstryxPagerModeDismiss : AstryxPagerModePage;
      else _mode = d.y > 0 ? AstryxPagerModeDismiss : AstryxPagerModeUp;
      // dismissAxisOf: the axis is the start's, so a drag that starts down and drifts sideways never closes as a right swipe.
      _dismissTrailing = _mode == AstryxPagerModeDismiss && fabs(d.x) > fabs(d.y);
      _stripInterrupted = NO;
      _stripFrom = _strip;
      _panX = _zx;
      _panY = _zy;
      _panOrigin = t;
      [self stopZoomAnimation];
      break;
    }
    case UIGestureRecognizerStateChanged: {
      double dx = t.x - _panOrigin.x, dy = t.y - _panOrigin.y;
      switch (_mode) {
        case AstryxPagerModePage: {
          // pagerDrag (from where an interrupted settle left the strip).
          double first = [self stripAt:0], last = [self stripAt:_count - 1];
          _strip = [self rubberBand:_stripFrom + dx lo:MIN(first, last) hi:MAX(first, last)];
          [self emitFrame];
          break;
        }
        case AstryxPagerModeDismiss:
          if ([self oneFingerOnly] && _twoFingerTouch) {
            // The touch had two fingers: the one-finger close holds the picture where it is.
            if (_dragX != 0 || _dragY != 0) {
              _dragX = 0;
              _dragY = 0;
              [self emitFrame];
            }
            break;
          }
          if (![self reduceMotion]) {
            // dismissDrag: down follows the finger (up rubber-banded); with dismissRight the trailing side follows and
            // the leading side is rubber-banded.
            _dragX = !_dismissRight || dx * [self dir] > 0 ? dx : dx * _rubber;
            _dragY = dy > 0 ? dy : dy * _rubber;
            [self emitFrame];
          }
          break;
        case AstryxPagerModePan:
          // zoomPan.
          _zx = [self rubberBand:_panX + dx lo:-[self boundsX:_zs] hi:[self boundsX:_zs]];
          _zy = [self rubberBand:_panY + dy lo:-[self boundsY:_zs] hi:[self boundsY:_zs]];
          [self emitFrame];
          break;
        default:
          break;
      }
      break;
    }
    case UIGestureRecognizerStateEnded:
    case UIGestureRecognizerStateCancelled:
    case UIGestureRecognizerStateFailed: {
      AstryxPagerMode mode = _mode;
      if (mode == AstryxPagerModePinch) return;
      _mode = AstryxPagerModeIdle;
      CGPoint v = [pan velocityInView:self];
      double vx = v.x / 1000.0, vy = v.y / 1000.0;
      double dx = t.x - _panOrigin.x, dy = t.y - _panOrigin.y;
      BOOL ended = pan.state == UIGestureRecognizerStateEnded;
      switch (mode) {
        case AstryxPagerModePage:
          [self goTo:ended ? [self pageReleaseTarget:vx] : _index animated:YES];
          break;
        case AstryxPagerModeDismiss: {
          // dismissRelease on the drag's axis: a downward start closes past the line or flung down (verticalRelease); a start toward the
          // trailing side (dismissRight) closes past dismissDistanceRight or flung that way, the trailing travel (or speed)
          // still dominant at release.
          BOOL close;
          if ([self oneFingerOnly] && _twoFingerTouch) {
            // A touch that had two fingers never closes (a second finger after the close began).
            close = NO;
          } else if (_dismissTrailing) {
            double along = dx * [self dir], speed = vx * [self dir], line = _dismissDistanceRight > 0 ? _dismissDistanceRight : _dismissDistance;
            double fling = _dismissFlingRight > 0 ? _dismissFlingRight : _dismissFling;
            close = (along > line && along > fabs(dy)) || (speed > fling && speed > fabs(vy));
          } else {
            close = dy > _dismissDistance || vy > _dismissFling;
          }
          if (ended && close) {
            auto emitter = [self pagerEmitter];
            if (emitter) emitter->onPagerDismiss(AstryxZoomPagerEventEmitter::OnPagerDismiss{});
          } else {
            // Back from the release speed, as the drag moved (the rubber-banded directions at the band's rate); a cancelled
            // touch, or one a second finger joined (the pan's velocity is then the fingers' centroid, not the drag's),
            // springs back from rest.
            CGPoint dragV = CGPointMake(!_dismissRight || dx * [self dir] > 0 ? v.x : v.x * _rubber, dy > 0 ? v.y : v.y * _rubber);
            [self springDragBackWithVelocity:ended && !_twoFingerTouch ? dragV : CGPointZero];
          }
          break;
        }
        case AstryxPagerModeUp:
          if (ended && (-dy > _dismissDistance / 2 || vy < -_dismissFling)) {
            auto emitter = [self pagerEmitter];
            if (emitter) emitter->onPagerSwipeUp(AstryxZoomPagerEventEmitter::OnPagerSwipeUp{});
          }
          break;
        case AstryxPagerModePan: {
          NSInteger target = ended ? [self panTurnTarget] : -1;
          if (target >= 0) [self goTo:target animated:YES];
          // A pinch handed on to this pan may have left the scale past its limits, and a cancelled pan has no fling:
          // those settle as usual; a released pan glides on with the finger's velocity.
          else if (!ended || _zs < 1 || _zs > _zoomMax) [self settleZoom];
          else [self glideWithVelocityX:vx y:vy];
          break;
        }
        default:
          break;
      }
      break;
    }
    default:
      break;
  }
}

/** pagerRelease, from the strip's offset off its rest position (the finger's travel unless interrupted). */
- (NSInteger)pageReleaseTarget:(double)vx
{
  double dx = _strip - [self stripAt:_index];
  double dir = [self dir];
  BOOL forward = dx * dir < -[self width] * _pageShare || vx * dir < -_pageFling;
  BOOL back = dx * dir > [self width] * _pageShare || vx * dir > _pageFling;
  NSInteger target = forward ? _index + 1 : back ? _index - 1 : _index;
  return MAX(0, MIN(_count - 1, target));
}

/** panPageTurn: −1 for none. */
- (NSInteger)panTurnTarget
{
  double over = _zx - AstryxClamp(_zx, -[self boundsX:_zs], [self boundsX:_zs]);
  if (fabs(over) <= [self width] * _panPageShare * _rubber) return -1;
  NSInteger target = over * [self dir] > 0 ? _index - 1 : _index + 1;
  return target >= 0 && target < _count ? target : -1;
}

- (void)onPinch:(UIPinchGestureRecognizer *)pinch
{
  CGPoint mid = [pinch locationInView:self];
  switch (pinch.state) {
    case UIGestureRecognizerStateBegan: {
      [self cancelReactTouches];
      // A pinch after a page drag or a dismiss drag puts them back first.
      if (_mode == AstryxPagerModePage) [self goTo:_index animated:NO];
      if (_mode == AstryxPagerModeDismiss) [self springDragBack];
      [self stopZoomAnimation];
      _mode = AstryxPagerModePinch;
      _pinchS0 = _zs;
      // pinchAnchor.
      _anchorX = (mid.x - [self width] / 2 - _zx) / _zs;
      _anchorY = (mid.y - [self height] / 2 - _zy) / _zs;
      break;
    }
    case UIGestureRecognizerStateChanged: {
      if (pinch.numberOfTouches < 2) break;
      // pinchZoom (the recognizer's scale is the spread ratio since it began).
      _zs = AstryxClamp(_pinchS0 * pinch.scale, 1 - _pinchSlack / 2, _zoomMax + _pinchSlack * 2);
      _zx = mid.x - [self width] / 2 - _anchorX * _zs;
      _zy = mid.y - [self height] / 2 - _anchorY * _zs;
      if (_twoFingerPan) {
        // The two-finger pan: past the zoomed page's edges the image resists (zoomPan's rubber band); the release settles.
        double bx = [self boundsX:MAX(_zs, 1)], by = [self boundsY:MAX(_zs, 1)];
        _zx = [self rubberBand:_zx lo:-bx hi:bx];
        _zy = [self rubberBand:_zy lo:-by hi:by];
      }
      [self emitFrame];
      break;
    }
    case UIGestureRecognizerStateEnded:
    case UIGestureRecognizerStateCancelled:
    case UIGestureRecognizerStateFailed: {
      BOOL panning = _pan.state == UIGestureRecognizerStateBegan || _pan.state == UIGestureRecognizerStateChanged;
      if (panning && _zs > 1.01 && !_twoFingerPan) {
        // One finger stays: a pan from here (never with panRequiresTwoFingers: the release settles).
        _mode = AstryxPagerModePan;
        _panX = _zx;
        _panY = _zy;
        _panOrigin = [_pan translationInView:self];
      } else {
        _mode = AstryxPagerModeIdle;
        [self settleZoom];
      }
      break;
    }
    default:
      break;
  }
}

- (void)onDoubleTap:(UITapGestureRecognizer *)tap
{
  CGPoint p = [tap locationInView:self];
  [self toggleZoomAtX:p.x y:p.y];
}

- (void)onSingleTap:(UITapGestureRecognizer *)tap
{
  auto emitter = [self pagerEmitter];
  if (emitter) emitter->onPagerTap(AstryxZoomPagerEventEmitter::OnPagerTap{});
  // UIKit delivers this action once the double tap failed, after React Native's event-beat observer ran in the pass:
  // without a wake the queued event waits for the next unrelated wake of the main run loop (AstryxPanZoomView.mm,
  // AstryxPanZoomRequestEventBeat, has the whole story).
  CFRunLoopWakeUp(CFRunLoopGetMain());
}

#pragma mark Motion

- (void)goTo:(NSInteger)target animated:(BOOL)animated
{
  NSInteger next = MAX(0, MIN(_count - 1, target));
  _stripTarget = next;
  _stripInterrupted = NO;
  if (!animated || [self reduceMotion]) {
    _strip = [self stripAt:next];
    _stripAnim.active = NO;
    [self finishPage];
    return;
  }
  AstryxTimedBegin(&_stripAnim, _strip, [self stripAt:next], _pageMs);
  if (!_stripAnim.active) {
    _strip = [self stripAt:next];
    [self finishPage];
    return;
  }
  [self startTicking];
}

- (void)finishPage
{
  NSInteger next = _stripTarget;
  if (next != _index) {
    _index = next;
    _seatedIndex = next;
    // A new page starts at 1×.
    [self stopZoomAnimation];
    _zs = 1;
    _zx = 0;
    _zy = 0;
    [self emitFrame];
    auto emitter = [self pagerEmitter];
    if (emitter) emitter->onPagerIndexChange(AstryxZoomPagerEventEmitter::OnPagerIndexChange{.index = (int)next});
    return;
  }
  [self emitFrame];
}

- (void)settleZoom
{
  // zoomSettle.
  double s = AstryxClamp(_zs, 1, _zoomMax);
  if (s <= 1.001) {
    [self zoomToScale:1 x:0 y:0 animated:YES];
    return;
  }
  double k = s / _zs;
  [self zoomToScale:s x:AstryxClamp(_zx * k, -[self boundsX:s], [self boundsX:s]) y:AstryxClamp(_zy * k, -[self boundsY:s], [self boundsY:s]) animated:YES];
}

- (void)toggleZoomAtX:(double)px y:(double)py
{
  // doubleTapZoom.
  if (_zs > 1.01) {
    [self zoomToScale:1 x:0 y:0 animated:YES];
    return;
  }
  double s = _doubleTapZoom;
  double ox = px - [self width] / 2, oy = py - [self height] / 2;
  // doubleTapCenters: the tapped point to the centre (UIScrollView's zoom(to:) a box centred on it); else it stays put.
  double k = _doubleTapCenters ? -s : 1 - s;
  [self zoomToScale:s x:AstryxClamp(ox * k, -[self boundsX:s], [self boundsX:s]) y:AstryxClamp(oy * k, -[self boundsY:s], [self boundsY:s]) animated:YES];
}

- (void)zoomToScale:(double)s x:(double)x y:(double)y animated:(BOOL)animated
{
  auto emitter = [self pagerEmitter];
  if (emitter) emitter->onPagerZoom(AstryxZoomPagerEventEmitter::OnPagerZoom{.scale = s});
  if (!animated || [self reduceMotion]) {
    [self stopZoomAnimation];
    _zs = s;
    _zx = x;
    _zy = y;
    [self emitFrame];
    return;
  }
  [self stopGlide];
  AstryxTimedBegin(&_sAnim, _zs, s, _zoomMs);
  AstryxTimedBegin(&_xAnim, _zx, x, _zoomMs);
  AstryxTimedBegin(&_yAnim, _zy, y, _zoomMs);
  if (!_sAnim.active && !_xAnim.active && !_yAnim.active) {
    _zs = s;
    _zx = x;
    _zy = y;
    [self emitFrame];
    return;
  }
  [self startTicking];
}

- (void)stopZoomAnimation
{
  _sAnim.active = NO;
  _xAnim.active = NO;
  _yAnim.active = NO;
  [self stopGlide];
}

/** The zoomed pan's release (revision 3): it glides on at the finger's velocity (dp/ms) and springs back past an edge. */
- (void)glideWithVelocityX:(double)vx y:(double)vy
{
  auto emitter = [self pagerEmitter];
  if (emitter) emitter->onPagerZoom(AstryxZoomPagerEventEmitter::OnPagerZoom{.scale = _zs});
  [self stopZoomAnimation];
  _glideX = astryx::controls::zoomGlideStart(_zx, vx, [self boundsX:_zs], _rubber);
  _glideY = astryx::controls::zoomGlideStart(_zy, vy, [self boundsY:_zs], _rubber);
  [self startTicking];
}

- (void)stopGlide
{
  _glideX.done = YES;
  _glideY.done = YES;
}

- (void)springDragBack
{
  [self springDragBackWithVelocity:CGPointZero];
}

/**
 * The dismiss drag springs back to 0 from `velocity` (pt/s): a release continues at the finger's speed instead of
 * starting from rest (a pinch or a two-finger pan that interrupts the drag passes zero).
 */
- (void)springDragBackWithVelocity:(CGPoint)velocity
{
  if ([self reduceMotion]) {
    _dragX = 0;
    _dragY = 0;
    _dragSpring = NO;
    [self emitFrame];
    return;
  }
  _dragVX = velocity.x;
  _dragVY = velocity.y;
  _dragSpring = YES;
  [self startTicking];
}

- (void)startTicking
{
  if (_driver == nil) {
    _driver = [[AstryxSpringDriver alloc] initWithOwner:self frameHandler:^(id owner, CFTimeInterval dt) {
      [(AstryxZoomPager *)owner tick:dt];
    }];
  }
  [_driver start];
}

- (void)stopTicking
{
  [_driver stop];
}

- (void)tick:(CFTimeInterval)dt
{
  CFTimeInterval now = CACurrentMediaTime();
  BOOL running = NO;
  if (_stripAnim.active) {
    _strip = AstryxTimedValue(&_stripAnim, now);
    if (!_stripAnim.active) [self finishPage];
    else running = YES;
  }
  if (_sAnim.active || _xAnim.active || _yAnim.active) {
    _zs = AstryxTimedValue(&_sAnim, now);
    _zx = AstryxTimedValue(&_xAnim, now);
    _zy = AstryxTimedValue(&_yAnim, now);
    running = running || _sAnim.active || _xAnim.active || _yAnim.active;
  }
  if (!_glideX.done || !_glideY.done) {
    _glideX = astryx::controls::zoomGlideStep(_glideX, [self boundsX:_zs], _decelerationRate, dt * 1000);
    _glideY = astryx::controls::zoomGlideStep(_glideY, [self boundsY:_zs], _decelerationRate, dt * 1000);
    _zx = _glideX.x;
    _zy = _glideY.x;
    running = running || !_glideX.done || !_glideY.done;
  }
  if (_dragSpring) {
    // A critically damped spring back to 0 on each axis (AstryxSpring.h: 1/240 s substeps; stiffness 300, ≈ 0.36 s).
    const astryx::motion::SpringPhysics back{300, 2 * sqrt(300.0), 1};
    astryx::motion::SpringState x{_dragX, _dragVX}, y{_dragY, _dragVY};
    astryx::motion::integrate(x, 0, back, dt);
    astryx::motion::integrate(y, 0, back, dt);
    _dragX = x.position;
    _dragVX = x.velocity;
    _dragY = y.position;
    _dragVY = y.velocity;
    if (astryx::motion::isAtRest(x, 0) && astryx::motion::isAtRest(y, 0)) {
      _dragX = 0;
      _dragY = 0;
      _dragSpring = NO;
    } else {
      running = YES;
    }
  }
  [self emitFrame];
  if (!running) [self stopTicking];
}

#pragma mark Commands

- (void)setIndex:(NSInteger)index animated:(BOOL)animated
{
  [self goTo:index animated:animated];
}

- (void)resetZoom:(BOOL)animated
{
  [self zoomToScale:1 x:0 y:0 animated:animated];
}

- (void)toggleZoom:(double)x y:(double)y
{
  [self toggleZoomAtX:x y:y];
}

- (void)zoomTo:(double)scale x:(double)x y:(double)y animated:(BOOL)animated
{
  [self zoomToScale:scale x:x y:y animated:animated];
}

- (void)handleCommand:(const NSString *)commandName args:(const NSArray *)args
{
  RCTAstryxZoomPagerHandleCommand(self, commandName, args);
}

#pragma mark Events

- (void)emitFrame
{
  double h = [self height];
  // dismissProgressOf: a viewport's height of travel, down or (dismissRight) toward the trailing side.
  double travel = _dismissRight ? MAX(_dragY, _dragX * [self dir]) : _dragY;
  double progress = h > 0 ? AstryxClamp(travel / h, 0, 1) : 0;
  AstryxPagerEmitFrame(self, [self pagerEmitter], AstryxPagerFrame{_strip, _zs, _zx, _zy, _dragX, _dragY, progress});
}

- (void)dealloc
{
  // A view released mid-motion (an animated command issued off-window, then dropped) stops its link now.
  [_driver stop];
}

- (void)didMoveToWindow
{
  [super didMoveToWindow];
  if (self.window == nil) {
    [self stopTicking];
    if (_stripAnim.active) {
      _stripAnim.active = NO;
      _strip = [self stripAt:_stripTarget];
      [self finishPage];
    }
    _stripInterrupted = NO;
    // A glide that was running ends now (never resumed from stale state by a later tick), its offset inside the bounds.
    if (!_glideX.done || !_glideY.done) {
      [self stopGlide];
      _zx = AstryxClamp(_zx, -[self boundsX:_zs], [self boundsX:_zs]);
      _zy = AstryxClamp(_zy, -[self boundsY:_zs], [self boundsY:_zs]);
    }
  }
}

@end

Class<RCTComponentViewProtocol> AstryxZoomPagerCls(void)
{
  return AstryxZoomPager.class;
}
